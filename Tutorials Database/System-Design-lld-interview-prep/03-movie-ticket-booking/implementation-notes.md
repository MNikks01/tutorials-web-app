# Movie Ticket Booking — Implementation Notes

## TypeScript

### Types & Errors

```typescript
export enum ShowSeatStatus { AVAILABLE='AVAILABLE', HELD='HELD', BOOKED='BOOKED' }
export enum BookingStatus { PENDING_PAYMENT='PENDING_PAYMENT', CONFIRMED='CONFIRMED', EXPIRED='EXPIRED', FAILED='FAILED', CANCELLED='CANCELLED', COMPLETED='COMPLETED' }
export enum SeatCategory { REGULAR='REGULAR', PREMIUM='PREMIUM', RECLINER='RECLINER' }

export interface Money { amount: number; currency: 'INR'|'USD' }

export class SeatTakenError extends Error { constructor() { super('SEAT_TAKEN'); } }
export class BookingNotFoundError extends Error {}
export class HoldExpiredError extends Error {}
```

### Strategies

```typescript
export interface ISeatLockStrategy {
  tryLock(showSeatIds: string[], userId: string, bookingId: string, ttlMs: number): Promise<boolean>;
  confirm(showSeatIds: string[], bookingId: string): Promise<void>;
  release(showSeatIds: string[]): Promise<void>;
}

/** DB CAS-based locker — recommended default */
export class DbCasSeatLock implements ISeatLockStrategy {
  constructor(private readonly pg: any /* Pool */) {}
  async tryLock(ids: string[], userId: string, bookingId: string, ttlMs: number): Promise<boolean> {
    const { rows } = await this.pg.query(`
      UPDATE show_seats
         SET status='HELD', held_by=$1, hold_expires_at=now() + ($2 || ' milliseconds')::interval,
             booking_id=$3, version=version+1
       WHERE id = ANY($4::text[]) AND status='AVAILABLE'
      RETURNING id`, [userId, String(ttlMs), bookingId, ids]);
    return rows.length === ids.length;
  }
  async confirm(ids: string[], bookingId: string): Promise<void> {
    const { rowCount } = await this.pg.query(`
      UPDATE show_seats SET status='BOOKED', hold_expires_at=NULL, version=version+1
       WHERE id = ANY($1::text[]) AND booking_id=$2 AND status='HELD'`, [ids, bookingId]);
    if (rowCount !== ids.length) throw new HoldExpiredError();
  }
  async release(ids: string[]): Promise<void> {
    await this.pg.query(`
      UPDATE show_seats SET status='AVAILABLE', held_by=NULL, hold_expires_at=NULL,
                             booking_id=NULL, version=version+1
       WHERE id = ANY($1::text[]) AND status='HELD'`, [ids]);
  }
}

export interface IPricingStrategy { compute(seats: { price: number }[]): Money }
export class FlatBasePricing implements IPricingStrategy {
  constructor(private readonly currency: 'INR'|'USD' = 'INR') {}
  compute(seats: { price: number }[]): Money {
    return { amount: seats.reduce((s, x) => s + x.price, 0), currency: this.currency };
  }
}

export interface IDiscountStrategy { apply(subtotal: Money, ctx: { promo?: string; userId: string }): Promise<Money> }
export class PromoCodeDiscount implements IDiscountStrategy {
  constructor(private readonly promoRepo: any) {}
  async apply(s: Money, ctx: { promo?: string }): Promise<Money> {
    if (!ctx.promo) return { amount: 0, currency: s.currency };
    const p = await this.promoRepo.find(ctx.promo);
    if (!p || p.expired) return { amount: 0, currency: s.currency };
    const amt = p.type === 'PERCENT' ? Math.floor(s.amount * p.value / 100) : p.value;
    return { amount: Math.min(amt, s.amount), currency: s.currency };
  }
}

export interface IPaymentGateway {
  createIntent(amount: Money, bookingId: string): Promise<{ paymentIntentId: string; clientSecret: string }>;
  verifyWebhook(headers: Record<string, string>, body: string): boolean;
}
```

### Booking Service (Facade + Saga)

```typescript
export class BookingService {
  constructor(
    private readonly pg: any,
    private readonly lock: ISeatLockStrategy,
    private readonly pricer: IPricingStrategy,
    private readonly discount: IDiscountStrategy,
    private readonly psp: IPaymentGateway,
    private readonly events: { publish(name: string, payload: any): Promise<void> },
  ) {}

  async hold(userId: string, showId: string, seatIds: string[], promo?: string, idemKey?: string): Promise<{ bookingId: string; total: Money; holdExpiresAt: Date }> {
    if (seatIds.length === 0 || seatIds.length > 10) throw new Error('MAX_SEATS_EXCEEDED');

    if (idemKey) {
      const cached = await this.pg.query('SELECT response_body FROM idempotency_keys WHERE key=$1 AND user_id=$2', [idemKey, userId]);
      if (cached.rows.length) return cached.rows[0].response_body;
    }

    return await this.pg.transaction(async (tx: any) => {
      const seats = await tx.query(
        'SELECT id, price FROM show_seats WHERE id = ANY($1::text[]) FOR UPDATE',
        [seatIds]);
      if (seats.rows.length !== seatIds.length) throw new SeatTakenError();
      const subtotal = this.pricer.compute(seats.rows);
      const discount = await this.discount.apply(subtotal, { promo, userId });
      const tax = { amount: Math.round((subtotal.amount - discount.amount) * 0.18), currency: subtotal.currency };
      const total: Money = { amount: subtotal.amount - discount.amount + tax.amount, currency: subtotal.currency };

      const bookingId = 'bkg_' + Math.random().toString(36).slice(2, 14);
      const ok = await this.lock.tryLock(seatIds, userId, bookingId, 10 * 60 * 1000);
      if (!ok) throw new SeatTakenError();

      const holdExpiresAt = new Date(Date.now() + 10 * 60 * 1000);
      await tx.query(`
        INSERT INTO bookings (id, user_id, show_id, status, subtotal, discount, tax, total, currency, hold_expires_at, promo_code)
        VALUES ($1,$2,$3,'PENDING_PAYMENT',$4,$5,$6,$7,$8,$9,$10)`,
        [bookingId, userId, showId, subtotal.amount, discount.amount, tax.amount, total.amount, total.currency, holdExpiresAt, promo]);

      const response = { bookingId, total, holdExpiresAt };
      if (idemKey) await tx.query(
        'INSERT INTO idempotency_keys (key, user_id, request_hash, response_body) VALUES ($1,$2,$3,$4) ON CONFLICT DO NOTHING',
        [idemKey, userId, 'h', response]);
      return response;
    });
  }

  async createPayment(bookingId: string): Promise<{ paymentIntentId: string; clientSecret: string }> {
    const { rows } = await this.pg.query('SELECT total, currency FROM bookings WHERE id=$1 AND status=$2', [bookingId, 'PENDING_PAYMENT']);
    if (!rows.length) throw new BookingNotFoundError();
    return this.psp.createIntent({ amount: rows[0].total, currency: rows[0].currency }, bookingId);
  }

  /** Called from PSP webhook */
  async onPaymentSucceeded(paymentIntentId: string, bookingId: string): Promise<void> {
    await this.pg.transaction(async (tx: any) => {
      const exists = await tx.query('SELECT id FROM payments WHERE provider_intent_id=$1', [paymentIntentId]);
      if (exists.rows.length) return;
      const seatRows = await tx.query('SELECT id FROM show_seats WHERE booking_id=$1 AND status=$2', [bookingId, 'HELD']);
      const seatIds = seatRows.rows.map((r: any) => r.id);
      try {
        await this.lock.confirm(seatIds, bookingId);
      } catch {
        // hold expired — initiate refund
        await this.events.publish('PaymentNeedsRefund', { paymentIntentId, bookingId });
        return;
      }
      await tx.query("UPDATE bookings SET status='CONFIRMED', updated_at=now() WHERE id=$1", [bookingId]);
      const paymentId = 'pay_' + Math.random().toString(36).slice(2, 14);
      await tx.query(
        `INSERT INTO payments (id, booking_id, amount, currency, method, status, provider_intent_id)
         SELECT $1, id, total, currency, 'CARD', 'SUCCEEDED', $2 FROM bookings WHERE id=$3`,
        [paymentId, paymentIntentId, bookingId]);
      const ticketId = 'tkt_' + Math.random().toString(36).slice(2, 14);
      await tx.query('INSERT INTO tickets (id, booking_id, qr_code) VALUES ($1,$2,$3)', [ticketId, bookingId, ticketId]);
      await tx.query("INSERT INTO outbox_events (aggregate_type, aggregate_id, type, payload) VALUES ('booking', $1, 'BookingConfirmed', $2)", [bookingId, { bookingId, ticketId }]);
    });
  }

  async onPaymentFailed(bookingId: string): Promise<void> {
    await this.pg.transaction(async (tx: any) => {
      const seatRows = await tx.query('SELECT id FROM show_seats WHERE booking_id=$1', [bookingId]);
      await this.lock.release(seatRows.rows.map((r: any) => r.id));
      await tx.query("UPDATE bookings SET status='FAILED' WHERE id=$1", [bookingId]);
    });
  }
}
```

### Hold Sweeper (Background)

```typescript
export class HoldSweeper {
  constructor(private readonly pg: any) {}
  async sweep(): Promise<void> {
    await this.pg.query(`
      UPDATE show_seats SET status='AVAILABLE', held_by=NULL, hold_expires_at=NULL, booking_id=NULL, version=version+1
       WHERE status='HELD' AND hold_expires_at < now()`);
    await this.pg.query(`
      UPDATE bookings SET status='EXPIRED', updated_at=now()
       WHERE status='PENDING_PAYMENT' AND hold_expires_at < now()`);
  }
}
```

### Tests

```typescript
describe('BookingService.hold', () => {
  it('returns 409 SEAT_TAKEN if any seat is unavailable', async () => {
    // arrange one seat HELD by another booking
    await expect(svc.hold(u, show, [s1, sHeld])).rejects.toBeInstanceOf(SeatTakenError);
  });
  it('two concurrent holds on same seats — exactly one succeeds', async () => {
    const r = await Promise.allSettled([
      svc.hold('u1', show, [s1, s2]),
      svc.hold('u2', show, [s1, s2]),
    ]);
    expect(r.filter(x => x.status === 'fulfilled').length).toBe(1);
  });
  it('idempotent retry returns same booking id', async () => {
    const a = await svc.hold('u', show, [s1], undefined, 'idem-1');
    const b = await svc.hold('u', show, [s1], undefined, 'idem-1');
    expect(b.bookingId).toBe(a.bookingId);
  });
  it('hold expires after TTL → seat available again', async () => {
    // ... time-warp test
  });
  it('payment success confirms seats', async () => { /* ... */ });
  it('payment success after hold expired triggers refund event', async () => { /* ... */ });
});
```

---

## JavaScript

Mechanical port — same structure, no annotations.

```javascript
class DbCasSeatLock {
  constructor(pg) { this.pg = pg; }
  async tryLock(ids, userId, bookingId, ttlMs) { /* same SQL */ }
  async confirm(ids, bookingId) { /* same */ }
  async release(ids) { /* same */ }
}
class BookingService { /* same shape */ }
module.exports = { BookingService, DbCasSeatLock };
```

## Notes

1. **Why DB CAS over Redis?** For most operators (BookMyShow scale) DB CAS is sufficient and has zero extra moving parts. Redis Redlock makes sense only for tentpole premieres where contention is extreme.
2. **Two-phase commit?** Avoid. PSPs don't speak XA. The saga (`hold → pay → confirm OR release`) is the right pattern.
3. **Outbox pattern** ensures `BookingConfirmed` event is published exactly once even if the post-commit event dispatch crashes — a downstream relay reads the outbox and republishes.
4. **Idempotency at the DB level** via `payments.provider_intent_id UNIQUE` ensures double-webhook is harmless.
5. **Why `FOR UPDATE` before CAS?** Belt-and-suspenders: prevents phantom reads in price calculation when concurrent updates touch the same rows.

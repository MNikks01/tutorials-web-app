# Hotel Reservation — Implementation Notes

## TypeScript

```typescript
export class NotAvailableError extends Error {}

export interface ICancellationPolicy { quote(res: any, now: Date): { refundMinor: number; currency: string }; }

export class FreeCancelUntilPolicy implements ICancellationPolicy {
  constructor(private readonly hoursBefore: number) {}
  quote(res: any, now: Date) {
    const checkIn = new Date(res.check_in);
    const hours = (checkIn.getTime() - now.getTime()) / 3_600_000;
    return { refundMinor: hours >= this.hoursBefore ? res.total_minor : 0, currency: res.currency };
  }
}

export class PartialRefundPolicy implements ICancellationPolicy {
  constructor(private readonly tiers: { hoursBefore: number; pct: number }[]) {}
  quote(res: any, now: Date) {
    const hours = (new Date(res.check_in).getTime() - now.getTime()) / 3_600_000;
    const tier = this.tiers.sort((a,b) => b.hoursBefore - a.hoursBefore).find(t => hours >= t.hoursBefore);
    const pct = tier?.pct ?? 0;
    return { refundMinor: Math.floor(res.total_minor * pct / 100), currency: res.currency };
  }
}

export class ReservationService {
  constructor(private readonly pg: any) {}

  async hold(input: {
    propertyId: string; roomTypeId: string; ratePlanId: string;
    checkIn: string; checkOut: string; guestId: string; idemKey: string;
  }): Promise<{ reservationId: string; totalMinor: number; holdExpiresAt: Date }> {
    const dup = await this.pg.query('SELECT id FROM reservations WHERE idempotency_key=$1', [input.idemKey]);
    if (dup.rows.length) return this.fetch(dup.rows[0].id);

    const nights = Math.round((new Date(input.checkOut).getTime() - new Date(input.checkIn).getTime()) / 86_400_000);
    if (nights < 1) throw new Error('INVALID_DATES');

    return await this.pg.transaction(async (tx: any) => {
      const updated = await tx.query(`
        UPDATE inventory_days
        SET held = held + 1, version = version + 1
        WHERE property_id=$1 AND room_type_id=$2 AND date >= $3 AND date < $4
          AND available - sold - held >= 1
        RETURNING date`,
        [input.propertyId, input.roomTypeId, input.checkIn, input.checkOut]);
      if (updated.rowCount !== nights) throw new NotAvailableError();

      const plan = (await tx.query('SELECT base_price_minor, currency, cancellation_policy FROM rate_plans WHERE id=$1', [input.ratePlanId])).rows[0];
      const totalMinor = plan.base_price_minor * nights;
      const reservationId = 'res_' + Math.random().toString(36).slice(2,12);
      const holdExpires = new Date(Date.now() + 15 * 60 * 1000);
      await tx.query(`
        INSERT INTO reservations (id, guest_id, property_id, room_type_id, rate_plan_id, check_in, check_out, nights, status,
                                  total_minor, currency, rate_plan_snapshot, idempotency_key, hold_expires_at)
        VALUES ($1,$2,$3,$4,$5,$6,$7,$8,'HOLD',$9,$10,$11,$12,$13)`,
        [reservationId, input.guestId, input.propertyId, input.roomTypeId, input.ratePlanId,
         input.checkIn, input.checkOut, nights, totalMinor, plan.currency, plan, input.idemKey, holdExpires]);
      return { reservationId, totalMinor, holdExpiresAt: holdExpires };
    });
  }

  async confirm(reservationId: string): Promise<void> {
    await this.pg.transaction(async (tx: any) => {
      const r = (await tx.query('SELECT * FROM reservations WHERE id=$1 AND status=$2', [reservationId, 'HOLD'])).rows[0];
      if (!r) throw new Error('NOT_HOLD');
      await tx.query(`
        UPDATE inventory_days SET held = held - 1, sold = sold + 1, version = version + 1
        WHERE property_id=$1 AND room_type_id=$2 AND date >= $3 AND date < $4`,
        [r.property_id, r.room_type_id, r.check_in, r.check_out]);
      await tx.query("UPDATE reservations SET status='CONFIRMED' WHERE id=$1", [reservationId]);
    });
  }

  async cancel(reservationId: string, policy: ICancellationPolicy): Promise<{ refundMinor: number; currency: string }> {
    return await this.pg.transaction(async (tx: any) => {
      const r = (await tx.query('SELECT * FROM reservations WHERE id=$1 AND status IN (\'HOLD\',\'CONFIRMED\')', [reservationId])).rows[0];
      if (!r) throw new Error('NOT_CANCELLABLE');
      await tx.query(`
        UPDATE inventory_days SET sold = sold - 1, version = version + 1
        WHERE property_id=$1 AND room_type_id=$2 AND date >= $3 AND date < $4`,
        [r.property_id, r.room_type_id, r.check_in, r.check_out]);
      const quote = policy.quote(r, new Date());
      await tx.query("UPDATE reservations SET status='CANCELLED' WHERE id=$1", [reservationId]);
      return quote;
    });
  }

  private async fetch(_id: string): Promise<{ reservationId: string; totalMinor: number; holdExpiresAt: Date }> { throw new Error('impl'); }
}
```

## Tests

```typescript
describe('ReservationService', () => {
  it('3-night hold decrements 3 inventory_days', async () => {
    await svc.hold({ checkIn:'2026-07-15', checkOut:'2026-07-18', ... });
    const inv = await pg.query("SELECT date, held FROM inventory_days WHERE property_id=$1 AND date BETWEEN '2026-07-15' AND '2026-07-17' ORDER BY date", [propId]);
    expect(inv.rows.every((r:any) => r.held === 1)).toBe(true);
  });
  it('concurrent overlapping bookings on last room: one wins', async () => {
    // Set available=1 for the date range
    const r = await Promise.allSettled([svc.hold({...}), svc.hold({...})]);
    expect(r.filter(x => x.status === 'fulfilled').length).toBe(1);
  });
  it('cancel restores sold count', async () => {
    const h = await svc.hold({...}); await svc.confirm(h.reservationId); await svc.cancel(h.reservationId, new FreeCancelUntilPolicy(48));
    const inv = await pg.query("SELECT sold FROM inventory_days WHERE ...");
    expect(inv.rows.every((r:any) => r.sold === 0)).toBe(true);
  });
});
```

## Notes
1. **Date range CAS** is the central pattern.
2. **Snapshot** rate plan + price at hold to immunize against plan changes.
3. **Modify** = release old nights + acquire new nights atomically.
4. **Channel manager** sync via outbox; downstream channels apply deltas idempotently.

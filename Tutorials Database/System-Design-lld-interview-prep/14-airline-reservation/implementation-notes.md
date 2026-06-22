# Airline Reservation — Implementation Notes

## TypeScript

```typescript
export enum PnrStatus { HOLD='HOLD', CONFIRMED='CONFIRMED', CANCELLED='CANCELLED', EXPIRED='EXPIRED', FLOWN='FLOWN' }
export interface Money { minor: number; currency: 'INR'|'USD' }

export class InsufficientInventoryError extends Error {}
export class FlightDepartedError extends Error {}

export interface IPricingStrategy { price(seg: { flightInstanceId: string; fareClass: string }[], paxCount: number): Money; }
export interface IRefundPolicy { quote(pnrId: string, asOf: Date): Promise<Money>; }
export interface ISeatStrategy { assign(flightInstanceId: string, prefs: string[], paxCount: number, tx: any): Promise<string[]>; }

export class PnrService {
  constructor(
    private readonly pg: any,
    private readonly pricer: IPricingStrategy,
    private readonly refund: IRefundPolicy,
    private readonly seatAssigner: ISeatStrategy,
  ) {}

  async hold(input: {
    segments: { flightInstanceId: string; fareClass: string }[];
    passengers: { firstName: string; lastName: string; dob: string; gender: string }[];
    contact: { email: string; phone: string };
    idemKey: string;
  }): Promise<{ pnrId: string; holdExpiresAt: Date; total: Money }> {
    const dup = await this.pg.query('SELECT id FROM pnrs WHERE idempotency_key=$1', [input.idemKey]);
    if (dup.rows.length) return this.fetchHoldResult(dup.rows[0].id);

    const pnrId = 'PNR' + Math.random().toString(36).slice(2, 7).toUpperCase();
    const holdExpires = new Date(Date.now() + 15 * 60 * 1000);
    const pax = input.passengers.length;

    return await this.pg.transaction(async (tx: any) => {
      for (const s of input.segments) {
        const r = await tx.query(`
          UPDATE inventory SET held=held+$1, version=version+1
           WHERE flight_instance_id=$2 AND fare_class=$3
             AND authorized - sold - held >= $1
          RETURNING flight_instance_id`,
          [pax, s.flightInstanceId, s.fareClass]);
        if (r.rowCount === 0) throw new InsufficientInventoryError();
      }
      const total = this.pricer.price(input.segments, pax);
      await tx.query(`
        INSERT INTO pnrs (id, status, total_minor, currency, hold_expires_at, contact_email, contact_phone, idempotency_key)
        VALUES ($1,'HOLD',$2,$3,$4,$5,$6,$7)`,
        [pnrId, total.minor, total.currency, holdExpires, input.contact.email, input.contact.phone, input.idemKey]);

      for (const p of input.passengers) {
        await tx.query(`INSERT INTO passengers (id, pnr_id, first_name, last_name, dob, gender) VALUES ($1,$2,$3,$4,$5,$6)`,
          ['pax_' + Math.random().toString(36).slice(2,10), pnrId, p.firstName, p.lastName, p.dob, p.gender]);
      }
      for (const s of input.segments) {
        const segId = 'seg_' + Math.random().toString(36).slice(2,10);
        await tx.query(`INSERT INTO segments (id, pnr_id, flight_instance_id, fare_class, status) VALUES ($1,$2,$3,$4,'HOLD')`,
          [segId, pnrId, s.flightInstanceId, s.fareClass]);
      }
      return { pnrId, holdExpiresAt: holdExpires, total };
    });
  }

  async confirm(pnrId: string): Promise<void> {
    await this.pg.transaction(async (tx: any) => {
      const r = await tx.query(`UPDATE pnrs SET status='CONFIRMED' WHERE id=$1 AND status='HOLD' RETURNING id`, [pnrId]);
      if (r.rowCount === 0) throw new Error('PNR_NOT_HOLD');
      const segs = (await tx.query('SELECT flight_instance_id, fare_class FROM segments WHERE pnr_id=$1', [pnrId])).rows;
      const paxCount = (await tx.query('SELECT count(*) c FROM passengers WHERE pnr_id=$1', [pnrId])).rows[0].c;
      for (const s of segs) {
        await tx.query(`UPDATE inventory SET held=held-$1, sold=sold+$1 WHERE flight_instance_id=$2 AND fare_class=$3`,
          [paxCount, s.flight_instance_id, s.fare_class]);
      }
    });
  }

  async cancel(pnrId: string): Promise<Money> {
    const quote = await this.refund.quote(pnrId, new Date());
    await this.pg.transaction(async (tx: any) => {
      const segs = (await tx.query('SELECT flight_instance_id, fare_class FROM segments WHERE pnr_id=$1', [pnrId])).rows;
      const paxCount = (await tx.query('SELECT count(*) c FROM passengers WHERE pnr_id=$1', [pnrId])).rows[0].c;
      for (const s of segs) {
        await tx.query(`UPDATE inventory SET sold=sold-$1 WHERE flight_instance_id=$2 AND fare_class=$3`,
          [paxCount, s.flight_instance_id, s.fare_class]);
      }
      await tx.query(`UPDATE pnrs SET status='CANCELLED' WHERE id=$1`, [pnrId]);
    });
    return quote;
  }

  private async fetchHoldResult(_id: string): Promise<{ pnrId: string; holdExpiresAt: Date; total: Money }> { throw new Error('impl'); }
}
```

## Tests

```typescript
describe('PnrService', () => {
  it('hold reserves inventory atomically', async () => {
    const r = await svc.hold({...});
    const inv = await pg.query('SELECT held FROM inventory WHERE flight_instance_id=$1 AND fare_class=$2', [...]);
    expect(inv.rows[0].held).toBe(1);
  });
  it('concurrent holds on last seat → exactly one wins', async () => {
    // Inventory: authorized=1, sold=0, held=0
    const r = await Promise.allSettled([svc.hold({...}), svc.hold({...})]);
    expect(r.filter(x => x.status === 'fulfilled').length).toBe(1);
  });
  it('confirm moves held → sold; cancel restores', async () => {
    const h = await svc.hold({...}); await svc.confirm(h.pnrId); await svc.cancel(h.pnrId);
    const inv = await pg.query(...); expect(inv.rows[0].sold).toBe(0);
  });
});
```

## Notes

1. **Inventory CAS** is the same pattern as movie booking, with the addition of overbooking via `authorized = capacity × (1 + buffer)`.
2. **Seat assignment** can be deferred or done at hold; deferred reduces lock contention.
3. **Disruption** = a worker iterates PNRs on the cancelled flight; for each, propose reaccommodation via Outbox events.
4. **Multi-leg PNRs**: all legs must succeed or the entire booking fails — wrap in the same transaction.

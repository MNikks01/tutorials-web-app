# Car Rental — Implementation Notes

## TypeScript

```typescript
export enum ReservationMode { CATEGORY='CATEGORY', SPECIFIC='SPECIFIC' }
export class NotAvailableError extends Error {}

export interface IReservationStrategy {
  hold(req: any, tx: any): Promise<{ reservationId: string }>;
}

export class CategoryReservation implements IReservationStrategy {
  async hold(req: any, tx: any): Promise<{ reservationId: string }> {
    const updated = await tx.query(`
      UPDATE inventory SET held=held+1, version=version+1
      WHERE location_id=$1 AND category_id=$2 AND date>=$3 AND date<$4
        AND available - sold - held >= 1
      RETURNING date`, [req.locationId, req.categoryId, req.pickupAt, req.dropoffAt]);
    const days = Math.ceil((+new Date(req.dropoffAt) - +new Date(req.pickupAt)) / 86400000);
    if (updated.rowCount !== days) throw new NotAvailableError();
    const reservationId = 'res_' + Math.random().toString(36).slice(2, 12);
    await tx.query(`INSERT INTO reservations (id, mode, category_id, pickup_location_id, dropoff_location_id, pickup_at, dropoff_at, status, total_minor, currency, customer_id, idempotency_key, hold_expires_at)
                    VALUES ($1,'CATEGORY',$2,$3,$4,$5,$6,'HOLD',$7,$8,$9,$10,$11)`,
      [reservationId, req.categoryId, req.locationId, req.dropoffLocationId ?? req.locationId, req.pickupAt, req.dropoffAt, req.totalMinor, req.currency, req.customerId, req.idemKey, req.holdExpiresAt]);
    return { reservationId };
  }
}

export class SpecificVehicleReservation implements IReservationStrategy {
  async hold(req: any, tx: any): Promise<{ reservationId: string }> {
    const reservationId = 'res_' + Math.random().toString(36).slice(2, 12);
    const days = Math.ceil((+new Date(req.dropoffAt) - +new Date(req.pickupAt)) / 86400000);
    const r = await tx.query(`
      INSERT INTO vehicle_availability (vehicle_id, date, reserved_by)
      SELECT $1, gs::date, $2
        FROM generate_series($3::date, $4::date - INTERVAL '1 day', INTERVAL '1 day') gs
       ON CONFLICT (vehicle_id, date) DO NOTHING
      RETURNING date`,
      [req.vehicleId, reservationId, req.pickupAt, req.dropoffAt]);
    if (r.rowCount !== days) throw new NotAvailableError();
    await tx.query(`INSERT INTO reservations (id, mode, vehicle_id, pickup_location_id, dropoff_location_id, pickup_at, dropoff_at, status, total_minor, currency, customer_id, idempotency_key)
                    VALUES ($1,'SPECIFIC',$2,$3,$4,$5,$6,'HOLD',$7,$8,$9,$10)`,
      [reservationId, req.vehicleId, req.locationId, req.dropoffLocationId, req.pickupAt, req.dropoffAt, req.totalMinor, req.currency, req.customerId, req.idemKey]);
    return { reservationId };
  }
}

export class ReservationService {
  constructor(private readonly pg: any, private readonly category: CategoryReservation, private readonly specific: SpecificVehicleReservation) {}

  async hold(req: any): Promise<{ reservationId: string }> {
    return await this.pg.transaction(async (tx: any) => {
      const strat = req.mode === ReservationMode.SPECIFIC ? this.specific : this.category;
      return strat.hold(req, tx);
    });
  }

  async dropoff(input: { reservationId: string; odometer: number; fuelPercent: number; photos: string[]; dropoffLocationId: string }) {
    await this.pg.transaction(async (tx: any) => {
      const r = (await tx.query('SELECT * FROM reservations WHERE id=$1', [input.reservationId])).rows[0];
      const agreement = (await tx.query('SELECT * FROM rental_agreements WHERE reservation_id=$1', [input.reservationId])).rows[0];
      const extraKm = Math.max(0, input.odometer - agreement.pickup_odo - 100 * (r.dropoff_at - r.pickup_at) / 86400000); // 100 km/day free
      const fuelDelta = Math.max(0, agreement.pickup_fuel - input.fuelPercent);
      // billing logic here ...
      await tx.query(`UPDATE rental_agreements SET dropoff_odo=$1, dropoff_fuel=$2, dropoff_photos=$3 WHERE reservation_id=$4`,
        [input.odometer, input.fuelPercent, input.photos, input.reservationId]);
      await tx.query(`UPDATE vehicles SET current_location_id=$1 WHERE id=$2`, [input.dropoffLocationId, agreement.vehicle_id]);
      await tx.query(`UPDATE reservations SET status='RETURNED' WHERE id=$1`, [input.reservationId]);
    });
  }
}
```

## Tests
- Category: 4-day reserve hits 4 inventory rows; CAS rejects when last vehicle taken.
- Specific: ON CONFLICT DO NOTHING blocks duplicate availability rows.
- Dropoff: vehicle's currentLocation updates to dropoff location.

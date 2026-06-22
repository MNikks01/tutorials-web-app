# Ride Sharing — Implementation Notes

## TypeScript

```typescript
export enum DriverState { OFFLINE='OFFLINE', ONLINE_IDLE='ONLINE_IDLE', EN_ROUTE_TO_PICKUP='EN_ROUTE_TO_PICKUP', AT_PICKUP='AT_PICKUP', EN_ROUTE_TO_DROP='EN_ROUTE_TO_DROP' }
export enum RideState { REQUESTED='REQUESTED', MATCHED='MATCHED', ARRIVED='ARRIVED', IN_RIDE='IN_RIDE', COMPLETED='COMPLETED', CANCELLED='CANCELLED' }
export interface LatLng { lat: number; lng: number; }
export interface Money { minor: number; currency: 'INR'|'USD'; }
```

### Geo Index (Redis Wrapper)

```typescript
export interface IGeoIndex {
  upsertDriver(driverId: string, location: LatLng, vehicleType: string, region: string): Promise<void>;
  removeDriver(driverId: string, vehicleType: string, region: string): Promise<void>;
  nearby(location: LatLng, radiusKm: number, vehicleType: string, region: string, limit?: number): Promise<{ driverId: string; distanceKm: number }[]>;
}

export class RedisGeoIndex implements IGeoIndex {
  constructor(private readonly redis: any) {}
  private key(region: string, type: string): string { return `region:${region}:idle:${type.toLowerCase()}`; }

  async upsertDriver(id: string, loc: LatLng, type: string, region: string): Promise<void> {
    await this.redis.geoadd(this.key(region, type), loc.lng, loc.lat, id);
  }
  async removeDriver(id: string, type: string, region: string): Promise<void> {
    await this.redis.zrem(this.key(region, type), id);
  }
  async nearby(loc: LatLng, radiusKm: number, type: string, region: string, limit = 10) {
    const res = await this.redis.geosearch(this.key(region, type),
      'FROMLONLAT', loc.lng, loc.lat,
      'BYRADIUS', radiusKm, 'km',
      'ASC', 'COUNT', limit, 'WITHCOORD', 'WITHDIST');
    return (res as any[]).map(r => ({ driverId: r[0], distanceKm: Number(r[1]) }));
  }
}
```

### Matching Strategy

```typescript
export interface IMatchingStrategy { match(req: { id: string; pickup: LatLng; vehicleType: string; region: string }): Promise<string | null>; }

export class NearestDriverStrategy implements IMatchingStrategy {
  constructor(private readonly geo: IGeoIndex, private readonly offers: { offer(driverId: string, rideId: string, ttlMs: number): Promise<'ACCEPT'|'REJECT'|'TIMEOUT'> }) {}
  async match(req: { id: string; pickup: LatLng; vehicleType: string; region: string }): Promise<string | null> {
    const candidates = await this.geo.nearby(req.pickup, 5, req.vehicleType, req.region, 10);
    for (const c of candidates) {
      const outcome = await this.offers.offer(c.driverId, req.id, 10_000);
      if (outcome === 'ACCEPT') return c.driverId;
    }
    return null;
  }
}
```

### Pricing (Decorator)

```typescript
export interface IPricingStrategy { price(distKm: number, durMin: number, vehicleType: string): Money; }

export class BasePricing implements IPricingStrategy {
  constructor(private readonly rates: Record<string, { base: number; perKm: number; perMin: number; min: number; }>) {}
  price(distKm: number, durMin: number, vt: string): Money {
    const r = this.rates[vt];
    const raw = r.base + r.perKm * distKm + r.perMin * durMin;
    return { minor: Math.max(r.min, Math.round(raw)), currency: 'INR' };
  }
}

export class SurgePricingDecorator implements IPricingStrategy {
  constructor(private readonly base: IPricingStrategy, private readonly surgeMultiplier: number) {}
  price(distKm: number, durMin: number, vt: string): Money {
    const b = this.base.price(distKm, durMin, vt);
    return { minor: Math.round(b.minor * this.surgeMultiplier), currency: b.currency };
  }
}
```

### Ride Service (with state guards)

```typescript
const RIDE_TRANSITIONS: Record<RideState, RideState[]> = {
  REQUESTED: [RideState.MATCHED, RideState.CANCELLED],
  MATCHED:   [RideState.ARRIVED, RideState.CANCELLED],
  ARRIVED:   [RideState.IN_RIDE, RideState.CANCELLED],
  IN_RIDE:   [RideState.COMPLETED],
  COMPLETED: [],
  CANCELLED: [],
};

export class IllegalTransitionError extends Error {}

export class RideService {
  constructor(
    private readonly pg: any,
    private readonly geo: IGeoIndex,
    private readonly matcher: IMatchingStrategy,
    private readonly pricing: (surge: number) => IPricingStrategy,
    private readonly redis: any,
    private readonly wallet: { charge(userId: string, amount: Money, idemKey: string): Promise<{ id: string }> },
  ) {}

  async requestRide(input: {
    riderId: string; pickup: LatLng; drop: LatLng; vehicleType: string; region: string;
    idempotencyKey: string;
  }): Promise<{ rideId: string; status: RideState }> {
    const dup = await this.pg.query('SELECT id, state FROM rides WHERE idempotency_key=$1', [input.idempotencyKey]);
    if (dup.rows.length) return { rideId: dup.rows[0].id, status: dup.rows[0].state };

    const rideId = 'ride_' + Math.random().toString(36).slice(2, 14);
    await this.pg.query(`
      INSERT INTO rides (id, rider_id, pickup_lat, pickup_lng, drop_lat, drop_lng, vehicle_type, state, region, idempotency_key)
      VALUES ($1,$2,$3,$4,$5,$6,$7,'REQUESTED',$8,$9)`,
      [rideId, input.riderId, input.pickup.lat, input.pickup.lng, input.drop.lat, input.drop.lng, input.vehicleType, input.region, input.idempotencyKey]);

    const driverId = await this.matcher.match({ id: rideId, pickup: input.pickup, vehicleType: input.vehicleType, region: input.region });
    if (!driverId) {
      await this.pg.query("UPDATE rides SET state='CANCELLED' WHERE id=$1 AND state='REQUESTED'", [rideId]);
      return { rideId, status: RideState.CANCELLED };
    }

    // CAS: lock driver via Redis + DB
    const lockOk = await this.redis.set(`driver:${driverId}:lock`, rideId, 'NX', 'EX', 30);
    if (!lockOk) { await this.pg.query("UPDATE rides SET state='CANCELLED' WHERE id=$1", [rideId]); return { rideId, status: RideState.CANCELLED }; }

    const updated = await this.pg.query(`
      WITH d AS (
        UPDATE drivers SET state='EN_ROUTE_TO_PICKUP', current_ride_id=$1, version=version+1
         WHERE user_id=$2 AND state='ONLINE_IDLE'
         RETURNING user_id
      )
      UPDATE rides SET state='MATCHED', driver_id=$2, matched_at=now()
       WHERE id=$1 AND state='REQUESTED' AND EXISTS (SELECT 1 FROM d)
       RETURNING id`,
      [rideId, driverId]);

    if (updated.rowCount === 0) {
      await this.redis.del(`driver:${driverId}:lock`);
      await this.pg.query("UPDATE rides SET state='CANCELLED' WHERE id=$1", [rideId]);
      return { rideId, status: RideState.CANCELLED };
    }
    return { rideId, status: RideState.MATCHED };
  }

  async transition(rideId: string, target: RideState): Promise<void> {
    const cur = await this.pg.query('SELECT state FROM rides WHERE id=$1 FOR UPDATE', [rideId]);
    if (!cur.rows.length) throw new Error('NOT_FOUND');
    const from = cur.rows[0].state as RideState;
    if (!RIDE_TRANSITIONS[from].includes(target)) throw new IllegalTransitionError(`${from} → ${target}`);
    await this.pg.query('UPDATE rides SET state=$1 WHERE id=$2', [target, rideId]);
  }

  async completeRide(rideId: string, distanceKm: number, durationMin: number): Promise<{ fare: Money; paymentId: string }> {
    const r = (await this.pg.query('SELECT * FROM rides WHERE id=$1 FOR UPDATE', [rideId])).rows[0];
    if (r.state !== 'IN_RIDE') throw new IllegalTransitionError();
    const surge = Number((await this.redis.hget(`surge:${r.region}:cell:${'h3id'}`, r.vehicle_type)) ?? '1.0');
    const pricer = this.pricing(surge);
    const fare = pricer.price(distanceKm, durationMin, r.vehicle_type);
    const payment = await this.wallet.charge(r.rider_id, fare, `ride:${rideId}`);
    await this.pg.transaction(async (tx: any) => {
      await tx.query(`UPDATE rides SET state='COMPLETED', final_fare_minor=$1, currency=$2, distance_km=$3, duration_minutes=$4, completed_at=now() WHERE id=$5`,
        [fare.minor, fare.currency, distanceKm, durationMin, rideId]);
      await tx.query(`UPDATE drivers SET state='ONLINE_IDLE', current_ride_id=NULL, version=version+1 WHERE user_id=$1`, [r.driver_id]);
      await tx.query(`INSERT INTO payments (id, ride_id, amount_minor, currency, status, wallet_txn_id) VALUES ($1,$2,$3,$4,'SUCCEEDED',$5)`,
        ['pay_' + Math.random().toString(36).slice(2, 14), rideId, fare.minor, fare.currency, payment.id]);
    });
    return { fare, paymentId: payment.id };
  }
}
```

### Location Service

```typescript
export class LocationService {
  constructor(private readonly kafka: { produce(topic: string, key: string, value: any): Promise<void> }) {}
  async ingest(driverId: string, location: LatLng, region: string, vehicleType: string): Promise<void> {
    await this.kafka.produce(`locations.${region}`, driverId, { driverId, ...location, vehicleType, ts: Date.now() });
  }
}
// Consumer (separate process): reads Kafka, GEOADDs to Redis, periodically writes to PG (sampled).
```

### Tests

```typescript
describe('RideService', () => {
  it('matches nearest available driver', async () => {
    geo.set([{ driverId:'D1', distanceKm:0.5 }, { driverId:'D2', distanceKm:1.2 }]);
    offers.willAccept('D1');
    const r = await svc.requestRide({ ..., riderId:'R', vehicleType:'SEDAN' });
    expect(r.status).toBe('MATCHED');
  });
  it('two riders compete for same driver — exactly one wins', async () => {
    geo.set([{ driverId:'D1', distanceKm:0.5 }]);
    const [a, b] = await Promise.allSettled([ svc.requestRide({...}), svc.requestRide({...}) ]);
    expect([a, b].filter(x => x.status === 'fulfilled' && x.value.status === 'MATCHED').length).toBe(1);
  });
  it('illegal transition rejected', async () => {
    await expect(svc.transition('ride1', RideState.IN_RIDE)).rejects.toBeInstanceOf(IllegalTransitionError);
  });
  it('surge multiplier applied at completion', async () => {
    redis.setSurge(1.5);
    const r = await svc.completeRide('rideX', 10, 20);
    expect(r.fare.minor).toBeGreaterThan(baseFareMinor);
  });
});
```

---

## JavaScript

Mechanical port — replace `enum` with `Object.freeze`, drop types.

```javascript
const DriverState = Object.freeze({ OFFLINE:'OFFLINE', ONLINE_IDLE:'ONLINE_IDLE', EN_ROUTE_TO_PICKUP:'EN_ROUTE_TO_PICKUP', AT_PICKUP:'AT_PICKUP', EN_ROUTE_TO_DROP:'EN_ROUTE_TO_DROP' });
class RedisGeoIndex { /* same */ }
class NearestDriverStrategy { /* same */ }
class BasePricing { /* same */ }
class SurgePricingDecorator { /* same */ }
class RideService { /* same */ }
module.exports = { RideService, RedisGeoIndex, NearestDriverStrategy };
```

## Notes

1. **Why Redis lock + DB CAS together?** Defense in depth. Redis is fast and stops 99% of races at the edge; DB CAS is the durable guarantee.
2. **GEOSEARCH vs GEORADIUS**: GEOSEARCH is the modern replacement; supports more shapes (BYBOX) and is the future.
3. **Offer TTL** is 10s by convention. After timeout, retry with next candidate.
4. **Surge by H3 cell**: H3 res-9 is ~150m hex; coarse enough for surge stability, fine enough for local accuracy.
5. **State machine guards** belong at the application AND DB layers — application catches typos, DB catches missed paths.
6. **Edge ingestion** keeps the hot path Redis-only. PG sees only every 10th ping.
7. **Saga over 2PC**: ride creation → assignment → completion is a chain of idempotent local transactions with explicit compensations.

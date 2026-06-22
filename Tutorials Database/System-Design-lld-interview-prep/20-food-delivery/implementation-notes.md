# Food Delivery — Implementation Notes

Mostly composition of `09-ride-sharing-uber` (matching, geo index) and `17-amazon-order-management` (order lifecycle). Highlights:

```typescript
export class FoodDeliveryService {
  constructor(
    private readonly pg: any,
    private readonly geo: IGeoIndex,
    private readonly match: IMatchingStrategy,
    private readonly redis: any,
    private readonly bus: { publish(topic: string, payload: any): Promise<void> },
  ) {}

  /** Called when restaurant accepts → schedule delivery match */
  async onRestaurantAccepted(orderId: string): Promise<void> {
    const o = (await this.pg.query('SELECT restaurant_id, region, placed_at FROM orders WHERE id=$1', [orderId])).rows[0];
    const prep = (await this.pg.query('SELECT prep_time_minutes FROM restaurants WHERE id=$1', [o.restaurant_id])).rows[0].prep_time_minutes;
    const triggerAt = new Date(Date.now() + (prep - 5) * 60_000);  // 5min before ready
    await this.bus.publish('delivery.match.schedule', { orderId, triggerAt });
  }

  async assignPartner(orderId: string): Promise<{ partnerId: string } | null> {
    const o = (await this.pg.query('SELECT * FROM orders WHERE id=$1', [orderId])).rows[0];
    const r = (await this.pg.query('SELECT geo FROM restaurants WHERE id=$1', [o.restaurant_id])).rows[0];
    const candidates = await this.geo.nearby({ lat: r.geo.lat, lng: r.geo.lng }, 3, o.region);
    const chosen = await this.match.match({ id: orderId } as any, candidates as any);
    if (!chosen) return null;
    const lockOk = await this.redis.set(`partner:${chosen.id}:lock`, orderId, 'NX', 'EX', 30);
    if (!lockOk) return null;
    await this.pg.transaction(async (tx: any) => {
      await tx.query(`INSERT INTO delivery_jobs (id, order_id, partner_id, state, assigned_at)
                      VALUES ($1,$2,$3,'EN_ROUTE_TO_RESTAURANT', now())`,
        ['dj_' + Math.random().toString(36).slice(2,12), orderId, chosen.id]);
      await tx.query(`UPDATE delivery_partners SET state='EN_ROUTE_TO_RESTAURANT', current_job_id=$1, version=version+1 WHERE id=$2 AND state='IDLE'`, [orderId, chosen.id]);
    });
    return { partnerId: chosen.id };
  }
}
```

## Tests
- Match triggered at prepTime − 5min (not at order place).
- Partner double-assignment blocked by Redis lock.
- Cancel mid-route releases partner and re-assigns.
- Surge applied to delivery_minor at order time.

## Notes
- Predictive scheduling (`prepTime − 5 min`) is the differentiator; matching at order time wastes ETAs if restaurant rejects.
- Phone proxy service is a separate microservice; not modeled in DB.
- Batched delivery (single partner picks 2 orders en route) reuses pool-matching from ride-sharing.

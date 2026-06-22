# Tracking — Implementation (sketch)

```typescript
class TrackingService {
  constructor(private pg: any, private eta: any) {}
  async ingest(events: any[]): Promise<void> {
    for (const e of events) {
      const r = await this.pg.query(`INSERT INTO scan_events (shipment_id, external_id, type, hub_id, ts, notes)
                                     VALUES ($1,$2,$3,$4,$5,$6) ON CONFLICT (shipment_id, external_id) DO NOTHING RETURNING id`,
        [e.shipmentId, e.externalId, e.type, e.hubId ?? null, e.ts, e.notes ?? null]);
      if (r.rowCount === 0) continue;
      const status = this.mapStatus(e.type);
      await this.pg.query('UPDATE shipments SET status=$1, current_hub_id=$2 WHERE id=$3', [status, e.hubId ?? null, e.shipmentId]);
      const eta = await this.eta.compute(e.shipmentId);
      await this.pg.query('UPDATE shipments SET eta=$1 WHERE id=$2', [eta, e.shipmentId]);
    }
  }
  private mapStatus(t: string): string { return ({ PICKED:'PICKED', IN_HUB:'IN_TRANSIT', OUT_FOR_DELIVERY:'OUT_FOR_DELIVERY', DELIVERED:'DELIVERED' } as any)[t] ?? 'IN_TRANSIT'; }
}

class HeuristicEta {
  constructor(private pg: any) {}
  async compute(shipmentId: string): Promise<Date> {
    const s = (await this.pg.query('SELECT current_hub_id, dest_addr FROM shipments WHERE id=$1', [shipmentId])).rows[0];
    if (!s.current_hub_id) return new Date(Date.now() + 5 * 86400000);
    const r = (await this.pg.query(`SELECT SUM(avg_duration_hours) AS h FROM routes WHERE from_hub=$1`, [s.current_hub_id])).rows[0];
    return new Date(Date.now() + Number(r.h ?? 24) * 3600000);
  }
}
```

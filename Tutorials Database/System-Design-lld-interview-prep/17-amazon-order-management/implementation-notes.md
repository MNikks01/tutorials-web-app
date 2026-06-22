# Order Management — Implementation Notes

## TypeScript

```typescript
export interface IFulfillmentOptimizer {
  allocate(lines: { sku: string; qty: number }[], shipTo: { lat: number; lng: number }): Promise<{ warehouseId: string; sku: string; qty: number }[]>;
}

export class ClosestWarehouseOptimizer implements IFulfillmentOptimizer {
  constructor(private readonly pg: any) {}
  async allocate(lines: { sku: string; qty: number }[], shipTo: { lat: number; lng: number }) {
    const out: { warehouseId: string; sku: string; qty: number }[] = [];
    for (const l of lines) {
      const { rows } = await this.pg.query(`
        SELECT i.warehouse_id, i.available, w.name
          FROM inventory i JOIN warehouses w ON w.id = i.warehouse_id
         WHERE i.sku=$1 AND i.available > 0
         ORDER BY ST_Distance(w.geo, ST_GeographyFromText('SRID=4326;POINT('||$2||' '||$3||')')) ASC
         LIMIT 5`, [l.sku, shipTo.lng, shipTo.lat]);
      let remaining = l.qty;
      for (const row of rows) {
        const take = Math.min(remaining, row.available);
        out.push({ warehouseId: row.warehouse_id, sku: l.sku, qty: take });
        remaining -= take;
        if (remaining === 0) break;
      }
      if (remaining > 0) throw new Error(`OUT_OF_STOCK: ${l.sku}`);
    }
    return out;
  }
}

export class OrderService {
  constructor(private readonly pg: any, private readonly optimizer: IFulfillmentOptimizer) {}

  async createOrder(input: {
    customerId: string; cartId: string; paymentId: string;
    lines: { sku: string; qty: number; unitPriceMinor: number }[];
    shippingAddress: { lat: number; lng: number; raw: any };
    idemKey: string;
    totalMinor: number; currency: string;
  }): Promise<{ orderId: string }> {
    const dup = await this.pg.query('SELECT id FROM orders WHERE idempotency_key=$1', [input.idemKey]);
    if (dup.rows.length) return { orderId: dup.rows[0].id };

    const allocations = await this.optimizer.allocate(input.lines, input.shippingAddress);
    const orderId = 'ord_' + Math.random().toString(36).slice(2, 12);

    return await this.pg.transaction(async (tx: any) => {
      await tx.query(`INSERT INTO orders (id, customer_id, cart_id, payment_id, status, total_minor, currency, shipping_address, idempotency_key)
                      VALUES ($1,$2,$3,$4,'PLACED',$5,$6,$7,$8)`,
        [orderId, input.customerId, input.cartId, input.paymentId, input.totalMinor, input.currency, input.shippingAddress.raw, input.idemKey]);
      input.lines.forEach((l, i) => {
        tx.query(`INSERT INTO order_lines (order_id, line_no, sku, qty, unit_price_minor) VALUES ($1,$2,$3,$4,$5)`,
          [orderId, i, l.sku, l.qty, l.unitPriceMinor]);
      });

      // Reserve inventory per allocation
      for (const a of allocations) {
        const r = await tx.query(`
          UPDATE inventory SET available = available - $1, allocated = allocated + $1
           WHERE warehouse_id=$2 AND sku=$3 AND available >= $1`,
          [a.qty, a.warehouseId, a.sku]);
        if (r.rowCount === 0) throw new Error('INVENTORY_RACE');
        await tx.query(`INSERT INTO inventory_allocations (id, order_id, warehouse_id, sku, qty) VALUES ($1,$2,$3,$4,$5)`,
          ['alloc_' + Math.random().toString(36).slice(2,12), orderId, a.warehouseId, a.sku, a.qty]);
      }

      // Group allocations into shipments by warehouse
      const byWh = new Map<string, { sku: string; qty: number }[]>();
      for (const a of allocations) {
        if (!byWh.has(a.warehouseId)) byWh.set(a.warehouseId, []);
        byWh.get(a.warehouseId)!.push({ sku: a.sku, qty: a.qty });
      }
      for (const [wh, lines] of byWh) {
        const shipmentId = 'shp_' + Math.random().toString(36).slice(2,12);
        await tx.query(`INSERT INTO shipments (id, order_id, warehouse_id, status) VALUES ($1,$2,$3,'CREATED')`,
          [shipmentId, orderId, wh]);
        for (const l of lines) {
          await tx.query(`INSERT INTO shipment_lines (shipment_id, sku, qty) VALUES ($1,$2,$3)`, [shipmentId, l.sku, l.qty]);
        }
      }

      await tx.query("UPDATE orders SET status='ALLOCATED' WHERE id=$1", [orderId]);
      await tx.query("INSERT INTO outbox_events (aggregate_id, type, payload) VALUES ($1, 'OrderPlaced', $2)",
        [orderId, { orderId, customerId: input.customerId }]);
      return { orderId };
    });
  }

  async ingestCarrierEvent(carrier: string, trackingNumber: string, ev: { externalId: string; event: string; location?: string; ts: Date }) {
    await this.pg.transaction(async (tx: any) => {
      const ship = (await tx.query(`SELECT id FROM shipments WHERE carrier=$1 AND tracking_number=$2`, [carrier, trackingNumber])).rows[0];
      if (!ship) return;  // unknown tracking number; could be misrouted
      const r = await tx.query(`INSERT INTO tracking_events (shipment_id, external_event_id, event, location, ts)
                                VALUES ($1,$2,$3,$4,$5) ON CONFLICT (shipment_id, external_event_id) DO NOTHING`,
        [ship.id, ev.externalId, ev.event, ev.location ?? null, ev.ts]);
      if (r.rowCount === 0) return;  // duplicate
      const mapped: Record<string, string> = { 'OUT_FOR_DELIVERY':'OUT_FOR_DELIVERY','DELIVERED':'DELIVERED','IN_TRANSIT':'IN_TRANSIT' };
      const newStatus = mapped[ev.event];
      if (newStatus) await tx.query(`UPDATE shipments SET status=$1 WHERE id=$2`, [newStatus, ship.id]);
    });
  }
}
```

## Tests
- Create order: inventory_allocations rows created equal to lines × warehouses.
- Allocations partial across WHs when one is short.
- Tracking event idempotent (same external_event_id ignored on retry).
- Cancel before HANDED_TO_CARRIER: restores inventory.
- Status derivation: 2 shipments, 1 DELIVERED, 1 IN_TRANSIT → order = PARTIALLY_SHIPPED.

## Notes
1. Real Amazon optimizer balances cost, time, and warehouse load — far beyond closest-WH.
2. Tracking events are append-only; the shipment's status field is a projection.
3. Outbox pattern ensures downstream events are exactly-once at the consumer.

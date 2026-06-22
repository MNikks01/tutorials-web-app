# Restaurant Ordering — Implementation Notes

## TypeScript

```typescript
export interface ISplitStrategy { split(bill: any, params: any): { amountMinor: number; itemIds?: string[] }[]; }

export class SplitEvenly implements ISplitStrategy {
  split(bill: any, params: { ways: number }) {
    const base = Math.floor(bill.total_minor / params.ways);
    const rem = bill.total_minor - base * params.ways;
    return Array.from({ length: params.ways }, (_, i) => ({ amountMinor: base + (i < rem ? 1 : 0) }));
  }
}

export class SplitByItem implements ISplitStrategy {
  split(_bill: any, params: { portions: { itemIds: string[]; itemTotals: number[] }[] }) {
    return params.portions.map(p => ({ amountMinor: p.itemTotals.reduce((s, x) => s + x, 0), itemIds: p.itemIds }));
  }
}

export class OrderService {
  constructor(private readonly pg: any, private readonly ws: { pushToStation(stationId: string, payload: any): void }) {}

  async createOrder(input: { restaurantId: string; tableId?: string; channel: string; items: any[] }): Promise<{ orderId: string }> {
    return await this.pg.transaction(async (tx: any) => {
      const orderId = 'ord_' + Math.random().toString(36).slice(2, 12);
      await tx.query(`INSERT INTO orders (id, restaurant_id, channel, table_id) VALUES ($1,$2,$3,$4)`,
        [orderId, input.restaurantId, input.channel, input.tableId ?? null]);
      for (const it of input.items) {
        const mi = (await tx.query(`SELECT price_minor, station_id FROM menu_items WHERE id=$1`, [it.menuItemId])).rows[0];
        // mod prices
        const mods = it.selectedModifierIds.length
          ? (await tx.query(`SELECT price_delta_minor FROM modifiers WHERE id = ANY($1)`, [it.selectedModifierIds])).rows
          : [];
        const modDelta = mods.reduce((s: number, m: any) => s + m.price_delta_minor, 0);
        const unit = mi.price_minor + modDelta;
        const itemId = 'oi_' + Math.random().toString(36).slice(2, 12);
        await tx.query(`INSERT INTO order_items (id, order_id, menu_item_id, qty, selected_modifier_ids, notes, station_id, unit_price_minor, total_minor, status)
                        VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,'SENT')`,
          [itemId, orderId, it.menuItemId, it.qty, it.selectedModifierIds ?? [], it.notes ?? null, mi.station_id, unit, unit * it.qty]);
        this.ws.pushToStation(mi.station_id, { type: 'NEW_ITEM', itemId, menuItemId: it.menuItemId, qty: it.qty, notes: it.notes });
      }
      if (input.tableId) await tx.query(`UPDATE tables SET status='OCCUPIED', current_order_id=$1 WHERE id=$2`, [orderId, input.tableId]);
      return { orderId };
    });
  }
}
```

## Tests
- Item with modifiers prices correctly.
- KDS receives push to correct station.
- Split-by-item sum = subtotal.
- Table state correctly OCCUPIED on first order.

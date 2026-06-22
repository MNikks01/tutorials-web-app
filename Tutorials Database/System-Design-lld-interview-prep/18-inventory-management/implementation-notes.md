# Inventory Management — Implementation Notes

## TypeScript

```typescript
export class OutOfStockError extends Error {}

export class InventoryService {
  constructor(private readonly pg: any) {}

  async reserve(sku: string, warehouseId: string, qty: number, externalId: string): Promise<void> {
    await this.pg.transaction(async (tx: any) => {
      const dup = await tx.query(`SELECT 1 FROM stock_movements WHERE external_id=$1 AND type='RESERVE' AND sku=$2 AND warehouse_id=$3`, [externalId, sku, warehouseId]);
      if (dup.rows.length) return;
      const r = await tx.query(`
        UPDATE inventory SET reserved = reserved + $1, version = version + 1
        WHERE sku=$2 AND warehouse_id=$3 AND on_hand - reserved >= $1`, [qty, sku, warehouseId]);
      if (r.rowCount === 0) throw new OutOfStockError();
      await tx.query(`INSERT INTO stock_movements (external_id, sku, warehouse_id, type, qty) VALUES ($1,$2,$3,'RESERVE',$4)`,
        [externalId, sku, warehouseId, -qty]);
    });
  }

  async commit(sku: string, warehouseId: string, qty: number, externalId: string): Promise<void> {
    await this.pg.transaction(async (tx: any) => {
      const dup = await tx.query(`SELECT 1 FROM stock_movements WHERE external_id=$1 AND type='COMMIT' AND sku=$2 AND warehouse_id=$3`, [externalId, sku, warehouseId]);
      if (dup.rows.length) return;
      const r = await tx.query(`
        UPDATE inventory SET on_hand = on_hand - $1, reserved = reserved - $1, version = version + 1
        WHERE sku=$2 AND warehouse_id=$3 AND reserved >= $1`, [qty, sku, warehouseId]);
      if (r.rowCount === 0) throw new Error('NO_RESERVED');
      await tx.query(`INSERT INTO stock_movements (external_id, sku, warehouse_id, type, qty) VALUES ($1,$2,$3,'COMMIT',$4)`,
        [externalId, sku, warehouseId, -qty]);
    });
  }

  async release(sku: string, warehouseId: string, qty: number, externalId: string): Promise<void> {
    await this.pg.transaction(async (tx: any) => {
      const dup = await tx.query(`SELECT 1 FROM stock_movements WHERE external_id=$1 AND type='RELEASE' AND sku=$2 AND warehouse_id=$3`, [externalId, sku, warehouseId]);
      if (dup.rows.length) return;
      await tx.query(`UPDATE inventory SET reserved = reserved - $1, version = version + 1 WHERE sku=$2 AND warehouse_id=$3 AND reserved >= $1`, [qty, sku, warehouseId]);
      await tx.query(`INSERT INTO stock_movements (external_id, sku, warehouse_id, type, qty) VALUES ($1,$2,$3,'RELEASE',$4)`,
        [externalId, sku, warehouseId, qty]);
    });
  }
}

export class FefoPickStrategy {
  constructor(private readonly pg: any) {}
  async pick(sku: string, warehouseId: string, qty: number): Promise<{ lotId: string; qty: number }[]> {
    const lots = (await this.pg.query(`SELECT id, qty FROM lots WHERE sku=$1 AND warehouse_id=$2 AND qty>0 ORDER BY expires_at ASC`, [sku, warehouseId])).rows;
    const out: { lotId: string; qty: number }[] = [];
    let remaining = qty;
    for (const lot of lots) {
      const take = Math.min(remaining, lot.qty);
      out.push({ lotId: lot.id, qty: take });
      remaining -= take;
      if (remaining === 0) break;
    }
    if (remaining > 0) throw new OutOfStockError();
    return out;
  }
}
```

## Tests
- Reserve decrements available; release restores.
- Concurrent reserves of last unit → one wins.
- Commit fails without prior reserve (or fewer reserved).
- FEFO pick from multiple lots in expiry order.
- Idempotent: same external_id replay no-op.

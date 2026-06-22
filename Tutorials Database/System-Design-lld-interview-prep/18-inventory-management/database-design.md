# Inventory Management — Database Design

```sql
CREATE TABLE skus (id TEXT PRIMARY KEY, name TEXT, uom TEXT, category TEXT);
CREATE TABLE warehouses (id TEXT PRIMARY KEY, name TEXT, type TEXT);

CREATE TABLE inventory (
  sku TEXT REFERENCES skus(id),
  warehouse_id TEXT REFERENCES warehouses(id),
  on_hand INT NOT NULL DEFAULT 0,
  reserved INT NOT NULL DEFAULT 0,
  quarantined INT NOT NULL DEFAULT 0,
  on_order INT NOT NULL DEFAULT 0,           -- POs not yet received
  available INT GENERATED ALWAYS AS (on_hand - reserved - quarantined) STORED,
  version BIGINT NOT NULL DEFAULT 0,
  reorder_point INT, reorder_qty INT, lead_time_days INT,
  PRIMARY KEY (sku, warehouse_id)
);
CREATE INDEX inv_low_stock ON inventory(sku) WHERE on_hand + on_order < reorder_point;

CREATE TABLE lots (
  id TEXT PRIMARY KEY,
  sku TEXT, warehouse_id TEXT,
  qty INT,
  expires_at DATE,
  received_at TIMESTAMPTZ
);
CREATE INDEX lots_sku_wh_exp ON lots(sku, warehouse_id, expires_at);

CREATE TABLE stock_movements (
  id BIGSERIAL PRIMARY KEY,
  external_id TEXT,
  sku TEXT, warehouse_id TEXT,
  type TEXT NOT NULL,                        -- RECEIVE, RESERVE, COMMIT, RELEASE, TRANSFER, ADJUST
  qty INT NOT NULL,                          -- positive = inbound, negative = outbound
  lot_id TEXT REFERENCES lots(id),
  reason TEXT,
  approver_user_id TEXT,
  at TIMESTAMPTZ DEFAULT now(),
  UNIQUE (external_id, type, sku, warehouse_id)
);
CREATE INDEX mv_sku_wh_time ON stock_movements(sku, warehouse_id, at DESC);
CREATE INDEX mv_at_brin ON stock_movements USING BRIN(at);

CREATE TABLE purchase_orders (
  id TEXT PRIMARY KEY,
  supplier_id TEXT,
  status TEXT NOT NULL DEFAULT 'DRAFT',
  expected_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ DEFAULT now()
);
CREATE TABLE purchase_order_lines (
  po_id TEXT REFERENCES purchase_orders(id) ON DELETE CASCADE,
  sku TEXT, warehouse_id TEXT, qty INT,
  PRIMARY KEY (po_id, sku)
);

CREATE TABLE cycle_counts (
  id TEXT PRIMARY KEY,
  warehouse_id TEXT, sku TEXT,
  counted_qty INT, system_qty INT,
  discrepancy INT, reason TEXT,
  at TIMESTAMPTZ DEFAULT now()
);
```

## CAS Examples

```sql
-- Reserve
UPDATE inventory SET reserved = reserved + $1, version = version + 1
WHERE sku = $2 AND warehouse_id = $3 AND on_hand - reserved >= $1;
```

```sql
-- Commit (decrements both onHand and reserved)
UPDATE inventory SET on_hand = on_hand - $1, reserved = reserved - $1, version = version + 1
WHERE sku = $2 AND warehouse_id = $3 AND reserved >= $1;
```

## Indexes & Sharding
- `inv_low_stock` partial powers nightly reorder sweep.
- `mv_at_brin` for time-ordered movement log.
- Shard by warehouse_id.

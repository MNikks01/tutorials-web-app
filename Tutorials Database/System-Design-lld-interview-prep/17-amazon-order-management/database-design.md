# Order Management — Database Design

```sql
CREATE TYPE order_status AS ENUM ('PLACED','ALLOCATED','PARTIALLY_SHIPPED','SHIPPED','DELIVERED','CANCELLED','RETURN_REQUESTED','RETURNED','REFUNDED');
CREATE TYPE shipment_status AS ENUM ('CREATED','PICKED','PACKED','HANDED_TO_CARRIER','IN_TRANSIT','OUT_FOR_DELIVERY','DELIVERED','FAILED');

CREATE TABLE orders (
  id TEXT PRIMARY KEY,
  customer_id TEXT NOT NULL,
  cart_id TEXT, payment_id TEXT,
  status order_status NOT NULL DEFAULT 'PLACED',
  total_minor BIGINT, currency CHAR(3),
  shipping_address JSONB, billing_address JSONB,
  placed_at TIMESTAMPTZ DEFAULT now(),
  idempotency_key TEXT UNIQUE
);
CREATE INDEX orders_customer_time ON orders(customer_id, placed_at DESC);
CREATE INDEX orders_status ON orders(status);

CREATE TABLE order_lines (
  order_id TEXT REFERENCES orders(id) ON DELETE CASCADE,
  line_no INT,
  sku TEXT NOT NULL,
  variant_id TEXT,
  qty INT NOT NULL,
  unit_price_minor BIGINT NOT NULL,
  PRIMARY KEY (order_id, line_no)
);

CREATE TABLE warehouses (
  id TEXT PRIMARY KEY, name TEXT, geo GEOGRAPHY(POINT)
);

CREATE TABLE inventory_allocations (
  id TEXT PRIMARY KEY,
  order_id TEXT REFERENCES orders(id),
  warehouse_id TEXT REFERENCES warehouses(id),
  sku TEXT, qty INT,
  status TEXT NOT NULL DEFAULT 'RESERVED'    -- RESERVED, PICKED, RELEASED
);
CREATE INDEX alloc_order ON inventory_allocations(order_id);

CREATE TABLE shipments (
  id TEXT PRIMARY KEY,
  order_id TEXT REFERENCES orders(id),
  warehouse_id TEXT REFERENCES warehouses(id),
  status shipment_status NOT NULL DEFAULT 'CREATED',
  carrier TEXT, tracking_number TEXT,
  estimated_delivery_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ DEFAULT now()
);
CREATE INDEX ship_order ON shipments(order_id);
CREATE INDEX ship_tracking ON shipments(carrier, tracking_number);

CREATE TABLE shipment_lines (
  shipment_id TEXT REFERENCES shipments(id) ON DELETE CASCADE,
  sku TEXT, qty INT,
  PRIMARY KEY (shipment_id, sku)
);

CREATE TABLE tracking_events (
  id BIGSERIAL PRIMARY KEY,
  shipment_id TEXT REFERENCES shipments(id),
  external_event_id TEXT,    -- carrier event id for idempotent ingestion
  event TEXT, location TEXT, ts TIMESTAMPTZ,
  ingested_at TIMESTAMPTZ DEFAULT now(),
  UNIQUE (shipment_id, external_event_id)
);
CREATE INDEX te_ship_time ON tracking_events(shipment_id, ts DESC);

CREATE TABLE return_requests (
  id TEXT PRIMARY KEY,
  order_id TEXT REFERENCES orders(id),
  status TEXT NOT NULL DEFAULT 'REQUESTED',
  reason TEXT,
  rma_label_url TEXT,
  created_at TIMESTAMPTZ DEFAULT now()
);
CREATE TABLE return_lines (
  return_id TEXT REFERENCES return_requests(id) ON DELETE CASCADE,
  sku TEXT, qty INT,
  PRIMARY KEY (return_id, sku)
);

CREATE TABLE refunds (
  id TEXT PRIMARY KEY,
  order_id TEXT REFERENCES orders(id),
  amount_minor BIGINT, currency CHAR(3),
  payment_id TEXT, status TEXT,
  created_at TIMESTAMPTZ DEFAULT now()
);
```

## Indexes & Sharding
- Shard orders + related by customer_id.
- `tracking_events (shipment_id, ts DESC)` powers tracking page.
- `ship_tracking` for carrier-webhook lookup.

## Outbox

```sql
CREATE TABLE outbox_events (id BIGSERIAL PK, aggregate_id, type, payload JSONB, created_at, published_at);
```

Used for OrderPlaced / ShipmentStatusChanged / TrackingUpdated.

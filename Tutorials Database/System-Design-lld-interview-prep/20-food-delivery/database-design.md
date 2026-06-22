# Food Delivery — Database Design

```sql
CREATE TABLE restaurants (
  id TEXT PRIMARY KEY, name TEXT, geo GEOGRAPHY(POINT),
  prep_time_minutes INT, is_open BOOLEAN, capacity_rpm INT, region TEXT
);
CREATE INDEX rest_geo ON restaurants USING GIST(geo);

CREATE TABLE delivery_partners (
  id TEXT PRIMARY KEY,
  state TEXT NOT NULL DEFAULT 'OFFLINE',
  current_job_id TEXT,
  rating NUMERIC(3,2) DEFAULT 5.0,
  region TEXT,
  last_lat DOUBLE PRECISION, last_lng DOUBLE PRECISION,
  last_seen_at TIMESTAMPTZ,
  version BIGINT NOT NULL DEFAULT 0
);

CREATE TABLE orders (
  id TEXT PRIMARY KEY,
  customer_id TEXT NOT NULL,
  restaurant_id TEXT REFERENCES restaurants(id),
  status TEXT NOT NULL,
  items_minor BIGINT, tax_minor BIGINT, delivery_minor BIGINT, platform_minor BIGINT, tip_minor BIGINT,
  surge_multiplier NUMERIC(4,2), total_minor BIGINT, currency CHAR(3),
  address_to JSONB, scheduled_at TIMESTAMPTZ, placed_at TIMESTAMPTZ DEFAULT now(),
  idempotency_key TEXT UNIQUE,
  region TEXT NOT NULL
);
CREATE INDEX orders_rest_time ON orders(restaurant_id, placed_at DESC);
CREATE INDEX orders_cust_time ON orders(customer_id, placed_at DESC);
CREATE INDEX orders_state_region ON orders(status, region);

CREATE TABLE order_items (
  order_id TEXT REFERENCES orders(id) ON DELETE CASCADE,
  line_no INT, menu_item_id TEXT, qty INT, modifiers JSONB, unit_price_minor BIGINT,
  PRIMARY KEY (order_id, line_no)
);

CREATE TABLE delivery_jobs (
  id TEXT PRIMARY KEY,
  order_id TEXT REFERENCES orders(id) UNIQUE,
  partner_id TEXT REFERENCES delivery_partners(id),
  state TEXT NOT NULL,
  assigned_at TIMESTAMPTZ, picked_up_at TIMESTAMPTZ, delivered_at TIMESTAMPTZ
);
CREATE INDEX dj_partner ON delivery_jobs(partner_id);
CREATE INDEX dj_state_region ON delivery_jobs(state);

CREATE TABLE ratings (
  order_id TEXT,
  by_role TEXT,
  restaurant_rating INT,
  partner_rating INT,
  comment TEXT,
  created_at TIMESTAMPTZ DEFAULT now(),
  PRIMARY KEY (order_id, by_role)
);
```

## Sharding
- Shard `orders`, `delivery_jobs` by region.
- Restaurants smaller, replicated.

# Restaurant Ordering — Database Design

```sql
CREATE TABLE restaurants (id TEXT PRIMARY KEY, name TEXT, tz TEXT, currency CHAR(3));

CREATE TABLE menu_items (
  id TEXT PRIMARY KEY,
  restaurant_id TEXT REFERENCES restaurants(id),
  name TEXT, description TEXT,
  price_minor BIGINT, currency CHAR(3),
  station_id TEXT, available BOOLEAN DEFAULT TRUE
);

CREATE TABLE modifier_groups (
  id TEXT PRIMARY KEY,
  menu_item_id TEXT REFERENCES menu_items(id) ON DELETE CASCADE,
  name TEXT, min_select INT DEFAULT 0, max_select INT DEFAULT 1
);

CREATE TABLE modifiers (
  id TEXT PRIMARY KEY,
  group_id TEXT REFERENCES modifier_groups(id) ON DELETE CASCADE,
  name TEXT, price_delta_minor BIGINT DEFAULT 0
);

CREATE TABLE kitchen_stations (id TEXT PRIMARY KEY, restaurant_id TEXT, name TEXT);

CREATE TABLE tables (
  id TEXT PRIMARY KEY,
  restaurant_id TEXT, label TEXT, capacity INT,
  status TEXT NOT NULL DEFAULT 'EMPTY',
  current_order_id TEXT
);

CREATE TABLE orders (
  id TEXT PRIMARY KEY,
  restaurant_id TEXT, channel TEXT, table_id TEXT,
  status TEXT NOT NULL DEFAULT 'OPEN',
  created_at TIMESTAMPTZ DEFAULT now()
);
CREATE INDEX orders_rest_time ON orders(restaurant_id, created_at DESC);

CREATE TABLE order_items (
  id TEXT PRIMARY KEY,
  order_id TEXT REFERENCES orders(id) ON DELETE CASCADE,
  menu_item_id TEXT, qty INT,
  selected_modifier_ids TEXT[], notes TEXT,
  station_id TEXT,
  unit_price_minor BIGINT, total_minor BIGINT,
  status TEXT NOT NULL DEFAULT 'SENT'
);
CREATE INDEX oi_station_status ON order_items(station_id, status);
CREATE INDEX oi_order ON order_items(order_id);

CREATE TABLE bills (
  id TEXT PRIMARY KEY,
  order_id TEXT REFERENCES orders(id) UNIQUE,
  subtotal_minor BIGINT, tax_minor BIGINT, tip_minor BIGINT, total_minor BIGINT,
  currency CHAR(3)
);

CREATE TABLE bill_splits (
  id TEXT PRIMARY KEY,
  bill_id TEXT REFERENCES bills(id) ON DELETE CASCADE,
  strategy TEXT, params JSONB,
  amount_minor BIGINT, status TEXT DEFAULT 'PENDING'
);

CREATE TABLE payments (
  id TEXT PRIMARY KEY,
  bill_split_id TEXT REFERENCES bill_splits(id),
  amount_minor BIGINT, method TEXT, status TEXT, provider_ref TEXT
);
```

Indexes: `oi_station_status` is the KDS read path. `orders_rest_time` powers POS history.

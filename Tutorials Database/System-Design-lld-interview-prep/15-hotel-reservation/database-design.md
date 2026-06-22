# Hotel Reservation — Database Design

```sql
CREATE TABLE properties (
  id TEXT PRIMARY KEY,
  name TEXT, address TEXT, city TEXT, country CHAR(2),
  geo GEOGRAPHY(POINT), stars INT, amenities TEXT[] DEFAULT '{}',
  status TEXT NOT NULL DEFAULT 'ACTIVE'
);
CREATE INDEX prop_city ON properties(city);
CREATE INDEX prop_geo ON properties USING GIST(geo);
CREATE INDEX prop_amen_gin ON properties USING GIN(amenities);

CREATE TABLE room_types (
  id TEXT PRIMARY KEY,
  property_id TEXT REFERENCES properties(id),
  name TEXT, capacity INT, count INT
);

CREATE TABLE rate_plans (
  id TEXT PRIMARY KEY,
  property_id TEXT REFERENCES properties(id),
  name TEXT, refundable BOOLEAN, meals_included BOOLEAN,
  base_price_minor BIGINT, currency CHAR(3),
  cancellation_policy JSONB
);

CREATE TABLE inventory_days (
  property_id TEXT, room_type_id TEXT, date DATE,
  available INT NOT NULL, sold INT DEFAULT 0, held INT DEFAULT 0,
  version BIGINT DEFAULT 0,
  PRIMARY KEY (property_id, room_type_id, date)
);

CREATE TABLE guests (id TEXT PRIMARY KEY, name TEXT, email TEXT, phone TEXT);

CREATE TABLE reservations (
  id TEXT PRIMARY KEY,
  guest_id TEXT REFERENCES guests(id),
  property_id TEXT, room_type_id TEXT, rate_plan_id TEXT,
  check_in DATE, check_out DATE, nights INT,
  status TEXT NOT NULL,
  total_minor BIGINT, currency CHAR(3),
  rate_plan_snapshot JSONB,
  idempotency_key TEXT UNIQUE,
  hold_expires_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ DEFAULT now()
);
CREATE INDEX res_property_dates ON reservations(property_id, check_in);
CREATE INDEX res_guest ON reservations(guest_id, created_at DESC);

CREATE TABLE payments (
  id TEXT PRIMARY KEY, reservation_id TEXT REFERENCES reservations(id),
  amount_minor BIGINT, currency CHAR(3), status TEXT, provider_ref TEXT
);
```

## Critical Query (date range CAS)

```sql
WITH range_update AS (
  UPDATE inventory_days
  SET held = held + 1, version = version + 1
  WHERE property_id = $1 AND room_type_id = $2
    AND date >= $3 AND date < $4
    AND available - sold - held >= 1
  RETURNING date
)
SELECT count(*) FROM range_update;
-- if count != nights -> rollback
```

## Indexes
- `inventory_days(property_id, room_type_id, date)` PK is the lock target.
- `prop_geo` powers radius search.
- `res_property_dates` for "list bookings at this property for date".

## Sharding
- Shard properties + inventory + reservations by property_id.
- Cross-property aggregations (e.g., chain dashboards) via async OLAP.

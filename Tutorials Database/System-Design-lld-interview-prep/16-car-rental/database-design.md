# Car Rental — Database Design

```sql
CREATE TABLE locations (
  id TEXT PRIMARY KEY, name TEXT, city TEXT, address TEXT,
  geo GEOGRAPHY(POINT), hours_json JSONB
);

CREATE TABLE vehicle_categories (id TEXT PRIMARY KEY, name TEXT, tier TEXT);

CREATE TABLE vehicles (
  id TEXT PRIMARY KEY, vin TEXT UNIQUE,
  category_id TEXT REFERENCES vehicle_categories(id),
  owner_id TEXT,                    -- null for fleet-owned, set for P2P
  current_location_id TEXT REFERENCES locations(id),
  status TEXT NOT NULL DEFAULT 'AVAILABLE',
  odometer_km INT, fuel_percent INT
);
CREATE INDEX veh_cat_loc ON vehicles(category_id, current_location_id);

CREATE TABLE inventory (
  location_id TEXT, category_id TEXT, date DATE,
  available INT, sold INT DEFAULT 0, held INT DEFAULT 0,
  version BIGINT DEFAULT 0,
  PRIMARY KEY (location_id, category_id, date)
);

CREATE TABLE vehicle_availability (
  vehicle_id TEXT REFERENCES vehicles(id),
  date DATE,
  reserved_by TEXT,
  PRIMARY KEY (vehicle_id, date)
);

CREATE TABLE reservations (
  id TEXT PRIMARY KEY,
  mode TEXT NOT NULL CHECK (mode IN ('CATEGORY','SPECIFIC')),
  category_id TEXT, vehicle_id TEXT,
  pickup_location_id TEXT, dropoff_location_id TEXT,
  pickup_at TIMESTAMPTZ, dropoff_at TIMESTAMPTZ,
  status TEXT NOT NULL,
  total_minor BIGINT, currency CHAR(3),
  customer_id TEXT,
  idempotency_key TEXT UNIQUE,
  hold_expires_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ DEFAULT now()
);
CREATE INDEX res_cust ON reservations(customer_id, created_at DESC);
CREATE INDEX res_pickup ON reservations(pickup_location_id, pickup_at);

CREATE TABLE rental_agreements (
  reservation_id TEXT PRIMARY KEY REFERENCES reservations(id),
  vehicle_id TEXT,
  pickup_odo INT, pickup_fuel INT, pickup_photos TEXT[],
  dropoff_odo INT, dropoff_fuel INT, dropoff_photos TEXT[],
  damages JSONB
);

CREATE TABLE add_ons (
  id TEXT PRIMARY KEY, reservation_id TEXT REFERENCES reservations(id) ON DELETE CASCADE,
  type TEXT, params JSONB, price_minor BIGINT
);
```

## Notes
- For SPECIFIC mode reservation, populate `vehicle_availability` rows for the date range.
- For CATEGORY mode, use `inventory` counter.
- `vehicle.current_location_id` updated on dropoff to support one-way logistics.

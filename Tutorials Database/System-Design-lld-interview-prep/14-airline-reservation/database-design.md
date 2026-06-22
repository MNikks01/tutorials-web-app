# Airline Reservation — Database Design

```sql
CREATE TABLE airports (code CHAR(3) PRIMARY KEY, name TEXT, tz TEXT, country CHAR(2));
CREATE TABLE aircraft (id TEXT PRIMARY KEY, model TEXT, seat_map JSONB);

CREATE TABLE flights (
  id TEXT PRIMARY KEY,
  airline_code CHAR(2), flight_number TEXT,
  from_code CHAR(3) REFERENCES airports(code),
  to_code CHAR(3) REFERENCES airports(code),
  dep_time_local TIME, arr_time_local TIME,
  aircraft_type TEXT,
  UNIQUE (airline_code, flight_number)
);

CREATE TABLE flight_instances (
  id TEXT PRIMARY KEY,
  flight_id TEXT REFERENCES flights(id),
  dep_utc TIMESTAMPTZ NOT NULL,
  arr_utc TIMESTAMPTZ NOT NULL,
  aircraft_id TEXT REFERENCES aircraft(id),
  status TEXT NOT NULL DEFAULT 'SCHEDULED' CHECK (status IN ('SCHEDULED','DELAYED','CANCELLED','FLOWN'))
);
CREATE INDEX fi_dep ON flight_instances(dep_utc);
CREATE INDEX fi_from_dep ON flight_instances(flight_id, dep_utc);

CREATE TABLE fare_classes (
  code TEXT, flight_id TEXT,
  refundable BOOLEAN, changeable BOOLEAN, baggage_kg INT,
  PRIMARY KEY (flight_id, code)
);

CREATE TABLE inventory (
  flight_instance_id TEXT REFERENCES flight_instances(id),
  fare_class TEXT,
  authorized INT NOT NULL,
  sold INT NOT NULL DEFAULT 0,
  held INT NOT NULL DEFAULT 0,
  version BIGINT NOT NULL DEFAULT 0,
  PRIMARY KEY (flight_instance_id, fare_class)
);

CREATE TABLE seats (
  flight_instance_id TEXT REFERENCES flight_instances(id),
  row INT, col CHAR(1),
  class TEXT, features TEXT[] DEFAULT '{}',
  pnr_id TEXT,
  PRIMARY KEY (flight_instance_id, row, col)
);
CREATE INDEX seats_pnr ON seats(pnr_id);

CREATE TABLE pnrs (
  id TEXT PRIMARY KEY,
  status TEXT NOT NULL,
  total_minor BIGINT, currency CHAR(3),
  hold_expires_at TIMESTAMPTZ,
  contact_email TEXT, contact_phone TEXT,
  idempotency_key TEXT UNIQUE,
  created_at TIMESTAMPTZ DEFAULT now()
);

CREATE TABLE passengers (
  id TEXT PRIMARY KEY,
  pnr_id TEXT REFERENCES pnrs(id) ON DELETE CASCADE,
  first_name TEXT, last_name TEXT, dob DATE, gender CHAR(1),
  doc_type TEXT, doc_number TEXT
);

CREATE TABLE segments (
  id TEXT PRIMARY KEY,
  pnr_id TEXT REFERENCES pnrs(id) ON DELETE CASCADE,
  flight_instance_id TEXT REFERENCES flight_instances(id),
  fare_class TEXT,
  status TEXT
);
CREATE INDEX seg_fi ON segments(flight_instance_id);

CREATE TABLE ancillaries (
  id TEXT PRIMARY KEY,
  pnr_id TEXT REFERENCES pnrs(id) ON DELETE CASCADE,
  segment_id TEXT REFERENCES segments(id),
  passenger_id TEXT REFERENCES passengers(id),
  type TEXT, params JSONB, price_minor BIGINT
);

CREATE TABLE fare_rules (
  flight_id TEXT, fare_class TEXT,
  hours_before_dep INT, refund_pct INT, change_fee_minor BIGINT,
  PRIMARY KEY (flight_id, fare_class, hours_before_dep)
);

CREATE TABLE payments (
  id TEXT PRIMARY KEY,
  pnr_id TEXT REFERENCES pnrs(id),
  amount_minor BIGINT, currency CHAR(3),
  status TEXT, provider_ref TEXT,
  created_at TIMESTAMPTZ DEFAULT now()
);
```

## Critical Queries

```sql
-- Inventory hold (CAS)
UPDATE inventory
SET held = held + $1, version = version + 1
WHERE flight_instance_id = $2 AND fare_class = $3
  AND authorized - sold - held >= $1
RETURNING authorized - sold - held AS remaining;
```

```sql
-- Seat assignment
UPDATE seats SET pnr_id = $1
WHERE flight_instance_id = $2 AND row = $3 AND col = $4 AND pnr_id IS NULL
RETURNING row, col;
```

## Sharding
Shard pnrs/passengers/segments by pnr_id. Inventory and flights are smaller; can live on a central shard.

## Indexes
- `fi_dep` for search by date.
- `seg_fi` to enumerate PNRs on a flight for disruption handling.
- `seats_pnr` to fetch a PNR's seats.

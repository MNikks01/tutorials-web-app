# Ride Sharing — Database Design

## Postgres (Authoritative for rides, drivers, payments)

```sql
CREATE TABLE users (
    id TEXT PRIMARY KEY,
    role TEXT NOT NULL CHECK (role IN ('RIDER','DRIVER','BOTH')),
    name TEXT, phone TEXT UNIQUE, email TEXT,
    rating NUMERIC(3,2) DEFAULT 5.0,
    region TEXT NOT NULL,
    created_at TIMESTAMPTZ DEFAULT now()
);

CREATE TABLE vehicles (
    id TEXT PRIMARY KEY,
    driver_id TEXT REFERENCES users(id),
    plate TEXT NOT NULL,
    type TEXT NOT NULL, model TEXT, color TEXT, capacity INT NOT NULL
);

CREATE TYPE driver_state AS ENUM ('OFFLINE','ONLINE_IDLE','EN_ROUTE_TO_PICKUP','AT_PICKUP','EN_ROUTE_TO_DROP');

CREATE TABLE drivers (
    user_id TEXT PRIMARY KEY REFERENCES users(id),
    vehicle_id TEXT REFERENCES vehicles(id),
    state driver_state NOT NULL DEFAULT 'OFFLINE',
    current_ride_id TEXT,
    last_lat DOUBLE PRECISION, last_lng DOUBLE PRECISION,
    last_seen_at TIMESTAMPTZ,
    version BIGINT NOT NULL DEFAULT 0
);
CREATE INDEX drivers_state ON drivers(state) WHERE state <> 'OFFLINE';

CREATE TYPE ride_state AS ENUM ('REQUESTED','MATCHED','ARRIVED','IN_RIDE','COMPLETED','CANCELLED');

CREATE TABLE rides (
    id TEXT PRIMARY KEY,
    rider_id TEXT REFERENCES users(id),
    driver_id TEXT REFERENCES users(id),
    vehicle_id TEXT REFERENCES vehicles(id),
    pickup_lat DOUBLE PRECISION, pickup_lng DOUBLE PRECISION, pickup_addr TEXT,
    drop_lat DOUBLE PRECISION, drop_lng DOUBLE PRECISION, drop_addr TEXT,
    vehicle_type TEXT NOT NULL,
    state ride_state NOT NULL,
    fare_estimate_min_minor BIGINT, fare_estimate_max_minor BIGINT,
    surge_multiplier NUMERIC(4,2) DEFAULT 1.0,
    distance_km NUMERIC(6,2), duration_minutes INT,
    final_fare_minor BIGINT, currency CHAR(3),
    requested_at TIMESTAMPTZ DEFAULT now(),
    matched_at TIMESTAMPTZ, started_at TIMESTAMPTZ, completed_at TIMESTAMPTZ,
    idempotency_key TEXT UNIQUE,
    region TEXT NOT NULL
);
CREATE INDEX rides_state_region ON rides(state, region);
CREATE INDEX rides_rider_time ON rides(rider_id, requested_at DESC);
CREATE INDEX rides_driver_time ON rides(driver_id, requested_at DESC);
CREATE INDEX rides_requested_brin ON rides USING BRIN(requested_at);

CREATE TABLE ride_events (
    id BIGSERIAL PRIMARY KEY,
    ride_id TEXT REFERENCES rides(id),
    event_type TEXT NOT NULL,
    payload JSONB,
    occurred_at TIMESTAMPTZ DEFAULT now()
);
CREATE INDEX ride_events_ride ON ride_events(ride_id, occurred_at);

-- Sampled history — only every 10th GPS ping
CREATE TABLE driver_location_history (
    driver_id TEXT,
    ts TIMESTAMPTZ,
    lat DOUBLE PRECISION, lng DOUBLE PRECISION,
    speed_kmph NUMERIC(5,2),
    PRIMARY KEY (driver_id, ts)
);
CREATE INDEX dlh_ts_brin ON driver_location_history USING BRIN(ts);

CREATE TABLE payments (
    id TEXT PRIMARY KEY,
    ride_id TEXT REFERENCES rides(id) UNIQUE,
    amount_minor BIGINT NOT NULL,
    currency CHAR(3),
    status TEXT NOT NULL,
    wallet_txn_id TEXT,
    created_at TIMESTAMPTZ DEFAULT now()
);

CREATE TABLE ratings (
    ride_id TEXT,
    rated_by TEXT,
    value INT CHECK (value BETWEEN 1 AND 5),
    comment TEXT,
    created_at TIMESTAMPTZ DEFAULT now(),
    PRIMARY KEY (ride_id, rated_by)
);

CREATE TABLE idempotency_keys (
    key TEXT PRIMARY KEY,
    user_id TEXT,
    response_body JSONB,
    created_at TIMESTAMPTZ DEFAULT now()
);
```

### Critical Queries

**Assign driver to ride (CAS):**
```sql
WITH d AS (
  UPDATE drivers
  SET state='EN_ROUTE_TO_PICKUP', current_ride_id=$1, version=version+1
  WHERE user_id=$2 AND state='ONLINE_IDLE'
  RETURNING user_id
)
UPDATE rides SET state='MATCHED', driver_id=$2, matched_at=now()
WHERE id=$1 AND state='REQUESTED' AND EXISTS (SELECT 1 FROM d);
```

If no rows updated → race lost.

**Ride state transition guards** in application + DB CHECK constraint via trigger.

### Indexes Rationale

- `rides_state_region` powers matcher lookups for region's active requests.
- `drivers_state` partial — only online drivers, fast scans.
- BRIN on time columns — append-mostly + time-ordered.

## Redis (Hot Path)

**Geo set per region:**
```
GEOADD region:blr:idle:sedan <lng> <lat> <driverId>
GEOSEARCH region:blr:idle:sedan FROMLONLAT <lng> <lat> BYRADIUS 5 km ASC COUNT 10
```

**Per-driver lock:**
```
SET driver:<id>:lock <rideId> NX EX 30
```

**Surge cache:**
```
HSET surge:blr:cell:<h3_index> sedan 1.4 mini 1.2
```

## Sharding

- Shard `rides`, `drivers` by `region`.
- Cross-region rare; no JOINs across shards.
- `ride_events` follows the shard of its ride.

## NoSQL Alternative (Cassandra for location history)

```cql
CREATE TABLE driver_location_history (
    driver_id text,
    day date,
    ts timeuuid,
    lat double, lng double,
    PRIMARY KEY ((driver_id, day), ts)
) WITH CLUSTERING ORDER BY (ts DESC);
```

Time-bucketed partitioning prevents hot partitions.

## Retention

- `rides`: 7 years (regulatory + analytics). Move > 18 months to cold.
- `driver_location_history`: 90 days hot, longer in cold tier.
- `ride_events`: same as rides.

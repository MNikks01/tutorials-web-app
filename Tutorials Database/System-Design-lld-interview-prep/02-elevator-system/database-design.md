# Elevator System — Database Design

The elevator controller is mostly an **in-memory** system. Persistence is used for:
1. Configuration (buildings, elevators, floors).
2. Audit + telemetry (every state transition, every request).
3. Recovery state on controller restart.

## SQL Design (Postgres)

```sql
CREATE TABLE buildings (
    id          TEXT PRIMARY KEY,
    name        TEXT NOT NULL,
    address     TEXT,
    min_floor   INT  NOT NULL,
    max_floor   INT  NOT NULL,
    mode        TEXT NOT NULL DEFAULT 'NORMAL'
);

CREATE TABLE elevators (
    id              TEXT PRIMARY KEY,
    building_id     TEXT NOT NULL REFERENCES buildings(id),
    capacity_kg     INT  NOT NULL,
    max_passengers  INT  NOT NULL,
    status          TEXT NOT NULL DEFAULT 'IN_SERVICE'  -- IN_SERVICE | OUT_OF_SERVICE | MAINTENANCE
);

CREATE TABLE elevator_state_snapshot (
    elevator_id     TEXT PRIMARY KEY REFERENCES elevators(id),
    current_floor   INT  NOT NULL,
    direction       TEXT NOT NULL,
    state           TEXT NOT NULL,
    queue           INT[] NOT NULL DEFAULT '{}',
    updated_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Append-only audit
CREATE TABLE elevator_events (
    id              BIGSERIAL PRIMARY KEY,
    building_id     TEXT NOT NULL,
    elevator_id     TEXT,
    event_type      TEXT NOT NULL,       -- STATE_CHANGE, REQUEST, ASSIGNMENT, HEARTBEAT_MISSED, MODE_CHANGE
    payload         JSONB NOT NULL,
    occurred_at     TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX events_building_time ON elevator_events(building_id, occurred_at DESC);
CREATE INDEX events_elevator_time ON elevator_events(elevator_id, occurred_at DESC);
CREATE INDEX events_occurred_at_brin ON elevator_events USING BRIN(occurred_at);

CREATE TABLE hall_requests (
    id              TEXT PRIMARY KEY,
    building_id     TEXT NOT NULL,
    floor           INT  NOT NULL,
    direction       TEXT NOT NULL,
    assigned_elevator TEXT,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
    served_at       TIMESTAMPTZ
);
CREATE INDEX hall_req_open ON hall_requests(building_id, served_at) WHERE served_at IS NULL;
```

### Notes

- `elevator_state_snapshot` is overwritten on every state change. On controller restart we restore from here.
- `elevator_events` is append-only — ideal for incident review, SLA dashboards, and ML training data for destination dispatch.
- Snapshot vs. log: keep both. Snapshot for fast recovery; log for forensic replay.

### Indexes

- `events_occurred_at_brin` is BRIN because the table is huge (every state transition) and time-ordered.
- `hall_req_open` partial index only covers unresolved requests → small + fast for the dispatcher's recovery query.

## NoSQL Design (Cassandra)

For very large fleets (thousands of buildings), Cassandra wins on event ingestion.

### Tables

```cql
CREATE TABLE elevator_events (
    building_id   text,
    bucket_hour   timestamp,
    occurred_at   timeuuid,
    event_type    text,
    elevator_id   text,
    payload       text,
    PRIMARY KEY ((building_id, bucket_hour), occurred_at)
) WITH CLUSTERING ORDER BY (occurred_at DESC);
```

Partition by `(building_id, bucket_hour)` prevents hot partitions. Time-bucketed queries become single-partition reads.

### Pros / Cons

| | Pros | Cons |
|---|---|---|
| Postgres | ACID, JOINs, simple ops | Single-node write ceiling |
| Cassandra | Huge ingest, multi-region by default | No JOINs; eventual consistency |

For ≤ 1000 buildings: Postgres. Beyond: Postgres + Cassandra (Postgres for control plane, Cassandra for telemetry).

## Embedding vs. Referencing

- Embed: `elevators[]` inside building docs only if elevator count is small and fixed (≤ 20). Past that, reference.
- Reference: events always reference IDs; never embed events in the building doc (they would grow unbounded).

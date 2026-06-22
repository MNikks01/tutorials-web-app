# Multi-Elevator Management — Database Design

Persistent state is **configuration + telemetry**; live dispatch state is in-memory.

```sql
CREATE TABLE banks (
  id TEXT PRIMARY KEY,
  building_id TEXT NOT NULL REFERENCES buildings(id),
  name TEXT NOT NULL,
  bank_type TEXT NOT NULL CHECK (bank_type IN ('LOW_RISE','HIGH_RISE','FREIGHT','VIP')),
  min_floor INT NOT NULL,
  max_floor INT NOT NULL,
  mode TEXT NOT NULL DEFAULT 'NORMAL'
);

CREATE TABLE bank_elevators (
  bank_id TEXT REFERENCES banks(id),
  elevator_id TEXT REFERENCES elevators(id),
  PRIMARY KEY (bank_id, elevator_id)
);

CREATE TABLE elevator_zones (
  elevator_id TEXT REFERENCES elevators(id),
  rule_type TEXT NOT NULL,                -- FLOOR_RANGE, EXPRESS
  params JSONB NOT NULL,
  PRIMARY KEY (elevator_id, rule_type)
);

CREATE TABLE dispatch_decisions (
  id BIGSERIAL PRIMARY KEY,
  bank_id TEXT NOT NULL,
  call_id TEXT NOT NULL,
  call_type TEXT NOT NULL,                -- HALL | DESTINATION
  origin_floor INT,
  destination_floor INT,
  elevator_id TEXT NOT NULL,
  expected_wait_sec INT,
  expected_ride_sec INT,
  actual_wait_sec INT,
  actual_ride_sec INT,
  mode_at_decision TEXT,
  decided_at TIMESTAMPTZ DEFAULT now()
);
CREATE INDEX dec_bank_time ON dispatch_decisions(bank_id, decided_at DESC);
CREATE INDEX dec_time_brin ON dispatch_decisions USING BRIN(decided_at);

CREATE TABLE bank_mode_history (
  bank_id TEXT,
  ts TIMESTAMPTZ DEFAULT now(),
  mode TEXT NOT NULL,
  reason TEXT,
  PRIMARY KEY (bank_id, ts)
);

CREATE TABLE leader_locks (
  resource TEXT PRIMARY KEY,              -- 'bank:bank_high_rise'
  holder TEXT NOT NULL,                   -- 'node-2'
  acquired_at TIMESTAMPTZ DEFAULT now(),
  lease_expires_at TIMESTAMPTZ NOT NULL
);
```

Decision telemetry powers offline analysis: actual vs expected ETAs feed the next iteration of the cost function. Storage growth ≈ 30 K decisions/day per bank × 200 B = 6 MB/day per bank — trivial.

Leader lock uses lease + heartbeat (poll DB) or delegate to etcd/Zookeeper for sub-second failover.

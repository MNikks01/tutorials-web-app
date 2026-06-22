# URL Shortener — Database Design

## SQL (Postgres) — Recommended

```sql
CREATE TYPE url_status AS ENUM ('ACTIVE','EXPIRED','DELETED','BLOCKED');

CREATE TABLE urls (
    alias TEXT PRIMARY KEY,
    long_url TEXT NOT NULL,
    long_url_hash BYTEA NOT NULL,             -- SHA256(longUrl) for dedup lookup
    owner_id TEXT,
    is_custom BOOLEAN NOT NULL DEFAULT FALSE,
    status url_status NOT NULL DEFAULT 'ACTIVE',
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    expires_at TIMESTAMPTZ,
    tags TEXT[] DEFAULT '{}',
    CHECK (length(alias) BETWEEN 3 AND 32)
);

-- Dedup: same (owner, longUrl) → same alias (optional UX)
CREATE INDEX urls_owner_hash ON urls(owner_id, long_url_hash);
CREATE INDEX urls_expires ON urls(expires_at) WHERE status='ACTIVE' AND expires_at IS NOT NULL;
CREATE INDEX urls_owner_created ON urls(owner_id, created_at DESC);
CREATE INDEX urls_tags_gin ON urls USING GIN(tags);

-- Global counter for auto-alias generation
CREATE SEQUENCE alias_counter MINVALUE 100000000 CACHE 1;  -- start at 6-char range

-- Range reservations (for per-node range allocator)
CREATE TABLE alias_ranges (
    node_id TEXT PRIMARY KEY,
    range_start BIGINT NOT NULL,
    range_end BIGINT NOT NULL,
    reserved_at TIMESTAMPTZ DEFAULT now()
);

-- Click events (write-heavy, time-bucketed)
CREATE TABLE click_events (
    id BIGSERIAL PRIMARY KEY,
    alias TEXT NOT NULL,
    ts TIMESTAMPTZ NOT NULL DEFAULT now(),
    ip_hash BYTEA,
    ua_hash BYTEA,
    referer TEXT,
    country CHAR(2)
);
CREATE INDEX click_alias_ts ON click_events(alias, ts DESC);
CREATE INDEX click_ts_brin ON click_events USING BRIN(ts);

-- Rolled-up daily counters (for fast UI)
CREATE TABLE click_daily (
    alias TEXT,
    day DATE,
    clicks BIGINT NOT NULL DEFAULT 0,
    PRIMARY KEY (alias, day)
);

CREATE TABLE blocked_domains (
    domain TEXT PRIMARY KEY,
    reason TEXT,
    added_at TIMESTAMPTZ DEFAULT now()
);

CREATE TABLE idempotency_keys (
    key TEXT PRIMARY KEY,
    user_id TEXT,
    response_body JSONB,
    created_at TIMESTAMPTZ DEFAULT now()
);
```

### Indexes Rationale

- `urls (alias)` PK is the redirect lookup.
- `urls_owner_hash` → "did this user already shorten this URL?"
- `urls_expires` partial → expiry sweeper scans only active expiring rows.
- `click_ts_brin` for huge time-ordered event table.
- `click_daily` is the dashboard's read path; live counters in Redis update it asynchronously.

### Custom Alias Insert

```sql
INSERT INTO urls (alias, long_url, long_url_hash, owner_id, is_custom)
VALUES ($1, $2, sha256($2::bytea), $3, TRUE)
ON CONFLICT (alias) DO NOTHING
RETURNING alias;
```

If `RETURNING` is empty, alias is taken → 409.

### Range Allocation

```sql
WITH new_range AS (
  SELECT nextval('alias_counter') AS s
)
INSERT INTO alias_ranges (node_id, range_start, range_end)
SELECT $1, s, s + 99999 FROM new_range
ON CONFLICT (node_id) DO UPDATE
  SET range_start = EXCLUDED.range_start,
      range_end   = EXCLUDED.range_end,
      reserved_at = now();
```

## NoSQL (DynamoDB) — Alternative

For very high read throughput with multi-region:

```
Table urls
  PK: alias
  Attrs: longUrl, ownerId, createdAt, expiresAt, status

GSI by owner
  PK: ownerId
  SK: createdAt
```

- Conditional writes for custom alias: `ConditionExpression: attribute_not_exists(alias)`.
- TTL attribute auto-deletes expired rows.
- Streams → analytics pipeline.

Pros: low latency at any scale, multi-region native. Cons: no JOINs; aggregation harder.

For most operators, Postgres + Redis suffices. DynamoDB shines past 100K rps.

## Sharding

- Shard `urls` by `alias` prefix (first 1–2 chars) if needed.
- `click_events` partitioned by month for retention + drop.
- `click_daily` per-shard with rollup to global.

## Retention

- `click_events`: 90 days hot; older → S3 / ClickHouse cold tier.
- `urls`: forever (deleted aliases tombstoned).
- `click_daily`: keep forever (small).

## NoSQL Click Storage

Time-series databases (ClickHouse / InfluxDB) excel here:

```sql
CREATE TABLE clicks (
    ts DateTime, alias String, country FixedString(2), ip_hash UInt64
) ENGINE = MergeTree ORDER BY (alias, ts);
```

ClickHouse handles billions of rows with sub-second analytical queries.

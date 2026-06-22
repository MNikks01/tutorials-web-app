# Module 29: TimescaleDB

## Introduction

TimescaleDB is a PostgreSQL extension that adds time-series capabilities to PostgreSQL. If you already use PostgreSQL, TimescaleDB lets you handle time-series workloads with familiar SQL — no new query language, no new operational tooling.

## Why It Exists

InfluxDB and Prometheus are great for pure metrics, but many applications need time-series queries alongside relational data (JOINing metrics with user profiles, for example). TimescaleDB lets you do both in one database.

## Internal Architecture

```mermaid
graph TD
    subgraph "TimescaleDB on PostgreSQL"
        SQL[Standard SQL Interface]
        SQL --> Hypertable[Hypertable - Virtual Table]
        Hypertable --> C1[Chunk: Jan 1-7]
        Hypertable --> C2[Chunk: Jan 8-14]
        Hypertable --> C3[Chunk: Jan 15-21]
        
        C1 --> PG1[PostgreSQL Table - Partitioned]
        C2 --> PG2[PostgreSQL Table - Partitioned]
        C3 --> PG3[PostgreSQL Table - Partitioned]
    end
```

A **hypertable** is a virtual table that automatically partitions data into time-based **chunks** (default: 7 days). Each chunk is a regular PostgreSQL table, so all PostgreSQL features work: indexes, JOINs, foreign keys, JSONB, extensions.

## Core Concepts

### Creating a Hypertable

```sql
-- Regular PostgreSQL table
CREATE TABLE metrics (
    time TIMESTAMPTZ NOT NULL,
    host VARCHAR(50) NOT NULL,
    metric VARCHAR(50) NOT NULL,
    value DOUBLE PRECISION NOT NULL
);

-- Convert to hypertable (automatic time-based partitioning)
SELECT create_hypertable('metrics', 'time');

-- Insert data normally — TimescaleDB routes to the right chunk
INSERT INTO metrics (time, host, metric, value)
VALUES (NOW(), 'server-1', 'cpu_usage', 45.2);
```

### Time-Series Queries (Standard SQL)

```sql
-- Average CPU per host, 5-minute buckets
SELECT 
  time_bucket('5 minutes', time) AS bucket,
  host,
  AVG(value) AS avg_cpu
FROM metrics
WHERE metric = 'cpu_usage' AND time > NOW() - INTERVAL '1 hour'
GROUP BY bucket, host
ORDER BY bucket DESC;

-- First/last value per bucket (gap-filling)
SELECT 
  time_bucket_gapfill('1 hour', time) AS bucket,
  host,
  AVG(value) AS avg_value,
  locf(AVG(value)) AS filled_value  -- Last Observation Carried Forward
FROM metrics
WHERE metric = 'temperature' AND time BETWEEN '2024-01-01' AND '2024-01-02'
GROUP BY bucket, host;

-- Moving average
SELECT 
  time,
  value,
  AVG(value) OVER (ORDER BY time ROWS BETWEEN 6 PRECEDING AND CURRENT ROW) AS moving_avg
FROM metrics
WHERE metric = 'cpu_usage' AND host = 'server-1';
```

### Continuous Aggregates (Materialized Rollups)

```sql
-- Automatically maintained 1-hour rollups
CREATE MATERIALIZED VIEW metrics_hourly
WITH (timescaledb.continuous) AS
SELECT 
  time_bucket('1 hour', time) AS bucket,
  host,
  metric,
  AVG(value) AS avg_value,
  MIN(value) AS min_value,
  MAX(value) AS max_value,
  COUNT(*) AS sample_count
FROM metrics
GROUP BY bucket, host, metric;

-- Refresh policy: keep rollups updated
SELECT add_continuous_aggregate_policy('metrics_hourly',
  start_offset => INTERVAL '3 hours',
  end_offset => INTERVAL '1 hour',
  schedule_interval => INTERVAL '1 hour'
);

-- Query the rollup (fast!)
SELECT * FROM metrics_hourly
WHERE bucket > NOW() - INTERVAL '7 days' AND host = 'server-1';
```

### Retention Policies

```sql
-- Automatically drop chunks older than 30 days
SELECT add_retention_policy('metrics', INTERVAL '30 days');

-- Keep rollups longer than raw data
-- Raw: 30 days
-- Hourly rollups: 1 year
-- Daily rollups: forever
```

### Compression

```sql
-- Enable compression (columnar compression on old chunks)
ALTER TABLE metrics SET (
  timescaledb.compress,
  timescaledb.compress_segmentby = 'host,metric',
  timescaledb.compress_orderby = 'time DESC'
);

-- Automatically compress chunks older than 7 days
SELECT add_compression_policy('metrics', INTERVAL '7 days');

-- Compression typically achieves 90-95% reduction
```

### Using with Node.js

```javascript
const { Pool } = require('pg');
const pool = new Pool({ connectionString: 'postgresql://localhost/tsdb' });

// It's just PostgreSQL — use the pg driver
app.get('/api/metrics', async (req, res) => {
  const { host, interval = '5 minutes', range = '1 hour' } = req.query;
  
  const result = await pool.query(`
    SELECT 
      time_bucket($1::interval, time) AS bucket,
      AVG(value) AS avg_value,
      MAX(value) AS max_value
    FROM metrics
    WHERE host = $2 AND metric = 'cpu_usage' AND time > NOW() - $3::interval
    GROUP BY bucket
    ORDER BY bucket
  `, [interval, host, range]);
  
  res.json(result.rows);
});
```

## TimescaleDB vs InfluxDB

| Feature | TimescaleDB | InfluxDB |
|---------|-------------|----------|
| **Query language** | SQL | Flux |
| **JOINs** | Full SQL JOINs | Limited |
| **Relational data** | Native PostgreSQL tables | Not supported |
| **Compression** | 90-95% | 95%+ (Gorilla encoding) |
| **Extensions** | PostGIS, pgvector, etc. | None |
| **Ecosystem** | PostgreSQL ecosystem | InfluxDB ecosystem |
| **Best for** | Mixed workloads (relational + time-series) | Pure metrics/IoT |

## Common Mistakes

1. **Not enabling compression** — uncompressed time-series data uses 10x more storage
2. **Not creating continuous aggregates** — querying raw data for dashboards is slow
3. **Missing chunk_time_interval tuning** — default 7 days may not fit your data volume
4. **Forgetting retention policies** — data grows unbounded

## Summary

TimescaleDB is the best choice when you need time-series capabilities alongside relational data. It's PostgreSQL — so you get SQL, JOINs, extensions, and the entire PostgreSQL ecosystem. Continuous aggregates, compression, and retention policies handle the operational side.

# Module 40: Partitioning

## Introduction

Partitioning divides a large table into smaller pieces stored on the same server. Unlike sharding (which distributes across servers), partitioning organizes data within a single database for better query performance and data management.

## Why It Exists

A table with 500M rows has indexes that don't fit in memory, queries that scan too many rows, and maintenance operations (VACUUM, REINDEX) that take hours. Partitioning solves this by allowing the query planner to skip irrelevant partitions.

## Partitioning Strategies

```mermaid
graph TD
    subgraph "Range Partitioning"
        R1["orders_2024_q1: Jan-Mar"]
        R2["orders_2024_q2: Apr-Jun"]
        R3["orders_2024_q3: Jul-Sep"]
        R4["orders_2024_q4: Oct-Dec"]
    end
    
    subgraph "List Partitioning"
        L1["orders_us: country='US'"]
        L2["orders_eu: country IN ('UK','DE','FR')"]
        L3["orders_asia: country IN ('JP','IN','CN')"]
    end
    
    subgraph "Hash Partitioning"
        H1["partition 0: hash(user_id) % 4 = 0"]
        H2["partition 1: hash(user_id) % 4 = 1"]
        H3["partition 2: hash(user_id) % 4 = 2"]
        H4["partition 3: hash(user_id) % 4 = 3"]
    end
```

### PostgreSQL Partitioning

```sql
-- Range partitioning by date
CREATE TABLE orders (
    id BIGSERIAL,
    user_id INTEGER NOT NULL,
    total DECIMAL(10,2),
    created_at TIMESTAMPTZ NOT NULL
) PARTITION BY RANGE (created_at);

CREATE TABLE orders_2024_q1 PARTITION OF orders
    FOR VALUES FROM ('2024-01-01') TO ('2024-04-01');
CREATE TABLE orders_2024_q2 PARTITION OF orders
    FOR VALUES FROM ('2024-04-01') TO ('2024-07-01');

-- Query automatically prunes irrelevant partitions
EXPLAIN SELECT * FROM orders WHERE created_at BETWEEN '2024-02-01' AND '2024-02-28';
-- Only scans orders_2024_q1

-- List partitioning
CREATE TABLE orders_by_region (
    id BIGSERIAL, region TEXT NOT NULL, total DECIMAL
) PARTITION BY LIST (region);

CREATE TABLE orders_us PARTITION OF orders_by_region FOR VALUES IN ('US');
CREATE TABLE orders_eu PARTITION OF orders_by_region FOR VALUES IN ('UK', 'DE', 'FR');

-- Hash partitioning (even distribution)
CREATE TABLE sessions (
    id UUID, user_id INTEGER NOT NULL, data JSONB
) PARTITION BY HASH (user_id);

CREATE TABLE sessions_0 PARTITION OF sessions FOR VALUES WITH (MODULUS 4, REMAINDER 0);
CREATE TABLE sessions_1 PARTITION OF sessions FOR VALUES WITH (MODULUS 4, REMAINDER 1);
CREATE TABLE sessions_2 PARTITION OF sessions FOR VALUES WITH (MODULUS 4, REMAINDER 2);
CREATE TABLE sessions_3 PARTITION OF sessions FOR VALUES WITH (MODULUS 4, REMAINDER 3);
```

## When to Partition

- Tables with > 100M rows
- Time-series data with retention policies (drop old partitions instead of DELETE)
- Multi-tenant data with per-tenant queries
- When VACUUM or REINDEX takes too long

## Summary

Partitioning is a single-server optimization that improves query performance through partition pruning and simplifies maintenance through per-partition operations. It's simpler than sharding and should be tried first.

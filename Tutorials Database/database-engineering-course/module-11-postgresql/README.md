# Module 11: PostgreSQL Deep Dive

## Introduction

PostgreSQL is the world's most advanced open-source relational database. It's the database you should reach for first in any new project unless you have a specific reason not to. This module covers PostgreSQL internals — MVCC, vacuum, WAL, the query planner, locking, replication — at a level that lets you operate it in production with confidence.

## Why It Exists

PostgreSQL was born at UC Berkeley in 1986 as POSTGRES (Post-Ingres). It was designed to support complex data types and extensibility that other databases lacked. Today it supports JSON, full-text search, geospatial data, arrays, and even vector search (pgvector) — making it a viable single-database solution for many applications.

## Internal Architecture

```mermaid
graph TD
    subgraph "Client Connections"
        C1[Node.js App]
        C2[Express API]
    end
    
    subgraph "PostgreSQL Process Architecture"
        PM[Postmaster - Main Process]
        PM --> BE1[Backend Process - Connection 1]
        PM --> BE2[Backend Process - Connection 2]
        PM --> BGW[Background Writer]
        PM --> WALWriter[WAL Writer]
        PM --> Checkpointer[Checkpointer]
        PM --> AutoVac[Autovacuum Launcher]
        PM --> Stats[Stats Collector]
    end
    
    subgraph "Shared Memory"
        BP[Buffer Pool / Shared Buffers]
        WB[WAL Buffers]
        CL[CLOG - Transaction Status]
    end
    
    subgraph "Disk"
        DF[Data Files - Base Directory]
        WF[WAL Files - pg_wal]
        CF[CLOG Files - pg_xact]
    end
    
    C1 --> PM
    C2 --> PM
    BE1 --> BP
    BE2 --> BP
    BGW --> DF
    WALWriter --> WF
    Checkpointer --> DF
```

**Key point**: PostgreSQL uses a **process-per-connection** model. Each client connection gets a dedicated backend process. This is why connection pooling (PgBouncer) is critical — 1000 connections = 1000 processes = 1000 × ~10MB RAM.

## Core Concepts

### 1. MVCC (Multi-Version Concurrency Control)

MVCC is PostgreSQL's core concurrency mechanism. Instead of locking rows for reads, PostgreSQL keeps multiple versions of each row. Readers never block writers; writers never block readers.

```mermaid
graph TD
    subgraph "Row versions for id=1"
        V1["Version 1: name='Alice', xmin=100, xmax=200"]
        V2["Version 2: name='Alicia', xmin=200, xmax=300"]
        V3["Version 3: name='Ali', xmin=300, xmax=∞ (current)"]
    end
    
    TX200["Transaction 200: sees Version 1"]
    TX250["Transaction 250: sees Version 2"]
    TX350["Transaction 350: sees Version 3"]
```

**How it works:**
- Every row has `xmin` (transaction ID that created it) and `xmax` (transaction ID that deleted/updated it)
- UPDATE creates a new row version with a new `xmin` and sets `xmax` on the old version
- Each transaction only sees rows where `xmin < my_txid` and `xmax > my_txid` (or xmax is not set)
- Old versions are cleaned up by VACUUM

```sql
-- See the hidden system columns
SELECT xmin, xmax, ctid, * FROM users WHERE id = 1;
-- xmin: transaction that created this version
-- xmax: transaction that deleted this version (0 = current)
-- ctid: physical location (page, offset)
```

### 2. VACUUM

Because MVCC creates dead tuples on every UPDATE and DELETE, PostgreSQL needs a garbage collector: VACUUM.

```mermaid
graph TD
    A[Table with dead tuples] --> B{VACUUM}
    B --> C[Mark space as reusable]
    B --> D[Update visibility map]
    B --> E[Update free space map]
    
    F[Table with too much bloat] --> G{VACUUM FULL}
    G --> H[Rewrite entire table]
    G --> I[Reclaim disk space to OS]
    G --> J[Exclusive lock - downtime!]
```

```sql
-- Regular VACUUM (no lock, doesn't reclaim disk space)
VACUUM users;

-- VACUUM with ANALYZE (update statistics too)
VACUUM ANALYZE users;

-- VACUUM FULL (rewrites table, exclusive lock — use rarely)
VACUUM FULL users;

-- Check dead tuple accumulation
SELECT relname, n_dead_tup, n_live_tup, 
  ROUND(n_dead_tup::numeric / NULLIF(n_live_tup, 0) * 100, 1) as dead_pct
FROM pg_stat_user_tables 
ORDER BY n_dead_tup DESC;

-- Autovacuum settings (in postgresql.conf)
-- autovacuum = on
-- autovacuum_vacuum_threshold = 50
-- autovacuum_vacuum_scale_factor = 0.2  (vacuum when 20% of table is dead)
-- autovacuum_analyze_threshold = 50
-- autovacuum_analyze_scale_factor = 0.1
```

**Production problem**: Tables with heavy UPDATE/DELETE workloads accumulate dead tuples. If autovacuum can't keep up, the table bloats, queries slow down, and eventually transaction ID wraparound becomes a risk.

### 3. WAL (Write-Ahead Log)

```mermaid
sequenceDiagram
    participant App
    participant BE as Backend
    participant WALBuf as WAL Buffer
    participant WALDisk as WAL on Disk
    participant BufPool as Buffer Pool
    participant DataDisk as Data on Disk

    App->>BE: INSERT INTO users ...
    BE->>WALBuf: Write WAL record
    BE->>BufPool: Modify page in memory
    App->>BE: COMMIT
    BE->>WALDisk: Flush WAL to disk (fsync)
    BE->>App: COMMIT OK
    Note over BufPool,DataDisk: Data page written later by checkpointer
```

**WAL guarantees durability**: The WAL is flushed to disk on COMMIT. If PostgreSQL crashes, it replays the WAL on startup to reconstruct any committed transactions whose data pages weren't written to disk yet.

**WAL is also used for**: Replication (streaming WAL to replicas), point-in-time recovery (PITR), and logical decoding (change data capture).

### 4. Query Planner

```sql
-- See the planner's decision
EXPLAIN (ANALYZE, BUFFERS, VERBOSE) 
SELECT u.name, COUNT(o.id)
FROM users u
JOIN orders o ON u.id = o.user_id
WHERE o.created_at > '2024-01-01'
GROUP BY u.name
ORDER BY COUNT(o.id) DESC
LIMIT 10;

-- Output (example):
-- Limit (actual time=12.5..12.5 rows=10)
--   -> Sort (actual time=12.5..12.5 rows=10)
--     Sort Key: (count(o.id)) DESC
--     Sort Method: top-N heapsort  Memory: 25kB
--     -> HashAggregate (actual time=11.0..11.5 rows=500)
--       Group Key: u.name
--       -> Hash Join (actual time=0.5..8.0 rows=5000)
--         Hash Cond: (o.user_id = u.id)
--         -> Index Scan using idx_orders_created on orders o
--           Index Cond: (created_at > '2024-01-01')
--         -> Hash
--           -> Seq Scan on users u
```

### 5. Locks

```sql
-- View current locks
SELECT 
  l.locktype, l.relation::regclass, l.mode, l.granted,
  a.query, a.state, a.wait_event_type
FROM pg_locks l
JOIN pg_stat_activity a ON l.pid = a.pid
WHERE a.datname = current_database();

-- Lock modes (weakest to strongest):
-- ACCESS SHARE (SELECT)
-- ROW SHARE (SELECT FOR UPDATE)
-- ROW EXCLUSIVE (INSERT, UPDATE, DELETE)
-- SHARE UPDATE EXCLUSIVE (VACUUM, ANALYZE)
-- SHARE (CREATE INDEX)
-- SHARE ROW EXCLUSIVE
-- EXCLUSIVE
-- ACCESS EXCLUSIVE (ALTER TABLE, DROP, VACUUM FULL)
```

### 6. Replication

```mermaid
graph LR
    Primary["Primary (Read/Write)"] -->|WAL Stream| Replica1["Replica 1 (Read-Only)"]
    Primary -->|WAL Stream| Replica2["Replica 2 (Read-Only)"]
    
    App["Node.js App"] -->|Writes| Primary
    App -->|Reads| Replica1
    App -->|Reads| Replica2
```

```sql
-- On primary: postgresql.conf
-- wal_level = replica
-- max_wal_senders = 10
-- synchronous_commit = on  (or 'off' for async replication)

-- Check replication status
SELECT client_addr, state, sent_lsn, write_lsn, flush_lsn, replay_lsn,
  pg_wal_lsn_diff(sent_lsn, replay_lsn) as replication_lag_bytes
FROM pg_stat_replication;
```

### 7. PostgreSQL-Specific Data Types

```sql
-- JSONB: binary JSON with indexing support
CREATE TABLE events (
    id SERIAL PRIMARY KEY,
    data JSONB NOT NULL
);

INSERT INTO events (data) VALUES ('{"type":"click","page":"/home","userId":5}');

-- Query JSONB
SELECT * FROM events WHERE data->>'type' = 'click';
SELECT * FROM events WHERE data @> '{"type":"click"}';

-- Index JSONB
CREATE INDEX idx_events_data ON events USING gin(data);

-- Arrays
CREATE TABLE tags_example (
    id SERIAL PRIMARY KEY,
    tags TEXT[] NOT NULL
);

INSERT INTO tags_example (tags) VALUES (ARRAY['node','express','postgresql']);
SELECT * FROM tags_example WHERE 'node' = ANY(tags);

-- Range types
CREATE TABLE reservations (
    id SERIAL PRIMARY KEY,
    room_id INTEGER,
    during TSRANGE,
    EXCLUDE USING gist (room_id WITH =, during WITH &&) -- prevent overlapping bookings!
);
```

## Production Use Cases

### Connection Pooling with PgBouncer

```ini
# pgbouncer.ini
[databases]
myapp = host=localhost port=5432 dbname=myapp

[pgbouncer]
listen_port = 6432
pool_mode = transaction   # Release connection after each transaction
max_client_conn = 1000    # Accept up to 1000 app connections
default_pool_size = 20    # Only 20 actual PostgreSQL connections
```

Your Node.js app connects to PgBouncer (port 6432), which multiplexes 1000 app connections into 20 PostgreSQL connections.

### Partitioning

```sql
-- Partition orders by month for better performance on time-range queries
CREATE TABLE orders (
    id SERIAL,
    user_id INTEGER,
    total DECIMAL(10,2),
    created_at TIMESTAMP NOT NULL
) PARTITION BY RANGE (created_at);

CREATE TABLE orders_2024_01 PARTITION OF orders
    FOR VALUES FROM ('2024-01-01') TO ('2024-02-01');
CREATE TABLE orders_2024_02 PARTITION OF orders
    FOR VALUES FROM ('2024-02-01') TO ('2024-03-01');

-- Query automatically targets the right partition
SELECT * FROM orders WHERE created_at BETWEEN '2024-01-15' AND '2024-01-20';
-- Only scans orders_2024_01, not the entire table
```

## Common Mistakes

1. **Not using connection pooling** — 500 direct connections consume ~5GB RAM
2. **Ignoring autovacuum** — leads to table bloat and performance degradation
3. **Not monitoring replication lag** — stale reads from replicas
4. **Using VACUUM FULL casually** — it takes an exclusive lock (downtime)
5. **Not setting `random_page_cost = 1.1` on SSDs** — the optimizer assumes spinning disks
6. **Storing large blobs in PostgreSQL** — use object storage (S3) and store the URL

## Best Practices

1. Always use PgBouncer or pgpool-II for connection pooling
2. Monitor autovacuum — ensure it keeps up with dead tuple generation
3. Use `pg_stat_statements` to track query performance
4. Set up streaming replication for high availability
5. Partition large tables by time range
6. Use JSONB for semi-structured data instead of a separate MongoDB
7. Back up with `pg_basebackup` + WAL archiving for point-in-time recovery
8. Use `EXPLAIN (ANALYZE, BUFFERS)` to understand query performance

## Hands-On Labs

### Lab 1: MVCC Exploration
Open two psql sessions. Start transactions in both. Update the same row in one. Observe how the other sees the old version. Explore `xmin`, `xmax`, and `ctid`.

### Lab 2: Vacuum and Bloat
Create a table, insert 1M rows, update all rows 5 times. Check dead tuple count. Run VACUUM. Check again. Measure table size before and after VACUUM FULL.

### Lab 3: Replication Setup
Set up a primary and replica using Docker. Write to the primary. Read from the replica. Measure replication lag.

## Interview Questions

1. **Q: Explain MVCC in PostgreSQL.**
   A: MVCC (Multi-Version Concurrency Control) allows concurrent reads and writes without locking. Each row has hidden columns `xmin` and `xmax` tracking which transaction created and deleted it. UPDATE creates a new row version rather than modifying in place. Each transaction sees a snapshot — only versions committed before it started. Dead versions are cleaned up by VACUUM.

2. **Q: What is VACUUM and why is it necessary?**
   A: VACUUM is PostgreSQL's garbage collector. Because MVCC keeps old row versions for concurrent readers, dead tuples accumulate. VACUUM marks this space as reusable, updates the visibility map (for index-only scans), and updates the free space map. Without VACUUM, tables bloat, queries slow down, and eventually transaction ID wraparound becomes a risk. Autovacuum runs VACUUM automatically.

3. **Q: How does PostgreSQL replication work?**
   A: Streaming replication sends WAL records from the primary to replicas in real time. Replicas replay WAL to stay in sync. Synchronous replication waits for at least one replica to confirm before COMMIT returns (strong consistency, higher latency). Asynchronous replication commits immediately (lower latency, risk of data loss on primary failure). Logical replication sends decoded changes, allowing partial replication and cross-version replication.

## Summary

PostgreSQL's power comes from its internals: MVCC for concurrency without locks, WAL for durability and replication, a cost-based query planner that adapts to data patterns, and extensibility that supports JSON, full-text search, and vectors. Understanding these internals is what makes you a PostgreSQL engineer rather than a PostgreSQL user.

# PostgreSQL Cheatsheet

## Connection
```bash
psql -h localhost -U postgres -d myapp
\l          # list databases
\dt         # list tables
\d+ table   # describe table with details
\di         # list indexes
\x          # toggle expanded display
```

## Performance
```sql
-- Query plan
EXPLAIN (ANALYZE, BUFFERS, FORMAT TEXT) SELECT ...;

-- Slow queries
SELECT query, calls, mean_exec_time, total_exec_time
FROM pg_stat_statements ORDER BY total_exec_time DESC LIMIT 10;

-- Active connections
SELECT pid, state, query, query_start FROM pg_stat_activity WHERE state = 'active';

-- Kill query
SELECT pg_cancel_backend(pid);     -- graceful
SELECT pg_terminate_backend(pid);  -- force

-- Cache hit ratio
SELECT sum(heap_blks_hit) / nullif(sum(heap_blks_hit) + sum(heap_blks_read), 0)
FROM pg_statio_user_tables;

-- Table bloat
SELECT relname, n_dead_tup, n_live_tup FROM pg_stat_user_tables ORDER BY n_dead_tup DESC;

-- Replication lag
SELECT client_addr, pg_wal_lsn_diff(pg_current_wal_lsn(), replay_lsn) AS lag_bytes
FROM pg_stat_replication;
```

## Key Config (postgresql.conf)
```ini
shared_buffers = 25% of RAM        # e.g., 4GB for 16GB server
effective_cache_size = 75% of RAM   # e.g., 12GB
work_mem = 64MB                     # per-sort operation
maintenance_work_mem = 1GB          # VACUUM, CREATE INDEX
max_connections = 100               # use PgBouncer for more
wal_buffers = 64MB
```

## JSONB
```sql
-- Store and query JSON
CREATE TABLE events (id SERIAL, data JSONB);
INSERT INTO events (data) VALUES ('{"type": "click", "page": "/home"}');

SELECT data->>'type' FROM events;                        -- text extraction
SELECT * FROM events WHERE data @> '{"type": "click"}';  -- containment
CREATE INDEX idx_events_data ON events USING GIN (data);  -- GIN index
```

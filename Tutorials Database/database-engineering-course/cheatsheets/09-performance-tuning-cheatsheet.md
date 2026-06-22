# Performance Tuning Cheatsheet

## PostgreSQL Query Optimization
```sql
-- Step 1: Find slow queries
SELECT query, calls, mean_exec_time FROM pg_stat_statements ORDER BY total_exec_time DESC LIMIT 10;

-- Step 2: Analyze
EXPLAIN (ANALYZE, BUFFERS) SELECT ...;

-- What to look for:
-- Seq Scan on large table → add index
-- Nested Loop with high rows → consider Hash Join (increase work_mem)
-- Sort with external disk → increase work_mem
-- Rows estimated vs actual very different → run ANALYZE
```

## Scan Types (Good → Bad for large tables)
```
Index Only Scan  → Best (reads only index)
Index Scan       → Good (index + heap lookup)
Bitmap Scan      → OK (combines multiple indexes)
Sequential Scan  → Bad on large tables (reads everything)
```

## Index Selection Guide
```
WHERE col = value           → B-tree index on col
WHERE col IN (...)          → B-tree index on col
WHERE col > value           → B-tree index on col
WHERE a = x AND b = y      → Composite index (a, b)
WHERE a = x ORDER BY b     → Composite index (a, b)
WHERE jsonb_col @> '{}'    → GIN index
WHERE ts_vector @@ query   → GIN index
WHERE point <-> point      → GiST index
Large table, date range    → BRIN index on date col
```

## N+1 Query Detection
```javascript
// ❌ N+1: 1 + N queries
const users = await db.query('SELECT * FROM users');
for (const u of users) {
  const orders = await db.query('SELECT * FROM orders WHERE user_id = $1', [u.id]);
}

// ✅ Fix: 1 query with JOIN
const result = await db.query(`
  SELECT u.*, json_agg(o.*) AS orders
  FROM users u LEFT JOIN orders o ON o.user_id = u.id
  GROUP BY u.id
`);
```

## Key Metrics to Monitor
```
Query latency: p50, p95, p99 (target: p95 < 100ms)
Cache hit ratio: > 99% (check shared_buffers)
Connection count: < max_connections
Replication lag: < 1 second
Dead tuples: < 10% of live tuples (VACUUM needed?)
Disk I/O wait: < 20% (need faster disk?)
```

## Quick Wins
```
1. Add missing indexes (check pg_stat_user_tables for seq scans)
2. Fix N+1 queries (check application logs)
3. Enable connection pooling (PgBouncer)
4. Increase shared_buffers to 25% RAM
5. Set effective_cache_size to 75% RAM
6. Use LIMIT/pagination (never SELECT * without LIMIT)
7. Use covering indexes (INCLUDE) for hot queries
```

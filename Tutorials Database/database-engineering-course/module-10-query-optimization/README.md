# Module 10: Query Optimization

## Introduction

Query optimization is the process of making database queries execute faster. The database has a query optimizer that generates execution plans, but it can only work with the indexes and statistics available. Your job is to write queries that are optimizable, create the right indexes, and interpret execution plans.

## Why It Exists

A query that takes 5 seconds on 1M rows will take 50 seconds on 10M rows if it does a sequential scan. The same query with a proper index takes 0.1ms at any scale. Query optimization is the difference between a system that works and one that falls over.

## Core Concepts

### EXPLAIN and EXPLAIN ANALYZE

```sql
-- EXPLAIN: shows the plan without executing
EXPLAIN SELECT * FROM orders WHERE user_id = 5;

-- EXPLAIN ANALYZE: executes and shows actual timing
EXPLAIN ANALYZE SELECT * FROM orders WHERE user_id = 5;

-- Full output with buffers
EXPLAIN (ANALYZE, BUFFERS, FORMAT TEXT) 
SELECT * FROM orders WHERE user_id = 5 AND status = 'completed';
```

### Reading Execution Plans

```
Seq Scan on orders  (cost=0.00..25000.00 rows=500 width=64) (actual time=0.02..120.00 rows=500 loops=1)
  Filter: ((user_id = 5) AND (status = 'completed'))
  Rows Removed by Filter: 999500
  Buffers: shared hit=5000 read=3000
Planning Time: 0.2ms
Execution Time: 120.5ms
```

**Key fields:**
- `cost=start..total` — estimated cost in arbitrary units
- `rows` — estimated number of result rows
- `actual time` — real execution time in ms
- `Rows Removed by Filter` — rows scanned but not returned (waste)
- `Buffers: shared hit` — pages found in cache; `read` — pages read from disk

### Scan Types

| Scan Type | When Used | Speed |
|-----------|-----------|-------|
| **Seq Scan** | No usable index, or most rows needed | O(n), fast for small tables |
| **Index Scan** | Index exists, selective query | O(log n) + heap lookups |
| **Index Only Scan** | Index contains all needed columns | O(log n), no heap access |
| **Bitmap Index Scan** | Multiple index conditions combined | Good for medium selectivity |
| **Bitmap Heap Scan** | Follows bitmap scan to fetch rows | Sorted I/O, less random access |

### Join Strategies

```mermaid
graph TD
    A[Nested Loop] -->|"Small tables or indexed inner"| A1["For each row in A, lookup in B via index. O(n × log m)"]
    B[Hash Join] -->|"Medium tables, no index"| B1["Build hash table from smaller table, probe with larger. O(n + m)"]
    C[Merge Join] -->|"Large sorted inputs"| C1["Sort both, merge. O(n log n + m log m)"]
```

### Common Optimization Patterns

```sql
-- 1. Add missing index
-- Before: Seq Scan (120ms)
CREATE INDEX idx_orders_user_id ON orders(user_id);
-- After: Index Scan (0.1ms)

-- 2. Use covering index to avoid heap access
CREATE INDEX idx_orders_covering ON orders(user_id) INCLUDE (status, total);
-- Enables Index Only Scan

-- 3. Avoid function on indexed column
-- Bad: WHERE YEAR(created_at) = 2024  (can't use index)
-- Good: WHERE created_at >= '2024-01-01' AND created_at < '2025-01-01'

-- 4. Use EXISTS instead of IN for large subqueries
-- Slower:
SELECT * FROM users WHERE id IN (SELECT user_id FROM orders WHERE total > 1000);
-- Faster:
SELECT * FROM users u WHERE EXISTS (
  SELECT 1 FROM orders o WHERE o.user_id = u.id AND o.total > 1000
);

-- 5. Avoid SELECT *
-- Bad:  SELECT * FROM users WHERE id = 5;  (fetches all columns including large TEXT)
-- Good: SELECT id, name, email FROM users WHERE id = 5;

-- 6. Use LIMIT for existence checks
-- Bad:  SELECT COUNT(*) FROM orders WHERE user_id = 5; -- scans all matching rows
-- Good: SELECT EXISTS(SELECT 1 FROM orders WHERE user_id = 5);  -- stops at first

-- 7. Batch operations
-- Bad: 1000 individual INSERTs
-- Good: Single INSERT with 1000 value tuples
-- Better: COPY command for bulk loading
```

### Statistics and the Optimizer

PostgreSQL maintains statistics about table contents:

```sql
-- View table statistics
SELECT 
  relname, 
  reltuples as estimated_rows,
  relpages as pages_on_disk
FROM pg_class 
WHERE relname = 'orders';

-- View column statistics
SELECT 
  attname, 
  n_distinct,      -- number of distinct values (-1 = unique)
  most_common_vals, -- most frequent values
  correlation       -- physical vs logical ordering (0=random, 1=ordered)
FROM pg_stats 
WHERE tablename = 'orders';

-- Update statistics manually (ANALYZE runs automatically, but you can force it)
ANALYZE orders;
```

The optimizer uses these statistics to estimate row counts and choose between sequential scan, index scan, hash join, etc. Stale statistics lead to bad plans.

### Query Optimization Checklist

```mermaid
graph TD
    A[Slow Query] --> B[Run EXPLAIN ANALYZE]
    B --> C{Seq Scan on large table?}
    C -->|Yes| D[Add index on WHERE/JOIN columns]
    C -->|No| E{High Rows Removed by Filter?}
    E -->|Yes| F[Index doesn't match query, refine index]
    E -->|No| G{Nested Loop on large join?}
    G -->|Yes| H[Add index on join column or increase work_mem]
    G -->|No| I{Too many rows returned?}
    I -->|Yes| J[Add LIMIT, refine WHERE]
    I -->|No| K[Check: SELECT *, function on index, implicit cast]
```

## Performance Considerations

### PostgreSQL Configuration for Performance

```ini
# Memory
shared_buffers = '4GB'          # 25% of RAM for buffer cache
work_mem = '256MB'              # Memory per sort/hash operation
maintenance_work_mem = '1GB'    # Memory for VACUUM, CREATE INDEX

# Planner
effective_cache_size = '12GB'   # How much disk cache the OS provides
random_page_cost = 1.1          # For SSDs (default 4.0 is for HDDs)
effective_io_concurrency = 200  # For SSDs

# WAL
wal_buffers = '64MB'
checkpoint_completion_target = 0.9
```

### Slow Query Logging

```ini
# postgresql.conf
log_min_duration_statement = 100  # Log queries slower than 100ms
log_statement = 'none'            # Don't log all queries
```

## Common Mistakes

1. **Not using EXPLAIN ANALYZE** — optimizing by guessing
2. **Creating indexes after deployment** — test with production-sized data
3. **Ignoring implicit type casts** — `WHERE integer_col = '5'` may not use the index
4. **Over-indexing** — 15 indexes on a table with heavy writes
5. **Not running ANALYZE** after bulk loads — stale stats, bad plans
6. **Using ORM-generated queries without review** — ORMs often generate inefficient SQL

## Best Practices

1. Profile before optimizing — use EXPLAIN ANALYZE on real data
2. Set `log_min_duration_statement` to catch slow queries in production
3. Create indexes based on actual query patterns, not assumptions
4. Use `pg_stat_statements` to find the most time-consuming queries
5. Run ANALYZE after bulk data operations
6. Set `random_page_cost = 1.1` on SSDs
7. Use connection pooling (PgBouncer) for high-connection workloads

## Hands-On Labs

### Lab 1: Optimize Five Slow Queries
Given a database with 1M orders and 100K users, optimize these queries to under 10ms each using EXPLAIN ANALYZE, indexes, and query rewrites.

### Lab 2: pg_stat_statements Analysis
Enable pg_stat_statements, run a simulated workload, then identify and optimize the top 5 queries by total execution time.

## Interview Questions

1. **Q: A query that was fast is now slow. What do you check?**
   A: (1) EXPLAIN ANALYZE to see if the plan changed. (2) Check if statistics are stale (run ANALYZE). (3) Check if data volume grew significantly. (4) Check if an index was dropped or a new one is needed. (5) Check for lock contention. (6) Check if the query was changed (ORM update). (7) Check system resources (disk I/O, memory pressure).

2. **Q: How does a cost-based query optimizer work?**
   A: The optimizer generates multiple execution plans (different join orders, scan types, join methods). For each plan, it estimates the cost using table statistics (row counts, value distributions, correlation). It picks the plan with the lowest estimated cost. The cost model considers sequential I/O, random I/O, CPU processing, and memory usage.

## Summary

Query optimization is equal parts science and practice. The science: understanding B-trees, hash joins, and cost estimation. The practice: using EXPLAIN ANALYZE on real data, monitoring slow queries in production, and iterating on indexes. A well-optimized database handles 10x the load of an unoptimized one on the same hardware.

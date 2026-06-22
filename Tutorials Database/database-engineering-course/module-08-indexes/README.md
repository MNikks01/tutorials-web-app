# Module 8: Database Indexes

## Introduction

An index is a data structure that makes queries faster by avoiding full table scans. Without an index, finding a row in a 10-million-row table means scanning all 10 million rows. With an index, it takes ~23 lookups (log₂ of 10M). Indexes are the single most impactful performance tool in database engineering.

## Why It Exists

Databases store rows in heap files in insertion order. There's no inherent ordering. Finding a specific row requires a sequential scan of every page. Indexes create a separate, ordered structure that maps column values to row locations.

## Problem It Solves

```
Without index:  SELECT * FROM users WHERE email = 'x'  → Scan 10M rows → 5 seconds
With index:     SELECT * FROM users WHERE email = 'x'  → B-tree lookup  → 0.1ms
```

## Internal Architecture

### B-tree Index (Default in PostgreSQL and MySQL)

```mermaid
graph TD
    Root["Root: [M]"]
    Root --> L1["[D, H]"]
    Root --> L2["[Q, U]"]
    
    L1 --> Leaf1["A, B, C → row pointers"]
    L1 --> Leaf2["D, E, F, G → row pointers"]
    L1 --> Leaf3["H, I, J, K, L → row pointers"]
    
    L2 --> Leaf4["M, N, O, P → row pointers"]
    L2 --> Leaf5["Q, R, S, T → row pointers"]
    L2 --> Leaf6["U, V, W, X, Y, Z → row pointers"]
```

**How B-tree lookup works:**
1. Start at root node
2. Compare search value with keys, follow the correct child pointer
3. Repeat until reaching a leaf node
4. Leaf node contains the value and a pointer to the heap tuple (row on disk)

**Complexity**: O(log n) for search, insert, delete. A B-tree with branching factor 100 holds 100M keys in just 4 levels.

### How Indexes Map to Disk

```
B-tree leaf node:
┌─────────────────────────────────────────┐
│ key: "alice@example.com" → (page 42, offset 3)  │
│ key: "bob@example.com"   → (page 17, offset 7)  │
│ key: "charlie@x.com"    → (page 89, offset 1)  │
│ → next leaf node                                  │
└─────────────────────────────────────────┘

The pointer (page 42, offset 3) tells the executor exactly where to find the row.
```

## Core Concepts

### 1. Index Types

```sql
-- B-tree (default, most common)
CREATE INDEX idx_users_email ON users(email);
-- Best for: equality, range, sorting, prefix LIKE

-- Hash index
CREATE INDEX idx_users_email_hash ON users USING hash(email);
-- Best for: equality only. NOT for range queries. Faster than B-tree for pure equality.

-- GIN (Generalized Inverted Index)
CREATE INDEX idx_products_tags ON products USING gin(tags);
-- Best for: arrays, JSONB, full-text search. Maps each element to rows containing it.

-- GiST (Generalized Search Tree)
CREATE INDEX idx_locations_coords ON locations USING gist(coordinates);
-- Best for: geometric data, range types, full-text search.

-- BRIN (Block Range Index)
CREATE INDEX idx_events_created ON events USING brin(created_at);
-- Best for: naturally ordered data (timestamps). Tiny index, stores min/max per block range.
-- 1000x smaller than B-tree but only works when data is physically ordered.
```

### 2. Composite Indexes

```sql
-- Composite index: (last_name, first_name)
CREATE INDEX idx_users_name ON users(last_name, first_name);

-- This index supports:
-- ✅ WHERE last_name = 'Smith'
-- ✅ WHERE last_name = 'Smith' AND first_name = 'John'
-- ✅ ORDER BY last_name, first_name
-- ❌ WHERE first_name = 'John'  (can't skip the first column)
```

**The leftmost prefix rule**: A composite index on (A, B, C) supports queries on A, (A, B), and (A, B, C), but NOT B alone or C alone.

### 3. Covering Indexes (Index-Only Scans)

```sql
-- If the query only needs columns that are IN the index,
-- the database can answer from the index alone without touching the table.

CREATE INDEX idx_orders_covering ON orders(user_id, status, total);

-- This query can be answered entirely from the index:
SELECT status, SUM(total) 
FROM orders 
WHERE user_id = 5 
GROUP BY status;
-- No heap access needed → Index Only Scan
```

### 4. Partial Indexes

```sql
-- Index only active users (skip soft-deleted)
CREATE INDEX idx_active_users_email ON users(email) 
WHERE deleted_at IS NULL;
-- Smaller index, faster lookups for the common case

-- Index only unprocessed orders
CREATE INDEX idx_pending_orders ON orders(created_at) 
WHERE status = 'pending';
```

### 5. Expression Indexes

```sql
-- Index on lowercase email for case-insensitive search
CREATE INDEX idx_users_email_lower ON users(LOWER(email));

-- Now this query uses the index:
SELECT * FROM users WHERE LOWER(email) = 'nikhil@example.com';

-- Index on JSONB field
CREATE INDEX idx_metadata_type ON events((metadata->>'type'));
```

### 6. MongoDB Indexes (Comparison)

```javascript
// Single field (equivalent to B-tree)
db.users.createIndex({ email: 1 });

// Compound index
db.orders.createIndex({ userId: 1, status: 1, createdAt: -1 });

// Text index (for full-text search)
db.products.createIndex({ name: "text", description: "text" });

// TTL index (auto-delete expired documents)
db.sessions.createIndex({ expiresAt: 1 }, { expireAfterSeconds: 0 });

// Unique index
db.users.createIndex({ email: 1 }, { unique: true });

// Partial index
db.orders.createIndex(
  { createdAt: 1 },
  { partialFilterExpression: { status: "pending" } }
);
```

## Detailed Examples

### Query Plan Analysis

```sql
-- Without index
EXPLAIN ANALYZE SELECT * FROM users WHERE email = 'nikhil@example.com';
-- Seq Scan on users (cost=0.00..1850.00 rows=1 width=64)
--   Filter: (email = 'nikhil@example.com')
--   Rows Removed by Filter: 99999
--   Planning Time: 0.1ms
--   Execution Time: 45ms

-- Create index
CREATE INDEX idx_users_email ON users(email);

-- With index
EXPLAIN ANALYZE SELECT * FROM users WHERE email = 'nikhil@example.com';
-- Index Scan using idx_users_email on users (cost=0.42..8.44 rows=1 width=64)
--   Index Cond: (email = 'nikhil@example.com')
--   Planning Time: 0.1ms
--   Execution Time: 0.05ms
```

### Index Impact on Writes

```sql
-- Table with 5 indexes: every INSERT updates all 5
-- Benchmark: INSERT 100,000 rows

-- 0 indexes:  2.1 seconds
-- 1 index:    2.8 seconds (+33%)
-- 3 indexes:  4.2 seconds (+100%)
-- 5 indexes:  6.5 seconds (+210%)

-- Each index is a separate data structure that must be maintained on every write.
```

## Performance Considerations

| Scenario | Index Strategy |
|----------|---------------|
| `WHERE column = value` | B-tree on column |
| `WHERE col1 = x AND col2 = y` | Composite index on (col1, col2) |
| `ORDER BY column` | B-tree on column |
| `WHERE column IN (...)` | B-tree on column |
| `WHERE column LIKE 'prefix%'` | B-tree on column |
| `WHERE column LIKE '%suffix'` | GIN trigram index or full-text search |
| `WHERE jsonb_col @> '{"key":"val"}'` | GIN on jsonb_col |
| `WHERE timestamp_col BETWEEN x AND y` (ordered data) | BRIN on timestamp_col |
| Array contains | GIN on array column |

### When NOT to Index

- Columns with very low cardinality (e.g., boolean `is_active` with 50/50 split) — the optimizer will ignore the index
- Tables with fewer than ~1000 rows — sequential scan is faster
- Write-heavy tables where read performance isn't critical
- Columns rarely used in WHERE, JOIN, or ORDER BY

## Common Mistakes

1. **Indexing every column** — each index costs write performance and storage
2. **Not indexing foreign keys** — JOINs on unindexed FKs cause sequential scans
3. **Wrong column order in composite indexes** — (A, B) doesn't help queries on B alone
4. **Using function on indexed column** — `WHERE UPPER(email) = 'X'` can't use index on `email`; need expression index
5. **Not monitoring unused indexes** — they cost writes and storage for zero benefit

```sql
-- Find unused indexes in PostgreSQL
SELECT indexrelid::regclass as index, idx_scan as times_used
FROM pg_stat_user_indexes
WHERE idx_scan = 0 AND indexrelid::regclass::text NOT LIKE '%pkey'
ORDER BY pg_relation_size(indexrelid) DESC;
```

## Best Practices

1. Index columns used in WHERE, JOIN ON, and ORDER BY
2. Put high-selectivity columns first in composite indexes
3. Use partial indexes to reduce index size for filtered queries
4. Monitor index usage and drop unused indexes
5. Use EXPLAIN ANALYZE, not intuition, to verify index effectiveness
6. Consider covering indexes for hot queries
7. BRIN for time-series data — 1000x smaller than B-tree

## Hands-On Labs

### Lab 1: Index Optimization
Create a table with 1M rows. Write 5 common queries. Run EXPLAIN ANALYZE on each. Add indexes to optimize. Compare before/after.

### Lab 2: Composite Index Design
Given a products table with queries filtering on (category, price range, rating), design the optimal composite index. Test with different column orders.

## Quiz Questions

1. What data structure does a B-tree index use?
2. What is the leftmost prefix rule for composite indexes?
3. When would you use a BRIN index instead of a B-tree?
4. What is a covering index?
5. How do indexes affect write performance?

## Interview Questions

1. **Q: Explain how a B-tree index works internally.**
   A: A B-tree is a balanced tree where each node contains sorted keys and child pointers. Internal nodes guide the search (binary search within each node), and leaf nodes contain the actual keys plus pointers (TID — tuple ID) to the heap row. Leaf nodes are linked for range scans. Lookup is O(log n). In PostgreSQL, the default B-tree has pages of 8KB, with a typical branching factor of ~100-500.

2. **Q: You have a slow query. How do you decide which index to create?**
   A: Run EXPLAIN ANALYZE to see the current plan. Identify sequential scans on large tables. Look at the WHERE and JOIN conditions. Create an index on the filtered/joined columns. For composite indexes, put equality conditions first, then range conditions. Re-run EXPLAIN ANALYZE to verify the index is used. Monitor the impact on write performance.

## Summary

Indexes are the most important performance optimization in databases. Understanding B-trees, composite indexes, covering indexes, and partial indexes lets you make any query fast. But every index has a write cost — the art is indexing exactly the queries that matter.

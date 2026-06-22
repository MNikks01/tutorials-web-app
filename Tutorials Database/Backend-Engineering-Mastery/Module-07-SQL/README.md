# Module 07 — SQL (PostgreSQL)

> Builds on Module 06's transaction/indexing theory with PostgreSQL specifics. PostgreSQL is the 2026 default for new systems; for a MERN developer it's the other half of the brain. This module covers joins, window functions, MVCC/VACUUM internals, reading query plans, partitioning, and **safe zero-downtime migrations** — the skill that separates "knows SQL" from "operates a database."

---

## 1. Theory

### 1.1 Constraints Encode Business Rules at the Data Layer

`PRIMARY KEY`, `FOREIGN KEY`, `UNIQUE`, `CHECK`, `NOT NULL` are defense-in-depth: they enforce invariants even if application code has a bug. A `CHECK (balance_cents >= 0)` makes a negative balance *impossible*, not just "unlikely."

### 1.2 Joins and Join Strategies

`INNER` (matches only), `LEFT/RIGHT` (keep one side), `FULL OUTER` (both), `CROSS` (cartesian), self-joins. The planner picks a *strategy*: **nested loop** (small inputs / indexed), **hash join** (large unsorted), **merge join** (both sorted). `EXPLAIN` shows which — a "Nested Loop" over millions of rows is a red flag.

### 1.3 MVCC, VACUUM, and the Postgres-Specific Gotchas

Postgres uses **MVCC**: an `UPDATE` writes a *new* row version and marks the old one dead, so readers never block writers. Consequences you must operate:
- **Dead tuples accumulate** → table/index **bloat**. **VACUUM** (and autovacuum) reclaims them; without it, tables grow and queries slow.
- **Transaction-ID wraparound:** very old un-vacuumed tables risk a catastrophic shutdown; autovacuum prevents it — never disable it.
- `UPDATE`-heavy tables bloat fastest; tune autovacuum aggressiveness for them.

### 1.4 Window Functions

`ROW_NUMBER()`, `RANK()`, `LAG/LEAD`, running totals via `SUM() OVER (...)`. They compute across a set of rows *related to the current row* without collapsing them (unlike `GROUP BY`) — essential for leaderboards, "top N per category," and time-series deltas.

### 1.5 Safe Migrations (the production skill)

Schema changes on large, live tables can lock the table and cause an outage. The **expand → migrate → contract** pattern and Postgres-specific tools (`CREATE INDEX CONCURRENTLY`, adding nullable columns first, backfilling in batches, validating constraints separately) make migrations zero-downtime.

---

## 2. Visual Explanations

### 2.1 Join Strategy by Input Size

```
small + indexed  → Nested Loop   (probe the index per outer row)
large + unsorted → Hash Join     (build a hash table, probe it)
both sorted      → Merge Join    (walk both in order)
EXPLAIN ANALYZE tells you which the planner chose and the ACTUAL row counts.
```

### 2.2 MVCC Row Versions + VACUUM

```
UPDATE accounts SET balance=90 WHERE id=1
   row v1 (balance=100) → marked DEAD (still visible to older snapshots)
   row v2 (balance=90)  → live
   ... dead tuples pile up ...  VACUUM reclaims their space (or bloat grows)
```

### 2.3 Expand → Migrate → Contract

```
EXPAND   add new nullable column / new table (additive, no lock)   ← old & new code both work
MIGRATE  backfill in batches; dual-write from app                  ← deploy new code
CONTRACT drop old column / enforce NOT NULL after backfill         ← only once nothing uses it
A code rollback at any step is safe because old and new schemas coexist.
```

---

## 3. Code Examples

### 3.1 Beginner — Schema With Constraints + a Join

```sql
CREATE TABLE customers (id BIGSERIAL PRIMARY KEY, email TEXT UNIQUE NOT NULL);
CREATE TABLE orders (
  id BIGSERIAL PRIMARY KEY,
  customer_id BIGINT NOT NULL REFERENCES customers(id),  -- FK enforces referential integrity
  total_cents BIGINT NOT NULL CHECK (total_cents >= 0),  -- business rule at the data layer
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- All orders for a customer, with the customer's email.
SELECT o.id, o.total_cents, c.email
FROM orders o
INNER JOIN customers c ON c.id = o.customer_id
WHERE c.email = $1;
```

### 3.2 Intermediate — Reporting With LEFT JOIN + GROUP BY, and a View

```sql
-- Revenue per customer INCLUDING customers with zero orders (LEFT JOIN keeps them).
SELECT c.id, c.email, COALESCE(SUM(o.total_cents), 0) AS revenue_cents, COUNT(o.id) AS orders
FROM customers c
LEFT JOIN orders o ON o.customer_id = c.id
GROUP BY c.id, c.email
ORDER BY revenue_cents DESC;

-- Wrap it in a view for reuse; a MATERIALIZED view if it's expensive and read-often.
CREATE MATERIALIZED VIEW customer_revenue AS SELECT ...;  -- refresh on a schedule (Module 14)
```

### 3.3 Advanced — Window Function ("top 3 products per category") + Plan Reading

```sql
-- Rank products within each category by sales; keep the top 3.
SELECT * FROM (
  SELECT p.category, p.name, p.sales,
         ROW_NUMBER() OVER (PARTITION BY p.category ORDER BY p.sales DESC) AS rn
  FROM products p
) ranked
WHERE rn <= 3;

-- Diagnose a slow query: EXPLAIN ANALYZE shows the plan + ACTUAL timing/rows.
EXPLAIN (ANALYZE, BUFFERS)
SELECT * FROM orders WHERE customer_id = 42 ORDER BY created_at DESC LIMIT 10;
-- Look for: Seq Scan on a big table (missing index), Rows Removed by Filter (bad selectivity),
-- estimated vs actual row mismatch (stale stats → run ANALYZE).
```

### 3.4 Production — Zero-Downtime Migration + Partitioning

```sql
-- Add an index WITHOUT locking writes on a live table.
CREATE INDEX CONCURRENTLY idx_orders_customer_created ON orders (customer_id, created_at DESC);

-- Add a NOT NULL column safely (expand → backfill → contract):
ALTER TABLE orders ADD COLUMN status TEXT;                 -- 1. nullable, instant (no rewrite)
UPDATE orders SET status = 'completed' WHERE status IS NULL  -- 2. backfill in batches (loop with LIMIT)
  AND id BETWEEN $1 AND $2;
ALTER TABLE orders ADD CONSTRAINT orders_status_nn          -- 3. validate separately (no long lock)
  CHECK (status IS NOT NULL) NOT VALID;
ALTER TABLE orders VALIDATE CONSTRAINT orders_status_nn;    -- scans without an ACCESS EXCLUSIVE lock
```

```sql
-- Declarative partitioning: split a huge time-series table by month for fast pruning + cheap drops.
CREATE TABLE events (id BIGSERIAL, created_at TIMESTAMPTZ NOT NULL, payload JSONB)
  PARTITION BY RANGE (created_at);
CREATE TABLE events_2026_06 PARTITION OF events
  FOR VALUES FROM ('2026-06-01') TO ('2026-07-01');
-- Queries with a created_at filter scan only relevant partitions; dropping old data = DROP partition.
```

---

## 4. Production Notes

### Performance
- Use **pgBouncer** for connection pooling when many app instances each hold pools (Postgres connections are ~5–10MB each; Module 06).
- `pg_stat_statements` finds slow queries; `pg_stat_user_indexes` finds unused indexes (every index slows writes — prune them).
- Avoid `SELECT *` in app code: fetches unneeded columns, breaks on schema change, defeats covering indexes.

### Reliability
- `CREATE INDEX CONCURRENTLY` and `VALIDATE CONSTRAINT` avoid the long `ACCESS EXCLUSIVE` locks that cause outages. Test every migration in staging with production-like data volume.
- Never disable autovacuum; monitor bloat and dead-tuple ratios.

### Security
- **Row-Level Security (RLS)** for multi-tenant isolation (a policy ensures tenant A can't read tenant B's rows even with a bug). Least-privilege DB roles; the app user gets no superuser/DDL (Module 11).

### Cost
- Indexes and materialized views consume storage and write throughput — index what you query, not everything.

### Monitoring
- Track: slow query log, replication lag, lock waits/deadlocks, cache hit ratio, autovacuum activity, table/index bloat.

---

## 5. Interview Questions

**Junior** — Write a query for all orders of a given customer joined with order items. · What does an index trade off?

**Mid-Level** — `WHERE` vs `HAVING`? · Write a window-function query ranking products by sales within each category. · What is MVCC and why does Postgres need VACUUM?

**Senior** — A production query is slow — walk through `EXPLAIN ANALYZE` to diagnose and fix. · When do you denormalize, and how do you keep it consistent?

**Staff** — Design a zero-downtime migration to add a `NOT NULL` column to a 500M-row table. · Design a partitioning + archival strategy for a 10TB time-series table.

---

## 6. Common Mistakes

| Mistake | Why it happens | Impact | Prevention |
|---|---|---|---|
| `SELECT *` in app code | Convenience | Breaks on schema change; defeats covering indexes | Select explicit columns |
| Index/constraint without CONCURRENTLY on big tables | Works in dev | Long lock → production outage | `CREATE INDEX CONCURRENTLY`; NOT VALID + VALIDATE |
| Ignoring VACUUM/bloat | Invisible early | Slow queries, wraparound risk | Monitor; never disable autovacuum |
| No index on FKs / filtered columns | Schema without query awareness | Full table scans at scale | Index by real query patterns; `EXPLAIN` |
| Logic split between triggers and app | Seemed convenient | "Invisible," hard-to-trace behavior | Keep business logic in one place |
| ORM N+1 (Mongoose habits) | Lazy relations | Hundreds of queries per request | Eager join / `IN` query (Module 04) |

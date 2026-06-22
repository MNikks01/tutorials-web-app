# Module 06 — Database Engineering

> This module covers the *engineering* layer that sits above any specific database product: ACID/BASE/CAP, data modeling, indexing, transactions, locking, replication, sharding, partitioning. Modules 07 (SQL/PostgreSQL) and 08 (NoSQL) build on these foundations with product-specific depth.

---

## 1. Theory

### 1.1 Definition

**Database Engineering** is the discipline of choosing, modeling, and operating data storage systems so that data remains correct (consistency), accessible (availability), and performant under real production load and failure conditions — at whatever scale the system requires.

### 1.2 History

- **1970s:** Codd's relational model + SQL — formalized data modeling around tables, keys, and set-based queries.
- **1980s–90s:** RDBMSs (Oracle, Postgres, MySQL) dominate; ACID transactions become the gold standard for correctness.
- **2000s:** Web-scale companies (Google, Amazon) hit relational scaling limits → BigTable, Dynamo papers → the "NoSQL" movement (MongoDB, Cassandra, Redis) trades some consistency/flexibility guarantees for horizontal scalability and schema flexibility.
- **2010s:** "Polyglot persistence" becomes standard — using different databases for different access patterns within one system (Postgres for transactional data, Redis for cache, Elasticsearch for search, S3 for blobs).
- **2020s–2026:** PostgreSQL's extensibility (JSONB, full-text search, `pgvector` for embeddings) makes it a default "do almost everything" choice; NewSQL (CockroachDB, Spanner) blends relational guarantees with horizontal scale.

### 1.3 Purpose

A database exists to answer one question reliably: **"given this write, will a future read see it — and under what conditions might it not?"** Every concept in this module — transactions, isolation levels, replication, sharding — is ultimately about making that answer predictable under concurrency, failure, and scale.

### 1.4 Internal Architecture (Generic)

```
┌────────────────────────────────────────────────────────────┐
│                         Database Engine                       │
│                                                                │
│  Client connections ──▶ Query Parser ──▶ Query Planner/      │
│                                            Optimizer           │
│                                              │                 │
│                                              ▼                 │
│                                       Execution Engine         │
│                                       (uses indexes, scans)    │
│                                              │                 │
│                  ┌───────────────────────────┼─────────────┐  │
│                  ▼                           ▼             ▼  │
│           Buffer Pool/Cache          Write-Ahead Log    Storage│
│           (in-memory pages)          (WAL / journal)    Engine │
│                                              │             │   │
│                                              ▼             ▼   │
│                                         Disk-flush     B-Tree/ │
│                                         (checkpoint)    LSM    │
│                                                          files  │
└────────────────────────────────────────────────────────────┘
```

- **WAL (Write-Ahead Log):** every change is written to an append-only log *before* the data file is modified — this is how durability and crash recovery work.
- **Buffer pool:** hot pages cached in RAM; a "cache hit ratio" close to 100% is the goal for OLTP workloads.
- **B-Tree (most RDBMS, MongoDB default index)** vs **LSM-Tree (Cassandra, RocksDB)**: B-Trees are read-optimized with in-place updates; LSM-Trees are write-optimized, batching writes and merging them later (compaction).

### 1.5 Real-World Usage

- **Instagram** famously used PostgreSQL sharded by user ID with custom ID generation for scale, long before "NoSQL" was assumed necessary.
- **Discord** moved from MongoDB to Cassandra (and later ScyllaDB) for message storage as write volume exploded — a textbook case of access pattern driving database choice.
- **Uber** uses a mix: schemaless (built on MySQL) for trip data, Redis for geo-indexing of nearby drivers.

---

## 2. Visual Explanations

### 2.1 CAP Theorem Triangle

```
                    Consistency
                        /\
                       /  \
                      /    \
                     /  CA  \
                    / (single \
                   /  node DBs)\
                  /______________\
                 /        |        \
                /   CP    |   AP    \
               / (Mongo,  | (Cassandra,\
              /  Zookeeper)|  DynamoDB) \
             /______________|____________\
        Availability              Partition
                                   Tolerance

During a network partition (P, which WILL happen in distributed systems),
you must choose: 
  - CP: reject some requests to keep all nodes consistent
  - AP: serve requests from all nodes, accept temporary inconsistency
```

### 2.2 Transaction Isolation Levels & Anomalies

```
Isolation Level     | Dirty Read | Non-Repeatable Read | Phantom Read
--------------------|------------|----------------------|--------------
Read Uncommitted    |   Possible |       Possible       |   Possible
Read Committed      |   Prevented|       Possible       |   Possible
Repeatable Read     |   Prevented|       Prevented      |   Possible*
Serializable        |   Prevented|       Prevented      |   Prevented

* Postgres's Repeatable Read actually prevents phantom reads too (snapshot isolation),
  stricter than the SQL standard requires.
```

### 2.3 Replication: Primary-Replica Data Flow

```
            Writes
              │
              ▼
        ┌───────────┐
        │  Primary  │──── WAL stream ────┬──────────────┐
        │  (writes) │                    │              │
        └───────────┘                    ▼              ▼
                                   ┌───────────┐  ┌───────────┐
                                   │ Replica 1 │  │ Replica 2 │
                                   │  (reads)  │  │  (reads)  │
                                   └───────────┘  └───────────┘
              ▲                          ▲              ▲
              │                          │              │
           Writes                  Read traffic   Read traffic
        (app writes only           (app reads,    (analytics,
         to primary)                load-balanced) reporting)

Replication lag = time between a write committing on the Primary
and that write being visible on a Replica. If your app reads-after-write
from a replica, it may not see its own write yet ("read-your-writes" problem).
```

### 2.4 Sharding — Request Routing

```
                     ┌─────────────────┐
   Client request    │  Shard Router /  │
   (user_id=12345) ─▶│  Application     │
                     │  logic: shard =  │
                     │  hash(user_id)   │
                     │  % num_shards    │
                     └─────────┬─────────┘
                                │
        ┌───────────┬───────────┼───────────┬───────────┐
        ▼           ▼           ▼           ▼           ▼
   ┌─────────┐ ┌─────────┐ ┌─────────┐ ┌─────────┐ ┌─────────┐
   │ Shard 0 │ │ Shard 1 │ │ Shard 2 │ │ Shard 3 │ │ Shard N │
   │ (DB     │ │ (DB     │ │ (DB     │ │ (DB     │ │ (DB     │
   │ instance)│ │ instance)│ │ instance)│ │ instance)│ │ instance)│
   └─────────┘ └─────────┘ └─────────┘ └─────────┘ └─────────┘

Each shard holds a disjoint subset of rows. Queries spanning multiple
shards (e.g., "all orders this week across all users") require
fan-out + merge, which is the main operational cost of sharding.
```

---

## 3. Code Examples

### 3.1 Beginner — A Transaction in PostgreSQL (Node.js + `pg`)

```typescript
import { Pool } from "pg";
const pool = new Pool({ connectionString: process.env.DATABASE_URL });

// Transfer money between two accounts - the canonical ACID example
async function transferFunds(fromAccount: string, toAccount: string, amountCents: number) {
  const client = await pool.connect();
  try {
    await client.query("BEGIN"); // start transaction

    // Deduct from sender - fails if balance would go negative (CHECK constraint)
    const debit = await client.query(
      `UPDATE accounts SET balance_cents = balance_cents - $1
       WHERE id = $2 AND balance_cents >= $1
       RETURNING balance_cents`,
      [amountCents, fromAccount]
    );

    if (debit.rowCount === 0) {
      throw new Error("INSUFFICIENT_FUNDS");
    }

    // Credit the receiver
    await client.query(
      `UPDATE accounts SET balance_cents = balance_cents + $1 WHERE id = $2`,
      [amountCents, toAccount]
    );

    await client.query("COMMIT"); // both updates become visible atomically
  } catch (err) {
    await client.query("ROLLBACK"); // undo everything if anything failed
    throw err;
  } finally {
    client.release(); // return connection to the pool
  }
}
```

**Explanation:** `BEGIN`/`COMMIT`/`ROLLBACK` give us **Atomicity** (both updates happen or neither does) and, combined with Postgres's default `READ COMMITTED` isolation, prevent the account from ever being read in a half-updated state by other transactions.

### 3.2 Intermediate — Indexing and Query Plans

```sql
-- Without an index, this scans every row in `orders` (O(n))
EXPLAIN ANALYZE
SELECT * FROM orders WHERE customer_id = 42 ORDER BY created_at DESC LIMIT 10;

-- Output (abbreviated):
-- Seq Scan on orders (cost=0.00..18334.00 rows=50 width=120)
--   Filter: (customer_id = 42)
--   Rows Removed by Filter: 999950

-- Create a composite index matching the filter + sort pattern
CREATE INDEX idx_orders_customer_created ON orders (customer_id, created_at DESC);

-- Re-run EXPLAIN ANALYZE
-- Index Scan using idx_orders_customer_created on orders
--   (cost=0.42..8.44 rows=50 width=120)
--   Index Cond: (customer_id = 42)
```

**Explanation:**
- `EXPLAIN ANALYZE` shows the *actual* query plan and execution stats — essential for diagnosing slow queries (Module 19).
- A **composite index** on `(customer_id, created_at DESC)` serves both the `WHERE` filter and the `ORDER BY` without a separate sort step — the index itself is stored in that order.
- Indexes aren't free: every write to `orders` now also updates this index (write amplification) — index only what you query on.

### 3.3 Advanced — Optimistic Locking to Avoid Lost Updates

```typescript
// Problem: two requests read the same row, both modify it, second write
// silently overwrites the first ("lost update").
// Solution: optimistic locking via a version column.

async function updateInventory(productId: string, newQuantity: number, expectedVersion: number) {
  const result = await pool.query(
    `UPDATE products
     SET quantity = $1, version = version + 1
     WHERE id = $2 AND version = $3
     RETURNING version`,
    [newQuantity, productId, expectedVersion]
  );

  if (result.rowCount === 0) {
    // Someone else updated this row since we read it - version mismatch
    throw new Error("CONFLICT: product was modified concurrently, retry with fresh data");
  }

  return result.rows[0];
}

// Caller flow:
// 1. SELECT id, quantity, version FROM products WHERE id = $1   (version = 5)
// 2. Compute newQuantity based on current value
// 3. updateInventory(id, newQuantity, expectedVersion=5)
// 4. If CONFLICT, re-fetch (now version=6) and retry
```

**Explanation:** Optimistic locking avoids holding a DB lock for the duration of "think time" between read and write (which would hurt concurrency). It trades a small chance of retries for much higher throughput than pessimistic locking (`SELECT ... FOR UPDATE`) under high concurrency on the same rows.

### 3.4 Production — Read Replicas, Connection Pooling, and Sharded Repository Pattern

```typescript
// db/pools.ts - separate pools for primary (writes) and replicas (reads)
import { Pool } from "pg";

export const primaryPool = new Pool({
  connectionString: process.env.DATABASE_PRIMARY_URL,
  max: 20, // max connections in pool - tune based on DB max_connections and instance count
  idleTimeoutMillis: 30000,
  connectionTimeoutMillis: 2000, // fail fast rather than queue forever
});

export const replicaPool = new Pool({
  connectionString: process.env.DATABASE_REPLICA_URL,
  max: 50, // replicas often handle more read traffic - larger pool
  idleTimeoutMillis: 30000,
  connectionTimeoutMillis: 2000,
});

// repositories/order.repository.ts
export class OrderRepository {
  // Writes always go to primary
  async create(order: { customerId: number; total: number }) {
    const result = await primaryPool.query(
      `INSERT INTO orders (customer_id, total_cents) VALUES ($1, $2) RETURNING *`,
      [order.customerId, order.total]
    );
    return result.rows[0];
  }

  // Reads that can tolerate replication lag go to replica
  async getOrderHistory(customerId: number) {
    const result = await replicaPool.query(
      `SELECT * FROM orders WHERE customer_id = $1 ORDER BY created_at DESC`,
      [customerId]
    );
    return result.rows;
  }

  // Reads that must reflect the very latest write ("read-your-writes") use primary
  async getOrderImmediatelyAfterCreate(orderId: number) {
    const result = await primaryPool.query(`SELECT * FROM orders WHERE id = $1`, [orderId]);
    return result.rows[0];
  }
}
```

```typescript
// sharding/shardRouter.ts - application-level sharding by customer_id
import { Pool } from "pg";

const NUM_SHARDS = 4;
const shardPools: Pool[] = Array.from({ length: NUM_SHARDS }, (_, i) =>
  new Pool({ connectionString: process.env[`DATABASE_SHARD_${i}_URL`] })
);

// Consistent hashing in production avoids full reshuffles when adding shards (Module 15/24)
function getShardForCustomer(customerId: number): Pool {
  const shardIndex = customerId % NUM_SHARDS;
  return shardPools[shardIndex];
}

export async function getOrdersForCustomer(customerId: number) {
  const pool = getShardForCustomer(customerId);
  const result = await pool.query(`SELECT * FROM orders WHERE customer_id = $1`, [customerId]);
  return result.rows;
}

// Fan-out query across all shards (e.g., admin dashboard "total orders today")
export async function getTotalOrdersToday() {
  const results = await Promise.all(
    shardPools.map((pool) =>
      pool.query(`SELECT COUNT(*) FROM orders WHERE created_at >= CURRENT_DATE`)
    )
  );
  return results.reduce((sum, r) => sum + Number(r.rows[0].count), 0);
}
```

```sql
-- schema.sql - production table with constraints, indexes, and audit columns
CREATE TABLE accounts (
  id            BIGSERIAL PRIMARY KEY,
  owner_id      BIGINT NOT NULL REFERENCES users(id),
  balance_cents BIGINT NOT NULL DEFAULT 0 CHECK (balance_cents >= 0),
  version       INTEGER NOT NULL DEFAULT 0,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_accounts_owner_id ON accounts (owner_id);

-- Trigger to auto-update updated_at on any change
CREATE OR REPLACE FUNCTION set_updated_at() RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER accounts_set_updated_at
  BEFORE UPDATE ON accounts
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();
```

```yaml
# docker-compose.yml - local primary + replica setup for development
version: "3.8"
services:
  postgres-primary:
    image: postgres:17
    environment:
      POSTGRES_PASSWORD: devpass
      POSTGRES_DB: appdb
    command: >
      postgres -c wal_level=replica -c max_wal_senders=5 -c hot_standby=on
    ports: ["5432:5432"]
    volumes: ["primary_data:/var/lib/postgresql/data"]

  postgres-replica:
    image: postgres:17
    depends_on: [postgres-primary]
    environment:
      POSTGRES_PASSWORD: devpass
    command: >
      bash -c "until pg_basebackup -h postgres-primary -D /var/lib/postgresql/data -U replicator -Fp -Xs -P -R; do sleep 1; done && postgres"
    ports: ["5433:5432"]

volumes:
  primary_data:
```

---

## 4. Production Notes

### Performance
- **Connection pooling is mandatory** — each Postgres connection costs ~5-10MB of memory; a misbehaving app opening unbounded connections is one of the most common causes of "database down" incidents.
- **Index only what's queried** — every index speeds reads but slows writes and uses storage; audit unused indexes periodically (`pg_stat_user_indexes`).
- **N+1 queries** (Module 04) are often a database problem disguised as an API problem.

### Reliability
- **WAL + replication = the basis of both crash recovery and high availability.** A primary failure with an up-to-date replica enables failover with minimal data loss.
- **Backups are not replication.** Replicas protect against hardware failure; backups (point-in-time recovery) protect against *logical* errors (a bad migration that deletes data — which replicates instantly to all replicas too).
- Test restoring backups regularly — an untested backup is a hope, not a plan.

### Security
- Principle of least privilege: application DB users should not have superuser/DDL rights in production.
- Encrypt data at rest (DB-level encryption) and in transit (`sslmode=require`).
- Audit logging for sensitive tables (who changed what, when).

### Cost
- Read replicas cost roughly as much as the primary — only add them when read load actually justifies it, or for geographic distribution.
- Sharding multiplies operational cost (N databases to patch, monitor, back up) — exhaust vertical scaling and read replicas first (Module 24 covers the scaling ladder).

### Monitoring
- Track: replication lag, connection pool saturation, slow query log, cache hit ratio, lock wait time, deadlock count.
- Alert on replication lag exceeding your "read-your-writes" tolerance.

---

## 5. Interview Questions

**Junior**
1. What does ACID stand for, and why does it matter for a banking transaction?
2. What's the difference between a primary key and a foreign key?
3. What does an index do, and what's the tradeoff of adding one?

**Mid-Level**
4. Explain the difference between optimistic and pessimistic locking. When would you use each?
5. What is replication lag, and what problems can it cause for an application?
6. Walk through what `EXPLAIN ANALYZE` tells you and how you'd use it to fix a slow query.

**Senior**
7. Explain the CAP theorem with a concrete example of a system choosing CP vs AP.
8. Design a sharding strategy for a multi-tenant SaaS where some tenants are 1000x larger than others ("noisy neighbor" / hot shard problem).
9. A transaction holds a lock and another transaction is waiting — how do you debug and resolve a production deadlock?
10. When would you choose denormalization over normalization, and how do you keep denormalized data consistent?

**Staff**
11. Design the data layer for a system that must support both strong consistency for financial transactions and high read throughput for analytics — same data, different guarantees needed.
12. Your sharded database needs to add shards to handle growth — design a re-sharding strategy with zero downtime.
13. How would you design a multi-region database architecture that satisfies data residency laws (e.g., EU user data must stay in the EU) while still supporting a global product?

---

## 6. Common Mistakes

| Mistake | Why it happens | Impact | Prevention |
|---|---|---|---|
| No indexes on foreign keys / frequently filtered columns | Schema designed without considering query patterns | Full table scans, degrading exponentially as data grows — often invisible until production data volume | Design indexes based on actual query patterns; use `EXPLAIN ANALYZE` during development |
| Treating replicas as "the same as primary" for reads right after a write | Replication feels instant in dev with low load | "I just saved my profile but it shows old data" bugs in production | Read-your-writes from primary for immediately-consistent needs; understand replication lag |
| Sharding too early | Premature optimization / cargo culting big tech | Massive operational complexity, cross-shard queries, for a dataset that would fit on one machine for years | Exhaust vertical scaling, indexing, caching, and read replicas first (Module 24) |
| No connection pool limits / unbounded connections | Default client settings, no capacity planning | "Too many connections" errors take down the whole DB under load | Configure pool size based on `(DB max_connections) / (number of app instances)` |
| Long-running transactions holding locks | Doing slow work (API calls, loops) inside a `BEGIN...COMMIT` block | Blocks other transactions, causes timeouts and deadlocks cluster-wide | Keep transactions short; do slow/external work outside the transaction boundary |
| Assuming NoSQL means "no schema design needed" | Misunderstanding schema flexibility as "no planning" | Inconsistent document shapes, expensive migrations, query patterns that don't match access patterns | Model NoSQL schemas around access patterns just as deliberately as relational ones (Module 08) |

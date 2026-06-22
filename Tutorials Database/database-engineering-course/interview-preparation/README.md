# Database Engineering Interview Preparation

## How to Use This Guide

This guide is organized by topic. Each section includes the most commonly asked questions with detailed answers suitable for senior engineer interviews.

---

## Section 1: SQL & Relational Databases

### Q1: Explain the difference between INNER JOIN, LEFT JOIN, RIGHT JOIN, and FULL OUTER JOIN.

**INNER JOIN** returns only rows where there's a match in both tables. **LEFT JOIN** returns all rows from the left table plus matching rows from the right (NULLs where no match). **RIGHT JOIN** is the reverse. **FULL OUTER JOIN** returns all rows from both tables with NULLs where there's no match.

```sql
-- All users who have orders
SELECT u.name, o.total FROM users u INNER JOIN orders o ON u.id = o.user_id;

-- All users, whether or not they have orders
SELECT u.name, o.total FROM users u LEFT JOIN orders o ON u.id = o.user_id;
```

Performance: INNER JOINs are typically fastest because they reduce result sets. LEFT JOINs with `WHERE right_table.id IS NULL` is a common pattern for finding unmatched rows (anti-join).

### Q2: What are database indexes and when should you use them?

Indexes are data structures (usually B-trees) that speed up data retrieval at the cost of slower writes and additional storage. Use indexes on columns frequently used in WHERE, JOIN, ORDER BY, and GROUP BY clauses.

**When to add indexes**: columns in WHERE clauses with high selectivity, foreign key columns, columns used in ORDER BY.

**When NOT to index**: small tables (<1000 rows), columns with low cardinality (boolean), tables with heavy write workloads, columns rarely queried.

**Types**: B-tree (default, range queries), Hash (equality only), GIN (arrays, JSONB, full-text), GiST (geometry, range types), BRIN (large naturally-ordered tables).

### Q3: Explain ACID properties with examples.

- **Atomicity**: All operations in a transaction succeed or all fail. A bank transfer debits AND credits, or neither.
- **Consistency**: Transaction moves DB from one valid state to another. Constraints (FK, CHECK, UNIQUE) are enforced.
- **Isolation**: Concurrent transactions don't interfere. Levels: Read Uncommitted → Read Committed → Repeatable Read → Serializable.
- **Durability**: Once committed, data survives crashes. Achieved via WAL (Write-Ahead Log).

### Q4: What are the isolation levels and what anomalies does each prevent?

| Level | Dirty Read | Non-Repeatable Read | Phantom Read |
|-------|-----------|-------------------|-------------|
| Read Uncommitted | Possible | Possible | Possible |
| Read Committed | Prevented | Possible | Possible |
| Repeatable Read | Prevented | Prevented | Possible* |
| Serializable | Prevented | Prevented | Prevented |

*PostgreSQL's Repeatable Read also prevents phantoms via MVCC/SSI.

PostgreSQL default: Read Committed. MySQL InnoDB default: Repeatable Read.

### Q5: Explain database normalization (1NF through BCNF).

- **1NF**: Atomic values, no repeating groups. Each cell has one value.
- **2NF**: 1NF + no partial dependencies. Non-key columns depend on the entire primary key.
- **3NF**: 2NF + no transitive dependencies. Non-key columns depend only on the primary key.
- **BCNF**: Every determinant is a candidate key.

In practice, most applications use 3NF for write-heavy systems and denormalize for read-heavy. The key trade-off: normalization reduces data anomalies but requires JOINs.

### Q6: How does PostgreSQL's MVCC work?

MVCC (Multi-Version Concurrency Control) allows readers and writers to not block each other. Each row version has `xmin` (transaction that created it) and `xmax` (transaction that deleted/updated it). Readers see a snapshot of data consistent with their transaction start time. Updates create new row versions rather than overwriting. VACUUM cleans up old versions that no visible transaction can see.

### Q7: Explain the difference between optimistic and pessimistic locking.

**Pessimistic locking**: Lock the row before reading/modifying. Other transactions wait.
```sql
SELECT * FROM products WHERE id = 1 FOR UPDATE;
-- Row is locked until COMMIT/ROLLBACK
```

**Optimistic locking**: Don't lock. Check version on write.
```sql
UPDATE products SET stock = stock - 1, version = version + 1
WHERE id = 1 AND version = 5;
-- If 0 rows affected → someone else modified it → retry
```

Use pessimistic when conflicts are frequent, optimistic when conflicts are rare.

---

## Section 2: NoSQL & MongoDB

### Q8: When would you choose MongoDB over PostgreSQL?

MongoDB when: schema evolves frequently (product catalogs with varying attributes), document-oriented data (embedded subdocuments avoid JOINs), rapid prototyping, horizontal scaling is needed early, content management, real-time analytics with aggregation pipeline.

PostgreSQL when: complex relationships, ACID transactions across multiple entities, complex queries with JOINs, strong data integrity requirements, mature ecosystem needed.

The answer is never absolute — PostgreSQL with JSONB handles many semi-structured use cases, and MongoDB 4.0+ supports multi-document transactions.

### Q9: Explain embedding vs referencing in MongoDB.

**Embedding**: Store related data in the same document. Use when: data is accessed together, one-to-few relationship, data doesn't change frequently.
```javascript
{ name: "Nikhil", addresses: [{ street: "123 Main", city: "NYC" }] }
```

**Referencing**: Store references (IDs) to other documents. Use when: many-to-many relationships, data is large and rarely accessed together, data updates independently.
```javascript
{ name: "Nikhil", addressIds: [ObjectId("...")] }
```

**Rule of thumb**: If you always need the data together and it's bounded, embed. If it grows unbounded or is shared across documents, reference.

### Q10: How does MongoDB sharding work?

MongoDB sharding distributes data across multiple servers (shards). Components: mongos (router), config servers (metadata), shard servers (data).

**Shard key** determines data distribution. Good shard keys have: high cardinality, even distribution, query isolation (queries hit one shard).

Bad shard key example: `{ status: 1 }` — only a few values, creates hot spots. Good: `{ tenantId: 1, _id: 1 }` — distributes evenly, queries for one tenant hit one shard.

---

## Section 3: Redis

### Q11: What caching patterns do you know?

- **Cache-Aside**: App checks cache → miss → query DB → populate cache. Most common.
- **Write-Through**: App writes to cache and DB simultaneously. Ensures cache consistency.
- **Write-Behind**: App writes to cache → cache asynchronously writes to DB. Fast writes but risk of data loss.
- **Read-Through**: Cache fetches from DB on miss (cache library handles it).

Cache invalidation strategies: TTL (time-based), event-driven (invalidate on write), versioned keys.

### Q12: How would you prevent cache stampede?

Cache stampede: many concurrent requests for the same expired key all hit the database simultaneously.

Solutions:
1. **Locking**: First request acquires a lock, others wait. `SET key:lock NX EX 10`
2. **Early expiration**: Refresh cache before TTL expires (background refresh)
3. **Probabilistic early expiration**: Each request has a small chance of refreshing before TTL
4. **Never-expire + background refresh**: Cache never expires, background job refreshes periodically

---

## Section 4: Distributed Systems

### Q13: Explain the CAP theorem.

In a distributed system, you can only guarantee 2 of 3: **Consistency** (all nodes see the same data), **Availability** (every request gets a response), **Partition Tolerance** (system works despite network failures).

Since network partitions are inevitable, the real choice is CP (consistent but may be unavailable during partition — PostgreSQL, MongoDB) vs AP (available but may return stale data — Cassandra, DynamoDB).

PACELC extends this: when **P**artitioned, choose **A** or **C**; **E**lse (normal operation), choose **L**atency or **C**onsistency.

### Q14: What is the Raft consensus algorithm?

Raft provides consensus (agreement on a value) in distributed systems through leader election. Three roles: Leader, Follower, Candidate.

1. **Leader Election**: Followers timeout → become Candidate → request votes → majority wins → becomes Leader
2. **Log Replication**: Leader receives writes → appends to log → replicates to followers → committed when majority acknowledge
3. **Safety**: Only candidates with the most up-to-date log can win election

Used by: etcd, CockroachDB, TiKV, Consul.

### Q15: How do you handle distributed transactions?

Options:
1. **Two-Phase Commit (2PC)**: Coordinator asks all participants to prepare, then commit. Blocking and slow.
2. **Saga Pattern**: Chain of local transactions with compensating actions for rollback. Async, eventually consistent.
3. **Outbox Pattern**: Write event to outbox table in same transaction as data change, then publish event asynchronously.

For microservices, the saga pattern is most common because it avoids distributed locking.

---

## Section 5: System Design

### Q16: Design the database architecture for a URL shortener.

**Requirements**: Generate short URLs, redirect to original, track click analytics.

**Databases**:
- PostgreSQL: URL mappings (short_code → original_url, user_id, created_at)
- Redis: Cache hot URLs (90% of traffic goes to 10% of URLs)
- TimescaleDB/ClickHouse: Click analytics (time, country, referrer, device)

**Scale**: Base62 encoding gives 62^7 = 3.5 trillion possible short codes. Single PostgreSQL handles millions of URLs. Read-heavy → Redis cache handles most lookups.

### Q17: Design the database for a ride-sharing app.

**PostgreSQL**: Users, rides, payments (ACID for financial transactions)
**Redis**: Driver locations (GEOADD/GEOSEARCH for nearby drivers), surge pricing, rate limiting
**TimescaleDB**: Ride telemetry, trip GPS traces
**MongoDB**: Driver/rider profiles (flexible schema, ratings, documents)
**Elasticsearch**: Ride history search

Key challenges: Real-time location updates (Redis Geo), matching algorithm (read driver locations within radius), payment consistency (PostgreSQL transactions), partitioning rides by city.

### Q18: How would you migrate from MongoDB to PostgreSQL?

1. **Dual-write**: Write to both databases simultaneously
2. **Backfill**: Migrate historical data in batches
3. **Shadow-read**: Read from both, compare results, log discrepancies
4. **Gradual cutover**: Switch reads to PostgreSQL, service by service
5. **Cleanup**: Remove MongoDB writes after verification

Key concerns: Schema mapping (embedded docs → normalized tables), data type differences (ObjectId → UUID/SERIAL), query translation (aggregation pipeline → SQL), downtime minimization.

---

## Section 6: Performance

### Q19: A query is slow. Walk me through how you'd diagnose and fix it.

1. **Get the query plan**: `EXPLAIN (ANALYZE, BUFFERS) SELECT ...`
2. **Check scan type**: Sequential Scan on large table → needs index
3. **Check row estimates vs actual**: If way off → run `ANALYZE` to update statistics
4. **Check for missing indexes**: Create indexes matching WHERE/JOIN/ORDER BY
5. **Check for N+1 queries**: Application-level issue → use JOINs or batch queries
6. **Check connection pool**: Pool exhaustion → queries queue up
7. **Check locks**: `pg_stat_activity` for waiting queries
8. **Check resources**: CPU, memory, disk I/O, connection count

### Q20: How do you handle database scaling?

**Vertical scaling**: Bigger machine (more CPU, RAM, faster SSDs). Simple but has limits.

**Read scaling**: Read replicas for read-heavy workloads. Application routes reads to replicas.

**Write scaling**: 
- Partitioning: Split table by range/hash within one server
- Sharding: Split data across multiple servers
- CQRS: Separate read/write paths

**Caching**: Redis/Memcached for hot data. Reduces DB load 10-100x.

Scale in this order: optimize queries → add indexes → add caching → read replicas → partitioning → sharding.

---

## Quick-Fire Questions

| Question | One-Line Answer |
|----------|----------------|
| DELETE vs TRUNCATE | DELETE is logged, row-by-row, can rollback; TRUNCATE is faster, resets sequences |
| WHERE vs HAVING | WHERE filters rows before grouping; HAVING filters groups after aggregation |
| UNION vs UNION ALL | UNION removes duplicates (slower); UNION ALL keeps all rows |
| Clustered vs Non-clustered index | Clustered = table sorted by index (InnoDB PK); Non-clustered = separate structure pointing to rows |
| Horizontal vs Vertical partitioning | Horizontal = split rows; Vertical = split columns |
| Connection pooling | Reuse database connections instead of creating new ones per request |
| Write-Ahead Log (WAL) | Write changes to log before data files; ensures durability and crash recovery |
| Replication lag | Time delay between write on primary and appearance on replica |
| Hot standby | Replica that serves read queries while replicating |
| Blue-green deployment for DB | Not practical for databases; use rolling migrations instead |

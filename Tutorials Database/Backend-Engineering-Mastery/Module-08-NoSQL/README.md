# Module 08 — NoSQL

> Builds on Module 06's CAP/BASE theory. MongoDB deepens existing MERN knowledge; Redis, Cassandra, DynamoDB, and Elasticsearch extend into new territory. The unifying lesson: **NoSQL is not "no schema design" — it's "design around access patterns instead of entities."** Choosing the wrong data model or shard key is the #1 NoSQL production failure.

---

## 1. Theory

### 1.1 The Polyglot-Persistence Mindset

There is no "best database." Each store is optimized for an access pattern: Postgres for relational/transactional, MongoDB for flexible documents, Redis for hot key-value/structures, Cassandra/DynamoDB for massive write throughput, Elasticsearch for full-text search. Real systems use several (Module 06).

### 1.2 MongoDB (deepening MERN knowledge)

- **Aggregation pipeline:** `$match → $group → $project → $lookup → $unwind` — stages transforming a document stream (put `$match` first to cut data early).
- **Indexes:** single, compound, multikey (arrays), text, TTL; use `explain()` to verify index use.
- **Transactions:** multi-document ACID since 4.0 — use when needed, but single-document atomicity is cheaper; model to avoid cross-document transactions where possible.
- **Sharding:** choose a shard key that distributes writes; a monotonically increasing key (`_id`, timestamp) creates a **hot shard** (all writes hit one node). Prefer hashed or high-cardinality compound keys.
- **Storage engine:** WiredTiger (document-level concurrency, compression).

### 1.3 Redis

In-memory data-structure server. Structures: strings (counters via `INCR`), lists (queues), **sorted sets `ZSET`** (leaderboards, sliding-window rate limits), hashes (objects/sessions), streams (pub/sub + consumer groups), bitmaps, HyperLogLog (approx cardinality). Persistence: **RDB** (snapshots — fast, can lose recent writes) vs **AOF** (append-only — durable, larger). Clustering shards via 16384 hash slots. Single-threaded per shard → pipeline commands; avoid `O(n)` commands.

### 1.4 Cassandra / DynamoDB (wide-column / key-value at scale)

LSM-tree storage (write-optimized). The cardinal rule: **design tables around queries, not entities.** Partition key determines node placement (must distribute load and avoid hot partitions); clustering key determines on-disk sort within a partition (enables range scans like "last 50 messages"). DynamoDB adds GSIs/LSIs, on-demand vs provisioned capacity, and **single-table design**.

### 1.5 Elasticsearch

Inverted index (term → document IDs) for full-text search; document-oriented, near-real-time; relevance scoring (BM25); aggregations for analytics. Use it *alongside* a system-of-record DB, kept in sync via events (Module 14) — never as your only source of truth.

---

## 2. Visual Explanations

### 2.1 Pick-the-Structure (Redis)

```
counter / rate limit ......... String + INCR  /  ZSET (sliding window)
leaderboard / ranking ........ Sorted Set (ZADD / ZRANGE / ZRANK)
queue / job list ............. List (LPUSH/BRPOP) or Stream (consumer groups)
session / object ............. Hash (HSET)
unique visitors (approx) ..... HyperLogLog (PFADD/PFCOUNT)
```

### 2.2 Hot Partition (the killer mistake)

```
GOOD shard key (hashed user_id):   writes spread → [n0][n1][n2][n3] balanced
BAD shard key (today's date):      ALL of today's writes → [n0] 🔥  others idle
Cassandra/Dynamo/Mongo all fail the same way with a low-cardinality/monotonic key.
```

---

## 3. Code Examples

### 3.1 Beginner — MongoDB Aggregation (sales per category)

```typescript
const result = await Order.aggregate([
  { $match: { status: "completed" } },                       // filter FIRST (use the index)
  { $unwind: "$items" },                                     // one doc per line item
  { $group: { _id: "$items.category", total: { $sum: "$items.priceCents" } } },
  { $sort: { total: -1 } },
]);
```

### 3.2 Intermediate — Redis Leaderboard + Sliding-Window Rate Limit

```typescript
// Leaderboard with a sorted set — O(log n) updates, O(log n + k) range reads.
await redis.zadd("leaderboard", score, userId);
const top10 = await redis.zrevrange("leaderboard", 0, 9, "WITHSCORES");
const myRank = await redis.zrevrank("leaderboard", userId);

// TRUE sliding-window rate limiter (vs Module 04's token bucket) using a ZSET of timestamps.
async function allow(userId: string, limit: number, windowMs: number) {
  const key = `rl:${userId}`, now = Date.now();
  const pipe = redis.multi();
  pipe.zremrangebyscore(key, 0, now - windowMs);  // drop entries older than the window
  pipe.zadd(key, now, `${now}-${Math.random()}`); // record this request
  pipe.zcard(key);                                 // count requests in the window
  pipe.pexpire(key, windowMs);
  const res = await pipe.exec();
  return (res![2][1] as number) <= limit;
}
```

### 3.3 Advanced — Cassandra/DynamoDB Table Designed for an Access Pattern

```sql
-- Access pattern: "fetch the latest N messages in a conversation, newest first."
-- Partition by conversation (co-locates a conversation's messages on one node);
-- cluster by time DESC (on-disk sort enables the range scan directly).
CREATE TABLE messages (
  conversation_id  uuid,
  message_id       timeuuid,        -- time-ordered (Snowflake-like)
  sender_id        uuid,
  body             text,
  PRIMARY KEY ((conversation_id), message_id)
) WITH CLUSTERING ORDER BY (message_id DESC);

-- This query is a single-partition, pre-sorted read — fast at any scale:
-- SELECT * FROM messages WHERE conversation_id = ? LIMIT 50;
-- A 10M-message conversation: bucket the partition key by month (conversation_id, yyyymm)
-- so no single partition grows unbounded.
```

### 3.4 Production — Elasticsearch Search + Redis Cluster Failover

```typescript
// Product search: full-text relevance + filters + pagination, served from ES (kept in
// sync with the system-of-record via events — Module 14, NOT the source of truth).
const results = await es.search({
  index: "products",
  query: {
    bool: {
      must: [{ multi_match: { query: term, fields: ["name^3", "description"] } }], // name weighted 3x
      filter: [{ term: { in_stock: true } }, { range: { price: { lte: maxPrice } } }],
    },
  },
  sort: [{ _score: "desc" }],
  from: page * size, size,
});
```

```typescript
// Redis Cluster client with retry/failover handling (ioredis).
import Redis from "ioredis";
const cluster = new Redis.Cluster(
  [{ host: "redis-0", port: 6379 }, { host: "redis-1", port: 6379 }],
  { redisOptions: { maxRetriesPerRequest: 3 }, scaleReads: "slave" } // read from replicas
);
```

---

## 4. Production Notes

### Performance
- Redis is single-threaded per shard — **pipeline** to cut round trips; never run `KEYS *` (use `SCAN`).
- MongoDB index selectivity matters; verify with `explain()`. Put `$match`/`$limit` early in pipelines.

### Reliability
- Redis persistence is a tradeoff: RDB-only can lose the last seconds of writes on crash — fine for a cache, not for a primary store of durable data.
- MongoDB replica-set failover takes seconds; design clients to retry. Elasticsearch cluster health (green/yellow/red) — yellow = unassigned replicas.

### Security
- MongoDB/Redis historically shipped insecure defaults — **bind to private networks, require auth** (Module 11). Never expose them publicly.

### Cost
- DynamoDB on-demand vs provisioned: on-demand for spiky/unknown traffic, provisioned (+ autoscaling) for steady high volume. Elasticsearch clusters are memory-hungry — size for the working set.

### Monitoring
- Track: Redis memory + evictions, MongoDB replication lag + slow queries (`mongostat`/`mongotop`), ES cluster health + JVM heap, Cassandra compaction/tombstones.

---

## 5. Interview Questions

**Junior** — When MongoDB over PostgreSQL, and vice versa? · Which Redis structure for a leaderboard?

**Mid-Level** — Design a MongoDB schema for a blog (posts/comments) — embed or reference, and why? · How does a sorted set power a rate limiter?

**Senior** — Design a Redis-based rate limiter and leaderboard; justify the structures. · Why does a bad shard key cause hot partitions, and how do you pick a good one?

**Staff** — Design a Cassandra/DynamoDB schema for a messaging app's history optimized for "latest 50 per conversation," and handle a 10M-message conversation. · When do you add Elasticsearch, and how do you keep it consistent with the source of truth?

---

## 6. Common Mistakes

| Mistake | Why it happens | Impact | Prevention |
|---|---|---|---|
| "NoSQL = no schema design" | Misreading flexibility | Unbounded arrays, nested docs, costly migrations | Model around access patterns deliberately |
| Monotonic/low-cardinality shard key | Seems natural (date, _id) | Hot partition saturates one node | Hashed/high-cardinality/compound key |
| Redis as primary store without durability plan | "It persists, right?" | Data loss on restart (RDB window) | Understand RDB/AOF; use a durable system-of-record |
| `LIKE '%term%'` for search | Avoids new infra | Falls over at scale | Real search index (Elasticsearch) |
| Elasticsearch as source of truth | One fewer system | Data loss/inconsistency | Keep a system-of-record; sync via events |
| `KEYS *` / O(n) Redis commands | Habit | Blocks the single thread | `SCAN`; avoid big blocking commands |

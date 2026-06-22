# Module 16: MongoDB Performance

## Introduction

MongoDB performance problems almost always come from three sources: missing indexes, poor schema design, or insufficient resources. This module teaches you to diagnose and fix all three.

## Core Concepts

### Performance Diagnostic Workflow

```mermaid
graph TD
    A[Slow Query] --> B[explain executionStats]
    B --> C{COLLSCAN?}
    C -->|Yes| D[Create appropriate index]
    C -->|No| E{High docsExamined/nReturned ratio?}
    E -->|Yes| F[Refine index or query]
    E -->|No| G{High executionTimeMillis?}
    G -->|Yes| H[Check: working set > RAM? $lookup? unwind?]
    G -->|No| I[Check network latency / connection pool]
```

### Profiler

```javascript
// Enable query profiler (level 2 = all queries, level 1 = slow queries only)
db.setProfilingLevel(1, { slowms: 100 }); // Log queries > 100ms

// View slow queries
db.system.profile.find().sort({ ts: -1 }).limit(5).pretty();

// Key fields:
// millis: execution time
// docsExamined: documents scanned
// nreturned: documents returned
// planSummary: IXSCAN or COLLSCAN
// command: the query that was run
```

### Index Optimization Strategies

```javascript
// 1. ESR Rule (Equality → Sort → Range)
// Query: find orders by userId, sorted by date, within a price range
db.orders.createIndex({ userId: 1, createdAt: -1, total: 1 });
// userId: equality (first)
// createdAt: sort (second)
// total: range (third)

// 2. Covered Queries (index-only scan)
db.users.createIndex({ email: 1, name: 1, role: 1 });
// This query is fully covered:
db.users.find(
  { email: "n@x.com" },
  { name: 1, role: 1, _id: 0 }  // project only indexed fields, exclude _id
);

// 3. Sparse Indexes (skip documents without the field)
db.users.createIndex({ phone: 1 }, { sparse: true });
// Only indexes documents that have a 'phone' field

// 4. Collation-aware indexes for case-insensitive queries
db.users.createIndex(
  { name: 1 },
  { collation: { locale: "en", strength: 2 } }  // case-insensitive
);
```

### Working Set and Memory

```javascript
// The "working set" is the data and indexes actively used by queries.
// If it fits in RAM → fast (reads from cache)
// If it exceeds RAM → slow (reads from disk)

// Check data and index sizes
db.stats();
// { dataSize: 5368709120, indexSize: 1073741824, ... }
// Data: 5GB, Indexes: 1GB → need at least 6GB RAM for the working set

// Check cache usage
db.serverStatus().wiredTiger.cache["bytes currently in the cache"]
db.serverStatus().wiredTiger.cache["tracked dirty bytes in the cache"]
```

### Write Performance

```javascript
// Bulk writes (10-100x faster than individual inserts)
const ops = users.map(u => ({ insertOne: { document: u } }));
await collection.bulkWrite(ops, { ordered: false }); // unordered = parallel

// Write concern impact on performance:
// w: 0     → fire and forget (fastest, unsafe)
// w: 1     → acknowledged by primary (default)
// w: "majority" → acknowledged by majority of replica set (safest)
// j: true  → wait for journal flush (durability guarantee)

// Write concern comparison:
// w:1, j:false  →  ~50,000 inserts/sec
// w:1, j:true   →  ~10,000 inserts/sec
// w:majority     →  ~5,000 inserts/sec
```

### Read Performance

```javascript
// Read preference options:
// primary         → always read from primary (consistent, higher latency)
// primaryPreferred → prefer primary, fall back to secondary
// secondary       → read from secondary (eventual consistency, distributed reads)
// secondaryPreferred → prefer secondary, fall back to primary
// nearest         → lowest latency node

const cursor = db.orders.find({ status: "completed" })
  .readPref("secondaryPreferred");
```

### Connection Pooling

```javascript
// Node.js driver connection pool
const client = new MongoClient(uri, {
  maxPoolSize: 50,          // max connections in pool
  minPoolSize: 5,           // keep minimum connections warm
  maxIdleTimeMS: 30000,     // close idle connections after 30s
  waitQueueTimeoutMS: 5000, // timeout if pool is exhausted
  serverSelectionTimeoutMS: 5000
});
```

## Production Monitoring

```javascript
// Key metrics to monitor:
// 1. Operation latency
db.serverStatus().opLatencies

// 2. Current operations
db.currentOp({ "active": true, "secs_running": { "$gt": 5 } })

// 3. Connection count
db.serverStatus().connections
// { current: 45, available: 955, totalCreated: 12000 }

// 4. Lock percentages
db.serverStatus().globalLock

// 5. Replication lag (on replica)
rs.printReplicationInfo()
rs.printSecondaryReplicationInfo()
```

## Common Mistakes

1. **No indexes on fields used in $match, $sort, $lookup** — collection scans on millions of documents
2. **Indexing every field** — each index costs write performance and RAM
3. **Using `$where` or `$expr` with JavaScript** — can't use indexes, runs JS per document
4. **Large `$in` arrays** — `$in` with 10,000+ values is slow; restructure the query
5. **Not monitoring connection pool** — pool exhaustion causes request timeouts

## Best Practices

1. Follow the ESR rule for compound indexes
2. Monitor `totalDocsExamined / nReturned` ratio — aim for < 2x
3. Keep working set in RAM
4. Use bulk operations for batch writes
5. Set appropriate read preferences for read-heavy workloads
6. Monitor slow queries with the profiler (`slowms: 100`)
7. Use `$project` early in aggregation pipelines to reduce document size

## Interview Questions

1. **Q: How do you diagnose a slow MongoDB query?**
   A: Enable profiler with `db.setProfilingLevel(1, {slowms: 100})`. Check `system.profile` for slow queries. Run `explain("executionStats")` on the slow query. Check `totalDocsExamined` vs `nReturned` — high ratio means inefficient scanning. Verify index usage (`IXSCAN` vs `COLLSCAN`). Check if the working set exceeds available RAM. Review the aggregation pipeline for expensive stages (`$lookup`, `$unwind` on large arrays).

2. **Q: What is the ESR rule?**
   A: Equality → Sort → Range. When designing compound indexes, put equality-match fields first, sort fields second, and range-query fields third. This order maximizes index efficiency because equality narrows the search space, sorting is done in index order (avoiding in-memory sort), and range filtering operates on the remaining keys.

## Summary

MongoDB performance is predictable once you understand the three pillars: indexes (use explain, follow ESR), schema design (embed for read performance, reference for write flexibility), and resource management (working set in RAM, connection pooling, appropriate write concerns). Monitor continuously with the profiler and `serverStatus()`.

# Module 15: MongoDB Deep Dive

## Introduction

You've used MongoDB with Mongoose. This module takes you inside the engine — WiredTiger storage, BSON encoding, the aggregation pipeline internals, and how MongoDB executes queries. Understanding these internals transforms you from a MongoDB user into a MongoDB engineer.

## Internal Architecture

```mermaid
graph TD
    subgraph "MongoDB Server (mongod)"
        QRouter[Query Router]
        QPlanner[Query Planner / Optimizer]
        AggFW[Aggregation Framework]
        
        subgraph "WiredTiger Storage Engine"
            Cache[Block Cache]
            Journal[Journal / WAL]
            BTree[B-tree Storage]
            Compress[Snappy/Zstd Compression]
        end
    end
    
    subgraph "Disk"
        DataFiles[Collection Files .wt]
        IndexFiles[Index Files .wt]
        JournalFiles[Journal Files]
    end
    
    QRouter --> QPlanner
    QPlanner --> AggFW
    AggFW --> Cache
    Cache --> DataFiles
    Journal --> JournalFiles
```

### WiredTiger Storage Engine

WiredTiger is MongoDB's default storage engine since 3.2. Key features:

- **Document-level locking** (not collection-level like the old MMAPv1)
- **Compression**: Snappy (default, fast) or zstd (better ratio)
- **MVCC**: Multiple readers don't block each other
- **Checkpoints**: Every 60 seconds, writes a consistent snapshot to disk
- **Journal**: WAL equivalent, fsynced every 50ms (configurable)

```javascript
// See WiredTiger stats
db.serverStatus().wiredTiger.cache
// {
//   "bytes currently in the cache": 1073741824,
//   "maximum bytes configured": 1610612736,
//   "pages read into cache": 50000,
//   "pages written from cache": 12000
// }
```

### BSON (Binary JSON)

MongoDB stores data as BSON, not JSON. BSON adds:
- Type information (explicit int32, int64, double, date, binary, etc.)
- Length prefixes for faster traversal
- Additional types: ObjectId, Date, BinData, Decimal128, Regular Expression

```javascript
// JSON:  {"name":"Nikhil","age":25}  → 27 bytes (text, no types)
// BSON:  \x27\x00\x00\x00          → 39 bytes (binary, typed, length-prefixed)
//        \x02name\x00\x07\x00\x00\x00Nikhil\x00
//        \x10age\x00\x19\x00\x00\x00
//        \x00

// ObjectId anatomy (12 bytes):
// 4 bytes: Unix timestamp
// 5 bytes: Random value (per process)
// 3 bytes: Incrementing counter
// This makes ObjectIds roughly time-ordered — useful for range queries
```

### Aggregation Pipeline

The aggregation pipeline is MongoDB's most powerful feature — it processes documents through a sequence of stages, each transforming the data:

```mermaid
graph LR
    A[$match] --> B[$group]
    B --> C[$sort]
    C --> D[$project]
    D --> E[$limit]
```

```javascript
// Revenue by category with product details
db.orders.aggregate([
  // Stage 1: Filter completed orders
  { $match: { status: "completed", createdAt: { $gte: ISODate("2024-01-01") } } },
  
  // Stage 2: Unwind the items array (one doc per item)
  { $unwind: "$items" },
  
  // Stage 3: Lookup product details
  { $lookup: {
    from: "products",
    localField: "items.productId",
    foreignField: "_id",
    as: "product"
  }},
  { $unwind: "$product" },
  
  // Stage 4: Group by category
  { $group: {
    _id: "$product.category",
    totalRevenue: { $sum: { $multiply: ["$items.quantity", "$items.price"] } },
    totalOrders: { $sum: 1 },
    avgOrderValue: { $avg: { $multiply: ["$items.quantity", "$items.price"] } }
  }},
  
  // Stage 5: Sort by revenue
  { $sort: { totalRevenue: -1 } },
  
  // Stage 6: Format output
  { $project: {
    category: "$_id",
    totalRevenue: { $round: ["$totalRevenue", 2] },
    totalOrders: 1,
    avgOrderValue: { $round: ["$avgOrderValue", 2] }
  }}
]);
```

**Pipeline optimization**: MongoDB automatically optimizes pipelines:
- `$match` before `$sort` reduces sort input
- `$match` + `$match` are coalesced
- `$match` before `$lookup` reduces lookup input
- `$project` before `$group` reduces memory usage

### Query Execution

```javascript
// See how MongoDB executes a query
db.orders.find({ userId: "user_123", status: "completed" })
  .sort({ createdAt: -1 })
  .limit(10)
  .explain("executionStats");

// Key fields in explain output:
// executionStats.executionTimeMillis: total time
// executionStats.totalDocsExamined: documents scanned
// executionStats.totalKeysExamined: index keys scanned
// executionStats.nReturned: documents returned
// winningPlan.stage: IXSCAN (index) or COLLSCAN (full scan)

// IDEAL: totalDocsExamined ≈ nReturned (no wasted scans)
// BAD:   totalDocsExamined >> nReturned (scanning too many documents)
```

### MongoDB Indexes

```javascript
// Compound index (order matters — leftmost prefix rule applies)
db.orders.createIndex({ userId: 1, status: 1, createdAt: -1 });

// Supports:
// ✅ { userId: "x" }
// ✅ { userId: "x", status: "completed" }
// ✅ { userId: "x", status: "completed", createdAt: { $gte: date } }
// ❌ { status: "completed" } alone (can't skip userId)

// Wildcard index (for varying document structures)
db.products.createIndex({ "attributes.$**": 1 });
// Indexes all fields under "attributes" regardless of name

// Hashed index (for sharding)
db.users.createIndex({ email: "hashed" });

// TTL index (auto-expire documents)
db.sessions.createIndex({ expiresAt: 1 }, { expireAfterSeconds: 0 });

// Check index usage
db.orders.aggregate([{ $indexStats: {} }]);
```

### Transactions

```javascript
// Multi-document transaction (requires replica set)
const session = client.startSession();
session.startTransaction({
  readConcern: { level: "snapshot" },
  writeConcern: { w: "majority" },
  readPreference: "primary"
});

try {
  const ordersCol = client.db("shop").collection("orders");
  const inventoryCol = client.db("shop").collection("inventory");
  
  // Create order
  await ordersCol.insertOne({
    userId: "user_123",
    items: [{ productId: "prod_456", qty: 2 }],
    total: 1998,
    status: "confirmed"
  }, { session });
  
  // Decrement inventory
  const result = await inventoryCol.updateOne(
    { _id: "prod_456", stock: { $gte: 2 } },
    { $inc: { stock: -2 } },
    { session }
  );
  
  if (result.modifiedCount === 0) {
    throw new Error("Insufficient stock");
  }
  
  await session.commitTransaction();
} catch (error) {
  await session.abortTransaction();
  throw error;
} finally {
  session.endSession();
}
```

### Change Streams

```javascript
// Watch for real-time changes (requires replica set)
const changeStream = db.collection("orders").watch([
  { $match: { "fullDocument.status": "shipped" } }
]);

changeStream.on("change", (change) => {
  console.log("Order shipped:", change.fullDocument._id);
  // Send notification, update dashboard, etc.
});

// Change stream operations: insert, update, replace, delete, invalidate
// Backed by the oplog — survives restarts with a resume token
```

## Production Use Cases

### Schema Validation

```javascript
db.createCollection("users", {
  validator: {
    $jsonSchema: {
      bsonType: "object",
      required: ["name", "email", "role"],
      properties: {
        name: { bsonType: "string", minLength: 1, maxLength: 100 },
        email: { bsonType: "string", pattern: "^.+@.+\\..+$" },
        role: { enum: ["user", "admin", "moderator"] },
        age: { bsonType: "int", minimum: 0, maximum: 150 }
      }
    }
  },
  validationLevel: "strict",
  validationAction: "error"
});
```

## Common Mistakes

1. **Not using the aggregation pipeline** — doing data processing in Node.js instead of MongoDB
2. **$lookup on unindexed fields** — causes collection scans on the foreign collection
3. **Ignoring index prefix rule** — compound index (a, b, c) doesn't help queries on b alone
4. **Not setting read/write concerns** — default writeConcern `w:1` can lose data on primary failure
5. **Using `find().forEach()` for batch processing** — use aggregation with `$out` or `$merge`

## Best Practices

1. Use `explain("executionStats")` to verify index usage
2. Set `writeConcern: { w: "majority" }` for important data
3. Use schema validation from day one
4. Use the aggregation pipeline for complex queries
5. Monitor with `db.currentOp()` and `db.serverStatus()`
6. Use change streams instead of polling for real-time features
7. Design schemas for your query patterns, not your entity relationships

## Interview Questions

1. **Q: How does WiredTiger storage engine work?**
   A: WiredTiger stores data in B-trees with document-level concurrency control via MVCC. It compresses data (Snappy by default), uses a page cache for frequently accessed data, and writes a journal (WAL) for durability. Checkpoints every 60 seconds create consistent on-disk snapshots. Document-level locking means concurrent writes to different documents don't block each other.

2. **Q: Explain the MongoDB aggregation pipeline.**
   A: The aggregation pipeline processes documents through sequential stages. Each stage transforms the document stream: `$match` filters, `$group` aggregates, `$sort` orders, `$project` reshapes, `$lookup` joins, `$unwind` flattens arrays. The pipeline is optimized automatically — `$match` stages are moved earlier to reduce data flow. Results can be written to collections with `$out` or `$merge`.

3. **Q: How would you optimize a slow MongoDB query?**
   A: Run `explain("executionStats")`. Check `totalDocsExamined` vs `nReturned` — a large ratio means inefficient scanning. Verify the query uses an index (`IXSCAN` not `COLLSCAN`). For compound queries, ensure the index covers the query fields in the right order (equality → sort → range). Check for `$lookup` on unindexed fields. Consider embedding to eliminate lookups entirely.

## Summary

MongoDB's internals — WiredTiger, BSON, the aggregation pipeline, change streams — are what make it powerful at scale. Understanding how documents are stored, how indexes are chosen, and how the aggregation pipeline optimizes itself transforms your ability to design high-performance MongoDB systems.

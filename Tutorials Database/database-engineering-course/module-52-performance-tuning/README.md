# Module 52: Database Performance Tuning

## Introduction

Performance tuning is the systematic process of identifying and eliminating bottlenecks. It's not guessing — it's measuring, diagnosing, and applying targeted fixes.

## Core Concepts

### Performance Tuning Workflow

```mermaid
graph TD
    M[Measure - Identify bottleneck] --> D[Diagnose - Find root cause]
    D --> F[Fix - Apply targeted change]
    F --> V[Verify - Confirm improvement]
    V --> M
```

### PostgreSQL Tuning

#### Memory Configuration

```ini
# postgresql.conf — tuning for 16GB RAM server

# Shared buffers: 25% of RAM
shared_buffers = 4GB

# Work memory: per-sort/hash operation (be careful — multiplied by connections × operations)
work_mem = 64MB

# Maintenance work memory: for VACUUM, CREATE INDEX
maintenance_work_mem = 1GB

# Effective cache size: hint for query planner (75% of RAM)
effective_cache_size = 12GB

# WAL configuration
wal_buffers = 64MB
checkpoint_completion_target = 0.9
max_wal_size = 4GB
min_wal_size = 1GB

# Connection tuning (use PgBouncer for more connections)
max_connections = 100

# Parallel query
max_parallel_workers_per_gather = 4
max_parallel_workers = 8
```

#### Query Tuning

```sql
-- Step 1: Find slow queries
SELECT query, calls, mean_exec_time, 
       total_exec_time / 1000 / 60 AS total_minutes,
       rows
FROM pg_stat_statements
ORDER BY total_exec_time DESC LIMIT 10;

-- Step 2: Analyze specific query
EXPLAIN (ANALYZE, BUFFERS, FORMAT TEXT)
SELECT u.name, COUNT(o.id) AS order_count, SUM(o.total) AS total_spent
FROM users u
JOIN orders o ON o.user_id = u.id
WHERE o.created_at > NOW() - INTERVAL '30 days'
GROUP BY u.id
ORDER BY total_spent DESC
LIMIT 20;

-- Step 3: Add targeted index
CREATE INDEX CONCURRENTLY idx_orders_user_created 
ON orders (user_id, created_at DESC)
INCLUDE (total);  -- covering index to avoid heap lookup

-- Step 4: Verify improvement
-- Re-run EXPLAIN ANALYZE — should show Index Scan instead of Seq Scan
```

### MongoDB Tuning

```javascript
// Find slow operations
db.setProfilingLevel(1, { slowms: 100 });  // Log queries > 100ms
db.system.profile.find().sort({ ts: -1 }).limit(5);

// Analyze query execution
db.orders.find({ userId: ObjectId("..."), status: "active" })
  .explain("executionStats");
// Look for: totalDocsExamined vs nReturned ratio
// Ideal: ratio close to 1:1

// Optimize with compound index (ESR: Equality, Sort, Range)
db.orders.createIndex({ 
  userId: 1,        // Equality
  createdAt: -1,    // Sort
  status: 1         // Range/filter
});

// Connection pool tuning
const client = new MongoClient(uri, {
  maxPoolSize: 50,          // Max connections per server
  minPoolSize: 10,          // Keep warm connections
  maxIdleTimeMS: 30000,     // Close idle connections after 30s
  waitQueueTimeoutMS: 5000, // Error if can't get connection in 5s
  serverSelectionTimeoutMS: 5000
});
```

### Redis Tuning

```bash
# Memory optimization
maxmemory 4gb
maxmemory-policy allkeys-lru

# Persistence tuning (if using Redis as cache only)
save ""           # Disable RDB
appendonly no     # Disable AOF

# Connection limits
maxclients 10000

# Slow log
slowlog-log-slower-than 10000  # Log commands > 10ms
slowlog-max-len 128
```

### Connection Pooling

```javascript
// PgBouncer-style pooling in Node.js
const { Pool } = require('pg');

const pool = new Pool({
  max: 20,                    // Max connections in pool
  idleTimeoutMillis: 30000,   // Close idle connections after 30s
  connectionTimeoutMillis: 5000, // Error if can't connect in 5s
  
  // Statement-level pooling simulation
  allowExitOnIdle: true
});

// Monitor pool health
setInterval(() => {
  console.log({
    total: pool.totalCount,
    idle: pool.idleCount,
    waiting: pool.waitingCount
  });
}, 10000);
```

### N+1 Query Problem

```javascript
// ❌ N+1: 1 query for users + N queries for orders
const users = await pool.query('SELECT * FROM users LIMIT 100');
for (const user of users.rows) {
  const orders = await pool.query('SELECT * FROM orders WHERE user_id = $1', [user.id]);
  user.orders = orders.rows;
}
// Result: 101 queries!

// ✅ Fix: JOIN or batch query
const result = await pool.query(`
  SELECT u.*, json_agg(o.*) AS orders
  FROM users u
  LEFT JOIN orders o ON o.user_id = u.id
  GROUP BY u.id
  LIMIT 100
`);
// Result: 1 query!

// ✅ MongoDB: Use $lookup (aggregation pipeline)
const result = await db.collection('users').aggregate([
  { $limit: 100 },
  { $lookup: {
    from: 'orders',
    localField: '_id',
    foreignField: 'userId',
    as: 'orders'
  }}
]).toArray();
```

## Common Mistakes

1. **Premature optimization** — measure first, optimize what's actually slow
2. **Too many indexes** — every index slows writes and uses memory
3. **work_mem too high** — it's per-operation, not total
4. **Not using EXPLAIN ANALYZE** — guessing instead of measuring
5. **Ignoring connection pooling** — each connection costs ~10MB in PostgreSQL

## Best Practices

1. Always measure before and after changes
2. Start with the query responsible for the most total time (frequency × duration)
3. Use connection pooling (PgBouncer for PostgreSQL)
4. Configure memory based on actual workload
5. Use EXPLAIN ANALYZE for query optimization
6. Fix N+1 queries in application code
7. Add indexes based on actual query patterns, not theoretical

## Summary

Performance tuning follows a cycle: measure → diagnose → fix → verify. Start with the biggest bottleneck. Usually it's a missing index, an N+1 query, or misconfigured memory. Use EXPLAIN ANALYZE, pg_stat_statements, and the database profiler to find problems. Apply targeted fixes, not blanket changes.

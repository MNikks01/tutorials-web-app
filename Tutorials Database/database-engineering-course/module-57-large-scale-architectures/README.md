# Module 57: Large-Scale Database Architectures

## Introduction

At scale (millions of users, billions of records, thousands of QPS), a single database doesn't cut it. This module covers the patterns that companies like Netflix, Uber, and Stripe use to scale their data layers.

## Core Concepts

### CQRS (Command Query Responsibility Segregation)

```mermaid
graph TD
    subgraph "Write Path (Commands)"
        API_W[API - Write] --> PG[PostgreSQL Primary]
        PG --> CDC[Change Data Capture]
    end
    
    subgraph "Read Path (Queries)"
        CDC --> ES[Elasticsearch - Search]
        CDC --> Redis[Redis - Cache]
        CDC --> DW[Data Warehouse - Analytics]
        API_R[API - Read] --> ES
        API_R --> Redis
    end
```

**CQRS separates read and write models:**
- Writes go to a normalized relational database (PostgreSQL)
- Reads come from denormalized, query-optimized stores (Elasticsearch, Redis, materialized views)
- CDC (Change Data Capture) syncs data between them

```javascript
// Write side — simple, normalized
async function createOrder(userId, items) {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    
    const order = await client.query(
      'INSERT INTO orders (user_id, status) VALUES ($1, $2) RETURNING id',
      [userId, 'pending']
    );
    
    for (const item of items) {
      await client.query(
        'INSERT INTO order_items (order_id, product_id, quantity, price) VALUES ($1, $2, $3, $4)',
        [order.rows[0].id, item.productId, item.quantity, item.price]
      );
    }
    
    await client.query('COMMIT');
    // CDC picks up the change and updates read stores
    return order.rows[0];
  } catch (e) {
    await client.query('ROLLBACK');
    throw e;
  } finally {
    client.release();
  }
}

// Read side — denormalized, fast
async function getOrdersForUser(userId) {
  // Read from Elasticsearch (denormalized, includes product names, totals)
  const { hits } = await esClient.search({
    index: 'orders',
    body: {
      query: { term: { userId } },
      sort: [{ createdAt: 'desc' }],
      size: 20
    }
  });
  return hits.hits.map(h => h._source);
}
```

### Event Sourcing

```mermaid
graph LR
    Command[Command] --> ES[Event Store]
    ES --> E1["OrderCreated {items, total}"]
    ES --> E2["PaymentProcessed {amount}"]
    ES --> E3["OrderShipped {tracking}"]
    
    E1 --> Proj[Projection]
    E2 --> Proj
    E3 --> Proj
    Proj --> Read[Read Model - Current State]
```

Instead of storing current state, store the sequence of events that produced it:

```javascript
// Event store (PostgreSQL or MongoDB)
// events: id, aggregate_id, type, data, version, timestamp

async function processOrder(orderId, command) {
  // Load events for this order
  const events = await pool.query(
    'SELECT * FROM events WHERE aggregate_id = $1 ORDER BY version',
    [orderId]
  );
  
  // Rebuild current state from events
  let state = {};
  for (const event of events.rows) {
    state = applyEvent(state, event);
  }
  
  // Generate new events from command
  const newEvents = handleCommand(state, command);
  
  // Persist new events (optimistic concurrency)
  for (const event of newEvents) {
    await pool.query(
      'INSERT INTO events (aggregate_id, type, data, version) VALUES ($1, $2, $3, $4)',
      [orderId, event.type, JSON.stringify(event.data), state.version + 1]
    );
  }
}
```

### Change Data Capture (CDC) with Debezium

```yaml
# Debezium connector for PostgreSQL → Kafka
{
  "name": "postgres-connector",
  "config": {
    "connector.class": "io.debezium.connector.postgresql.PostgresConnector",
    "database.hostname": "postgres",
    "database.port": "5432",
    "database.user": "debezium",
    "database.password": "password",
    "database.dbname": "myapp",
    "database.server.name": "myapp",
    "table.include.list": "public.orders,public.users",
    "plugin.name": "pgoutput",
    "publication.name": "dbz_publication"
  }
}
```

```javascript
// Consume CDC events to sync to Elasticsearch
const { Kafka } = require('kafkajs');
const kafka = new Kafka({ brokers: ['kafka:9092'] });
const consumer = kafka.consumer({ groupId: 'es-sync' });

await consumer.subscribe({ topic: 'myapp.public.orders' });

await consumer.run({
  eachMessage: async ({ message }) => {
    const change = JSON.parse(message.value.toString());
    
    if (change.op === 'c' || change.op === 'u') {
      // Insert or update → index in Elasticsearch
      await esClient.index({
        index: 'orders',
        id: change.after.id.toString(),
        body: change.after
      });
    } else if (change.op === 'd') {
      // Delete
      await esClient.delete({ index: 'orders', id: change.before.id.toString() });
    }
  }
});
```

### Data Partitioning at Scale

```javascript
// Application-level sharding for multi-tenant SaaS
class ShardRouter {
  constructor(shardConfigs) {
    // shardConfigs: [{ id: 0, host: 'shard-0.db.internal', range: [0, 999] }, ...]
    this.pools = {};
    for (const shard of shardConfigs) {
      this.pools[shard.id] = new Pool({
        host: shard.host,
        database: 'myapp',
        max: 20
      });
    }
    this.shardConfigs = shardConfigs;
  }
  
  getShardForTenant(tenantId) {
    // Consistent hashing or range-based
    const shardId = tenantId % this.shardConfigs.length;
    return this.pools[shardId];
  }
  
  async queryForTenant(tenantId, text, params) {
    const pool = this.getShardForTenant(tenantId);
    return pool.query(text, params);
  }
  
  async queryAllShards(text, params) {
    // Fan-out query across all shards
    const results = await Promise.all(
      Object.values(this.pools).map(pool => pool.query(text, params))
    );
    return results.flatMap(r => r.rows);
  }
}
```

## Interview Questions

1. **Q: How does Netflix handle database scaling for 200M+ users?**
   A: Polyglot persistence: Cassandra for user data and viewing history (write-heavy, eventually consistent), PostgreSQL for billing and accounts (ACID), EVCache (memcached) for caching, Elasticsearch for search, Apache Kafka for event streaming between services. CQRS pattern with CDC to sync data. Data partitioned by region and user ID. Each microservice owns its database (database-per-service pattern).

2. **Q: What is CQRS and when would you use it?**
   A: CQRS separates the write model (optimized for consistency and validation) from the read model (optimized for query patterns). Use when read and write patterns differ significantly, when you need different data stores for different query types, or when read scale far exceeds write scale. Don't use for simple CRUD — it adds complexity (eventual consistency, event handling) that isn't justified for simple applications.

## Summary

Large-scale architectures use CQRS to separate read/write paths, event sourcing for audit and replay, CDC for real-time data synchronization, and sharding for horizontal scaling. These patterns add complexity — use them when scale demands it, not prematurely.

# Module 56: Database System Design

## Introduction

System design interviews and real-world architecture both center on choosing the right database for each component. This module teaches you to decompose a system into data requirements and pick databases that fit.

## Core Concepts

### System Design Framework for Databases

```mermaid
graph TD
    Req[1. Requirements] --> Data[2. Data Model]
    Data --> Access[3. Access Patterns]
    Access --> Choose[4. Choose Database]
    Choose --> Scale[5. Scaling Strategy]
    Scale --> HA[6. High Availability]
    HA --> Monitor[7. Monitoring]
```

### Database Selection Decision Tree

```mermaid
graph TD
    Start[What are your access patterns?] --> Q1{Complex queries/JOINs?}
    Q1 -->|Yes| Relational[PostgreSQL / Aurora]
    Q1 -->|No| Q2{Key-value lookups?}
    Q2 -->|Yes| Q3{Need durability?}
    Q3 -->|Yes| KV[DynamoDB / MongoDB]
    Q3 -->|No| Cache[Redis]
    Q2 -->|No| Q4{Full-text search?}
    Q4 -->|Yes| Search[Elasticsearch]
    Q4 -->|No| Q5{Graph traversals?}
    Q5 -->|Yes| Graph[Neo4j / Neptune]
    Q5 -->|No| Q6{Time-series data?}
    Q6 -->|Yes| TS[TimescaleDB / InfluxDB]
    Q6 -->|No| Q7{Vector similarity?}
    Q7 -->|Yes| Vector[Pinecone / Qdrant]
    Q7 -->|No| Relational
```

### Polyglot Persistence: E-Commerce Example

```mermaid
graph TD
    subgraph "E-Commerce Platform"
        App[API Gateway / Express.js]
        
        App --> PG["PostgreSQL
        Users, Orders, Products
        (ACID transactions)"]
        
        App --> Redis1["Redis
        Sessions, Cart, Rate Limiting
        (sub-ms latency)"]
        
        App --> Mongo["MongoDB
        Product Catalog, Reviews
        (flexible schema)"]
        
        App --> ES["Elasticsearch
        Product Search, Autocomplete
        (full-text + facets)"]
        
        App --> Redis2["Redis Streams
        Order Events, Notifications
        (event processing)"]
    end
```

### Capacity Estimation

```
Example: Social media platform — 10M DAU

Reads:
  - Timeline: 10M users × 10 views/day = 100M reads/day
  - 100M / 86400 = ~1,150 reads/sec average
  - Peak (3x): ~3,500 reads/sec

Writes:
  - Posts: 10M users × 0.5 posts/day = 5M writes/day
  - 5M / 86400 = ~58 writes/sec average
  - Peak: ~175 writes/sec

Storage:
  - Post: ~1KB (text + metadata)
  - 5M posts/day × 1KB = 5GB/day
  - 5GB × 365 = 1.8TB/year (before replication)
  
  → PostgreSQL handles this easily on a single primary + replicas
  → Cache hot data in Redis (timelines, trending)
  → Elasticsearch for search
```

### Designing a URL Shortener

```javascript
// Database choices:
// 1. PostgreSQL — URL mapping (ACID, unique constraints)
// 2. Redis — URL cache (fast lookups for popular URLs)

// Schema
// CREATE TABLE urls (
//   short_code VARCHAR(8) PRIMARY KEY,
//   original_url TEXT NOT NULL,
//   user_id INTEGER,
//   created_at TIMESTAMPTZ DEFAULT NOW(),
//   click_count BIGINT DEFAULT 0
// );
// CREATE INDEX idx_urls_user ON urls(user_id);

const CACHE_TTL = 3600; // 1 hour

async function shortenUrl(originalUrl, userId) {
  const shortCode = generateShortCode(); // Base62 encoding
  
  await pool.query(
    'INSERT INTO urls (short_code, original_url, user_id) VALUES ($1, $2, $3)',
    [shortCode, originalUrl, userId]
  );
  
  // Pre-warm cache
  await redis.setex(`url:${shortCode}`, CACHE_TTL, originalUrl);
  
  return shortCode;
}

async function resolveUrl(shortCode) {
  // Check cache first
  let url = await redis.get(`url:${shortCode}`);
  if (url) return url;
  
  // Cache miss — query database
  const result = await pool.query(
    'SELECT original_url FROM urls WHERE short_code = $1',
    [shortCode]
  );
  
  if (result.rows.length === 0) return null;
  
  url = result.rows[0].original_url;
  await redis.setex(`url:${shortCode}`, CACHE_TTL, url);
  
  // Increment click count asynchronously
  pool.query('UPDATE urls SET click_count = click_count + 1 WHERE short_code = $1', [shortCode]);
  
  return url;
}
```

### Designing a Chat Application

```javascript
// Database choices:
// 1. PostgreSQL — Users, conversations, message history (ACID)
// 2. Redis — Online presence, typing indicators (ephemeral)
// 3. Redis Pub/Sub — Real-time message delivery
// 4. Elasticsearch — Message search

// Schema
// conversations: id, type (direct/group), created_at
// conversation_members: conversation_id, user_id, joined_at, last_read_at
// messages: id, conversation_id, sender_id, content, created_at
//   → Partitioned by created_at (monthly partitions)
//   → Index on (conversation_id, created_at DESC) for timeline

// Real-time with Redis Pub/Sub + WebSocket
const WebSocket = require('ws');
const wss = new WebSocket.Server({ server });

wss.on('connection', (ws, req) => {
  const userId = authenticateUser(req);
  
  // Subscribe to user's conversations
  const subscriber = redis.duplicate();
  subscriber.subscribe(`user:${userId}:messages`);
  subscriber.on('message', (channel, data) => {
    ws.send(data);
  });
  
  ws.on('message', async (rawData) => {
    const { conversationId, content } = JSON.parse(rawData);
    
    // Persist message
    const result = await pool.query(
      'INSERT INTO messages (conversation_id, sender_id, content) VALUES ($1, $2, $3) RETURNING *',
      [conversationId, userId, content]
    );
    
    // Publish to all conversation members
    const members = await pool.query(
      'SELECT user_id FROM conversation_members WHERE conversation_id = $1',
      [conversationId]
    );
    
    for (const member of members.rows) {
      await redis.publish(`user:${member.user_id}:messages`, JSON.stringify(result.rows[0]));
    }
  });
});
```

## Interview Questions

1. **Q: Design the database architecture for a ride-sharing app like Uber.**
   A: PostgreSQL for users, rides, payments (ACID). Redis for driver locations (Geo commands — GEOADD/GEOSEARCH for nearby drivers), surge pricing cache, and session management. TimescaleDB or InfluxDB for ride telemetry and metrics. Elasticsearch for ride history search. MongoDB for driver/rider profiles (flexible schema). PostgreSQL partitioned by city for ride data. Read replicas for analytics. Event-driven architecture with Redis Streams for ride state transitions.

2. **Q: How would you handle a read-heavy vs write-heavy workload?**
   A: Read-heavy: Add read replicas, implement caching (Redis), use materialized views, denormalize hot data. Write-heavy: Partition/shard the write path, use write-behind caching, batch writes, use append-only data structures, consider a write-optimized database (Cassandra, ScyllaDB). Both: Separate read and write paths (CQRS pattern).

## Summary

Database system design is about matching data requirements to the right database. Use the decision tree: relational for complex queries, key-value for simple lookups, search engines for full-text, graph for traversals. Most real systems use polyglot persistence — multiple databases, each handling what it does best.

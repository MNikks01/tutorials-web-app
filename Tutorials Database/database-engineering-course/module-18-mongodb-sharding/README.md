# Module 18: MongoDB Sharding

## Introduction

Sharding is MongoDB's strategy for horizontal scaling. It distributes data across multiple servers (shards), allowing the database to handle more data and higher throughput than a single server can provide.

## Why It Exists

A single MongoDB replica set hits limits:
- **Storage**: One server can hold ~2-5TB practically
- **Write throughput**: One primary handles all writes
- **Working set**: RAM on one server is finite

Sharding splits data across multiple replica sets, each holding a portion of the data.

## Internal Architecture

```mermaid
graph TD
    App[Node.js Application] --> Router1[mongos Router 1]
    App --> Router2[mongos Router 2]
    
    Router1 --> Config[Config Server Replica Set]
    Router2 --> Config
    
    Router1 --> Shard1[Shard 1 - Replica Set]
    Router1 --> Shard2[Shard 2 - Replica Set]
    Router1 --> Shard3[Shard 3 - Replica Set]
    
    Router2 --> Shard1
    Router2 --> Shard2
    Router2 --> Shard3
    
    Config -->|Chunk metadata| Shard1
    Config -->|Chunk metadata| Shard2
    Config -->|Chunk metadata| Shard3
```

**Components:**
- **mongos**: Query router. Knows which shard has which data. Stateless — run multiple for HA.
- **Config servers**: Store metadata — which chunks are on which shards. Must be a 3-member replica set.
- **Shards**: Each shard is a replica set holding a portion of the data.

### Shard Keys

The **shard key** determines how documents are distributed across shards. This is the most critical decision in MongoDB sharding.

```javascript
// Shard by userId (hashed — even distribution)
sh.shardCollection("mydb.orders", { userId: "hashed" });

// Shard by region + createdAt (ranged — locality for range queries)
sh.shardCollection("mydb.events", { region: 1, createdAt: 1 });
```

### Shard Key Strategies

| Strategy | Distribution | Query Routing | Example |
|----------|-------------|---------------|---------|
| **Hashed** | Even | Scatter-gather for ranges | `{ userId: "hashed" }` |
| **Ranged** | May be uneven | Targeted for range queries | `{ createdAt: 1 }` |
| **Compound** | Configurable | Targeted if prefix matches | `{ tenantId: 1, createdAt: 1 }` |
| **Zone-based** | By zone rules | Geographic routing | Shard by region |

### Chunks and Balancing

```mermaid
graph LR
    subgraph "Shard 1"
        C1["Chunk A-F"]
        C2["Chunk G-L"]
    end
    
    subgraph "Shard 2"
        C3["Chunk M-R"]
        C4["Chunk S-X"]
    end
    
    subgraph "Shard 3"
        C5["Chunk Y-Z"]
    end
    
    Balancer[Balancer Process] -->|"Migrate chunk Y-Z to Shard 1"| C5
```

- Data is split into **chunks** (default 128MB each)
- The **balancer** automatically moves chunks between shards to maintain even distribution
- Chunk migration is online — queries continue during migration

### Query Routing

```mermaid
graph TD
    Q1["find({ userId: 'user_123' })"] --> R1["Targeted: Route to specific shard"]
    Q2["find({ status: 'active' })"] --> R2["Scatter-gather: Query ALL shards"]
    Q3["find({ userId: 'user_123', status: 'active' })"] --> R3["Targeted: shard key in query"]
```

**Targeted queries** (include the shard key) go to one shard. **Scatter-gather queries** (no shard key) go to all shards — slow and expensive.

### Choosing the Right Shard Key

```mermaid
graph TD
    Q1[High cardinality?] -->|No| Bad["❌ Bad shard key"]
    Q1 -->|Yes| Q2[Even distribution?]
    Q2 -->|No| Bad
    Q2 -->|Yes| Q3[Supports query patterns?]
    Q3 -->|No| OK["⚠️ Works but scatter-gather queries"]
    Q3 -->|Yes| Good["✅ Good shard key"]
```

**Good shard keys:**
- High cardinality (many distinct values)
- Even distribution (no hot spots)
- Present in common queries (enables targeted routing)
- Not monotonically increasing (causes all writes to go to one shard with ranged sharding — use hashed if needed)

```javascript
// ❌ Bad: status (low cardinality — only a few values)
sh.shardCollection("mydb.orders", { status: 1 });

// ❌ Bad: createdAt alone (monotonically increasing — all new writes go to one shard)
sh.shardCollection("mydb.orders", { createdAt: 1 });

// ✅ Good: hashed _id (even distribution)
sh.shardCollection("mydb.orders", { _id: "hashed" });

// ✅ Good: compound key for multi-tenant
sh.shardCollection("mydb.orders", { tenantId: 1, createdAt: 1 });
// tenantId provides routing; createdAt provides time-range queries within a tenant
```

## Production Use Cases

### Multi-Tenant SaaS

```javascript
// Shard by tenantId — each tenant's data stays on the same shard
sh.shardCollection("saas.documents", { tenantId: 1, _id: 1 });

// Queries always include tenantId → targeted to one shard
db.documents.find({ tenantId: "acme_corp", type: "invoice" });

// Zone sharding for data residency compliance
sh.addShardToZone("shard-eu", "EU");
sh.addShardToZone("shard-us", "US");
sh.updateZoneKeyRange("saas.documents",
  { tenantId: "eu_tenant_min" },
  { tenantId: "eu_tenant_max" },
  "EU"
);
```

## Common Mistakes

1. **Choosing a low-cardinality shard key** — creates jumbo chunks that can't be split
2. **Sharding too early** — sharding adds enormous operational complexity
3. **Not including the shard key in queries** — forces scatter-gather
4. **Monotonically increasing shard key without hashing** — creates a hot shard
5. **Undersized config servers** — config server problems affect the entire cluster
6. **Not testing the shard key** — hard to change after sharding

## Best Practices

1. Don't shard until a single replica set can't handle the workload
2. Choose the shard key based on your most common query patterns
3. Use hashed shard keys for even distribution, compound keys for query locality
4. Monitor chunk distribution and balancer activity
5. Size the oplog large enough to handle chunk migration traffic
6. Test with production-like data volumes before deploying
7. Use zone sharding for data residency requirements

## Interview Questions

1. **Q: How does MongoDB sharding work?**
   A: MongoDB sharding distributes data across multiple replica sets (shards). A shard key determines which shard holds each document. mongos routers direct queries to the right shard(s). Config servers store metadata about chunk distribution. The balancer automatically moves chunks to maintain even distribution. Queries including the shard key are targeted (one shard); queries without it scatter to all shards.

2. **Q: How do you choose a shard key?**
   A: The shard key must have high cardinality (many distinct values), provide even distribution (no hot spots), and be present in common queries (for targeted routing). Avoid monotonically increasing keys with range sharding (causes hot shard) — use hashed sharding instead. For multi-tenant applications, compound keys like `{tenantId: 1, _id: 1}` provide both routing and distribution. The shard key is immutable once set, so test thoroughly with production-like data.

3. **Q: What is the difference between targeted and scatter-gather queries?**
   A: A targeted query includes the shard key, so mongos routes it to the specific shard that holds the data — fast and efficient. A scatter-gather query doesn't include the shard key, so mongos sends it to ALL shards, each shard processes it, and mongos merges the results — slow and expensive. Design your schema and shard key so that the most frequent queries are targeted.

## Summary

Sharding is MongoDB's answer to horizontal scaling, but it comes with significant operational complexity. The shard key decision is irreversible and affects every query's performance. Shard only when you've exhausted vertical scaling and replica-set optimization. When you do shard, choose the key based on query patterns, ensure even distribution, and monitor continuously.

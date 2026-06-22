# Module 13: NoSQL Fundamentals

## Introduction

NoSQL ("Not Only SQL") is an umbrella term for databases that don't use the traditional relational model. As a MongoDB developer, you've been using one type of NoSQL database. This module broadens your understanding to cover the full NoSQL landscape and when each type is appropriate.

## Why It Exists

Relational databases hit limitations at internet scale:
- **Schema rigidity**: ALTER TABLE on billions of rows is impractical
- **Horizontal scaling**: Sharding relational databases is complex and often manual
- **Object-relational mismatch**: Application objects don't map cleanly to normalized tables
- **Write throughput**: Single-master architectures bottleneck writes

NoSQL databases trade some relational guarantees (joins, full ACID, referential integrity) for specific advantages (flexible schemas, horizontal scaling, specialized data models).

## Core Concepts

### NoSQL Categories

```mermaid
graph TD
    NoSQL[NoSQL Databases] --> KV[Key-Value]
    NoSQL --> Doc[Document]
    NoSQL --> Col[Column-Family]
    NoSQL --> Graph[Graph]
    NoSQL --> TS[Time-Series]
    NoSQL --> Search[Search]
    NoSQL --> Vec[Vector]
    
    KV --> KV1[Redis, DynamoDB, Memcached]
    Doc --> Doc1[MongoDB, CouchDB, Firestore]
    Col --> Col1[Cassandra, HBase, ScyllaDB]
    Graph --> Graph1[Neo4j, Neptune, ArangoDB]
    TS --> TS1[InfluxDB, TimescaleDB, QuestDB]
    Search --> Search1[Elasticsearch, OpenSearch, Meilisearch]
    Vec --> Vec1[Pinecone, Qdrant, Weaviate, Milvus]
```

### Category Comparison

| Category | Data Model | Query Pattern | Scaling | Consistency | Example Use Case |
|----------|-----------|---------------|---------|-------------|-----------------|
| **Key-Value** | Key → blob | GET/SET by key | Horizontal | Tunable | Sessions, caching, counters |
| **Document** | Key → JSON document | Rich queries on document fields | Horizontal | Tunable | Product catalogs, user profiles |
| **Column-Family** | Row key → column families | Row key + column range | Horizontal | Tunable (AP) | IoT data, messaging, event logs |
| **Graph** | Nodes + edges | Traversals, path finding | Limited | Strong | Social networks, fraud detection |
| **Time-Series** | Timestamp → measurements | Time range aggregations | Horizontal | Eventual | Monitoring, metrics, IoT |
| **Search** | Documents with inverted indexes | Full-text, faceted search | Horizontal | Eventual | Product search, log analytics |
| **Vector** | ID → high-dim vector | Similarity search (ANN) | Horizontal | Eventual | AI search, recommendations |

### BASE vs ACID

NoSQL databases often follow BASE instead of ACID:

| Property | ACID | BASE |
|----------|------|------|
| **Atomicity** | All or nothing | Best effort |
| **Consistency** | Always valid state | **B**asically **A**vailable |
| **Isolation** | Transactions don't interfere | **S**oft state (data may change without input) |
| **Durability** | Committed data survives crashes | **E**ventual consistency |

**Reality check**: This is a spectrum, not binary. MongoDB supports ACID transactions. DynamoDB supports transactions. Redis has transactions. The trade-offs are nuanced.

### The Polyglot Persistence Pattern

```mermaid
graph TD
    App[Application] --> PG[PostgreSQL - Users, Orders, Payments]
    App --> Mongo[MongoDB - Product Catalog]
    App --> Redis[Redis - Sessions, Cache]
    App --> ES[Elasticsearch - Product Search]
    App --> Neo4j[Neo4j - Recommendations]
    
    style PG fill:#e3f2fd
    style Mongo fill:#e8f5e9
    style Redis fill:#fff3e0
    style ES fill:#fce4ec
    style Neo4j fill:#f3e5f5
```

Use the right database for each workload. Most production systems use 2-4 databases.

### Data Modeling Differences

```javascript
// Relational (normalized)
// users: { id, name, email }
// orders: { id, user_id, total }
// order_items: { id, order_id, product_id, qty, price }
// 3 tables, JOINed on read

// Document (denormalized)
const order = {
  _id: "order_123",
  user: { name: "Nikhil", email: "n@x.com" },
  items: [
    { product: "Laptop", qty: 1, price: 999 },
    { product: "Mouse", qty: 2, price: 29 }
  ],
  total: 1057
};
// 1 document, single read

// Key-Value
// key: "order:123" → value: serialized order JSON

// Column-Family (Cassandra)
// Partition key: user_id
// Clustering key: order_date DESC
// Each row = one order, ordered by date within a user

// Graph
// (:User {name:"Nikhil"})-[:PLACED]->(:Order {total:1057})
// (:Order)-[:CONTAINS]->(:Product {name:"Laptop"})
```

## Performance Considerations

| Database Type | Read Latency | Write Latency | Throughput |
|--------------|-------------|---------------|------------|
| Redis | ~0.1ms | ~0.1ms | 100K+ ops/sec (single node) |
| MongoDB | 1-10ms | 1-10ms | 10K-100K ops/sec |
| PostgreSQL | 1-5ms | 1-5ms | 10K-50K ops/sec |
| Cassandra | 1-5ms | 1-5ms | 100K+ ops/sec (multi-node) |
| Elasticsearch | 10-50ms | 50-200ms | 5K-20K ops/sec |

## Common Mistakes

1. **Choosing NoSQL because "SQL doesn't scale"** — PostgreSQL handles most workloads; NoSQL adds complexity
2. **Using MongoDB as a relational database** — excessive `$lookup` (JOIN) operations
3. **Ignoring consistency requirements** — choosing AP (available/partition-tolerant) when you need strong consistency
4. **Using one database for everything** — forcing a square peg into a round hole
5. **Premature polyglot persistence** — starting with 5 databases when 1-2 would suffice

## Best Practices

1. Start with PostgreSQL. Add specialized databases only when a specific workload demands it.
2. Choose the database based on access patterns, not features lists.
3. Understand the consistency guarantees before storing financial or critical data.
4. Plan for operational complexity — each database is another system to monitor, back up, and maintain.
5. Use managed services (Atlas, ElastiCache, Elastic Cloud) to reduce operational burden.

## Interview Questions

1. **Q: When would you choose a NoSQL database over a relational database?**
   A: When the data model naturally fits a non-relational paradigm (key-value lookups, document storage, graph traversals), when horizontal write scaling is required beyond what a single master can handle, when schema flexibility is important for rapid iteration, or when a specialized query pattern (full-text search, time-series aggregation, vector similarity) is the primary access pattern.

2. **Q: What is polyglot persistence?**
   A: Using multiple database technologies in a single application, each chosen for the workload it handles best. For example: PostgreSQL for transactional data, Redis for caching and sessions, Elasticsearch for search, and a vector database for AI-powered similarity search. The trade-off is increased operational complexity.

## Summary

NoSQL isn't a replacement for SQL — it's a set of specialized tools. Understanding when to use each category is more valuable than deep expertise in any one. The trend is convergence: PostgreSQL adds JSON and vectors, MongoDB adds transactions and SQL-like queries. The best engineers pick the right tool based on access patterns and trade-offs, not ideology.

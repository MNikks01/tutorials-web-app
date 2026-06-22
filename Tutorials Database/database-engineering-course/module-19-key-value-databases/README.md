# Module 19: Key-Value Databases

## Introduction

Key-value databases are the simplest and fastest database category. They store data as key-value pairs with O(1) lookups. If you've ever used a JavaScript object or a Map, you've used a key-value data model.

## Why It Exists

When your access pattern is "given this key, give me the value," a key-value store is 10-100x faster than a relational or document database because it skips query parsing, planning, and optimization.

## Core Concepts

### Key-Value Model

```
Key                    →  Value
─────────────────────────────────────
"session:abc123"       →  {"userId": 5, "role": "admin"}
"user:5:profile"       →  {"name": "Nikhil", "email": "n@x.com"}
"rate_limit:ip:1.2.3"  →  42
"cache:products:top10"  →  [... serialized product list ...]
```

### Key-Value Database Landscape

| Database | Persistence | Data Types | Clustering | Use Case |
|----------|------------|-----------|------------|----------|
| **Redis** | Optional (RDB/AOF) | Rich (strings, lists, sets, hashes, streams) | Redis Cluster | Caching, sessions, pub/sub, queues |
| **Memcached** | None | Strings only | Client-side sharding | Pure caching |
| **DynamoDB** | Yes (managed) | Document-like items | Automatic | Serverless key-value/document |
| **etcd** | Yes (Raft consensus) | Strings | Built-in | Service discovery, config |
| **RocksDB** | Yes (LSM tree) | Bytes | Embedded | Embedded storage engine |

### Access Patterns

Key-value stores excel at:
- **Caching**: Store computed results to avoid recomputation
- **Sessions**: Store user session data with TTL
- **Counters**: Atomic increment/decrement
- **Rate limiting**: Track request counts per time window
- **Distributed locks**: Mutual exclusion across services
- **Leaderboards**: Sorted sets for rankings
- **Pub/Sub**: Real-time messaging

### Key Design

```
// Namespace convention: entity:id:attribute
"user:123:profile"
"user:123:preferences"
"order:456:status"
"session:abc-def-ghi"
"cache:api:products:page:1"
"rate_limit:user:123:minute"
```

**Rules:**
- Use colons as delimiters (convention)
- Include the entity type as prefix for namespacing
- Keep keys short but readable — every byte counts in memory
- Use TTL (Time-To-Live) for ephemeral data

## Performance Considerations

| Operation | Redis (in-memory) | DynamoDB (SSD) | PostgreSQL |
|-----------|-------------------|----------------|------------|
| Point read | ~0.1ms | ~5ms | ~1-5ms |
| Point write | ~0.1ms | ~5ms | ~1-5ms |
| Range scan | ~1ms | ~10ms | ~5-50ms |

## Common Mistakes

1. **Using key-value for complex queries** — no WHERE, no JOIN, no aggregation
2. **Not setting TTL** — memory fills up with stale data
3. **Storing large values** — Redis is not a blob store
4. **Not planning key schema** — inconsistent key naming leads to bugs

## Interview Questions

1. **Q: When would you choose a key-value database over a relational database?**
   A: When the access pattern is purely key-based (GET/SET by key), when sub-millisecond latency is required, for caching layers on top of a primary database, for session storage with TTL, for counters and rate limiting with atomic operations, or for distributed coordination (locks, leader election).

2. **Q: What is the difference between Redis and Memcached?**
   A: Redis supports rich data types (lists, sets, sorted sets, hashes, streams), persistence (RDB/AOF), replication, Lua scripting, pub/sub, and transactions. Memcached supports only strings, has no persistence, uses multi-threading for higher throughput on simple workloads, and has simpler memory management. Choose Redis unless you have a specific reason for Memcached.

## Summary

Key-value databases are the performance tier of your database architecture. They sit between your application and your primary database, handling the access patterns that need sub-millisecond latency. Redis is the dominant choice, but understanding when key-value semantics are sufficient (vs when you need a richer data model) is the key skill.

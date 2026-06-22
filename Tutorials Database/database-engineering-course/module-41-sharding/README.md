# Module 41: Sharding

## Introduction

Sharding distributes data across multiple database servers. Each shard holds a subset of the data and handles a portion of the read/write traffic. Sharding is the primary mechanism for horizontal scaling — when a single server can't handle the load, you add more servers.

## Why It Exists

Vertical scaling (bigger server) has a ceiling. When your database needs more write throughput, more storage, or more memory than a single machine can provide, sharding spreads the load.

## Sharding Strategies

```mermaid
graph TD
    subgraph "Range-Based Sharding"
        S1R["Shard 1: users A-M"]
        S2R["Shard 2: users N-Z"]
    end
    
    subgraph "Hash-Based Sharding"
        S1H["Shard 1: hash(id) % 4 = 0,1"]
        S2H["Shard 2: hash(id) % 4 = 2,3"]
    end
    
    subgraph "Directory-Based Sharding"
        Dir["Lookup Table"]
        Dir --> S1D["Shard 1"]
        Dir --> S2D["Shard 2"]
    end
```

### Application-Level Sharding (Node.js)

```javascript
const pools = {
  shard_0: new Pool({ host: 'shard0.db.internal' }),
  shard_1: new Pool({ host: 'shard1.db.internal' }),
  shard_2: new Pool({ host: 'shard2.db.internal' }),
  shard_3: new Pool({ host: 'shard3.db.internal' }),
};

function getShard(userId) {
  const hash = crypto.createHash('md5').update(String(userId)).digest();
  const shardNum = hash.readUInt32BE(0) % 4;
  return pools[`shard_${shardNum}`];
}

async function getUser(userId) {
  const pool = getShard(userId);
  const result = await pool.query('SELECT * FROM users WHERE id = $1', [userId]);
  return result.rows[0];
}

// Cross-shard query (scatter-gather — expensive!)
async function searchUsers(query) {
  const results = await Promise.all(
    Object.values(pools).map(pool =>
      pool.query('SELECT * FROM users WHERE name ILIKE $1', [`%${query}%`])
    )
  );
  return results.flatMap(r => r.rows).sort((a, b) => a.name.localeCompare(b.name));
}
```

## Sharding Challenges

| Challenge | Description | Mitigation |
|-----------|-------------|------------|
| **Cross-shard queries** | Queries spanning shards are slow | Design shard key to avoid them |
| **Cross-shard transactions** | ACID across shards is hard | Use saga pattern, avoid cross-shard transactions |
| **Resharding** | Adding/removing shards requires data migration | Use consistent hashing |
| **Hotspots** | One shard gets disproportionate traffic | Choose high-cardinality shard key |
| **Referential integrity** | No foreign keys across shards | Enforce in application |

## Consistent Hashing

```mermaid
graph TD
    subgraph "Hash Ring"
        direction TB
        H0["0°"] --> H90["90°: Shard A"]
        H90 --> H180["180°: Shard B"]
        H180 --> H270["270°: Shard C"]
        H270 --> H0
    end
    
    K1["key1 → hash=45° → Shard A"]
    K2["key2 → hash=200° → Shard C"]
```

Adding a shard only moves keys between adjacent positions — not a full reshuffle. DynamoDB, Cassandra, and Riak use consistent hashing.

## When to Shard

Only after exhausting:
1. Query optimization and indexing
2. Connection pooling
3. Read replicas
4. Caching (Redis)
5. Table partitioning
6. Vertical scaling (bigger machine)

## Summary

Sharding is the nuclear option of database scaling. It solves the write throughput and storage ceiling but introduces cross-shard query complexity, distributed transactions, and operational burden. Exhaust every simpler option first.

# Module 44: Eventual Consistency

## Introduction

Eventual consistency guarantees that if no new updates are made, all replicas will eventually converge to the same value. It's the default consistency model for most distributed NoSQL databases and is often "good enough" for many use cases.

## Why It Exists

Strong consistency requires coordination between nodes (consensus), which adds latency and reduces availability. For many workloads — social media feeds, product catalogs, analytics — serving slightly stale data for a few hundred milliseconds is an acceptable trade-off for lower latency and higher availability.

## Core Concepts

### Convergence Mechanisms

| Mechanism | How It Works | Used By |
|-----------|-------------|---------|
| **Read repair** | On read, compare versions across replicas, fix inconsistencies | Cassandra, DynamoDB |
| **Anti-entropy** | Background process compares and syncs replicas | Cassandra (Merkle trees) |
| **Gossip protocol** | Nodes periodically exchange state information | Cassandra, Redis Cluster |
| **Vector clocks** | Track causal history to detect concurrent updates | DynamoDB, Riak |
| **CRDTs** | Data types that merge without coordination | Redis CRDT, Riak |

### CRDTs (Conflict-Free Replicated Data Types)

CRDTs are data structures that can be updated independently and concurrently on different replicas, then merged automatically without conflicts:

```javascript
// G-Counter (Grow-only counter) — each node has its own counter
// Node A: {A: 5, B: 0, C: 0} → total = 5
// Node B: {A: 0, B: 3, C: 0} → total = 3
// Merge: {A: max(5,0), B: max(0,3), C: max(0,0)} = {A: 5, B: 3, C: 0} → total = 8

// LWW-Register (Last-Writer-Wins)
// {value: "Alice", timestamp: 1705000001}
// {value: "Bob", timestamp: 1705000002}
// Merge: take the higher timestamp → {value: "Bob", timestamp: 1705000002}
```

### Designing for Eventual Consistency

```javascript
// Pattern 1: Idempotent operations
// Instead of: incrementCounter()
// Use: setCounter(currentValue + 1) with version check
// Or: use CRDT counters

// Pattern 2: Read-your-writes with sticky sessions
app.use((req, res, next) => {
  // After a write, send reads to the primary for this user
  if (req.session.lastWriteTime && Date.now() - req.session.lastWriteTime < 5000) {
    req.db = primaryPool;
  } else {
    req.db = replicaPool;
  }
  next();
});

// Pattern 3: Compensating transactions (Saga pattern)
// Instead of distributed transactions:
// 1. Reserve inventory (local transaction on inventory shard)
// 2. Charge payment (local transaction on payment shard)
// 3. If payment fails → compensate: release inventory
```

## Summary

Eventual consistency is not "inconsistency" — it's a guarantee that replicas converge, just not immediately. Design your application to handle the window of inconsistency through idempotent operations, read-your-writes patterns, and conflict resolution strategies. For most user-facing applications, eventual consistency with a convergence window of < 1 second is indistinguishable from strong consistency.

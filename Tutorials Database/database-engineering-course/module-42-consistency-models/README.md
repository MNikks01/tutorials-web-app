# Module 42: Consistency Models

## Introduction

Consistency models define what guarantees a distributed system provides about the order and visibility of operations. When you write data to a distributed database, when can other clients read that data? The answer depends on the consistency model.

## Core Concepts

### Consistency Spectrum

```mermaid
graph LR
    Strong["Strong Consistency"] -->|"Weaker"| Linear["Linearizability"]
    Linear --> Sequential["Sequential Consistency"]
    Sequential --> Causal["Causal Consistency"]
    Causal --> ReadYW["Read Your Writes"]
    ReadYW --> Monotonic["Monotonic Reads"]
    Monotonic --> Eventual["Eventual Consistency"]
    
    style Strong fill:#c8e6c9
    style Eventual fill:#ffcdd2
```

| Model | Guarantee | Example DB |
|-------|-----------|-----------|
| **Linearizability** | Every read returns the most recent write (real-time ordering) | Spanner, CockroachDB |
| **Sequential** | All nodes see operations in the same order (but not real-time) | ZooKeeper |
| **Causal** | Causally related operations are seen in order | MongoDB (w:majority + readConcern:majority) |
| **Read-your-writes** | A client always sees its own writes | Most systems with sticky sessions |
| **Monotonic reads** | Once you've seen a value, you won't see an older value | Session-scoped reads |
| **Eventual** | All replicas converge eventually, but may serve stale data | DynamoDB (default), Cassandra |

### Linearizability vs Serializability

These are often confused:
- **Linearizability**: About single operations — every read sees the latest write across all nodes (distributed systems concept)
- **Serializability**: About transactions — multiple operations appear to execute in some serial order (database concept)
- **Strict serializability**: Both — transactions are serializable AND linearizable (strongest guarantee)

### Eventual Consistency in Practice

```javascript
// Write to primary
await primaryDB.query("UPDATE users SET name = 'Nikhil' WHERE id = 1");

// Immediate read from replica — may return old value
const user = await replicaDB.query("SELECT name FROM users WHERE id = 1");
// user.name might be 'OldName' (stale!) if replication hasn't caught up

// After replication lag (typically milliseconds to seconds):
const user2 = await replicaDB.query("SELECT name FROM users WHERE id = 1");
// user2.name = 'Nikhil' (consistent now)
```

### Tunable Consistency (Cassandra/DynamoDB)

```
Write to W nodes, read from R nodes, total N nodes

W=1, R=1: Fastest, eventually consistent
W=N, R=1: Slowest writes, fastest reads, strong consistency
W=QUORUM, R=QUORUM: Balanced, strong consistency (W+R > N)
```

## When Each Model is Appropriate

| Use Case | Required Consistency | Why |
|----------|---------------------|-----|
| Bank transfers | Linearizable | Can't lose money |
| User profile display | Eventual | Seeing stale name for 1s is fine |
| Inventory count | Causal | Must see own reservation |
| Social media feed | Eventual | Slightly stale feed is acceptable |
| Leader election | Linearizable | Must agree on exactly one leader |

## Summary

Consistency is not binary. Understanding the spectrum from linearizable to eventual lets you make informed trade-offs: stronger consistency costs latency and availability; weaker consistency provides speed but requires your application to handle stale reads.

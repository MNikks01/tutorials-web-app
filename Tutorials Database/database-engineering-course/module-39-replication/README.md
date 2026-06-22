# Module 39: Replication

## Introduction

Replication is the process of maintaining copies of data on multiple machines. It provides fault tolerance (data survives machine failure), read scaling (distribute reads across replicas), and geographic proximity (serve reads from the nearest datacenter).

## Replication Topologies

```mermaid
graph TD
    subgraph "Single-Leader"
        P1[Primary] --> R1[Replica 1]
        P1 --> R2[Replica 2]
    end
    
    subgraph "Multi-Leader"
        L1[Leader DC1] <--> L2[Leader DC2]
        L1 --> R3[Replica]
        L2 --> R4[Replica]
    end
    
    subgraph "Leaderless"
        N1[Node 1] <--> N2[Node 2]
        N2 <--> N3[Node 3]
        N1 <--> N3
    end
```

### Single-Leader (Most Common)

One node accepts writes (primary/leader), replicates to followers. Used by PostgreSQL, MySQL, MongoDB.

- **Synchronous**: Write confirmed after replica ACKs (strong consistency, higher latency)
- **Asynchronous**: Write confirmed immediately (fast, risk of data loss on primary failure)
- **Semi-synchronous**: Write confirmed after at least one replica ACKs (balance)

### Multi-Leader

Multiple nodes accept writes. Each leader replicates to others. Used for multi-datacenter setups.

**Conflict resolution** is the main challenge:
- **Last-writer-wins** (LWW): Latest timestamp wins — simple but can lose data
- **Application-level**: Application logic resolves conflicts (most flexible)
- **CRDTs**: Conflict-free data types that merge automatically

### Leaderless

Any node accepts reads and writes. Used by Cassandra, DynamoDB, Riak.

- Client writes to W nodes, reads from R nodes
- If W + R > N, reads see the latest write (quorum consistency)
- Uses read repair and anti-entropy for convergence

## Replication Lag

```mermaid
sequenceDiagram
    participant Client
    participant Primary
    participant Replica
    
    Client->>Primary: Write: user.name = "Nikhil"
    Primary->>Primary: Apply write
    Primary-->>Replica: Replicate (async)
    Note over Primary,Replica: Replication lag: 100ms
    Client->>Replica: Read: user.name = ?
    Replica->>Client: "Nikhil_old" (stale!)
```

**Read-after-write consistency**: If a user writes data and immediately reads, they might read from a replica that hasn't received the write yet. Solutions:
- Read from primary after writes (for the same user)
- Track write timestamps, only read from replicas caught up past that timestamp
- Use `read concern: majority` (MongoDB)

## Common Mistakes

1. **Assuming replicas are always up-to-date** — replication lag is unavoidable with async replication
2. **Not monitoring replication lag** — growing lag indicates a problem
3. **Not testing failover** — automatic failover must be validated
4. **Circular replication bugs** — multi-leader setups can create infinite replication loops

## Interview Questions

1. **Q: What is replication lag and how do you handle it?**
   A: Replication lag is the delay between a write on the primary and its application on replicas. With async replication, replicas may serve stale data. Handle it with: read-after-write consistency (route reads to primary after user writes), monotonic reads (always read from the same replica), and monitoring lag metrics with alerts.

## Summary

Replication is the foundation of fault tolerance and read scaling. Single-leader is simplest and most common. Multi-leader handles multi-datacenter writes but introduces conflict resolution complexity. Leaderless provides the highest availability but requires quorum configuration. Choose based on your consistency, availability, and latency requirements.

# Module 43: CAP Theorem

## Introduction

The CAP theorem states that a distributed system can provide at most two of three guarantees: **Consistency**, **Availability**, and **Partition tolerance**. Since network partitions are inevitable, the real choice is between consistency and availability during a partition.

## The Three Properties

```mermaid
graph TD
    C["C: Consistency - Every read returns the most recent write"]
    A["A: Availability - Every request receives a response"]
    P["P: Partition Tolerance - System operates despite network failures"]
    
    CP["CP: Consistent but may be unavailable during partition"]
    AP["AP: Available but may serve stale data during partition"]
    
    C --> CP
    P --> CP
    A --> AP
    P --> AP
```

- **Consistency (C)**: Every read receives the most recent write or an error
- **Availability (A)**: Every request receives a non-error response (but it might be stale)
- **Partition Tolerance (P)**: The system continues operating despite network partitions between nodes

### Why You Can't Have All Three

```mermaid
sequenceDiagram
    participant Client
    participant Node_A
    participant Node_B
    
    Note over Node_A,Node_B: Network partition occurs!
    Client->>Node_A: Write: x = 42
    Node_A->>Node_A: x = 42 (stored locally)
    Node_A--xNode_B: Can't replicate (partition!)
    
    Client->>Node_B: Read: x = ?
    Note over Node_B: Dilemma:
    Note over Node_B: Return old value (AP - available but inconsistent)
    Note over Node_B: OR return error (CP - consistent but unavailable)
```

### Database Classifications

| Category | Databases | Behavior During Partition |
|----------|-----------|--------------------------|
| **CP** | PostgreSQL, MongoDB (w:majority), HBase, Redis Cluster | Refuses writes/reads if can't reach majority |
| **AP** | Cassandra (default), DynamoDB (default), CouchDB | Accepts reads/writes, may serve stale data |

### The PACELC Extension

CAP only describes behavior during partitions. PACELC extends it: if there's a **P**artition, choose **A**vailability or **C**onsistency; **E**lse (normal operation), choose **L**atency or **C**onsistency.

| Database | During Partition (PAC) | Normal Operation (ELC) |
|----------|----------------------|----------------------|
| PostgreSQL | PC (consistent) | EC (consistent, higher latency) |
| Cassandra | PA (available) | EL (low latency, eventual) |
| MongoDB | PC (majority writes) | EC (consistent reads from primary) |
| DynamoDB | PA (default) | EL (fast, eventual) |
| Spanner | PC (consistent) | EC (consistent, GPS clocks reduce latency) |

## Common Mistakes

1. **Treating CAP as a permanent choice** — the trade-off only matters during partitions
2. **Ignoring latency** — even without partitions, strong consistency has latency costs
3. **Assuming "AP = no consistency"** — AP systems are eventually consistent, not inconsistent
4. **Choosing database based on CAP alone** — consider data model, query patterns, operational complexity

## Summary

CAP theorem isn't about choosing two of three — it's about choosing between consistency and availability during the inevitable network partition. Most databases are configurable (MongoDB's write concern, Cassandra's consistency level). Understand the trade-offs and choose per query based on the data's criticality.

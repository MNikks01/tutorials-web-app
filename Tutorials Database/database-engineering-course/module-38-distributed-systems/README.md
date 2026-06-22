# Module 38: Distributed Systems Fundamentals

## Introduction

A distributed system is a collection of independent computers that appears to its users as a single coherent system. Every database cluster — PostgreSQL with replicas, MongoDB replica sets, Redis Cluster, Elasticsearch clusters — is a distributed system. Understanding distributed systems theory is what separates database users from database engineers.

## Why It Exists

A single server has limits: CPU, RAM, disk, network bandwidth, and availability (one machine can fail). Distributed systems overcome these limits by spreading data and computation across multiple machines.

## Core Concepts

### The Eight Fallacies of Distributed Computing

1. The network is reliable
2. Latency is zero
3. Bandwidth is infinite
4. The network is secure
5. Topology doesn't change
6. There is one administrator
7. Transport cost is zero
8. The network is homogeneous

**Every design decision in distributed databases accounts for these realities.**

### System Model

```mermaid
graph TD
    subgraph "Distributed Database"
        N1[Node 1 - Primary]
        N2[Node 2 - Replica]
        N3[Node 3 - Replica]
    end
    
    N1 <-->|"Network (unreliable, latent)"| N2
    N1 <-->|"Network"| N3
    N2 <-->|"Network"| N3
    
    subgraph "Failure Modes"
        F1[Node crash]
        F2[Network partition]
        F3[Message delay]
        F4[Clock skew]
        F5[Byzantine failure]
    end
```

### Types of Failures

| Failure Type | Description | Example |
|-------------|-------------|---------|
| **Crash failure** | Node stops responding | Server loses power |
| **Network partition** | Some nodes can't communicate | Switch failure separates datacenters |
| **Message delay** | Messages arrive late | Network congestion |
| **Clock skew** | Nodes disagree on time | NTP drift between servers |
| **Byzantine failure** | Node sends incorrect data | Corrupted memory, malicious node |

### Consensus

How do distributed nodes agree on a value? Consensus algorithms (Raft, Paxos, ZAB) solve this:

```mermaid
sequenceDiagram
    participant L as Leader
    participant F1 as Follower 1
    participant F2 as Follower 2
    
    Note over L: Raft Consensus
    L->>F1: AppendEntries(value=X)
    L->>F2: AppendEntries(value=X)
    F1->>L: ACK
    F2->>L: ACK
    Note over L: Majority (2/3) agreed
    L->>F1: Commit(value=X)
    L->>F2: Commit(value=X)
```

**Where it's used:**
- **etcd** (Kubernetes): Raft
- **ZooKeeper** (Kafka): ZAB
- **CockroachDB**: Raft per range
- **MongoDB Config Servers**: Raft

### Leader Election

When the leader fails, followers elect a new leader:

1. Followers detect missing heartbeats (timeout)
2. A follower becomes a candidate and requests votes
3. Majority of nodes vote for the candidate
4. New leader starts accepting writes

**Election time** = detection timeout (~10s) + election (~1s) = ~10-12s of write unavailability

### Quorum

A quorum is the minimum number of nodes that must agree for an operation to succeed:

```
N = total nodes
W = write quorum (nodes that must ACK a write)
R = read quorum (nodes that must respond to a read)

For strong consistency: W + R > N

Example (3 nodes):
W=2, R=2: Strong consistency (any read overlaps with latest write)
W=1, R=1: Eventual consistency (fast but may read stale data)
W=3, R=1: Strong consistency, slow writes, fast reads
```

### Clocks and Ordering

Distributed systems can't rely on wall clocks (they drift). Solutions:

| Approach | How | Used By |
|----------|-----|---------|
| **Lamport clocks** | Logical counters, increment on every event | General ordering |
| **Vector clocks** | Per-node counters, detect concurrent events | DynamoDB, Riak |
| **Hybrid Logical Clocks** | Physical time + logical counter | CockroachDB, MongoDB |
| **TrueTime** | GPS + atomic clocks, bounded uncertainty | Google Spanner |

## Common Mistakes

1. **Assuming the network is reliable** — always handle timeouts and retries
2. **Ignoring partial failures** — one node may succeed while another fails
3. **Using wall clock for ordering** — clocks drift; use logical clocks
4. **Not testing failure scenarios** — use chaos engineering (kill nodes, partition networks)

## Interview Questions

1. **Q: What are the challenges of distributed systems?**
   A: Network unreliability (partitions, latency, message loss), partial failures (some nodes succeed, others fail), clock skew (no global clock), consensus (agreeing on values), and consistency vs availability trade-offs (CAP theorem). Every distributed database makes explicit choices about how to handle these challenges.

2. **Q: Explain the Raft consensus algorithm.**
   A: Raft elects a leader among nodes. The leader receives all writes, replicates them to followers via AppendEntries messages, and commits once a majority acknowledges. If the leader fails, followers detect missing heartbeats, call an election, and a new leader is chosen by majority vote. Raft guarantees that committed entries are durable as long as a majority of nodes survive.

## Summary

Distributed systems are the foundation of every database cluster. Understanding failures, consensus, quorums, and ordering gives you the mental model to reason about database behavior during failures, evaluate consistency guarantees, and design systems that tolerate partial failures.

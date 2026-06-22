# Distributed Systems Cheatsheet

## CAP Theorem
```
Partition happens → Choose:
  CP: Consistent but some requests fail (PostgreSQL, MongoDB, etcd)
  AP: Available but may return stale data (Cassandra, DynamoDB, CouchDB)
```

## PACELC Extension
```
When Partitioned:       Else (normal):
  A or C?                 L or C?
  
PostgreSQL:  PC/EC (consistent always)
MongoDB:     PC/EC (consistent, tunable reads)
Cassandra:   PA/EL (available, low latency)
DynamoDB:    PA/EC (available in partition, consistent normally)
```

## Consistency Models (Strongest → Weakest)
```
Linearizability     → Real-time ordering (Spanner)
Sequential          → Global order, not real-time
Causal              → Cause before effect (MongoDB causal sessions)
Read-your-writes    → See your own writes (PostgreSQL sync replicas)
Eventual            → Eventually converge (DynamoDB, Cassandra)
```

## Replication Topologies
```
Single-Leader:    Primary → Replica1, Replica2 (PostgreSQL, MySQL, MongoDB)
Multi-Leader:     Primary1 ↔ Primary2 (CockroachDB, active-active)
Leaderless:       Any node reads/writes, quorum (Cassandra, DynamoDB)
```

## Quorum Formula
```
N = total nodes, W = write quorum, R = read quorum
Strong consistency: W + R > N
Common: N=3, W=2, R=2 (majority quorum)
```

## Consensus: Raft
```
States: Leader, Follower, Candidate
Election: timeout → candidate → request votes → majority → leader
Replication: leader → append entries → majority ack → commit
Safety: only most up-to-date candidate can win
```

## Failure Types
```
Crash-stop:     Node stops, doesn't recover
Crash-recovery: Node stops, may recover with state
Omission:       Messages lost (send or receive)
Byzantine:      Node behaves arbitrarily (malicious/buggy)
```

# Module 17: MongoDB Replication

## Introduction

MongoDB replication provides data redundancy and high availability through **replica sets** — a group of mongod instances that maintain the same data set. A replica set has one primary (handles writes) and multiple secondaries (replicate the primary's data).

## Why It Exists

A single MongoDB server is a single point of failure. If it crashes or its disk fails, your data is gone. Replication solves this by maintaining copies of data across multiple servers. It also enables read scaling and geographic distribution.

## Internal Architecture

```mermaid
graph TD
    subgraph "Replica Set"
        Primary["Primary (Writes + Reads)"]
        Sec1["Secondary 1 (Reads)"]
        Sec2["Secondary 2 (Reads)"]
        Arbiter["Arbiter (Votes only, no data)"]
    end
    
    Primary -->|Oplog Replication| Sec1
    Primary -->|Oplog Replication| Sec2
    
    Primary <-->|Heartbeat| Sec1
    Primary <-->|Heartbeat| Sec2
    Primary <-->|Heartbeat| Arbiter
    
    App[Node.js App] -->|Writes| Primary
    App -->|Reads| Sec1
```

### The Oplog

The **oplog** (operations log) is a capped collection (`local.oplog.rs`) on the primary that records every write operation. Secondaries tail this oplog and replay operations to stay in sync.

```javascript
// View oplog entries
use local;
db.oplog.rs.find().sort({ ts: -1 }).limit(5).pretty();

// Output:
// {
//   ts: Timestamp(1705000000, 1),
//   op: "i",                          // i=insert, u=update, d=delete
//   ns: "mydb.users",                 // namespace
//   o: { _id: ObjectId("..."), name: "Nikhil" }  // the document
// }

// Check oplog size and window
rs.printReplicationInfo();
// configured oplog size: 1024MB
// log length start to end: 48hrs (how far back the oplog reaches)
// oplog first event time: ...
// oplog last event time: ...
```

**Oplog window**: If a secondary falls behind by more than the oplog window, it can't catch up and needs a full resync. Size the oplog for at least 24-72 hours of operations.

### Elections

When the primary becomes unavailable, secondaries hold an election to choose a new primary:

```mermaid
sequenceDiagram
    participant P as Primary
    participant S1 as Secondary 1
    participant S2 as Secondary 2
    
    Note over P: Primary crashes
    S1->>S1: Detect missing heartbeat (10s timeout)
    S1->>S2: "I want to be primary" (RequestVote)
    S2->>S1: "OK, you're most up-to-date" (Vote)
    Note over S1: Becomes new Primary
    Note over S1: Election takes 10-12 seconds
```

**Election requirements:**
- Majority of voting members must be reachable (3-member set needs 2)
- Candidate must have the most recent oplog entry
- Members can have priority 0 (never become primary)

### Write Concern

```javascript
// Write concern controls durability guarantees
// w: 1 (default) — acknowledged by primary only
await collection.insertOne(doc, { writeConcern: { w: 1 } });

// w: "majority" — acknowledged by majority of replica set
await collection.insertOne(doc, { writeConcern: { w: "majority" } });
// Guarantees data survives primary failure

// w: 0 — fire and forget (fastest, unsafe)
await collection.insertOne(doc, { writeConcern: { w: 0 } });

// j: true — wait for journal flush
await collection.insertOne(doc, { writeConcern: { w: "majority", j: true } });
```

```mermaid
graph LR
    subgraph "w: 1"
        W1[Write] --> P1[Primary ACK]
    end
    
    subgraph "w: majority"
        W2[Write] --> P2[Primary ACK]
        P2 --> S2a[Secondary 1 ACK]
    end
    
    subgraph "w: 0"
        W3[Write] --> N[No ACK]
    end
```

### Read Concern

```javascript
// "local" — returns most recent data on the node (may be rolled back)
db.orders.find().readConcern("local");

// "majority" — returns data acknowledged by majority (durable)
db.orders.find().readConcern("majority");

// "snapshot" — for multi-document transactions
session.startTransaction({ readConcern: { level: "snapshot" } });

// "linearizable" — strongest guarantee, reads reflect all prior majority writes
db.orders.find({ _id: "order_123" }).readConcern("linearizable");
```

## Production Setup

### Docker Compose Replica Set

```yaml
# docker-compose.yml
version: '3.8'
services:
  mongo1:
    image: mongo:7
    command: mongod --replSet rs0 --bind_ip_all
    ports: ["27017:27017"]
    volumes: [mongo1_data:/data/db]
  mongo2:
    image: mongo:7
    command: mongod --replSet rs0 --bind_ip_all
    ports: ["27018:27017"]
    volumes: [mongo2_data:/data/db]
  mongo3:
    image: mongo:7
    command: mongod --replSet rs0 --bind_ip_all
    ports: ["27019:27017"]
    volumes: [mongo3_data:/data/db]

volumes:
  mongo1_data:
  mongo2_data:
  mongo3_data:
```

```javascript
// Initialize replica set (run on mongo1)
rs.initiate({
  _id: "rs0",
  members: [
    { _id: 0, host: "mongo1:27017", priority: 2 },  // preferred primary
    { _id: 1, host: "mongo2:27017", priority: 1 },
    { _id: 2, host: "mongo3:27017", priority: 1 }
  ]
});

// Node.js connection string for replica set
const uri = "mongodb://mongo1:27017,mongo2:27017,mongo3:27017/mydb?replicaSet=rs0";
```

### Monitoring Replication

```javascript
// Check replica set status
rs.status();

// Key fields:
// members[].stateStr: PRIMARY, SECONDARY, ARBITER
// members[].optimeDate: last oplog entry applied
// members[].lastHeartbeat: last heartbeat received

// Check replication lag
rs.printSecondaryReplicationInfo();
// source: mongo2:27017
//   syncedTo: Thu Jan 11 2024 10:30:00
//   0 secs (0 hrs) behind the primary
```

## Common Mistakes

1. **Even number of voting members** — can't achieve majority during network partition (use arbiter)
2. **Oplog too small** — secondary falls behind and requires full resync
3. **w:1 for important data** — data can be lost if primary crashes before replicating
4. **Reading from secondaries without understanding staleness** — data may be seconds behind
5. **Not testing failover** — the first failover shouldn't be in production

## Best Practices

1. Use 3-member replica sets minimum (or 5 for cross-datacenter)
2. Set `w: "majority"` for critical writes
3. Size oplog for 48-72 hours of write volume
4. Test failover regularly with `rs.stepDown()`
5. Monitor replication lag and alert if > 10 seconds
6. Use `readPreference: "secondaryPreferred"` for read-heavy workloads
7. Place members across availability zones for true HA

## Interview Questions

1. **Q: How does MongoDB replica set failover work?**
   A: When the primary becomes unreachable (10-second heartbeat timeout), secondaries call an election. The candidate with the most recent oplog entry and highest priority wins. A majority of voting members must participate. The election takes 10-12 seconds during which no writes are possible. The Node.js driver automatically discovers and routes to the new primary.

2. **Q: Explain write concern and read concern in MongoDB.**
   A: Write concern (`w`) controls how many replica set members must acknowledge a write. `w:1` = primary only, `w:"majority"` = majority of members. Read concern controls which data is visible: `"local"` = latest on the node (may roll back), `"majority"` = only data confirmed by majority (durable), `"snapshot"` = consistent point-in-time for transactions. Together, `w:"majority"` + read concern `"majority"` gives you causal consistency.

## Summary

MongoDB replication provides high availability, data redundancy, and read scaling. The oplog is the mechanism — a capped collection that secondaries tail. Write concern and read concern give you fine-grained control over durability vs performance trade-offs. Always use a replica set in production — a standalone MongoDB server has zero fault tolerance.

# Module 23: Redis Streams

## Introduction

Redis Streams is a durable, append-only log data structure that combines the best of Pub/Sub (real-time) with the durability and features of a message broker like Kafka. It supports consumer groups, message acknowledgment, and replay.

## Why It Exists

Redis Pub/Sub is fire-and-forget — messages are lost if no subscriber is listening. Redis Streams solves this by persisting messages, supporting consumer groups (distribute work across workers), and allowing message replay.

## Internal Architecture

```mermaid
graph TD
    subgraph "Stream: orders"
        E1["1705000000001-0: {action: created, orderId: 123}"]
        E2["1705000000002-0: {action: paid, orderId: 123}"]
        E3["1705000000003-0: {action: shipped, orderId: 123}"]
        E4["1705000000004-0: {action: created, orderId: 124}"]
    end
    
    subgraph "Consumer Group: processors"
        CG[Last delivered ID: 1705000000003-0]
        W1[Worker 1: processes entries 1,3]
        W2[Worker 2: processes entries 2,4]
    end
    
    E1 --> W1
    E2 --> W2
    E3 --> W1
    E4 --> W2
```

### Stream Entry IDs

Every entry has an ID in the format `<millisecondsTimestamp>-<sequenceNumber>`:
- `1705000000001-0`: First entry at timestamp 1705000000001
- `1705000000001-1`: Second entry at the same millisecond
- Auto-generated with `*`: Redis assigns the ID

## Core Concepts

### Producing Messages

```javascript
const Redis = require('ioredis');
const redis = new Redis();

// Add entry to stream (auto-generated ID)
const entryId = await redis.xadd('stream:orders', '*',
  'action', 'created',
  'orderId', '123',
  'userId', 'user_456',
  'total', '99.99'
);
// Returns: "1705000000001-0"

// With max length (cap the stream to prevent unbounded growth)
await redis.xadd('stream:orders', 'MAXLEN', '~', '10000', '*',
  'action', 'created', 'orderId', '124'
);
// ~ means approximate trimming (more efficient)
```

### Reading Messages

```javascript
// Read latest entries
const entries = await redis.xrange('stream:orders', '-', '+', 'COUNT', 10);
// [["1705000000001-0", ["action", "created", "orderId", "123", ...]], ...]

// Read from a specific ID
const newEntries = await redis.xrange('stream:orders', '1705000000002-0', '+');

// Block and wait for new entries (like BLPOP for streams)
const result = await redis.xread('BLOCK', 5000, 'STREAMS', 'stream:orders', '$');
// Blocks up to 5 seconds waiting for new entries
// '$' means "only new entries after this call"
```

### Consumer Groups

Consumer groups distribute stream entries across multiple workers, with acknowledgment and retry:

```javascript
// Create consumer group (start reading from the beginning)
await redis.xgroup('CREATE', 'stream:orders', 'order-processors', '0', 'MKSTREAM');

// Worker reads entries assigned to it
async function processOrders(workerName) {
  while (true) {
    const results = await redis.xreadgroup(
      'GROUP', 'order-processors', workerName,
      'BLOCK', 5000,
      'COUNT', 10,
      'STREAMS', 'stream:orders', '>'  // '>' = only new, undelivered entries
    );
    
    if (!results) continue; // timeout, no new entries
    
    for (const [stream, entries] of results) {
      for (const [id, fields] of entries) {
        const data = {};
        for (let i = 0; i < fields.length; i += 2) {
          data[fields[i]] = fields[i + 1];
        }
        
        try {
          await handleOrder(data);
          await redis.xack('stream:orders', 'order-processors', id); // Acknowledge
        } catch (err) {
          console.error(`Failed to process ${id}:`, err);
          // Don't ACK — entry will be re-delivered
        }
      }
    }
  }
}

// Run multiple workers
processOrders('worker-1');
processOrders('worker-2');
processOrders('worker-3');
```

### Handling Failed Messages (PEL — Pending Entry List)

```javascript
// Check pending entries (unacknowledged)
const pending = await redis.xpending('stream:orders', 'order-processors');
// [totalPending, smallestId, largestId, [[consumer, count], ...]]

// Claim old pending entries (dead worker recovery)
const claimed = await redis.xclaim(
  'stream:orders', 'order-processors', 'worker-2',
  60000, // min idle time: 60 seconds
  '1705000000001-0' // entry ID to claim
);
// worker-2 now owns this entry and can process/ACK it

// Auto-claim (simpler version)
const [nextId, entries] = await redis.xautoclaim(
  'stream:orders', 'order-processors', 'worker-2',
  60000, // min idle time
  '0-0'  // start scanning from
);
```

## Production Use Cases

### Event Sourcing with Redis Streams

```javascript
// Every state change is an event in the stream
await redis.xadd('stream:user:123:events', '*',
  'type', 'profile_updated',
  'field', 'name',
  'oldValue', 'Nikhil',
  'newValue', 'Nikhil M',
  'timestamp', Date.now().toString()
);

// Rebuild state by replaying events
async function rebuildUserState(userId) {
  const events = await redis.xrange(`stream:user:${userId}:events`, '-', '+');
  let state = {};
  for (const [id, fields] of events) {
    const event = parseFields(fields);
    state = applyEvent(state, event);
  }
  return state;
}
```

### Activity Feed

```javascript
// Publish activity
await redis.xadd('stream:feed:user:123', 'MAXLEN', '~', '1000', '*',
  'type', 'post_liked',
  'actorId', 'user:456',
  'actorName', 'Alice',
  'targetId', 'post:789',
  'timestamp', Date.now().toString()
);

// Read feed with pagination
async function getFeed(userId, lastSeenId = '-') {
  return redis.xrange(`stream:feed:user:${userId}`, lastSeenId, '+', 'COUNT', 20);
}
```

## Redis Streams vs Kafka

| Feature | Redis Streams | Apache Kafka |
|---------|--------------|-------------|
| **Persistence** | In-memory + disk | Disk-first |
| **Throughput** | ~100K msg/sec | ~1M msg/sec |
| **Consumer groups** | Yes | Yes |
| **Message ordering** | Per-stream | Per-partition |
| **Retention** | MAXLEN trimming | Time/size-based |
| **Complexity** | Low (it's Redis) | High (ZooKeeper/KRaft) |
| **Best for** | Application events, moderate scale | High-throughput event streaming |

## Common Mistakes

1. **Not trimming streams** — without MAXLEN, streams grow unbounded
2. **Not acknowledging messages** — pending entries pile up
3. **Not handling dead consumers** — use XCLAIM or XAUTOCLAIM
4. **Using streams when Pub/Sub suffices** — streams have overhead; if you don't need durability, use Pub/Sub

## Best Practices

1. Always set MAXLEN (approximate `~` is fine) to prevent unbounded growth
2. Always ACK processed messages
3. Implement dead letter handling with XCLAIM for entries stuck in PEL
4. Use consumer groups for work distribution across service instances
5. Monitor pending entry count as a health metric

## Interview Questions

1. **Q: What is the difference between Redis Pub/Sub and Redis Streams?**
   A: Pub/Sub is fire-and-forget — messages are lost without active subscribers, no persistence, no replay. Streams persist messages in an append-only log, support consumer groups (work distribution), message acknowledgment, and replay from any point. Streams are like a lightweight Kafka built into Redis.

2. **Q: How do consumer groups work in Redis Streams?**
   A: A consumer group tracks which entries have been delivered and acknowledged. Each entry is delivered to exactly one consumer in the group (load balancing). Consumers must ACK entries after processing. Unacknowledged entries remain in the Pending Entry List (PEL) and can be reclaimed by other consumers using XCLAIM/XAUTOCLAIM if the original consumer fails.

## Summary

Redis Streams bridges the gap between simple Pub/Sub and full message brokers like Kafka. It provides durable, ordered, acknowledgeable message delivery with consumer groups — all within Redis. For most application-level event processing needs, Streams eliminates the need for a separate message broker.

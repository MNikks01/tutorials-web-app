# Module 14 — Messaging & Queues

> The backbone of event-driven architecture and the practical foundation for Module 15's Saga pattern and Module 17's microservices. This module covers queues vs. streams, delivery semantics, the **transactional outbox/inbox** (the fix for the dual-write bug), dead-letter queues, idempotent consumers, backpressure, and retry storms — with code.

---

## 1. Theory

### 1.1 Definition

**Asynchronous messaging** decouples a producer from a consumer in time: the producer hands a message to a **broker** and moves on; the consumer processes it later, at its own pace. This buys decoupling, load smoothing (absorb spikes into a buffer), resilience (consumer can be down without losing work), and fan-out (many consumers of one event).

### 1.2 Queues vs. Streams (the two families)

- **Task queue** (RabbitMQ, SQS, Redis lists/streams): a message is a *job*; once a consumer acks it, it's gone. Competing consumers pull work; good for "do this unit of work once."
- **Event log / stream** (Kafka, Kinesis, Redpanda): an append-only, **retained** log; consumers track their own **offset** and can replay. Multiple independent consumer groups read the same events. Good for event sourcing, multiple downstream reactions, and reprocessing.

The decision: *if one logical action needs doing once → queue; if an event needs many independent reactions and/or replay → stream.*

### 1.3 Delivery Semantics

- **At-most-once:** fire and forget; messages can be lost. Rarely acceptable.
- **At-least-once:** the default and the realistic target; messages are redelivered on failure, so consumers **must be idempotent** (duplicates will happen).
- **Exactly-once:** impossible as general cross-system *delivery*; achieved in practice as *at-least-once delivery + idempotent processing*. (Kafka offers exactly-once *semantics* within its own ecosystem via idempotent producers + transactional read-process-write — not general cross-system delivery.)

### 1.4 The Dual-Write Problem → Transactional Outbox

The single most common event-driven bug: a handler does `db.save(order)` then `broker.publish(orderCreated)`. If the process crashes between them, the DB and the event stream **diverge** — the order exists but no event was sent (or vice versa). You cannot atomically write to two systems.

**Transactional Outbox** fixes this: write the domain change *and* an `outbox` row **in the same local DB transaction**. A separate relay (polling or CDC/Debezium) reads unpublished outbox rows and publishes them, marking them sent. Now the event is guaranteed to be published at-least-once iff the transaction committed. The consumer side uses an **Inbox** (dedup table) to make at-least-once safe (idempotent consumption).

---

## 2. Visual Explanations

### 2.1 Queue vs Stream

```
TASK QUEUE (RabbitMQ/SQS):           EVENT LOG (Kafka):
 producer → [ job job job ] → worker   producer → [e0 e1 e2 e3 ...] (retained)
            (acked job is removed)         ▲group A offset=2  ▲group B offset=0
 competing consumers, work done once    independent groups, each replayable
```

### 2.2 Transactional Outbox + Inbox

```
PRODUCER SIDE (atomic)                         RELAY                    CONSUMER SIDE
┌─────────────────────────────┐                                   ┌──────────────────────┐
│ BEGIN                        │     poll/CDC unpublished rows     │ on message(id, ...):  │
│  INSERT orders (...)         │ ───────────────────────────────▶ │  if inbox has id: ack │ ← dedup
│  INSERT outbox (event, sent=F)│    publish → broker → ...        │  else:               │
│ COMMIT                       │     mark outbox row sent=T        │   process + INSERT    │
└─────────────────────────────┘                                   │   inbox(id) in txn    │
  one transaction → no dual-write divergence                       │   ack                 │
                                                                   └──────────────────────┘
```

### 2.3 Dead-Letter Queue + Retry With Backoff

```
consume → process → ok? → ack
                  └ fail → retry (attempt < N) with exponential backoff + JITTER
                         → attempt == N → move to DLQ (alert!) → human/automated triage
Without jitter, all failed messages retry in lockstep → synchronized RETRY STORM.
Without a DLQ, one poison message blocks the queue forever (head-of-line blocking).
```

---

## 3. Code Examples

### 3.1 Beginner — Producing and Consuming (BullMQ over Redis)

```typescript
import { Queue, Worker } from "bullmq";
const connection = { host: process.env.REDIS_HOST, port: 6379 };

// Producer: enqueue an email job; the HTTP request returns immediately.
export const emailQueue = new Queue("emails", { connection });
export async function sendWelcomeEmail(userId: string) {
  await emailQueue.add("welcome", { userId }, {
    attempts: 5,
    backoff: { type: "exponential", delay: 1000 }, // 1s,2s,4s,8s,16s
    removeOnComplete: 1000, removeOnFail: false,    // keep failures for inspection
  });
}

// Consumer: processed off the request path by a separate worker process.
new Worker("emails", async (job) => {
  await emailProvider.send(job.data.userId); // throwing triggers retry/backoff
}, { connection, concurrency: 10 });
```

### 3.2 Intermediate — Idempotent Consumer (Inbox Dedup)

```typescript
// At-least-once delivery means this handler WILL occasionally see the same message twice.
// The inbox table makes processing idempotent: dedup by a stable message/event id.
async function handlePaymentEvent(msg: { id: string; orderId: string; amountCents: number }) {
  await db.tx(async (t) => {
    // Atomic dedup: insert the id; if it already exists, this is a duplicate → skip.
    const inserted = await t.query(
      `INSERT INTO inbox (message_id, processed_at) VALUES ($1, now())
       ON CONFLICT (message_id) DO NOTHING RETURNING message_id`,
      [msg.id]
    );
    if (inserted.rowCount === 0) return; // already processed — safe no-op

    // Real side effect, in the SAME transaction as the dedup insert.
    await t.query(`UPDATE orders SET status='paid' WHERE id=$1`, [msg.orderId]);
  });
}
```

### 3.3 Advanced — Transactional Outbox (Producer) + Relay

```typescript
// Producer: domain write + event are ONE transaction. No dual-write divergence.
async function createOrder(input: { userId: string; total: number }) {
  return db.tx(async (t) => {
    const order = (await t.query(
      `INSERT INTO orders (user_id, total_cents, status) VALUES ($1,$2,'pending') RETURNING *`,
      [input.userId, input.total]
    )).rows[0];

    await t.query(
      `INSERT INTO outbox (id, topic, payload, sent) VALUES (gen_random_uuid(), $1, $2, false)`,
      ["order.created", JSON.stringify({ orderId: order.id, userId: input.userId })]
    );
    return order; // event publication is now guaranteed iff this commit succeeds
  });
}
```

```typescript
// Relay: poll unsent outbox rows and publish. (CDC via Debezium is the higher-scale option,
// streaming the WAL instead of polling.) Runs as a leader-elected singleton (Module 15).
async function relayOutbox(broker: Broker) {
  const rows = (await db.query(
    `SELECT id, topic, payload FROM outbox WHERE sent=false ORDER BY created_at LIMIT 100 FOR UPDATE SKIP LOCKED`
  )).rows;

  for (const row of rows) {
    // Publish carries the outbox id as the message id → consumer inbox dedups it.
    await broker.publish(row.topic, { id: row.id, ...JSON.parse(row.payload) });
    await db.query(`UPDATE outbox SET sent=true, sent_at=now() WHERE id=$1`, [row.id]);
  }
}
// FOR UPDATE SKIP LOCKED lets multiple relay instances share the table without double-publishing.
```

### 3.4 Production — DLQ, Backpressure, and Retry-Storm Avoidance

```typescript
// Consumer with bounded concurrency (backpressure), jittered retries, and a DLQ.
import { Worker, Queue } from "bullmq";
const dlq = new Queue("orders.DLQ", { connection });

new Worker("orders", async (job) => {
  try {
    await processOrder(job.data);
  } catch (err) {
    if (job.attemptsMade >= (job.opts.attempts ?? 5)) {
      // Exhausted retries → DLQ (don't block the queue on a poison message) + ALERT.
      await dlq.add("dead", { original: job.data, error: String(err), failedAt: Date.now() });
      return; // ack so it leaves the main queue
    }
    throw err; // re-throw → BullMQ reschedules with backoff
  }
}, {
  connection,
  concurrency: 20,                 // BACKPRESSURE: cap in-flight work so a spike can't
                                   // exhaust DB connections / memory downstream
  limiter: { max: 100, duration: 1000 }, // and cap throughput (protect fragile downstreams)
});

// Add JITTER to backoff so N simultaneous failures don't retry in lockstep (retry storm).
function jitteredBackoff(attempt: number) {
  const base = Math.min(1000 * 2 ** attempt, 30_000);
  return base / 2 + Math.random() * (base / 2); // full-ish jitter
}
```

```typescript
// Consumer-lag monitoring (Module 18): the #1 health signal for async systems.
// If lag grows unbounded, producers outpace consumers → add consumers or shed load.
async function reportLag(streamLagSeconds: number) {
  metrics.gauge("queue_consumer_lag_seconds", streamLagSeconds);
  if (streamLagSeconds > 300) alert("Consumer lag > 5m — scale out or shed load");
}
```

---

## 4. Production Notes (the five angles)

### Performance
- Batch consume and batch-ack where the broker supports it; per-message round trips cap throughput.
- Partition streams (Kafka) by a key that preserves the ordering you need (e.g., `conversation_id`) while spreading load — ordering is only guaranteed *within* a partition.

### Reliability
- **Every consumer must be idempotent** (inbox dedup) — at-least-once guarantees duplicates.
- **Every queue needs a DLQ + alerting** — without it, one poison message causes head-of-line blocking and silent backlog.
- **Backpressure is mandatory:** bound concurrency and throughput so a producer spike doesn't exhaust downstream DB connections (a classic cascading failure). When you can't keep up, **shed load** (drop low-priority work) rather than topple over.
- **Retry storms:** always use exponential backoff *with jitter*; cap attempts; circuit-break calls to a failing downstream (Module 17) so retries don't amplify an outage.

### Security
- Authenticate producers/consumers to the broker (mTLS/SASL); don't put PII in message payloads without encryption; validate message schemas on consume (a message is untrusted input — Module 11).

### Cost
- Retained streams (Kafka) cost storage; set retention deliberately. Managed queues (SQS) bill per request — chatty fine-grained messages add up; batch.

### Monitoring
- Track: consumer lag, DLQ depth (alert on > 0 for critical queues), processing latency, retry rate, and outbox backlog (unsent rows growing = relay is stuck).

---

## 5. Interview Questions

**Junior**
1. Why use a message queue instead of doing the work synchronously in the request?
2. What is a dead-letter queue and why do you need one?
3. What does "at-least-once delivery" mean for how you write a consumer?

**Mid-Level**
4. What's the difference between a task queue (RabbitMQ/SQS) and an event log (Kafka)?
5. How do you make a consumer idempotent? Why is it necessary?
6. What is a retry storm and how do backoff + jitter prevent it?

**Senior**
7. Explain the dual-write problem and how the transactional outbox solves it.
8. Design a reliable "send notification" pipeline (email/SMS/push) that survives a provider outage and never double-sends.
9. Your consumers can't keep up during a traffic spike. Walk through backpressure and load-shedding options.

**Staff**
10. Design event-driven communication across 20 services: ordering guarantees, schema evolution/registry, replay, and exactly-once semantics where it matters.
11. Choose between Kafka, RabbitMQ, and SQS for three different workloads and justify each.
12. Design the outbox + CDC pipeline (Debezium) for a system that must guarantee every state change emits exactly one logical event downstream.

---

## 6. Common Mistakes

| Mistake | Why it happens | Impact | Prevention |
|---|---|---|---|
| Dual write (DB then publish) | Looks natural | DB and event stream diverge on crash → lost/ghost events | Transactional outbox (+ CDC at scale) |
| Non-idempotent consumers | "It'll only run once" | Duplicate side effects (double charge/email) under redelivery | Inbox dedup by message id |
| No DLQ | Happy-path design | Poison message blocks the queue; silent backlog | DLQ + alert + triage runbook |
| Retries without jitter | Copy-paste backoff | Synchronized retry storm amplifies an outage | Exponential backoff + jitter + capped attempts |
| No backpressure | Unbounded concurrency | Spike exhausts DB connections → cascade | Bounded concurrency + throughput limiter + load shedding |
| Ignoring consumer lag | Not monitored | Unbounded backlog discovered by users | Alert on lag; autoscale consumers |
| Ordering assumed across partitions | Misunderstanding Kafka | Out-of-order processing bugs | Key by ordering scope; order only within a partition |
| Unbounded message retention | Default settings | Storage cost blowup | Set retention; archive cold events to object storage |

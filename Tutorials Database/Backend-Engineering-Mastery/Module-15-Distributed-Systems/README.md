# Module 15 — Distributed Systems

> The Staff-level differentiator module. Everything here is the theory that makes Modules 16 (System Design), 17 (Microservices), and 24 (Scalability) make sense at a deep level rather than as memorized patterns.

---

## 1. Theory

### 1.1 Definition

A **distributed system** is a collection of independent computers that appears to its users as a single coherent system, communicating and coordinating their actions only by passing messages over a network. The defining engineering challenge is that **networks are unreliable, nodes fail independently, and there is no global clock** — yet the system must still behave correctly (or predictably) from the outside.

### 1.2 History

- **1970s–80s:** Lamport's work on logical clocks and ordering of events ("Time, Clocks, and the Ordering of Events," 1978) laid the theoretical groundwork.
- **1985:** FLP impossibility result proves no consensus algorithm can guarantee agreement in an asynchronous network with even one faulty process — a foundational "you can't have everything" result.
- **1998–2001:** Paxos (Lamport) provides a practical (if notoriously hard to understand) consensus protocol.
- **2000:** Eric Brewer's CAP theorem conjecture (formalized by Gilbert & Lynch in 2002) frames the consistency/availability/partition-tolerance tradeoff for the internet era.
- **2007:** Amazon's Dynamo paper popularizes eventual consistency, vector clocks, and consistent hashing for highly available systems — directly inspiring Cassandra, Riak, DynamoDB.
- **2014:** Raft ("In Search of an Understandable Consensus Algorithm") becomes the dominant consensus algorithm in new systems (etcd, Consul, CockroachDB) due to its comprehensibility vs. Paxos.
- **2010s–2026:** Kubernetes (etcd/Raft under the hood), Kafka (its own replication protocol), and cloud-native databases (Spanner, CockroachDB, YugabyteDB) bring distributed-systems guarantees to mainstream backend engineering — concepts that were once "Google-only" are now table stakes for Staff engineers everywhere.

### 1.3 Purpose — Problems Distributed Systems Solve (and Create)

**Problems solved:**
- Scale beyond a single machine's CPU/memory/disk/network capacity.
- Survive the failure of individual machines (fault tolerance).
- Serve users from geographically close locations (latency).

**Problems created (the "distributed systems tax"):**
- Partial failure — part of the system can fail while the rest keeps running, and **the failing part might look identical to a slow but working part** from the outside.
- No global "now" — clocks on different machines drift; you cannot simply compare timestamps from two nodes to determine order.
- Network partitions — messages can be delayed, dropped, duplicated, or reordered.

### 1.4 Internal Architecture — The Fundamental Building Blocks

```
┌─────────────────────────────────────────────────────────────────┐
│                     Every Distributed System Reduces To:          │
│                                                                     │
│   Node A  ◄──── unreliable network (delay, loss, reorder) ────► Node B
│                                                                     │
│  Each node has: local clock (drifts), local state, local CPU      │
│  Neither node can distinguish:                                    │
│    "the other node crashed" from "the network is just slow"      │
│    -> this single fact is the root of nearly every distributed    │
│       systems problem and protocol (timeouts, heartbeats,        │
│       consensus, retries, idempotency)                            │
└─────────────────────────────────────────────────────────────────┘
```

### 1.5 Real-World Usage

- **Kubernetes** uses etcd (Raft-based) as its source of truth — every `kubectl apply` is, underneath, a consensus operation.
- **Kafka** uses its own replication protocol (ISR — in-sync replicas) to provide durability guarantees configurable per-topic.
- **Stripe** uses idempotency keys (a direct application of "the network is unreliable, retries will happen") as a core API primitive (Module 04).
- **DynamoDB** is a production descendant of the Dynamo paper — consistent hashing, vector clocks (now replaced by simpler "last writer wins" + conditional writes), tunable consistency.

---

## 2. Visual Explanations

### 2.1 The Two Generals / Partial Failure Problem

```
   Node A                                    Node B
     │                                          │
     │ ── "commit the transaction" ──────────► │
     │                                          │ (received, processing...)
     │            ... timeout ...               │
     │                                          │
     │  Did B receive it? Did B crash?         │
     │  Did B process it but the ACK was lost? │
     │  A cannot distinguish these cases.      │
     │                                          │

This is why distributed protocols are built around:
  - Idempotency (safe to retry)
  - Timeouts + retries with backoff
  - Acknowledgment + at-least-once / at-most-once / exactly-once semantics
    (exactly-once is effectively at-least-once + idempotency on the receiver)
```

### 2.2 Raft Consensus — Leader Election & Log Replication

```
Initial state: 5 nodes, all "Follower", no leader

  [Follower] [Follower] [Follower] [Follower] [Follower]

Election timeout fires on Node 3 (randomized timeout - avoids split votes)
Node 3 -> becomes Candidate, increments term, requests votes

  [Follower] [Follower] [Candidate] [Follower] [Follower]
       │           │         │ RequestVote RPC    │      │
       └───────────┴─────────┴────────────────────┴──────┘
                    Majority (3/5) grant vote

  [Follower] [Follower] [ LEADER  ] [Follower] [Follower]
                  (term 2, Node 3)

Client write -> Leader appends to its log -> replicates to followers
  Leader log:    [entry1][entry2][entry3*new]
  Follower logs: [entry1][entry2][entry3] (after AppendEntries RPC + ACK)

Entry is "committed" once a MAJORITY of nodes have it in their log.
  -> tolerates (N-1)/2 node failures while staying available and consistent.

If the Leader crashes: remaining nodes time out -> new election -> new term
  Logs are reconciled so no committed entry is ever lost (Raft's safety guarantee).
```

### 2.3 Eventual Consistency Timeline

```
t=0   Write "X=5" to Node A (primary for this key in this region)
t=1   Node A acknowledges write to client -> client sees X=5
t=1   Node A asynchronously replicates "X=5" to Node B, Node C
t=2   A read from Node B at this instant might still return "X=4" (stale)
t=5   Replication completes -> Node B, Node C now also have X=5
t=5+  System has reached "eventual consistency" for this key

Window [t=1, t=5] is the "inconsistency window" - the system is AVAILABLE
the whole time, but not strictly CONSISTENT during that window.
```

### 2.4 Saga Pattern — Distributed Transaction Without 2PC

```
Order Service        Payment Service       Inventory Service       Shipping Service
     │                       │                       │                       │
     │── 1. Create Order ───►│                       │                       │
     │   (status: PENDING)   │                       │                       │
     │                       │                       │                       │
     │── 2. Charge Payment ─────────────────────────►│                       │
     │                       │   SUCCESS             │                       │
     │◄──────────────────────────────────────────────│                       │
     │                       │                       │                       │
     │── 3. Reserve Stock ───────────────────────────────────────────────────►│
     │                       │                       │   FAILURE (out of stock)
     │◄────────────────────────────────────────────────────────────────────── │
     │                       │                       │                       │
     │── 4a. COMPENSATE: Refund Payment ─────────────►│                       │
     │                       │   refunded            │                       │
     │── 4b. Mark Order CANCELLED                     │                       │

Each step is a local transaction in its own service's database.
On failure, previously completed steps are undone via COMPENSATING
transactions (refund, release stock, etc.) - NOT a database rollback,
because there is no single database to roll back.
```

---

## 3. Code Examples

### 3.1 Beginner — Idempotency as a Distributed Systems Primitive

```typescript
// Without idempotency, a network retry after a successful-but-unacknowledged
// request causes a duplicate side effect (e.g., double order creation).

import { randomUUID } from "crypto";
import Redis from "ioredis";

const redis = new Redis(process.env.REDIS_URL!);

// Client generates this ONCE per logical operation and reuses it on retries
export function generateIdempotencyKey(): string {
  return randomUUID();
}

// Server-side: see Module 04's idempotency middleware for the full implementation.
// The core idea: store (key -> result) so a retried request returns the
// ORIGINAL result instead of re-executing the operation.
async function processOnce<T>(key: string, fn: () => Promise<T>): Promise<T> {
  const existing = await redis.get(`op:${key}`);
  if (existing) return JSON.parse(existing);

  const result = await fn();
  await redis.set(`op:${key}`, JSON.stringify(result), "EX", 86400);
  return result;
}
```

### 3.2 Intermediate — Distributed Lock with Redis (Redlock-style, single instance)

```typescript
import Redis from "ioredis";
import { randomUUID } from "crypto";

const redis = new Redis(process.env.REDIS_URL!);

// Prevents two instances of a scheduled job from running concurrently
export async function withDistributedLock<T>(
  lockKey: string,
  ttlMs: number,
  fn: () => Promise<T>
): Promise<T | "LOCK_NOT_ACQUIRED"> {
  const lockValue = randomUUID(); // unique token - prevents releasing someone else's lock

  // SET key value NX PX ttl - atomic "acquire if not exists, with expiry"
  const acquired = await redis.set(lockKey, lockValue, "PX", ttlMs, "NX");
  if (!acquired) return "LOCK_NOT_ACQUIRED";

  try {
    return await fn();
  } finally {
    // Release only if we still hold the lock (compare-and-delete via Lua script)
    const releaseScript = `
      if redis.call("get", KEYS[1]) == ARGV[1] then
        return redis.call("del", KEYS[1])
      else
        return 0
      end
    `;
    await redis.eval(releaseScript, 1, lockKey, lockValue);
  }
}

// Usage: only one server instance actually runs the nightly report
await withDistributedLock("locks:nightly-report", 60_000, async () => {
  await generateNightlyReport();
});
```

**Explanation:** The TTL (`PX`) ensures that if the holder crashes without releasing, the lock self-expires — avoiding permanent deadlock. The unique `lockValue` + Lua script prevents a slow process from releasing a lock that another process has since acquired (a classic distributed-lock bug). Note: a single Redis instance is a single point of failure for the lock itself — true Redlock uses multiple independent Redis instances; for most applications a single well-monitored Redis plus a sane TTL is a pragmatic tradeoff.

### 3.3 Advanced — Saga Orchestration for Order Processing

```typescript
// saga/orderSaga.ts - orchestration-style saga (a central coordinator)
// Alternative: choreography (each service reacts to events independently, Module 14)

type SagaStep = {
  name: string;
  action: () => Promise<void>;
  compensation: () => Promise<void>;
};

export async function runSaga(steps: SagaStep[]) {
  const completed: SagaStep[] = [];

  for (const step of steps) {
    try {
      await step.action();
      completed.push(step);
    } catch (err) {
      console.error(`Saga step "${step.name}" failed:`, err);

      // Compensate in REVERSE order of completion
      for (const completedStep of completed.reverse()) {
        try {
          await completedStep.compensation();
        } catch (compErr) {
          // Compensation failures need their own alerting - manual intervention
          console.error(`Compensation for "${completedStep.name}" FAILED:`, compErr);
        }
      }
      throw new Error(`Saga aborted at step "${step.name}"`);
    }
  }
}

// Usage
await runSaga([
  {
    name: "reserve-payment",
    action: () => paymentService.charge(orderId, amount),
    compensation: () => paymentService.refund(orderId, amount),
  },
  {
    name: "reserve-inventory",
    action: () => inventoryService.reserve(orderId, items),
    compensation: () => inventoryService.release(orderId, items),
  },
  {
    name: "schedule-shipping",
    action: () => shippingService.schedule(orderId),
    compensation: () => shippingService.cancel(orderId),
  },
]);
```

### 3.4 Production — Vector-Clock-Style Conflict Detection (Simplified) + Leader Election Check

```typescript
// Simplified "last-write-wins with version vector" for a multi-region write scenario.
// Real systems (DynamoDB, Cassandra) implement this at the storage engine level;
// this illustrates the concept for application-level multi-region caches.

type VersionVector = Record<string, number>; // region -> counter (built-in TS Record utility type)

// Named VersionedRecord, NOT Record, to avoid shadowing TypeScript's built-in Record<K,V>.
interface VersionedRecord {
  value: any;
  version: VersionVector;
}

function mergeRecords(local: VersionedRecord, remote: VersionedRecord): { winner: VersionedRecord; conflict: boolean } {
  const regions = new Set([...Object.keys(local.version), ...Object.keys(remote.version)]);
  let localDominates = true;
  let remoteDominates = true;

  for (const region of regions) {
    const l = local.version[region] ?? 0;
    const r = remote.version[region] ?? 0;
    if (l < r) localDominates = false;
    if (r < l) remoteDominates = false;
  }

  if (localDominates) return { winner: local, conflict: false };
  if (remoteDominates) return { winner: remote, conflict: false };

  // Neither dominates -> concurrent writes happened in different regions -> CONFLICT
  // Application must resolve (last-write-wins by wall clock, merge, or user choice)
  return { winner: local.value > remote.value ? local : remote, conflict: true };
}
```

```typescript
// health/leaderCheck.ts - checking leadership via etcd (used by Kubernetes controllers, etc.)
import { Etcd3 } from "etcd3";

const client = new Etcd3({ hosts: process.env.ETCD_HOSTS!.split(",") });

// Election: only the node holding the lease performs a singleton job
export async function campaignForLeadership(serviceName: string, nodeId: string) {
  const election = client.election(`/election/${serviceName}`);
  const campaign = election.campaign(nodeId);

  campaign.on("elected", () => {
    console.log(`${nodeId} is now the LEADER for ${serviceName}`);
    // start singleton work: e.g., consuming from a queue, running cron jobs
  });

  campaign.on("error", (err) => {
    console.error("Leadership campaign error:", err);
    // node should assume it is NOT leader and stop singleton work
  });

  return campaign;
}
```

---

## 4. Production Notes

### Performance
- Consensus protocols (Raft/Paxos) add latency to writes (must reach a quorum) — don't use them for data that doesn't need strong consistency guarantees.
- Cross-region replication latency is bounded by the speed of light — a write requiring quorum across continents will take 100ms+ regardless of how good your code is.

### Reliability
- **Design for partial failure explicitly**: every cross-service call needs a timeout, retry policy (with backoff + jitter), and a defined behavior on permanent failure (fallback, queue for later, fail the request).
- **At-least-once delivery + idempotent processing** is the practical "exactly-once" in real systems — true exactly-once *delivery* is effectively impossible across a network in the general case. (Caveat for interviews: **Kafka offers exactly-once *semantics* (EOS)** within its own ecosystem via idempotent producers + transactional read-process-write. It works because the dedup and the offset commit happen atomically inside Kafka — it is not general cross-system exactly-once delivery.)
- Saga compensations can themselves fail — these need monitoring and sometimes manual/operator intervention (a "saga stuck" dashboard).

### Security
- Distributed locks and leader election endpoints (etcd, Zookeeper, Consul) must be on a private network — they're high-value targets (control the lock, control the singleton job).
- Replication traffic between regions should be encrypted (TLS) — it often crosses public internet links between cloud regions.

### Cost
- Multi-region active-active architectures multiply infrastructure cost and operational complexity — justify with actual latency/availability requirements, not "Google does it."
- Quorum-based systems (3, 5, 7 nodes) have diminishing returns — 5 nodes tolerate 2 failures; going to 7 to tolerate 3 roughly doubles infrastructure for one more failure tolerated.

### Monitoring
- Track replication lag, consensus leader changes (frequent leader elections indicate instability), saga failure/compensation rates, and clock skew between nodes (NTP drift).

---

## 5. Interview Questions

**Junior**
1. Why can't you just compare timestamps from two different servers to know which event happened first?
2. What is a retry, and why is idempotency important when retrying requests?

**Mid-Level**
3. What's the difference between at-most-once, at-least-once, and exactly-once delivery? Which is actually achievable, and how?
4. Explain eventual consistency with a real example (e.g., a social media "like count").
5. What problem does a distributed lock solve, and what happens if the lock holder crashes without releasing it?

**Senior**
6. Explain the CAP theorem and give an example of a system you'd design as CP vs AP, with reasoning.
7. Walk through the Saga pattern for a multi-step order process. What happens if a compensation itself fails?
8. How does Raft achieve consensus, and why does it tolerate `(N-1)/2` node failures?

**Staff**
9. Design a multi-region active-active system for a service where users in different regions might concurrently modify the same record. How do you detect and resolve conflicts?
10. Your system uses 2PC (two-phase commit) across three services and it's causing availability issues during partial outages — redesign it without 2PC.
11. How would you design a leader-election-based job scheduler that must guarantee a job runs exactly once even if the leader crashes mid-execution?

---

## 6. Common Mistakes

| Mistake | Why it happens | Impact | Prevention |
|---|---|---|---|
| Assuming a service call either succeeds or fails cleanly | Local function calls work this way; network calls don't | "Impossible" duplicate side effects (double charges, double emails) in production | Design every cross-service mutation to be idempotent |
| No timeout on inter-service calls | Default HTTP clients have no/very long timeouts | One slow dependency exhausts threads/connections across the whole call chain (cascading failure) | Explicit, tuned timeouts + circuit breakers (Module 17) |
| Treating distributed locks as guaranteed mutual exclusion without TTL | Mental model copied from single-process mutexes | A crashed lock holder permanently blocks the resource | Always use TTL-based locks; design for "lock might be force-released while you still think you hold it" |
| Using 2PC for cross-service transactions | Seems like the "correct" way to get ACID across services | Blocks all participants during any one participant's outage — kills availability | Saga pattern with compensations; embrace eventual consistency where business-acceptable |
| Ignoring clock skew | Clocks "mostly" agree in practice | Subtle bugs in TTL expiry, "ordering" by timestamp across nodes, JWT expiry edge cases | Use logical clocks/sequence numbers for ordering where correctness matters; NTP-sync servers; never assume sub-second cross-node timestamp accuracy |
| Designing consensus into the hot path for non-critical data | "Strong consistency is always better" | Unnecessary latency and reduced availability for data that didn't need it (e.g., view counts, presence indicators) | Reserve strong consistency for data where it has real business impact (money, inventory); use eventual consistency elsewhere |

---

## 7. Additional Models & Patterns (depth additions)

### 7.1 PACELC — the modern superset of CAP

CAP only tells you what happens *during a partition*. **PACELC** completes the picture: **if** there is a **P**artition, trade **A**vailability vs **C**onsistency; **E**lse (normal operation), trade **L**atency vs **C**onsistency. This is more useful in practice because partitions are rare but the latency-vs-consistency trade is paid on *every* request.

- **PA/EL** (favor availability + low latency): Dynamo, Cassandra, DynamoDB (eventual by default).
- **PC/EC** (favor consistency always): Spanner, CockroachDB, traditional RDBMS in synchronous-replication mode.
- The insight for interviews: "Cassandra is AP" is incomplete — it's *PA/EL*, meaning even with no partition it chooses lower latency over strong consistency unless you raise the consistency level.

### 7.2 Consistent Hashing

Naive sharding by `hash(key) % N` remaps almost **every** key when `N` changes (adding/removing a node) — catastrophic for a cache or a sharded store. **Consistent hashing** places nodes and keys on a hash ring; a key belongs to the next node clockwise. Adding/removing a node only remaps the keys in *one* arc (≈ `1/N` of keys). **Virtual nodes** (many ring positions per physical node) smooth out load imbalance. This is the backbone of Dynamo/Cassandra partitioning and distributed caches.

```
   hash ring (0..2^32)         add Node D between B and C:
   A----B----C----D----A   →   only keys in (B, D] move from C to D
   keys map to next node CW     (≈1/N of keys remap, not all of them)
```

### 7.3 Fencing Tokens (the distributed-lock correctness fix)

A TTL-based lock (§3.2) has a subtle flaw: the holder can be **paused** (GC, VM stall) past the TTL, the lock expires, another worker acquires it, then the paused worker wakes and writes — two writers. **Fencing tokens** fix this: the lock service hands out a monotonically increasing token with each acquisition; the protected resource (DB/storage) **rejects any write carrying a token lower than the highest it has seen**. The zombie writer's stale token is refused. This is Kleppmann's well-known critique of naive Redlock — know it for Staff interviews.

### 7.4 Transactional Outbox / Inbox (cross-ref Module 14)

The practical bridge between a local DB transaction and a message broker. Write the domain change and an `outbox` row in **one** transaction; a relay publishes outbox rows (at-least-once); consumers dedup via an **inbox** table (idempotent consumption). This is how you get reliable event-driven behavior without the dual-write divergence bug. Full treatment and code in **Module 14**.

### 7.5 CQRS & Event Sourcing (and when NOT to use them)

- **CQRS (Command Query Responsibility Segregation):** separate the write model from the read model(s). Writes go through commands; reads are served by denormalized projections optimized per query. Lets the read and write sides scale and evolve independently (e.g., Twitter trends in §7.7).
- **Event Sourcing:** persist state as an append-only **log of events**; current state is a fold over events. Gives a perfect audit log, time-travel, and easy projection rebuilds.
- **Failure modes (why these are commonly over-applied):** eventual consistency between write and read models confuses users ("I saved it but it's not in the list"); event-schema evolution is hard (you must replay old events forever); they add real operational complexity. **Default to a simple CRUD model**; reach for CQRS/ES only when audit, replay, or asymmetric read/write scaling genuinely demand it (Module 12 YAGNI).

### 7.6 Consistency Models (spectrum)

From strongest to weakest: **Linearizable** (reads see the latest write, as if one copy) → **Sequential** → **Causal** (causally-related ops seen in order; concurrent ops may differ) → **Read-your-writes / monotonic** (session guarantees) → **Eventual** (replicas converge given no new writes). Pick the *weakest* model that still satisfies the product requirement — stronger models cost latency and availability (PACELC).

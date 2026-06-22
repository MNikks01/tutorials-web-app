# Module 24 — Scalability

> Synthesizes Modules 06/09/15/17/19. Scalability is the ability to handle growth (traffic, data, users) by adding resources, ideally linearly and without redesign. The core discipline is the **scaling ladder**: apply the cheapest, simplest lever that buys enough headroom, and only climb to the next rung when measurement says you must. Companion: `engineering:tech-debt`.

---

## 1. Theory

### 1.1 The Scaling Ladder (cheapest → most complex)

```
1. Optimize        fix N+1, add indexes, cache (Modules 06/09/19) — free throughput
2. Vertical scale  bigger machine — simplest, but a ceiling and a single point of failure
3. Horizontal scale  more stateless app instances behind a load balancer
4. Read replicas    offload reads from the primary DB (Module 06)
5. Caching tier     Redis/CDN absorb read load (Module 09)
6. Async/queues     move slow work off the request path (Module 14)
7. Sharding         partition the write path across DBs (Module 06) — last, most complex
8. Multi-region     latency + survival, hardest consistency (Module 15)
```

Climb only when measurement proves the current rung is exhausted. Sharding before exhausting indexing/caching/replicas is premature optimization (Module 06).

### 1.2 Vertical vs Horizontal

- **Vertical:** bigger box. Zero code change, but a hard ceiling and a SPOF.
- **Horizontal:** more boxes. Near-unlimited, fault-tolerant — but **requires statelessness** (12-factor, Module 20): no in-memory sessions, no local file state. State goes to backing services (DB, Redis, S3).

### 1.3 Statelessness Is the Enabler

You cannot horizontally scale a stateful app instance. Push all state to shared services so any instance can serve any request and instances can be added/killed freely (this is also what makes autoscaling and rolling deploys work — Modules 20/21).

### 1.4 Read-Heavy vs Write-Heavy

- **Read-heavy** (most consumer apps, 10:1–1000:1): caching + read replicas are the highest-leverage levers.
- **Write-heavy** (logging, metrics, IoT): optimize ingestion — queues to buffer, LSM-tree stores (Cassandra), partitioning/sharding by a high-cardinality key (Module 08).

### 1.5 The Limits

Some things don't scale by adding boxes: a single hot row/key (Module 09 hot key), cross-shard transactions, the speed of light (cross-region latency — Module 15), and coordination (consensus on the hot path). Designing these *out* is the Staff-level skill.

---

## 2. Visual Explanations

### 2.1 The Architecture as Load Grows

```
1K users:    [app] → [Postgres]
100K:        [LB] → [app x3] → [Postgres + read replica] + [Redis cache]
1M:          + [CDN] + [queue + workers] for async work
10M:         + sharded DB (by tenant/user) + Redis cluster
100M:        + multi-region, cell-based isolation, edge caching, capacity planning
```

### 2.2 Where Each Lever Helps

```
read latency/load  → cache (Module 09), read replicas, CDN
write throughput    → queues (buffer), sharding, LSM stores
slow request work   → async/background jobs (Module 14)
single hot key      → local cache + replication + request coalescing (Module 09)
```

---

## 3. Code Examples

### 3.1 Beginner — Stateless Instance (sessions in Redis, not memory)

```typescript
// BAD: in-memory session map → breaks the moment you run >1 instance (user hits a
// different box on the next request and is "logged out"). Cannot horizontally scale.
const sessions = new Map();

// GOOD: state in a shared backing service → any instance serves any request (Module 03/20).
import session from "express-session";
import { RedisStore } from "connect-redis";
app.use(session({ store: new RedisStore({ client: redis }), /* ... */ }));
```

### 3.2 Intermediate — Read/Write Split (offload reads to replicas)

```typescript
// Writes → primary; replica-tolerant reads → replicas (Module 06). Scales read load
// without touching the write path. Mind replication lag for read-your-writes.
async function getProduct(id: string) {
  return replicaPool.query("SELECT * FROM products WHERE id=$1", [id]); // stale-tolerant read
}
async function updateProduct(id: string, patch: object) {
  return primaryPool.query("UPDATE products SET ... WHERE id=$1", [id]); // write to primary
}
```

### 3.3 Advanced — Move Slow Work Off the Request Path

```typescript
// Synchronous (doesn't scale): the request waits for image processing + email.
// app.post("/upload", async (req,res) => { await process(req.file); await email(); res.json({}); })

// Async (scales): respond immediately, do slow work in workers (Module 14).
app.post("/upload", async (req, res) => {
  const id = await store(req.file);                 // fast: just persist
  await jobQueue.add("process-image", { id });      // offload heavy work
  res.status(202).json({ id, status: "processing" }); // 202 Accepted
});
// Workers scale independently of the API; a traffic spike fills the queue (buffer)
// instead of toppling the request path (backpressure, Module 14).
```

### 3.4 Production — Capacity Estimation (back-of-envelope before scaling)

```
1M DAU, 20 requests/user/day = 20M req/day ≈ 230 req/sec average
peak ~5x → design for ~1,200 req/sec
per instance handles ~200 req/sec → ~6 instances + headroom → run 8 (autoscale 6–16)

data: 1KB/record x 2B records = 2TB → exceeds one node comfortably → shard or use a
horizontally-scalable store (Module 06/08). read:write ~50:1 → caching is the top lever.
```

---

## 4. Production Notes

### Performance
- Optimize before scaling out — a fixed N+1 or a cache can remove the need for more hardware entirely (Module 19). Cheapest capacity is the work you don't do.

### Reliability
- Horizontal scaling adds fault tolerance (lose one instance, others serve) — but only if stateless and behind health-checked LBs (Module 20/21). Avoid SPOFs at every tier.

### Security
- Scaling expands the attack surface (more instances, more inter-service calls) — keep zero-trust auth and rate limiting as you grow (Module 11).

### Cost (FinOps)
- Autoscale on real signals (request rate/p95, Module 20); scale in during troughs. Sharding/multi-region multiply cost — justify with measured need, not "Google does it." The 2026 consolidation trend is cost-driven (Research Report).

### Monitoring
- Track saturation (USE: utilization/saturation/errors) per tier; autoscale before saturation, not after. Watch the limits: hot keys, replica lag, queue depth, cross-shard query rate.

---

## 5. Interview Questions

**Junior** — Vertical vs horizontal scaling? · Why must an app be stateless to scale horizontally?

**Mid-Level** — Estimate servers for 10,000 req/sec. · How do read replicas and caching scale a read-heavy app?

**Senior** — Walk the scaling ladder for an app growing from 10K to 10M users. · Identify where a design breaks first at 100× and the mitigation.

**Staff** — Design a sharding strategy for a multi-tenant SaaS where tenants vary 1000× in size (hot-shard/noisy-neighbor). · When do you go multi-region, and what does it cost in consistency and money?

---

## 6. Common Mistakes

| Mistake | Why it happens | Impact | Prevention |
|---|---|---|---|
| Sharding before exhausting simpler levers | Cargo-culting big tech | Massive ops complexity for nothing | Climb the ladder; shard last |
| Stateful app instances | In-memory sessions/cache | Can't scale out; logout bugs | State in shared services (stateless) |
| Scaling without measuring | "Add servers" reflex | Spend without fixing the bottleneck | Optimize + measure first (Module 19) |
| Ignoring hot keys/rows | Even load assumed | One key saturates a shard | Local cache, replication, coalescing (Module 09) |
| Designing for imaginary scale | Over-engineering | Wasted effort/cost at 10K users | Match design to stated scale; note evolution |
| Forgetting replica lag | "Replicas = primary" | Read-your-writes bugs | Read from primary for immediate consistency |

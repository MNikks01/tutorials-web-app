# Module 19 — Performance Optimization

> Synthesizes Modules 06 (DB), 09 (Caching), 18 (Observability). The cardinal rule: **measure before you optimize.** Most performance work is finding the one slow thing (a missing index, an N+1, a blocked event loop), not micro-optimizing fast code. This module covers the methodology, the common backend bottlenecks, and how to fix them with evidence.

---

## 1. Theory

### 1.1 The Methodology (measure → find → fix → verify)

1. **Define the goal** in SLO terms (p95 < 200ms), not "make it fast."
2. **Measure** with profiling/tracing (Module 18) to find *where time actually goes* — intuition is usually wrong.
3. **Fix the biggest contributor** (Amdahl's Law: optimizing 5% of the time gets you at most 5%).
4. **Verify** with load testing under realistic data volume and traffic.

### 1.2 Latency vs Throughput

- **Latency:** time for one request (what users feel — track p50/p95/p99, never just average).
- **Throughput:** requests/sec the system handles. Batching improves throughput but adds per-item latency — a real tradeoff (Module 14).

### 1.3 The Common Backend Bottlenecks (in rough order of frequency)

- **Database:** missing indexes, N+1 queries, full scans, lock contention, no connection pooling (Module 06).
- **No caching** for read-heavy data (Module 09).
- **Blocked event loop:** CPU-bound work or sync I/O in the request path (Module 01).
- **Chatty network calls:** N+1 across services, no batching, no parallelism (Module 17).
- **Inefficient serialization:** parsing/stringifying large JSON synchronously.

### 1.4 The N+1 Problem (the most common one)

Fetch a list (1 query), then loop and fetch a related entity per item (N queries) → N+1 round trips. Fix with a join, an `IN` query, or DataLoader batching (Module 04). It often looks like an "API" problem but is a database problem.

---

## 2. Visual Explanations

### 2.1 N+1 vs Batched

```
N+1:    SELECT orders;                       (1)
        for each order: SELECT user WHERE id=?  (N)   → 1+N round trips
BATCHED: SELECT orders;                              (1)
         SELECT users WHERE id IN (...);             (1)   → 2 round trips
```

### 2.2 Optimize the Bottleneck (Amdahl)

```
Request 200ms = DB 160ms + app 30ms + serialize 10ms
  → halving the DB (160→80) saves 80ms (40%)
  → halving the app (30→15) saves 15ms (7.5%)
Measure first; fix the 160ms, not the 30ms.
```

---

## 3. Code Examples

### 3.1 Beginner — Diagnose With EXPLAIN + a Timer

```typescript
// Don't guess — measure. Wrap a suspect path and check the DB plan (Module 06/07).
console.time("getOrders");
const orders = await pool.query("EXPLAIN ANALYZE SELECT * FROM orders WHERE customer_id=$1", [id]);
console.timeEnd("getOrders");
// Seq Scan on a big table or "Rows Removed by Filter: 999950" → add an index.
```

### 3.2 Intermediate — Fix N+1 With a Single Batched Query

```typescript
// BAD: 1 + N queries.
const orders = await orderRepo.recent();
for (const o of orders) o.user = await userRepo.findById(o.userId);  // N queries

// GOOD: 2 queries, then map in memory.
const orders = await orderRepo.recent();
const users = await userRepo.findByIds([...new Set(orders.map((o) => o.userId))]); // 1 IN query
const byId = new Map(users.map((u) => [u.id, u]));
for (const o of orders) o.user = byId.get(o.userId);
```

### 3.3 Advanced — Connection Pooling + Parallelizing Independent Work

```typescript
import { Pool } from "pg";
// Never open a connection per request (each costs ~5-10MB; Module 06). Reuse a bounded pool.
const pool = new Pool({ max: 20, idleTimeoutMillis: 30_000, connectionTimeoutMillis: 2000 });

// Parallelize INDEPENDENT calls instead of awaiting them serially.
// Serial: 60ms + 40ms + 50ms = 150ms.  Parallel: max(60,40,50) = 60ms.
const [user, orders, recommendations] = await Promise.all([
  getUser(id), getOrders(id), getRecommendations(id),
]);
```

### 3.4 Production — Load Test to an SLO + Event-Loop Lag Guard

```javascript
// k6 load test: assert p95 under the SLO at expected (and 2x) traffic BEFORE shipping.
import http from "k6/http";
import { check } from "k6";
export const options = {
  stages: [{ duration: "2m", target: 200 }, { duration: "5m", target: 200 }, { duration: "2m", target: 0 }],
  thresholds: { http_req_duration: ["p(95)<200", "p(99)<500"] }, // fail the test if SLO is breached
};
export default function () {
  const res = http.get("https://api.example.com/orders");
  check(res, { "status 200": (r) => r.status === 200 });
}
```

```typescript
// Guard the event loop: alert when lag rises (CPU-bound work starving I/O — Module 01/18).
import { monitorEventLoopDelay } from "perf_hooks";
const h = monitorEventLoopDelay({ resolution: 20 });
h.enable();
setInterval(() => {
  const p99ms = h.percentile(99) / 1e6;
  if (p99ms > 100) metrics.gauge("event_loop_lag_p99_ms", p99ms); // investigate before users feel it
}, 5000);
```

---

## 4. Production Notes

### Performance
- Index by query pattern; eliminate N+1; pool connections; cache read-heavy data; parallelize independent I/O; keep CPU work off the event loop. These five fix the vast majority of backend latency.
- Compression (gzip/brotli) trades CPU for bandwidth — measure both.

### Reliability
- Performance and reliability intertwine: an unbounded slow query under load causes timeouts → retries → retry storm → outage (Modules 14/17). Set query/statement timeouts.

### Security
- An `O(n²)` algorithm or unbounded payload on user-controlled input is a DoS vector (Module 01/11) — bound input sizes; treat algorithmic complexity as a security property.

### Cost
- Performance work is cost work: a query that's 10× faster needs 10× less DB; right-sizing after optimization cuts infra spend (FinOps, Module 20).

### Monitoring
- Track p50/p95/p99 per endpoint, DB query time, cache hit ratio, event-loop lag, GC pauses (Module 18). Optimize what the data says is slow.

---

## 5. Interview Questions

**Junior** — Why track p99 instead of average latency? · What's an N+1 query?

**Mid-Level** — Walk through diagnosing a slow endpoint. · Why is connection pooling necessary?

**Senior** — A service's p99 latency tripled after a deploy — investigate step by step. · How do you load-test a change before shipping, and what do you assert?

**Staff** — Set a performance budget + regression-testing practice for many teams. · Diagnose latency that only appears at high concurrency (lock contention / pool exhaustion / event-loop lag).

---

## 6. Common Mistakes

| Mistake | Why it happens | Impact | Prevention |
|---|---|---|---|
| Optimizing without measuring | Intuition | Effort on the wrong 5% | Profile/trace first (Module 18) |
| N+1 queries | ORM lazy loading | Latency explosion at scale | Join / `IN` / DataLoader |
| New DB connection per request | No pooling | Connection exhaustion, latency | Bounded connection pool |
| Serial awaits for independent work | Sequential coding habit | Summed latency | `Promise.all` for independent calls |
| CPU work / sync I/O on event loop | Convenience | Whole server stalls (Module 01) | Offload to workers; async I/O |
| Average latency only | Default dashboards | Tail pain hidden | p95/p99 histograms |
| Load testing with tiny data | Dev convenience | Prod-only slowness | Realistic data volume + 2x traffic |

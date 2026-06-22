# Module 01 — Computer Science Fundamentals

> The physics layer. Every later module (caching, indexing, connection pools, performance) is ultimately a consequence of how CPUs, memory, and the OS actually behave. For a MERN developer, the single most important idea here is the **Node.js event loop** — why one thread serves thousands of connections, and why one wrong line of code freezes all of them.

---

## 1. Theory

### 1.1 The Memory Hierarchy (why caching and indexing exist at all)

Hardware is a latency pyramid. Approximate access times:

```
L1 cache    ~1 ns        register-adjacent, tiny
L2 cache    ~4 ns
RAM         ~100 ns      ~100× slower than L1
SSD         ~100 µs      ~1,000× slower than RAM
Network     ~0.5–100 ms  ~1,000,000× slower than RAM (same DC vs cross-region)
```

This single table explains the entire course: caching (Module 09) moves data up the pyramid; indexing (Module 06) avoids disk scans; CDNs (Module 02) shorten the network hop. "Make it fast" almost always means "touch a slower tier less often."

### 1.2 Processes vs Threads

- **Process:** an independently running program with its **own** memory space. Isolation — one crashing doesn't crash another. Expensive to create.
- **Thread:** a unit of execution **within** a process, sharing memory with sibling threads. Cheaper, but shared memory means **race conditions** without synchronization.
- **Concurrency vs Parallelism:** concurrency = multiple tasks making progress over overlapping time (one cook juggling many dishes). Parallelism = multiple tasks literally simultaneous (many cooks). Node.js gives you *concurrency* on one thread via the event loop; *parallelism* needs `cluster`/`worker_threads` or multiple processes.

### 1.3 The Node.js Event Loop (the thing MERN devs must truly understand)

Node runs your JavaScript on **one thread**. It achieves high concurrency by never blocking on I/O: I/O (network, disk) is delegated to the OS / libuv's thread pool, and a **callback** runs when it completes. The event loop processes phases in order; between operations it drains the **microtask queue** (resolved Promises, `process.nextTick`).

The consequence: **CPU-bound work blocks everything.** While your code spends 200ms hashing or parsing a huge JSON synchronously, *no other request is served* — the single thread is busy. This is why CPU-heavy work must be offloaded (worker threads / a separate service), and why `fs.readFileSync` in a request handler is a production incident waiting to happen.

### 1.4 Big O (why an O(n²) loop is a DoS vector)

Big O describes how cost grows with input size, independent of hardware. The practical lens: an algorithm that's fine on 100 dev rows can melt production at 10M rows. An `O(n²)` operation on user-controlled input size isn't "slow code" — it's a **denial-of-service vector** (Module 11). An index turning an `O(n)` scan into `O(log n)` is the difference between a 5-second and a 5-millisecond query.

---

## 2. Visual Explanations

### 2.1 Event Loop

```
        ┌───────────────────────────┐
   ┌───▶│  timers (setTimeout)       │
   │    ├───────────────────────────┤
   │    │  pending callbacks         │
   │    ├───────────────────────────┤
   │    │  poll (I/O: incoming conns,│  ← most of your handlers run here
   │    │  data ready) ─────────────▶│     when libuv signals completion
   │    ├───────────────────────────┤
   │    │  check (setImmediate)      │
   │    ├───────────────────────────┤
   │    │  close callbacks           │
   │    └───────────────────────────┘
   │         │  after EACH phase: drain MICROTASKS
   └─────────┘  (Promise .then, process.nextTick)

   libuv thread pool (default 4) handles fs, dns, crypto off the main thread.
```

### 2.2 Concurrency vs Parallelism

```
Concurrency (1 thread, interleaved):  A--  B--  A--  C--  B--   (progress overlaps)
Parallelism (N cores, simultaneous):  A======   (core 1)
                                      B======   (core 2)
Node default = concurrency. cluster/worker_threads = parallelism.
```

---

## 3. Code Examples

### 3.1 Beginner — Execution Order (sync vs microtask vs macrotask)

```typescript
console.log("1: sync");
setTimeout(() => console.log("4: macrotask (timer)"), 0);
Promise.resolve().then(() => console.log("3: microtask (promise)"));
console.log("2: sync");

// Output: 1, 2, 3, 4
// Sync runs first; then ALL microtasks drain; THEN the timer (macrotask).
// Understanding this ordering is a classic Node interview question.
```

### 3.2 Intermediate — A CPU-Bound Handler Blocks the Whole Server

```typescript
import express from "express";
const app = express();

// BAD: this synchronous loop blocks the event loop. While it runs, EVERY other
// request (including health checks) is frozen — the server appears "down."
app.get("/blocking", (_req, res) => {
  let sum = 0;
  for (let i = 0; i < 5e9; i++) sum += i; // ~seconds of pure CPU on one thread
  res.json({ sum });
});

app.get("/healthz", (_req, res) => res.json({ ok: true })); // starves during /blocking
app.listen(3000);
```

### 3.3 Advanced — Offloading CPU Work to a Worker Thread

```typescript
// worker.ts
import { parentPort, workerData } from "worker_threads";
let sum = 0;
for (let i = 0; i < workerData.n; i++) sum += i;
parentPort!.postMessage(sum);
```

```typescript
// server.ts — the main thread (and all other requests) stays responsive.
import { Worker } from "worker_threads";
import express from "express";
const app = express();

function heavy(n: number): Promise<number> {
  return new Promise((resolve, reject) => {
    const w = new Worker(new URL("./worker.ts", import.meta.url), { workerData: { n } });
    w.on("message", resolve);
    w.on("error", reject);
  });
}

app.get("/compute", async (_req, res) => {
  const sum = await heavy(5e9); // runs OFF the event loop; /healthz still responds
  res.json({ sum });
});
app.listen(3000);
```

### 3.4 Production — Multi-Core Utilization With Graceful Shutdown

```typescript
import cluster from "cluster";
import os from "os";
import express from "express";

// One Node process uses ONE core. cluster forks a worker per core for parallelism.
if (cluster.isPrimary) {
  const cores = os.availableParallelism();
  for (let i = 0; i < cores; i++) cluster.fork();
  cluster.on("exit", (worker) => {
    console.log(`worker ${worker.process.pid} died; restarting`);
    cluster.fork(); // self-heal
  });
} else {
  const app = express();
  app.get("/", (_req, res) => res.json({ pid: process.pid }));
  const server = app.listen(3000);

  // Graceful shutdown: stop accepting new conns, finish in-flight, then exit.
  // Critical for zero-downtime deploys (Module 22) and not dropping requests.
  process.on("SIGTERM", () => {
    server.close(() => process.exit(0));
    setTimeout(() => process.exit(1), 10_000).unref(); // hard cap if drain hangs
  });
}
// In containers (Module 21) you often run ONE process per container and let
// Kubernetes provide the parallelism (many pods) instead of cluster — both are valid.
```

---

## 4. Production Notes

### Performance
- Monitor **event-loop lag** (`perf_hooks.monitorEventLoopDelay`) — rising lag means CPU-bound work is starving I/O (Module 18).
- Never use `*Sync` file/crypto calls in a request path; never `JSON.parse` multi-MB bodies synchronously on the hot path.

### Reliability
- Unbounded in-memory structures (caches, accumulating arrays in closures) are the most common Node memory leak — they grow until OOM (Module 19). Bound them (LRU + TTL).
- Always handle `SIGTERM` for graceful shutdown, or deploys drop in-flight requests.

### Security
- CPU/memory exhaustion is a DoS vector: an `O(n²)` algorithm or unbounded request body lets an attacker freeze your single thread. Bound input sizes (Module 11).

### Cost
- Right-size container CPU/memory limits (Module 21) to actual event-loop and heap usage; over-provisioning wastes money, under-provisioning causes throttling/OOM-kills.

### Monitoring
- Track: event-loop lag, heap used vs limit, GC pause time, active handles/requests.

---

## 5. Interview Questions

**Junior** — What's the difference between a process and a thread? · What is Big O and why does it matter? · What's the output order of a `console.log` + `setTimeout` + `Promise.then` snippet?

**Mid-Level** — Explain the Node event loop and how one thread handles thousands of connections. · Why does CPU-bound work hurt a Node server, and how do you fix it?

**Senior** — A service shows high CPU and rising latency. Walk through your investigation. · When do you reach for `worker_threads` vs `cluster` vs a separate service?

**Staff** — Define an org-wide policy for where CPU-heavy work runs (in-process vs worker vs dedicated service) and how teams decide.

---

## 6. Common Mistakes

| Mistake | Why it happens | Impact | Prevention |
|---|---|---|---|
| CPU-heavy work in request handlers | "It's just a loop" | Event loop blocked → whole server unresponsive | Offload to worker_threads / separate service |
| `fs.readFileSync` / sync crypto on hot path | Convenient | Blocks all concurrent requests | Use async APIs; precompute/cache |
| Unbounded in-memory cache/array | No eviction policy | Memory leak → OOM crash | LRU + TTL bounds |
| Treating Big O as academic | Dev data is small | O(n²) on user input = DoS at scale | Reason about worst-case on real volumes |
| No graceful shutdown | Not considered | Dropped requests on every deploy | Handle SIGTERM, drain, hard-timeout |

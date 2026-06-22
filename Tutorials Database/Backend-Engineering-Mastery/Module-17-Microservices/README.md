# Module 17 — Microservices

> Builds on Module 05 (architecture), 14 (messaging), 15 (distributed systems). Microservices are an *organizational* solution with a *technical* cost. This module covers boundaries, sync vs async communication, the resilience patterns as **code** (circuit breaker, retry, bulkhead, timeout), service discovery, API gateways, and why service mesh adoption is *declining* in 2026. The honest framing: most teams should earn microservices, not start with them (Module 05).

---

## 1. Theory

### 1.1 When (and When Not)

Microservices buy **independent deployment, scaling, and team ownership** — valuable when you have many teams and domains with different scaling/cadence needs. They cost network latency, partial failure, distributed debugging, and N× operational overhead. The 2026 consensus (Research Report): **modular-monolith-first**, extract services on real pain. ~42% of early adopters are consolidating back, driven by cost.

### 1.2 Boundaries

Draw boundaries by **business capability** (orders, payments, inventory) aligned to **team** boundaries (Conway's Law), each owning its data. Boundaries by technical layer ("a database service") produce a chatty **distributed monolith** — all the cost, none of the benefit (Module 05).

### 1.3 Communication

- **Synchronous (REST/gRPC):** immediate response, tight coupling — caller waits and shares the callee's failure. Needs resilience patterns.
- **Asynchronous (events/queues):** loose coupling, failures don't block the producer, but eventual consistency (Module 14). The 2026 default for cross-service interaction.
- **Choreography vs Orchestration:** choreography = services react to events independently (decoupled, harder to trace); orchestration = a coordinator drives the flow (clearer, more coupled). Sagas use either (Module 15).

### 1.4 Resilience Patterns (the survival kit)

Every cross-service call needs: **timeout** (never wait forever), **retry with backoff + jitter** (transient failures, but only for idempotent ops), **circuit breaker** (stop calling a dead dependency — fail fast, recover), **bulkhead** (isolate resource pools so one slow dependency can't consume all threads/connections), and a **fallback** (degrade gracefully). Without these, one slow service triggers a **cascading failure** across the whole call chain.

### 1.5 Supporting Infrastructure

- **Service discovery:** how services find each other (DNS, Consul, K8s Services — Module 21).
- **API gateway:** single edge entry point — auth, rate limiting, routing, aggregation (Module 04 BFF).
- **Service mesh** (Istio/Linkerd): sidecars handling mTLS/retries/observability. **Adoption is declining (18%→8%, '23–'25)** — many teams find the complexity not worth it and prefer library-level resilience + a gateway. Know it; don't default to it.

---

## 2. Visual Explanations

### 2.1 Cascading Failure vs Circuit Breaker

```
WITHOUT breaker:  A → B(slow) → A's threads all block waiting → A exhausted → C calling A fails → cascade
WITH breaker:     A → B(slow); after N failures breaker OPENS → A fails fast / uses fallback → A stays healthy
                  breaker HALF-OPEN periodically probes B → CLOSES when B recovers
```

### 2.2 Bulkhead

```
One shared pool:   [==== all 50 threads ====] → B is slow → all 50 stuck → A serves nothing
Bulkheaded pools:  B:[10] C:[10] D:[10] rest:[20] → B slow → only B's 10 stuck → A still serves C/D
```

---

## 3. Code Examples

### 3.1 Beginner — Timeout on Every Cross-Service Call

```typescript
// A call with no timeout will eventually hang a worker on one slow dependency (Module 15).
async function callInventory(orderId: string) {
  const controller = new AbortController();
  const t = setTimeout(() => controller.abort(), 2000); // hard 2s cap
  try {
    const res = await fetch(`http://inventory/reserve/${orderId}`, { signal: controller.signal });
    return res.json();
  } finally { clearTimeout(t); }
}
```

### 3.2 Intermediate — Retry With Backoff + Jitter (idempotent calls only)

```typescript
async function withRetry<T>(fn: () => Promise<T>, attempts = 3): Promise<T> {
  let lastErr: unknown;
  for (let i = 0; i < attempts; i++) {
    try { return await fn(); }
    catch (err) {
      lastErr = err;
      const base = Math.min(1000 * 2 ** i, 8000);
      await new Promise((r) => setTimeout(r, base / 2 + Math.random() * (base / 2))); // jitter (Module 14)
    }
  }
  throw lastErr;
}
// ONLY retry idempotent operations (GET, or POST with an idempotency key — Module 04),
// or you risk duplicate side effects.
```

### 3.3 Advanced — Circuit Breaker

```typescript
type State = "closed" | "open" | "half-open";
class CircuitBreaker {
  private state: State = "closed";
  private failures = 0;
  private openedAt = 0;
  constructor(private threshold = 5, private cooldownMs = 30_000) {}

  async call<T>(fn: () => Promise<T>, fallback?: () => T): Promise<T> {
    if (this.state === "open") {
      if (Date.now() - this.openedAt < this.cooldownMs) {
        if (fallback) return fallback();           // fail fast / degrade
        throw new Error("CIRCUIT_OPEN");
      }
      this.state = "half-open";                     // time to probe
    }
    try {
      const result = await fn();
      this.failures = 0; this.state = "closed";     // success → close
      return result;
    } catch (err) {
      if (++this.failures >= this.threshold) { this.state = "open"; this.openedAt = Date.now(); }
      if (fallback) return fallback();
      throw err;
    }
  }
}
```

### 3.4 Production — Bulkhead + Breaker Behind a Typed Service Client

```typescript
import pLimit from "p-limit";
// Bulkhead: cap concurrent calls to EACH dependency so one slow one can't starve the rest.
const inventoryLimit = pLimit(10);  // at most 10 concurrent inventory calls
const breaker = new CircuitBreaker(5, 30_000);

export const inventoryClient = {
  reserve: (orderId: string) =>
    inventoryLimit(() =>                                   // bulkhead
      breaker.call(                                        // circuit breaker
        () => withRetry(() => callInventory(orderId)),     // retry + timeout (above)
        () => ({ reserved: false, degraded: true })        // fallback: graceful degradation
      )
    ),
};
// Layered: timeout → retry → breaker → bulkhead → fallback. This stack is what keeps a
// microservice mesh alive when one dependency misbehaves.
```

---

## 4. Production Notes

### Performance
- Each hop adds 10–50ms; avoid deep synchronous chains (fan-out of 5 = 150–250ms before real work). Prefer async events or parallelize independent calls (Module 05).

### Reliability
- Apply the full resilience stack to *every* cross-service call. Use sagas (Module 15) for multi-service transactions; outbox (Module 14) for reliable events. Define graceful degradation per dependency.

### Security
- Service-to-service auth (mTLS or signed tokens — Module 11); zero trust inside the mesh. The API gateway centralizes edge auth/rate limiting (Module 04).

### Cost
- N services = N pipelines/DBs/on-call rotations. Service mesh adds a sidecar per pod (CPU/memory + latency) — a real reason its adoption is shrinking. Justify each service's existence.

### Monitoring
- Distributed tracing is mandatory (Module 18) — correlate a request across services. Track breaker state changes, retry rates, bulkhead rejections, and per-dependency latency/error rates.

---

## 5. Interview Questions

**Junior** — One benefit and one cost of microservices vs a monolith? · Why does every remote call need a timeout?

**Mid-Level** — What is a circuit breaker and what are its three states? · Sync vs async service communication — tradeoffs?

**Senior** — Design the resilience strategy for a service that calls three flaky downstreams. · How do you prevent a cascading failure?

**Staff** — Lead a monolith→microservices migration for a 40-engineer org: sequencing and boundary decisions. · Service mesh vs library-level resilience in 2026 — when is the mesh worth its complexity?

---

## 6. Common Mistakes

| Mistake | Why it happens | Impact | Prevention |
|---|---|---|---|
| No timeout/breaker on remote calls | Treated like local calls | Cascading failure | Timeout + retry + breaker + bulkhead on every call |
| Retrying non-idempotent ops | Generic retry wrapper | Duplicate side effects (double charge) | Retry only idempotent ops / use idempotency keys |
| Distributed monolith (chatty, shared DB) | Wrong boundaries | All the cost, none of the benefit | Boundaries by capability; own your data |
| Synchronous chains everywhere | Familiar request/response | Latency + coupled failures | Prefer async events for cross-service flows |
| Defaulting to service mesh | "Best practice" cargo cult | Complexity/latency for little gain | Library resilience + gateway; mesh only on real need |
| No distributed tracing | Skipped observability | Undebuggable cross-service requests | OpenTelemetry from day one (Module 18) |

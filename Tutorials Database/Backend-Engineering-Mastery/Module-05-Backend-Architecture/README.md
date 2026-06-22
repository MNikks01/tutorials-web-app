# Module 05 — Backend Architecture

> How you structure a system *before* writing features determines how fast you move for years. This module covers the architecture styles (monolith → modular monolith → microservices → serverless), the dependency-direction patterns (layered, hexagonal, clean), and the decision frameworks (Conway's Law, "should this be a service?"). The 2026 default — verified in the Research Report — is **modular-monolith-first**. Companion: `Architecture-Patterns.md`.

---

## 1. Theory

### 1.1 The Style Spectrum

- **Monolith:** one deployable, one DB. Simplest to build/deploy/debug early; one in-process call is nanoseconds. Becomes hard to own as the team and domain grow.
- **Modular Monolith:** a single deployable internally split into **bounded modules** (by business domain) with *enforced* boundaries — no cross-module DB access, communication via explicit module APIs. Gets most of microservices' organizational benefits without the network/ops tax. **The 2026 pragmatic default.**
- **Microservices:** independently deployable services per business capability, each owning its data, communicating over the network. Buys independent scaling/deployment/team-ownership; costs latency (10–50ms per hop), operational overhead, and distributed debugging.
- **Serverless (FaaS):** event-triggered functions, no server management, pay-per-execution. Great for spiky/event-driven glue; watch cold starts, execution limits, and lock-in.

### 1.2 Dependency-Direction Architectures

- **Layered (N-tier):** controller → service → repository. The MERN-familiar default; simple, fine for CRUD-heavy apps.
- **Hexagonal (Ports & Adapters):** core domain defined against **interfaces (ports)**; infrastructure (HTTP, DB, queues) are **adapters** implementing them. The domain has zero knowledge of frameworks — making it testable and infrastructure swappable.
- **Clean / Onion:** concentric layers with dependencies pointing **inward** only — domain at the center, infrastructure outermost. Same goal as hexagonal: protect business logic from infrastructure churn.

### 1.3 The Decision Frameworks

- **Conway's Law:** systems mirror the communication structure of the org that builds them. Service boundaries should match *team* boundaries — fight this and you get a distributed monolith.
- **"Should this be a separate service?"** Ask: does it have distinct data ownership, a different deployment cadence, a different scaling profile, and a clear team owner? If not, it's a module, not a service.
- **Start simple, extract later:** begin as a modular monolith; extract a module into a service only when a *real* pain point (scaling, team autonomy, deploy coupling) justifies the operational cost (Module 12 YAGNI).

---

## 2. Visual Explanations

### 2.1 Same Feature Set, Three Boundary Choices

```
MONOLITH               MODULAR MONOLITH            MICROSERVICES
┌──────────────┐       ┌──────────────┐            ┌────┐ ┌────┐ ┌────┐
│ everything    │       │ [orders]      │           │ord │ │pay │ │ship│
│ one DB        │       │ [payments]    │  (1 deploy)│ DB │ │ DB │ │ DB │
│               │       │ [shipping]    │           └─┬──┘ └─┬──┘ └─┬──┘
└──────────────┘       │ one DB, modules│             └─ network calls ─┘
  simple, coupled        enforced boundaries          independent, complex
```

### 2.2 Hexagonal Architecture

```
                 ┌─────────── Adapters (infra) ───────────┐
   HTTP handler ─┤                                          ├─ Postgres adapter
                 │   ┌──────── Ports (interfaces) ───────┐  │
   Queue consumer┤   │        CORE DOMAIN (pure logic)    │  ├─ Stripe adapter
                 │   └───────────────────────────────────┘  │
                 └──────────────────────────────────────────┘
   Dependencies point INWARD. The core knows nothing about HTTP/DB/Stripe.
```

---

## 3. Code Examples

### 3.1 Beginner — Classic Layered Express App

```typescript
// routes → controller → service → repository. Each layer has one responsibility.
// controller: HTTP concerns only      service: business rules      repo: data access
router.post("/orders", (req, res) => orderController.create(req, res));

class OrderController {
  async create(req, res) {
    const order = await orderService.placeOrder(req.body); // no DB access here
    res.status(201).json({ data: order });
  }
}
```

### 3.2 Intermediate — Modular Monolith With Enforced Boundaries

```typescript
// modules/orders/index.ts — the module's PUBLIC API. Nothing outside imports its internals.
export { placeOrder, getOrder } from "./service";
// internals (repository, schema) are NOT exported → other modules can't reach into the DB.

// modules/payments/service.ts — calls orders ONLY through its public API, never its tables.
import { getOrder } from "../orders";          // ✅ allowed (public module API)
// import { orderRepo } from "../orders/repository"; // ❌ forbidden — enforce via lint rules
```

```jsonc
// .eslintrc — enforce boundaries so the monolith stays splittable later.
// eslint-plugin-boundaries / import/no-restricted-paths blocks cross-module deep imports.
"no-restricted-imports": ["error", { "patterns": ["**/orders/repository", "**/*/internal/*"] }]
```

### 3.3 Advanced — Hexagonal: Core Defined Against a Port

```typescript
// domain/ports.ts — the core depends on this interface, not on Stripe.
export interface PaymentGateway {
  charge(orderId: string, amountCents: number): Promise<{ id: string }>;
}

// domain/payment.service.ts — pure business logic, fully unit-testable with a fake.
export class PaymentService {
  constructor(private gateway: PaymentGateway) {}   // injected (Module 12 DI)
  async pay(orderId: string, amount: number) {
    if (amount <= 0) throw new Error("INVALID_AMOUNT"); // business rule, no infra
    return this.gateway.charge(orderId, amount);
  }
}

// adapters/stripe.adapter.ts — infrastructure detail, swappable.
export class StripeAdapter implements PaymentGateway {
  async charge(orderId: string, amountCents: number) { /* real Stripe SDK call */ return { id: "ch_1" }; }
}
// tests use a MockAdapter implementing the same port — no network, fast, deterministic.
```

### 3.4 Production — Extracting a Module into a Service

```typescript
// BEFORE (modular monolith): in-process call, nanoseconds, transactional.
const order = await orders.placeOrder(input);

// AFTER (extracted to a service): network call — now you must handle the distributed-systems tax.
const order = await ordersClient.placeOrder(input, {
  timeout: 2000,                         // Module 15: every cross-service call needs a timeout
  retries: { attempts: 3, backoff: "exponential", jitter: true },
  idempotencyKey: input.requestId,       // Module 04: retries must be safe
  // circuitBreaker wraps this client (Module 17) so one failing service doesn't cascade
});
// What changed: latency (+10–50ms), partial failure, no shared transaction (use Saga, Module 15),
// versioned contract (Module 04), its own DB, its own deploy pipeline, its own on-call.
```

---

## 4. Production Notes

### Performance
- In-process (monolith) calls are ~nanoseconds; a network hop is 10–50ms once you count serialization + transit + deserialization. A request fanning out to 5 services sequentially adds 150–250ms before real work — reason about this explicitly (Research Report).

### Reliability
- Blast radius differs: a bad module can crash a monolith; a bad service fails independently — *if* callers have timeouts/circuit breakers (otherwise you get cascading failure, which is worse than a monolith).

### Security
- Microservices need auth *between* services (mTLS / service tokens — Module 11); a monolith gets in-process trust "for free." Don't trust the network.

### Cost
- N services = N pipelines, N databases, N on-call rotations, N dashboards. Operational cost scales with service count — a real reason the 2026 trend consolidates back to modular monoliths.

### Monitoring
- Distributed tracing (Module 18) becomes mandatory past ~2–3 services; without it, debugging a cross-service request is guesswork.

---

## 5. Interview Questions

**Junior** — What is a monolith; one pro and one con? · What is a layered architecture?

**Mid-Level** — Layered vs modular monolith — what does "enforced boundaries" mean? · Why is a network call fundamentally different from an in-process call?

**Senior** — A team wants to split their monolith into microservices. What questions do you ask before agreeing? · Refactor a layered app toward hexagonal — what and why?

**Staff** — Design service boundaries for an e-commerce platform (catalog, orders, payments, inventory, shipping) and justify each via data ownership + team structure (Conway's Law). · When do you consolidate microservices back into a modular monolith?

---

## 6. Common Mistakes

| Mistake | Why it happens | Impact | Prevention |
|---|---|---|---|
| Microservices for resume/hype reasons | "Big companies do it" | Operational complexity with no payoff; distributed monolith | Modular-monolith-first; extract on real pain |
| Boundaries by technical layer (a "DB service") | Misunderstanding decomposition | Chatty, tightly-coupled services | Boundaries by business capability |
| "Modular" monolith with no enforcement | No lint/CI guardrails | Modules reach into each other → can't split later | Enforce boundaries via lint/import rules |
| Cross-service calls without timeout/circuit breaker | Treating them like local calls | Cascading failures | Timeouts + retries + circuit breakers (Module 15/17) |
| Shared database across services | Easiest migration | Hidden coupling; can't deploy/scale independently | Each service owns its data |
| Ignoring Conway's Law | Org/architecture misaligned | Friction, ownership gaps | Align service and team boundaries |

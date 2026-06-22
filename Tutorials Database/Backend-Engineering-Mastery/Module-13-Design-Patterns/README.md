# Module 13 — Design Patterns for Backend Engineers

> Patterns are named solutions to recurring problems — shared vocabulary that makes design discussions fast. This module focuses on the patterns that actually earn their keep in backend systems (creational, structural, behavioral, and the resilience/distributed patterns), each with a real backend use case. Builds on Module 12. Companion catalogue: `Design-Patterns.md`. The watchword: most listed patterns are *over-applied* as often as under-applied.

---

## 1. Theory

### 1.1 Creational

- **Factory / Abstract Factory:** create objects without coupling to concrete classes (e.g., pick a notification sender by channel).
- **Singleton:** one shared instance (a DB connection pool). Caution: global mutable state hurts testability (Module 12) — prefer DI of a single instance over a true Singleton.
- **Builder:** step-by-step construction of complex objects (query builders).

### 1.2 Structural

- **Adapter:** wrap a third-party API behind *your* interface (Stripe behind a `PaymentGateway` port — Module 05).
- **Decorator:** add behavior without modifying the original (Express middleware; caching/logging wrappers).
- **Facade:** a simple interface over a complex subsystem (a `BillingFacade` hiding tax + invoicing + ledger).
- **Proxy:** control access — caching proxy, lazy loading, authz proxy.

### 1.3 Behavioral

- **Strategy:** interchangeable algorithms chosen at runtime (pricing/discount engines, retry policies).
- **Observer / Pub-Sub:** decoupled event notification (domain events → Module 14).
- **Chain of Responsibility:** a pipeline of handlers (the middleware stack).
- **Command:** encapsulate a request as an object (queued jobs).

### 1.4 Enterprise & Data

- **Repository:** abstract data access behind an interface (every "Production" example in this course).
- **Unit of Work:** group repository operations into one atomic transaction.
- **CQRS:** separate read/write models (Module 15) — powerful, frequently premature.

### 1.5 Resilience & Distributed (the backend-critical ones)

- **Circuit Breaker, Retry+Backoff+Jitter, Bulkhead, Timeout, Fallback** (Module 17).
- **Saga, Idempotency Key, Outbox/Inbox** (Modules 14/15). These are the patterns that keep distributed systems alive — arguably more important for backend than the classic GoF set.

---

## 2. Visual Explanations

### 2.1 Strategy

```
Checkout ── uses ──▶ PricingStrategy (interface)
                        ├─ RegularPricing
                        ├─ BlackFridayPricing
                        └─ MemberPricing
   swap the algorithm at runtime; add a new one without touching Checkout (Open/Closed)
```

### 2.2 Decorator (middleware chain)

```
request → [logging] → [auth] → [validation] → [rate limit] → handler
   each decorator wraps the next, adding one behavior — Chain of Responsibility in practice
```

---

## 3. Code Examples

### 3.1 Beginner — Factory for Notification Senders

```typescript
interface Sender { send(to: string, msg: string): Promise<void>; }
class EmailSender implements Sender { async send(to, msg) { /* ... */ } }
class SmsSender implements Sender { async send(to, msg) { /* ... */ } }

function senderFor(channel: "email" | "sms"): Sender {     // factory: caller doesn't know concretes
  return channel === "email" ? new EmailSender() : new SmsSender();
}
```

### 3.2 Intermediate — Adapter (third-party behind your interface)

```typescript
// Your domain depends on PaymentGateway, never on Stripe directly (Module 05 hexagonal).
interface PaymentGateway { charge(orderId: string, cents: number): Promise<{ id: string }>; }

class StripeAdapter implements PaymentGateway {           // swap to PayPalAdapter without domain changes
  constructor(private stripe: StripeSDK) {}
  async charge(orderId: string, cents: number) {
    const pi = await this.stripe.paymentIntents.create({ amount: cents, currency: "usd", metadata: { orderId } });
    return { id: pi.id };
  }
}
```

### 3.3 Advanced — Strategy + Decorator (pricing with a caching wrapper)

```typescript
interface PricingStrategy { price(item: Item): number; }
class BasePricing implements PricingStrategy { price(i: Item) { return i.cents; } }

// Decorator: adds caching behavior to ANY strategy without modifying it.
class CachedPricing implements PricingStrategy {
  private cache = new Map<string, number>();
  constructor(private inner: PricingStrategy) {}
  price(i: Item) {
    if (!this.cache.has(i.id)) this.cache.set(i.id, this.inner.price(i));
    return this.cache.get(i.id)!;
  }
}
// const pricing = new CachedPricing(new MemberPricing(0.1));  ← compose at wiring time
```

### 3.4 Production — Repository + Unit of Work (atomic multi-repo op)

```typescript
// Unit of Work: multiple repository writes commit/rollback together in one transaction.
class UnitOfWork {
  constructor(private db: Pool) {}
  async run<T>(work: (tx: TxRepos) => Promise<T>): Promise<T> {
    const client = await this.db.connect();
    try {
      await client.query("BEGIN");
      const result = await work({ orders: new OrderRepo(client), ledger: new LedgerRepo(client) });
      await client.query("COMMIT");           // both repos' writes commit atomically
      return result;
    } catch (e) { await client.query("ROLLBACK"); throw e; }
    finally { client.release(); }
  }
}
// await uow.run(async ({ orders, ledger }) => { await orders.create(o); await ledger.debit(...); });
```

---

## 4. Production Notes

### Performance
- Decorator/proxy layers add indirection — fine at boundaries, avoid wrapping hot inner loops in many layers.

### Reliability
- The resilience patterns (circuit breaker, retry+jitter, bulkhead, saga, idempotency, outbox) are the ones that prevent outages — prioritize mastering them over the classic GoF catalogue (Modules 14/15/17).

### Security
- Proxy pattern is a natural home for authz/access control; Adapter centralizes third-party trust boundaries for review (Module 11).

### Cost
- Patterns are free; *misapplied* patterns aren't. Premature CQRS/Event-Sourcing/abstraction adds maintenance cost for no current benefit (Module 12 YAGNI).

### Monitoring
- Wrap external-call adapters with metrics/tracing (Module 18) — the Decorator pattern makes this clean (a `TracedGateway` wrapping the real one).

---

## 5. Interview Questions

**Junior** — What problem does the Factory pattern solve? · Give a real example of the Adapter pattern.

**Mid-Level** — How is Express middleware an example of Chain of Responsibility / Decorator? · When is Singleton a bad idea?

**Senior** — Design a pricing engine using Strategy and explain how you'd add a new rule without editing existing code. · Repository + Unit of Work — why and when?

**Staff** — Which patterns are most over-applied in backend code you've reviewed, and how do you steer teams away from premature CQRS/Event-Sourcing? · Build a resilience toolkit (breaker/retry/bulkhead) as reusable patterns for 20 teams.

---

## 6. Common Mistakes

| Mistake | Why it happens | Impact | Prevention |
|---|---|---|---|
| Pattern for pattern's sake | Resume-driven design | Needless complexity | Use a pattern only when the problem demands it |
| Singleton with mutable state | "One instance is simpler" | Untestable, hidden coupling | DI a single instance; avoid global state |
| Premature CQRS/Event Sourcing | Cargo-culting big tech | Eventual-consistency complexity, ops cost | Start CRUD; adopt on real need (Module 12) |
| Anemic services (no domain behavior) | Logic in controllers | Scattered rules, untestable | Rich domain model (Module 05) |
| Over-decorated hot paths | Layer everything | Latency + obscured flow | Abstract at boundaries, keep hot path direct |
| Ignoring resilience patterns | Focused on GoF | Cascading failures in distributed systems | Master breaker/retry/saga/outbox (M14/15/17) |

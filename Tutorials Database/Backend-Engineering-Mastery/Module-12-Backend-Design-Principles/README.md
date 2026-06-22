# Module 12 — Backend Design Principles

> Principles are the "why" behind patterns (Module 13) and architecture (Module 05). They're the vocabulary senior engineers use to justify decisions in code review and design docs. The meta-principle for 2026: principles are *guidelines, not laws* — applied without judgment (over-abstraction, premature generality) they cause as much harm as ignoring them.

---

## 1. Theory

### 1.1 SOLID (object/module design)

- **S**ingle Responsibility — a module has one reason to change. A `UserService` that sends emails, charges cards, and writes the DB has three.
- **O**pen/Closed — open for extension, closed for modification. Add a new payment provider by adding a class, not editing a switch statement.
- **L**iskov Substitution — a subtype must be usable wherever its base type is, without surprises.
- **I**nterface Segregation — many small interfaces beat one fat one; clients shouldn't depend on methods they don't use.
- **D**ependency Inversion — depend on abstractions (interfaces), not concretions. The basis of testability and hexagonal architecture (Module 05).

### 1.2 DRY / KISS / YAGNI (the balancing trio)

- **DRY (Don't Repeat Yourself):** one source of truth for each piece of *knowledge* — but beware false DRY (two things that look alike but change for different reasons should stay separate).
- **KISS (Keep It Simple):** the simplest design that meets the requirement; complexity is the enemy of reliability.
- **YAGNI (You Aren't Gonna Need It):** don't build for speculative futures. The most violated principle in backend — premature microservices, premature CQRS, premature sharding (Modules 05/06/15).

### 1.3 Coupling & Cohesion (the core tension)

- **Coupling:** how dependent modules are on each other (lower = better; changes don't ripple).
- **Cohesion:** how related a module's responsibilities are (higher = better; it does one thing well).
- Good architecture maximizes cohesion *within* modules and minimizes coupling *between* them — the literal definition of a good service/module boundary (Module 05).

### 1.4 Dependency Injection (DI)

Supply a component's dependencies from outside rather than constructing them inside. Enables swapping real for mock (testing) and one implementation for another (Stripe→PayPal) without touching the consumer — the practical mechanism behind Dependency Inversion and hexagonal architecture.

---

## 2. Visual Explanations

### 2.1 Coupling/Cohesion Quadrant

```
                 High cohesion
                      │
   ✅ ideal           │     (rare)
   low coupling ──────┼────── high coupling
   (loose, focused)   │   ("distributed monolith")
                      │
                 Low cohesion  ← god object / grab-bag module
```

### 2.2 Dependency Inversion

```
WITHOUT DI:  OrderService → new StripeClient()      (hard-wired; untestable)
WITH DI:     OrderService → PaymentGateway (iface) ← StripeClient / MockGateway
             high-level policy depends on abstraction, not the detail
```

---

## 3. Code Examples

### 3.1 Beginner — Single Responsibility

```typescript
// BAD: one class with three reasons to change (DB schema, email vendor, business rules).
class UserService { create() { /* validate + save + send email + audit */ } }

// GOOD: separated responsibilities, composed.
class UserRepository { save(u) { /* DB only */ } }
class EmailService { sendWelcome(u) { /* email only */ } }
class UserRegistration {
  constructor(private repo: UserRepository, private email: EmailService) {}
  async register(input) { const u = await this.repo.save(input); await this.email.sendWelcome(u); return u; }
}
```

### 3.2 Intermediate — Open/Closed via Strategy

```typescript
// Adding a discount type should NOT mean editing existing code (closed for modification).
interface DiscountPolicy { apply(cents: number): number; }
class NoDiscount implements DiscountPolicy { apply(c: number) { return c; } }
class PercentOff implements DiscountPolicy { constructor(private pct: number) {} apply(c: number) { return c * (1 - this.pct); } }
class Checkout {
  constructor(private discount: DiscountPolicy) {}     // open for extension (new policy = new class)
  total(cents: number) { return this.discount.apply(cents); }
}
```

### 3.3 Advanced — Dependency Inversion + Injection for Testability

```typescript
interface Clock { now(): number; }
interface RateStore { incr(key: string): Promise<number>; }

// High-level policy depends on abstractions — trivially testable with fakes.
class RateLimiter {
  constructor(private clock: Clock, private store: RateStore, private limit: number) {}
  async allow(userId: string) {
    const count = await this.store.incr(`${userId}:${Math.floor(this.clock.now() / 60000)}`);
    return count <= this.limit;
  }
}
// Test: new RateLimiter({ now: () => FIXED }, fakeStore, 5) — deterministic, no Redis, no real time.
```

### 3.4 Production — KISS/YAGNI in a Real Decision

```typescript
// Requirement: "notify users." It's tempting to build a pluggable multi-channel
// event-sourced notification platform on day one (speculative generality).
//
// YAGNI/KISS: ship the simplest thing that meets TODAY's requirement...
async function notify(userId: string, message: string) {
  await emailQueue.add("notify", { userId, message }); // one channel, one queue (Module 14)
}
// ...and evolve to a NotificationService with channel strategies ONLY when a second
// channel (SMS/push) is an actual requirement. Abstractions earn their place by having
// at least two concrete uses (the "rule of three").
```

---

## 4. Production Notes

### Performance
- Over-abstraction has a cost: layers of indirection and DI containers add overhead and obscure hot paths. Keep the hot path direct; abstract at boundaries, not everywhere.

### Reliability
- High cohesion + low coupling = smaller blast radius and safer changes. A change confined to one cohesive module is a change you can reason about and roll back.

### Security
- Single-responsibility helps security review: a focused module's trust boundary is easy to audit; a god object's is not (Module 11).

### Cost
- YAGNI is a cost-control principle: every speculative abstraction is engineering time spent now for uncertain future value, plus ongoing maintenance.

### Monitoring
- Cohesive modules map cleanly to metrics/ownership (Module 18) — "the payments module's error rate" is meaningful; a god object's isn't.

---

## 5. Interview Questions

**Junior** — What does the "S" in SOLID mean? · What's the difference between DRY and copy-paste avoidance?

**Mid-Level** — Explain dependency injection and why it helps testing. · Coupling vs cohesion — give an example of improving each.

**Senior** — Show how Open/Closed lets you add a feature without editing existing code. · Describe a time abstraction made things worse (over-engineering) and how you'd correct it.

**Staff** — How do you teach a team to balance DRY against premature abstraction? · Set code-review standards that encode these principles without becoming dogma.

---

## 6. Common Mistakes

| Mistake | Why it happens | Impact | Prevention |
|---|---|---|---|
| God object / god service | Convenience, organic growth | Low cohesion, hard to test/change | Single Responsibility; split by reason-to-change |
| Premature abstraction (violating YAGNI) | "We might need it" | Complexity now for uncertain future | Rule of three; abstract on the 2nd real use |
| False DRY | Two look-alikes merged | Coupling unrelated things; changes collide | DRY *knowledge*, not coincidental similarity |
| Hard-wired dependencies | Quick to write | Untestable, unswappable | Dependency injection against interfaces |
| Dogmatic principle application | Treating guidelines as laws | Over-engineering | Judgment: simplest design that fits |
| Anemic domain model | Logic leaks into controllers | Business rules scattered, untestable | Put behavior in the domain (Module 05 hexagonal) |

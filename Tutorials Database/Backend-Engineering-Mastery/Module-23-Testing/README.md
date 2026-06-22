# Module 23 — Testing

> Feeds Module 22 (CI gates). Skipping automated testing is the research report's #4 recurring production mistake. This module covers the test pyramid, what to test at each layer, mocking vs real dependencies, contract testing for services, and how tests become CI gates — with code. The goal: a regression safety net that lets you ship fast *because* you can change with confidence.

---

## 1. Theory

### 1.1 The Test Pyramid

```
        /\      E2E (few): full system, real-ish env — slow, brittle, high confidence
       /  \     Integration (some): real DB/cache/queue — catches wiring bugs
      /____\    Unit (many): pure logic, fast, isolated — the foundation
```

Many fast unit tests, fewer integration tests, very few E2E. Inverting this ("ice-cream cone" — mostly slow E2E) gives slow, flaky suites that teams learn to ignore.

### 1.2 What to Test at Each Layer

- **Unit:** business logic, edge cases, error paths — pure functions and domain services (Module 05 hexagonal makes this easy via injected fakes).
- **Integration:** code against real backing services (Postgres/Redis in a container) — verifies queries, transactions, migrations, serialization actually work.
- **E2E:** critical user journeys end-to-end (signup → checkout) — the few flows that must never break.
- **Contract:** between services — the producer and consumer agree on a schema, verified independently (so a producer change can't silently break a consumer).

### 1.3 Test Doubles

Mocks/stubs/fakes replace dependencies. Rule: **mock at architectural boundaries** (third-party APIs, time, randomness), but use **real** databases in integration tests (mocking the DB hides the bugs that matter — wrong SQL, constraint violations). Testcontainers makes a real ephemeral DB trivial.

### 1.4 Properties of Good Tests

Fast, deterministic (no flakiness from time/order/network), isolated (no shared state), and testing *behavior* not *implementation* (so refactors don't break them). Coverage is a guide, not a goal — 100% coverage of trivial getters is worthless; cover the logic and the failure paths.

---

## 2. Visual Explanations

### 2.1 Contract Testing

```
Consumer test:  "I expect GET /users/1 → {id, email}"  → publishes a CONTRACT
Provider test:  verifies it actually satisfies that contract in CI
   → a breaking provider change FAILS the provider's own pipeline (before deploy)
```

### 2.2 The CI Gate (Module 22)

```
PR → unit (sec) → integration (real DB in container) → e2e (smoke) → merge
     fast feedback first; slow/expensive last; all must pass to merge
```

---

## 3. Code Examples

### 3.1 Beginner — Unit Test of Pure Logic (Jest)

```typescript
import { applyDiscount } from "../pricing";
describe("applyDiscount", () => {
  it("applies a percentage", () => expect(applyDiscount(1000, 0.1)).toBe(900));
  it("rejects negative input", () => expect(() => applyDiscount(-1, 0.1)).toThrow("INVALID"));
  it("handles zero discount", () => expect(applyDiscount(1000, 0)).toBe(1000)); // edge case
});
```

### 3.2 Intermediate — Unit Test With an Injected Fake (no real infra)

```typescript
// Hexagonal/DI (Module 05/12) makes this trivial: inject a fake gateway, no network.
class FakeGateway implements PaymentGateway {
  calls: any[] = [];
  async charge(orderId: string, cents: number) { this.calls.push({ orderId, cents }); return { id: "ch_test" }; }
}
it("charges the order total", async () => {
  const gw = new FakeGateway();
  const svc = new PaymentService(gw);
  await svc.pay("order_1", 500);
  expect(gw.calls).toEqual([{ orderId: "order_1", cents: 500 }]); // verify behavior
});
```

### 3.3 Advanced — Integration Test Against a Real Postgres (Testcontainers)

```typescript
import { PostgreSqlContainer } from "@testcontainers/postgresql";
import { Pool } from "pg";

let pool: Pool, container: any;
beforeAll(async () => {
  container = await new PostgreSqlContainer("postgres:17").start(); // real ephemeral DB
  pool = new Pool({ connectionString: container.getConnectionUri() });
  await pool.query("CREATE TABLE accounts (id INT PRIMARY KEY, balance_cents BIGINT CHECK (balance_cents >= 0))");
});
afterAll(async () => { await pool.end(); await container.stop(); });

it("enforces the non-negative balance constraint", async () => {
  await pool.query("INSERT INTO accounts VALUES (1, 100)");
  // This catches REAL bugs a mock would hide: the CHECK constraint actually fires.
  await expect(pool.query("UPDATE accounts SET balance_cents=-50 WHERE id=1")).rejects.toThrow();
});
```

### 3.4 Production — API E2E (Supertest) + Coverage Gate in CI

```typescript
import request from "supertest";
import { app } from "../app";
describe("orders API", () => {
  it("creates then fetches an order (critical journey)", async () => {
    const created = await request(app).post("/orders").send({ total: 500 }).expect(201);
    await request(app).get(`/orders/${created.body.data.id}`).expect(200);
  });
  it("rejects invalid input with 422", () =>
    request(app).post("/orders").send({}).expect(422));     // failure path matters as much as happy path
});
```

```jsonc
// package.json — coverage thresholds enforced as a CI gate (Module 22).
"jest": { "coverageThreshold": { "global": { "branches": 70, "lines": 80 } } }
```

---

## 4. Production Notes

### Performance
- Keep unit tests in milliseconds; run integration/E2E in parallel; reuse containers across a suite. A slow suite is a suite developers skip.

### Reliability
- Flaky tests are worse than no tests — they train teams to ignore red builds. Eliminate non-determinism (inject the clock/random; no real network in unit tests; isolate state).
- Test failure paths, not just happy paths — that's where production bugs live.

### Security
- Add security tests: authz checks (can user A read user B's resource? — IDOR, Module 11), input validation, and dependency/SAST scans as CI gates (Module 22).

### Cost
- Testcontainers/CI minutes cost money but far less than a production incident; cache layers and parallelize to keep it cheap.

### Monitoring
- Track suite duration, flakiness rate, and coverage trend. Tie to DORA change-failure rate (Module 22) — good tests lower it.

---

## 5. Interview Questions

**Junior** — What's the difference between unit, integration, and E2E tests? · What is a mock?

**Mid-Level** — Why use a real database in integration tests instead of mocking it? · What makes a test flaky and how do you fix it?

**Senior** — Design a test strategy for a payment service. · What is contract testing and what problem does it solve?

**Staff** — Set testing standards + CI gates for many teams without making the pipeline unbearably slow. · How do you test a distributed flow (saga across 3 services)?

---

## 6. Common Mistakes

| Mistake | Why it happens | Impact | Prevention |
|---|---|---|---|
| Inverted pyramid (mostly E2E) | E2E "feels" thorough | Slow, flaky, ignored suite | Many unit, few E2E |
| Mocking the database | "Faster, isolated" | Hides real SQL/constraint bugs | Real DB via Testcontainers |
| Only happy-path tests | Easier | Failure-path bugs reach prod | Test errors, edge cases, authz |
| Flaky tests tolerated | "Re-run it" | Team ignores red builds | Remove non-determinism; quarantine + fix |
| Coverage as the goal | Metric gaming | High coverage, low value | Cover logic + failure paths, not getters |
| No tests in CI gate | "We'll run locally" | Regressions merged | Tests block merge (Module 22) |

# Module 26 — Capstone Projects

> The synthesis. Each capstone forces you to combine every prior module — API design, data modeling, caching, queues, security, observability, deployment, and scaling — into one defensible system. Build 2–3 end-to-end; they become both portfolio pieces and the "systems you've built" you discuss in Senior/Staff interviews (Interview-Preparation.md).

---

## How to Use This Module

For each project, produce: **Requirements** (functional + non-functional) → **API contract** → **Data model** (with DB choice + reasoning) → **Architecture diagram** → **Caching/queue strategy** → **Security design** → **Observability plan** → **Deployment** → **Scaling path** → **Cost considerations**. That structure mirrors a real design doc *and* a system-design interview. Don't just code the happy path — implement idempotency, validation, error handling, tests, and metrics (the things that separate Junior from Senior).

The **Definition of Done** for every capstone: containerized (Module 21), CI pipeline with tests + security gates (Module 22/23), structured logs + metrics + traces (Module 18), authn/authz + secrets management (Module 10/11), and a written "how this scales to 100×" section (Module 24).

---

## Project 1 — URL Shortener (warm-up: read-heavy, caching, ID generation)
- **Core challenge:** unique short-code generation at scale; redirect latency < 50ms.
- **Synthesizes:** Base62/Snowflake IDs (Module 16), cache-aside + hot-key handling (Module 09), Postgres/Redis (Module 06/08), rate limiting (Module 04).
- **Stretch:** custom aliases, expiry, click analytics via an event stream (Module 14).

## Project 2 — E-Commerce Backend (the broad one)
- **Core challenge:** catalog, cart, checkout, orders, inventory — with correctness under concurrency.
- **Synthesizes:** modular-monolith design (Module 05), relational modeling + optimistic locking (Module 06/07), cart in Redis (Module 09), **order saga** across payment/inventory/shipping (Module 15), idempotent checkout (Module 04).
- **Stretch:** search via Elasticsearch (Module 08), recommendations via async pipeline (Module 14).

## Project 3 — Real-Time Chat (WebSockets + delivery guarantees)
- **Core challenge:** 1:1 + group messaging, ordering, online/offline delivery.
- **Synthesizes:** WebSocket connection management + presence (Module 02/16), message store modeling for "last N per conversation" (Module 08), durability-before-delivery (Module 16), fan-out (Module 16).
- **Stretch:** read receipts, typing indicators, push notifications for offline users.

## Project 4 — Notification Service (reliability + fan-out)
- **Core challenge:** multi-channel (email/SMS/push) delivery that survives provider outages and never double-sends.
- **Synthesizes:** queues + DLQ + retries with backoff (Module 14), idempotent consumers (Module 14), Strategy pattern for channels (Module 13), circuit breakers around providers (Module 17).
- **Stretch:** user preferences, rate limiting per user, templating, delivery-status webhooks.

## Project 5 — Payment Gateway (correctness-critical)
- **Core challenge:** charge/refund with no double charges, a queryable ledger, async settlement.
- **Synthesizes:** idempotency keys (Module 04), **double-entry ledger** + strong consistency (Module 16.9), transactional outbox + signed webhooks (Module 14), CP design + reconciliation (Module 15), threat modeling (Module 11).
- **Stretch:** multi-currency, payouts, dispute handling.

## Project 6 — Social Feed (fan-out + the celebrity problem)
- **Core challenge:** home feed for users following many accounts; sub-200ms reads.
- **Synthesizes:** hybrid fan-out (write for normal users, read for celebrities — Module 16), Redis feed cache (Module 09), CQRS read models (Module 15), media pipeline via queue (Module 14).
- **Stretch:** ranking service, trending topics via stream processing (Module 14).

## Project 7 — Ride-Sharing Backend (geospatial + matching)
- **Core challenge:** match riders to nearby drivers; millions of location updates.
- **Synthesizes:** geospatial indexing (geohash/H3 — Module 16), high-write ingestion (Module 08), regional sharding (Module 24), per-entity consistency (locations eventual, trips strong — Module 15).
- **Stretch:** surge pricing via stream aggregation, ETA via traffic data.

## Project 8 — Rate Limiter as a Service (distributed primitive)
- **Core challenge:** fair, distributed rate limiting across many app instances and tenants.
- **Synthesizes:** token bucket / sliding window in Redis (Module 04/08), distributed correctness (Module 15), per-tenant fairness (Module 04), observability of limit hits (Module 18).

## Project 9 — Multi-Tenant SaaS (isolation + billing)
- **Core challenge:** isolate tenants (data + load), meter usage, bill.
- **Synthesizes:** multi-tenancy patterns / pods (Module 24/25), RLS or sharding (Module 06/07), RBAC/ABAC (Module 10), usage metering via events (Module 14), FinOps cost attribution (Module 20).

## Project 10 — Microservices Ecosystem (the integration capstone)
- **Core challenge:** decompose one of the above into services and make it survive failure.
- **Synthesizes:** service boundaries (Module 05/17), gRPC/REST + async events (Module 04/14), full resilience stack (Module 17), sagas (Module 15), API gateway + service auth (Module 04/11), distributed tracing (Module 18), GitOps deploy with canary (Module 22).

---

## Evaluation Rubric (grade your own capstone like a reviewer)

| Dimension | Junior bar | Senior/Staff bar |
|---|---|---|
| Correctness | Happy path works | Idempotency, concurrency, edge cases, failure paths handled |
| Data model | Tables exist | Indexed for access patterns; DB choice justified; migrations safe |
| Reliability | — | Timeouts, retries, DLQ, graceful degradation |
| Security | Auth exists | AuthZ per object, secrets managed, input validated, threat-modeled |
| Observability | Logs | Structured logs + metrics + traces + SLOs |
| Deployment | Runs locally | Containerized, CI gates, canary + rollback |
| Scaling | — | Written "how this handles 100×" with the ladder (Module 24) |

---

## Interview Framing

When you discuss a capstone in an interview, lead with the **tradeoffs**, not the features: "I chose eventual consistency for the feed because availability mattered more than freshness, but strong consistency for payments because a wrong balance is unacceptable." That sentence — applied to your own built system — is the Senior/Staff signal (Interview-Preparation.md, System-Design-Guide.md).

# Module 25 — Real-World Architectures (Case Studies)

> Synthesizes the entire course. The goal is **transferable reasoning, not cargo-culting** — for each case study, extract: *Problem → Constraints → Options → Chosen Design → Tradeoffs → Lessons*. Real architectures are journeys (they evolved over years), so the *sequence* of decisions matters as much as the endpoint. Companion: `Case-Studies.md`; `engineering:incident-response` for the postmortem angle.

---

## 1. How to Read a Case Study

Avoid "Company X uses Y, so we should too." The constraints that made Y right for them (scale, team size, existing systems, timeline) probably don't match yours. Extract the *reasoning*: what forced the change, what they traded away, what they'd do differently. That reasoning transfers; the specific tech rarely does.

---

## 2. Case Study: Instagram — Monolith → Sharded Postgres

- **Problem:** explosive user growth straining a single Postgres.
- **Chosen design:** keep a **Django monolith** (small team, fast iteration) but **shard Postgres by user ID** with custom ID generation (Snowflake-like — Module 16) so IDs are unique across shards without a central counter.
- **Tradeoffs:** kept application simplicity (no microservices) while scaling the data layer; cross-shard queries became the cost.
- **Lesson:** you can scale enormously while staying architecturally a monolith — **data-layer scaling ≠ microservices** (Modules 05/06). Sharding strategy and ID generation are the leverage points.

## 3. Case Study: Discord — MongoDB → Cassandra → ScyllaDB

- **Problem:** message volume grew from millions to **trillions**; the storage engine that worked early stopped working.
- **Chosen design:** moved message storage to **Cassandra** (wide-column, LSM-tree, write-optimized, partition by channel — Module 08), later to **ScyllaDB** (C++ rewrite of Cassandra) for lower latency and cost.
- **Tradeoffs:** gained write throughput and predictable latency; accepted eventual consistency and a query model designed around access patterns.
- **Lesson:** the "right" database **changes over time** as access patterns and volume evolve. Design tables around queries; revisit storage choices as you grow (Module 08).

## 4. Case Study: Stripe — Idempotency as a First-Class Primitive

- **Problem:** networks are unreliable; clients retry payment requests — double charges are unacceptable.
- **Chosen design:** **idempotency keys** on all mutating endpoints (Module 04), a **double-entry ledger** as the source of truth, and **reconciliation** against card-network settlement files (Module 16.9).
- **Tradeoffs:** chose correctness/consistency (CP) over availability — refuse rather than risk a wrong money movement.
- **Lesson:** in money systems, **correctness beats availability**, and idempotency + a ledger + reconciliation is the canonical pattern (Modules 04/15/16).

## 5. Case Study: Netflix — Chaos Engineering & Resilience

- **Problem:** at massive scale, component failure is constant; you can't prevent it, only contain it.
- **Chosen design:** deliberately **inject failure** (Chaos Monkey) to validate that **circuit breakers, retries, bulkheads, and fallbacks** (Module 17) actually work *before* a real incident; serve degraded experiences rather than full outages.
- **Tradeoffs:** invests engineering effort in failure handling up front; gains resilience that's *proven*, not assumed.
- **Lesson:** resilience must be **tested**, not hoped for. Graceful degradation > total failure (Modules 17/18).

## 6. Case Study: Uber — Geospatial Indexing at Scale (H3)

- **Problem:** match riders to nearby drivers among millions of high-frequency location updates.
- **Chosen design:** in-memory **geospatial index** (geohash/quadtree, later Uber's **H3** hexagonal grid — Module 16), sharded by region; location data is high-volume and low-durability (losing the last ping is fine; trip records are not).
- **Tradeoffs:** eventual consistency for driver locations (acceptable), strong consistency for trip/billing state.
- **Lesson:** **scope the consistency requirement to what the user perceives** — not everything needs the same guarantees (Modules 15/16).

## 7. Case Study: Shopify — Multi-Tenant "Pods"

- **Problem:** isolate thousands of merchants so one noisy tenant can't degrade others, while scaling horizontally.
- **Chosen design:** **pod architecture** — sharded, isolated infrastructure units, each holding a group of merchants with their own DB (Module 06 sharding + Module 24 multi-tenancy).
- **Tradeoffs:** operational complexity of many pods vs. blast-radius isolation and independent scaling.
- **Lesson:** multi-tenant isolation (the noisy-neighbor problem) is solved by **partitioning tenants across isolated units**, not by one giant shared database.

## 8. Case Study: LinkedIn — Why Kafka Was Born

- **Problem:** existing message queues couldn't handle the firehose of activity/event data, nor allow multiple independent consumers + replay.
- **Chosen design:** built **Kafka** — a distributed, partitioned, **retained** commit log; many consumer groups read the same events at their own offset (Module 14).
- **Tradeoffs:** a log (retained, replayable) vs a queue (consume-and-delete); operational weight of a streaming platform.
- **Lesson:** when no tool fits, the problem may be a **new abstraction** (the event log). Event streaming reshaped how the industry decouples systems (Modules 14/15).

---

## 9. Cross-Cutting Lessons

- **Architecture is a journey:** every system here evolved; none was "designed correctly" on day one. Build for today + a known next step (Module 24 ladder, Module 12 YAGNI).
- **Match consistency to the requirement:** strong where money/inventory demand it, eventual elsewhere (Module 15).
- **The same primitives recur:** Snowflake IDs, sharding, fan-out, idempotency, event logs, resilience patterns solve many "famous" problems (Module 16).
- **Don't cargo-cult:** extract the reasoning under the constraints, not the tech.

---

## 10. Interview Questions

**Senior** — Walk through how a company scaled its database under growth (use Instagram or Discord) and what you'd reuse. · How does Stripe avoid double charges, end to end?

**Staff** — Compare Discord's storage evolution to a system you'd design today — when would you make the same/different calls? · Design multi-tenant isolation for a SaaS using lessons from Shopify's pods. · A well-documented public outage — which resilience patterns would have changed the blast radius (Module 17)?

---

## 11. Common Mistakes

| Mistake | Why it happens | Impact | Prevention |
|---|---|---|---|
| Cargo-culting big-tech architecture | "They do it, so should we" | Complexity without their constraints | Extract reasoning; match to your scale |
| Treating an architecture as static | Studying the endpoint only | Missing the evolution that matters | Study the sequence of decisions |
| One consistency model everywhere | Simplicity | Over-strict (slow) or unsafe | Scope consistency to the requirement |
| Assuming the first DB choice is forever | "We picked Mongo" | Pain when access patterns change | Revisit storage as volume/patterns evolve |
| Resilience by assumption | "It should fail over" | Untested failure paths break in prod | Chaos-test resilience (Netflix lesson) |

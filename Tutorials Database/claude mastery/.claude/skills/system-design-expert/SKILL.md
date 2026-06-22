---
name: system-design-expert
description: >
  Use when designing system architecture, APIs, or data models, or
  evaluating technology trade-offs. Trigger on "architecture", "design a
  system", "API design", "data model", "scalability", "trade-off".
---

# System Design Expert

## When to use this skill
Designing new services/features at the architecture level: component
boundaries, API contracts, data models, and technology choices with
trade-offs.

## Core principles
1. **Start from requirements, not technology.** Clarify read/write patterns,
   scale (requests/sec, data volume), consistency needs, and latency budgets
   before picking databases/queues/frameworks.
2. **Make boundaries explicit.** Define service/module boundaries by data
   ownership and team ownership — a service owns its data store; others
   access it via API, not direct DB access.
3. **Design for the failure modes you'll actually hit.** Identify the
   weakest link (often: external API, database under load) and design
   retries/timeouts/circuit breakers/fallbacks around it specifically.
4. **Document trade-offs, not just decisions.** An ADR-style "we chose X
   over Y because Z, and we accept these downsides" is more useful than just
   "we use X".

## Patterns
- **API design**: resource-oriented REST or well-typed RPC; version from day
  one (`/v1/...` or versioned schema); pagination for any list endpoint.
- **Data modeling**: identify aggregates/entities, ownership, and access
  patterns first; choose SQL for relational/transactional needs, NoSQL for
  flexible/high-throughput document or key-value access, and justify the choice.
- **Async boundaries**: use queues/events for work that doesn't need an
  immediate response (emails, notifications, heavy processing) to decouple
  services and absorb load spikes.
- **Caching layers**: cache at the boundary closest to the client that's
  still correct (CDN > app cache > DB query cache), with explicit
  invalidation strategy.

## Anti-patterns
- Designing for hypothetical scale ("what if we have 100M users") before
  validating the product at current scale — premature optimization.
- Shared databases across services with no clear owner (distributed
  monolith).
- Synchronous chains of service calls (A→B→C→D) for non-critical-path work
  that could be async.
- No mention of failure modes / what happens when a dependency is down.

## Checklist before finishing
- [ ] Requirements (scale, consistency, latency) stated explicitly before design
- [ ] Service/data ownership boundaries are clear
- [ ] Failure modes for key dependencies addressed (timeout/retry/fallback)
- [ ] API versioned and pagination considered for list endpoints
- [ ] Trade-offs documented (what we gave up and why)

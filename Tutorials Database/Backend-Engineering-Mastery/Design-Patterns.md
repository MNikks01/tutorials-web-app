# Design Patterns — Cross-Cutting Catalogue

> Status: detailed outline — companion index to Module 13 (Design Patterns) and Module 12 (Design Principles). This file provides a quick-reference catalogue; Module 13 provides full theory/code/diagrams for each.

## Purpose
While Module 13 covers each pattern in depth (Theory → Visual → Code → Production Notes → Interview Questions → Common Mistakes), this file serves as a fast lookup table — "I have problem X, which pattern(s) might help, and where in the course is it covered?"

## Quick Reference Table

| Pattern | Category | Problem It Solves | Where Used in This Course |
|---|---|---|---|
| Factory / Abstract Factory | Creational | Creating objects without coupling to concrete classes | Module 13 (notification senders), Module 26.5 (payment provider abstraction) |
| Singleton | Creational | Shared single instance (config, connection pool) | Module 06 (DB pool), caution: Module 12 testability concerns |
| Builder | Creational | Step-by-step construction of complex objects | Module 13 (query builders) |
| Adapter | Structural | Wrap third-party APIs behind your own interface | Module 05 (Hexagonal Architecture), Module 26.5 |
| Decorator | Structural | Add behavior without modifying original | Express middleware (Module 03/04), Module 13 |
| Facade | Structural | Simplify a complex subsystem's interface | Module 26.9 (billing facade) |
| Proxy | Structural | Control access (caching, authZ, lazy loading) | Module 09 (caching proxy), Module 11 (access-control proxy) |
| Strategy | Behavioral | Interchangeable algorithms selected at runtime | Module 13 (pricing/discount engine), Module 26.7 (pricing) |
| Observer / Pub-Sub | Behavioral | Decoupled event notification | Module 14 (messaging), Module 26.3/26.6 |
| Chain of Responsibility | Behavioral | Pipeline of handlers | Express middleware stack (Module 03/04) |
| Command | Behavioral | Encapsulate a request as an object | Module 14 (job queues) |
| Template Method | Behavioral | Skeleton algorithm with overridable steps | Module 13 |
| Repository | Enterprise/Data | Abstract data access behind an interface | Modules 06/07/08, all "Production" code examples |
| Unit of Work | Enterprise/Data | Atomic multi-repository operations | Module 06 (transactions), Module 26.5 (ledger) |
| CQRS | Enterprise/Data | Separate read/write models | Module 15/17, Module 26.6 (feed read models) |
| Circuit Breaker | Resilience | Prevent cascading failures | Module 17 |
| Retry with Backoff/Jitter | Resilience | Handle transient failures | Module 14/15/17 |
| Bulkhead | Resilience | Isolate failures to a subsystem | Module 17 |
| Saga (Orchestration/Choreography) | Distributed | Manage distributed transactions | Module 15 (full worked example) |
| Idempotency Key | Distributed | Safe retries of non-idempotent operations | Module 04/14/15 (multiple worked examples) |

## How to Use This File
1. Identify your problem (e.g., "I need to call a flaky downstream service").
2. Find candidate patterns (Circuit Breaker, Retry).
3. Jump to Module 13 (general patterns) or Module 17 (resilience-specific) for full depth — theory, diagrams, and production-grade code.
4. Check `Common Mistakes` in the relevant module before applying — most patterns in this list are commonly *over-applied* as much as they are under-applied (see Module 12's YAGNI discussion).

## Anti-Pattern Watchlist (expand in future pass)
- God Object / God Service
- Distributed Monolith (Module 05/17)
- Anemic Domain Model (business logic leaks into controllers/services with no real domain model)
- Premature CQRS/Event Sourcing (Module 13 Common Mistakes)
- Shared Mutable State across requests (Singleton misuse, Module 13)

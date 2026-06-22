# Architecture Patterns — Cross-Cutting Comparison

> Status: detailed outline — companion index to Module 05 (Backend Architecture) and Module 17 (Microservices). This file provides a comparison table and decision framework; Module 05/17 provide full theory/code/diagrams.

## Purpose
Architecture decisions (monolith vs microservices, sync vs async, SQL vs NoSQL) are made repeatedly throughout this course. This file centralizes the comparison tables so they can be referenced from any module without duplication.

## Architecture Style Comparison

| Style | Best For | Cost | Key Risk | Course Reference |
|---|---|---|---|---|
| Monolith | Small teams, early-stage products, simple domains | Low operational overhead | Becomes unwieldy as team/domain grows | Module 05 |
| Modular Monolith | Most production systems in 2026 (per research report) | Low-moderate | Requires discipline to enforce module boundaries | Module 05, Research Report |
| Microservices | Large teams, independently-scaling domains, org structure matches services | High operational overhead | Distributed monolith if boundaries are wrong | Module 05, 17, 26.10 |
| Serverless/FaaS | Spiky/event-driven workloads, low ops appetite | Pay-per-use, can be expensive at sustained high volume | Cold starts, vendor lock-in, debugging complexity | Module 05, 20 |
| Event-Driven | Decoupled workflows, multiple consumers of the same event | Moderate (requires broker infra) | Eventual consistency complexity, harder to trace | Module 14, 15, 17 |

## Communication Style Comparison

| Style | Latency | Coupling | Failure Isolation | Course Reference |
|---|---|---|---|---|
| Synchronous REST/gRPC | Immediate response | Tight (caller waits) | Poor without resilience patterns | Module 04, 17 |
| Asynchronous (Queue/Event) | Deferred | Loose | Good (failures don't block producer) | Module 14, 15 |
| GraphQL | Immediate, client-driven shape | Tight to schema | Same as REST + N+1 risks | Module 04 |
| WebSocket/SSE | Real-time push | Persistent connection overhead | Connection management complexity | Module 03, 16, 26.3 |

## Data Storage Style Comparison

| Style | Best For | Consistency Model | Course Reference |
|---|---|---|---|
| Relational (Postgres) | Structured data, relationships, transactions | Strong (ACID) | Module 06, 07 |
| Document (MongoDB) | Flexible schema, nested data | Tunable (per-document strong, multi-document via transactions) | Module 06, 08 |
| Key-Value/Cache (Redis) | Hot data, sessions, counters, leaderboards | Eventual/strong depending on config | Module 08, 09 |
| Wide-Column (Cassandra) | Massive write throughput, time-series-like access patterns | Tunable (QUORUM etc.) | Module 08 |
| Search (Elasticsearch) | Full-text search, analytics aggregations | Near-real-time | Module 08 |

## Decision Framework (expand in future pass)
1. **Start with the simplest architecture that could work** (Module 12 YAGNI) — usually a modular monolith with Postgres + Redis.
2. **Identify the actual bottleneck** before reaching for a more complex pattern (Module 19/24's "measure first" principle).
3. **Map architecture changes to organizational reality** — Conway's Law (Module 05): service boundaries should mirror team boundaries, not the reverse.
4. **Revisit case studies (Case-Studies.md)** for how real companies sequenced these decisions over time — architecture is a journey, not a single choice.

## Cross-References
- Full theory, diagrams, and code for each style: Module 05 (Architecture), Module 17 (Microservices).
- Data storage deep dives: Module 06 (Database Engineering), Module 07 (SQL), Module 08 (NoSQL).
- Communication deep dives: Module 04 (API Engineering), Module 14 (Messaging).

# Case Studies — Index

> Status: detailed outline — companion index to Module 25 (Real-World Architectures). Module 25 will hold full write-ups; this file tracks the planned case study list and the "lens" each should be read through.

## Reading Lens (apply to every case study)
For each case study, extract: **Problem** (what scale/issue forced a change) → **Constraints** (team size, existing systems, timeline) → **Options Considered** → **Chosen Design** → **Tradeoffs Accepted** → **Outcome/Lessons**. Avoid cargo-culting — the goal is transferable reasoning, not specific technology adoption (Module 25 Common Mistakes).

## Planned Case Studies

### 1. Instagram — Monolith to Sharded Postgres
- **Theme**: how a Django monolith scaled its database via sharding while keeping the application monolithic.
- **Course links**: Module 06 (sharding), Module 05 (modular monolith viability at scale).

### 2. Discord — Message Storage Evolution (MongoDB → Cassandra → ScyllaDB)
- **Theme**: choosing storage engines as message volume grew from millions to trillions, and why the "right" database changed over time.
- **Course links**: Module 08 (wide-column stores), Module 16 (WhatsApp-style message storage design).

### 3. Stripe — Idempotency Keys in Practice
- **Theme**: how a payments company designed idempotent APIs to handle network retries safely.
- **Course links**: Module 15 (idempotency), Module 26.5 (Payment Gateway capstone).

### 4. Netflix — Chaos Engineering and Resilience
- **Theme**: deliberately injecting failures to validate resilience patterns (circuit breakers, retries, bulkheads) before they're needed in real incidents.
- **Course links**: Module 17 (resilience patterns), Module 25 (incident postmortem lessons).

### 5. Uber — Geospatial Indexing at Scale (H3/Geohash)
- **Theme**: how location-based matching systems index and query geospatial data efficiently.
- **Course links**: Module 16 (Uber worked design), Module 26.7 (Ride-Sharing capstone).

### 6. Shopify — Multi-Tenant Database Sharding ("Pods")
- **Theme**: isolating tenant data and load via a "pod" architecture (sharded infrastructure per group of merchants).
- **Course links**: Module 26.9 (Multi-Tenant SaaS capstone), Module 06 (sharding), Module 24 (scalability path).

### 7. A Major Cloud Outage Postmortem (to be selected)
- **Theme**: cascading failure analysis from a well-documented public incident — what architectural patterns would have changed the blast radius.
- **Course links**: Module 17 (circuit breakers/bulkheads), Module 18 (observability), `engineering:incident-response` skill.

### 8. Kafka at LinkedIn — Origins of Event Streaming
- **Theme**: why LinkedIn built Kafka, what problem existing message queues didn't solve, and how it shaped event-driven architecture broadly.
- **Course links**: Module 14 (messaging), Resources.md (Kafka paper).

## How This File Will Grow
Each entry above will become a full subsection (or linked file) in Module 25, following the Module Template adapted for case studies (Theory → Visual timeline → Code reproduction of a key technique → "Production Notes" framed as the five angles the real company optimized for → Interview Questions → Common Mistakes/cargo-culting risks).

# System Design Guide — Quick Reference

> Status: detailed outline — companion to Module 16 (System Design, full depth). This file is a condensed "interview day" reference; Module 16 has full worked examples (URL Shortener, WhatsApp, Instagram, Uber, Netflix, YouTube, Twitter/X, Google Drive) with diagrams and deep dives.

## The 7-Step Framework (from Module 16)
1. **Clarify Requirements** — functional (what must it do) and non-functional (scale, latency, consistency needs). Always state assumptions explicitly.
2. **Estimate Scale** — back-of-envelope: users, requests/sec, data volume, read/write ratio.
3. **High-Level Design** — draw the major components (clients, gateway, services, datastore, cache, queue) and how requests flow.
4. **Data Model** — define entities, relationships, and which datastore(s) fit (Module 06/08).
5. **Deep Dive** — pick 1-2 components the interviewer cares about most and go deep (e.g., "how does the feed get generated?").
6. **Identify Bottlenecks** — where does this design break first as scale increases? What's the mitigation?
7. **Non-Functional Concerns** — availability, consistency (CAP, Module 06), security, observability (Module 18).

## Scale Estimation Cheat Sheet (from Module 16)
- 1 million daily active users ≈ ~12 requests/sec average (rough), with peak multipliers (3-10x) for non-uniform traffic.
- 1 KB per record × 100M records ≈ 100 GB — helps decide if data fits in a single instance, needs sharding, etc.
- Read-heavy systems (most consumer apps): read:write ratios of 10:1 to 1000:1 — drives caching/replica decisions (Module 09/06).

## Common Building Blocks (from Module 16)
CDN → Load Balancer/API Gateway → Application Services → Cache (Redis) → Primary Database (+ Replicas) → Message Queue → Background Workers → Object Storage (S3-like) → Search Index (Elasticsearch)

## Worked Designs (full depth in Module 16, Section 7)
| Design | Core Challenge | Key Technique |
|---|---|---|
| URL Shortener | Generating unique short codes at scale | Base62 encoding / Snowflake IDs |
| WhatsApp | Real-time messaging, delivery guarantees | WebSocket connection management, message queues, ordering |
| Instagram | Feed generation, media storage | Fan-out-on-write vs fan-out-on-read, CDN for media |
| Uber | Real-time location matching | Geospatial indexing (geohash/quadtree), matching algorithms |
| Netflix | Video delivery at global scale | CDN strategy, adaptive bitrate, recommendation pipeline |
| YouTube | Video upload/transcoding/storage tiering | Async transcoding pipeline, storage tiering |
| Twitter/X | Celebrity fan-out problem | Hybrid fan-out (push for normal users, pull for celebrities) |
| Google Drive | File storage, sync, sharing | Content-addressed chunking/deduplication, metadata service |

## Tradeoff Vocabulary (use these explicitly in interviews)
- **Consistency vs Availability** (CAP, Module 06) — "I'm choosing eventual consistency here because availability matters more for this feature."
- **Latency vs Throughput** — "Batching improves throughput but adds latency per item."
- **Read vs Write Optimization** — "Denormalizing here speeds up reads at the cost of write complexity (must update N places)."
- **Cost vs Performance** — "We could cache this more aggressively, but the staleness window matters for this data."

## Quick Links
- Full worked designs: Module 16, Section 7.
- Database choices: Module 06 (Database Engineering), Module 08 (NoSQL).
- Caching strategy: Module 09.
- Messaging/async: Module 14.
- Distributed systems primitives (consensus, idempotency, Saga): Module 15.
- Interview process and behavioral framing: `Interview-Preparation.md`.

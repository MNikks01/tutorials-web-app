# News Feed (Facebook/Twitter/Instagram)

> Companies: Meta, Twitter, LinkedIn, Instagram. Tests fan-out, ranking, push vs pull, caching.

## 1. Problem Statement

User opens feed → sees latest items from followed accounts, ranked. Decide push vs pull, hybrid for celebrities.

## 2. Requirements

### Functional
- Followers + posts.
- Generate per-user timeline.
- Rank by recency + engagement + ML.
- Real-time updates.

### Non-Functional
- Feed load p99 < 500ms.
- Tolerant to stale items.

## 3. Capacity
See [`capacity-estimation.md`](./capacity-estimation.md).

## 4. Core Entities
- **User**, **Follow**, **Post**, **Engagement**, **TimelineCache** (per-user), **PostStore**, **RankerService**.

## 5. Domain Model

Push (fan-out on write): when user A posts, write to N followers' caches.
Pull (fan-out on read): user opens feed → query each followed's posts.
Hybrid: push for users < 100K followers; pull for celebs.

Ranker reranks by signals.

## 6. Class Diagram
See [`class-diagram.md`](./class-diagram.md).

## 7. Sequence Diagrams
See [`sequence-diagram.md`](./sequence-diagram.md).

## 8. State Diagram
N/A.

## 9. API
See [`api-design.md`](./api-design.md).

## 10. Storage
See [`database-design.md`](./database-design.md).

## 11. Patterns
Strategy (push vs pull per follow), Observer (new post), Adapter (ML ranker), Decorator (filters: blocked, muted).

## 12. SOLID
Standard.

## 13. Concurrency
Per-user timeline write lock-free (append).

## 14. Scalability
- Redis sorted set per user timeline (top 1K).
- Object store for full post.
- Ranker on read.

## 15. Reliability
- Async fan-out via Kafka.
- DLQ for failed writes.

## 16. Security
- Privacy: post visibility honored.

## 17. Extensibility
- ML re-ranker.

## 18. Tradeoffs

| Decision | Alt | Why |
|---|---|---|
| Hybrid push/pull | All push | Celebs would write to millions |
| Cap timeline at 1K | Unbounded | Storage; users rarely scroll deeper |

## 19. Interview Discussion

**Q: Justin Bieber problem?**
A: Pull for high-follower; merge at read time.

**Q: How rank?**
A: Recency × engagement × affinity (user → author).

## 20. Roadmap
v1 — push, chronological.
v2 — hybrid + rank.
v3 — ML rank + ads.

## 21. Code
See [`implementation-notes.md`](./implementation-notes.md).

## 22. Tests
- Push fans out to followers within seconds.
- Pull merges latest from heavy authors.
- Ranker order respects signals.

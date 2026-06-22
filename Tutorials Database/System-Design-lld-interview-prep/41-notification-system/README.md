# Notification System

> Companies: Stripe, Slack, Uber, Twilio. Tests fan-out, channel routing, preferences, rate limiting.

## 1. Problem Statement

Send notifications via email/SMS/push/webhook with templates, user preferences, channel fallbacks, deduplication, throttling, scheduling.

## 2. Requirements

### Functional
- Multi-channel (email, SMS, push, in-app, webhook).
- Templates with variables.
- Per-user preferences + DND windows.
- Batching/digest.
- Scheduled + immediate.
- Idempotency.

### Non-Functional
- 10M notifs/sec at peak.
- Provider failover.
- p99 enqueue < 100ms.

## 3. Capacity
See [`capacity-estimation.md`](./capacity-estimation.md).

## 4. Core Entities

| Entity | Purpose |
|---|---|
| **Notification** | (userId, template, channels[], data) |
| **Template** | id, channel, body, locale |
| **UserPreference** | per channel/category opt-in + DND |
| **ChannelProvider** | adapter to AWS SES / Twilio / FCM |
| **DeliveryAttempt** | with retry state |
| **RateLimiter** | per user / per template |

## 5. Domain Model

Pipeline: Producer → Notification Service → render template → preference check → split per channel → enqueue per provider → retry on failure.

Idempotency via `(userId, dedupKey)`.

## 6. Class Diagram
See [`class-diagram.md`](./class-diagram.md).

## 7. Sequence Diagrams
See [`sequence-diagram.md`](./sequence-diagram.md).

## 8. State Diagram
Attempt: QUEUED → SENT → DELIVERED → READ; QUEUED → FAILED → RETRYING.

## 9. API
See [`api-design.md`](./api-design.md).

## 10. Storage
See [`database-design.md`](./database-design.md).

## 11. Patterns
Strategy (ChannelProvider), Chain of Responsibility (filters: dedupe → prefs → DND → ratelimit), Adapter (per provider), Observer (delivery webhooks).

## 12. SOLID
Standard.

## 13. Concurrency
- Producer → Kafka topic; consumers per channel.
- Idempotency dedup at DB.

## 14. Scalability
- Per-channel queues; horizontal consumers.
- Provider failover.

## 15. Reliability
- Retries with exponential backoff; DLQ.
- Idempotent send via provider's id.

## 16. Security
- Templates audited; user-controlled fields sanitized.
- Webhook HMAC.

## 17. Extensibility
- New channels = new adapter.
- Smart routing (best channel per user).

## 18. Tradeoffs

| Decision | Alt | Why |
|---|---|---|
| Per-channel queue | Single | Provider rate limits differ |
| User pref check before render | After | Cheaper |

## 19. Interview Discussion

**Q: How handle DND?**
A: Buffer until window opens; apply digest if many accumulate.

**Q: How dedupe?**
A: `(userId, dedupKey)` unique with TTL.

**Q: Provider failover?**
A: Health-checked priority list per channel.

## 20. Roadmap
v1 — email + sms + templates.
v2 — push + prefs.
v3 — digests + scheduling.
v4 — smart channel routing via ML.

## 21. Code
See [`implementation-notes.md`](./implementation-notes.md).

## 22. Tests
- Dedupe blocks second send within TTL.
- DND defers delivery.
- Failed provider triggers fallback.

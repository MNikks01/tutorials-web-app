# Email Service (SES / SendGrid)

> Companies: Amazon SES, SendGrid, Mailgun, Postmark, Stripe. Tests SMTP, bounce + complaint handling, reputation.

## 1. Problem Statement

Accept inbound email send requests; deliver via SMTP; handle bounces + complaints; manage sender reputation; provide tracking (opens, clicks).

## 2. Requirements

### Functional
- API send + SMTP relay.
- Templates.
- Bounce + complaint webhooks from upstream.
- Open/click tracking via pixel + redirect.
- Suppression list.
- DKIM/SPF/DMARC.

### Non-Functional
- 1M emails/min throughput.
- Sub-second enqueue.
- Reputation preserved across IPs.

### Out of scope
- Inbound email receiving deep dive.

## 3. Capacity
See [`capacity-estimation.md`](./capacity-estimation.md).

## 4. Core Entities

| Entity | Purpose |
|---|---|
| **Email** | (from, to, subject, body, headers) |
| **Domain** | sender domain config + keys |
| **IpPool** | pool of sending IPs |
| **SuppressionEntry** | (address, type, reason) |
| **BounceEvent** / **ComplaintEvent** | upstream signals |
| **OpenEvent** / **ClickEvent** | tracking |

## 5. Domain Model

Send pipeline: validate → check suppression → render template → sign DKIM → pick IP from warm pool → SMTP send → record events.

Bounces categorized (hard vs soft). Hard bounce → suppression.

## 6. Class Diagram
See [`class-diagram.md`](./class-diagram.md).

## 7. Sequence Diagrams
See [`sequence-diagram.md`](./sequence-diagram.md).

## 8. State Diagram
Email: QUEUED → SENT → DELIVERED → OPENED → CLICKED; or BOUNCED/COMPLAINED.

## 9. API
See [`api-design.md`](./api-design.md).

## 10. Storage
See [`database-design.md`](./database-design.md).

## 11. Patterns
Strategy (IP pool selection), Observer (event consumers), Adapter (SMTP), Decorator (DKIM signing).

## 12. SOLID
Standard.

## 13. Concurrency
- Per-IP rate limits (warm-up).
- Per-domain throttling.

## 14. Scalability
- Horizontal SMTP workers, per IP affinity.

## 15. Reliability
- Retry on temp 4xx; permanent fail on 5xx.
- DLQ for malformed.

## 16. Security
- DKIM keys in HSM.
- Spam content scanning.

## 17. Extensibility
- New ESP fallback.
- Inbox placement testing.

## 18. Tradeoffs

| Decision | Alt | Why |
|---|---|---|
| IP warm-up | Cold sending | Reputation |
| Pixel tracking | Server-tracked | Pixel is industry standard |

## 19. Interview Discussion

**Q: Hard vs soft bounce?**
A: Hard = address invalid; suppress. Soft = transient (mailbox full); retry with backoff.

**Q: How handle complaints?**
A: Move recipient to global suppression; signal sender.

**Q: Click tracking?**
A: Rewrite URLs to track.example.com/{id}; on hit, log + 302 to original.

## 20. Roadmap
v1 — API send + SMTP.
v2 — bounce/complaint + suppression.
v3 — open/click + templates.
v4 — IP warm-up + multi-region.

## 21. Code
See [`implementation-notes.md`](./implementation-notes.md).

## 22. Tests
- Hard bounce moves recipient to suppression.
- Soft bounce retries.
- Click rewrite preserves params.

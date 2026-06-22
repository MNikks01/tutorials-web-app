# Movie Ticket Booking System (BookMyShow / Fandango)

> Companies: Amazon, Uber, Atlassian, Razorpay. Classic distributed-locking interview — two users racing for the same seat.

## 1. Problem Statement

Design a system that lets users search movies/shows, view seat availability for a show, hold seats temporarily, pay, and receive tickets.

**Constraints:** thousands of concurrent users; sub-200 ms seat-status reads; payment failure must release held seats; no two users can be issued the same seat.

**Assumptions:** payment goes through an external PSP (Razorpay/Stripe). Seats and screens are pre-configured by theater operators.

## 2. Requirement Gathering

### Functional
- Browse cities → cinemas → movies → shows → seats.
- Hold seats for 10 min during checkout.
- Pay via card/UPI/wallet.
- Issue ticket (QR) on payment success.
- Cancel ticket (refund per policy).

### Non-Functional
- Read p99 < 200 ms.
- No double-booking under concurrent load.
- 99.95% availability.
- 100 K concurrent active sessions during a hot release.

### Extended
- Promo codes / wallet credits.
- Loyalty points.
- Group bookings.
- Pre-show ads / F&B add-ons.

### Out of Scope
- Movie content management / rights management.
- Theater payouts.

## 3. Capacity Estimation
See [`capacity-estimation.md`](./capacity-estimation.md).

## 4. Core Entities

| Entity | Purpose | Key fields |
|---|---|---|
| **User** | Customer | id, name, contact |
| **City** | Geographic scope | id, name |
| **Cinema** | A venue | id, cityId, name, screens[] |
| **Screen** | A physical hall | id, cinemaId, seats[] |
| **Seat** | A physical seat | id, screenId, row, number, category (REGULAR/PREMIUM/RECLINER) |
| **Movie** | A title | id, name, language, duration, rating |
| **Show** | A scheduled screening | id, movieId, screenId, startAt, basePrice |
| **ShowSeat** | A seat × show join (status + price) | id, showId, seatId, status, price |
| **Booking** | Reservation envelope | id, userId, showId, seatIds[], status, holdExpiresAt |
| **Payment** | Settlement | id, bookingId, amount, method, status |
| **Ticket** | QR-coded confirmation | id, bookingId, qrCode |

## 5. Domain Model

The **ShowSeat** is the lock target — not the seat itself. A "seat 14C" exists for the screen, but its availability is a fact about a specific show. A row in `show_seats` carries `status ∈ AVAILABLE | HELD | BOOKED`.

When a user picks seats, the system attempts a **conditional update** on each ShowSeat row to flip `AVAILABLE → HELD(userId, expiresAt=now+10m)`. All-or-nothing: any failure releases all holds for that booking attempt.

Payment confirms hold → booked. Hold expiry (TTL job or lazy check) flips unconverted HELD rows back to AVAILABLE.

## 6. UML Class Diagram
See [`class-diagram.md`](./class-diagram.md).

## 7. Sequence Diagrams
See [`sequence-diagram.md`](./sequence-diagram.md).

## 8. State Diagrams

### ShowSeat
```mermaid
stateDiagram-v2
    [*] --> AVAILABLE
    AVAILABLE --> HELD: hold(userId, ttl)
    HELD --> AVAILABLE: release / timeout
    HELD --> BOOKED: paymentSucceeded
    BOOKED --> AVAILABLE: cancellation (per policy)
```

### Booking
```mermaid
stateDiagram-v2
    [*] --> PENDING_PAYMENT
    PENDING_PAYMENT --> CONFIRMED: paymentSucceeded
    PENDING_PAYMENT --> EXPIRED: holdTimeout
    PENDING_PAYMENT --> FAILED: paymentFailed
    CONFIRMED --> CANCELLED: userCancel & policyAllows
    CONFIRMED --> COMPLETED: showEnded
```

## 9. API Design
See [`api-design.md`](./api-design.md).

## 10. Database Design
See [`database-design.md`](./database-design.md).

## 11. Design Patterns Used

| Pattern | Where | Why |
|---|---|---|
| **Strategy** | `IPricingStrategy`, `ISeatLockStrategy`, `IDiscountStrategy` | Pluggable rules per cinema/region. |
| **Factory** | `BookingFactory` | Validates inputs and builds Booking aggregate. |
| **State** | Booking + ShowSeat | Status transitions are exhaustive. |
| **Observer** | Email/SMS/Push notifiers | Subscribe to `BookingConfirmed` event. |
| **Singleton** | `BookingService` (one instance per node) | Stateless; horizontally scaled. |
| **Saga** | Hold → pay → ticket | Multi-step distributed flow with compensations. |
| **Idempotency Key wrapper** | All mutating endpoints | Safe retries. |
| **Facade** | `BookingFacade` | Hide complex hold/pay/confirm steps from controllers. |

## 12. SOLID

- **SRP**: `SeatLocker` only locks; `Pricer` only prices; `BookingService` orchestrates.
- **OCP**: new discount rules add a `IDiscountStrategy`.
- **LSP**: any `IPricingStrategy` honors "price ≥ 0".
- **ISP**: separate read interface `IShowQuery` from write interface `IBookingCommand`.
- **DIP**: services depend on `ISeatLockStrategy`, not concrete Redis/DB lockers.

## 13. Concurrency Handling

**The hazard:** two users tap the same seat at the same time.

**Solution layers:**
1. **Database-level CAS** on `show_seats.status`:
   ```sql
   UPDATE show_seats
   SET status='HELD', held_by=$1, hold_expires_at=now()+interval '10 min'
   WHERE id = ANY($2) AND status='AVAILABLE';
   ```
   If `rowcount < requestedSeats`, transaction rolls back; the slow user gets `409 SEAT_TAKEN`.

2. **Redis Redlock** in front of the DB for hot shows (premieres). Per-seat keys: `lock:showSeat:{id}` with 10-min TTL.

3. **Idempotency keys** on `POST /bookings` so a flaky network doesn't double-hold.

4. **Hold TTL**: a background job releases expired holds every 30 s. Lazy check at read time as a safety net.

5. **Optimistic vs Pessimistic**: prefer optimistic CAS for normal shows; switch to Redis pessimistic locks only for tentpole premieres where contention is extreme.

6. **Payment idempotency**: PSP `paymentIntentId` is unique. If a confirm webhook arrives twice, the second is a no-op.

## 14. Scalability

- **Read-heavy**: 100× more "show seat" reads than booking writes. Cache `show_seat_layout` JSON in Redis with 1-s TTL; rebuild on any write.
- **Shard by show_id** at high scale. Each show is independent.
- **CDN** for movie posters / trailers.
- **Search**: Elasticsearch for movie/cinema/city search; rebuild from Postgres CDC stream.
- **Event-driven** post-booking flow: confirmed booking emits an event consumed by notification, loyalty, analytics, F&B order systems.

## 15. Reliability

- **Idempotency keys** stored 24 h.
- **Saga** with compensations:
  - If payment captured but ticket creation fails → retry with same paymentId.
  - If payment refunded but hold not released → reconciler.
- **DLQ** for failed notification jobs.
- **Circuit breaker** on PSP calls (e.g., Resilience4j patterns).
- **Webhook reconciliation**: PSP source-of-truth; nightly job reconciles unmatched payments.

## 16. Security

- JWT auth; refresh tokens via secure HTTPOnly cookie.
- PII (phone, email) encrypted at rest; PSP holds card data.
- Rate limit `POST /bookings/hold` (5 rps/user) to prevent scalping bots.
- CAPTCHA on hot shows.
- Anti-fraud: block bookings from disposable-email domains by config.

## 17. Extensibility

- New seat category → add row to `seat_categories`, no schema change.
- Group bookings → new `booking_type=GROUP` + child bookings.
- F&B → `add_on_orders` linked to booking.
- New region → swap pricing/tax strategies.
- New payment method → adapter behind `IPaymentGateway`.

## 18. Tradeoffs

| Decision | Alternative | Why |
|---|---|---|
| DB CAS for normal shows, Redis Redlock for hot shows | Redis everywhere | DB CAS has no extra dependency; Redis only when needed |
| 10-min hold | 5/15/20 min | Industry standard; balances UX and inventory churn |
| Per-show sharding | Per-city | Shows are smaller units; hotter cities don't unbalance |
| ShowSeat denormalization | Compute availability on the fly | Read-time computation kills performance at scale |
| Saga over 2PC | 2PC | PSP doesn't speak XA; saga is internet-friendly |

## 19. Interview Discussion

**Q: Two users tap the same seat?**
A: First commits the CAS update, second's `rowcount=0` → 409. Hold for 10 min; if not paid, released by TTL job.

**Q: Hot show, 50 K users hit "buy" simultaneously?**
A: Redis pre-check before DB to fail fast; queue-based admission (waiting room) at the edge; CDN-cached layout reads.

**Q: How do you prevent scalping bots?**
A: Rate limit per user + per device; CAPTCHA at hot shows; require account age > 24 h; flag suspicious IPs.

**Q: Payment succeeds but app crashes — does the user lose money?**
A: No. PSP `paymentIntent` is durable. On reconnect, app queries booking by idempotency key; reconciler ensures eventually-consistent ticket issuance.

**Q: What if hold expires mid-payment?**
A: Confirm step re-validates seats with `... WHERE status='HELD' AND held_by=$user`. If lost, refund automatically and surface a friendly error.

**Q: How would you A/B test surge pricing?**
A: Strategy pattern; route % of shows through `SurgePricingStrategy` flagged by experiment bucket.

**Q: Read-after-write inconsistency on layout?**
A: After write, invalidate Redis layout cache by show ID; reads fall through to DB on cache miss.

## 20. Evolution Roadmap

**v1** — single city, single cinema. Postgres only, no Redis. Hold by row update.
**v2** — multi-city, Redis layout cache, payment webhooks.
**v3** — promo engine, F&B, loyalty, dynamic pricing strategies.
**v4** — global scale: per-region shards, event-driven downstream, ML-powered seat recommendations.

## 21. Production Grade Code
See [`implementation-notes.md`](./implementation-notes.md).

## 22. Unit Tests

- Hold succeeds for available seats.
- Concurrent hold on same seat: exactly one wins.
- Hold expires after 10 min → seat becomes AVAILABLE.
- Payment success → booking CONFIRMED, ticket issued.
- Payment failure → seats released.
- Cancellation: within policy → refund; outside → reject.
- Idempotent POST /bookings/hold returns same response on retry.

## 23. Key Learnings

- The lock target is **show × seat**, not seat alone.
- DB-native CAS handles 99% of cases; Redis is an additive tool for tentpoles.
- Holds need TTL + a sweeper — never trust the client to release.
- Payments are async; the system is a saga, not a transaction.
- Read path dominates writes 100:1 — cache aggressively, invalidate precisely.

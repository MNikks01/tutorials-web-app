# Study Plan — 30 / 60 / 90 Day Tracks

Pick the track that matches your interview timeline. Each track allocates roughly 1.5–2 hours/day on weekdays and 4–5 hours on weekends.

## 30-Day Sprint (interview in ~4 weeks)

Goal: be conversational on all 10 problems, deep on 5.

| Day | Problem | Focus |
|-----|---------|-------|
| 1   | Parking Lot | Requirements → entities → class diagram |
| 2   | Parking Lot | Concurrency (slot allocation), API, TS code |
| 3   | Elevator | State machine, scheduling strategies |
| 4   | Elevator | Multi-elevator dispatch, code |
| 5   | Movie Booking | Seat locking, payment flow |
| 6   | Movie Booking | Distributed lock implementation, code |
| 7   | **Review + mock 1** | Whiteboard Parking Lot in 45 min |
| 8   | Splitwise | Graph model, debt simplification |
| 9   | Splitwise | Settlement algorithm, code |
| 10  | Shopping Cart | Pricing engine, discount strategy |
| 11  | Shopping Cart | Code + tests |
| 12  | Wallet | Double-entry ledger, idempotency |
| 13  | Wallet | Concurrency, code |
| 14  | **Review + mock 2** | Whiteboard Movie Booking |
| 15  | Meeting Scheduler | Interval trees, recurrence |
| 16  | Meeting Scheduler | Code |
| 17  | File System | Composite pattern, permissions |
| 18  | File System | Code |
| 19  | Ride Sharing | Geospatial (geohash, S2), matching |
| 20  | Ride Sharing | Driver state machine, code |
| 21  | **Review + mock 3** | Whiteboard Wallet |
| 22  | URL Shortener | Hashing, Base62, counter |
| 23  | URL Shortener | Caching strategy, code |
| 24  | Cross-cutting | Concurrency patterns across all 10 |
| 25  | Cross-cutting | API design conventions, idempotency |
| 26  | Cross-cutting | Database choice rationale |
| 27  | **Mock 4** | Random problem, partner mock |
| 28  | **Mock 5** | Hardest follow-ups |
| 29  | Review weak areas | (your call) |
| 30  | Rest + light review | Day before |

## 60-Day Plan (interview in ~2 months)

Same 10 problems, but split across two passes:
- **Days 1–30:** Surface pass — read README + class-diagram for all 10. Sketch each from memory on day 7, 14, 21, 30.
- **Days 31–60:** Depth pass — implement each problem fully in TS, write tests, run mock rounds (3/week).

Add these cross-cutting blocks:
- **Day 35:** Design Patterns deep-dive (Strategy, Factory, Observer, State, Command).
- **Day 40:** Concurrency deep-dive (optimistic vs. pessimistic, Redlock, idempotency keys).
- **Day 45:** Database deep-dive (when SQL beats NoSQL, sharding strategies).
- **Day 50:** API & Versioning deep-dive (REST vs. gRPC, idempotency, pagination).
- **Day 55:** Domain-Driven Design vocabulary for senior-level conversations.

## 90-Day Plan (long runway)

Three passes:
- **Days 1–30:** All 10 problems, surface-level. Goal: vocabulary fluency.
- **Days 31–60:** All 10 problems, implementation pass. Goal: working code + tests.
- **Days 61–90:** All 10 problems, follow-up pass. Goal: handle any interviewer pivot.

Add 2 extra topics per week from the master 50-problem list (this Phase 1 covers 10; the remaining 40 are good "stretch" practice once core 10 are solid):

- Weeks 1–4: Booking systems extensions (Hotel, Airline, Car Rental, Restaurant)
- Weeks 5–8: Commerce extensions (Order Mgmt, Coupons, Subscriptions, Inventory)
- Weeks 9–12: Text/Storage extensions (Text Editor, Google Docs, Dropbox, Log Storage)
- Weeks 9–12: Social/Media extensions (WhatsApp, Notification Service, YouTube)

## Daily Routine (any track)

| Block | Duration | Activity |
|-------|----------|----------|
| Warm-up | 15 min | Re-read previous day's class diagram |
| Deep work | 60–90 min | Today's problem (one section at a time) |
| Code | 30–45 min | Implement one component in TS |
| Recall | 15 min | Close laptop, explain the design aloud |

## Self-Assessment Rubric

After each problem you should be able to, in under 5 minutes each:

- Restate functional + non-functional requirements
- Draw the class diagram from memory
- Name 3 design patterns used and justify each
- Identify 2 concurrency hazards and your mitigation
- Give RPS / storage numbers with the math
- Cite 2 tradeoffs and the alternative you rejected

If you can't, that problem isn't ready.

## Mock Interview Cadence

| Track | Mocks |
|-------|-------|
| 30-day | 5 mocks (days 7, 14, 21, 27, 28) |
| 60-day | 10 mocks (every Sunday after day 30) |
| 90-day | 18 mocks (every 5 days after day 30) |

Use a peer, a paid platform (Pramp, interviewing.io, Exponent), or self-record with a timer.

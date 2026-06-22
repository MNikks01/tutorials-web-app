# Train Platform Management

> Companies: IRCTC, Trainline, SNCF, Deutsche Bahn. Tests inventory by route + seat type + date, time-windowed reservations.

## 1. Problem Statement

Plan train trips: search by origin/destination/date; reserve seats by class; handle waitlists (RAC, WL); pricing; cancellation; PNR generation similar to airline.

## 2. Requirements

### Functional
- Search routes (multi-leg routing if needed).
- Reserve seats by coach class.
- Waitlist management (RAC, WL).
- Auto-upgrade from waitlist.
- Tatkal (last-minute) windows.

### Non-Functional
- Tatkal opens at fixed time → concurrent rush.
- Booking p99 < 1s.

## 3. Capacity
See [`capacity-estimation.md`](./capacity-estimation.md).

## 4. Core Entities

- **Train** — number, schedule (stations, arrival, departure).
- **Route** — origin-to-destination segment.
- **Coach** — class (SL, 3AC, 2AC, 1AC).
- **Seat** — coach-relative.
- **Booking** — passengers, PNR.
- **Waitlist** — ordered queue with position.
- **TatkalWindow**.

## 5. Domain Model

Counter inventory per (train, journeyDate, class). Beyond capacity, push to waitlist; on cancellation, promote next in line.

Tatkal: separate quota; opens at T-1day fixed time; rate-limit + queue.

## 6. Class Diagram
See [`class-diagram.md`](./class-diagram.md).

## 7. Sequence Diagrams
See [`sequence-diagram.md`](./sequence-diagram.md).

## 8. State Diagram

Booking: BOOKED / RAC / WL / CONFIRMED / CANCELLED. RAC/WL → CONFIRMED on promotions.

## 9. API
See [`api-design.md`](./api-design.md).

## 10. Storage
See [`database-design.md`](./database-design.md).

## 11. Patterns
Strategy (allocation: lowest WL first, etc.), Observer (cancellation triggers promotion), Saga.

## 12. SOLID
Standard.

## 13. Concurrency
Counter CAS + waitlist append. Tatkal: token bucket per user per opening window.

## 14. Scalability
- Shard by train number + date.
- Tatkal opening — pre-warm cache; queue users.

## 15. Reliability
- Idempotent booking.
- Audit promotions.

## 16. Security
- KYC for tatkal abuse prevention.

## 17. Extensibility
- Multi-leg journeys.
- Dynamic pricing for premium trains.

## 18. Tradeoffs

| Decision | Alt | Why |
|---|---|---|
| Waitlist queue | Random allocation | Fairness |
| Tatkal separate quota | Same pool | Government policy |

## 19. Interview Discussion

**Q: How does waitlist work?**
A: FIFO. On cancellation, promote next. Different chains (general WL, ladies WL).

**Q: Tatkal flood?**
A: Pre-queue users; bot detection; rate limit.

## 20. Roadmap
v1 — single train, single class.
v2 — multi-class, waitlist.
v3 — tatkal, multi-leg.
v4 — dynamic pricing.

## 21. Code
See [`implementation-notes.md`](./implementation-notes.md).

## 22. Tests
- Booking decrements inventory.
- Past-capacity goes to WL with correct position.
- Cancel promotes WL #1 → CONFIRMED.

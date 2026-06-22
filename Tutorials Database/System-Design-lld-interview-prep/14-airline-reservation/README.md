# Airline Reservation System

> Companies: Amadeus, Sabre, Expedia, Booking, IndiGo. Tests inventory locking, fare classes, PNR lifecycle.

## 1. Problem Statement

Search flights, reserve seats, manage Passenger Name Records (PNRs), handle ancillaries (baggage, meals, upgrades), and integrate with airline rules (fare classes, restrictions).

**Constraints:** ~1M searches/day; thousands of concurrent bookings; no over-selling beyond authorized overbooking ratio; cross-airline interlining (out of scope for v1).

## 2. Requirement Gathering

### Functional
- Search by origin/destination/date/passengers.
- Pick fare class (Economy, Business, First) and itinerary.
- Hold seats for 15 min.
- Pay & confirm; receive PNR.
- Add ancillaries.
- Cancel / modify per fare rules.
- Check in.

### Non-Functional
- Search p99 < 500 ms.
- Booking idempotent.
- No double-seat assignment.
- Multi-region (latency to nearest hub).

### Extended
- Multi-leg / multi-airline itineraries (interlining).
- Loyalty (FFP) miles.
- Re-accommodation on disruptions.
- Seat preferences.

### Out of scope
- Airline operations (crew, fueling).
- Payment internals.

## 3. Capacity Estimation
See [`capacity-estimation.md`](./capacity-estimation.md).

## 4. Core Entities

| Entity | Purpose |
|---|---|
| **Airport** | IATA code, name, tz, country |
| **Flight** | (flightNumber, from, to, depAt, arrAt, aircraft) |
| **FlightInstance** | A flight on a specific date |
| **FareClass** | (code, name, refundable, changeable, baggageKg) |
| **Inventory** | (flightInstanceId, fareClass) → available count |
| **Seat** | (flightInstanceId, row, col, class) |
| **PNR** | Booking record (passengers, segments, status) |
| **Passenger** | Name, DOB, doc |
| **Ancillary** | Baggage, meal, lounge, upgrade |
| **FareRule** | Cancellation/change fees |

## 5. Domain Model

- **PNR** is the aggregate; contains one or more **segments** (flights), one or more **passengers**, optional ancillaries.
- **Inventory** is per `(flightInstance, fareClass)` — a counter decremented atomically per seat sold.
- **Seat map** assigns specific seats when chosen (most carriers).
- **Hold** mirrors movie-booking: counter decrement reserved with TTL until payment.
- **Fare rules** define refund/change penalties.

## 6. UML Class Diagram
See [`class-diagram.md`](./class-diagram.md).

## 7. Sequence Diagrams
See [`sequence-diagram.md`](./sequence-diagram.md).

## 8. State Diagram

PNR:
```mermaid
stateDiagram-v2
    [*] --> HOLD
    HOLD --> CONFIRMED: paymentSucceeded
    HOLD --> EXPIRED: timeout
    CONFIRMED --> CHECKED_IN: checkin
    CONFIRMED --> CANCELLED: per fare rules
    CHECKED_IN --> BOARDED
    BOARDED --> FLOWN
    CANCELLED --> [*]
    FLOWN --> [*]
```

## 9. API Design
See [`api-design.md`](./api-design.md).

## 10. Database Design
See [`database-design.md`](./database-design.md).

## 11. Design Patterns

| Pattern | Where |
|---|---|
| **Strategy** | Pricing (revenue management), Refund policy, Seat assignment |
| **Factory** | PNR builder; Segment from flight + class |
| **State** | PNR + segment lifecycle |
| **Saga** | Hold → Pay → Confirm → Ticket |
| **Observer** | Notifications on schedule change |
| **Decorator** | Ancillaries on top of base fare |
| **Composite** | Itinerary = segments + passengers |

## 12. SOLID
Standard. Pricing pipelines mirror Shopping Cart's structure.

## 13. Concurrency
- Inventory counter CAS: `UPDATE inventory SET available = available - $1 WHERE id = $2 AND available >= $1`.
- Seat-level lock: `UPDATE seats SET pnr = $1 WHERE id = $2 AND pnr IS NULL`.
- Overbooking allowed up to threshold; check `available + overbookingBuffer >= qty`.

## 14. Scalability
- Read-heavy (searches >> bookings). Cache fare/availability per (origin, dest, date) with 1-min TTL.
- Search served by ElasticSearch or specialized engine (offline indexed).
- Booking is per-PNR; shard by PNR id.
- Inventory shard by flight instance.

## 15. Reliability
- Idempotency on book.
- Saga compensation on payment failure.
- Disrupt handling (cancel/delay): mass re-accommodation job emits events to PNRs.

## 16. Security
- PCI: PSP holds card data.
- Passport info encrypted at rest (envelope KMS).
- PII redaction in logs.

## 17. Extensibility
- New ancillaries → new types in `Ancillary`.
- Interlining → add `MarketingAirline` vs `OperatingAirline` to segment.
- NDC (New Distribution Capability) support → adapter.

## 18. Tradeoffs

| Decision | Alt | Why |
|---|---|---|
| Counter + seat-map hybrid | One model | Class counter handles overbooking; seat map handles seat-pick UX |
| 15-min hold | 5/30 min | Industry norm |
| Overbooking allowed | Strict no-oversell | Revenue mgmt; controlled by buffer |

## 19. Interview Discussion

**Q: Why both counter and seat map?**
A: Counter controls how many can be sold (with overbooking). Seat map assigns specific seats post-sale. Decoupled responsibilities.

**Q: How do you handle a flight cancellation?**
A: Mark flight CANCELLED. Iterate PNRs touching the flight; trigger re-accommodation saga: offer next flight, refund, or rebook.

**Q: How does overbooking work?**
A: Inventory.available is the **bookable count** = capacity × (1 + buffer). Buffer set by revenue team. If everyone shows up, denied boarding policy kicks in.

**Q: Fare rules and refunds?**
A: Each fare class has a rules table: cancel before X hours → 100%; between X and Y → 50%; after Y → 0%. Applied at refund time.

**Q: Multi-leg itineraries?**
A: PNR has multiple segments; each segment is independent inventory. Failing one segment fails the booking.

## 20. Evolution Roadmap

**v1** — single airline, single-leg, fixed fares.
**v2** — dynamic pricing, ancillaries, fare classes.
**v3** — interlining, code-share, FFP.
**v4** — global multi-currency, NDC, ML re-accommodation.

## 21. Production Code
See [`implementation-notes.md`](./implementation-notes.md).

## 22. Tests
- Book reduces inventory exactly once.
- Concurrent bookings of last seat → one wins.
- Hold expires → inventory restored.
- Cancel within window → full refund.
- Multi-leg failure rolls back all legs.

## 23. Key Learnings

- Airline = movie booking + inventory + fare rules + overbooking.
- Counter-based inventory beats per-seat lock for throughput at search time.
- Saga is the right primitive for multi-step booking.
- Re-accommodation on disruptions is its own subsystem — design for it.

# Parking Lot

> Companies: Amazon, Google, Microsoft, Uber, Atlassian. The canonical "first LLD" — used as a warm-up at every senior level.

## 1. Problem Statement

Design a multi-floor parking lot system that supports multiple vehicle types, ticket-based entry/exit, payment on exit, and real-time spot availability. The system runs at a single physical lot with multiple entry/exit gates.

**Hard requirements:** issue a ticket on entry, find a valid spot for the vehicle type, accept payment on exit, prevent two vehicles from being assigned the same spot.

**Constraints:**
- Up to 10 floors, 500 spots/floor.
- Spot types: Motorcycle, Compact, Large, Electric (with charger).
- Multiple entry and exit gates concurrently.
- Pricing: per-hour, varies by spot type, with a minimum charge.

**Assumptions:**
- Each vehicle has a license plate (unique identifier).
- Payments succeed (failed payments are a Wallet problem, not a Parking Lot problem).
- Lot is single-tenant (one operator).

## 2. Requirement Gathering

### Functional Requirements
- Issue a ticket when a vehicle enters.
- Assign exactly one available spot compatible with the vehicle type.
- Compute the fee on exit based on duration and spot type.
- Accept payment (cash, card, UPI).
- Release the spot after payment.
- Display real-time spot availability per floor and per type.

### Non-Functional Requirements
- Spot allocation must be **race-free** — no double-booking.
- Spot allocation latency < 100 ms at p99.
- 99.9% availability.
- Support 50 concurrent gate operations.

### Extended Requirements
- Reserved spots (handicapped, EV charging).
- Monthly pass holders.
- Lost ticket handling (flat penalty fee).
- Multiple pricing tiers (weekday/weekend, peak/off-peak).

### Out of Scope
- ANPR (license plate recognition) hardware integration.
- Multi-lot federation (chain of parking lots).
- Loyalty programs.

## 3. Capacity Estimation
See [`capacity-estimation.md`](./capacity-estimation.md).

## 4. Core Entities

| Entity | Purpose | Key attributes |
|--------|---------|---------------|
| **ParkingLot** | Aggregate root, owns floors + gates | id, name, address, floors[] |
| **ParkingFloor** | Physical floor | floorNumber, spots[] |
| **ParkingSpot** | One parkable unit | spotId, spotType, isAvailable, vehicle? |
| **Vehicle** | Customer's vehicle | licensePlate, vehicleType |
| **Ticket** | Issued on entry, redeemed on exit | ticketId, vehicle, spot, entryAt, exitAt? |
| **Gate** | Entry or exit point | gateId, gateType (IN/OUT) |
| **PricingStrategy** | Computes fee from a ticket | computeFee(ticket): Money |
| **SpotAllocationStrategy** | Finds an available spot | findSpot(vehicleType): Spot |
| **Payment** | Represents settled payment | paymentId, ticketId, amount, method |
| **DisplayBoard** | Real-time availability view | render() |

## 5. Domain Model

The aggregate root is `ParkingLot`. Floors and spots are owned by the lot; tickets are issued by entry gates and consumed by exit gates. The lot publishes spot availability change events that the `DisplayBoard` subscribes to (Observer pattern).

Spot allocation is encapsulated in a `SpotAllocationStrategy` so the lot can swap "first-available" for "nearest-to-entry" without changing the lot itself.

Pricing is encapsulated in a `PricingStrategy` — flat hourly is the v1 default; weekday/weekend or surge pricing plug in at v2.

## 6. UML Class Diagram
See [`class-diagram.md`](./class-diagram.md).

## 7. Sequence Diagrams
See [`sequence-diagram.md`](./sequence-diagram.md).

## 8. State Diagram

```mermaid
stateDiagram-v2
    [*] --> AVAILABLE
    AVAILABLE --> RESERVED: allocateSpot()
    RESERVED --> OCCUPIED: confirmEntry()
    RESERVED --> AVAILABLE: timeoutOrCancel()
    OCCUPIED --> AVAILABLE: releaseSpot()
```

A spot is `RESERVED` between gate allocation and the vehicle physically entering — this protects against a second concurrent allocator picking the same spot while the first is mid-flight.

```mermaid
stateDiagram-v2
    [*] --> ACTIVE
    ACTIVE --> PAID: pay()
    ACTIVE --> LOST: reportLost()
    LOST --> PAID: payLostPenalty()
    PAID --> [*]
```

## 9. API Design
See [`api-design.md`](./api-design.md).

## 10. Database Design
See [`database-design.md`](./database-design.md).

## 11. Design Patterns Used

| Pattern | Where | Why |
|---|---|---|
| **Strategy** | `SpotAllocationStrategy`, `PricingStrategy` | Swap allocation/pricing rules without modifying the lot. |
| **Factory** | `SpotFactory`, `VehicleFactory` | Centralize creation; future spot types added in one place. |
| **Singleton** | `ParkingLot` (per process) | One in-memory aggregate per running gate cluster. Use with care — distributed deploys need a DB-backed singleton. |
| **Observer** | `DisplayBoard` subscribes to spot availability changes | Decouple read view from write path. |
| **State** | `Ticket` lifecycle | Avoid `if/else` chains over status. |
| **Command** | Gate operations (`EntryCommand`, `ExitCommand`) | Future-proof for queued operations and audit. |
| **Facade** | `ParkingLotService` | Hide the lot/floor/spot details behind one entry point for controllers. |

### Tradeoffs

- **Singleton ParkingLot** is fine for a single-process simulator but breaks in a horizontally scaled deploy. The real-world fix: persist state in Postgres / Redis and treat the in-memory `ParkingLot` as a cache.
- **Strategy** adds a class per algorithm; for two algorithms it's overkill, but interviewers reward demonstrating the pattern.

## 12. SOLID Principles

- **S**ingle Responsibility — `PricingStrategy` only prices; `SpotAllocationStrategy` only allocates; `Ticket` only holds state.
- **O**pen/Closed — New spot types (`HandicappedSpot`) are added by extending the `ParkingSpot` abstract class, not modifying it.
- **L**iskov — Any `SpotAllocationStrategy` substitution must still return an available spot or null; no surprise exceptions.
- **I**nterface Segregation — `IEntryGate` exposes only `issueTicket`; `IExitGate` exposes only `processExit`. Gates don't share a fat interface.
- **D**ependency Inversion — `ParkingLotService` depends on the `IPricingStrategy` interface, not on a concrete `FlatHourlyPricing` class.

## 13. Concurrency Handling

**The hazard:** two entry gates allocate the same spot.

Single-process solution (in-memory):
- Wrap `findAndReserveSpot()` in a per-floor mutex, or use atomic `compareAndSet` on the spot's `isAvailable` flag.

Multi-process solution (production):
- **Optimistic:** `UPDATE spots SET status='RESERVED' WHERE id=? AND status='AVAILABLE'`; if rowcount is 0, retry with another spot.
- **Pessimistic:** `SELECT ... FOR UPDATE SKIP LOCKED` on the candidate spots, then update.
- **Redis-backed:** `SET spot:{id}:lock <ticketId> NX EX 30` reserves the spot for 30 s; the gate then confirms or the lock auto-expires.

Recommended: optimistic locking via a `status` column with a CAS update. Adds zero contention and is trivially correct.

**Reservation timeout:** if a spot stays `RESERVED` for > 60 s without `confirmEntry`, a background job flips it back to `AVAILABLE`. This rescues spots when an entry gate crashes mid-allocation.

## 14. Scalability Considerations

- **Vertical scaling first.** A 5000-spot lot has at most a few hundred allocations/minute — single Postgres node handles it.
- **Horizontal:** if you operate hundreds of lots, shard by `lotId`. Cross-lot queries (e.g., "show me empty lots near me") go through an OLAP read replica.
- **Caching:** spot counts per floor change frequently but reads dominate (the display board hits them every 2 s). Cache aggregate counts in Redis; invalidate on every spot status change.
- **Display board:** push updates via Server-Sent Events or WebSocket from a notification topic.

## 15. Reliability

- **Idempotency:** entry gates must pass an `Idempotency-Key` header so retries don't issue duplicate tickets.
- **Reservation timeout** (see Concurrency) protects against gate crashes.
- **Payment reconciliation:** payments are confirmed by webhook from the PSP; until confirmation arrives, the ticket is `PAYMENT_PENDING`, not `PAID`. A reconciler sweeps stuck tickets every 5 min.

## 16. Security

- Mutating endpoints (`/tickets`, `/payments`) require gate API keys, not user auth.
- Customer-facing endpoints (lookup ticket, view receipt) require the `ticketId` + license plate as a soft secret.
- All payment data goes through the PSP — no card data ever stored.

## 17. Extensibility

| Future requirement | How to add it |
|---|---|
| New vehicle type (e.g., truck) | Add enum value + `SpotType.LARGE_PLUS`; register in `VehicleFactory`. |
| Surge pricing | New `SurgePricingStrategy` implementing `IPricingStrategy`. |
| Reservation in advance | New `ReservedSpotState` + a `/reservations` API. |
| Multi-lot federation | Promote `ParkingLot` from singleton to repository-backed; add `LotId` everywhere. |
| Loyalty discounts | Decorator over `PricingStrategy`: `LoyaltyDiscountPricing(base)`. |

## 18. Tradeoffs

| Decision | Alternative | Why we chose this |
|---|---|---|
| Distributed lock via DB CAS | Redis Redlock | Lock duration is millisecond-scale; Redis adds an operational dependency. CAS is "free" with the DB you already have. |
| `Ticket` holds reference to `Spot` | `Ticket` holds spot ID and re-fetches | Reference simplifies object graph in-process; ID-only is friendlier for serialization. We use reference in-process, ID in transit (DTO). |
| Pricing by hour, rounded up | Pricing by minute | Industry norm; simpler explanation; avoids penny-counting bugs. |
| Spot has `isAvailable` flag | Separate `Reservation` entity | Flag suffices for this domain. Once you add advance booking, promote to a `Reservation` table. |

## 19. Interview Discussion

**Q: How do you prevent two cars from getting the same spot?**
A: CAS update on the spot row, or `SELECT ... FOR UPDATE SKIP LOCKED`. Reservation has a TTL so a crashed gate doesn't pin the spot.

**Q: How do you scale the display board to thousands of viewers?**
A: Don't poll. Push via SSE/WebSocket. The write path emits a `SpotAvailabilityChanged` event into a Pub/Sub topic; viewers subscribe.

**Q: What if Postgres is the bottleneck?**
A: Shard by lot. Each lot is a closed system; no cross-lot transactions exist.

**Q: How do you handle a lost ticket?**
A: License plate is the secondary key. Operator looks up the active ticket by plate, charges a flat lost-ticket penalty, releases the spot.

**Q: Why not use Redis Redlock?**
A: We could, but DB-native CAS is one fewer service to operate and is sufficient for this load profile.

**Q: How would you A/B test a new pricing strategy?**
A: Strategy pattern makes it trivial. A `PricingExperimentRouter` selects `OldPricing` or `NewPricing` based on lot id or experiment bucket.

## 20. Evolution Roadmap

**v1 — single lot, in-memory.** ParkingLot singleton, in-process mutex, flat hourly pricing.
**v2 — persistence.** Postgres-backed spots/tickets; CAS-based allocation; Redis cache for display board.
**v3 — multi-lot.** Multi-tenant schema; per-lot sharding; pricing experiments; surge pricing.
**v4 — connected lot.** ANPR cameras replace manual ticket scan; mobile reservations; subscriptions.

## 21. Production Grade Code
See [`implementation-notes.md`](./implementation-notes.md).

## 22. Unit Tests

See [`implementation-notes.md`](./implementation-notes.md) for the test list. Highlights:
- `issueTicket` returns a ticket with a valid spot for each vehicle type.
- Two concurrent `issueTicket` calls on a 1-spot lot — exactly one succeeds.
- `processExit` computes the correct fee for boundary durations (0 min, 59 min, exactly 1 h, 1 h + 1 s).
- `processExit` for a `LOST` ticket charges the penalty.
- Reservation expires after the TTL.

## 23. Key Learnings

- Parking Lot is really a **resource allocation** problem with a thin business veneer — the hard part is concurrency.
- Strategy + Factory are interviewer-favorite patterns here; demonstrate them even if v1 doesn't strictly need them.
- The "reserved" intermediate state between available and occupied is the single most important detail to surface.
- Don't overcomplicate v1. Build the minimum, then verbally walk through how each section evolves.

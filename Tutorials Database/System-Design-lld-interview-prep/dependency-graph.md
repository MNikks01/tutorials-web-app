# Dependency Graph — Recommended Learning Order

Problems are listed in dependency order: each problem builds on concepts from problems above it. You **can** skip around, but learning in this order minimizes re-explaining the same pattern.

## Visual Dependency Graph

```mermaid
graph TD
    PL[01. Parking Lot<br/>Foundation: entities, Strategy, Factory]
    EL[02. Elevator System<br/>+ State machine, scheduling]
    MB[03. Movie Booking<br/>+ Seat locking, payments, distributed locks]
    SP[04. Splitwise<br/>+ Graph modeling, algorithms]
    SC[05. Shopping Cart<br/>+ Pricing engine, discount strategy]
    WL[06. Wallet System<br/>+ Double-entry ledger, idempotency]
    MR[07. Meeting Scheduler<br/>+ Interval trees, recurrence]
    FS[08. File System<br/>+ Composite, permissions, tree traversal]
    RS[09. Ride Sharing<br/>+ Geospatial, matching, multi-actor state]
    US[10. URL Shortener<br/>+ Hashing, Base62, counter, caching]

    PL --> EL
    PL --> MB
    PL --> SC
    EL --> MR
    MB --> WL
    SC --> WL
    SC --> US
    WL --> RS
    MB --> RS
    FS --> RS
    PL --> FS

    classDef foundation fill:#dbeafe,stroke:#1e40af,color:#1e3a8a
    classDef intermediate fill:#dcfce7,stroke:#166534,color:#14532d
    classDef advanced fill:#fee2e2,stroke:#991b1b,color:#7f1d1d
    class PL,EL foundation
    class MB,SP,SC,MR,FS,US intermediate
    class WL,RS advanced
```

## Why This Order

### Foundation (problems 1–2)

**Parking Lot** is the canonical "first LLD". It introduces:
- Entity modeling (Vehicle, Spot, Ticket)
- Strategy pattern (different allocation strategies)
- Factory pattern (Spot creation by type)
- Single-process concurrency (slot reservation)

**Elevator** extends that with:
- State machines (IDLE → MOVING_UP → STOPPED)
- Scheduling (LOOK / SCAN algorithms)
- Multi-instance coordination (later: multi-elevator dispatch)

### Intermediate (problems 3–8)

**Movie Booking** introduces the FAANG-critical concept of **distributed locking** for seat reservation. This is the first problem where two users compete for the same resource across HTTP requests.

**Splitwise** is the "graph algorithm" interview. Debt simplification via min-cash-flow is its standout question.

**Shopping Cart + Wallet** are payment-adjacent and pair naturally:
- Cart introduces pricing pipelines and discount strategy
- Wallet introduces ledger correctness, ACID, idempotency keys

**Meeting Scheduler** revisits the interval problem from Elevator but at the data-structure level (interval tree, segment tree).

**File System** introduces the Composite pattern and recursive tree traversal — foundation for hierarchical permissions, which later appears in Ride Sharing's geo-region permissions and many other systems.

### Advanced (problems 9–10)

**Ride Sharing (Uber)** combines almost everything:
- Geospatial indexing (Quadtree, S2, geohash)
- Multi-actor state machines (rider + driver)
- Matching algorithms
- Payment (reuses Wallet patterns)
- Real-time pricing (reuses Shopping Cart patterns)

**URL Shortener** is intentionally last as a "palate cleanser". The OOP surface is small but it forces depth on hashing, base conversion, counter generation, and caching — all sharper after eight prior problems.

## Concept-to-Problem Matrix

| Concept | Where introduced | Reinforced in |
|---|---|---|
| Strategy pattern | Parking Lot | Elevator, Shopping Cart, Ride Sharing |
| Factory pattern | Parking Lot | Movie Booking, File System |
| State machine | Elevator | Movie Booking, Wallet, Ride Sharing |
| Observer pattern | Elevator | Movie Booking, Notification flows |
| Distributed lock | Movie Booking | Wallet, Inventory, Ride Sharing |
| Idempotency key | Wallet | Movie Booking, Ride Sharing |
| Composite pattern | File System | (Standalone) |
| Pricing/Discount engine | Shopping Cart | Ride Sharing surge pricing |
| Graph algorithms | Splitwise | (Ride Sharing routing — light) |
| Interval tree | Meeting Scheduler | Elevator (lighter) |
| Geospatial index | Ride Sharing | (Standalone) |
| Base62 / counter ID | URL Shortener | (Standalone) |
| ACID ledger | Wallet | Shopping Cart payment, Ride Sharing |

## If You Have Limited Time

| Time available | Must-do problems | Skip |
|---|---|---|
| 1 week | 01, 03, 06 | Everything else |
| 2 weeks | 01, 02, 03, 06, 09 | 04, 05, 07, 08, 10 |
| 3 weeks | All 10 surface-only | — |
| 4+ weeks | All 10 with depth | — |

The "must-do" list prioritizes interviewer favorites: Parking Lot is the warm-up everyone uses; Movie Booking tests distributed concurrency; Wallet tests data correctness; Ride Sharing is the senior-engineer signature problem.

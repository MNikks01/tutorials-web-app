# Ride Sharing System (Uber / Ola / Lyft)

> Companies: Uber, Lyft, Ola, Bolt, Grab. The senior-engineer signature LLD — combines geospatial indexing, matching, state machines, and payments.

## 1. Problem Statement

Design a system where riders request rides and drivers nearby get matched. Drivers go online/offline; rides have a lifecycle (REQUESTED → MATCHED → ARRIVED → IN_RIDE → COMPLETED). System computes fare with surge, processes payment, and updates ratings.

**Constraints:** 1 M concurrent online drivers; 100 K rides started per minute at peak; matching latency p99 < 3 s.
**Assumptions:** GPS pings every ~4 s; routing/ETA via external service; payment via Wallet (already designed).

## 2. Requirement Gathering

### Functional
- Driver app: go online/offline, accept/reject ride, update location.
- Rider app: estimate fare, request ride, see matched driver + ETA, cancel.
- Matching: find best driver for a request.
- Lifecycle transitions with strong invariants.
- Pricing: base + per-km + per-min + surge.
- Payment on completion.
- Ratings for both sides.
- Receipts.

### Non-Functional
- Match p99 < 3 s.
- Location ingestion p99 < 50 ms.
- Driver state correctness (no double-assignment).
- 99.99% uptime in core regions.

### Extended
- Ride pooling (UberX Share).
- Schedule a ride.
- Fraud detection (fake routes, surge gaming).
- Driver incentives.
- ETA prediction with ML.

### Out of Scope
- Routing engine internals.
- Payment processing internals (covered in Wallet).

## 3. Capacity Estimation
See [`capacity-estimation.md`](./capacity-estimation.md).

## 4. Core Entities

| Entity | Purpose |
|---|---|
| **Rider** | User requesting rides |
| **Driver** | User providing rides |
| **Vehicle** | Driver's car (type, capacity, plate) |
| **Location** | Lat/Lng + timestamp + heading |
| **RideRequest** | Pickup/drop, vehicle type, fare estimate, scheduledAt? |
| **Ride** | Lifecycle envelope: REQUESTED → MATCHED → ... → COMPLETED |
| **MatchingService** | Picks best driver |
| **GeoIndex** | Spatial index for online drivers |
| **PricingEngine** | Computes fare (base + per-km + per-min + surge) |
| **SurgeService** | Computes surge by region/time |
| **Payment** | Settlement via Wallet |
| **Rating** | Bidirectional rating |

## 5. Domain Model

The system is a set of concurrent state machines: drivers have a state (`OFFLINE | ONLINE_IDLE | EN_ROUTE_TO_PICKUP | EN_ROUTE_TO_DROP`); rides have their own.

Matching uses a **geospatial index** of online idle drivers (geohash, S2 cells, or Quadtree). A request enters the system at the rider's pickup cell; the matcher gathers nearby drivers, ranks by ETA + rating + last activity, offers to the top driver. On accept → Ride.

**Driver state and ride state must remain consistent**: a single distributed locking key per driver prevents double-assignment.

## 6. UML Class Diagram
See [`class-diagram.md`](./class-diagram.md).

## 7. Sequence Diagrams
See [`sequence-diagram.md`](./sequence-diagram.md).

## 8. State Diagram

### Driver
```mermaid
stateDiagram-v2
    [*] --> OFFLINE
    OFFLINE --> ONLINE_IDLE: goOnline
    ONLINE_IDLE --> EN_ROUTE_TO_PICKUP: offerAccepted
    EN_ROUTE_TO_PICKUP --> AT_PICKUP: nearPickupLocation
    AT_PICKUP --> EN_ROUTE_TO_DROP: rideStarted
    EN_ROUTE_TO_DROP --> ONLINE_IDLE: rideCompleted
    ONLINE_IDLE --> OFFLINE: goOffline
    EN_ROUTE_TO_PICKUP --> ONLINE_IDLE: rideCancelled
```

### Ride
```mermaid
stateDiagram-v2
    [*] --> REQUESTED
    REQUESTED --> MATCHED: driverAccepted
    REQUESTED --> CANCELLED: timeout / riderCancel
    MATCHED --> ARRIVED: driver at pickup
    ARRIVED --> IN_RIDE: rideStarted
    IN_RIDE --> COMPLETED: rideEnded
    MATCHED --> CANCELLED: anyParty
    ARRIVED --> CANCELLED: rider
    COMPLETED --> [*]
    CANCELLED --> [*]
```

## 9. API Design
See [`api-design.md`](./api-design.md).

## 10. Database Design
See [`database-design.md`](./database-design.md).

## 11. Design Patterns Used

| Pattern | Where | Why |
|---|---|---|
| **State** | Driver + Ride lifecycles | Enforce valid transitions. |
| **Strategy** | `IMatchingStrategy` (nearest / batched / ML), `IPricingStrategy`, `ISurgeStrategy` | Pluggable. |
| **Observer** | Location updates → matchers/anti-fraud subscribed | Decouple. |
| **Factory** | `RideFactory.fromRequest` | Build complex ride object. |
| **Saga** | Match → assign → confirm → ride flow | Multi-step with compensation. |
| **Singleton** | `GeoIndex` per region | One per region, replicated. |
| **Adapter** | `IRoutingProvider` (Google/HERE/internal) | Abstract external routing API. |
| **Decorator** | `SurgePricingDecorator(base)` | Apply surge over base price. |

## 12. SOLID

- **SRP**: `Matcher` matches, `Pricer` prices, `LocationIndex` indexes.
- **OCP**: new matchers / pricers as new strategies.
- **LSP**: `IMatchingStrategy.find(request) → Driver | null`.
- **ISP**: `ILocationWrite` for ingestion, `ILocationQuery` for matchers.
- **DIP**: services depend on interfaces.

## 13. Concurrency Handling

**The hazard:** two rides try to assign the same driver.

**Solution:**
1. **Per-driver Redis lock**: `SET driver:{id}:lock <rideId> NX EX 30`. Only the holder may offer.
2. **CAS on driver state**: `UPDATE drivers SET state='EN_ROUTE_TO_PICKUP', current_ride=$1, version=version+1 WHERE id=$2 AND state='ONLINE_IDLE'`.
3. **Idempotency** on ride creation via `Idempotency-Key`.
4. **State machine guards**: invalid transitions are rejected.

For location updates, conflict is irrelevant — last write wins, monotonic timestamps gate.

## 14. Scalability

- **Geo-shard** by region (city/H3-cell). Each region runs its own matcher.
- **Location ingestion** at edge — write to per-region Kafka topic; consumer updates Redis geo set + persistence.
- **Hot path stays in Redis**: GEO commands or H3 + sorted set.
- **Matching** is read-heavy: Redis GEOSEARCH returns nearby drivers in O(log N + k).
- **Rides + ledger** in Postgres, sharded by region.
- **Events** via Kafka for ride state transitions; downstream: analytics, surge re-compute, fraud, notifications.

## 15. Reliability

- Driver heartbeat every 4 s; missed 3 → mark stale, remove from index.
- Rider cancellation grace + driver compensation policy.
- Idempotent ride creation.
- Saga for ride lifecycle; compensations for cancel.
- Outbox for events.
- Cross-region failover: secondary region takes over with cold cache.

## 16. Security

- OAuth/JWT.
- Driver and rider identities verified at signup (KYC).
- Location data PII — encrypted at rest, retention limited.
- Anti-fraud: GPS spoof detection (impossible jumps, simulator signatures).
- Rate limit ride requests per rider to prevent abuse.

## 17. Extensibility

- New matching algorithm → new `IMatchingStrategy`.
- Pool rides → `PoolMatchingStrategy` groups co-route requests.
- Schedule → `ScheduledRideService` with cron-triggered match.
- New vehicle types → enum + per-type matchers.
- Multi-modal (bike + cab) → vehicle-class strategies.

## 18. Tradeoffs

| Decision | Alternative | Why |
|---|---|---|
| Geo-shard by region | Single global index | Locality of reference; latency; blast radius |
| Redis GEO commands | DB PostGIS | Sub-ms reads; only online drivers stored |
| Driver-side accept (offer-then-confirm) | Auto-assign | UX expectation; reduces forced rejections |
| Per-driver Redis lock | DB-only CAS | Lower contention; Redis already in hot path |
| Pricing on-the-fly | Pre-computed quotes | Surge changes minute-by-minute |
| Saga over 2PC | XA across PSPs/services | Distributed-only-option |

## 19. Interview Discussion

**Q: How do you find the closest driver?**
A: Maintain a Redis GEO set per region. `GEOSEARCH FROMLONLAT lon lat BYRADIUS 5 km` returns nearby online drivers; rank by ETA = haversine / 30 km/h, top driver rating; offer to first; if rejected, second; …

**Q: How do you prevent assigning a driver to two rides?**
A: Per-driver Redis lock + DB CAS on driver state. First acquires, second loses.

**Q: How do you scale location updates from 1M drivers?**
A: Edge ingestion → regional Kafka → consumer updates per-region Redis geo set + Postgres (sampled). Don't write every ping to PG — sample 1-in-N or write only on state changes.

**Q: How does surge work?**
A: SurgeService computes per-cell multiplier as (demand / supply). Updated every 60 s. Decorates the base price.

**Q: What if the matched driver doesn't move?**
A: Driver state monitor: if no movement for X minutes, system can re-offer to next driver and compensate the original.

**Q: How would you do ride pooling?**
A: PoolMatcher groups requests with overlapping routes within time window. Online drivers see a chain of pickups + drops. Pricing splits across riders.

**Q: How do you maintain consistency across services?**
A: Sagas + event sourcing for ride lifecycle. Each service is idempotent; events are durable in Kafka; replay reconstructs state.

## 20. Evolution Roadmap

**v1** — single city, single vehicle type, nearest-driver, base pricing.
**v2** — multi-city, multi-vehicle, surge, ratings, payments.
**v3** — pool rides, scheduled rides, fraud detection, ML-ETA.
**v4** — multi-region, global identity, predictive dispatch.

## 21. Production Grade Code
See [`implementation-notes.md`](./implementation-notes.md).

## 22. Unit Tests

- Match: returns nearest available driver.
- Match: skips OFFLINE / EN_ROUTE drivers.
- Concurrent rides for same driver → exactly one wins.
- Driver state transitions follow allowed graph.
- Cancellation refunds appropriately.
- Surge multiplier applied.
- Idempotent ride creation.
- Heartbeat loss removes driver from index.

## 23. Key Learnings

- **Geospatial index** is the centerpiece. Redis GEO + per-region shards.
- **State machines** for both driver and ride keep correctness verifiable.
- **Distributed locking** prevents double-assignment.
- **Saga** for ride lifecycle; event-driven downstream.
- **Edge ingestion** for location pings — never hit central DB on every ping.
- Pricing decisions composed via Strategy + Decorator (surge over base).

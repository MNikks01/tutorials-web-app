# Food Delivery System (Swiggy/Zomato/DoorDash)

> Companies: DoorDash, Uber Eats, Swiggy, Zomato, Deliveroo. Combines restaurant ordering, ride-sharing-style dispatch, and last-mile tracking.

## 1. Problem Statement

Customer orders food from a restaurant via app; the platform matches a delivery partner near restaurant; partner picks up and delivers; customer tracks live. Platform takes a commission; restaurant prepares.

## 2. Requirement Gathering

### Functional
- Browse restaurants by location.
- Order food (cart + checkout).
- Restaurant accepts/rejects.
- Auto-match delivery partner.
- Real-time tracking (rider → restaurant → customer).
- Rating + tips.

### Non-Functional
- Match p99 < 5 s.
- Tracking updates ≤ 5 s lag.
- 99.99% uptime in metro regions.

### Extended
- Pool / batch orders (multi-pickup).
- Scheduled orders.
- Subscription (free delivery).

### Out of scope
- Restaurant POS (covered in 19).
- Payment internals (Wallet).

## 3. Capacity Estimation
See [`capacity-estimation.md`](./capacity-estimation.md).

## 4. Core Entities

| Entity | Purpose |
|---|---|
| **Customer** | Orderer |
| **Restaurant** | Seller |
| **DeliveryPartner** | Rider (state: OFFLINE/IDLE/EN_ROUTE_TO_RESTAURANT/AT_RESTAURANT/EN_ROUTE_TO_CUSTOMER) |
| **Order** | Reuses Order schema + delivery fields |
| **DeliveryJob** | The dispatch envelope: links order ↔ partner |
| **GeoIndex** | Online partners by region |
| **MatchingService** | Picks best partner |
| **Pricing** | Item subtotal + tax + delivery fee + tip + platform fee + surge |

## 5. Domain Model

Combines #09 (Ride Sharing) for partner matching and #17 (Order Mgmt) for the food order. The **DeliveryJob** is the connective tissue.

Order lifecycle: `PLACED → RESTAURANT_ACCEPTED → PREPARING → READY → PICKED_UP → IN_TRANSIT → DELIVERED`.

Partner state machine mirrors ride-sharing's but with restaurant + customer endpoints.

## 6. UML Class Diagram
See [`class-diagram.md`](./class-diagram.md).

## 7. Sequence Diagrams
See [`sequence-diagram.md`](./sequence-diagram.md).

## 8. State Diagrams

DeliveryJob:
```mermaid
stateDiagram-v2
    [*] --> SEARCHING
    SEARCHING --> ASSIGNED
    ASSIGNED --> EN_ROUTE_TO_RESTAURANT
    EN_ROUTE_TO_RESTAURANT --> AT_RESTAURANT
    AT_RESTAURANT --> PICKED_UP
    PICKED_UP --> EN_ROUTE_TO_CUSTOMER
    EN_ROUTE_TO_CUSTOMER --> DELIVERED
    SEARCHING --> CANCELLED
```

## 9. API Design
See [`api-design.md`](./api-design.md).

## 10. Database Design
See [`database-design.md`](./database-design.md).

## 11. Design Patterns

| Pattern | Where |
|---|---|
| **Strategy** | Matching (nearest, batched), Pricing (surge), Routing |
| **State** | DeliveryJob + Partner |
| **Saga** | Order + Payment + Match + Delivery |
| **Observer** | Partner location → customer tracking |
| **Decorator** | Surge pricing on delivery fee |
| **Adapter** | Routing/ETA provider |

## 12. SOLID
Standard.

## 13. Concurrency
- Per-partner Redis lock to prevent double-assignment (same as ride-sharing).
- Restaurant capacity throttle: limit accepted orders per minute via `INSERT ON CONFLICT` on `(restaurantId, minuteBucket)` counter.

## 14. Scalability
- Per-region shards.
- Hot path: Redis GEO + match queue.
- Order data in Postgres sharded by customerId.
- Tracking via WebSocket per active order.

## 15. Reliability
- Idempotent order creation.
- Reassignment on partner cancellation.
- Outbox for downstream events.
- Refund saga for failed deliveries.

## 16. Security
- KYC for delivery partners.
- PII separation; customers see masked partner phone via proxy.

## 17. Extensibility
- Batched delivery → multi-stop optimization.
- Scheduled → delayed match (T-15min).
- Premium delivery (priority).

## 18. Tradeoffs

| Decision | Alt | Why |
|---|---|---|
| Match after restaurant accepts | Match at order place | Cuts wasted ETAs if restaurant rejects |
| Per-region geo shard | Global | Local matching latency |
| Customer sees fake number proxy | Real number | Privacy |

## 19. Interview Discussion

**Q: When do you assign a delivery partner?**
A: After restaurant accepts and food is `~70% ready` (so ETA aligns). Predictive based on item prep times.

**Q: How do you handle partner cancelling mid-route?**
A: Free up Redis lock; re-enter SEARCHING; compensation logic for restaurant ready food.

**Q: Surge pricing for delivery?**
A: Per-region surge multiplier on delivery fee. Update minute-granular.

**Q: Customer sees rider phone — privacy?**
A: Phone proxy service: customer dials proxy → routed to rider; both numbers hidden.

## 20. Evolution Roadmap

**v1** — single city, single restaurant, single partner.
**v2** — multi-region, surge, batched delivery.
**v3** — scheduled orders, subscriptions, AI ETA.
**v4** — drone/robot delivery integration.

## 21. Production Code
See [`implementation-notes.md`](./implementation-notes.md).

## 22. Tests
- Match after restaurant accept.
- Reassign if partner cancels.
- Surge applied to delivery fee.
- Live tracking events flow to customer.

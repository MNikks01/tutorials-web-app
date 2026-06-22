# Amazon-Like Order Management System

> Companies: Amazon, Flipkart, Walmart, Shopify. Tests order lifecycle, fulfillment fan-out, returns/refunds.

## 1. Problem Statement

After checkout: turn a paid Cart into an Order, allocate from warehouses, split into shipments, track lifecycle (PLACED → PICKED → PACKED → SHIPPED → OUT_FOR_DELIVERY → DELIVERED), support returns + refunds, and emit events to downstream systems.

## 2. Requirement Gathering

### Functional
- Place order (paid cart → order).
- Multi-warehouse allocation + shipment split.
- Status tracking with timestamps.
- Returns + refunds.
- Cancellation (within window).
- Invoice + receipt.

### Non-Functional
- Order create p99 < 300 ms.
- Idempotent.
- Strict event ordering per order.

### Extended
- Subscription orders.
- Pre-orders.
- Marketplace seller payouts.

### Out of scope
- Cart, payment (covered in 05/06).
- Carrier integrations.

## 3. Capacity Estimation
See [`capacity-estimation.md`](./capacity-estimation.md).

## 4. Core Entities

| Entity | Purpose |
|---|---|
| **Order** | Paid envelope; lifecycle |
| **OrderLine** | (sku, qty, unitPrice) |
| **Shipment** | Subset of lines, one carrier, one address |
| **Warehouse** | Source of fulfillment |
| **InventoryAllocation** | (sku, warehouseId, qty) reserved for an order |
| **Address** | Shipping target |
| **Carrier** | Delivery partner |
| **TrackingEvent** | (shipmentId, event, ts) |
| **ReturnRequest** | Subset of lines to return |
| **Refund** | Payment reversal |

## 5. Domain Model

`Order` is the aggregate. On creation:
1. Allocate inventory across warehouses (fulfillment optimizer).
2. Group allocations into shipments.
3. Create tracking-id placeholders.
4. Mark order PLACED; emit `OrderPlaced` event.

Shipments progress independently; the order's status is derived from min(shipment statuses).

Returns initiate a `ReturnRequest`; on receipt, refund processed and inventory restored.

## 6. UML Class Diagram
See [`class-diagram.md`](./class-diagram.md).

## 7. Sequence Diagrams
See [`sequence-diagram.md`](./sequence-diagram.md).

## 8. State Diagrams

Order:
```mermaid
stateDiagram-v2
    [*] --> PLACED
    PLACED --> ALLOCATED
    ALLOCATED --> PARTIALLY_SHIPPED
    ALLOCATED --> SHIPPED
    PARTIALLY_SHIPPED --> SHIPPED
    SHIPPED --> DELIVERED
    PLACED --> CANCELLED: within window
    DELIVERED --> RETURN_REQUESTED
    RETURN_REQUESTED --> RETURNED
    RETURNED --> REFUNDED
```

Shipment:
```mermaid
stateDiagram-v2
    [*] --> CREATED
    CREATED --> PICKED
    PICKED --> PACKED
    PACKED --> HANDED_TO_CARRIER
    HANDED_TO_CARRIER --> IN_TRANSIT
    IN_TRANSIT --> OUT_FOR_DELIVERY
    OUT_FOR_DELIVERY --> DELIVERED
    OUT_FOR_DELIVERY --> FAILED
```

## 9. API Design
See [`api-design.md`](./api-design.md).

## 10. Database Design
See [`database-design.md`](./database-design.md).

## 11. Design Patterns

| Pattern | Where |
|---|---|
| **State** | Order + Shipment |
| **Strategy** | Fulfillment optimizer (closest WH, fastest, cheapest) |
| **Saga** | Allocate → reserve → ship → refund |
| **Observer** | Tracking event → push notifications |
| **Factory** | OrderFactory.fromCart |
| **Command** | Each lifecycle transition |

## 12. SOLID
Standard.

## 13. Concurrency
- Inventory reservation: same CAS pattern as Shopping Cart's hold.
- Status transitions guarded by allowed-graph + DB CHECK.
- Idempotent webhooks from carriers.

## 14. Scalability
- Shard orders by `customer_id` or `order_id`.
- Event-driven downstream via Kafka.
- Reads (tracking page) served from read replica + cache.

## 15. Reliability
- Idempotency on order create.
- Saga compensations for failed allocations.
- DLQ for carrier event ingestion failures.
- Reconcile shipped-but-not-tracked orders nightly.

## 16. Security
- Customer can only see own orders.
- Seller portal RBAC.
- Audit log for state transitions.

## 17. Extensibility
- New carriers → adapter.
- Subscription → recurring order generator.
- Cross-border → tax + customs strategy.

## 18. Tradeoffs

| Decision | Alt | Why |
|---|---|---|
| Fulfillment optimizer in batch | Real-time per order | Real-time gives faster feedback; batch may optimize globally — pick real-time for UX |
| Derived order status from shipments | Stored order status | Derived prevents drift |
| Saga over distributed txn | 2PC | Async carriers don't support 2PC |

## 19. Interview Discussion

**Q: How do you split a single order into multiple shipments?**
A: Fulfillment optimizer chooses warehouses per SKU. Group by `(warehouseId, address, deliveryWindow)` → each group = shipment.

**Q: What if carrier confirms delivery but customer says didn't receive?**
A: Open investigation; refund within policy; reconciliation against POD photo.

**Q: How do returns work?**
A: Customer requests; system generates RMA label; on warehouse receipt: inspect → refund + restore inventory.

**Q: How do you guarantee event order per order?**
A: Kafka partitioned by `order_id`. Consumers process per-partition in order.

## 20. Evolution Roadmap

**v1** — single warehouse, single shipment per order, basic statuses.
**v2** — multi-warehouse, shipment split, returns.
**v3** — subscriptions, marketplace sellers, payouts.
**v4** — ML-driven fulfillment optimization, predictive arrival ETAs.

## 21. Production Code
See [`implementation-notes.md`](./implementation-notes.md).

## 22. Tests
- Order from cart creates inventory allocations.
- Multi-WH allocation produces correct shipment count.
- Cancellation within window restores inventory.
- Return → refund + restore.
- Status derived correctly when one shipment delivered, one in transit.

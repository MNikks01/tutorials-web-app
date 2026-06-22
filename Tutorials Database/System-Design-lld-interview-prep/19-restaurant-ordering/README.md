# Restaurant Ordering System (in-restaurant + takeaway)

> Companies: Toast, Square, Zomato, Swiggy (restaurant POS). Tests menu modeling, kitchen routing, table state.

## 1. Problem Statement

Capture dine-in / takeaway / delivery orders from a restaurant POS or customer app; route items to kitchen stations; track tables and bills; split checks; integrate payments.

## 2. Requirement Gathering

### Functional
- Menu with modifiers (extras, removals).
- Place dine-in / takeaway / delivery order.
- Table state (open, occupied, dirty).
- Kitchen Display System (KDS) — route items to stations.
- Split bill (by item or by guest).
- Tip + payments.

### Non-Functional
- Order p99 < 200 ms.
- Real-time KDS push.
- Offline-capable POS (cache + sync).

### Extended
- Course timing (appetizers vs mains).
- Loyalty integration.
- Inventory deduction for items sold (recipe linkage).

### Out of scope
- Driver/delivery (in #20 Food Delivery).

## 3. Capacity Estimation
See [`capacity-estimation.md`](./capacity-estimation.md).

## 4. Core Entities

| Entity | Purpose |
|---|---|
| **Restaurant** | Tenant |
| **MenuItem** | (price, station, modifiers) |
| **ModifierGroup** | (name, options, min/max) |
| **Table** | (id, capacity, status, currentOrderId?) |
| **Order** | Container of OrderItems |
| **OrderItem** | (menuItemId, qty, modifiers, station, status) |
| **KitchenStation** | Logical destination (Grill, Bar, Cold) |
| **Bill** | Subtotal + tax + tip + total |
| **Payment** | Tied to bill |

## 5. Domain Model

Items route to **stations** based on their type. KDS shows per-station queues; cooks bump items as ready. Order status is derived from item statuses.

Tables have a state machine; orders are linked to tables for dine-in.

Splits: by item (each guest claims items) or by amount (split equally).

## 6. UML Class Diagram
See [`class-diagram.md`](./class-diagram.md).

## 7. Sequence Diagrams
See [`sequence-diagram.md`](./sequence-diagram.md).

## 8. State Diagrams

Table:
```mermaid
stateDiagram-v2
    [*] --> EMPTY
    EMPTY --> OCCUPIED: seat
    OCCUPIED --> AWAITING_BILL
    AWAITING_BILL --> DIRTY
    DIRTY --> EMPTY: cleaned
```

OrderItem:
```mermaid
stateDiagram-v2
    [*] --> SENT
    SENT --> PREPARING
    PREPARING --> READY
    READY --> SERVED
    SENT --> CANCELLED
```

## 9. API Design
See [`api-design.md`](./api-design.md).

## 10. Database Design
See [`database-design.md`](./database-design.md).

## 11. Design Patterns

| Pattern | Where |
|---|---|
| **Composite** | OrderItem with modifiers |
| **State** | Table + OrderItem |
| **Strategy** | Split strategy (by-item, by-amount) |
| **Observer** | KDS subscribes to OrderItem state changes |
| **Decorator** | Modifiers wrap base item price |
| **Command** | KDS bump = command on OrderItem |

## 12. SOLID
Standard.

## 13. Concurrency
- Single-restaurant order book is low-RPS; mutex-per-table is enough.
- Multi-device POS for same table: per-table sequence number; CAS on order edits.

## 14. Scalability
- Per-restaurant tenant isolation; multi-tenant single Postgres works.
- KDS push via WebSocket.

## 15. Reliability
- Offline POS: write to local SQLite; sync when online; conflict resolution by timestamp.
- KDS reconnect: replay un-acked items.

## 16. Security
- Tenant isolation enforced at every query.
- POS auth via PIN; manager voids via higher PIN.

## 17. Extensibility
- New stations → add row.
- Voucher/promo → strategy pattern in pricing.
- Inventory deduction → link MenuItem to recipe.

## 18. Tradeoffs

| Decision | Alt | Why |
|---|---|---|
| Per-station routing | Single queue | Real kitchens have stations; latency benefits |
| Items have their own status | Single order status | Each item completes at different times |
| Local-first POS | Cloud-only | Restaurants need to take orders during internet outage |

## 19. Interview Discussion

**Q: How do you handle modifiers like "no onions"?**
A: ModifierGroup defines available modifiers; OrderItem has selected modifiers (id list + free-text). Renderer joins.

**Q: Split check by item?**
A: Create N sub-bills; user assigns each item to one. Validate sum = subtotal.

**Q: Real-time KDS?**
A: WebSocket per station. New OrderItem → push to station's WS clients.

**Q: Offline POS?**
A: Local SQLite; sync queue; on reconnect, server reconciles by client-generated ULIDs.

## 20. Evolution Roadmap

**v1** — single restaurant, simple menu, single POS.
**v2** — modifiers, splits, KDS.
**v3** — multi-restaurant chain, loyalty, inventory linkage.
**v4** — predictive prep time, ML demand forecasting.

## 21. Production Code
See [`implementation-notes.md`](./implementation-notes.md).

## 22. Tests
- Order with modifiers prices correctly.
- KDS receives only items for its station.
- Split by item reconstructs the original total.
- Table transitions through state machine correctly.

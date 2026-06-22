# Inventory Management System

> Companies: Amazon, Walmart, SAP, Oracle Retail. Tests stock CAS, multi-warehouse, reservations vs commits, reorder points.

## 1. Problem Statement

Track stock for SKUs across warehouses; support reserve/commit/release semantics; reorder point alerts; cycle counts; transfers between warehouses.

## 2. Requirement Gathering

### Functional
- Add/remove/transfer stock.
- Reserve for orders; commit on ship; release on cancel.
- Reorder point + lead time → auto-generate PO suggestions.
- Cycle counts vs system counts → adjustments.

### Non-Functional
- Strict consistency (no oversell).
- p99 update < 100 ms.

### Extended
- Lot/serial tracking.
- Expiry FIFO/FEFO (pharma, food).
- Multi-channel allocation rules.

### Out of scope
- Procurement, supplier management.

## 3. Capacity Estimation
See [`capacity-estimation.md`](./capacity-estimation.md).

## 4. Core Entities

| Entity | Purpose |
|---|---|
| **Sku** | Catalog item |
| **Warehouse** | Storage location |
| **Inventory** | (sku, warehouse) → onHand, reserved, available |
| **StockMovement** | Append-only ledger (in, out, transfer, adjust) |
| **Lot** | Batch with expiry |
| **ReorderPoint** | Threshold + lead time |
| **PurchaseOrder** | Suggested or placed |
| **CycleCount** | Snapshot from physical count |

## 5. Domain Model

The model is a **ledger + materialized balance** — same as Wallet but for SKUs.
`available = onHand - reserved - quarantined`.

A reservation reduces `available`; a commit (ship) reduces `onHand` and `reserved`. A release returns `reserved`. A receive (PO) adds to `onHand`.

Lot tracking adds a per-lot dimension; FEFO picks the earliest-expiring lot first.

## 6. UML Class Diagram
See [`class-diagram.md`](./class-diagram.md).

## 7. Sequence Diagrams
See [`sequence-diagram.md`](./sequence-diagram.md).

## 8. State Diagram

Stock movement is immutable — no state. PurchaseOrder:

```mermaid
stateDiagram-v2
    [*] --> DRAFT
    DRAFT --> ORDERED
    ORDERED --> RECEIVING
    RECEIVING --> RECEIVED
    RECEIVED --> [*]
    ORDERED --> CANCELLED
```

## 9. API Design
See [`api-design.md`](./api-design.md).

## 10. Database Design
See [`database-design.md`](./database-design.md).

## 11. Design Patterns

| Pattern | Where |
|---|---|
| **Command** | Movements (Receive, Reserve, Commit, Release, Adjust) |
| **Strategy** | Pick strategy (FIFO/FEFO/LIFO), reorder point algorithm |
| **Observer** | Low-stock alerts on availability drops |
| **State** | PurchaseOrder |
| **Saga** | Cross-warehouse transfers |
| **Specification** | Cycle count discrepancy rules |

## 12. SOLID
- SRP: each movement type is its own command class.
- OCP: new movement types add commands.

## 13. Concurrency
Same CAS as Wallet but for `inventory` rows. Pessimistic `SELECT ... FOR UPDATE` for multi-line reservations (e.g., kit assembly).

## 14. Scalability
- Shard by warehouse_id.
- Movement log via Kafka → analytics store.
- Reorder evaluation nightly batch.

## 15. Reliability
- Idempotent movements (`external_id`).
- Reconciliation: ledger sum should equal materialized `onHand`.

## 16. Security
- RBAC per warehouse.
- Admin-only adjustments with reason codes.

## 17. Extensibility
- Lot tracking → add lot dimension.
- Cross-region transfers → saga.
- Cold-chain expiry monitoring.

## 18. Tradeoffs

| Decision | Alt | Why |
|---|---|---|
| Materialized balance + ledger | Compute on read | O(1) reads |
| Pessimistic lock on reservation | Optimistic CAS | Multi-SKU reservations need consistent view |
| Per-warehouse rows | Single global counter | Locality + per-warehouse pricing |

## 19. Interview Discussion

**Q: How do you avoid overselling?**
A: `UPDATE inventory SET reserved=reserved+$qty WHERE sku=$1 AND warehouse=$2 AND available>=$qty`. CAS rejects when 0 rows.

**Q: Multi-SKU reservation (kit)?**
A: Open transaction; lock all rows; verify all available; reserve all or rollback.

**Q: How do reorder points work?**
A: Nightly job: for each (sku, wh), if `onHand + onOrder < reorder_point`, create PO suggestion.

**Q: Cycle count discrepancies?**
A: Counter records physical; difference → adjustment movement with reason. Audit log.

**Q: Lot tracking + FEFO?**
A: Add `lot_id` to inventory rows. Pick orders ORDER BY lot.expires_at ASC.

## 20. Evolution Roadmap

**v1** — single warehouse, basic CAS.
**v2** — multi-warehouse, reservations, reorder points.
**v3** — lots, expiry, transfers, cycle counts.
**v4** — ML demand forecasting, dynamic safety stock.

## 21. Production Code
See [`implementation-notes.md`](./implementation-notes.md).

## 22. Tests
- Reserve decrements available; release restores.
- Concurrent reservations on last unit → one wins.
- FEFO picks earliest-expiring lot.
- Adjustment movement recorded with reason.
- Reconciliation detects drift.

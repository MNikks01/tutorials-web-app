# Stock Trading Platform (Brokerage)

> Companies: Robinhood, Zerodha, Coinbase, Fidelity, Morgan Stanley, Goldman Sachs. Tests order types, matching engine integration, ledger correctness.

## 1. Problem Statement

Customers open accounts, deposit money, place orders (market, limit, stop, stop-limit), get fills from a matching engine, and see portfolios + statements. Money + securities are ledgers; correctness is non-negotiable.

## 2. Requirement Gathering

### Functional
- Open/fund/withdraw account (cash + securities).
- Place orders (MARKET, LIMIT, STOP, STOP_LIMIT) with TIF (DAY, GTC, IOC, FOK).
- Cancel/modify open orders.
- View positions + open orders + history.
- Receive fills from exchange/matching engine.
- Settlement (T+1 / T+2).

### Non-Functional
- Order acknowledgement p99 < 50 ms.
- Position math 100% accurate.
- Idempotent.
- Compliance audit-ready.

### Extended
- Margin/leverage.
- Options/derivatives.
- Algorithmic orders (TWAP/VWAP).
- Smart Order Routing across venues.

### Out of scope
- Matching engine internals (we integrate).
- KYC/AML deep dive.

## 3. Capacity Estimation
See [`capacity-estimation.md`](./capacity-estimation.md).

## 4. Core Entities

| Entity | Purpose |
|---|---|
| **Account** | (cash, securities) ledger root |
| **CashAccount** | Money sub-ledger |
| **SecurityAccount** | Per-security balance (long, short) |
| **Order** | (side, type, qty, price, status, TIF, venue) |
| **Fill** | Execution event from venue |
| **Position** | (symbol, quantity, avgCost) — derived |
| **Trade** | Settled transaction |
| **MarketData** | Latest quotes (out of scope storage) |
| **Symbol** | Instrument metadata |

## 5. Domain Model

Double-entry ledger like Wallet, with **two dimensions**: cash and securities. Buying 10 AAPL @ 200 = debit cash 2000, credit AAPL position 10 shares. Each ledger entry pair is balanced per dimension.

Orders go to internal risk + funds check → routed to matching engine. Fills returned asynchronously. Each fill produces ledger entries.

Settlement T+1: pending trade becomes settled; counterparty risk cleared.

## 6. UML Class Diagram
See [`class-diagram.md`](./class-diagram.md).

## 7. Sequence Diagrams
See [`sequence-diagram.md`](./sequence-diagram.md).

## 8. State Diagram

Order:
```mermaid
stateDiagram-v2
    [*] --> PENDING_NEW
    PENDING_NEW --> NEW: ack from venue
    PENDING_NEW --> REJECTED
    NEW --> PARTIALLY_FILLED
    NEW --> FILLED
    NEW --> CANCELLED
    PARTIALLY_FILLED --> FILLED
    PARTIALLY_FILLED --> CANCELLED
    FILLED --> [*]
    CANCELLED --> [*]
    REJECTED --> [*]
```

## 9. API Design
See [`api-design.md`](./api-design.md).

## 10. Database Design
See [`database-design.md`](./database-design.md).

## 11. Design Patterns

| Pattern | Where |
|---|---|
| **Strategy** | `IOrderRouter` (venue selection), `IRiskCheck`, `IPricingFeed` |
| **State** | Order lifecycle |
| **Command** | Each order op (place, cancel, modify) |
| **Saga** | Place → reserve cash → route → fills → ledger → settle |
| **Observer** | Position update on fill |
| **Adapter** | `IExchangeAdapter` per venue |
| **Decorator** | Pre/post-trade compliance checks |

## 12. SOLID
Standard; especially DIP for venue adapters.

## 13. Concurrency

- **Per-account cash hold** before routing: `UPDATE cash SET available = available - reservation WHERE account=$1 AND available >= reservation`.
- **Idempotent fill ingestion**: each fill has a `venue_fill_id` UNIQUE.
- **Order status transitions** via state machine with DB CAS on `version`.
- **Position updates** in transaction with fill insert.

## 14. Scalability

- Shard by account_id.
- Fills stream from exchange via low-latency feed (FIX/proprietary).
- Read replicas for portfolio views.
- Hot caches: positions, open orders.

## 15. Reliability

- Idempotency keys on all order ops.
- Outbox for downstream events (notifications, analytics).
- Reconciliation against exchange daily.
- DLQ for unmatched fills.

## 16. Security

- Strong auth + 2FA.
- Order-level signing (HMAC) for institutional API clients.
- Audit immutable log of every order op.
- PII + holdings encrypted at rest.

## 17. Extensibility

- New venues → new adapter.
- Options → extend Order with strike + expiry.
- Crypto wallets → another security-account type.
- Tax-lot accounting → per-lot positions for FIFO/LIFO/SpecificID.

## 18. Tradeoffs

| Decision | Alt | Why |
|---|---|---|
| Reserve cash on order placement | Reserve on fill | Prevents oversell when multiple orders share cash |
| Per-fill ledger update | Batch nightly | Real-time accuracy beats batch eventual consistency |
| Cash + security as separate ledger | Single ledger | Different units; separate aggregates simpler |
| Adapter per venue | Single FIX layer | Each venue has quirks; adapter normalizes |

## 19. Interview Discussion

**Q: How do you prevent buying more than account balance?**
A: Reserve cash CAS on order placement. Insufficient → reject. Cancelled orders release reservation.

**Q: Order partially filled, customer cancels?**
A: Send `CANCEL` to venue. Venue may reject (already fully filled) or accept (cancels remainder).

**Q: Settlement T+1?**
A: Trade record carries `settledAt`. Funds and shares marked PENDING until settlement; available balance excludes pending.

**Q: How do you handle a fill for a cancelled order?**
A: Race possible. Fill wins (executed = executed). Cancel becomes no-op. State machine handles.

**Q: How do you guarantee order acknowledgement < 50 ms?**
A: Hot path bypasses heavy DB writes — write to durable queue (Kafka), return ack from in-memory model, persist asynchronously.

## 20. Evolution Roadmap

**v1** — single venue, equity only, MARKET + LIMIT.
**v2** — multiple venues, STOP/STOP_LIMIT, T+1 settlement.
**v3** — options, margin, smart order routing.
**v4** — algos, crypto, prime brokerage.

## 21. Production Code
See [`implementation-notes.md`](./implementation-notes.md).

## 22. Tests
- Limit buy reserves cash; cancel releases.
- Fill ingestion is idempotent (same venue_fill_id no-op).
- Partial fill leaves remainder open.
- Position avgCost updates correctly across fills.
- Concurrent orders share cash correctly (CAS).
- Reconciliation detects ledger vs position drift.

## 23. Key Learnings

- Two-dimensional ledger: cash + securities.
- Cash reservation at order placement prevents oversell.
- Settlement adds a "pending" dimension to positions.
- Idempotent fill ingestion via venue id UNIQUE constraint.
- Venue adapters normalize quirks; the core is venue-agnostic.

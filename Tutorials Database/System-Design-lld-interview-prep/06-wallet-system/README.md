# Wallet System (Payment Wallet — PayPal/Paytm-style)

> Companies: PayPal, Stripe, Razorpay, PhonePe, Paytm, Square. The most rigorous correctness interview in LLD — ledger consistency, idempotency, ACID.

## 1. Problem Statement

Design a digital wallet: users hold balances in one or more currencies, can top up, send money to other wallets, pay merchants, withdraw to bank, and view statements. The system **must never lose or duplicate money** under any failure mode.

**Constraints:** millions of wallets; thousands of transactions/sec; strict consistency; double-entry ledger; idempotency; multi-currency.

## 2. Requirement Gathering

### Functional
- Create wallet, multiple currency sub-accounts.
- Top up from bank/card/UPI.
- Peer-to-peer transfer.
- Merchant payment.
- Withdrawal to bank.
- Refund.
- View balance and statement (paginated).
- Hold (reservation) for pending transactions.

### Non-Functional
- 100% balance accuracy (zero tolerance for drift).
- Idempotent against retries.
- p99 transfer < 300 ms.
- 99.99% uptime; multi-AZ.

### Extended
- Fraud signals (velocity, geo, device).
- AML/KYC integration.
- Recurring payments.
- Wallet-to-card cashback.
- FX between sub-accounts.

### Out of Scope
- Banking core (we use rails: NEFT, UPI, Stripe Connect).
- Card issuance.

## 3. Capacity Estimation
See [`capacity-estimation.md`](./capacity-estimation.md).

## 4. Core Entities

| Entity | Purpose |
|---|---|
| **User** | Customer / merchant |
| **Wallet** | Container of currency-specific accounts |
| **Account** | (Wallet, Currency) → balance |
| **Transaction** | Top-level intent (Top-up, Transfer, Pay, Withdraw, Refund) |
| **LedgerEntry** | Single debit or credit on one account (double-entry: pairs sum to zero) |
| **Hold** | Pending reservation (e.g., during card authorization) |
| **PaymentMethod** | Funding source (bank, card, UPI) |
| **TransactionStatus** | Lifecycle: PENDING/SUCCEEDED/FAILED/REVERSED |
| **IdempotencyRecord** | Dedup retries |
| **FXRate** | Cross-currency conversion rate at point in time |

## 5. Domain Model

The system is a **double-entry ledger**. Every transaction creates 2+ ledger entries that sum to zero across all currencies (using FX where needed). A balance is **never updated directly** — it's the sum of credits minus debits on the account.

For performance, maintain a **materialized balance** column per account, updated in the same transaction as the ledger entries — but reconcile it against the ledger nightly.

A **Hold** is itself a transaction whose entries debit the user account and credit a "Pending Holds" account. On capture, holds are reversed and a real debit/credit pair replaces them.

## 6. UML Class Diagram
See [`class-diagram.md`](./class-diagram.md).

## 7. Sequence Diagrams
See [`sequence-diagram.md`](./sequence-diagram.md).

## 8. State Diagram

```mermaid
stateDiagram-v2
    [*] --> PENDING
    PENDING --> SUCCEEDED: ledger committed
    PENDING --> FAILED: validation/funds/risk
    SUCCEEDED --> REVERSED: refund/reversal
    REVERSED --> [*]
    SUCCEEDED --> [*]
    FAILED --> [*]
```

## 9. API Design
See [`api-design.md`](./api-design.md).

## 10. Database Design
See [`database-design.md`](./database-design.md).

## 11. Design Patterns Used

| Pattern | Where | Why |
|---|---|---|
| **Command** | Each transaction is a command with `execute()` and `compensate()` (refund/reversal) | Auditable, replayable. |
| **Strategy** | `IFundingStrategy` per method (bank/card/UPI), `IRiskCheck` rules | Pluggable. |
| **Factory** | `TransactionFactory.create(type, payload)` | Centralize construction. |
| **State** | Transaction lifecycle. | Avoid invalid statuses. |
| **Saga** | Multi-step flows (e.g., top-up: charge card → credit wallet → mark success) | Async PSP. |
| **Observer** | Push notifications, fraud signals, analytics. | Decouple. |
| **Decorator** | Risk checks wrap `TransactionService` | Compose AML/velocity/geo without inheritance. |
| **Singleton** | `LedgerService` per process. | Stateless. |
| **Idempotency Key wrapper** | All mutating endpoints. | Safe retries. |

## 12. SOLID

- **SRP**: `LedgerService` only writes entries; `BalanceService` only reads; `FundingService` only talks to rails.
- **OCP**: new payment rails = new `IFundingStrategy`.
- **LSP**: every funding method honors "returns either success with rail txn id or failure".
- **ISP**: read interface `IBalanceQuery` separate from write `ILedgerCommand`.
- **DIP**: services depend on `IFundingStrategy`, not on Stripe directly.

## 13. Concurrency Handling

The hazard: concurrent debits on the same account → overdraft (sum of balance + holds < 0).

**Solution:**
1. **Pessimistic row lock** on the source account inside every transaction:
   ```sql
   SELECT balance_minor, version FROM accounts WHERE id=$1 FOR UPDATE;
   ```
   Other transactions block until commit. Safe; serializes per-account.

2. **CAS update**:
   ```sql
   UPDATE accounts SET balance_minor=balance_minor - $1, version=version+1
   WHERE id=$2 AND balance_minor >= $1 AND version=$3;
   ```
   Returns 0 rows on insufficient funds or stale version.

3. **Idempotency**:
   - Client sends `Idempotency-Key`.
   - Server stores `(key, userId) → transactionId` first; recovers transaction on replay.

4. **Two-phase commit avoided** — use the saga pattern with PSP.

5. **Per-account throughput cap** ~100 TPS (DB row contention). For high-volume merchant accounts use sub-accounts and aggregate.

## 14. Scalability

- Shard by `wallet_id`. Wallets are self-contained except for transfers.
- Cross-shard transfers: 2-phase atomic via outbox + saga (debit shard A, credit shard B).
- Read replicas for statement reads.
- Cache balance per account in Redis (short TTL or invalidate on write).
- Event sourcing variant: ledger entries are the events; balance is the projection.

## 15. Reliability

- **Idempotency keys** (24-hour TTL, then archive).
- **Outbox + relay** for downstream notifications.
- **Reconciliation jobs**: nightly compare materialized balance vs. ledger sum; alert on drift > ₹0.01.
- **Circuit breaker** on rail integrations.
- **DLQ** for failed event publishes.
- **PITR** for the ledger.
- **Webhooks** are idempotent; we store rail event ids.

## 16. Security

- Strong auth: MFA for high-value transactions.
- RBAC for admin (e.g., refund initiation).
- Encryption: PII + bank details encrypted at rest (envelope encryption with KMS).
- TLS 1.3 in transit.
- PCI scope minimized — card data never on our servers.
- Rate limit per user/IP; behavioral fraud rules (velocity, geo, device).
- Audit log on every mutation.

## 17. Extensibility

- New currency → add row in `currencies` + `accounts(currency)`.
- New rail → new `IFundingStrategy`.
- New transaction type → register in `TransactionFactory`.
- Crypto wallets → new ledger type with same primitives.

## 18. Tradeoffs

| Decision | Alternative | Why |
|---|---|---|
| Pessimistic locks (FOR UPDATE) | Optimistic (CAS retry) | Wallet contention is per-account; pessimistic correctness > optimistic latency |
| Materialized balance + ledger | Compute on-read from ledger | Statements rarely scan full history; cached balance is must-have |
| Saga over 2PC | XA two-phase commit | PSPs don't support XA; saga is internet-friendly |
| Idempotency at DB (PK on key) | App-level dedup cache | DB guarantee survives node restart |
| Per-account TPS cap via sharding | Single hot row | High-volume merchants split into sub-accounts |

## 19. Interview Discussion

**Q: How do you prevent double spend on retry?**
A: Idempotency key. Server inserts the key in `idempotency_keys` table with the txn id; replay returns the original outcome.

**Q: Concurrent transfer from same wallet — does balance ever go negative?**
A: No. `SELECT ... FOR UPDATE` on the account row serializes. After lock, check balance ≥ amount or fail.

**Q: How do you handle a top-up where the rail succeeded but our DB write failed?**
A: Webhook + reconciliation. Rail event id is unique; reconciler periodically scans rail events for unmatched and credits the wallet.

**Q: How do you handle cross-shard transfers?**
A: Saga. Debit shard A (PENDING), publish event, credit shard B (SUCCESS), settle pending. On failure, compensate.

**Q: Why double-entry?**
A: Auditability and correctness. Every credit has a paired debit. Sum across all accounts is always zero. Auditors love it.

**Q: How fast can one wallet sustain TPS?**
A: With `FOR UPDATE`, ~100 TPS per wallet (lock contention). Hot merchants → sub-accounts or asynchronous netting.

**Q: How do you do FX?**
A: Source side: debit USD. Target: credit INR at the rate. The "FX" pair adds two extra ledger entries on an FX revenue account to absorb spread. Quoted rate snapshotted on the transaction.

**Q: A user reports "₹500 missing".**
A: Look up transaction. The ledger is source of truth. Reconciliation alerts identify any drift > 1 paisa.

## 20. Evolution Roadmap

**v1** — single currency, single-AZ, P2P + top-up.
**v2** — merchant payments, holds + captures, multi-currency.
**v3** — multi-region (per-region wallets), FX, refunds, reversals.
**v4** — cards, lending, crypto integration. Distributed ledger with multi-master.

## 21. Production Grade Code
See [`implementation-notes.md`](./implementation-notes.md).

## 22. Unit Tests

- Transfer A → B: debit A, credit B; sum zero.
- Insufficient funds: rejected, no entries written.
- Idempotent replay: same response.
- Concurrent transfers from same wallet: no overdraft.
- Refund creates inverse entries linked to original.
- FX transfer: entries balance with FX spread on revenue account.
- Reconciliation detects manufactured drift.
- Failed rail → transaction marked FAILED, no balance change.

## 23. Key Learnings

- **Double-entry ledger is non-negotiable.** Single-table balance is one bug away from disaster.
- **Idempotency keys** are how the internet does "exactly once" payments.
- **Locks beat optimism** for per-account writes — contention is bounded, correctness is paramount.
- **Sagas, not 2PC**, for distributed atomicity.
- **Reconciliation jobs** are insurance: they detect bugs you don't yet know about.
- **Audit > performance.** Slow but correct beats fast but lossy.

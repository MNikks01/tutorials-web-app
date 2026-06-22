# Splitwise — Expense Splitting & Debt Settlement

> Companies: Splitwise, Razorpay, PhonePe, Stripe. The "graph algorithms in LLD" interview.

## 1. Problem Statement

Design a system where users in groups (trips, flats, teams) record shared expenses and the system tracks who owes whom. Support equal / exact / percentage / share splits, multi-currency, group-level balances, and a "simplify debts" algorithm that minimizes the number of payments needed to settle the group.

**Constraints:** 10 K groups; up to 50 members per group; ≥ 99.9% balance accuracy; no money is actually transferred — Splitwise tracks IOUs.

## 2. Requirement Gathering

### Functional
- Create users, groups, friendships.
- Add expense: payer, participants, amount, split type (`EQUAL`, `EXACT`, `PERCENT`, `SHARES`).
- View per-user balance in a group and across all groups.
- View per-pair "X owes Y" amounts.
- Record a settle-up payment.
- Simplify debts within a group (minimize # of transactions).
- Multi-currency expenses with FX rates.

### Non-Functional
- Balances always consistent (no lost expenses).
- p99 add-expense < 200 ms.
- Balance read p99 < 50 ms.

### Extended
- Recurring expenses.
- Comments and receipts (attachments).
- Push notifications.
- Export to CSV/PDF.

### Out of Scope
- Actual money movement (use a payment processor for real settlement).

## 3. Capacity Estimation
See [`capacity-estimation.md`](./capacity-estimation.md).

## 4. Core Entities

| Entity | Purpose |
|---|---|
| **User** | Person |
| **Group** | Set of users sharing expenses |
| **GroupMember** | User × Group join (role, joined_at) |
| **Expense** | One spending event with payer + participants |
| **Split** | Per-participant share of an expense |
| **Settlement** | A direct payment between two users |
| **Balance** | Aggregate "X owes Y" derived from Expenses + Settlements |
| **SplitStrategy** | Algorithm to compute per-user shares |

## 5. Domain Model

The fundamental data is an append-only ledger of (user → user, amount, currency, expenseRef). Balances are derived. For speed, maintain a **materialized balance** keyed by `(groupId, userA, userB)` updated transactionally on each new expense/settlement.

Splitting:
- `EQUAL`: amount / N, last share absorbs rounding remainder.
- `EXACT`: per-user amounts must sum to total.
- `PERCENT`: % per user must sum to 100.
- `SHARES`: share weights; per-user = total × weight / Σweights.

Settle-up: a Settlement of `from→to: amount` reduces balance `(from→to)` by `amount`.

Simplification (min-cash-flow): construct net balances per user (Σowed − Σowes); greedily match the largest creditor with the largest debtor until all zero. This is **not optimal** (NP-hard) but practical and standard.

## 6. UML Class Diagram
See [`class-diagram.md`](./class-diagram.md).

## 7. Sequence Diagrams
See [`sequence-diagram.md`](./sequence-diagram.md).

## 8. State Diagram

Expenses don't really have a state machine, but simplification has a workflow:

```mermaid
stateDiagram-v2
    [*] --> OPEN
    OPEN --> SIMPLIFIED: simplifyDebts()
    SIMPLIFIED --> OPEN: new expense added
```

## 9. API Design
See [`api-design.md`](./api-design.md).

## 10. Database Design
See [`database-design.md`](./database-design.md).

## 11. Design Patterns Used

| Pattern | Where | Why |
|---|---|---|
| **Strategy** | `ISplitStrategy` (Equal/Exact/Percent/Shares) | Add new splits without modifying `Expense`. |
| **Factory** | `SplitStrategyFactory.from(splitType)` | Centralize choice + validation. |
| **Command** | `AddExpenseCommand`, `SettleUpCommand` | Queueable, auditable, replayable. |
| **Observer** | Push notifications on balance change | Decouple notifications. |
| **Memento** | Snapshot per group balances daily for fast restore. | Recovery without full replay. |
| **Builder** | `Expense.Builder()` to construct expenses with many optional fields (description, receipt, currency, FX). | |

## 12. SOLID

- **SRP**: `SplitCalculator` only splits; `BalanceCalculator` only aggregates; `Simplifier` only simplifies.
- **OCP**: new split types are new classes.
- **LSP**: every `ISplitStrategy.split(total, participants)` returns shares summing to total.
- **ISP**: read interface (`IBalanceQuery`) separate from write (`IExpenseCommand`).
- **DIP**: services depend on `IBalanceRepository`, not on Postgres directly.

## 13. Concurrency Handling

The hazard: two concurrent expense adds against the same group lead to lost balance updates if reads and writes interleave.

**Solution:**
1. Per-pair balance row CAS update:
   ```sql
   UPDATE balances SET amount = amount + $delta, version = version + 1
   WHERE group_id=$g AND from_user=$a AND to_user=$b;
   ```
   Multiple concurrent updates serialize on the row lock; no lost update.

2. Or **append-only ledger + on-read aggregation** — simpler correctness, slower reads. Hybrid: ledger + cached materialized balance refreshed on write.

3. Idempotency keys on `POST /expenses` to handle network retries.

4. **Simplification is non-trivially concurrent**: lock the group for the duration; emit the simplified transfers atomically.

## 14. Scalability

- Read-heavy (balance views every app open). Cache balances per group in Redis.
- Shard by `group_id`; users span shards but balances live with the group.
- Activity feed via event-driven fan-out (Kafka).
- For "all my groups" view, denormalize per-user aggregate balance into a `user_global_balance` row updated transactionally.

## 15. Reliability

- Idempotent expense IDs (client-generated UUID).
- Append-only `expense_events` log; balance materialization is a side-effect that can be re-run.
- Daily reconciliation job: re-aggregate from ledger, alert on drift.
- Backups: PITR for Postgres.

## 16. Security

- JWT auth.
- Group access check on every read (user must be a member).
- Receipts uploaded to S3 with signed URLs; never publicly accessible.
- Audit log on every expense edit/delete.

## 17. Extensibility

- New split types → add `ISplitStrategy`.
- Recurring expenses → `RecurrenceRule` + scheduled job inserts expenses.
- Multi-currency → `CurrencyConverter` strategy injected into balance computation.
- Crypto / bank transfer settle-up → `IPaymentAdapter` plugin.

## 18. Tradeoffs

| Decision | Alternative | Why |
|---|---|---|
| Maintain materialized balance | Recompute from ledger on every read | O(1) reads vs O(N expenses) |
| Greedy min-cash-flow | Optimal MCF solver | Greedy is good enough; optimal is NP-hard and unnecessary UX |
| `from_user, to_user` ordered pair | Unordered pair with signed amount | Easier mental model; doubles row count but storage is cheap |
| Don't actually move money | Integrate a PSP | Out of Splitwise's scope; users settle externally |

## 19. Interview Discussion

**Q: How do you handle rounding in EQUAL splits?**
A: Floor each share; remainder added to last (or randomly-rotated) participant. Use integer minor units (paise/cents) throughout.

**Q: How does simplification work?**
A: Net balance per user → priority queue of creditors and debtors → repeatedly pair max creditor with max debtor, transfer `min(|c|, |d|)`, update queues until empty. O((N) log N) per group.

**Q: What if a user is added after expenses already happened?**
A: New member starts at zero balance; only future expenses include them.

**Q: How do you avoid double-charging when the user re-taps "Add"?**
A: Client-generated UUID becomes the idempotency key; server treats the same UUID as the same expense.

**Q: Multi-currency?**
A: Store amount + currency on each expense. Balance per `(group, user_pair, currency)`. Simplification per currency. Optionally show "approx in your default currency" using a daily FX rate.

**Q: What if a user deletes an expense?**
A: Soft-delete with a `voided` flag and inverse-balance correction. Audit log preserves the original.

## 20. Evolution Roadmap

**v1** — single-currency, simple groups, EQUAL/EXACT splits.
**v2** — percentage/share splits, simplification, recurring expenses.
**v3** — multi-currency, receipts, comments.
**v4** — real money settle-up via PSP integration; ML-based expense categorization.

## 21. Production Grade Code
See [`implementation-notes.md`](./implementation-notes.md).

## 22. Unit Tests

- `EQUAL` split of 100 / 3 → [34, 33, 33] (last absorbs remainder).
- `EXACT` split rejected if sum ≠ total.
- `PERCENT` split rejected if sum ≠ 100.
- Concurrent adds on same group → final balance matches sequential.
- Simplification: 3-user cycle (A→B 10, B→C 10, C→A 10) → 0 transfers.
- Simplification: 4 users with chain (A→B 10, B→C 10, C→D 10) → 1 transfer (A→D 10).
- Settle-up partial payment reduces but doesn't zero balance.
- Adding member doesn't backfill historical expenses.
- Idempotent re-post returns the same expenseId.

## 23. Key Learnings

- The model is a graph; balances are edges; simplification is a graph problem.
- Materialized balance + append-only ledger gives O(1) reads and audit safety.
- Money math: always integer minor units; never floats.
- Concurrency is row-level — DB CAS is enough; no distributed locks needed.
- Greedy min-cash-flow is the standard. Don't oversell it as optimal.

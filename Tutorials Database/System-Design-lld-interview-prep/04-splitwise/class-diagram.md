# Splitwise — Class Diagram

```mermaid
classDiagram
    class User { -id; -name; -email; -defaultCurrency }
    class Group {
      -id; -name; -currency; -members[]; -createdBy
      +addMember(u) void
      +removeMember(u) void
    }
    class GroupMember { -groupId; -userId; -role; -joinedAt }
    class Expense {
      -id; -groupId; -paidBy; -totalAmount; -currency; -splits[]; -description; -createdAt; -voided
      +totalShare() Money
    }
    class Split { -expenseId; -userId; -share }
    class Settlement { -id; -groupId; -fromUser; -toUser; -amount; -currency; -at }
    class Balance { -groupId; -fromUser; -toUser; -amount; -currency; -version }

    class ISplitStrategy {
      <<interface>>
      +split(total, participants, params) Map~userId, Money~
    }
    class EqualSplit
    class ExactSplit
    class PercentSplit
    class ShareSplit
    class SplitStrategyFactory { +from(type) ISplitStrategy }

    class ExpenseService {
      +addExpense(cmd) Expense
      +editExpense(id, patch) Expense
      +voidExpense(id) void
    }
    class SettlementService {
      +settleUp(from, to, amount) Settlement
    }
    class BalanceService {
      +groupBalances(groupId) Balance[]
      +userBalances(userId) Map~userId, Money~
      +simplify(groupId) TransferList
    }
    class DebtSimplifier { +simplify(balances) Transfer[] }

    Group "1" o-- "*" GroupMember
    GroupMember --> User
    Expense "1" *-- "1..*" Split
    Expense --> Group
    Expense --> User : paidBy
    Settlement --> Group
    Settlement --> User : from
    Settlement --> User : to
    Balance --> Group
    ISplitStrategy <|.. EqualSplit
    ISplitStrategy <|.. ExactSplit
    ISplitStrategy <|.. PercentSplit
    ISplitStrategy <|.. ShareSplit
    SplitStrategyFactory ..> ISplitStrategy
    ExpenseService --> ISplitStrategy
    BalanceService --> DebtSimplifier
```

## Explanation

- **Group** is the consistency boundary for balance updates. All expenses, settlements, and balances are scoped to a group.
- **Expense** is composed of **Splits** — the per-participant shares. Sum of splits must equal the expense total (enforced at the strategy level).
- **Balance** is the materialized view: one row per ordered `(from, to)` pair per group. Updated transactionally with each expense/settlement.
- **Strategy + Factory**: `SplitStrategyFactory.from(EXACT)` returns an `ExactSplit` instance, encapsulating its own validation.
- **DebtSimplifier** is a domain service — pure function over balances → list of transfers.
- **Relationships**:
  - Composition: `Expense *-- Split`. Splits don't exist without the expense.
  - Aggregation: `Group o-- Member`. Members predate / outlive group membership.
  - Dependency: `BalanceService ..> DebtSimplifier`. Used but not owned.

## Why this shape

Maintaining `Balance` as a first-class entity (not derived on every query) is the central architectural decision. It costs writes (we mutate balance rows during expense add) but the read path becomes O(1) per pair instead of O(history).

The Split entity is separate from Expense so that:
- Validation is per-split (e.g., `ExactSplit` checks sum).
- New expense edits (e.g., re-distributing among same participants) don't require schema changes.
- Audit + display of "who owes how much for this expense" is direct.

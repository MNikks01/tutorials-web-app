# Wallet System — Class Diagram

```mermaid
classDiagram
    class User { -id; -name; -email; -kycStatus }
    class Wallet { -id; -userId; -status; -createdAt }
    class Account {
      -id; -walletId; -currency; -balanceMinor; -availableMinor; -heldMinor; -version
    }
    class Transaction {
      -id; -type; -status; -amountMinor; -currency; -createdAt; -idempotencyKey; -railRef
    }
    class LedgerEntry {
      -id; -transactionId; -accountId; -direction; -amountMinor; -currency; -postedAt
    }
    class Hold {
      -id; -accountId; -amountMinor; -expiresAt; -status
    }
    class PaymentMethod { -id; -userId; -type; -details; -status }
    class FXRate { -from; -to; -rate; -asOf }

    class IFundingStrategy {
      <<interface>>
      +charge(method, amount, idempKey) RailResult
      +payout(method, amount, idempKey) RailResult
    }
    class BankAchFunding
    class CardFunding
    class UpiFunding

    class IRiskCheck { <<interface>> +evaluate(txn) RiskDecision }
    class VelocityCheck
    class GeoCheck
    class AmlCheck

    class TransactionService {
      +topUp(...) Transaction
      +transfer(...) Transaction
      +pay(...) Transaction
      +withdraw(...) Transaction
      +refund(...) Transaction
    }
    class LedgerService { +post(entries[]) void }
    class BalanceService { +getBalance(accountId) Money; +getStatement(...) Page~Entry~ }
    class HoldService { +create(...) Hold; +capture(holdId, amount) void; +release(holdId) void }
    class ReconciliationJob { +runDaily() void }

    User "1" -- "1" Wallet
    Wallet "1" o-- "*" Account
    Transaction "1" o-- "2..*" LedgerEntry
    Account "1" o-- "*" LedgerEntry
    Account "1" o-- "*" Hold
    User "1" o-- "*" PaymentMethod
    TransactionService --> LedgerService
    TransactionService --> IFundingStrategy
    TransactionService --> IRiskCheck
    IFundingStrategy <|.. BankAchFunding
    IFundingStrategy <|.. CardFunding
    IFundingStrategy <|.. UpiFunding
    IRiskCheck <|.. VelocityCheck
    IRiskCheck <|.. GeoCheck
    IRiskCheck <|.. AmlCheck
```

## Explanation

- **Wallet** is the customer container. A user may have one wallet with multiple **Account**s, one per currency.
- **Account** is the unit of balance. It carries materialized `balanceMinor` and `availableMinor (= balance − held)` for fast reads.
- **Transaction** is an envelope: a user-visible "thing that happened". It owns 2+ **LedgerEntry** records.
- **LedgerEntry** is double-entry primitive. `direction ∈ DEBIT | CREDIT`. The sum (per currency) across entries in a transaction must equal zero (with FX revenue absorbing spreads).
- **Hold** reserves part of an account's balance for a pending transaction (typical for card authorizations).
- **FXRate** snapshots the rate used by a transaction — critical for audits.

### Relationships

- Composition: `Transaction *-- LedgerEntry`. Entries are atomically bound to their transaction.
- Aggregation: `Account o-- LedgerEntry` (entries reference accounts but aren't owned by them).
- Strategy: `IFundingStrategy`, `IRiskCheck` realized per rail / per rule.

### Invariant: zero-sum per currency

For every transaction:
```
Σ credits(currency=X) − Σ debits(currency=X) = 0 for each X
```

FX transactions use an "FX trading account" to absorb the cross-currency residual:
```
Debit USD wallet 100
Credit INR wallet 8300       (at 83 INR/USD)
Debit FX-INR-revenue 8300
Credit FX-USD-revenue 100
```

The "FX revenue" lines absorb the spread that would otherwise break the zero-sum invariant.

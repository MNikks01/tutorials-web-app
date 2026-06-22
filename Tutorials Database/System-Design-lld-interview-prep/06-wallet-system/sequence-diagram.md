# Wallet System — Sequence Diagrams

## 1. Top-Up from Bank

```mermaid
sequenceDiagram
    actor User
    participant API as TransactionService
    participant Risk as RiskCheck
    participant Fund as FundingStrategy
    participant DB
    participant PSP as Bank Rail
    participant Out as Outbox

    User->>API: POST /transactions/topup {amount, method, idemKey}
    API->>DB: idempotency check
    alt replay
        DB-->>API: existing txn id
        API-->>User: 200 (existing)
    else new
        API->>DB: INSERT txn (PENDING)
        API->>Risk: evaluate(txn)
        Risk-->>API: APPROVE
        API->>Fund: charge(method, amount, idemKey)
        Fund->>PSP: debit bank
        PSP-->>Fund: success(railRef)
        Fund-->>API: success
        API->>DB: BEGIN
        API->>DB: UPDATE txn SET status='SUCCEEDED', rail_ref=$
        API->>DB: INSERT ledger_entry (account=user, DEBIT? CREDIT?) — credit user, debit external clearing
        API->>DB: UPDATE accounts SET balance += amount WHERE id = user_account
        API->>DB: INSERT outbox (TransactionSucceeded)
        API->>DB: COMMIT
        API-->>User: 201
    end
```

## 2. P2P Transfer (Single Shard)

```mermaid
sequenceDiagram
    actor A
    participant API
    participant DB
    A->>API: POST /transfers {from:A, to:B, amount, idemKey}
    API->>DB: idempotency check
    API->>DB: BEGIN
    API->>DB: SELECT * FROM accounts WHERE id IN (A,B) FOR UPDATE
    Note over DB: lock order: smaller id first to prevent deadlock
    alt A.balance >= amount
        API->>DB: INSERT txn (SUCCEEDED)
        API->>DB: INSERT ledger_entry (A, DEBIT)
        API->>DB: INSERT ledger_entry (B, CREDIT)
        API->>DB: UPDATE accounts SET balance = balance - amount WHERE id=A
        API->>DB: UPDATE accounts SET balance = balance + amount WHERE id=B
        API->>DB: COMMIT
    else insufficient
        API->>DB: ROLLBACK
        API-->>A: 422 INSUFFICIENT_FUNDS
    end
```

## 3. Cross-Shard Transfer (Saga)

```mermaid
sequenceDiagram
    actor A
    participant Coord as TransferCoordinator
    participant SA as Shard A
    participant SB as Shard B
    participant Out as Outbox

    A->>Coord: transfer A→B
    Coord->>SA: debit A (txn PENDING)
    SA-->>Coord: ok
    Coord->>SA: INSERT outbox CreditPending(txnId, B, amount)
    Note over SB: outbox relay picks up
    SB->>SB: credit B
    SB->>SB: emit CreditCompleted
    Note over SA: completion listener
    SA->>SA: mark txn SUCCEEDED
    Coord-->>A: success
    Note over Coord: on failure → publish CompensateDebit; SA reverses
```

## 4. Card Auth → Capture (with Hold)

```mermaid
sequenceDiagram
    actor Merchant
    participant API
    participant DB
    participant PSP
    Merchant->>API: POST /payments/authorize {amount}
    API->>DB: BEGIN
    API->>DB: lock user account FOR UPDATE
    API->>DB: INSERT hold(amount, expiresAt = now+7d)
    API->>DB: UPDATE accounts SET held = held + amount, available = available - amount
    API->>DB: INSERT ledger pair (DEBIT user, CREDIT pending_holds)
    API->>DB: INSERT txn (PENDING)
    API->>DB: COMMIT
    API-->>Merchant: holdId

    Merchant->>API: POST /payments/capture {holdId, amount}
    API->>DB: BEGIN
    API->>DB: lock hold + account
    alt capture <= hold
        API->>DB: ledger reversal: DEBIT pending_holds, CREDIT user (release hold)
        API->>DB: real ledger: DEBIT user, CREDIT merchant
        API->>DB: UPDATE accounts (held -= amount, balance -= captured)
        API->>DB: UPDATE txn SUCCEEDED
        API->>DB: COMMIT
    end
```

## 5. Refund

```mermaid
sequenceDiagram
    actor User
    participant API
    participant DB
    User->>API: POST /transactions/{id}/refund {amount?, reason}
    API->>DB: lock original txn + accounts
    API->>DB: validate amount <= refundable_remaining
    API->>DB: INSERT refund txn linked to original
    API->>DB: INSERT inverse ledger pair (credit user, debit merchant)
    API->>DB: UPDATE accounts (balance moves)
    API->>DB: COMMIT
```

## 6. Reconciliation

```mermaid
sequenceDiagram
    participant Job as ReconciliationJob
    participant DB
    participant Alert as PagerDuty

    Job->>DB: SELECT account_id, SUM(amount * direction) AS sum FROM ledger GROUP BY account_id
    DB-->>Job: ledger sums
    Job->>DB: SELECT account_id, balance_minor FROM accounts
    DB-->>Job: materialized balances
    Job->>Job: diff = sum - balance per account
    alt any diff != 0
        Job->>Alert: page on-call with diff details
    end
```

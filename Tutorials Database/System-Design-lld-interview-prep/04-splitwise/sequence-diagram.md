# Splitwise — Sequence Diagrams

## 1. Add Expense

```mermaid
sequenceDiagram
    actor User
    participant API as ExpenseService
    participant Strat as SplitStrategy
    participant DB as Postgres
    participant Bus as EventBus

    User->>API: POST /expenses {groupId, paidBy, total, type, participants}
    API->>Strat: split(total, participants)
    Strat-->>API: shares per participant
    API->>DB: BEGIN
    API->>DB: INSERT INTO expenses
    API->>DB: INSERT INTO splits
    loop for each participant != paidBy
      API->>DB: UPDATE balances SET amount=amount+share WHERE group_id=$g AND from_user=$participant AND to_user=$paidBy
      Note over DB: row may not exist → ON CONFLICT INSERT
    end
    API->>DB: COMMIT
    API->>Bus: publish ExpenseAdded
    API-->>User: 201 expense
```

## 2. Settle Up

```mermaid
sequenceDiagram
    actor User
    participant API as SettlementService
    participant DB

    User->>API: POST /settlements {groupId, from, to, amount}
    API->>DB: BEGIN
    API->>DB: INSERT INTO settlements
    API->>DB: UPDATE balances SET amount=amount-amount WHERE group_id=$g AND from_user=$from AND to_user=$to
    API->>DB: COMMIT
    API-->>User: 201 settlement, updatedBalance
```

## 3. View Group Balances

```mermaid
sequenceDiagram
    actor User
    participant API as BalanceService
    participant Cache as Redis
    participant DB

    User->>API: GET /groups/{id}/balances
    API->>Cache: balances:{groupId}
    alt cache hit
        Cache-->>API: balances
    else miss
        API->>DB: SELECT * FROM balances WHERE group_id=$g
        DB-->>API: rows
        API->>Cache: SET balances:{groupId} (TTL 60s)
    end
    API-->>User: balances per pair
```

## 4. Simplify Debts

```mermaid
sequenceDiagram
    actor User
    participant API as BalanceService
    participant Sim as DebtSimplifier
    participant DB

    User->>API: POST /groups/{id}/simplify
    API->>DB: SELECT * FROM balances WHERE group_id=$g (FOR UPDATE on group lock row)
    DB-->>API: balances
    API->>Sim: simplify(balances)
    Sim-->>API: transfers[]
    Note over API: present to user; user can then materialize as settlements
    API-->>User: transfers[]
```

The "simplify" call is **read-only**. It returns a recommended set of transfers. The user (or an explicit follow-up call) creates settlement rows to materialize them.

## 5. Concurrent Expense Adds

```mermaid
sequenceDiagram
    actor U1
    actor U2
    participant DB
    par
        U1->>DB: UPDATE balances SET amount=amount+10 (for pair X→Y)
    and
        U2->>DB: UPDATE balances SET amount=amount+20 (for pair X→Y)
    end
    Note over DB: PG row-level lock serializes; both apply correctly
    DB-->>U1: ok (amount went 0→10)
    DB-->>U2: ok (amount went 10→30)
```

The DB row lock means both updates apply in sequence with no lost write — even though they overlapped at the API.

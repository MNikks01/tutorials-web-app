# Module 9: Transactions and ACID

## Introduction

A transaction is a group of operations that must succeed or fail as a unit. ACID — Atomicity, Consistency, Isolation, Durability — is the set of guarantees that make this possible. Understanding transactions is what separates developers who build apps from engineers who build reliable systems.

## Why It Exists

Consider a bank transfer: debit $100 from account A, credit $100 to account B. If the system crashes between the debit and credit, money disappears. Transactions prevent this by guaranteeing both operations happen, or neither does.

## Problem It Solves

```mermaid
sequenceDiagram
    participant App
    participant DB
    
    Note over App,DB: Without transactions
    App->>DB: UPDATE accounts SET balance = balance - 100 WHERE id = 'A'
    Note over DB: ✅ Balance A: $900
    Note over App,DB: 💥 Server crashes here
    App->>DB: UPDATE accounts SET balance = balance + 100 WHERE id = 'B'
    Note over DB: ❌ Never executed. $100 vanished.
    
    Note over App,DB: With transactions
    App->>DB: BEGIN
    App->>DB: UPDATE accounts SET balance = balance - 100 WHERE id = 'A'
    App->>DB: UPDATE accounts SET balance = balance + 100 WHERE id = 'B'
    App->>DB: COMMIT
    Note over DB: If crash before COMMIT → ROLLBACK. Money is safe.
```

## Core Concepts

### ACID Properties

#### Atomicity — "All or Nothing"

```sql
BEGIN;
  UPDATE accounts SET balance = balance - 100 WHERE id = 'A';
  UPDATE accounts SET balance = balance + 100 WHERE id = 'B';
COMMIT;
-- If ANY statement fails, ALL changes are rolled back.
```

**Implementation**: PostgreSQL uses the WAL (Write-Ahead Log). Changes are written to WAL first. On crash, uncommitted transactions are rolled back during recovery.

#### Consistency — "Rules Are Always Enforced"

The database moves from one valid state to another. Constraints (CHECK, FOREIGN KEY, UNIQUE, NOT NULL) are enforced at transaction boundaries.

```sql
-- This transaction will fail and roll back:
BEGIN;
  INSERT INTO orders (user_id, total) VALUES (999, 50.00);
  -- ERROR: foreign key violation — user 999 doesn't exist
  -- Entire transaction is rolled back
COMMIT;
```

#### Isolation — "Concurrent Transactions Don't Interfere"

Multiple transactions running simultaneously should produce the same result as if they ran sequentially.

```mermaid
graph TD
    subgraph "Isolation Levels (weakest → strongest)"
        A[Read Uncommitted] --> B[Read Committed]
        B --> C[Repeatable Read]
        C --> D[Serializable]
    end
```

| Isolation Level | Dirty Read | Non-Repeatable Read | Phantom Read | Performance |
|----------------|-----------|-------------------|-------------|-------------|
| **Read Uncommitted** | Possible | Possible | Possible | Fastest |
| **Read Committed** | Prevented | Possible | Possible | Fast (PostgreSQL default) |
| **Repeatable Read** | Prevented | Prevented | Possible* | Medium |
| **Serializable** | Prevented | Prevented | Prevented | Slowest |

*PostgreSQL's Repeatable Read also prevents phantom reads (it uses snapshot isolation).

**Anomalies explained:**

```sql
-- DIRTY READ: Transaction A reads uncommitted data from Transaction B
-- Tx B: UPDATE products SET price = 0 WHERE id = 1;  (not committed yet)
-- Tx A: SELECT price FROM products WHERE id = 1;  → reads 0 (wrong!)
-- Tx B: ROLLBACK;  → price was never 0

-- NON-REPEATABLE READ: Same query returns different results within one transaction
-- Tx A: SELECT price FROM products WHERE id = 1;  → 100
-- Tx B: UPDATE products SET price = 200 WHERE id = 1; COMMIT;
-- Tx A: SELECT price FROM products WHERE id = 1;  → 200 (different!)

-- PHANTOM READ: New rows appear in a repeated query
-- Tx A: SELECT COUNT(*) FROM orders WHERE status = 'pending';  → 10
-- Tx B: INSERT INTO orders (status) VALUES ('pending'); COMMIT;
-- Tx A: SELECT COUNT(*) FROM orders WHERE status = 'pending';  → 11 (phantom!)
```

#### Durability — "Committed Data Survives Crashes"

Once COMMIT returns, the data is safe even if the server loses power immediately after.

**Implementation**: The WAL is fsynced to disk on COMMIT. Even if data pages haven't been written to disk yet, the WAL contains enough information to reconstruct the committed state during recovery.

```mermaid
sequenceDiagram
    participant App
    participant PG as PostgreSQL
    participant WAL as WAL (Disk)
    participant Data as Data Pages (Disk)

    App->>PG: COMMIT
    PG->>WAL: Write WAL record + fsync
    WAL-->>PG: Confirmed on disk
    PG-->>App: COMMIT OK
    Note over PG,Data: Data pages written later (checkpoint)
    
    Note over PG: If crash here...
    Note over PG: Recovery: replay WAL → reconstruct data pages
```

### Transaction Control in Node.js

```javascript
const { Pool } = require('pg');
const pool = new Pool({ connectionString: 'postgresql://...' });

async function transferFunds(fromId, toId, amount) {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    
    // Check sufficient balance
    const { rows } = await client.query(
      'SELECT balance FROM accounts WHERE id = $1 FOR UPDATE', // FOR UPDATE = row lock
      [fromId]
    );
    
    if (rows[0].balance < amount) {
      throw new Error('Insufficient funds');
    }
    
    await client.query(
      'UPDATE accounts SET balance = balance - $1 WHERE id = $2',
      [amount, fromId]
    );
    
    await client.query(
      'UPDATE accounts SET balance = balance + $1 WHERE id = $2',
      [amount, toId]
    );
    
    await client.query('COMMIT');
    return { success: true };
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
}
```

### Savepoints

```sql
BEGIN;
  INSERT INTO orders (user_id, total) VALUES (1, 100);
  SAVEPOINT before_items;
  
  INSERT INTO order_items (order_id, product_id, quantity) VALUES (1, 999, 1);
  -- ERROR: product 999 doesn't exist
  
  ROLLBACK TO SAVEPOINT before_items;
  -- Order insert is preserved, item insert is rolled back
  
  INSERT INTO order_items (order_id, product_id, quantity) VALUES (1, 1, 1);
  -- This succeeds
COMMIT;
```

### Locking

```sql
-- Row-level lock: prevents other transactions from modifying this row
SELECT * FROM products WHERE id = 1 FOR UPDATE;

-- Advisory lock: application-level locking
SELECT pg_advisory_lock(42);  -- Lock ID 42
-- ... do exclusive work ...
SELECT pg_advisory_unlock(42);

-- Skip locked rows (useful for job queues)
SELECT * FROM tasks 
WHERE status = 'pending' 
ORDER BY created_at 
LIMIT 1 
FOR UPDATE SKIP LOCKED;
```

### Deadlocks

```mermaid
graph TD
    TxA["Tx A: Locks Row 1, Waiting for Row 2"] --> TxB
    TxB["Tx B: Locks Row 2, Waiting for Row 1"] --> TxA
    
    style TxA fill:#ffcdd2
    style TxB fill:#ffcdd2
```

PostgreSQL detects deadlocks automatically and aborts one transaction. To prevent deadlocks: always acquire locks in a consistent order (e.g., always lock the lower ID first).

### MongoDB Transactions

```javascript
const session = client.startSession();

try {
  session.startTransaction({
    readConcern: { level: 'snapshot' },
    writeConcern: { w: 'majority' },
    readPreference: 'primary'
  });

  await orders.insertOne({ userId, total: 100 }, { session });
  await inventory.updateOne(
    { productId, stock: { $gte: 1 } },
    { $inc: { stock: -1 } },
    { session }
  );

  await session.commitTransaction();
} catch (error) {
  await session.abortTransaction();
  throw error;
} finally {
  session.endSession();
}
```

**Key difference**: MongoDB transactions work across documents and collections since v4.0, but they're heavier than PostgreSQL transactions. In MongoDB, design your schema to minimize the need for multi-document transactions.

## Performance Considerations

| Factor | Impact |
|--------|--------|
| **Long-running transactions** | Hold locks longer → block other transactions → throughput drops |
| **Serializable isolation** | 10-30% slower than Read Committed due to conflict checking |
| **FOR UPDATE** | Blocks other transactions from reading/updating the locked row |
| **Large transactions** | Generate large WAL entries, slow down replication |
| **Deadlocks** | Cause transaction retries, add latency |

## Common Mistakes

1. **Not using transactions** for multi-step operations
2. **Long-running transactions** — keep transactions short (milliseconds, not seconds)
3. **Forgetting ROLLBACK** in error handlers
4. **Not handling deadlocks** — retry the transaction on deadlock error
5. **Using Serializable everywhere** — Read Committed is sufficient for most workloads
6. **Holding transactions open during external API calls** — the lock blocks other transactions while you wait for HTTP

## Best Practices

1. Keep transactions as short as possible
2. Always use try/catch/finally with ROLLBACK in the catch
3. Use `FOR UPDATE SKIP LOCKED` for job queue patterns
4. Set statement_timeout to prevent runaway queries from holding locks forever
5. Use Read Committed as default; upgrade to Repeatable Read only when needed
6. Acquire locks in consistent order to prevent deadlocks
7. In MongoDB, design schemas to avoid multi-document transactions when possible

## Hands-On Labs

### Lab 1: Bank Transfer
Implement a money transfer system with proper transaction handling, balance checking, and error handling in Node.js.

### Lab 2: Concurrent Ticket Booking
Simulate 100 concurrent users trying to book the last 10 seats. Use `FOR UPDATE SKIP LOCKED` to prevent double-booking.

## Interview Questions

1. **Q: Explain ACID properties.**
   A: Atomicity — all operations in a transaction succeed or all fail. Consistency — the database moves from one valid state to another, enforcing constraints. Isolation — concurrent transactions don't interfere with each other. Durability — once committed, data survives crashes. PostgreSQL implements these through WAL (atomicity/durability), constraints (consistency), and MVCC (isolation).

2. **Q: What is the difference between optimistic and pessimistic locking?**
   A: Pessimistic locking (`SELECT FOR UPDATE`) locks the row immediately, blocking others. Use when conflicts are frequent. Optimistic locking uses a version column — read the version, do your work, update only if the version hasn't changed. Use when conflicts are rare. Optimistic avoids holding locks but requires retry logic.

3. **Q: How would you implement a job queue using PostgreSQL?**
   A: Use a table with job status. Workers: `SELECT * FROM jobs WHERE status = 'pending' ORDER BY created_at LIMIT 1 FOR UPDATE SKIP LOCKED`. This locks exactly one unclaimed job per worker. On completion, update status to 'completed'. On failure, ROLLBACK releases the lock. Add a timeout mechanism for stuck jobs.

## Summary

Transactions and ACID are the foundation of data integrity. Understanding isolation levels, locking strategies, and the WAL mechanism lets you build systems that handle concurrent users, survive crashes, and maintain correct data. The shift from MongoDB's "design to avoid transactions" to PostgreSQL's "transactions are cheap, use them freely" is a key mindset change.

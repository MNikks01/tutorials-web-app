# Module 4: Relational Databases — Theory and Architecture

## Introduction

Relational databases are the backbone of most production systems. Even in a world of NoSQL, the majority of business-critical data — financial transactions, user accounts, inventory, orders — lives in relational databases. As a MongoDB-first developer, understanding relational databases fundamentally changes how you think about data.

## Why It Exists

The relational model exists because data has relationships, and those relationships need guarantees. When you transfer money from account A to account B, you need a guarantee that both the debit and credit happen, or neither does. Relational databases provide this through ACID transactions, foreign key constraints, and a mathematical foundation (relational algebra) that makes queries predictable and optimizable.

## Problem It Solves

- **Data integrity**: Foreign keys prevent orphaned records
- **Consistency**: Constraints enforce business rules at the database level
- **Complex queries**: JOINs let you answer questions across related data
- **ACID transactions**: Multi-statement operations are atomic
- **Standardized language**: SQL works across PostgreSQL, MySQL, Oracle, SQL Server

## Internal Architecture

```mermaid
graph TD
    Client[Client Connection] -->|SQL Query| ConnMgr[Connection Manager]
    ConnMgr --> Parser[SQL Parser]
    Parser -->|Abstract Syntax Tree| Analyzer[Semantic Analyzer]
    Analyzer -->|Validated AST| Optimizer[Query Optimizer]
    Optimizer -->|Execution Plan| Executor[Query Executor]
    
    Executor --> BufferMgr[Buffer Manager]
    BufferMgr --> DiskMgr[Disk Manager]
    
    Executor --> TxnMgr[Transaction Manager]
    TxnMgr --> LockMgr[Lock Manager]
    TxnMgr --> WAL[Write-Ahead Log]
    WAL --> DiskMgr
    
    subgraph "Memory"
        BufferMgr --> BufferPool[Buffer Pool / Shared Memory]
    end
    
    subgraph "Disk"
        DiskMgr --> DataFiles[Data Files - Tables]
        DiskMgr --> IndexFiles[Index Files - B-trees]
        DiskMgr --> WALFiles[WAL Files]
    end
```

### How a Query Executes

```mermaid
sequenceDiagram
    participant App as Node.js App
    participant PG as PostgreSQL
    participant Parser as Parser
    participant Optimizer as Optimizer
    participant Executor as Executor
    participant Buffer as Buffer Pool
    participant Disk as Disk

    App->>PG: SELECT * FROM users WHERE id = 5
    PG->>Parser: Parse SQL to AST
    Parser->>Optimizer: Generate execution plans
    Optimizer->>Optimizer: Cost estimation for each plan
    Optimizer->>Executor: Choose cheapest plan
    Executor->>Buffer: Request page containing id=5
    Buffer->>Buffer: Page in cache?
    alt Cache hit
        Buffer->>Executor: Return page from memory
    else Cache miss
        Buffer->>Disk: Read page from disk
        Disk->>Buffer: Return page
        Buffer->>Executor: Return page
    end
    Executor->>App: Return row
```

### Storage: Pages and Tuples

Relational databases store data in fixed-size **pages** (typically 8KB in PostgreSQL, 16KB in MySQL). Each page contains multiple **tuples** (rows).

```
┌─────────────────────────────────────┐
│           Page Header               │
│  (LSN, checksum, free space info)   │
├─────────────────────────────────────┤
│  Item Pointer 1 → Tuple 1          │
│  Item Pointer 2 → Tuple 2          │
│  Item Pointer 3 → Tuple 3          │
│  ...                                │
├─────────────────────────────────────┤
│         Free Space                  │
├─────────────────────────────────────┤
│  Tuple 3: (id=3, name='Charlie')   │
│  Tuple 2: (id=2, name='Bob')       │
│  Tuple 1: (id=1, name='Alice')     │
└─────────────────────────────────────┘
```

Tuples grow from the bottom up; item pointers grow from the top down. When they meet, the page is full.

## Core Concepts

### 1. Tables, Rows, and Columns

```sql
CREATE TABLE users (
    id          SERIAL PRIMARY KEY,          -- auto-incrementing integer
    email       VARCHAR(255) UNIQUE NOT NULL, -- unique constraint
    name        VARCHAR(100) NOT NULL,
    age         INTEGER CHECK (age >= 0),     -- check constraint
    role        VARCHAR(20) DEFAULT 'user',   -- default value
    created_at  TIMESTAMP DEFAULT NOW(),
    updated_at  TIMESTAMP DEFAULT NOW()
);
```

Compare with your Mongoose schema:

```javascript
const userSchema = new mongoose.Schema({
  email:     { type: String, unique: true, required: true },
  name:      { type: String, required: true },
  age:       { type: Number, min: 0 },
  role:      { type: String, default: 'user' },
  createdAt: { type: Date, default: Date.now },
  updatedAt: { type: Date, default: Date.now }
});
```

The key difference: in PostgreSQL, constraints are enforced by the database engine. In MongoDB with Mongoose, they're enforced by the application library — bypass Mongoose and the constraints disappear.

### 2. Primary Keys

Every row must be uniquely identifiable:

| Strategy | Pros | Cons |
|----------|------|------|
| `SERIAL` (auto-increment) | Simple, ordered, small | Single point of generation, predictable |
| `UUID` | Globally unique, no coordination | 128 bits (4x larger), random I/O on indexes |
| `ULID` | Globally unique + time-ordered | 128 bits, less common |
| Natural key (email) | Meaningful | Can change, often larger |

### 3. Foreign Keys

Foreign keys enforce referential integrity — you can't have an order referencing a non-existent user:

```sql
CREATE TABLE orders (
    id SERIAL PRIMARY KEY,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    total DECIMAL(10,2) NOT NULL,
    status VARCHAR(20) NOT NULL DEFAULT 'pending'
);

-- This fails if user 999 doesn't exist:
INSERT INTO orders (user_id, total) VALUES (999, 50.00);
-- ERROR: insert or update on table "orders" violates foreign key constraint

-- ON DELETE CASCADE: deleting a user deletes their orders
-- ON DELETE SET NULL: deleting a user sets order.user_id to NULL
-- ON DELETE RESTRICT: can't delete a user who has orders
```

### 4. Data Types

| PostgreSQL Type | MongoDB Equivalent | Use Case |
|----------------|-------------------|----------|
| `INTEGER` | `Number` | Counts, IDs |
| `BIGINT` | `Number` (limited) | Large counts, timestamps |
| `DECIMAL(p,s)` | `Decimal128` | Money (never use FLOAT for money) |
| `VARCHAR(n)` | `String` | Variable-length text |
| `TEXT` | `String` | Unlimited text |
| `BOOLEAN` | `Boolean` | True/false |
| `TIMESTAMP` | `Date` | Date and time |
| `JSONB` | Native BSON | Semi-structured data |
| `UUID` | (manual) | Globally unique IDs |
| `ARRAY` | `Array` | Lists of values |
| `INET` | (manual) | IP addresses |

### 5. Constraints

Constraints enforce data integrity at the database level:

```sql
CREATE TABLE products (
    id SERIAL PRIMARY KEY,                                    -- uniqueness
    sku VARCHAR(50) UNIQUE NOT NULL,                          -- business uniqueness
    name VARCHAR(255) NOT NULL,                               -- required field
    price DECIMAL(10,2) NOT NULL CHECK (price > 0),           -- range validation
    stock INTEGER NOT NULL DEFAULT 0 CHECK (stock >= 0),      -- non-negative
    category_id INTEGER REFERENCES categories(id),             -- referential integrity
    created_at TIMESTAMP NOT NULL DEFAULT NOW()
);

-- Multi-column unique constraint
ALTER TABLE order_items 
ADD CONSTRAINT unique_order_product UNIQUE (order_id, product_id);
```

## Detailed Examples

### Building an API with PostgreSQL (Node.js)

```javascript
const { Pool } = require('pg');

const pool = new Pool({
  host: 'localhost',
  port: 5432,
  database: 'ecommerce',
  user: 'app_user',
  password: 'secret',
  max: 20,                    // connection pool size
  idleTimeoutMillis: 30000,
  connectionTimeoutMillis: 2000
});

// CREATE
async function createUser(name, email) {
  const result = await pool.query(
    'INSERT INTO users (name, email) VALUES ($1, $2) RETURNING *',
    [name, email]
  );
  return result.rows[0];
}

// READ
async function getUserWithOrders(userId) {
  const result = await pool.query(`
    SELECT u.*, json_agg(o.*) as orders
    FROM users u
    LEFT JOIN orders o ON u.id = o.user_id
    WHERE u.id = $1
    GROUP BY u.id
  `, [userId]);
  return result.rows[0];
}

// TRANSACTION
async function transferMoney(fromId, toId, amount) {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    await client.query(
      'UPDATE accounts SET balance = balance - $1 WHERE user_id = $2',
      [amount, fromId]
    );
    await client.query(
      'UPDATE accounts SET balance = balance + $1 WHERE user_id = $2',
      [amount, toId]
    );
    await client.query('COMMIT');
  } catch (e) {
    await client.query('ROLLBACK');
    throw e;
  } finally {
    client.release();
  }
}
```

## Performance Considerations

- **Connection pooling is mandatory**: Creating a PostgreSQL connection takes ~50ms. A pool of 20 connections handles hundreds of concurrent requests.
- **Prepared statements**: The query planner caches the plan for parameterized queries (`$1, $2`). String concatenation forces re-planning every time.
- **Page size and I/O**: Reading one row still reads an 8KB page. Sequential scans read pages in order (fast); random access reads scattered pages (slow).
- **Buffer pool**: PostgreSQL caches pages in shared memory. A cold database is slow until the working set is cached.

## Security Considerations

- **Always use parameterized queries** — never concatenate user input into SQL
- **Create application-specific database users** with minimal privileges
- **Use row-level security (RLS)** in multi-tenant applications
- **Encrypt connections** with `sslmode=require`

## Scalability Considerations

| Strategy | Complexity | When to Use |
|----------|-----------|-------------|
| Vertical scaling | Low | First approach — bigger machine |
| Connection pooling (PgBouncer) | Low | When connection count is the bottleneck |
| Read replicas | Medium | Read-heavy workloads (>80% reads) |
| Table partitioning | Medium | Large tables (>100M rows) |
| Sharding | High | When a single server can't handle write throughput |

## Common Mistakes

1. **Not using transactions** for multi-step operations
2. **Using `SELECT *`** in production — fetches unnecessary columns
3. **Missing indexes** on foreign key columns
4. **Storing money as FLOAT** — use `DECIMAL(10,2)`
5. **Not setting connection pool limits** — unbounded connections crash the database

## Best Practices

1. Define constraints at the database level, not just in application code
2. Use `RETURNING *` to get the inserted/updated row without a second query
3. Always use parameterized queries
4. Index foreign key columns
5. Use `EXPLAIN ANALYZE` on slow queries
6. Set appropriate connection pool sizes (rule of thumb: 2-3x CPU cores)

## Hands-On Labs

### Lab 1: Set Up PostgreSQL and Create a Schema
Create an e-commerce database with users, products, orders, and order_items tables. Add appropriate constraints and indexes.

### Lab 2: Migrate a Mongoose Schema to PostgreSQL
Take an existing Mongoose schema from one of your projects and create the equivalent PostgreSQL tables with proper constraints.

## Quiz Questions

1. What is the difference between a primary key and a unique constraint?
2. What does `ON DELETE CASCADE` do?
3. Why should you never use FLOAT for monetary values?
4. What is a page in the context of database storage?
5. What is the purpose of the buffer pool?

## Interview Questions

1. **Q: Compare relational and document databases. When would you choose each?**
   A: Relational databases provide ACID transactions, referential integrity via foreign keys, and powerful JOINs. Choose them when data is highly structured and relational — financial systems, e-commerce, any system where data integrity is critical. Document databases provide schema flexibility, horizontal scaling, and natural mapping to object-oriented code. Choose them when your data varies in structure, when you read/write complete documents, or when you need to scale writes horizontally.

2. **Q: What happens internally when you run an INSERT statement?**
   A: The query is parsed into an AST, the optimizer generates an execution plan, the executor finds a page with free space (or allocates a new one), writes the tuple to the page, creates a WAL record for durability, updates any indexes on the table, and returns the result. The actual disk write may be deferred — the WAL guarantees durability even if the data page isn't flushed immediately.

## Summary

Relational databases provide structure, integrity, and powerful querying through SQL. Understanding their internal architecture — pages, buffer pools, WAL, query planning — transforms your ability to write performant queries and debug slow ones. As a MERN developer, adding relational database skills makes you a complete backend engineer.

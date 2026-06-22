# Module 12: MySQL Deep Dive

## Introduction

MySQL is the most widely deployed open-source database. It powers WordPress, Facebook, Uber, GitHub, and most of the early web. While PostgreSQL is often the better technical choice for new projects, understanding MySQL is essential because you will encounter it — in legacy systems, in companies that standardized on it, and in AWS Aurora MySQL.

## Why It Exists

MySQL was designed for speed and simplicity in web applications. It prioritized fast reads, easy setup, and a permissive license. Where PostgreSQL focused on correctness and features, MySQL focused on performance and adoption.

## Internal Architecture

```mermaid
graph TD
    subgraph "MySQL Server Layer"
        ConnPool[Connection Pool]
        Parser[SQL Parser]
        Optimizer[Query Optimizer]
        Cache[Query Cache - deprecated in 8.0]
        Executor[SQL Executor]
    end
    
    subgraph "Storage Engine Layer (pluggable)"
        InnoDB[InnoDB - Default]
        MyISAM[MyISAM - Legacy]
        Memory[Memory Engine]
    end
    
    ConnPool --> Parser --> Optimizer --> Executor
    Executor --> InnoDB
    Executor --> MyISAM
    Executor --> Memory
```

**Key architectural difference from PostgreSQL**: MySQL has a pluggable storage engine architecture. The server layer handles SQL parsing and optimization; the storage engine handles data storage, indexing, and transactions. InnoDB is the default and the only engine you should use in production.

### InnoDB Architecture

```mermaid
graph TD
    subgraph "InnoDB Memory"
        BufPool[Buffer Pool - cached pages]
        ChangeBuffer[Change Buffer - secondary index changes]
        LogBuffer[Log Buffer - redo log writes]
    end
    
    subgraph "InnoDB Disk"
        Tablespace[Tablespaces - .ibd files]
        RedoLog[Redo Log - ib_logfile]
        UndoLog[Undo Log - undo tablespace]
        DoubleWrite[Doublewrite Buffer]
    end
    
    BufPool --> Tablespace
    LogBuffer --> RedoLog
```

### InnoDB vs PostgreSQL: Key Differences

| Feature | InnoDB (MySQL) | PostgreSQL |
|---------|---------------|------------|
| **MVCC** | Undo log (old versions in separate space) | In-place (old versions in same table) |
| **Clustering** | Clustered index on PK (data stored in PK order) | Heap (data stored in insertion order) |
| **Vacuuming** | Purge thread cleans undo log (automatic) | VACUUM process (requires tuning) |
| **Replication** | Binary log (statement or row-based) | WAL streaming |
| **Page size** | 16KB | 8KB |
| **MVCC cleanup** | Automatic purge, no bloat | Requires VACUUM, can bloat |

### Clustered Index (InnoDB's Defining Feature)

In InnoDB, the primary key IS the table. Data is stored in B-tree order by primary key.

```mermaid
graph TD
    subgraph "InnoDB Clustered Index"
        Root["PK Root: [50]"]
        Root --> L["[10, 25]"]
        Root --> R["[75, 100]"]
        L --> Leaf1["PK=1: {name:'Alice', email:'a@x.com'}
        PK=5: {name:'Bob', email:'b@x.com'}"]
        L --> Leaf2["PK=10: {name:'Charlie', ...}
        PK=15: {name:'Dana', ...}"]
    end
```

**Implications:**
- Primary key lookups are extremely fast (data is right there in the leaf)
- Range queries on PK are fast (data is physically ordered)
- Secondary indexes store the PK value (not a row pointer) — secondary index lookups do a second B-tree traversal
- Random UUIDs as PK cause page splits and poor write performance — use auto-increment or ULID

```sql
-- Good PK for InnoDB (sequential)
CREATE TABLE users (
    id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    name VARCHAR(100),
    email VARCHAR(255) UNIQUE
) ENGINE=InnoDB;

-- Bad PK for InnoDB (random UUIDs cause page splits)
CREATE TABLE users_bad (
    id CHAR(36) PRIMARY KEY DEFAULT (UUID()),
    name VARCHAR(100)
) ENGINE=InnoDB;
```

### MySQL-Specific Features

```sql
-- REPLACE: DELETE + INSERT if key exists
REPLACE INTO users (id, name, email) VALUES (1, 'Nikhil', 'n@x.com');

-- INSERT ... ON DUPLICATE KEY UPDATE (MySQL's UPSERT)
INSERT INTO users (email, name) VALUES ('n@x.com', 'Nikhil')
ON DUPLICATE KEY UPDATE name = VALUES(name);

-- GROUP_CONCAT: aggregate strings
SELECT department, GROUP_CONCAT(name ORDER BY name SEPARATOR ', ') as employees
FROM employees GROUP BY department;

-- JSON support (added in 5.7)
CREATE TABLE events (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    data JSON NOT NULL
);

SELECT data->>'$.type' as event_type FROM events;
CREATE INDEX idx_event_type ON events((CAST(data->>'$.type' AS CHAR(50))));
```

### Replication

```mermaid
graph LR
    Primary["Primary (Source)"] -->|Binary Log| Relay["Replica Relay Log"]
    Relay --> Replica["Replica"]
    
    Primary -->|Semi-sync| Replica2["Replica 2"]
```

MySQL replication types:
- **Statement-based (SBR)**: Replicates SQL statements. Compact but non-deterministic functions (NOW(), RAND()) cause issues.
- **Row-based (RBR)**: Replicates actual row changes. Deterministic but verbose.
- **Mixed**: Uses SBR by default, switches to RBR for non-deterministic statements.

```sql
-- Check replication status on replica
SHOW REPLICA STATUS\G

-- Key fields:
-- Seconds_Behind_Source: replication lag in seconds
-- Replica_IO_Running: Yes/No
-- Replica_SQL_Running: Yes/No
```

## Production Use Cases

### MySQL at Scale: Vitess

Facebook, YouTube, and Slack use Vitess — a horizontal sharding middleware for MySQL. It routes queries to the correct shard, handles schema migrations, and provides connection pooling.

```mermaid
graph TD
    App[Application] --> VTGate[VTGate - Query Router]
    VTGate --> VTTablet1[VTTablet - Shard 1]
    VTGate --> VTTablet2[VTTablet - Shard 2]
    VTGate --> VTTablet3[VTTablet - Shard 3]
    VTTablet1 --> MySQL1[MySQL Instance 1]
    VTTablet2 --> MySQL2[MySQL Instance 2]
    VTTablet3 --> MySQL3[MySQL Instance 3]
```

### Using MySQL with Node.js

```javascript
const mysql = require('mysql2/promise');

const pool = mysql.createPool({
  host: 'localhost',
  user: 'app_user',
  password: 'secret',
  database: 'myapp',
  waitForConnections: true,
  connectionLimit: 20,
  queueLimit: 0
});

// Query with parameterized values
const [rows] = await pool.execute(
  'SELECT * FROM users WHERE email = ?',
  ['nikhil@example.com']
);

// Transaction
const conn = await pool.getConnection();
try {
  await conn.beginTransaction();
  await conn.execute('UPDATE accounts SET balance = balance - ? WHERE id = ?', [100, 1]);
  await conn.execute('UPDATE accounts SET balance = balance + ? WHERE id = ?', [100, 2]);
  await conn.commit();
} catch (err) {
  await conn.rollback();
  throw err;
} finally {
  conn.release();
}
```

## Common Mistakes

1. **Using MyISAM** — it has no transactions, no crash recovery, and table-level locking
2. **Random UUIDs as primary key** — causes severe page split fragmentation in InnoDB
3. **Not setting `innodb_buffer_pool_size`** — should be 70-80% of available RAM
4. **Using `utf8` instead of `utf8mb4`** — MySQL's `utf8` only supports 3 bytes (no emoji). Use `utf8mb4`.
5. **Not using `EXPLAIN`** — same mistake as in PostgreSQL

## MySQL vs PostgreSQL: When to Choose

| Factor | Choose MySQL | Choose PostgreSQL |
|--------|-------------|------------------|
| **Existing ecosystem** | WordPress, legacy apps | New applications |
| **Simple read-heavy** | Slightly faster for simple queries | Better optimizer for complex queries |
| **Sharding** | Vitess, ProxySQL mature | Citus, but less mature |
| **AWS** | Aurora MySQL | Aurora PostgreSQL |
| **JSON/advanced types** | Basic JSON support | Superior JSONB, arrays, ranges |
| **Correctness** | Some quirks (silent truncation) | Strict by default |
| **Full-text search** | Basic | Excellent with tsvector |

## Interview Questions

1. **Q: What is the difference between InnoDB and MyISAM?**
   A: InnoDB supports ACID transactions, row-level locking, foreign keys, crash recovery via redo log, and MVCC. MyISAM has no transactions, table-level locking, no foreign keys, and no crash recovery. InnoDB is the only choice for production.

2. **Q: Explain InnoDB's clustered index.**
   A: In InnoDB, the primary key index IS the table — data rows are stored in the B-tree leaf nodes, ordered by primary key. This makes PK lookups and range scans extremely fast. Secondary indexes store the PK value instead of a row pointer, so secondary index lookups require a second B-tree traversal (bookmark lookup) to reach the data.

3. **Q: Why are random UUIDs bad as primary keys in InnoDB?**
   A: Because InnoDB stores data ordered by PK, random UUIDs cause insertions at random positions in the B-tree, leading to page splits, fragmentation, and poor write performance. Sequential IDs (AUTO_INCREMENT) always insert at the end, appending to the B-tree without splits.

## Summary

MySQL's strengths are its simplicity, speed for simple queries, InnoDB's clustered index design, and its massive ecosystem. Its weaknesses are quirky SQL behavior, weaker JSON/array support compared to PostgreSQL, and a less sophisticated query optimizer. Know both — your career will involve both.

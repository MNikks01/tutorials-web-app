# Module 5: SQL Fundamentals

## Introduction

SQL (Structured Query Language) is the lingua franca of relational databases. It's declarative — you describe *what* you want, and the database figures out *how* to get it. This module covers every fundamental SQL operation with internal execution details and performance analysis.

## Why It Exists

SQL was created to give non-programmers access to data. Before SQL, querying required procedural navigation through records. SQL lets you express complex questions in a single statement that the database engine optimizes automatically.

## Problem It Solves

SQL provides a standardized way to create, read, update, and delete data across any relational database. Learn it once, use it everywhere — PostgreSQL, MySQL, SQLite, Oracle, SQL Server.

## Internal Architecture: Query Execution Pipeline

```mermaid
graph TD
    SQL[SQL Statement] --> Lexer[Lexer/Tokenizer]
    Lexer --> Parser[Parser → AST]
    Parser --> Analyzer[Semantic Analyzer]
    Analyzer --> Rewriter[Query Rewriter]
    Rewriter --> Optimizer[Cost-Based Optimizer]
    Optimizer --> Plan[Execution Plan]
    Plan --> Executor[Executor]
    Executor --> Result[Result Set]
```

Every SQL statement goes through this pipeline. The optimizer is the critical piece — it evaluates multiple strategies (sequential scan vs index scan, nested loop join vs hash join) and chooses the cheapest one based on table statistics.

## Core Concepts

### SELECT — Reading Data

```sql
-- Basic SELECT
SELECT name, email FROM users;

-- With alias
SELECT name AS user_name, email AS user_email FROM users;

-- All columns (avoid in production — fetches unnecessary data)
SELECT * FROM users;

-- Computed columns
SELECT name, price, quantity, price * quantity AS total FROM order_items;

-- DISTINCT — remove duplicates
SELECT DISTINCT city FROM addresses;
```

**Internal execution of SELECT:**
1. Parser identifies target columns and source table
2. Optimizer checks: is there an index-only scan possible?
3. Executor scans pages, extracts requested columns from each tuple
4. Results are streamed back to the client

### WHERE — Filtering

```sql
-- Comparison operators
SELECT * FROM products WHERE price > 100;
SELECT * FROM products WHERE price BETWEEN 50 AND 150;
SELECT * FROM users WHERE email LIKE '%@gmail.com';
SELECT * FROM users WHERE role IN ('admin', 'moderator');
SELECT * FROM users WHERE deleted_at IS NULL;

-- Logical operators
SELECT * FROM products 
WHERE price > 50 AND stock > 0 AND category = 'electronics';

SELECT * FROM users 
WHERE role = 'admin' OR (role = 'moderator' AND created_at > '2024-01-01');

-- NOT
SELECT * FROM users WHERE email NOT LIKE '%@test.com';
```

**Performance impact:**
- `WHERE indexed_column = value` → index scan, O(log n)
- `WHERE non_indexed_column = value` → sequential scan, O(n)
- `WHERE column LIKE '%suffix'` → sequential scan (leading wildcard kills indexes)
- `WHERE column LIKE 'prefix%'` → index scan possible

### INSERT — Creating Data

```sql
-- Single row
INSERT INTO users (name, email, role) 
VALUES ('Nikhil', 'nikhil@example.com', 'admin');

-- Multiple rows (much faster than individual INSERTs)
INSERT INTO users (name, email) VALUES 
  ('Alice', 'alice@example.com'),
  ('Bob', 'bob@example.com'),
  ('Charlie', 'charlie@example.com');

-- INSERT with RETURNING (PostgreSQL — get the generated ID)
INSERT INTO users (name, email) 
VALUES ('Nikhil', 'nikhil@example.com') 
RETURNING id, created_at;

-- INSERT from SELECT
INSERT INTO archived_orders (id, user_id, total, created_at)
SELECT id, user_id, total, created_at 
FROM orders 
WHERE status = 'completed' AND created_at < '2023-01-01';

-- UPSERT (INSERT or UPDATE on conflict)
INSERT INTO users (email, name) 
VALUES ('nikhil@example.com', 'Nikhil Updated')
ON CONFLICT (email) DO UPDATE SET name = EXCLUDED.name;
```

**Internal execution of INSERT:**
1. Validate constraints (NOT NULL, CHECK, UNIQUE, FOREIGN KEY)
2. Write a WAL record (for crash recovery)
3. Find a page with free space (or allocate new page)
4. Write the tuple to the page
5. Update all indexes on the table
6. Return confirmation (or RETURNING data)

### UPDATE — Modifying Data

```sql
-- Simple update
UPDATE users SET role = 'senior' WHERE id = 1;

-- Update multiple columns
UPDATE products 
SET price = price * 1.10, updated_at = NOW() 
WHERE category = 'electronics';

-- Update with subquery
UPDATE orders 
SET status = 'cancelled'
WHERE user_id IN (SELECT id FROM users WHERE banned = true);

-- Update with JOIN (PostgreSQL syntax)
UPDATE order_items oi
SET price = p.price
FROM products p
WHERE oi.product_id = p.id AND oi.price != p.price;
```

**Important in PostgreSQL**: UPDATE doesn't modify the tuple in place. It creates a new tuple version and marks the old one as dead. This is MVCC (Multi-Version Concurrency Control) — covered in detail in Module 11.

### DELETE — Removing Data

```sql
-- Delete specific rows
DELETE FROM users WHERE id = 5;

-- Delete with condition
DELETE FROM sessions WHERE expires_at < NOW();

-- Delete with subquery
DELETE FROM order_items 
WHERE order_id IN (SELECT id FROM orders WHERE status = 'cancelled');

-- TRUNCATE — fast delete all rows (doesn't fire triggers, not transactional in MySQL)
TRUNCATE TABLE temp_data;

-- Soft delete pattern (preferred in production)
UPDATE users SET deleted_at = NOW() WHERE id = 5;
-- Then filter: SELECT * FROM users WHERE deleted_at IS NULL;
```

### ORDER BY — Sorting

```sql
-- Ascending (default)
SELECT * FROM products ORDER BY price ASC;

-- Descending
SELECT * FROM products ORDER BY created_at DESC;

-- Multiple columns
SELECT * FROM products ORDER BY category ASC, price DESC;

-- Sorting with NULLs
SELECT * FROM products ORDER BY discount NULLS LAST;
```

**Performance**: ORDER BY without an index requires sorting the entire result set in memory (or on disk if it exceeds `work_mem`). An index on the ORDER BY column avoids the sort.

### LIMIT and OFFSET — Pagination

```sql
-- First 10 results
SELECT * FROM products ORDER BY created_at DESC LIMIT 10;

-- Page 3 (items 21-30)
SELECT * FROM products ORDER BY created_at DESC LIMIT 10 OFFSET 20;
```

**Performance problem with OFFSET:**
```
OFFSET 0:     Scan 10 rows, return 10
OFFSET 1000:  Scan 1010 rows, discard 1000, return 10
OFFSET 100000: Scan 100010 rows, discard 100000, return 10
```

OFFSET gets slower as the page number increases. For large datasets, use **cursor-based pagination**:

```sql
-- Instead of OFFSET, use the last seen value:
SELECT * FROM products 
WHERE created_at < '2024-01-15T10:30:00Z'  -- cursor from previous page
ORDER BY created_at DESC 
LIMIT 10;
```

### GROUP BY and Aggregates

```sql
-- Count users per role
SELECT role, COUNT(*) as user_count 
FROM users 
GROUP BY role;

-- Total revenue per product
SELECT p.name, SUM(oi.quantity * oi.price) as revenue
FROM order_items oi
JOIN products p ON oi.product_id = p.id
GROUP BY p.name
ORDER BY revenue DESC;

-- Aggregate functions
SELECT 
  COUNT(*) as total_orders,
  SUM(total) as total_revenue,
  AVG(total) as avg_order_value,
  MIN(total) as smallest_order,
  MAX(total) as largest_order
FROM orders
WHERE status = 'completed';
```

### HAVING — Filtering Aggregates

```sql
-- Categories with more than 100 products
SELECT category, COUNT(*) as product_count
FROM products
GROUP BY category
HAVING COUNT(*) > 100;

-- Customers who spent more than $1000
SELECT user_id, SUM(total) as total_spent
FROM orders
WHERE status = 'completed'
GROUP BY user_id
HAVING SUM(total) > 1000
ORDER BY total_spent DESC;
```

**WHERE vs HAVING:**
- `WHERE` filters rows *before* grouping
- `HAVING` filters groups *after* aggregation
- Use `WHERE` when possible — it reduces the data before aggregation, making the query faster

### SQL Execution Order

```mermaid
graph TD
    FROM[1. FROM / JOIN] --> WHERE[2. WHERE]
    WHERE --> GROUP[3. GROUP BY]
    GROUP --> HAVING[4. HAVING]
    HAVING --> SELECT[5. SELECT]
    SELECT --> DISTINCT[6. DISTINCT]
    DISTINCT --> ORDER[7. ORDER BY]
    ORDER --> LIMIT[8. LIMIT / OFFSET]
```

This is why you can't use a column alias from SELECT in WHERE — WHERE executes before SELECT.

## Detailed Examples with Query Plans

```sql
-- See how the database executes your query
EXPLAIN ANALYZE 
SELECT * FROM users WHERE email = 'nikhil@example.com';

-- With index:
-- Index Scan using idx_users_email on users
--   Index Cond: (email = 'nikhil@example.com')
--   Rows: 1  Time: 0.05ms

-- Without index:
-- Seq Scan on users
--   Filter: (email = 'nikhil@example.com')
--   Rows Removed by Filter: 99999
--   Rows: 1  Time: 45ms
```

## Production Use Cases

### Building a REST API with SQL

```javascript
// Express.js route with parameterized query
app.get('/api/products', async (req, res) => {
  const { category, minPrice, maxPrice, page = 1, limit = 20 } = req.query;
  
  const conditions = [];
  const params = [];
  let paramIndex = 1;
  
  if (category) {
    conditions.push(`category = $${paramIndex++}`);
    params.push(category);
  }
  if (minPrice) {
    conditions.push(`price >= $${paramIndex++}`);
    params.push(minPrice);
  }
  if (maxPrice) {
    conditions.push(`price <= $${paramIndex++}`);
    params.push(maxPrice);
  }
  
  const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';
  const offset = (page - 1) * limit;
  
  const result = await pool.query(`
    SELECT * FROM products ${where}
    ORDER BY created_at DESC
    LIMIT $${paramIndex++} OFFSET $${paramIndex++}
  `, [...params, limit, offset]);
  
  res.json(result.rows);
});
```

## Common Mistakes

1. **SQL injection** — concatenating user input: `WHERE name = '${name}'` → use `$1` parameters
2. **SELECT * in production** — fetches all columns including large TEXT fields
3. **OFFSET pagination on large tables** — use cursor-based pagination
4. **GROUP BY without considering NULL** — NULLs form their own group
5. **Not using EXPLAIN** — flying blind on query performance

## Hands-On Labs

### Lab 1: E-commerce Queries
Given tables for users, products, orders, and order_items, write queries for: top 10 customers by revenue, products never ordered, monthly revenue trend, and average order value by category.

### Lab 2: Query Plan Analysis
Run each query from Lab 1 with `EXPLAIN ANALYZE`. Identify which queries do sequential scans. Add indexes to improve them. Compare before/after execution times.

## Quiz Questions

1. What is the execution order of SQL clauses?
2. Why is `OFFSET 100000 LIMIT 10` slow?
3. What is the difference between WHERE and HAVING?
4. What does `ON CONFLICT DO UPDATE` do?
5. Why does PostgreSQL create a new tuple on UPDATE instead of modifying in place?

## Interview Questions

1. **Q: Explain the difference between DELETE and TRUNCATE.**
   A: DELETE removes rows one by one, fires triggers, is fully transactional (can be rolled back), and can have a WHERE clause. TRUNCATE removes all rows by deallocating pages, is much faster, doesn't fire row-level triggers, and in PostgreSQL is transactional but in MySQL is not. Use DELETE for selective removal, TRUNCATE for clearing entire tables.

2. **Q: How would you implement pagination for a table with 100 million rows?**
   A: Never use OFFSET — it scans and discards rows. Use cursor-based (keyset) pagination: `WHERE id > last_seen_id ORDER BY id LIMIT 20`. This uses the index directly and is O(log n) regardless of page number. For user-facing pagination where jumping to page 50 is needed, consider an estimated count with `EXPLAIN` or materialized views.

## Summary

SQL fundamentals are the foundation of database engineering. Every concept here — filtering, grouping, sorting, pagination — has performance implications that compound at scale. Understanding the execution pipeline and query plans turns you from someone who writes SQL into someone who writes *efficient* SQL.

# SQL Cheatsheet

## Data Definition (DDL)
```sql
CREATE TABLE users (
    id SERIAL PRIMARY KEY,
    email VARCHAR(255) UNIQUE NOT NULL,
    name VARCHAR(255) NOT NULL,
    age INTEGER CHECK (age >= 0),
    created_at TIMESTAMPTZ DEFAULT NOW()
);

ALTER TABLE users ADD COLUMN phone VARCHAR(20);
ALTER TABLE users DROP COLUMN phone;
ALTER TABLE users ALTER COLUMN name SET NOT NULL;
ALTER TABLE users RENAME COLUMN name TO full_name;

DROP TABLE IF EXISTS users CASCADE;
TRUNCATE TABLE users RESTART IDENTITY CASCADE;
```

## Data Manipulation (DML)
```sql
-- INSERT
INSERT INTO users (email, name) VALUES ('a@b.com', 'Alice');
INSERT INTO users (email, name) VALUES ('b@c.com', 'Bob'), ('c@d.com', 'Carol');
INSERT INTO users (email, name) VALUES ('d@e.com', 'Dave') RETURNING *;

-- UPDATE
UPDATE users SET name = 'Alice Smith' WHERE id = 1;
UPDATE users SET name = 'Unknown' WHERE email IS NULL;

-- DELETE
DELETE FROM users WHERE id = 1;
DELETE FROM users WHERE created_at < NOW() - INTERVAL '1 year';

-- UPSERT
INSERT INTO users (email, name) VALUES ('a@b.com', 'Alice Updated')
ON CONFLICT (email) DO UPDATE SET name = EXCLUDED.name;
```

## Queries
```sql
-- Basic
SELECT name, email FROM users WHERE age > 25 ORDER BY name ASC LIMIT 10 OFFSET 20;

-- Aggregation
SELECT department, COUNT(*), AVG(salary), MAX(salary)
FROM employees GROUP BY department HAVING COUNT(*) > 5;

-- JOINs
SELECT u.name, o.total
FROM users u
INNER JOIN orders o ON o.user_id = u.id         -- matching rows only
LEFT JOIN addresses a ON a.user_id = u.id        -- all users, nullable address
WHERE o.total > 100;

-- Subqueries
SELECT * FROM users WHERE id IN (SELECT user_id FROM orders WHERE total > 100);
SELECT * FROM users WHERE EXISTS (SELECT 1 FROM orders WHERE orders.user_id = users.id);

-- CTEs
WITH high_spenders AS (
    SELECT user_id, SUM(total) AS total_spent
    FROM orders GROUP BY user_id HAVING SUM(total) > 1000
)
SELECT u.name, hs.total_spent FROM users u JOIN high_spenders hs ON u.id = hs.user_id;

-- Window Functions
SELECT name, department, salary,
    RANK() OVER (PARTITION BY department ORDER BY salary DESC) AS dept_rank,
    LAG(salary) OVER (ORDER BY salary) AS prev_salary,
    SUM(salary) OVER (PARTITION BY department) AS dept_total
FROM employees;
```

## Indexes
```sql
CREATE INDEX idx_users_email ON users(email);
CREATE UNIQUE INDEX idx_users_email_unique ON users(email);
CREATE INDEX idx_orders_user_date ON orders(user_id, created_at DESC);  -- composite
CREATE INDEX idx_orders_active ON orders(status) WHERE status = 'active';  -- partial
CREATE INDEX CONCURRENTLY idx_big ON big_table(col);  -- non-blocking
```

## Transactions
```sql
BEGIN;
UPDATE accounts SET balance = balance - 100 WHERE id = 1;
UPDATE accounts SET balance = balance + 100 WHERE id = 2;
COMMIT;
-- or ROLLBACK;
```

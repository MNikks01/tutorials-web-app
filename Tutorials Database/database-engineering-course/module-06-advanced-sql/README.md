# Module 6: Advanced SQL

## Introduction

Advanced SQL separates junior developers from senior engineers. JOINs, subqueries, window functions, CTEs, stored procedures, triggers, and views give you the power to solve complex data problems in a single query instead of fetching raw data and processing it in Node.js.

## Why It Exists

Processing data in the application layer means transferring potentially millions of rows over the network. Advanced SQL pushes computation to where the data lives — the database engine — which is orders of magnitude faster for aggregation, filtering, and transformation.

## Core Concepts

### 1. JOINs

```mermaid
graph TD
    subgraph "INNER JOIN"
        A1[Users] --- B1[Matching rows only] --- C1[Orders]
    end
    subgraph "LEFT JOIN"
        A2[All Users] --- B2[Matching + NULL] --- C2[Orders]
    end
    subgraph "RIGHT JOIN"
        A3[Users] --- B3[NULL + Matching] --- C3[All Orders]
    end
    subgraph "FULL OUTER JOIN"
        A4[All Users] --- B4[All matches + NULLs] --- C4[All Orders]
    end
```

```sql
-- INNER JOIN: Only rows with matches in both tables
SELECT u.name, o.id, o.total
FROM users u
INNER JOIN orders o ON u.id = o.user_id;

-- LEFT JOIN: All users, even those without orders
SELECT u.name, COUNT(o.id) as order_count
FROM users u
LEFT JOIN orders o ON u.id = o.user_id
GROUP BY u.name;

-- Multiple JOINs
SELECT u.name, o.id, p.name as product_name, oi.quantity, oi.price
FROM users u
JOIN orders o ON u.id = o.user_id
JOIN order_items oi ON o.id = oi.order_id
JOIN products p ON oi.product_id = p.id
WHERE o.status = 'completed'
ORDER BY o.created_at DESC;

-- SELF JOIN: employees and their managers
SELECT e.name as employee, m.name as manager
FROM employees e
LEFT JOIN employees m ON e.manager_id = m.id;

-- CROSS JOIN: cartesian product (every combination)
SELECT s.size, c.color
FROM sizes s CROSS JOIN colors c;
```

**JOIN execution strategies (query planner chooses):**

| Strategy | How It Works | Best For |
|----------|-------------|----------|
| **Nested Loop** | For each row in A, scan matching rows in B | Small tables, indexed joins |
| **Hash Join** | Build hash table from smaller table, probe with larger | Medium tables, no index |
| **Merge Join** | Sort both tables, merge sorted streams | Large sorted inputs |

### 2. Subqueries

```sql
-- Scalar subquery (returns single value)
SELECT name, price,
  (SELECT AVG(price) FROM products) as avg_price,
  price - (SELECT AVG(price) FROM products) as diff_from_avg
FROM products;

-- IN subquery
SELECT * FROM users 
WHERE id IN (SELECT user_id FROM orders WHERE total > 500);

-- EXISTS subquery (usually faster than IN for large datasets)
SELECT * FROM users u
WHERE EXISTS (
  SELECT 1 FROM orders o WHERE o.user_id = u.id AND o.total > 500
);

-- Correlated subquery (runs once per outer row — can be slow)
SELECT p.name, p.price,
  (SELECT COUNT(*) FROM order_items oi WHERE oi.product_id = p.id) as times_ordered
FROM products p;
```

**Performance**: EXISTS stops at the first match (short-circuits). IN materializes the entire subquery result. For large datasets, EXISTS is typically faster. Correlated subqueries can be O(n×m) — consider rewriting as JOINs.

### 3. Common Table Expressions (CTEs)

CTEs make complex queries readable by breaking them into named steps:

```sql
-- Basic CTE
WITH active_users AS (
  SELECT id, name, email
  FROM users
  WHERE last_login > NOW() - INTERVAL '30 days'
)
SELECT au.name, COUNT(o.id) as recent_orders
FROM active_users au
JOIN orders o ON au.id = o.user_id
WHERE o.created_at > NOW() - INTERVAL '30 days'
GROUP BY au.name;

-- Multiple CTEs
WITH monthly_revenue AS (
  SELECT 
    DATE_TRUNC('month', created_at) as month,
    SUM(total) as revenue
  FROM orders
  WHERE status = 'completed'
  GROUP BY DATE_TRUNC('month', created_at)
),
revenue_growth AS (
  SELECT 
    month,
    revenue,
    LAG(revenue) OVER (ORDER BY month) as prev_month_revenue,
    revenue - LAG(revenue) OVER (ORDER BY month) as growth
  FROM monthly_revenue
)
SELECT 
  month,
  revenue,
  prev_month_revenue,
  growth,
  ROUND(growth / NULLIF(prev_month_revenue, 0) * 100, 1) as growth_pct
FROM revenue_growth
ORDER BY month;

-- Recursive CTE: organizational hierarchy
WITH RECURSIVE org_tree AS (
  -- Base case: top-level employees (no manager)
  SELECT id, name, manager_id, 1 as depth
  FROM employees
  WHERE manager_id IS NULL
  
  UNION ALL
  
  -- Recursive case: employees with a manager in the tree
  SELECT e.id, e.name, e.manager_id, ot.depth + 1
  FROM employees e
  JOIN org_tree ot ON e.manager_id = ot.id
)
SELECT * FROM org_tree ORDER BY depth, name;
```

### 4. Window Functions

Window functions perform calculations across related rows without collapsing them (unlike GROUP BY):

```sql
-- ROW_NUMBER: unique number per row within a partition
SELECT 
  name, category, price,
  ROW_NUMBER() OVER (PARTITION BY category ORDER BY price DESC) as rank_in_category
FROM products;

-- RANK and DENSE_RANK
SELECT 
  name, price,
  RANK() OVER (ORDER BY price DESC) as rank,       -- gaps after ties: 1,2,2,4
  DENSE_RANK() OVER (ORDER BY price DESC) as dense  -- no gaps: 1,2,2,3
FROM products;

-- Running total
SELECT 
  created_at::date as day,
  total,
  SUM(total) OVER (ORDER BY created_at) as running_total
FROM orders
WHERE status = 'completed';

-- Moving average (7-day)
SELECT 
  day,
  daily_revenue,
  AVG(daily_revenue) OVER (
    ORDER BY day ROWS BETWEEN 6 PRECEDING AND CURRENT ROW
  ) as moving_avg_7d
FROM daily_stats;

-- LAG and LEAD: access previous/next rows
SELECT 
  month,
  revenue,
  LAG(revenue, 1) OVER (ORDER BY month) as prev_month,
  LEAD(revenue, 1) OVER (ORDER BY month) as next_month,
  revenue - LAG(revenue, 1) OVER (ORDER BY month) as month_over_month
FROM monthly_revenue;

-- NTILE: divide into buckets
SELECT 
  name, price,
  NTILE(4) OVER (ORDER BY price) as price_quartile
FROM products;

-- Top N per group (a classic interview question)
SELECT * FROM (
  SELECT 
    name, category, price,
    ROW_NUMBER() OVER (PARTITION BY category ORDER BY price DESC) as rn
  FROM products
) ranked
WHERE rn <= 3;
```

### 5. Views

Views are saved queries that act as virtual tables:

```sql
-- Create a view
CREATE VIEW active_user_orders AS
SELECT u.id, u.name, u.email, COUNT(o.id) as order_count, SUM(o.total) as total_spent
FROM users u
JOIN orders o ON u.id = o.user_id
WHERE u.deleted_at IS NULL AND o.status = 'completed'
GROUP BY u.id, u.name, u.email;

-- Use it like a table
SELECT * FROM active_user_orders WHERE total_spent > 1000;

-- Materialized view (cached, must be refreshed)
CREATE MATERIALIZED VIEW product_stats AS
SELECT 
  p.id, p.name,
  COUNT(oi.id) as times_ordered,
  SUM(oi.quantity) as total_units,
  SUM(oi.quantity * oi.price) as total_revenue
FROM products p
LEFT JOIN order_items oi ON p.id = oi.product_id
GROUP BY p.id, p.name;

-- Refresh it periodically
REFRESH MATERIALIZED VIEW CONCURRENTLY product_stats;
```

### 6. Stored Procedures and Functions

```sql
-- Function: reusable logic that returns a value
CREATE OR REPLACE FUNCTION calculate_order_total(order_id INTEGER)
RETURNS DECIMAL AS $$
DECLARE
  subtotal DECIMAL;
  tax_rate DECIMAL := 0.08;
BEGIN
  SELECT SUM(quantity * price) INTO subtotal
  FROM order_items WHERE order_id = $1;
  
  RETURN subtotal * (1 + tax_rate);
END;
$$ LANGUAGE plpgsql;

-- Use it
SELECT calculate_order_total(42);

-- Procedure: performs actions, doesn't return a value
CREATE OR REPLACE PROCEDURE archive_old_orders(cutoff_date DATE)
LANGUAGE plpgsql AS $$
BEGIN
  INSERT INTO archived_orders SELECT * FROM orders WHERE created_at < cutoff_date;
  DELETE FROM orders WHERE created_at < cutoff_date;
  RAISE NOTICE 'Archived orders before %', cutoff_date;
END;
$$;

CALL archive_old_orders('2023-01-01');
```

### 7. Triggers

```sql
-- Automatically update updated_at timestamp
CREATE OR REPLACE FUNCTION update_timestamp()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER set_updated_at
  BEFORE UPDATE ON users
  FOR EACH ROW
  EXECUTE FUNCTION update_timestamp();

-- Audit log trigger
CREATE OR REPLACE FUNCTION audit_changes()
RETURNS TRIGGER AS $$
BEGIN
  INSERT INTO audit_log (table_name, operation, old_data, new_data, changed_at)
  VALUES (
    TG_TABLE_NAME,
    TG_OP,
    CASE WHEN TG_OP = 'DELETE' THEN row_to_json(OLD) ELSE NULL END,
    CASE WHEN TG_OP != 'DELETE' THEN row_to_json(NEW) ELSE NULL END,
    NOW()
  );
  RETURN COALESCE(NEW, OLD);
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER audit_users
  AFTER INSERT OR UPDATE OR DELETE ON users
  FOR EACH ROW EXECUTE FUNCTION audit_changes();
```

## Performance Considerations

| Feature | Performance Impact |
|---------|-------------------|
| **Correlated subquery** | Executes per outer row — O(n×m), often rewritable as JOIN |
| **CTE (non-recursive)** | PostgreSQL 12+ can inline them. Older versions materialize. |
| **Window functions** | Require sorting the partition. Add index on PARTITION BY + ORDER BY columns |
| **Materialized views** | Fast reads, stale data. REFRESH CONCURRENTLY allows reads during refresh |
| **Triggers** | Add latency to every write. Keep trigger logic minimal |

## Common Mistakes

1. **Using correlated subqueries where a JOIN works** — JOINs let the optimizer choose the best strategy
2. **Window functions without PARTITION BY** — processes the entire table as one window
3. **Materialized views without refresh strategy** — stale data is worse than slow queries
4. **Complex triggers** — debugging trigger chains is painful; keep them simple
5. **Not using CTEs for readability** — a 50-line nested query is unmaintainable

## Hands-On Labs

### Lab 1: Window Function Analysis
Using an orders table, write queries to: rank customers by spending per month, calculate month-over-month revenue growth, identify the top 3 products per category, and compute a 7-day moving average of daily orders.

### Lab 2: Recursive CTE
Model a category tree (categories with parent_id). Write a recursive CTE that returns the full path for each category (e.g., "Electronics > Computers > Laptops").

## Interview Questions

1. **Q: Explain the difference between ROW_NUMBER, RANK, and DENSE_RANK.**
   A: All assign numbers to rows within a window. ROW_NUMBER gives unique sequential numbers regardless of ties. RANK gives the same number to ties but leaves gaps (1,2,2,4). DENSE_RANK gives the same number to ties without gaps (1,2,2,3).

2. **Q: When would you use a CTE vs a subquery vs a temporary table?**
   A: CTE for readability and when the result is used once. Subquery for simple, inline usage. Temporary table when the intermediate result is large, needs indexes, or is referenced multiple times — it materializes the data and can be indexed.

3. **Q: How would you find the second highest salary in each department?**
   A: Use `DENSE_RANK() OVER (PARTITION BY department ORDER BY salary DESC)` and filter where rank = 2. Or use a CTE with ROW_NUMBER and filter.

## Summary

Advanced SQL is your most powerful tool for data manipulation. Window functions replace complex application-side logic with declarative queries. CTEs make complex queries maintainable. Views and materialized views provide abstraction and caching. Master these, and you'll handle data problems that junior developers solve with multiple API calls and application code.

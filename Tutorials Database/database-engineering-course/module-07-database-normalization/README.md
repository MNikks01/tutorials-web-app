# Module 7: Database Normalization

## Introduction

Normalization is the process of organizing data to reduce redundancy and prevent update anomalies. As a MongoDB developer, you've lived in a denormalized world — embedding data for read performance. Normalization teaches you to think about data integrity first, then selectively denormalize for performance.

## Why It Exists

Without normalization, you get three types of anomalies:

- **Insert anomaly**: Can't add data without unrelated data (can't add a department without an employee)
- **Update anomaly**: Changing one fact requires updating multiple rows (rename a department → update every employee row)
- **Delete anomaly**: Deleting data accidentally removes unrelated data (delete last employee → lose the department)

## Problem It Solves

```mermaid
graph TD
    subgraph "Unnormalized"
        A["order_id | customer_name | customer_email | product | price
        1 | Nikhil | n@x.com | Laptop | 999
        1 | Nikhil | n@x.com | Mouse | 29
        2 | Nikhil | n@x.com | Keyboard | 79"]
    end
    
    subgraph "Normalized"
        B[customers: id, name, email]
        C[orders: id, customer_id]
        D[order_items: order_id, product_id, price]
        E[products: id, name, price]
        B --> C
        C --> D
        E --> D
    end
```

In the unnormalized version, "Nikhil" and "n@x.com" are stored 3 times. Change the email? Update 3 rows. Miss one? Inconsistent data.

## Core Concepts

### Normal Forms

#### First Normal Form (1NF)
**Rule**: Every column contains atomic (indivisible) values. No repeating groups.

```sql
-- VIOLATES 1NF: phone_numbers contains multiple values
CREATE TABLE contacts_bad (
    id SERIAL PRIMARY KEY,
    name VARCHAR(100),
    phone_numbers VARCHAR(255)  -- "555-0100, 555-0200, 555-0300"
);

-- 1NF: separate table for phones
CREATE TABLE contacts (
    id SERIAL PRIMARY KEY,
    name VARCHAR(100) NOT NULL
);

CREATE TABLE phone_numbers (
    id SERIAL PRIMARY KEY,
    contact_id INTEGER REFERENCES contacts(id),
    phone VARCHAR(20) NOT NULL,
    type VARCHAR(20) DEFAULT 'mobile'
);
```

#### Second Normal Form (2NF)
**Rule**: 1NF + every non-key column depends on the *entire* primary key (not just part of it).

Only relevant for composite primary keys:

```sql
-- VIOLATES 2NF: student_name depends only on student_id, not on (student_id, course_id)
CREATE TABLE enrollments_bad (
    student_id INTEGER,
    course_id INTEGER,
    student_name VARCHAR(100),  -- depends only on student_id
    grade CHAR(2),
    PRIMARY KEY (student_id, course_id)
);

-- 2NF: separate the partial dependency
CREATE TABLE students (
    id SERIAL PRIMARY KEY,
    name VARCHAR(100) NOT NULL
);

CREATE TABLE enrollments (
    student_id INTEGER REFERENCES students(id),
    course_id INTEGER REFERENCES courses(id),
    grade CHAR(2),
    PRIMARY KEY (student_id, course_id)
);
```

#### Third Normal Form (3NF)
**Rule**: 2NF + no transitive dependencies (non-key column depending on another non-key column).

```sql
-- VIOLATES 3NF: city depends on zip_code, not directly on id
CREATE TABLE customers_bad (
    id SERIAL PRIMARY KEY,
    name VARCHAR(100),
    zip_code VARCHAR(10),
    city VARCHAR(100),     -- city is determined by zip_code, not by id
    state VARCHAR(50)      -- state is determined by zip_code, not by id
);

-- 3NF: extract the transitive dependency
CREATE TABLE zip_codes (
    zip_code VARCHAR(10) PRIMARY KEY,
    city VARCHAR(100) NOT NULL,
    state VARCHAR(50) NOT NULL
);

CREATE TABLE customers (
    id SERIAL PRIMARY KEY,
    name VARCHAR(100) NOT NULL,
    zip_code VARCHAR(10) REFERENCES zip_codes(zip_code)
);
```

#### Boyce-Codd Normal Form (BCNF)
**Rule**: Every determinant is a candidate key. Stricter than 3NF — handles edge cases where a non-candidate-key determines part of a candidate key.

#### Beyond BCNF (4NF, 5NF)
Rarely applied in practice. 4NF handles multi-valued dependencies. 5NF handles join dependencies. If you're normalizing beyond 3NF/BCNF in production, you're likely over-engineering.

### Summary Table

| Normal Form | Rule | Eliminates |
|-------------|------|-----------|
| **1NF** | Atomic values, no repeating groups | Repeating data in columns |
| **2NF** | No partial dependencies | Partial key dependencies |
| **3NF** | No transitive dependencies | Non-key → non-key dependencies |
| **BCNF** | Every determinant is a candidate key | Remaining anomalies |

### When to Denormalize

```mermaid
graph TD
    Q[Is the query slow?] -->|No| K[Keep normalized]
    Q -->|Yes| A[Is it a JOIN issue?]
    A -->|No| I[Add index]
    A -->|Yes| D[Denormalize strategically]
    D --> M[Add materialized view]
    D --> C[Add computed column]
    D --> R[Add redundant column]
```

**Denormalization patterns:**

```sql
-- Pattern 1: Redundant column for frequent lookups
ALTER TABLE orders ADD COLUMN customer_name VARCHAR(100);
-- Now SELECT from orders doesn't need to JOIN customers
-- Trade-off: Must update on customer name change

-- Pattern 2: Materialized view for reporting
CREATE MATERIALIZED VIEW daily_revenue AS
SELECT DATE(created_at) as day, SUM(total) as revenue, COUNT(*) as orders
FROM orders WHERE status = 'completed'
GROUP BY DATE(created_at);

-- Pattern 3: Summary table maintained by triggers
CREATE TABLE product_stats (
    product_id INTEGER PRIMARY KEY REFERENCES products(id),
    order_count INTEGER DEFAULT 0,
    total_revenue DECIMAL DEFAULT 0,
    avg_rating DECIMAL DEFAULT 0
);
```

## Production Use Cases

### The 3NF Sweet Spot

Most production databases use **3NF with strategic denormalization**:

- **Transactional tables** (orders, payments, users): Normalized to 3NF for data integrity
- **Read-heavy views** (dashboards, reports): Denormalized via materialized views or summary tables
- **Search**: Denormalized into Elasticsearch for full-text search
- **Caching**: Denormalized into Redis for hot paths

## Common Mistakes

1. **Normalizing MongoDB data** — document databases are designed for denormalized data; forcing normalization creates excessive `$lookup` operations
2. **Denormalizing without a strategy** — scattered redundant columns become inconsistent
3. **Over-normalizing** — splitting "city" and "state" into separate tables when they're always queried together
4. **Not considering read vs write ratio** — if you read 1000x more than you write, denormalization saves more than it costs

## Best Practices

1. Start at 3NF for all transactional data
2. Denormalize only after identifying a measured performance bottleneck
3. Use materialized views for denormalization — they're explicit, refreshable, and don't corrupt the source
4. Document every denormalization decision and the query it optimizes
5. In MongoDB, denormalization is the default — normalize (reference) only when embedding causes problems

## Quiz Questions

1. What are the three types of anomalies that normalization prevents?
2. What is the difference between 2NF and 3NF?
3. Give an example of a transitive dependency.
4. When is denormalization appropriate?
5. Why is 3NF the practical target for most production databases?

## Interview Questions

1. **Q: Explain normalization from 1NF to 3NF with examples.**
   A: 1NF eliminates repeating groups — every field is atomic. 2NF eliminates partial dependencies — every non-key field depends on the entire composite key. 3NF eliminates transitive dependencies — non-key fields don't depend on other non-key fields. Example: A table with (order_id, product_id, product_name, customer_name) violates 2NF (product_name depends only on product_id) and 3NF (if customer_name depends on a customer_id that's determined by order_id).

2. **Q: When would you choose denormalization over normalization?**
   A: When read performance on specific queries is critical and the read-to-write ratio is high. Common scenarios: dashboard queries that JOIN 5+ tables, real-time analytics, search indexes, and caching layers. The key is to denormalize strategically with materialized views or summary tables, not by scattering redundant columns.

## Summary

Normalization is about data integrity. Denormalization is about read performance. Production databases use both — normalized source-of-truth tables with denormalized read layers. As a MongoDB developer transitioning to SQL, normalization is the most important conceptual shift you'll make.

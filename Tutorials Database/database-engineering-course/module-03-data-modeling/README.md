# Module 3: Data Modeling

## Introduction

Data modeling is the process of designing how data is structured, stored, and related. It's the most important skill in database engineering — a bad data model can't be fixed by faster hardware or better indexes. As a MERN developer, you've been modeling data as Mongoose schemas. This module teaches you to model data for any database, any scale.

## Why It Exists

Every application decision flows from the data model. The data model determines:
- Which queries are fast and which are slow
- How the application scales
- How easy it is to add features
- How much storage you use
- Whether you can maintain data integrity

## Problem It Solves

Without formal data modeling, developers create schemas by intuition. This works for small applications but creates cascading problems at scale: redundant data, impossible queries, migration nightmares, and performance cliffs.

## Internal Architecture

```mermaid
graph TD
    A[Business Requirements] --> B[Conceptual Model]
    B --> C[Logical Model]
    C --> D[Physical Model]
    
    B -->|Entities & Relationships| B1[ER Diagram]
    C -->|Tables, Columns, Types| C1[Schema Definition]
    D -->|Indexes, Partitions, Storage| D1[DDL / Collection Design]
```

### Three Levels of Data Modeling

| Level | Focus | Audience | Example |
|-------|-------|----------|---------|
| **Conceptual** | What entities exist and how they relate | Business stakeholders | "Users place Orders for Products" |
| **Logical** | Attributes, data types, relationships, constraints | Architects, senior devs | Tables, columns, foreign keys |
| **Physical** | Storage, indexes, partitions, replication | DBAs, infra engineers | CREATE TABLE with indexes, sharding keys |

## Core Concepts

### 1. Entity-Relationship (ER) Diagrams

```mermaid
erDiagram
    USER ||--o{ ORDER : places
    ORDER ||--|{ ORDER_ITEM : contains
    PRODUCT ||--o{ ORDER_ITEM : "is in"
    USER {
        int id PK
        string name
        string email UK
        timestamp created_at
    }
    ORDER {
        int id PK
        int user_id FK
        decimal total
        string status
        timestamp created_at
    }
    ORDER_ITEM {
        int id PK
        int order_id FK
        int product_id FK
        int quantity
        decimal price
    }
    PRODUCT {
        int id PK
        string name
        decimal price
        int stock
    }
```

### 2. Relationship Types

| Type | Example | SQL Implementation | MongoDB Implementation |
|------|---------|-------------------|----------------------|
| **One-to-One** | User → Profile | Foreign key + unique constraint | Embedded subdocument |
| **One-to-Many** | User → Orders | Foreign key on the "many" side | Array of references or embedded array |
| **Many-to-Many** | Students ↔ Courses | Junction/join table | Array of references on both sides |

### 3. Embedding vs Referencing (Document Databases)

This is the most critical decision in MongoDB data modeling:

```javascript
// EMBEDDED — data that belongs together and is read together
const orderDoc = {
  _id: ObjectId("..."),
  user: { name: "Nikhil", email: "nikhil@example.com" },
  items: [
    { product: "Laptop", quantity: 1, price: 999 },
    { product: "Mouse", quantity: 2, price: 29 }
  ],
  total: 1057,
  status: "shipped"
};
// Pros: Single read, atomic updates, data locality
// Cons: Document size limit (16MB), data duplication

// REFERENCED — data that is shared or grows unboundedly
const orderDoc2 = {
  _id: ObjectId("..."),
  userId: ObjectId("user123"),  // reference
  items: [
    { productId: ObjectId("prod456"), quantity: 1, price: 999 }
  ],
  total: 1057
};
// Pros: No duplication, no size limits, independent updates
// Cons: Requires multiple queries or $lookup (slow at scale)
```

**Decision Framework:**

```mermaid
graph TD
    Q1[Is this data always read together?] -->|Yes| E[Embed]
    Q1 -->|No| Q2[Does the child data grow unboundedly?]
    Q2 -->|Yes| R[Reference]
    Q2 -->|No| Q3[Is the data shared across parents?]
    Q3 -->|Yes| R
    Q3 -->|No| E
```

### 4. Relational Data Modeling

In relational databases, the model follows normalization rules:

```sql
-- Conceptual: "A user has many addresses"
-- Logical: Two tables with a foreign key

CREATE TABLE users (
    id SERIAL PRIMARY KEY,
    name VARCHAR(100) NOT NULL,
    email VARCHAR(255) UNIQUE NOT NULL,
    created_at TIMESTAMP DEFAULT NOW()
);

CREATE TABLE addresses (
    id SERIAL PRIMARY KEY,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    street VARCHAR(255) NOT NULL,
    city VARCHAR(100) NOT NULL,
    country VARCHAR(100) NOT NULL,
    is_primary BOOLEAN DEFAULT false
);

-- Physical: Add indexes for query patterns
CREATE INDEX idx_addresses_user_id ON addresses(user_id);
CREATE INDEX idx_users_email ON users(email);
```

### 5. Denormalization

Sometimes you intentionally duplicate data for read performance:

```sql
-- Normalized: To get order with user name, you JOIN
SELECT o.id, u.name, o.total
FROM orders o JOIN users u ON o.user_id = u.id;

-- Denormalized: Store the user name directly on the order
-- Faster reads, but you must update it if the user changes their name
ALTER TABLE orders ADD COLUMN user_name VARCHAR(100);
```

**When to denormalize:**
- Read-heavy workloads where JOIN performance is a bottleneck
- Data that rarely changes (country names, product categories)
- Reporting/analytics tables where query speed matters more than write consistency

### 6. Modeling Patterns

#### Polymorphic Pattern (MongoDB)
Different document types in the same collection:

```javascript
// Products with varying attributes
{ type: "book", title: "DDIA", author: "Kleppmann", pages: 616 }
{ type: "laptop", brand: "Apple", ram: "16GB", storage: "512GB" }
{ type: "shirt", size: "M", color: "blue", material: "cotton" }
```

#### Single Table Inheritance (SQL)
All types in one table with nullable columns:

```sql
CREATE TABLE products (
    id SERIAL PRIMARY KEY,
    type VARCHAR(50) NOT NULL,
    title VARCHAR(255),          -- books only
    author VARCHAR(255),         -- books only
    brand VARCHAR(255),          -- electronics only
    ram VARCHAR(50),             -- electronics only
    size VARCHAR(10),            -- clothing only
    color VARCHAR(50)            -- clothing only
);
```

#### Bucket Pattern (Time-Series in MongoDB)
Group time-series data into buckets:

```javascript
{
  sensorId: "temp-001",
  date: ISODate("2024-01-15"),
  readings: [
    { time: ISODate("2024-01-15T00:00:00Z"), value: 22.5 },
    { time: ISODate("2024-01-15T00:01:00Z"), value: 22.6 },
    // ... 1440 readings per document (one per minute)
  ],
  count: 1440,
  avg: 22.8,
  min: 21.2,
  max: 24.1
}
```

## Production Use Cases

### E-commerce Data Model

```mermaid
erDiagram
    USER ||--o{ ORDER : places
    USER ||--o{ CART : has
    USER ||--o{ ADDRESS : has
    USER ||--o{ REVIEW : writes
    ORDER ||--|{ ORDER_ITEM : contains
    ORDER ||--|| PAYMENT : "paid by"
    ORDER }o--|| ADDRESS : "shipped to"
    PRODUCT ||--o{ ORDER_ITEM : "is in"
    PRODUCT ||--o{ REVIEW : receives
    PRODUCT }o--|| CATEGORY : "belongs to"
    CATEGORY ||--o{ CATEGORY : "parent of"
```

### Social Network Data Model

For social networks, graph-like access patterns emerge:

```sql
-- Relational approach (works to ~1M users)
CREATE TABLE friendships (
    user_id INTEGER REFERENCES users(id),
    friend_id INTEGER REFERENCES users(id),
    status VARCHAR(20) DEFAULT 'pending',
    created_at TIMESTAMP DEFAULT NOW(),
    PRIMARY KEY (user_id, friend_id)
);

-- "Friends of friends" query becomes expensive:
SELECT DISTINCT f2.friend_id
FROM friendships f1
JOIN friendships f2 ON f1.friend_id = f2.user_id
WHERE f1.user_id = 123 AND f2.friend_id != 123;
-- This is O(n²) in the worst case — Neo4j handles this in O(n)
```

## Performance Considerations

| Decision | Read Performance | Write Performance | Storage |
|----------|-----------------|-------------------|---------|
| Embedding | Fast (single read) | Slower (larger documents) | More (duplication) |
| Referencing | Slower (multiple reads) | Fast (small writes) | Less |
| Normalization | Slower (JOINs) | Fast (single update) | Less |
| Denormalization | Fast (no JOINs) | Slower (multi-update) | More |

## Common Mistakes

1. **Modeling MongoDB like SQL** — creating a collection for every entity and using `$lookup` everywhere defeats the purpose of a document database
2. **Modeling SQL like MongoDB** — storing JSON blobs in a VARCHAR column instead of using proper tables
3. **Unbounded arrays** — embedding comments as an array in a post document works until a post gets 100K comments
4. **Not considering access patterns** — the model should be driven by how the data is queried, not by how it looks conceptually
5. **Over-normalizing** — 7th normal form is academic; most production databases use 3NF with strategic denormalization

## Best Practices

1. Start with access patterns: list the top 10 queries your application will run
2. Design the model to make those queries efficient
3. In SQL: normalize to 3NF, then denormalize strategically for read performance
4. In MongoDB: embed by default, reference when data is shared or grows unboundedly
5. Draw the ER diagram before writing any code
6. Plan for the 10x version: if you have 100K users now, will this model work at 1M?

## Hands-On Labs

### Lab 1: Model a Blog Platform

Design data models for a blog platform (users, posts, comments, tags, likes) in both PostgreSQL and MongoDB. Compare the trade-offs.

### Lab 2: Model an Event Ticketing System

Design a model for events, venues, ticket types, purchases, and seat reservations. Handle the concurrency challenge of two people trying to buy the last ticket.

## Assignments

1. Take your current project's Mongoose schemas. Draw an ER diagram of the relationships. Identify any unbounded arrays or missing indexes.
2. Redesign your project's data model in PostgreSQL. Write the CREATE TABLE statements with proper constraints and indexes.
3. Design a data model for a food delivery app (restaurants, menus, orders, drivers, ratings) in both SQL and document form.

## Quiz Questions

1. What are the three levels of data modeling?
2. When should you embed vs reference in MongoDB?
3. What is denormalization and when is it appropriate?
4. Why is an unbounded array a problem in MongoDB?
5. What is the polymorphic pattern?

## Interview Questions

1. **Q: How do you decide between embedding and referencing in MongoDB?**
   A: Embed when data is read together, owned by the parent, and bounded in size. Reference when data is shared across documents, grows unboundedly, or needs independent access. The key factor is the application's access patterns.

2. **Q: Design a data model for a ride-sharing application.**
   A: Core entities: Users (riders/drivers), Vehicles, Rides, Payments, Ratings, Locations. Rides need real-time location tracking (time-series), driver-rider matching (spatial queries), and payment processing (ACID transactions). Use PostgreSQL for users/payments, Redis for real-time driver locations, and a time-series DB for ride tracking.

## Summary

Data modeling is where database engineering begins. The right model makes queries fast, scaling possible, and features easy to add. The wrong model creates technical debt that no amount of optimization can fix. Always start with access patterns, and choose embedding vs referencing (in document DBs) or normalization level (in relational DBs) based on how the data will actually be used.

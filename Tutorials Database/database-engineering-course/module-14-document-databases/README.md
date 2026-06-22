# Module 14: Document Databases

## Introduction

Document databases store data as self-contained documents — typically JSON or BSON. Each document can have a different structure, and related data is often embedded within a single document. As a MongoDB developer, you know this model intuitively. This module formalizes your understanding and compares MongoDB with other document databases.

## Why It Exists

The relational model forces data into rigid tables. For many applications — product catalogs with varying attributes, content management systems, user profiles with optional fields — a flexible document model is more natural and eliminates the object-relational impedance mismatch.

## Problem It Solves

```javascript
// Relational: product with varying attributes requires either
// 1. Many nullable columns (sparse table)
// 2. EAV pattern (entity-attribute-value, terrible for queries)
// 3. Separate tables per product type (complex JOINs)

// Document: just store what you have
const laptop = { type: "laptop", brand: "Apple", ram: "16GB", storage: "512GB" };
const book = { type: "book", title: "DDIA", author: "Kleppmann", isbn: "978-1449373320" };
const shirt = { type: "shirt", size: "M", color: "blue", material: "cotton" };
// All in the same collection, each with the attributes that make sense
```

## Internal Architecture

```mermaid
graph TD
    subgraph "Document Database Architecture"
        API[Query API] --> QE[Query Engine]
        QE --> IE[Index Engine]
        QE --> SE[Storage Engine]
        
        IE --> BTree[B-tree Indexes]
        IE --> TextIdx[Text Indexes]
        IE --> GeoIdx[Geospatial Indexes]
        
        SE --> Compression[Compression]
        SE --> Cache[Page Cache]
        Cache --> Disk[Persistent Storage]
    end
```

### Document Database Landscape

| Database | Storage Engine | Query Language | Transactions | Scaling | Notable Feature |
|----------|---------------|---------------|-------------|---------|----------------|
| **MongoDB** | WiredTiger | MQL (MongoDB Query Language) | Multi-document ACID | Sharding | Aggregation pipeline |
| **CouchDB** | B-tree | MapReduce, Mango | Per-document | Replication (master-master) | Offline-first sync |
| **Firestore** | Proprietary | SDK queries | Multi-document | Automatic | Real-time listeners |
| **Amazon DocumentDB** | Modified PostgreSQL | MongoDB-compatible API | Per-statement | Read replicas | AWS managed |
| **CosmosDB** | Atom-Record-Sequence | Multiple APIs (Mongo, SQL) | Multi-document | Global distribution | Multi-model |

### Embedding vs Referencing (Decision Framework)

```mermaid
graph TD
    Start[How to model this relationship?] --> Q1{Is data always read together?}
    Q1 -->|Yes| Q2{Will the embedded data grow unboundedly?}
    Q1 -->|No| Ref[Reference]
    Q2 -->|Yes| Ref
    Q2 -->|No| Q3{Is embedded data > 16MB per doc?}
    Q3 -->|Yes| Ref
    Q3 -->|No| Q4{Is data shared across multiple parents?}
    Q4 -->|Yes| Ref
    Q4 -->|No| Embed[Embed]
```

### Document Design Patterns

```javascript
// 1. Subset Pattern: embed only recent/relevant items
const userProfile = {
  _id: "user_123",
  name: "Nikhil",
  recentOrders: [/* last 10 orders */],  // subset embedded
  orderCount: 547  // full count for display
};
// Full order history in separate 'orders' collection

// 2. Extended Reference: embed just enough for display
const order = {
  _id: "order_456",
  user: { _id: "user_123", name: "Nikhil" },  // not the full user doc
  items: [
    { productId: "prod_789", name: "Laptop", price: 999 }  // subset of product
  ]
};

// 3. Computed Pattern: pre-compute expensive aggregations
const productStats = {
  _id: "prod_789",
  name: "Laptop",
  reviewCount: 1523,
  avgRating: 4.3,
  ratingDistribution: { "5": 800, "4": 400, "3": 200, "2": 80, "1": 43 }
};
// Updated on each new review instead of computed on every read

// 4. Outlier Pattern: handle documents that break embedding limits
const blogPost = {
  _id: "post_001",
  title: "Viral Post",
  commentCount: 150000,
  hasOverflowComments: true,  // flag for outlier handling
  comments: [/* first 100 comments */]
};
// Overflow comments in separate collection: { postId: "post_001", ... }
```

## Common Mistakes

1. **Modeling documents like relational tables** — one collection per entity with references everywhere
2. **Not considering document size limits** — MongoDB: 16MB per document
3. **Embedding data that's queried independently** — forces loading the parent to access child data
4. **No schema validation** — "schemaless" doesn't mean "no schema"; use MongoDB JSON Schema validation
5. **Ignoring update complexity** — updating deeply nested embedded data requires careful use of `$` operators

## Interview Questions

1. **Q: When would you choose a document database over a relational database?**
   A: When data is semi-structured with varying fields (product catalogs, CMS), when the application reads/writes complete documents (user profiles), when schema evolution is frequent (rapid prototyping), or when horizontal scaling is needed. Avoid for highly relational data with complex joins, strict consistency requirements, or financial transactions.

2. **Q: What are the trade-offs of embedding vs referencing?**
   A: Embedding: faster reads (single query), atomic updates, data locality, but risks document bloat, data duplication, and unbounded growth. Referencing: no duplication, independent access, no size limits, but requires multiple queries or `$lookup`, non-atomic across documents without transactions, and loses data locality.

## Summary

Document databases model data the way applications think about it — as objects with nested properties. The key skill is knowing when to embed (data owned by the parent, bounded, always read together) versus when to reference (shared data, unbounded growth, independently queried). This decision drives everything: query performance, update complexity, and scaling behavior.

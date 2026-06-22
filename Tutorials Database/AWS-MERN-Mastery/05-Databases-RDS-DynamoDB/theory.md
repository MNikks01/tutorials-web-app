# Module 05: Databases — RDS & DynamoDB — Theory

## Overview

As a MERN developer, you're comfortable with MongoDB. AWS offers three main database paths:

| Path | Service | When |
|------|---------|------|
| Keep MongoDB | MongoDB Atlas | You want managed MongoDB |
| Relational DB | AWS RDS | You need SQL (joins, transactions) |
| NoSQL scale | AWS DynamoDB | You need single-digit ms at any scale |

---

## Section 1: Amazon RDS

### What is RDS?
RDS (Relational Database Service) is managed SQL. AWS handles: patching, backups, failover, read replicas, storage scaling. You manage: schema, queries, indexes.

**Engines available:** PostgreSQL, MySQL, MariaDB, Oracle, SQL Server, Aurora (AWS-native)

**MERN developers choose RDS when:**
- Application requires complex joins or relational integrity
- Team has SQL expertise
- Compliance requires ACID transactions
- Migrating a legacy MySQL/PostgreSQL app to AWS

**Choose PostgreSQL over MySQL:** More features, better JSON support (`jsonb`), more standards-compliant, better performance at scale. MySQL is fine too but PostgreSQL is the modern choice.

### RDS Key Concepts

**Multi-AZ Deployment:**
- Primary instance in one AZ, standby replica in another AZ
- Automatic failover (60-120 seconds) if primary fails
- Standby is NOT readable — it's only for failover
- Doubles cost — only for production

**Read Replicas:**
- Async replication from primary
- Readable — offload read traffic from primary
- Can be in a different region (cross-region replication)
- Up to 5 replicas per primary (15 for Aurora)

```
Without read replicas:
  All queries → Primary DB
  
With read replicas:
  Write queries → Primary DB
  Read queries → Read Replica 1 or 2
```

**Storage:**
- gp3 SSD: General purpose, 20 GB – 64 TB
- io2: Provisioned IOPS for high-performance
- Aurora scales automatically (10 GB → 128 TB)

**Connection Pooling:**
Node.js apps open many connections. RDS has connection limits:
- db.t3.micro: 66 connections
- db.t3.small: 150 connections
- db.t3.medium: 312 connections

With 10 Node.js processes (PM2 cluster mode) each with a pool of 20 connections = 200 connections. This can exhaust a t3.micro! Use **RDS Proxy** to pool connections.

### Connecting Node.js to RDS

```javascript
// PostgreSQL with pg and connection pooling
const { Pool } = require('pg');

const pool = new Pool({
  host: process.env.RDS_HOST,           // RDS endpoint
  port: process.env.RDS_PORT || 5432,
  database: process.env.RDS_DATABASE,
  user: process.env.RDS_USERNAME,
  password: process.env.RDS_PASSWORD,   // From Secrets Manager in production
  max: 20,                              // Max connections in pool
  idleTimeoutMillis: 30000,
  connectionTimeoutMillis: 2000,
  ssl: {
    rejectUnauthorized: true,           // Always use SSL in production
    ca: process.env.RDS_CA_CERT,        // RDS SSL certificate
  },
});
```

### When NOT to use RDS:
- You just need MongoDB → use Atlas
- Extreme scale (millions of reads/second) → use Aurora or DynamoDB
- Serverless/Lambda apps with spiky traffic → RDS connections are expensive; use Aurora Serverless v2 or DynamoDB

---

## Section 2: Amazon DynamoDB

### What is DynamoDB?
DynamoDB is a fully managed NoSQL key-value and document database. It delivers single-digit millisecond performance at any scale. There is no server to manage — just tables.

**Key facts:**
- No SQL — uses its own query language (PartiQL or SDK)
- Document model — similar to MongoDB
- Scales to millions of requests/second automatically
- Always-free tier: 25 GB, 25 WCU, 25 RCU

### MongoDB vs DynamoDB

| Feature | MongoDB | DynamoDB |
|---------|---------|----------|
| Query flexibility | High (any field) | Limited (partition key + sort key) |
| Schema | Flexible | Flexible |
| Joins | $lookup (limited) | No joins (denormalize) |
| Scale | Shard manually or Atlas | Automatic, limitless |
| Cost at low scale | Free (Atlas M0) | Free (always-free tier) |
| Cost at high scale | Moderate | Very cheap |
| Local dev | Easy (`mongod`) | DynamoDB Local or LocalStack |
| Transactions | Yes | Yes |
| Full-text search | Atlas Search | No (use OpenSearch) |

**Choose DynamoDB when:**
- Single-table design fits your access patterns
- Need infinite scale without ops overhead
- Serverless apps (Lambda) — DynamoDB has no connection overhead
- Simple key-value lookups are the primary access pattern

**Choose MongoDB/Atlas when:**
- Complex queries across multiple fields
- Ad-hoc queries (you don't know all access patterns upfront)
- Full MERN stack with Mongoose — familiar model

### DynamoDB Core Concepts

**Table:** Collection of items (like a MongoDB collection)
**Item:** A record (like a MongoDB document), up to 400 KB
**Attribute:** A field on an item (like a MongoDB field)

**Primary Key (required):**
- **Partition Key only** — unique identifier per item (like MongoDB `_id`)
- **Partition Key + Sort Key** — composite key; enables range queries

```
Table: Users
Partition Key: userId (string)
Sort Key: (none)

Table: Orders  
Partition Key: userId (string)   ← All orders for a user grouped together
Sort Key: orderId (string)       ← Sort by order ID or date
```

**Capacity Modes:**
- **On-Demand** — Pay per request ($1.25/million reads, $1.25/million writes). No capacity planning. Use for: unpredictable workloads, new apps.
- **Provisioned** — Pre-define RCUs and WCUs. Cheaper for predictable workloads. Use for: stable, high-throughput apps.

**Indexes:**
- **LSI (Local Secondary Index)** — Same partition key, different sort key. Created at table creation. Up to 5 per table.
- **GSI (Global Secondary Index)** — Different partition + sort keys. Like a separate table. Up to 20 per table. Enables flexible query patterns.

---

## Section 3: RDS Proxy

**Problem:** Lambda functions (or PM2 cluster apps) can create thousands of database connections quickly, overwhelming RDS connection limits.

**Solution:** RDS Proxy sits between your app and RDS, pools connections.

```
Lambda functions (1000 concurrent)
        │
        ▼ (up to 1000 connections)
   RDS Proxy (manages pool)
        │
        ▼ (small pool, e.g., 20 connections)
   RDS PostgreSQL
```

**When to use RDS Proxy:**
- Lambda connecting to RDS (essential)
- Many EC2 instances connecting to small RDS instance
- Connection spikes causing "too many connections" errors

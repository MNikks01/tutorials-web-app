# Module 1: Introduction to Databases

## Introduction

A database is an organized collection of structured data, stored and accessed electronically. As a MERN developer, you've been using MongoDB — but databases are a far broader and deeper field. This module reframes your understanding from "a place to store JSON" to "an engineered system with guarantees about durability, consistency, and performance."

## Why Databases Exist

Before databases, applications stored data in flat files. This caused:

- **Data redundancy** — the same customer name stored in 50 files
- **Inconsistency** — update one file, forget the others
- **No concurrent access** — two processes writing the same file corrupt it
- **No query language** — every search required custom parsing code
- **No security** — anyone with file access sees everything

Databases solve all of these with a single abstraction layer between your application and persistent storage.

## Problem It Solves

```mermaid
graph TD
    A[Application] -->|Raw File I/O| B[File System]
    A -->|Structured Queries| C[Database Engine]
    C -->|Managed I/O| B
    
    style A fill:#e1f5fe
    style C fill:#c8e6c9
    style B fill:#fff3e0
```

The database engine handles:
- **Parsing** your query into an execution plan
- **Optimizing** that plan for minimal I/O
- **Executing** reads/writes against storage
- **Ensuring ACID** properties (or relaxed guarantees in NoSQL)
- **Managing concurrency** so multiple connections don't corrupt data
- **Recovery** after crashes

## Internal Architecture

Every database engine — PostgreSQL, MongoDB, Redis, Elasticsearch — shares a similar layered architecture:

```mermaid
graph TD
    Client[Client Connection] --> Parser[Query Parser]
    Parser --> Optimizer[Query Optimizer / Planner]
    Optimizer --> Executor[Execution Engine]
    Executor --> Storage[Storage Engine]
    Storage --> Buffer[Buffer Pool / Cache]
    Buffer --> Disk[Disk / SSD]
    
    Executor --> TxnMgr[Transaction Manager]
    Executor --> LockMgr[Lock Manager]
    Storage --> WAL[Write-Ahead Log]
    
    style Client fill:#e3f2fd
    style Storage fill:#e8f5e9
    style Disk fill:#fff3e0
```

### Layer Breakdown

| Layer | PostgreSQL | MongoDB | Redis |
|-------|-----------|---------|-------|
| **Parser** | SQL parser | BSON command parser | RESP protocol parser |
| **Optimizer** | Cost-based query planner | Query shape optimizer | N/A (key-value) |
| **Execution** | Executor with nodes | Aggregation pipeline | Single-threaded event loop |
| **Storage** | Heap files + TOAST | WiredTiger B-tree/LSM | In-memory hash tables |
| **Durability** | WAL (Write-Ahead Log) | Journal (WiredTiger log) | RDB snapshots + AOF |

## Core Concepts

### 1. Data Models

The data model defines how you structure, relate, and query data:

| Model | Structure | Example DB | Best For |
|-------|-----------|-----------|----------|
| **Relational** | Tables with rows and columns | PostgreSQL, MySQL | Structured data with relationships |
| **Document** | JSON/BSON documents | MongoDB, CouchDB | Semi-structured, evolving schemas |
| **Key-Value** | Simple key → value pairs | Redis, DynamoDB | Caching, sessions, counters |
| **Column-Family** | Column families with rows | Cassandra, HBase | Wide rows, time-series at scale |
| **Graph** | Nodes and edges | Neo4j, Neptune | Relationships and traversals |
| **Time-Series** | Timestamped data points | InfluxDB, TimescaleDB | Metrics, IoT, monitoring |
| **Search** | Inverted indexes | Elasticsearch | Full-text search, log analytics |
| **Vector** | High-dimensional vectors | Pinecone, Qdrant | AI embeddings, similarity search |

### 2. CRUD Operations

Every database supports Create, Read, Update, Delete — but the abstraction differs:

```javascript
// MongoDB (what you know)
await db.collection('users').insertOne({ name: 'Nikhil', role: 'engineer' });
await db.collection('users').findOne({ name: 'Nikhil' });
await db.collection('users').updateOne({ name: 'Nikhil' }, { $set: { role: 'senior' } });
await db.collection('users').deleteOne({ name: 'Nikhil' });

// PostgreSQL equivalent (what you'll learn)
// INSERT INTO users (name, role) VALUES ('Nikhil', 'engineer');
// SELECT * FROM users WHERE name = 'Nikhil';
// UPDATE users SET role = 'senior' WHERE name = 'Nikhil';
// DELETE FROM users WHERE name = 'Nikhil';

// Redis equivalent
// SET user:nikhil '{"name":"Nikhil","role":"engineer"}'
// GET user:nikhil
// SET user:nikhil '{"name":"Nikhil","role":"senior"}'
// DEL user:nikhil
```

### 3. Schema vs Schemaless

**Schema-on-write** (SQL): You define the schema first. Every row must conform.

**Schema-on-read** (MongoDB): You store whatever you want. You validate when reading.

Neither is universally better. Schema-on-write catches bugs early. Schema-on-read gives flexibility. Production MongoDB uses Mongoose schemas or JSON Schema validation — effectively adding schema-on-write to a schemaless database.

### 4. Indexes

An index is a separate data structure that makes queries faster at the cost of slower writes and more storage. Without an index, the database scans every row/document (full table scan / collection scan).

```mermaid
graph LR
    Q[Query: WHERE email = 'x'] --> I{Index exists?}
    I -->|Yes| B[B-tree lookup: O(log n)]
    I -->|No| S[Full scan: O(n)]
    
    style B fill:#c8e6c9
    style S fill:#ffcdd2
```

### 5. Transactions

A transaction groups multiple operations into an atomic unit. Either all succeed or all fail. This is critical for financial systems, inventory management, and any operation where partial completion means data corruption.

### 6. Durability

When a database says "write confirmed," the data must survive a crash. Databases achieve this through:
- **Write-Ahead Logging (WAL)**: Write the change to a log file before applying it
- **Journaling**: MongoDB's equivalent of WAL
- **Fsync**: Force the OS to flush data from memory to disk

## Detailed Examples

### Connecting to Different Databases from Node.js

```javascript
// MongoDB (you know this)
const { MongoClient } = require('mongodb');
const mongo = new MongoClient('mongodb://localhost:27017');
await mongo.connect();
const db = mongo.db('myapp');

// PostgreSQL
const { Pool } = require('pg');
const pg = new Pool({ connectionString: 'postgresql://localhost:5432/myapp' });
const result = await pg.query('SELECT * FROM users WHERE id = $1', [1]);

// Redis
const Redis = require('ioredis');
const redis = new Redis('redis://localhost:6379');
await redis.set('session:abc', JSON.stringify({ userId: 1 }));

// Elasticsearch
const { Client } = require('@elastic/elasticsearch');
const es = new Client({ node: 'http://localhost:9200' });
await es.index({ index: 'products', body: { name: 'Laptop', price: 999 } });
```

## Production Use Cases

| Use Case | Database Choice | Why |
|----------|----------------|-----|
| User profiles, orders | PostgreSQL | ACID transactions, relational integrity |
| Product catalog (flexible schema) | MongoDB | Varying attributes per category |
| Session storage | Redis | Sub-millisecond reads, TTL expiry |
| Product search | Elasticsearch | Full-text search, faceted filtering |
| Social graph | Neo4j | Friend-of-friend traversals |
| Application metrics | InfluxDB | Time-bucketed aggregations |
| AI semantic search | Qdrant | Vector similarity on embeddings |

## Performance Considerations

- **Latency**: Redis (~0.1ms) < PostgreSQL (~1-5ms) < MongoDB (~1-10ms) < Elasticsearch (~10-50ms)
- **Throughput**: Depends on workload pattern (read-heavy vs write-heavy)
- **Connection pooling**: Always use connection pools in Node.js — creating a new connection per request is 100x slower
- **Network round trips**: Batch operations when possible; every query is a network call

## Security Considerations

- Never expose database ports to the public internet
- Always use authentication (MongoDB defaults were historically open)
- Encrypt connections with TLS in production
- Use least-privilege access: your app should not connect as the admin user
- Sanitize inputs — SQL injection and NoSQL injection are both real

## Scalability Considerations

```mermaid
graph TD
    A[Single Server] -->|Vertical Scaling| B[Bigger Server]
    A -->|Read Replicas| C[Primary + Replicas]
    C -->|Sharding| D[Distributed Cluster]
    
    B -->|Limit| E[Hardware ceiling]
    D -->|Complexity| F[Distributed systems challenges]
```

- **Vertical scaling** (bigger machine) works until it doesn't — there's a hardware ceiling
- **Read replicas** handle read-heavy workloads
- **Sharding** distributes writes across machines but adds operational complexity
- Choose the simplest architecture that handles your load

## Common Mistakes

1. **Using MongoDB for everything** — it's not ideal for highly relational data with complex joins
2. **Not using indexes** — a collection scan on 10M documents takes seconds; an indexed query takes milliseconds
3. **Ignoring connection pooling** — opening a new connection per request kills throughput
4. **Storing sessions in the primary database** — use Redis
5. **Not planning for schema migration** — schema-on-read doesn't mean schema-never
6. **Premature sharding** — a single PostgreSQL instance handles millions of rows easily

## Best Practices

1. Choose the database based on the access pattern, not the hype
2. Always use connection pools
3. Index the fields you query on
4. Monitor slow queries from day one
5. Back up before you need to restore
6. Use transactions for multi-document/multi-row operations that must be atomic
7. Separate OLTP (transactional) from OLAP (analytical) workloads

## Hands-On Lab

### Lab 1: Run Five Databases Locally

```bash
# PostgreSQL
docker run -d --name pg -e POSTGRES_PASSWORD=secret -p 5432:5432 postgres:16

# MongoDB
docker run -d --name mongo -p 27017:27017 mongo:7

# Redis
docker run -d --name redis -p 6379:6379 redis:7

# Elasticsearch
docker run -d --name es -e "discovery.type=single-node" -e "xpack.security.enabled=false" -p 9200:9200 elasticsearch:8.12.0

# Neo4j
docker run -d --name neo4j -e NEO4J_AUTH=neo4j/secretpassword -p 7474:7474 -p 7687:7687 neo4j:5
```

### Lab 2: Connect from Node.js

Write a single Node.js script that connects to all five databases, inserts a record, reads it back, and prints the result. This gives you a visceral sense of how each database feels.

## Assignments

1. **Research Assignment**: Pick three applications you use daily. For each, hypothesize which databases they use and why. Then look up their actual tech stack.
2. **Comparison Table**: Create a table comparing PostgreSQL, MongoDB, Redis, Elasticsearch, and Neo4j across: data model, query language, consistency model, scaling strategy, and ideal use case.
3. **Code Assignment**: Extend Lab 2 to also perform an update and delete on each database.

## Quiz Questions

1. What is the difference between schema-on-write and schema-on-read?
2. Why does a full table scan become a problem at scale?
3. Name three things a database engine handles that raw file I/O does not.
4. What is the purpose of a Write-Ahead Log?
5. When would you choose Redis over PostgreSQL?

## Interview Questions

1. **Q: What are the main categories of databases?**
   A: Relational (PostgreSQL, MySQL), Document (MongoDB), Key-Value (Redis), Column-Family (Cassandra), Graph (Neo4j), Time-Series (InfluxDB), Search (Elasticsearch), and Vector (Pinecone, Qdrant). Each is optimized for a different access pattern.

2. **Q: How do you choose the right database for a project?**
   A: Start with the access patterns — what queries will you run most? Consider consistency requirements (ACID vs eventual), schema flexibility, scalability needs, and operational complexity. Often the answer is a polyglot architecture: PostgreSQL for transactional data, Redis for caching, Elasticsearch for search.

3. **Q: What is a connection pool and why does it matter?**
   A: A connection pool maintains a set of pre-established database connections that are reused across requests. Creating a TCP connection, performing TLS handshake, and authenticating takes 10-50ms. A pool amortizes this cost and limits the total connections to the database, preventing connection exhaustion.

## Advanced Topics

- **Polyglot persistence**: Using multiple databases in a single system, each for what it does best
- **Database-per-service** in microservices: Each service owns its database
- **NewSQL**: Databases like CockroachDB and TiDB that provide SQL with distributed scalability
- **Serverless databases**: Neon (PostgreSQL), PlanetScale (MySQL), MongoDB Atlas Serverless
- **Embedded databases**: SQLite, LevelDB, RocksDB — databases that run inside your process

## Summary

Databases are not just storage — they are engineered systems with guarantees about consistency, durability, concurrency, and performance. Understanding their internals transforms you from a developer who uses databases to an engineer who designs data architectures. This course takes you through every major database category, from the theory that drives them to the production practices that keep them running.

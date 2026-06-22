# Module 55: Database Services on AWS

## Introduction

AWS provides managed database services that handle provisioning, patching, backups, and high availability. Understanding which service fits which use case is critical for system design.

## Core Concepts

### AWS Database Landscape

```mermaid
graph TD
    subgraph "Relational"
        RDS[RDS: PostgreSQL, MySQL, MariaDB]
        Aurora[Aurora: MySQL/PostgreSQL, 5x performance]
    end
    
    subgraph "NoSQL"
        DynamoDB[DynamoDB: Key-Value/Document, serverless]
        DocumentDB[DocumentDB: MongoDB compatible]
        ElastiCache[ElastiCache: Redis/Memcached]
    end
    
    subgraph "Special Purpose"
        Neptune[Neptune: Graph database]
        Timestream[Timestream: Time-series]
        OpenSearch[OpenSearch: Search and analytics]
        QLDB[QLDB: Ledger/immutable]
        Keyspaces[Keyspaces: Cassandra compatible]
    end
```

### RDS (Relational Database Service)

```javascript
const { Pool } = require('pg');

// Connect to RDS PostgreSQL
const pool = new Pool({
  host: process.env.RDS_HOSTNAME,
  port: 5432,
  database: 'myapp',
  user: process.env.RDS_USERNAME,
  password: process.env.RDS_PASSWORD,
  ssl: { rejectUnauthorized: true },
  max: 10
});

// For Lambda: use RDS Proxy to manage connections
// Solves Lambda cold start + connection exhaustion
const pool = new Pool({
  host: process.env.RDS_PROXY_HOSTNAME,
  port: 5432,
  database: 'myapp',
  user: process.env.RDS_USERNAME,
  password: process.env.RDS_PASSWORD,
  ssl: { rejectUnauthorized: true }
});
```

### Aurora vs RDS

| Feature | RDS | Aurora |
|---------|-----|--------|
| **Storage** | EBS (single AZ) | Distributed across 3 AZs, auto-grows |
| **Replicas** | Up to 5, async | Up to 15, <20ms lag |
| **Failover** | 60-120 seconds | <30 seconds |
| **Serverless** | No | Aurora Serverless v2 (auto-scales) |
| **Cost** | Lower for small workloads | 20% more, but better at scale |

### DynamoDB

```javascript
const { DynamoDBClient } = require('@aws-sdk/client-dynamodb');
const { DynamoDBDocumentClient, PutCommand, QueryCommand } = require('@aws-sdk/lib-dynamodb');

const client = DynamoDBDocumentClient.from(new DynamoDBClient({ region: 'us-east-1' }));

// Single-table design: users and orders in one table
// PK: USER#<id>  SK: PROFILE or ORDER#<timestamp>

await client.send(new PutCommand({
  TableName: 'MyApp',
  Item: {
    PK: `USER#${userId}`,
    SK: 'PROFILE',
    name: 'Nikhil',
    email: 'nikhil@example.com',
    GSI1PK: `EMAIL#nikhil@example.com`
  }
}));

await client.send(new PutCommand({
  TableName: 'MyApp',
  Item: {
    PK: `USER#${userId}`,
    SK: `ORDER#${new Date().toISOString()}`,
    total: 99.99,
    status: 'pending'
  }
}));

// Query all orders for a user (same partition key = efficient)
const { Items } = await client.send(new QueryCommand({
  TableName: 'MyApp',
  KeyConditionExpression: 'PK = :pk AND begins_with(SK, :sk)',
  ExpressionAttributeValues: {
    ':pk': `USER#${userId}`,
    ':sk': 'ORDER#'
  },
  ScanIndexForward: false
}));
```

### ElastiCache (Redis)

```javascript
const Redis = require('ioredis');

// ElastiCache Redis Cluster Mode
const redis = new Redis.Cluster([
  { host: 'clustercfg.myredis.abc123.use1.cache.amazonaws.com', port: 6379 }
], {
  redisOptions: { tls: {} },
  slotsRefreshTimeout: 2000
});
```

### Choosing the Right AWS Database

| Use Case | Service | Why |
|----------|---------|-----|
| General-purpose relational | **Aurora PostgreSQL** | Best perf/cost for OLTP |
| Simple relational, low budget | **RDS PostgreSQL** | Proven, cheaper |
| Key-value with predictable access | **DynamoDB** | Serverless, single-digit ms |
| Caching | **ElastiCache Redis** | Managed Redis, multi-AZ |
| Full-text search | **OpenSearch** | Managed Elasticsearch |
| Graph queries | **Neptune** | Managed graph DB |
| MongoDB compatibility | **DocumentDB or Atlas** | Partial compatibility |
| Time-series/IoT | **Timestream** | Serverless time-series |

## Common Mistakes

1. **Using RDS without Multi-AZ** — single AZ = single point of failure
2. **Not using RDS Proxy with Lambda** — Lambda + RDS = connection exhaustion
3. **DynamoDB without proper key design** — leads to hot partitions
4. **Over-provisioning** — start small, use auto-scaling
5. **Public database endpoints** — always use VPC, private subnets

## Interview Questions

1. **Q: When would you choose DynamoDB over Aurora PostgreSQL?**
   A: DynamoDB when: access patterns are known and simple (key lookups, narrow queries), need single-digit millisecond latency at any scale, want serverless (no capacity planning), and data model fits key-value/document. Aurora PostgreSQL when: complex queries (JOINs, aggregations), flexible querying (ad-hoc WHERE clauses), ACID transactions across tables, or when migrating from existing PostgreSQL.

2. **Q: How do you handle Lambda + RDS connection limits?**
   A: Use RDS Proxy. Lambda functions can spin up hundreds of concurrent instances, each opening a database connection. RDS Proxy pools and shares connections, reducing the load on the database from thousands of short-lived Lambda connections to a stable pool. Also set `min_connections` to 0 in the Lambda's pool config.

## Summary

AWS offers managed databases for every use case. Aurora for relational, DynamoDB for key-value, ElastiCache for caching, OpenSearch for search. Managed databases cost more per-instance but save engineering time on operations. For most teams, managed is the right choice.

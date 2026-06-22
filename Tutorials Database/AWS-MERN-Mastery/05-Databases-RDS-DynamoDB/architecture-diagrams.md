# Module 05: Databases — Architecture Diagrams

## 1. Multi-Database MERN Architecture

```
React Frontend
     │
     │ HTTPS API calls
     ▼
Express (Node.js API)
     │
     ├── MongoDB (Mongoose)
     │   └── Users, Posts, Uploads, Sessions
     │       (Primary app data — flexible schema)
     │
     ├── RDS PostgreSQL (node-postgres Pool)
     │   └── Financial data, reporting, analytics
     │       (Relational integrity required)
     │
     └── DynamoDB (AWS SDK v3)
         └── Sessions, Cache, Rate limits, Leaderboards
             (High-frequency reads/writes, TTL)

Rule of thumb:
  MongoDB  → Documents with varying structure (most MERN app data)
  RDS      → Data needing ACID transactions, complex joins
  DynamoDB → High-velocity single-key lookups with predictable patterns
```

## 2. RDS High Availability (Multi-AZ)

```
                     Route 53
                        │
              ┌─────────┴──────────┐
              │                    │
         AZ us-east-1a         AZ us-east-1b
              │                    │
         ┌────────┐           ┌────────┐
         │ EC2 /  │           │ EC2 /  │
         │  ECS   │           │  ECS   │
         └───┬────┘           └───┬────┘
             │                   │
             └─────────┬─────────┘
                       │
                  ┌────┴────┐
                  │RDS Proxy│  ← Connection pooling
                  └────┬────┘
                       │
          ┌────────────┴────────────┐
          │                         │
    ┌─────────────┐          ┌─────────────┐
    │ Primary DB  │ ←sync→   │ Standby DB  │
    │ (us-east-1a)│          │ (us-east-1b)│
    └─────────────┘          └─────────────┘
         Read/Write             Read (replica)
                                Auto-failover: ~30s

Multi-AZ benefits:
- Automatic failover on primary failure
- Standby in different AZ for AZ failure protection
- Automated backups taken from standby (no I/O impact on primary)
- NOT for read scaling — use Read Replicas for that
```

## 3. DynamoDB Single-Table Design

```
Table: mern-content
───────────────────────────────────────────────────────────
PK                │ SK               │ Other Attributes
──────────────────┼──────────────────┼───────────────────
USER#user_123     │ PROFILE          │ email, name, avatar
USER#user_123     │ POST#2024-01-15  │ title, body, tags
USER#user_123     │ POST#2024-01-20  │ title, body, tags
POST#post_abc     │ META             │ userId, title, views
POST#post_abc     │ LIKE#user_456    │ likedAt
POST#post_abc     │ COMMENT#2024-01  │ userId, body
CATEGORY#tech     │ POST#post_abc    │ GSI entries
───────────────────────────────────────────────────────────

Access patterns:
  Get user profile        → PK=USER#id, SK=PROFILE
  Get all user's posts    → PK=USER#id, SK begins_with POST#
  Get post + metadata     → PK=POST#id, SK=META
  Get post's comments     → PK=POST#id, SK begins_with COMMENT#
  Get posts by category   → GSI: PK=CATEGORY#name, SK sorts by time

GSI (Global Secondary Index):
  GSI1PK = CATEGORY#tech
  GSI1SK = 2024-01-15T10:30:00Z (for time-sorted access)
```

## 4. RDS Connection Pooling Strategy

```
Without RDS Proxy (naive):
                                     
  PM2 Process 1 ──┐                   
  PM2 Process 2 ──┼── 4 connections each ──→  RDS
  PM2 Process 3 ──┼── = 12 connections        (max: 50)
  PM2 Process 4 ──┘                   
                                      
  Scales to ECS: 10 tasks × 4 processes × 4 pool = 160 connections
  RDS db.t3.micro max: 34 connections → CONNECTION REFUSED

With RDS Proxy:

  PM2 Process 1 ──┐                         
  PM2 Process 2 ──┼── Many connections ──→  RDS Proxy ──→ RDS
  PM2 Process 3 ──┤    (pooled/multiplexed)  (manages pool)
  PM2 Process 4 ──┘   to Proxy              
  ECS Task 1 ─────┘                         
  ECS Task 2 ─────┘                         
                                      
  Proxy maintains efficient pool to RDS (15-20 connections)
  regardless of how many app instances connect to proxy.
  Supports IAM auth to proxy (no credentials in app).
```

## 5. Database Selection Decision Tree

```
New data type to store?
        │
        ▼
Is it financial/requires ACID transactions?
  Yes → RDS PostgreSQL
  No  → ↓
        │
Is access pattern: key → value, known upfront, high throughput?
  Yes → DynamoDB
  No  → ↓
        │
Is schema flexible, varies per document?
  Yes → MongoDB (Mongoose)
  No  → RDS (with fixed schema)

Examples:
  User profiles with varying fields → MongoDB
  Order processing with payments → RDS
  Session storage, leaderboard → DynamoDB
  Blog posts with comments → MongoDB
  Invoices, accounting → RDS
  Rate limiting, counters → DynamoDB
```

## 6. Multi-Region Database Architecture

```
Primary Region (us-east-1):
  ┌─────────────┐   Async replication   ┌─────────────┐
  │ RDS Primary │ ──────────────────→   │ RDS Read    │
  │             │                        │ Replica     │
  └─────────────┘                        └─────────────┘
                                    
  ┌─────────────────────────────────┐
  │ DynamoDB Global Tables          │
  │ us-east-1 ←──── replication ──→│ ap-south-1
  └─────────────────────────────────┘
  
DynamoDB Global Tables: ~1 second replication, multi-active (write anywhere)
RDS Read Replica: ~milliseconds lag, read-only in replica
RDS Cross-Region Replica: for DR failover, ~60-120 second RPO
```

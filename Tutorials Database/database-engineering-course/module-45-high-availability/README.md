# Module 45: High Availability

## Introduction

High availability (HA) means your database remains operational and accessible despite failures — hardware crashes, network partitions, software bugs, datacenter outages. HA is measured in "nines": 99.9% uptime (8.7 hours downtime/year) vs 99.99% (52 minutes/year) vs 99.999% (5.2 minutes/year).

## Why It Exists

A single database server is a single point of failure. If it goes down, your entire application goes down. HA architectures eliminate single points of failure through redundancy, automatic failover, and geographic distribution.

## Core Concepts

### Availability Math

| Level | Uptime | Downtime/Year | Downtime/Month |
|-------|--------|---------------|----------------|
| 99% | "Two nines" | 3.65 days | 7.3 hours |
| 99.9% | "Three nines" | 8.7 hours | 43.8 minutes |
| 99.99% | "Four nines" | 52.6 minutes | 4.4 minutes |
| 99.999% | "Five nines" | 5.26 minutes | 26.3 seconds |

**Combined availability**: If your app depends on 3 services each at 99.9%, combined availability = 0.999³ = 99.7% (not 99.9%).

### HA Architecture Patterns

```mermaid
graph TD
    subgraph "Active-Passive (Primary-Standby)"
        AP_LB[Load Balancer] --> AP_P[Primary - Active]
        AP_P -->|Replication| AP_S[Standby - Passive]
        AP_S -->|"Failover (promote)"| AP_P2[New Primary]
    end
```

```mermaid
graph TD
    subgraph "Active-Active (Multi-Primary)"
        AA_LB[Load Balancer] --> AA_P1[Primary 1]
        AA_LB --> AA_P2[Primary 2]
        AA_P1 <-->|"Bi-directional replication"| AA_P2
    end
```

| Pattern | Writes | Failover Time | Complexity | Example |
|---------|--------|---------------|-----------|---------|
| **Active-Passive** | One node | 10-30 seconds | Low | PostgreSQL + Patroni |
| **Active-Active** | Multiple nodes | Near-zero | High (conflict resolution) | CockroachDB, Cassandra |
| **Multi-AZ** | One primary, cross-AZ replicas | ~60 seconds | Medium | AWS RDS Multi-AZ |
| **Multi-Region** | Region-local primaries | Application-level routing | Very high | Spanner, CockroachDB |

### PostgreSQL HA with Patroni

```mermaid
graph TD
    App[Application] --> HAProxy[HAProxy / PgBouncer]
    HAProxy --> P[Primary]
    HAProxy --> R1[Replica 1]
    HAProxy --> R2[Replica 2]
    
    P --> etcd[etcd Cluster]
    R1 --> etcd
    R2 --> etcd
    
    Patroni1[Patroni Agent] --> P
    Patroni2[Patroni Agent] --> R1
    Patroni3[Patroni Agent] --> R2
    
    Patroni1 --> etcd
    Patroni2 --> etcd
    Patroni3 --> etcd
```

Patroni manages PostgreSQL HA:
- Uses etcd/ZooKeeper for leader election
- Automatic failover when primary fails
- Handles replica promotion and reconfiguration
- Prevents split-brain (two primaries)

### MongoDB HA

MongoDB replica sets provide built-in HA:
- 3+ member replica set
- Automatic election when primary fails (10-12 seconds)
- Application driver automatically discovers new primary
- `w: "majority"` ensures write durability

### Redis HA with Sentinel

```mermaid
graph TD
    App[Application] --> Sentinel1[Sentinel 1]
    App --> Sentinel2[Sentinel 2]
    App --> Sentinel3[Sentinel 3]
    
    Sentinel1 --> Master[Redis Master]
    Sentinel1 --> Slave1[Redis Replica 1]
    Sentinel1 --> Slave2[Redis Replica 2]
    
    Master -->|Replication| Slave1
    Master -->|Replication| Slave2
```

Redis Sentinel monitors Redis instances, detects failures, and promotes replicas:

```javascript
const Redis = require('ioredis');

// Connect via Sentinel (automatic failover-aware)
const redis = new Redis({
  sentinels: [
    { host: 'sentinel-1', port: 26379 },
    { host: 'sentinel-2', port: 26379 },
    { host: 'sentinel-3', port: 26379 }
  ],
  name: 'mymaster',  // Sentinel group name
  role: 'master'     // Connect to current master
});
```

### Health Checks and Monitoring

```javascript
// Express.js health check endpoint for database
app.get('/health', async (req, res) => {
  const checks = {};
  
  try {
    await pgPool.query('SELECT 1');
    checks.postgresql = 'healthy';
  } catch (e) {
    checks.postgresql = 'unhealthy';
  }
  
  try {
    await redis.ping();
    checks.redis = 'healthy';
  } catch (e) {
    checks.redis = 'unhealthy';
  }
  
  try {
    await mongoClient.db().admin().ping();
    checks.mongodb = 'healthy';
  } catch (e) {
    checks.mongodb = 'unhealthy';
  }
  
  const allHealthy = Object.values(checks).every(s => s === 'healthy');
  res.status(allHealthy ? 200 : 503).json(checks);
});
```

## Production Use Cases

### Zero-Downtime Deployments

```mermaid
sequenceDiagram
    participant LB as Load Balancer
    participant Old as Old Primary
    participant New as New Primary
    participant Rep as Replicas
    
    Note over LB,Rep: Rolling upgrade
    LB->>Old: Stop sending new connections
    Old->>Old: Drain existing connections
    Old->>New: Promote replica to primary
    New->>Rep: Start replicating to remaining replicas
    LB->>New: Route traffic to new primary
    Note over Old: Upgrade old primary, add back as replica
```

### Connection Retry Logic

```javascript
const { Pool } = require('pg');

class ResilientPool {
  constructor(config) {
    this.pool = new Pool(config);
    this.maxRetries = 3;
    this.retryDelay = 1000;
  }
  
  async query(text, params) {
    for (let attempt = 1; attempt <= this.maxRetries; attempt++) {
      try {
        return await this.pool.query(text, params);
      } catch (error) {
        const isTransient = ['ECONNREFUSED', 'ECONNRESET', '57P01'].includes(error.code);
        if (!isTransient || attempt === this.maxRetries) throw error;
        
        console.warn(`DB query failed (attempt ${attempt}), retrying in ${this.retryDelay}ms`);
        await new Promise(r => setTimeout(r, this.retryDelay * attempt));
      }
    }
  }
}
```

## Common Mistakes

1. **No automatic failover** — manual failover means downtime equals your response time
2. **Not testing failover** — the first real failover shouldn't be in production at 3 AM
3. **Split-brain** — two nodes think they're primary; use fencing and consensus
4. **Ignoring application-level HA** — database HA means nothing if the app doesn't handle reconnection
5. **Single-AZ deployment** — all replicas in one availability zone fail together

## Best Practices

1. Deploy across multiple availability zones
2. Use automatic failover (Patroni, MongoDB replica sets, Redis Sentinel)
3. Test failover regularly (chaos engineering)
4. Implement connection retry logic in applications
5. Monitor replication lag and failover events
6. Use health check endpoints for load balancers
7. Document and practice runbooks for manual intervention

## Interview Questions

1. **Q: How would you design a highly available database architecture?**
   A: Deploy a primary-replica setup across 3 availability zones. Use a consensus-based failover manager (Patroni for PostgreSQL, built-in elections for MongoDB). Put a load balancer in front that routes writes to the primary and reads to replicas. Implement connection retry logic in the application. Monitor replication lag and health metrics. Test failover monthly. For cross-region HA, add asynchronous replication to a secondary region with a documented promotion procedure.

2. **Q: What is split-brain and how do you prevent it?**
   A: Split-brain occurs when network partition causes two nodes to both believe they're the primary, accepting conflicting writes. Prevent with: quorum-based election (requires majority of nodes), fencing (STONITH — Shoot The Other Node In The Head — cuts power to the old primary), and lease-based leadership (primary must renew a distributed lock periodically).

## Summary

High availability is about eliminating single points of failure. The stack: redundant database nodes across availability zones, automatic failover with consensus (Patroni/etcd, MongoDB elections, Redis Sentinel), connection retry logic in applications, and regular failure testing. HA is not a feature you enable — it's an architecture you design, test, and maintain.

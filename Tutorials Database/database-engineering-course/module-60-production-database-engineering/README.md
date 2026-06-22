# Module 60: Production Database Engineering

## Introduction

This final module ties everything together: the day-to-day practices, checklists, and decision frameworks you need as a production database engineer. It's the accumulated wisdom from modules 1-59 applied to real-world operations.

## Core Concepts

### Production Readiness Checklist

```mermaid
graph TD
    subgraph "Before Launch"
        Schema[Schema Design Reviewed]
        Indexes[Indexes Match Query Patterns]
        Security[Security Hardened]
        Backup[Backup Strategy Tested]
        Monitor[Monitoring Configured]
        Runbook[Runbooks Written]
    end
    
    subgraph "After Launch"
        Observe[Observe Metrics]
        Tune[Tune Based on Real Traffic]
        Scale[Scale as Needed]
        Maintain[Ongoing Maintenance]
    end
    
    Schema --> Indexes --> Security --> Backup --> Monitor --> Runbook
    Runbook --> Observe --> Tune --> Scale --> Maintain
    Maintain --> Observe
```

### Database Selection Guide

| Scenario | Primary DB | Supporting DBs |
|----------|-----------|---------------|
| **SaaS Application** | PostgreSQL (users, billing, core data) | Redis (sessions, cache), Elasticsearch (search) |
| **E-Commerce** | PostgreSQL (orders, inventory) | MongoDB (product catalog), Redis (cart, cache), ES (search) |
| **Social Media** | PostgreSQL (users, relationships) | Redis (feed cache, counters), ES (search), TimescaleDB (analytics) |
| **IoT Platform** | TimescaleDB (sensor data) | PostgreSQL (device registry), Redis (real-time state) |
| **AI/ML Platform** | PostgreSQL (metadata) | pgvector or Pinecone (embeddings), Redis (cache), S3 (model artifacts) |

### Migration Strategy

```javascript
// Zero-downtime migration pattern
// Phase 1: Dual-write (write to both old and new)
// Phase 2: Backfill (migrate historical data)
// Phase 3: Shadow-read (compare results from both)
// Phase 4: Cutover (switch reads to new, stop writes to old)
// Phase 5: Cleanup (remove old code and data)

// Phase 1: Dual-write middleware
class DualWriter {
  constructor(oldDb, newDb) {
    this.oldDb = oldDb;
    this.newDb = newDb;
    this.newDbEnabled = true;
  }
  
  async write(table, data) {
    // Always write to old (source of truth during migration)
    await this.oldDb.query(
      `INSERT INTO ${table} (id, data) VALUES ($1, $2) ON CONFLICT (id) DO UPDATE SET data = $2`,
      [data.id, data]
    );
    
    // Also write to new (async, don't fail the request)
    if (this.newDbEnabled) {
      try {
        await this.newDb.insertOne(data);
      } catch (error) {
        console.error('Dual-write to new DB failed:', error);
        // Track failures for reconciliation
      }
    }
  }
}
```

### Connection Management

```javascript
// Production-grade connection setup
const { Pool } = require('pg');

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  
  // Pool sizing: 2-3x CPU cores for primary
  max: 20,
  min: 5,
  
  // Timeouts
  idleTimeoutMillis: 30000,      // Close idle connections after 30s
  connectionTimeoutMillis: 5000,  // Fail if can't connect in 5s
  
  // Statement timeout (prevent runaway queries)
  statement_timeout: 30000,       // Kill queries after 30s
  
  // SSL
  ssl: process.env.NODE_ENV === 'production' ? { rejectUnauthorized: true } : false
});

// Graceful shutdown
process.on('SIGTERM', async () => {
  console.log('Draining database connections...');
  await pool.end();
  process.exit(0);
});

// Health monitoring
pool.on('error', (err) => {
  console.error('Unexpected pool error:', err);
});

setInterval(() => {
  const { totalCount, idleCount, waitingCount } = pool;
  if (waitingCount > 0) {
    console.warn(`DB pool pressure: ${waitingCount} waiting, ${totalCount} total, ${idleCount} idle`);
  }
}, 10000);
```

### Schema Change Management

```javascript
// Use a migration tool (node-pg-migrate, knex, prisma)
// Example with node-pg-migrate

// migrations/001_create_users.js
exports.up = (pgm) => {
  pgm.createTable('users', {
    id: 'id',
    email: { type: 'varchar(255)', notNull: true, unique: true },
    name: { type: 'varchar(255)', notNull: true },
    created_at: { type: 'timestamptz', default: pgm.func('NOW()') }
  });
  pgm.createIndex('users', 'email');
};

exports.down = (pgm) => {
  pgm.dropTable('users');
};

// Safe migration practices:
// 1. Never DROP COLUMN in production without a multi-step process
// 2. Add columns as nullable first, backfill, then add NOT NULL
// 3. Use CREATE INDEX CONCURRENTLY (doesn't lock the table)
// 4. Test migrations against a copy of production data
// 5. Always have a rollback plan
```

### Operational Runbook Template

```markdown
## Runbook: Database Response Time Degradation

### Symptoms
- p95 query latency > 500ms (normal: <50ms)
- Application error rate increasing
- "connection timeout" errors in application logs

### Diagnostic Steps
1. Check active connections: SELECT count(*) FROM pg_stat_activity;
2. Find slow queries: SELECT * FROM pg_stat_activity WHERE state = 'active' ORDER BY query_start;
3. Check locks: SELECT * FROM pg_locks WHERE NOT granted;
4. Check replication lag: SELECT * FROM pg_stat_replication;
5. Check disk I/O: iostat -x 1
6. Check memory: free -h

### Common Causes and Fixes
| Cause | Fix |
|-------|-----|
| Missing index | EXPLAIN ANALYZE the slow query, add index |
| Lock contention | Identify blocking query, kill if necessary |
| Connection exhaustion | Check pool config, kill idle connections |
| Disk full | Clear WAL/logs, expand storage |
| Vacuum behind | Run VACUUM (VERBOSE) on affected tables |
| Replication lag | Check replica I/O, consider scaling |

### Escalation
- If not resolved in 15 minutes → page senior DBA
- If data loss suspected → incident commander + CTO
```

## The Database Engineering Mindset

1. **Measure first, optimize second** — never guess about performance
2. **Design for failure** — every component will fail; plan for it
3. **Simplicity wins** — start with PostgreSQL; add complexity only when proven necessary
4. **Data is the most valuable asset** — protect it with backups, encryption, access controls
5. **Automate operations** — manual processes at 3 AM produce errors
6. **Test your recovery** — untested backups and failover plans are fiction
7. **Monitor everything** — if you can't see it, you can't fix it
8. **Document decisions** — future you (and your team) will thank you

## Summary

Production database engineering is where all 59 previous modules converge. Choose the right database for each workload. Design schemas for your access patterns. Index based on real queries. Secure with defense in depth. Back up and test recovery. Monitor the four golden signals. Automate operations. Document everything. And always remember: the database is the foundation — everything built on top of it depends on getting this right.

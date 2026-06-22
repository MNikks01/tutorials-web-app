# Module 51: Database Monitoring

## Introduction

You can't fix what you can't see. Database monitoring gives you visibility into performance, health, and anomalies before they become outages.

## Why It Exists

Databases degrade gradually. A slow query today becomes a timeout tomorrow and an outage next week. Without monitoring, you only learn about problems from angry users.

## Core Concepts

### The Four Golden Signals (for Databases)

| Signal | What to Measure | Example Metric |
|--------|----------------|----------------|
| **Latency** | Query response time | p50, p95, p99 query duration |
| **Traffic** | Queries per second | QPS by query type (SELECT, INSERT, UPDATE) |
| **Errors** | Failed queries | Connection errors, deadlocks, timeouts |
| **Saturation** | Resource utilization | CPU, memory, disk I/O, connections |

### Key Metrics by Database

#### PostgreSQL

```sql
-- Active connections vs max
SELECT count(*) AS active, 
       (SELECT setting::int FROM pg_settings WHERE name = 'max_connections') AS max
FROM pg_stat_activity WHERE state = 'active';

-- Slow queries (requires pg_stat_statements)
SELECT query, calls, mean_exec_time, total_exec_time
FROM pg_stat_statements
ORDER BY mean_exec_time DESC LIMIT 10;

-- Cache hit ratio (should be > 99%)
SELECT 
  sum(heap_blks_hit) / NULLIF(sum(heap_blks_hit) + sum(heap_blks_read), 0) AS cache_hit_ratio
FROM pg_statio_user_tables;

-- Replication lag
SELECT client_addr, state,
  pg_wal_lsn_diff(pg_current_wal_lsn(), replay_lsn) AS lag_bytes
FROM pg_stat_replication;

-- Dead tuples (need VACUUM?)
SELECT relname, n_dead_tup, n_live_tup,
  round(n_dead_tup::numeric / NULLIF(n_live_tup, 0) * 100, 2) AS dead_pct
FROM pg_stat_user_tables
ORDER BY n_dead_tup DESC LIMIT 10;
```

#### MongoDB

```javascript
// Server status
db.serverStatus().opcounters    // Operations: insert, query, update, delete
db.serverStatus().connections   // Current, available, totalCreated
db.serverStatus().wiredTiger.cache  // Cache usage

// Current operations (find slow queries)
db.currentOp({ "secs_running": { "$gt": 5 } })

// Replica set status
rs.status()                     // Member states, lag
rs.printReplicationInfo()       // Oplog size and window
```

#### Redis

```bash
# Key metrics
redis-cli INFO stats       # ops/sec, keyspace hits/misses
redis-cli INFO memory      # used_memory, fragmentation_ratio
redis-cli INFO replication # connected_slaves, repl_backlog
redis-cli INFO clients     # connected_clients, blocked_clients

# Slow log
redis-cli SLOWLOG GET 10   # Recent slow commands
redis-cli LATENCY LATEST   # Latency spikes
```

### Monitoring Stack

```mermaid
graph LR
    subgraph "Data Sources"
        PG[PostgreSQL]
        Mongo[MongoDB]
        Redis[Redis]
        App[Application]
    end
    
    subgraph "Collection"
        Exporter1[postgres_exporter]
        Exporter2[mongodb_exporter]
        Exporter3[redis_exporter]
        AppMetrics[prom-client]
    end
    
    PG --> Exporter1
    Mongo --> Exporter2
    Redis --> Exporter3
    App --> AppMetrics
    
    subgraph "Storage & Visualization"
        Prom[Prometheus]
        Grafana[Grafana]
    end
    
    Exporter1 --> Prom
    Exporter2 --> Prom
    Exporter3 --> Prom
    AppMetrics --> Prom
    Prom --> Grafana
    
    subgraph "Alerting"
        AM[Alertmanager]
        PD[PagerDuty / Slack]
    end
    
    Prom --> AM --> PD
```

### Application-Level Monitoring (Node.js)

```javascript
const client = require('prom-client');

// Database query duration histogram
const dbQueryDuration = new client.Histogram({
  name: 'db_query_duration_seconds',
  help: 'Database query duration in seconds',
  labelNames: ['operation', 'table', 'status'],
  buckets: [0.001, 0.005, 0.01, 0.05, 0.1, 0.5, 1, 5]
});

// Connection pool gauge
const dbPoolSize = new client.Gauge({
  name: 'db_pool_connections',
  help: 'Database connection pool metrics',
  labelNames: ['state']  // idle, active, waiting
});

// Wrap database queries
async function monitoredQuery(pool, text, params) {
  const end = dbQueryDuration.startTimer({ operation: 'query', table: 'unknown' });
  try {
    const result = await pool.query(text, params);
    end({ status: 'success' });
    return result;
  } catch (error) {
    end({ status: 'error' });
    throw error;
  }
}

// Expose /metrics endpoint for Prometheus
app.get('/metrics', async (req, res) => {
  dbPoolSize.set({ state: 'total' }, pool.totalCount);
  dbPoolSize.set({ state: 'idle' }, pool.idleCount);
  dbPoolSize.set({ state: 'waiting' }, pool.waitingCount);
  
  res.set('Content-Type', client.register.contentType);
  res.end(await client.register.metrics());
});
```

### Alerting Rules

```yaml
# Prometheus alert rules
groups:
  - name: database_alerts
    rules:
      - alert: HighQueryLatency
        expr: histogram_quantile(0.95, db_query_duration_seconds_bucket) > 1
        for: 5m
        labels:
          severity: warning
        annotations:
          summary: "p95 query latency > 1s for 5 minutes"
      
      - alert: ConnectionPoolExhausted
        expr: db_pool_connections{state="waiting"} > 0
        for: 1m
        labels:
          severity: critical
        annotations:
          summary: "Queries waiting for database connections"
      
      - alert: ReplicationLagHigh
        expr: pg_replication_lag_seconds > 30
        for: 2m
        labels:
          severity: critical
        annotations:
          summary: "Replication lag exceeds 30 seconds"
      
      - alert: DiskSpaceLow
        expr: node_filesystem_avail_bytes{mountpoint="/var/lib/postgresql"} / node_filesystem_size_bytes < 0.1
        for: 5m
        labels:
          severity: critical
```

## Common Mistakes

1. **No alerting** — dashboards nobody watches are decorations
2. **Alerting on everything** — alert fatigue leads to ignored alerts
3. **Not monitoring replication lag** — stale reads and failover data loss
4. **Missing connection pool metrics** — connection exhaustion is a silent killer
5. **No slow query logging** — you don't know what's slow until it's an outage

## Best Practices

1. Monitor the four golden signals: latency, traffic, errors, saturation
2. Set up slow query logging with appropriate thresholds (100ms start)
3. Alert on symptoms (high latency, errors) not causes (high CPU)
4. Track p95/p99 latency, not just averages
5. Monitor connection pool utilization
6. Track cache hit ratios
7. Set up dashboards per database with standard layouts

## Interview Questions

1. **Q: What metrics would you monitor for a production PostgreSQL database?**
   A: Four golden signals: query latency (p95/p99 via pg_stat_statements), throughput (QPS by type), errors (deadlocks, connection failures), and saturation (CPU, memory, disk I/O, connection count vs max). Also: cache hit ratio (>99%), replication lag, dead tuple ratio, WAL generation rate, and long-running queries.

2. **Q: How do you set up alerting for database issues?**
   A: Use Prometheus with database exporters (postgres_exporter, mongodb_exporter). Alert on symptoms: p95 latency > threshold, error rate spike, replication lag > 30s, disk < 10%, connection pool waiters > 0. Route through Alertmanager to PagerDuty for critical, Slack for warnings. Test alerts regularly.

## Summary

Database monitoring: collect metrics (exporters → Prometheus), visualize (Grafana dashboards), and alert (Alertmanager → PagerDuty/Slack). Monitor the four golden signals. Alert on symptoms. Track slow queries. A well-monitored database tells you it's struggling before your users do.

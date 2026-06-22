# Horizontal Scaling for Automation Systems

Single-instance n8n works well up to roughly 50-100 concurrent executions. Beyond that, you need horizontal scaling — spreading work across multiple processes. n8n's queue mode is purpose-built for this.

## When to Scale

Before adding infrastructure, verify you actually need it:

```bash
# Check current execution metrics
# In Grafana: n8n_active_workflow_executions
# In n8n UI: Settings → Monitoring → Executions

# Signs you need to scale:
# - Workflows queuing for >30 seconds before starting
# - Execution duration increasing over time without workflow changes
# - CPU >70% sustained on the n8n container
# - Queue depth (n8n_queue_bull_waiting_count) trending upward
# - "Workflow timed out" errors increasing

# Before scaling horizontally, try:
# 1. Increase worker concurrency on existing instance
# 2. Optimize slow workflows (identify with execution duration metrics)
# 3. Move CPU-heavy tasks to external services (AWS Lambda, etc.)
# 4. Increase container resource limits
```

---

## Queue Mode Architecture

Queue mode separates the main n8n process (UI, API, scheduling) from execution workers:

```
┌─────────────────────────────────────────────────────────────────┐
│                      Queue Mode Architecture                    │
│                                                                 │
│  External          ┌─────────────┐                             │
│  Triggers          │  Main n8n   │                             │
│  ──────────────▶   │  (1 instance│  Manages:                   │
│  Webhooks          │   port 5678)│  - UI                       │
│  Schedules         │             │  - API                      │
│  Manual trigger    └──────┬──────┘  - Scheduling               │
│                           │         - Webhook routing          │
│                           │ Push jobs                          │
│                           ▼                                    │
│                    ┌─────────────┐                             │
│                    │    Redis    │  BullMQ queue               │
│                    │  (Bull queue│  Stores pending jobs        │
│                    │   port 6379)│  Tracks job state           │
│                    └──────┬──────┘                             │
│                           │ Pull jobs                          │
│              ┌────────────┼────────────┐                       │
│              ▼            ▼            ▼                       │
│       ┌──────────┐ ┌──────────┐ ┌──────────┐                  │
│       │ Worker 1 │ │ Worker 2 │ │ Worker 3 │                  │
│       │          │ │          │ │          │                  │
│       │ Executes │ │ Executes │ │ Executes │                  │
│       │ workflows│ │ workflows│ │ workflows│                  │
│       └────┬─────┘ └────┬─────┘ └────┬─────┘                  │
│            └────────────┴────────────┘                        │
│                          │                                    │
│                          ▼                                    │
│                   ┌─────────────┐                             │
│                   │ PostgreSQL  │  Shared state               │
│                   │             │  Execution results          │
│                   │             │  Workflow definitions        │
│                   └─────────────┘                             │
└─────────────────────────────────────────────────────────────────┘
```

---

## Worker Configuration

```bash
# Environment variables for worker containers
EXECUTIONS_MODE=queue           # Required for queue mode
QUEUE_BULL_REDIS_HOST=redis     # Redis host
QUEUE_BULL_REDIS_PORT=6379      # Redis port
QUEUE_BULL_REDIS_PASSWORD=xxx   # Redis auth

# Worker concurrency — how many jobs this worker handles simultaneously
# Default: 10
# Recommended: match to CPU cores available (1-4 jobs per core)
QUEUE_WORKER_CONCURRENCY=10

# Worker timeout — max seconds a job can run before being killed
# Default: 300 (5 minutes)
# Increase for long-running workflows
QUEUE_WORKER_TIMEOUT=600

# Lock duration — how long a worker holds a job lock (ms)
# Default: 30000 (30 seconds)
# Increase for jobs that have long gaps between node executions
QUEUE_BULL_SETTINGS_LOCK_DURATION=30000

# Stalled interval — how often to check for stalled jobs (ms)
# Default: 30000
QUEUE_BULL_SETTINGS_MAX_STALLED_COUNT=1
```

---

## Scaling Workers with Docker Compose

```yaml
# docker-compose.yml (worker scaling section)
services:
  n8n_worker:
    image: docker.n8n.io/n8nio/n8n:latest
    command: worker
    environment:
      - DB_TYPE=postgresdb
      - DB_POSTGRESDB_HOST=postgres
      - DB_POSTGRESDB_DATABASE=${POSTGRES_DB}
      - DB_POSTGRESDB_USER=${POSTGRES_USER}
      - DB_POSTGRESDB_PASSWORD=${POSTGRES_PASSWORD}
      - EXECUTIONS_MODE=queue
      - QUEUE_BULL_REDIS_HOST=redis
      - QUEUE_BULL_REDIS_PORT=6379
      - QUEUE_BULL_REDIS_PASSWORD=${REDIS_PASSWORD}
      - N8N_ENCRYPTION_KEY=${N8N_ENCRYPTION_KEY}
      - QUEUE_WORKER_CONCURRENCY=10
      - QUEUE_WORKER_TIMEOUT=600
    volumes:
      - n8n_data:/home/node/.n8n
    depends_on:
      postgres:
        condition: service_healthy
      redis:
        condition: service_healthy
    networks:
      - automation_net
    deploy:
      replicas: 3
      resources:
        limits:
          cpus: '2.0'
          memory: 2G
        reservations:
          cpus: '0.5'
          memory: 512M
      restart_policy:
        condition: on-failure
        delay: 10s
        max_attempts: 5
```

```bash
# Scale workers at runtime
docker compose up -d --scale n8n_worker=5

# Scale down gracefully (workers finish current jobs)
docker compose up -d --scale n8n_worker=2

# Check how many workers are running
docker compose ps n8n_worker

# Monitor worker activity
docker compose logs -f n8n_worker
```

---

## Load Balancing Webhooks

When you have multiple n8n instances, webhooks must reach the main instance (not workers):

```
Internet ──▶ Load Balancer ──▶ n8n_main (handles webhooks + UI)
                          ──▶ n8n_main_2 (standby/HA only)

Workers don't receive webhooks — they only pull from queue
```

### Nginx upstream for HA main nodes

```nginx
# nginx.conf — if running multiple main instances
upstream n8n_main {
    # Sticky sessions required — webhook registrations live on one instance
    ip_hash;
    server n8n_1:5678;
    server n8n_2:5678 backup;  # Failover only
}

# Webhook route — must be sticky
location /webhook/ {
    proxy_pass http://n8n_main;
    proxy_set_header Host $host;
    proxy_set_header X-Real-IP $remote_addr;
    proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
    proxy_set_header X-Forwarded-Proto $scheme;
}
```

**Important:** n8n's webhook registration is instance-specific in standard mode. Use `WEBHOOK_URL` to ensure all instances register the same external URL, and configure the load balancer with sticky sessions (or use Redis-backed webhook registration in n8n >= 1.x enterprise).

---

## PostgreSQL Scaling

### Connection Pooling with PgBouncer

n8n opens many short-lived database connections. PgBouncer reduces the load:

```yaml
# Add to docker-compose.yml
pgbouncer:
  image: pgbouncer/pgbouncer:1.21.0
  container_name: pgbouncer
  restart: unless-stopped
  environment:
    - DATABASES_HOST=postgres
    - DATABASES_PORT=5432
    - DATABASES_DBNAME=${POSTGRES_DB}
    - DATABASES_USER=${POSTGRES_USER}
    - DATABASES_PASSWORD=${POSTGRES_PASSWORD}
    - PGBOUNCER_POOL_MODE=transaction
    - PGBOUNCER_MAX_CLIENT_CONN=1000
    - PGBOUNCER_DEFAULT_POOL_SIZE=25
    - PGBOUNCER_MIN_POOL_SIZE=5
    - PGBOUNCER_RESERVE_POOL_SIZE=10
    - PGBOUNCER_RESERVE_POOL_TIMEOUT=5
    - PGBOUNCER_SERVER_RESET_QUERY=DISCARD ALL
  networks:
    - automation_net
  depends_on:
    postgres:
      condition: service_healthy
```

```bash
# Update n8n to connect through PgBouncer
DB_POSTGRESDB_HOST=pgbouncer
DB_POSTGRESDB_PORT=5432  # PgBouncer listens on same port

# CRITICAL: Use 'transaction' pool mode, not 'session'
# n8n uses prepared statements — disable them for PgBouncer transaction mode:
DB_POSTGRESDB_POOL_DISABLE_PREPARED_STATEMENT=true
```

### PostgreSQL Performance Tuning

```sql
-- postgresql.conf overrides (mount as volume)
-- For a 4GB RAM server running n8n:

max_connections = 200           -- PgBouncer manages actual connections
shared_buffers = 1GB            -- 25% of RAM
effective_cache_size = 3GB      -- 75% of RAM
maintenance_work_mem = 256MB
checkpoint_completion_target = 0.9
wal_buffers = 16MB
default_statistics_target = 100
random_page_cost = 1.1          -- For SSD storage
effective_io_concurrency = 200  -- For SSD storage
work_mem = 52428kB              -- shared_buffers / max_connections
min_wal_size = 1GB
max_wal_size = 4GB

-- Enable pg_stat_statements for query analysis
shared_preload_libraries = 'pg_stat_statements'
pg_stat_statements.track = all
```

```sql
-- Find slow queries eating n8n's performance
SELECT
  query,
  calls,
  total_exec_time / calls as avg_time_ms,
  rows / calls as avg_rows,
  100.0 * total_exec_time / sum(total_exec_time) OVER () AS percent_total
FROM pg_stat_statements
WHERE query NOT LIKE '%pg_%'
ORDER BY total_exec_time DESC
LIMIT 20;

-- Check n8n-specific table sizes (execution data grows fastest)
SELECT
  table_name,
  pg_size_pretty(pg_total_relation_size(table_name::text)) AS size
FROM information_schema.tables
WHERE table_schema = 'public'
ORDER BY pg_total_relation_size(table_name::text) DESC;
```

### Execution Data Pruning

The biggest scaling issue for n8n is unbounded execution history:

```bash
# Prune execution data automatically
EXECUTIONS_DATA_PRUNE=true
EXECUTIONS_DATA_MAX_AGE=720        # 720 hours = 30 days
EXECUTIONS_DATA_PRUNE_MAX_COUNT=50000  # Max executions to keep regardless of age

# For high-volume systems, be more aggressive:
EXECUTIONS_DATA_MAX_AGE=168        # 7 days
EXECUTIONS_DATA_PRUNE_MAX_COUNT=10000
```

---

## Redis Scaling and Configuration

```bash
# redis.conf for production
maxmemory 1gb
maxmemory-policy allkeys-lru    # Evict LRU keys when memory is full
appendonly yes                  # AOF persistence
appendfsync everysec            # Balance between durability and performance
save 900 1                      # RDB snapshot: if 1 key changed in 900s
save 300 10                     # if 10 keys changed in 300s
save 60 10000                   # if 10000 keys changed in 60s
tcp-keepalive 60
timeout 300

# Monitor Redis performance
redis-cli -a $REDIS_PASSWORD info stats | grep -E "instantaneous|ops_per|mem_"

# Check queue depth directly
redis-cli -a $REDIS_PASSWORD llen bull:executions:wait
redis-cli -a $REDIS_PASSWORD llen bull:executions:active

# Monitor all Bull queues
redis-cli -a $REDIS_PASSWORD keys "bull:*" | sort
```

---

## Performance Benchmarks and Tuning

### Measuring current throughput

```bash
#!/bin/bash
# scripts/benchmark-throughput.sh
# Measure how many executions per minute your setup can sustain

PROMETHEUS_URL="http://localhost:9090"
DURATION="60m"

# Current execution rate (executions per minute)
curl -s "${PROMETHEUS_URL}/api/v1/query?query=sum(rate(n8n_workflow_executions_total[5m]))*60" \
  | jq '.data.result[0].value[1]'

# p95 execution duration
curl -s "${PROMETHEUS_URL}/api/v1/query?query=histogram_quantile(0.95,sum(rate(n8n_workflow_execution_duration_seconds_bucket[10m]))by(le))" \
  | jq '.data.result[0].value[1]'

# Queue depth trend (increasing = need more workers)
curl -s "${PROMETHEUS_URL}/api/v1/query_range?query=n8n_queue_bull_waiting_count&start=$(date -d '1 hour ago' -u +%s)&end=$(date -u +%s)&step=60" \
  | jq '.data.result[0].values[-1]'
```

### Capacity planning formula

```
Max sustainable throughput = (Workers × Concurrency) / Average execution duration

Example:
  3 workers × 10 concurrent jobs / 2 second avg = 15 executions/second = 900/minute

To handle 5000 executions/minute with 3-second avg duration:
  Workers needed = (5000/60 × 3) / 10 = ~25 workers

Safety margin: Add 20% headroom → 30 workers
```

### Identifying workflow bottlenecks

```bash
# Find the slowest workflows in the last hour (LogQL in Grafana)
# sum by(workflowName) (
#   avg_over_time(
#     {container="n8n_app"} | json | unwrap executionTime [1h]
#   )
# ) / 1000

# Alternatively, query the n8n database directly:
docker exec -it n8n_postgres psql -U n8n -d n8n -c "
  SELECT
    w.name as workflow_name,
    COUNT(*) as total_executions,
    ROUND(AVG(EXTRACT(EPOCH FROM (e.stopped_at - e.started_at)) * 1000)) as avg_duration_ms,
    ROUND(PERCENTILE_CONT(0.95) WITHIN GROUP (ORDER BY EXTRACT(EPOCH FROM (e.stopped_at - e.started_at)) * 1000)) as p95_ms,
    SUM(CASE WHEN e.finished = true AND e.status != 'error' THEN 1 ELSE 0 END) as successes,
    SUM(CASE WHEN e.status = 'error' THEN 1 ELSE 0 END) as failures
  FROM execution_entity e
  JOIN workflow_entity w ON e.workflow_id = w.id::varchar
  WHERE e.started_at > NOW() - INTERVAL '1 hour'
  GROUP BY w.name
  ORDER BY avg_duration_ms DESC
  LIMIT 20;
"
```

---

## Scale Up vs Scale Out Decision Guide

```
Scale Up (bigger machine) when:
  ✓ Single workflow is CPU-bound (data transformation, encryption)
  ✓ Memory pressure from large data sets in workflow memory
  ✓ PostgreSQL I/O bound (more RAM → better caching)
  ✓ You're below ~20 workers and still need more throughput

Scale Out (more workers) when:
  ✓ Workflows are I/O bound (waiting for APIs, databases)
  ✓ Queue depth is growing but CPU is low
  ✓ Need fault tolerance (one worker dying shouldn't stop everything)
  ✓ Different workflow types need different resource profiles
  ✓ Already at the largest cost-effective single machine

Horizontal scaling limits:
  - n8n main instance is a single point of failure for webhook/UI
  - Workers share the same n8n_data volume (credentials, etc.)
  - PostgreSQL becomes the bottleneck at very high scale
  - At >50 workers, consider Kubernetes (see Enterprise-Deployment.md)
```

---

## Common Mistakes

**1. Not enabling queue mode before adding workers**
Workers without `EXECUTIONS_MODE=queue` just run as another main instance, creating conflicts.

**2. Forgetting the encryption key is shared**
All workers and the main instance must have the same `N8N_ENCRYPTION_KEY` or credentials can't be decrypted.

**3. Scaling workers without increasing database connection limits**
Each worker opens its own PostgreSQL connections. Add PgBouncer before scaling beyond 5 workers.

**4. Redis running without persistence**
If Redis restarts without AOF/RDB, in-flight jobs are lost. Enable `appendonly yes`.

**5. Not setting `QUEUE_WORKER_TIMEOUT`**
Without a timeout, stuck workflows hold a worker slot forever, degrading throughput.

---

## Further Reading

- [n8n queue mode documentation](https://docs.n8n.io/hosting/scaling/queue-mode/)
- [BullMQ documentation](https://docs.bullmq.io/) — the queue library n8n uses
- [PgBouncer documentation](https://www.pgbouncer.org/config.html)
- [PostgreSQL tuning guide (PGTune)](https://pgtune.leopard.in.ua/)
- [USE Method for performance analysis](https://www.brendangregg.com/usemethod.html)

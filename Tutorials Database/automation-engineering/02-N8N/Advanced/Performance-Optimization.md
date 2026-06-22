# n8n Advanced — Performance Optimization

## Overview

Default n8n runs as a single process with SQLite. This works fine up to a few hundred executions per day. Beyond that — or for workloads with many concurrent executions — you need queue mode, horizontal scaling, and database optimization.

```
┌────────────────────────────────────────────────────────────────┐
│             n8n Scaling Architecture                            │
│                                                                  │
│  Default (single process)                                       │
│  ┌────────────────────────────────────────────────────────┐    │
│  │  n8n process: UI + API + Trigger Manager + Worker       │    │
│  │  Database: SQLite                                        │    │
│  └────────────────────────────────────────────────────────┘    │
│                                                                  │
│  Queue Mode (recommended for production)                        │
│  ┌─────────────┐  ┌─────────────────────────────────────┐     │
│  │  Main Process│  │         Worker Processes             │     │
│  │  (UI + API  │  │  ┌───────┐  ┌───────┐  ┌────────┐  │     │
│  │  + Triggers)│  │  │Worker │  │Worker │  │Worker  │  │     │
│  └──────┬──────┘  │  │  #1   │  │  #2   │  │  #3    │  │     │
│         │         │  └───────┘  └───────┘  └────────┘  │     │
│         └─────────▶  Redis Queue: Bull/BullMQ           │     │
│                   └─────────────────────────────────────┘     │
│                   Shared PostgreSQL database                    │
└────────────────────────────────────────────────────────────────┘
```

---

## 1. When to Optimize

Signs you need to scale:
- Executions queued for more than a few seconds
- Memory usage consistently above 80%
- More than ~500 concurrent executions
- Workflows timing out under load
- UI is slow while workflows are running

Quick diagnostic:
```bash
# Check memory
docker stats n8n --no-stream

# Check execution backlog
curl -H "X-N8N-API-KEY: $KEY" "$N8N_URL/api/v1/executions?status=running" | jq '.data | length'
```

---

## 2. Switch to PostgreSQL

SQLite is a single-file database that serializes all writes. It is not suitable for concurrent production use.

### Migration Steps

```bash
# 1. Export existing data (backup)
n8n export:workflow --all --output=./backup/workflows.json
n8n export:credentials --all --output=./backup/credentials.json

# 2. Set up PostgreSQL
# docker-compose.yml
services:
  postgres:
    image: postgres:15
    environment:
      POSTGRES_DB: n8n
      POSTGRES_USER: n8n
      POSTGRES_PASSWORD: secure_password_here
    volumes:
      - postgres_data:/var/lib/postgresql/data

  n8n:
    image: n8nio/n8n
    environment:
      DB_TYPE: postgresdb
      DB_POSTGRESDB_HOST: postgres
      DB_POSTGRESDB_PORT: 5432
      DB_POSTGRESDB_DATABASE: n8n
      DB_POSTGRESDB_USER: n8n
      DB_POSTGRESDB_PASSWORD: secure_password_here
    depends_on:
      - postgres

# 3. Start with fresh PostgreSQL
# n8n auto-creates tables on first start

# 4. Import your data
n8n import:workflow --input=./backup/workflows.json
n8n import:credentials --input=./backup/credentials.json
```

### PostgreSQL Tuning

```sql
-- Indexes that help n8n query performance
-- n8n creates these automatically, but verify they exist:

-- Execution history queries
CREATE INDEX IF NOT EXISTS idx_executions_workflow_id ON execution_entity ("workflowId");
CREATE INDEX IF NOT EXISTS idx_executions_started_at ON execution_entity ("startedAt");
CREATE INDEX IF NOT EXISTS idx_executions_status ON execution_entity (status);

-- Speed up execution data queries
CREATE INDEX IF NOT EXISTS idx_exec_data_exec_id ON execution_data ("executionId");
```

```
# postgresql.conf tuning for n8n workload
# Adjust based on your server RAM

shared_buffers = 256MB          # ~25% of RAM
work_mem = 32MB                 # per connection sort memory
maintenance_work_mem = 128MB    # for VACUUM, index creation
checkpoint_completion_target = 0.9
wal_buffers = 16MB
max_connections = 100           # n8n uses connection pooling
```

---

## 3. Queue Mode

Queue mode separates the main n8n process (UI, API, trigger management) from worker processes (execution runners). Workers pull jobs from a Redis queue.

### Setup Redis

```yaml
# docker-compose.yml
services:
  redis:
    image: redis:7-alpine
    command: redis-server --appendonly yes --maxmemory 512mb --maxmemory-policy allkeys-lru
    volumes:
      - redis_data:/data
```

### Configure n8n for Queue Mode

```bash
# Environment variables for main process AND workers
EXECUTIONS_MODE=queue
QUEUE_BULL_REDIS_HOST=redis
QUEUE_BULL_REDIS_PORT=6379
QUEUE_BULL_REDIS_PASSWORD=optional_redis_password

# Workers
QUEUE_WORKER_TIMEOUT=300        # seconds before a job is considered failed
QUEUE_HEALTH_CHECK_ACTIVE=true  # enable worker health check endpoint
```

### Running Workers

```yaml
# docker-compose.yml
services:
  n8n-main:
    image: n8nio/n8n
    command: n8n start
    environment:
      - EXECUTIONS_MODE=queue
      - QUEUE_BULL_REDIS_HOST=redis
      # ... all other env vars

  n8n-worker:
    image: n8nio/n8n
    command: n8n worker --concurrency=5
    environment:
      - EXECUTIONS_MODE=queue
      - QUEUE_BULL_REDIS_HOST=redis
      # ... same env vars as main
    deploy:
      replicas: 3  # 3 workers = 15 concurrent executions

  # Scale workers without scaling main:
  # docker compose up --scale n8n-worker=5
```

### Worker Concurrency

```bash
# Each worker can run N executions simultaneously
# --concurrency=5 means 5 executions per worker process

# Tune based on:
# - CPU cores per worker container
# - Whether workflows are CPU-bound or I/O-bound
# - Memory usage per execution

# For I/O-bound workflows (HTTP, DB): high concurrency (10-20)
# For CPU-bound (Code nodes, data processing): low concurrency (2-4)

n8n worker --concurrency=10
```

---

## 4. Memory Management

### Per-Execution Memory

n8n stores all node input/output in memory during execution. Large workflows with large data can consume significant memory.

**Strategies to reduce memory usage:**

**1. Process data in batches**
```javascript
// Instead of loading 100,000 rows into one execution
// process 1,000 rows at a time in a loop

const BATCH_SIZE = 1000;
const staticData = $getWorkflowStaticData('global');
const offset = staticData.offset || 0;

// Fetch one batch
const rows = await fetchRows(offset, BATCH_SIZE);
staticData.offset = offset + rows.length;
staticData.done = rows.length < BATCH_SIZE;

return rows.map(row => ({ json: row }));
```

**2. Don't save unnecessary execution data**
```bash
# Globally: don't save successful execution data
EXECUTIONS_DATA_SAVE_ON_SUCCESS=none
EXECUTIONS_DATA_SAVE_ON_ERROR=all  # still save errors for debugging
```

**3. Use streaming for large files**
Instead of loading a 50MB CSV into memory:
```
Read File → Extract from File → Split Out → [process each row] → [discard processed rows]
```

### Worker Memory Limits

```yaml
# docker-compose.yml
services:
  n8n-worker:
    image: n8nio/n8n
    command: n8n worker --concurrency=5
    deploy:
      resources:
        limits:
          memory: 2G        # max 2GB per worker
          cpus: '2.0'       # max 2 CPU cores
        reservations:
          memory: 512M
```

### Node.js Memory

```bash
# Increase Node.js heap if you hit "heap out of memory"
NODE_OPTIONS=--max-old-space-size=4096  # 4GB heap
```

---

## 5. Execution Data Pruning

Without pruning, execution data grows unbounded and queries slow down.

```bash
# Enable automatic pruning
EXECUTIONS_DATA_PRUNE=true
EXECUTIONS_DATA_MAX_AGE=336         # hours (14 days)
EXECUTIONS_DATA_PRUNE_MAX_COUNT=50000  # keep at most 50k executions
EXECUTIONS_DATA_PRUNE_TIMEOUT=3600  # seconds between prune runs
```

**Manual pruning:**
```sql
-- Delete executions older than 30 days (PostgreSQL)
DELETE FROM execution_entity
WHERE "startedAt" < NOW() - INTERVAL '30 days'
AND status != 'error';  -- keep errors longer for debugging

-- Vacuum to reclaim space
VACUUM ANALYZE execution_entity;
```

---

## 6. Horizontal Scaling

### Multiple Main Processes

For high availability, run multiple main processes behind a load balancer:

```
                    ┌─────────────────────────────────────┐
Internet ──▶ nginx ─┤  n8n-main-1    n8n-main-2           │
            (LB)    │  (UI/API)      (UI/API)              │
                    └────────────────┬────────────────────┘
                                     │ shared
                         ┌───────────┼───────────┐
                         ▼           ▼           ▼
                     PostgreSQL    Redis      Workers (N)
```

```bash
# For multiple main processes, you need sticky sessions
# so the UI doesn't lose context between requests

# nginx sticky sessions config:
upstream n8n {
    ip_hash;  # route same IP to same backend
    server n8n-main-1:5678;
    server n8n-main-2:5678;
}
```

### Kubernetes Deployment

```yaml
# k8s/n8n-worker-deployment.yaml
apiVersion: apps/v1
kind: Deployment
metadata:
  name: n8n-worker
spec:
  replicas: 4  # scale by changing this
  selector:
    matchLabels:
      app: n8n-worker
  template:
    metadata:
      labels:
        app: n8n-worker
    spec:
      containers:
        - name: n8n-worker
          image: n8nio/n8n:latest
          command: ["n8n", "worker", "--concurrency=5"]
          resources:
            requests:
              memory: "512Mi"
              cpu: "500m"
            limits:
              memory: "2Gi"
              cpu: "2000m"
          envFrom:
            - secretRef:
                name: n8n-secrets
            - configMapRef:
                name: n8n-config
```

---

## 7. Caching Strategies

n8n doesn't have built-in caching, but you can cache expensive operations in your workflows:

### Cache in Redis (via Code node)

```javascript
// Cache expensive API responses
const redis = require('ioredis');  // not available by default — see note below
const cacheKey = `enrichment:${$json.domain}`;
const cacheTTL = 86400; // 24 hours

// Alternative: use HTTP Request to a Redis-compatible service
// or implement a lightweight cache in static data (small datasets only)

// Using static data as a simple cache (small datasets only):
const cache = $getWorkflowStaticData('global');
if (!cache.enrichmentCache) cache.enrichmentCache = {};

const domain = $json.domain;
if (cache.enrichmentCache[domain]) {
  // Cache hit
  return [{ json: { ...cache.enrichmentCache[domain], fromCache: true } }];
}

// Cache miss — fetch from API
const data = await fetchFromClearbit(domain);
cache.enrichmentCache[domain] = data;
return [{ json: { ...data, fromCache: false } }];
```

> Note: Custom npm modules aren't available in Code nodes by default. For Redis access, use an HTTP Request node to call a Redis HTTP proxy, or use a dedicated caching service.

---

## 8. Workflow Optimization Checklist

```
Performance Checklist:
□ Use pagination for large API responses (don't fetch all at once)
□ Process items in batches, not all at once
□ Remove unnecessary nodes (each node adds overhead)
□ Use Set node for simple transforms instead of Code node
□ Disable execution data saving for high-frequency workflows
□ Move heavy Code node logic to sub-workflows with caching
□ Use conditional early exits to skip processing when not needed
□ Pin data during development so you don't hit real APIs repeatedly
□ Use appropriate worker concurrency for your workflow type
□ Enable pruning to prevent database bloat
□ Use PostgreSQL, not SQLite, for any real load
```

---

## 9. Monitoring Performance

### n8n Dashboard

Use the executions API to build a simple Grafana or custom dashboard:

```javascript
// Collect execution metrics every 5 minutes
const oneHourAgo = DateTime.now().minus({ hours: 1 }).toISO();

const executions = await $http.get(`${$env.N8N_URL}/api/v1/executions?limit=250`, {
  headers: { 'X-N8N-API-KEY': $env.N8N_API_KEY }
});

const data = executions.data.data;
const metrics = {
  total: data.length,
  success: data.filter(e => e.status === 'success').length,
  error: data.filter(e => e.status === 'error').length,
  avgDuration: data
    .filter(e => e.stoppedAt && e.startedAt)
    .reduce((sum, e) => {
      return sum + (new Date(e.stoppedAt) - new Date(e.startedAt));
    }, 0) / data.length / 1000,  // in seconds
};

return [{ json: metrics }];
```

---

## Common Mistakes

**Mistake 1: Running high-volume workflows on SQLite**
SQLite serializes writes. At 100+ executions/minute you'll see queuing and timeouts.

**Mistake 2: Setting concurrency too high for CPU-bound tasks**
If your Code nodes do heavy computation, more concurrency = more CPU contention = slower.

**Mistake 3: Not pruning execution data**
Each execution stores input/output for every node. A workflow with 20 nodes processing 1000 items creates 20,000 data rows per execution. Without pruning, this fills your database in weeks.

**Mistake 4: Forgetting to scale Redis when adding workers**
Redis becomes the bottleneck at high scale. Monitor Redis memory and CPU alongside n8n workers.

---

## Further Reading

- [n8n Docs: Scaling](https://docs.n8n.io/hosting/scaling/)
- [n8n Docs: Queue mode](https://docs.n8n.io/hosting/scaling/queue-mode/)
- [n8n Docs: Performance](https://docs.n8n.io/hosting/configuration/configuration-methods/)
- [PostgreSQL tuning guide](https://www.postgresql.org/docs/current/runtime-config-resource.html)
- [BullMQ docs](https://docs.bullmq.io/)

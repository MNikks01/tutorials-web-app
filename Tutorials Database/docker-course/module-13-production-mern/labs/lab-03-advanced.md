# Lab 03 (Advanced) — Production Hardening: Resource Limits, Prod Overlay, Full Rebuild Cycle

## Objectives

- Add resource limits to all services
- Create a `compose.prod.yaml` overlay
- Practice a full teardown/rebuild cycle and measure startup time
- Audit the stack against the Module 13 security checklist

## Prerequisites

- Completed Labs 01 and 02 (or recreate the project)

## Steps

### Step 1: Add resource limits to `compose.yaml`

Plain `docker compose` (non-Swarm) supports `mem_limit`/`cpus` directly on services:

```yaml
# Add to each service in compose.yaml, e.g.:
services:
  api:
    # ... existing config ...
    mem_limit: 256m
    cpus: 0.5

  client:
    # ... existing config ...
    mem_limit: 64m
    cpus: 0.25

  mongo:
    # ... existing config ...
    mem_limit: 512m
    cpus: 1.0

  redis:
    # ... existing config ...
    mem_limit: 128m
    cpus: 0.25
```

Apply these to your `compose.yaml` from Lab 02.

### Step 2: Create `compose.prod.yaml`

```yaml
services:
  client:
    restart: unless-stopped
    ports:
      - "80:80"

  api:
    restart: unless-stopped
    environment:
      NODE_ENV: production

  mongo:
    restart: unless-stopped
    # explicitly NO ports published

  redis:
    restart: unless-stopped
```

### Step 3: Bring up with prod overlay

```bash
docker compose -f compose.yaml -f compose.prod.yaml up -d --build
docker compose -f compose.yaml -f compose.prod.yaml config | grep -A3 -E "restart|ports"
```

### Step 4: Verify resource limits applied

```bash
docker stats --no-stream
```

### Step 5: Test resource limit enforcement (Mongo memory)

```bash
# Check the configured limit is visible to the container
docker inspect mern-production-mongo-1 --format '{{.HostConfig.Memory}}'
```

### Step 6: Full teardown/rebuild timing

```bash
time docker compose -f compose.yaml -f compose.prod.yaml down -v
time docker compose -f compose.yaml -f compose.prod.yaml up -d --build
sleep 10
docker compose ps
curl localhost/health
```

### Step 7: Security audit checklist (manual review)

Go through each item and verify:

```bash
# 1. No database ports published
docker compose -f compose.yaml -f compose.prod.yaml config | grep -B5 "27017\|6379" | grep ports || echo "PASS: no db ports published"

# 2. Containers run as non-root where applicable
docker exec mern-production-api-1 whoami    # should be 'node'

# 3. Secrets mounted, not in environment
docker exec mern-production-mongo-1 env | grep -i password || echo "PASS: no password in env"
docker exec mern-production-mongo-1 cat /run/secrets/mongo_root_password   # exists

# 4. Healthchecks configured for all stateful services
docker compose -f compose.yaml -f compose.prod.yaml config | grep -c healthcheck
```

## Expected Output

- Step 4: `docker stats` shows memory limits applied (e.g., `256MiB` limit for `api`)
- Step 6: rebuild completes; stack becomes healthy within ~30-60 seconds
- Step 7: all checks pass — no published DB ports, non-root API, secrets via files not env, healthchecks present

## Verification Checklist

- [ ] Resource limits visible via `docker stats` and `docker inspect`
- [ ] `compose.prod.yaml` overlay correctly merges with base (`docker compose ... config` shows merged result)
- [ ] Full teardown + rebuild cycle completes without manual intervention
- [ ] Security audit checklist passes all 4 items

## Troubleshooting

| Problem | Cause | Fix |
|---|---|---|
| `mem_limit` ignored | Old Compose version, or Docker Desktop resource settings cap lower than requested | `docker compose version`; check Docker Desktop's overall memory allocation in settings |
| Stack doesn't reach healthy after rebuild | Cold build takes longer (no cache) | Increase `sleep`, or poll `docker compose ps` in a loop until all show `healthy` |
| `docker exec ... whoami` returns `root` for `client` | nginx image runs as root by default (nginx master process needs root to bind port 80, workers drop privilege internally) | This is expected/standard for the official nginx image — note as a discussion point, not a failure |

## Cleanup

```bash
docker compose -f compose.yaml -f compose.prod.yaml down -v
cd .. && rm -rf mern-production
```

## Reflection

You've now built, networked, cached, secured, resource-limited, and rebuilt a complete MERN stack using only Docker and Compose — the exact skill set tested in "containerize this application" interview exercises and used daily in platform engineering roles. Module 14 adds observability (logs/metrics) to this stack; Module 20 maps it onto Kubernetes.

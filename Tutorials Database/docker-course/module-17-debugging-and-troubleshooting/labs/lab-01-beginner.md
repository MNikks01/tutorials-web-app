# Lab 01 (Beginner) — Diagnose and Fix Three Broken Containers

## Objectives

- Diagnose a container with a bad CMD
- Diagnose a container failing due to a missing required environment variable
- Diagnose an OOM-killed container

## Prerequisites

- Docker installed

## Steps

### Step 1: Broken container #1 — bad CMD

```bash
mkdir lab17-debug && cd lab17-debug

cat > Dockerfile.bad-cmd << 'EOF'
FROM alpine
CMD ["/bin/nonexistent-script.sh"]
EOF

docker build -f Dockerfile.bad-cmd -t lab17:bad-cmd .
docker run --name broken1 lab17:bad-cmd
```

**Diagnose:**
```bash
docker ps -a --filter name=broken1
docker inspect broken1 --format 'ExitCode={{.State.ExitCode}} Error={{.State.Error}}'
docker logs broken1
```

**Fix:**
```bash
cat > Dockerfile.bad-cmd << 'EOF'
FROM alpine
CMD ["echo", "hello world"]
EOF
docker build -f Dockerfile.bad-cmd -t lab17:bad-cmd .
docker rm -f broken1
docker run --name broken1 lab17:bad-cmd
docker logs broken1
```

### Step 2: Broken container #2 — missing required env var

```bash
cat > app.js << 'EOF'
if (!process.env.API_KEY) {
  console.error('FATAL: API_KEY environment variable is required');
  process.exit(1);
}
console.log('Starting with API_KEY:', process.env.API_KEY.slice(0, 4) + '***');
EOF

cat > Dockerfile.missing-env << 'EOF'
FROM node:18-alpine
WORKDIR /app
COPY app.js .
CMD ["node", "app.js"]
EOF

docker build -f Dockerfile.missing-env -t lab17:missing-env .
docker run --name broken2 lab17:missing-env
```

**Diagnose:**
```bash
docker ps -a --filter name=broken2
docker inspect broken2 --format 'ExitCode={{.State.ExitCode}}'
docker logs broken2
```

**Fix:**
```bash
docker rm -f broken2
docker run --name broken2 -e API_KEY=sk_test_12345 lab17:missing-env
docker logs broken2
```

### Step 3: Broken container #3 — OOM killed

```bash
cat > leak.js << 'EOF'
const data = [];
setInterval(() => {
  data.push(Buffer.alloc(20 * 1024 * 1024));
  console.log('allocated chunk', data.length);
}, 200);
EOF

cat > Dockerfile.oom << 'EOF'
FROM node:18-alpine
WORKDIR /app
COPY leak.js .
CMD ["node", "leak.js"]
EOF

docker build -f Dockerfile.oom -t lab17:oom .
docker run -d --name broken3 --memory=100m lab17:oom
sleep 8
```

**Diagnose:**
```bash
docker ps -a --filter name=broken3 --format "table {{.Names}}\t{{.Status}}"
docker inspect broken3 --format 'OOMKilled={{.State.OOMKilled}} ExitCode={{.State.ExitCode}}'
docker logs broken3 --tail 5
```

**"Fix"** (acknowledge the limit, fix the leak):
```bash
cat > leak.js << 'EOF'
// Bounded buffer instead of unbounded growth
const data = [];
const MAX_CHUNKS = 3;
setInterval(() => {
  data.push(Buffer.alloc(20 * 1024 * 1024));
  if (data.length > MAX_CHUNKS) data.shift();
  console.log('allocated chunk, current count:', data.length);
}, 200);
EOF

docker build -f Dockerfile.oom -t lab17:oom .
docker rm -f broken3
docker run -d --name broken3 --memory=100m lab17:oom
sleep 8
docker ps -a --filter name=broken3 --format "table {{.Names}}\t{{.Status}}"
docker inspect broken3 --format 'OOMKilled={{.State.OOMKilled}}'
```

## Expected Output

- Step 1: exit code 127 (command not found) before fix; clean run after
- Step 2: exit code 1 with clear log message before fix; "Starting with API_KEY: sk_t***" after
- Step 3: `OOMKilled=true`, status `Exited (137)` before fix; `OOMKilled=false`, container still `Up` after

## Verification Checklist

- [ ] Identified exit code 127 = command not found for broken container #1
- [ ] Identified missing env var via clear application log for broken container #2
- [ ] Identified `OOMKilled=true` for broken container #3
- [ ] All three fixed and verified running/exiting cleanly

## Troubleshooting

| Problem | Cause | Fix |
|---|---|---|
| Step 3 doesn't OOM within 8s | Allocation rate too slow for the memory limit | Reduce `--memory` to `50m` or reduce the interval to `100ms` |
| `docker logs broken1` shows nothing | `CMD` failure can happen before any output buffering flushes | Check `.State.Error` via `docker inspect`, which often shows "exec: ... no such file or directory" |

## Cleanup

```bash
docker rm -f broken1 broken2 broken3
docker rmi lab17:bad-cmd lab17:missing-env lab17:oom
cd .. && rm -rf lab17-debug
```

# Lab 03 (Advanced) — Memory Tuning: Reproduce and Fix an OOM Kill

## Objectives

- Reproduce an OOM kill in a memory-constrained Node.js container
- Fix it using `--max-old-space-size`
- Understand the relationship between container `mem_limit` and V8 heap settings

## Prerequisites

- Docker installed

## Steps

### Step 1: Create an app that allocates memory on each request

```bash
mkdir lab16-oom && cd lab16-oom
cat > server.js << 'EOF'
const http = require('http');
const leaks = [];

http.createServer((req, res) => {
  if (req.url === '/leak') {
    // Allocate ~10MB and retain it
    leaks.push(Buffer.alloc(10 * 1024 * 1024).fill(0));
    res.end(`Allocated. Total chunks: ${leaks.length}\n`);
  } else if (req.url === '/status') {
    const mem = process.memoryUsage();
    res.end(JSON.stringify({
      rss_mb: Math.round(mem.rss / 1024 / 1024),
      heapUsed_mb: Math.round(mem.heapUsed / 1024 / 1024),
      heapTotal_mb: Math.round(mem.heapTotal / 1024 / 1024),
      chunks: leaks.length,
    }) + '\n');
  } else {
    res.end('OK\n');
  }
}).listen(8080);

console.log('listening on 8080, NODE_OPTIONS:', process.env.NODE_OPTIONS || '(none)');
EOF

cat > Dockerfile << 'EOF'
FROM node:18-alpine
WORKDIR /app
COPY server.js .
EXPOSE 8080
CMD ["node", "server.js"]
EOF

docker build -t lab16-oom .
```

### Step 2: Run with a tight memory limit, no NODE_OPTIONS

```bash
docker run -d --name oom-test -p 8080:8080 --memory=200m lab16-oom
sleep 2
curl localhost:8080/status
```

### Step 3: Generate memory pressure

```bash
echo "Allocating memory in 10MB chunks..."
for i in $(seq 1 30); do
  curl -s localhost:8080/leak
  sleep 0.2
done
```

### Step 4: Observe the outcome

```bash
docker ps -a --filter name=oom-test --format "table {{.Names}}\t{{.Status}}"
docker inspect oom-test --format '{{.State.OOMKilled}}'
docker logs oom-test --tail 10
```

### Step 5: Fix with `--max-old-space-size`

```bash
docker rm -f oom-test
docker run -d --name oom-fixed -p 8080:8080 --memory=200m \
  -e NODE_OPTIONS="--max-old-space-size=128" \
  lab16-oom
sleep 2
curl localhost:8080/status
```

### Step 6: Repeat the load — observe graceful behavior

```bash
for i in $(seq 1 30); do
  curl -s localhost:8080/leak
  sleep 0.2
done

docker ps -a --filter name=oom-fixed --format "table {{.Names}}\t{{.Status}}"
docker inspect oom-fixed --format '{{.State.OOMKilled}}'
curl -s localhost:8080/status
```

> Note: this specific app retains references to all allocated buffers (`leaks` array) — it has a genuine memory leak by design. `--max-old-space-size` won't prevent an OOM kill for an app that *truly* needs unbounded memory; it changes WHEN/HOW V8 responds to pressure (more frequent GC, eventually a JS heap OOM error which can be caught/logged, vs. an abrupt SIGKILL from the kernel with less diagnostic information). The key lesson is observability into WHY a container died.

### Step 7: Compare error visibility

```bash
echo "--- Without NODE_OPTIONS (kernel OOM kill) ---"
docker logs oom-test 2>&1 | tail -5
echo "OOMKilled: $(docker inspect oom-test --format '{{.State.OOMKilled}}' 2>/dev/null || echo 'container removed')"

echo "--- With NODE_OPTIONS (V8-level signal) ---"
docker logs oom-fixed 2>&1 | tail -5
docker inspect oom-fixed --format '{{.State.OOMKilled}}'
```

## Expected Output

- Step 4: `oom-test` container `Status` shows `Exited`, `OOMKilled: true`, kernel killed the process abruptly
- Step 6: `oom-fixed` may also eventually be killed (the leak is unbounded), but V8 has more opportunity to GC and the failure mode may include JS-level error logs before the kernel acts
- Step 7: comparison highlights the diagnostic value of setting heap limits below container limits

## Verification Checklist

- [ ] Reproduced an OOM kill (`OOMKilled: true`) with no `NODE_OPTIONS`
- [ ] Observed `/status` endpoint reporting heap/RSS growth before the crash
- [ ] Configured `--max-old-space-size` below the container `--memory` limit
- [ ] Articulated why setting heap size below container memory is a best practice (more graceful degradation, better diagnostics) even though it doesn't fix a genuine memory leak

## Troubleshooting

| Problem | Cause | Fix |
|---|---|---|
| Container doesn't get OOM-killed even after 30 requests | 30 x 10MB = 300MB might not exceed 200MB limit + Node's own overhead margins on this host | Increase iterations, or lower `--memory` to `100m` |
| `docker inspect ... .State.OOMKilled` returns error | Container was removed or never started | Check `docker ps -a`, ensure container exists (even if exited) |
| Both containers behave identically | `--max-old-space-size=128` might still allow enough headroom that this particular leak rate doesn't show a difference within 30 requests | Increase request count or decrease `--memory` further to make the difference more visible |

## Cleanup

```bash
docker rm -f oom-test oom-fixed
docker rmi lab16-oom
cd .. && rm -rf lab16-oom
```

## Reflection

Production incidents involving "container restarted for no reason" are very often OOM kills with insufficient diagnostics. This lab demonstrated both the failure mode and how memory configuration affects observability — knowledge directly applicable to debugging real production issues, which Module 17 covers more broadly.

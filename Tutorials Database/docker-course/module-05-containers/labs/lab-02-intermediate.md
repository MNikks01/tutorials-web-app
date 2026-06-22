# Lab 02 (Intermediate) — Graceful Shutdown with SIGTERM

## Objectives

- Observe the difference between an app that ignores SIGTERM and one that handles it
- Measure shutdown time with `docker stop`

## Steps

### Step 1: App WITHOUT graceful shutdown

```bash
mkdir sigterm-lab && cd sigterm-lab
cat > bad.js << 'EOF'
const http = require('http');
const server = http.createServer((req, res) => {
  res.end('Hello (no graceful shutdown)');
});
server.listen(3000, () => console.log('Listening on 3000 (PID ' + process.pid + ')'));
EOF
cat > Dockerfile.bad << 'EOF'
FROM node:18-alpine
WORKDIR /app
COPY bad.js .
CMD ["node", "bad.js"]
EOF
docker build -f Dockerfile.bad -t sigterm-bad .
docker run -d --name bad-app -p 3001:3000 sigterm-bad
```

### Step 2: Time the stop

```bash
time docker stop bad-app
```

Note the time — it should take close to 10 seconds (the default grace period), because Node's default behavior doesn't exit on SIGTERM when there's an active HTTP server.

### Step 3: App WITH graceful shutdown

```bash
cat > good.js << 'EOF'
const http = require('http');
const server = http.createServer((req, res) => {
  res.end('Hello (graceful shutdown enabled)');
});
server.listen(3000, () => console.log('Listening on 3000 (PID ' + process.pid + ')'));

process.on('SIGTERM', () => {
  console.log('SIGTERM received: closing server gracefully...');
  server.close(() => {
    console.log('Server closed. Exiting.');
    process.exit(0);
  });
});
EOF
cat > Dockerfile.good << 'EOF'
FROM node:18-alpine
WORKDIR /app
COPY good.js .
CMD ["node", "good.js"]
EOF
docker build -f Dockerfile.good -t sigterm-good .
docker run -d --name good-app -p 3002:3000 sigterm-good
```

### Step 4: Time the stop

```bash
time docker stop good-app
docker logs good-app
```

This should complete in well under a second.

### Step 5: Compare with `docker kill`

```bash
docker run -d --name good-app2 -p 3003:3000 sigterm-good
time docker kill good-app2
docker logs good-app2
```

Notice `docker kill` skips the SIGTERM handler entirely — no "SIGTERM received" log.

## Expected Output

- `bad-app` stop takes ~10 seconds
- `good-app` stop takes <1 second, with logs showing "SIGTERM received... Server closed. Exiting."
- `good-app2` killed instantly with `docker kill`, no graceful log messages

## Verification Checklist

- [ ] Measured and compared stop times for both apps
- [ ] Confirmed graceful shutdown logs appear only for `good-app` with `docker stop`
- [ ] Confirmed `docker kill` bypasses SIGTERM handling entirely

## Troubleshooting

| Problem | Cause | Fix |
|---|---|---|
| Both apps stop instantly | Docker may send signals differently depending on shell-form vs exec-form CMD | Ensure `CMD ["node", "bad.js"]` (exec form, JSON array) is used so Node receives signals directly as PID 1 |
| `time` command not available (some shells) | `time` is a shell builtin in bash/zsh | Use `bash` explicitly, or wrap with `/usr/bin/time` |

## Cleanup

```bash
docker rm -f bad-app good-app good-app2
```

## Why This Matters

This is **the** most common production gotcha for containerized Express/Node apps. Kubernetes sends SIGTERM during pod termination (rolling updates, scale-down) with a `terminationGracePeriodSeconds` (default 30s) before SIGKILL. Apps without SIGTERM handlers cause: dropped requests during deploys, delayed rollouts (waiting out the grace period every time), and potential data corruption for in-flight DB writes.

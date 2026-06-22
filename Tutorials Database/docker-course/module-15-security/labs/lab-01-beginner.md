# Lab 01 (Beginner) — Harden a Container: Non-Root, Capabilities, Read-Only

## Objectives

- Take a container running as root and harden it step by step
- Drop all capabilities and add back only what's needed
- Run with a read-only root filesystem

## Prerequisites

- Docker installed

## Steps

### Step 1: Build a deliberately unhardened image

```bash
mkdir lab15-harden && cd lab15-harden
cat > server.js << 'EOF'
const http = require('http');
http.createServer((req, res) => {
  res.writeHead(200, { 'Content-Type': 'text/plain' });
  res.end(`Hello from ${process.getuid ? process.getuid() : 'unknown'}\n`);
}).listen(8080);
console.log('listening on 8080');
EOF

cat > Dockerfile << 'EOF'
FROM node:18-alpine
WORKDIR /app
COPY server.js .
EXPOSE 8080
CMD ["node", "server.js"]
EOF

docker build -t lab15-app:unhardened .
```

### Step 2: Run unhardened, check the user

```bash
docker run -d --name app-unhardened -p 8080:8080 lab15-app:unhardened
curl localhost:8080
docker exec app-unhardened whoami
docker exec app-unhardened id
```

### Step 3: Add `USER node` and rebuild

```bash
cat > Dockerfile << 'EOF'
FROM node:18-alpine
WORKDIR /app
COPY server.js .
USER node
EXPOSE 8080
CMD ["node", "server.js"]
EOF

docker build -t lab15-app:nonroot .
docker run -d --name app-nonroot -p 8081:8080 lab15-app:nonroot
curl localhost:8081
docker exec app-nonroot whoami
docker exec app-nonroot id
```

### Step 4: Run with dropped capabilities

```bash
docker rm -f app-nonroot
docker run -d --name app-nonroot -p 8081:8080 \
  --cap-drop ALL \
  lab15-app:nonroot
curl localhost:8081
docker inspect app-nonroot --format '{{.HostConfig.CapDrop}}'
```

### Step 5: Run with read-only root filesystem

```bash
docker rm -f app-nonroot
docker run -d --name app-nonroot -p 8081:8080 \
  --cap-drop ALL \
  --read-only \
  --tmpfs /tmp \
  lab15-app:nonroot

curl localhost:8081
docker inspect app-nonroot --format '{{.HostConfig.ReadonlyRootfs}}'

# Confirm writes fail
docker exec app-nonroot sh -c 'touch /app/test.txt' || echo "PASS: write blocked"
docker exec app-nonroot sh -c 'touch /tmp/test.txt && echo "PASS: /tmp writable"'
```

### Step 6: Combine into a Compose file

```bash
cat > compose.yaml << 'EOF'
services:
  app:
    build: .
    image: lab15-app:nonroot
    ports:
      - "8081:8080"
    cap_drop:
      - ALL
    read_only: true
    tmpfs:
      - /tmp
    security_opt:
      - no-new-privileges:true
EOF

docker compose up -d
curl localhost:8081
```

## Expected Output

- Step 2: `whoami` returns `root`
- Step 3: `whoami` returns `node`, `id` shows non-zero UID
- Step 4: `CapDrop` shows `[ALL]`, app still works (doesn't need any capabilities)
- Step 5: write to `/app` fails (read-only filesystem), write to `/tmp` succeeds
- Step 6: Compose stack runs with all hardening applied

## Verification Checklist

- [ ] Unhardened container runs as root
- [ ] Hardened container runs as `node` (non-root)
- [ ] `--cap-drop ALL` doesn't break this simple HTTP server
- [ ] `--read-only` blocks writes outside `/tmp`
- [ ] `no-new-privileges` set in Compose (prevents privilege escalation via setuid binaries)

## Troubleshooting

| Problem | Cause | Fix |
|---|---|---|
| App fails to start with `--read-only` | App writes to a directory at startup (npm cache, logs) | Add `tmpfs` mounts for those specific paths, or fix the app to not write there |
| `EACCES` errors with `USER node` | File ownership set during `COPY` defaults to root | Use `COPY --chown=node:node` or `RUN chown` before `USER node` |
| Port 8081 already in use | Previous container still running | `docker rm -f app-unhardened app-nonroot` |

## Cleanup

```bash
docker rm -f app-unhardened app-nonroot
docker compose down
cd .. && rm -rf lab15-harden
```

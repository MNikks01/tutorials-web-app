# Lab 03 (Advanced) — Debug a Distroless Container with a Netshoot Sidecar

## Objectives

- Build a distroless (shell-less) Node.js image
- Attempt (and fail) to `docker exec` into it
- Use `nicolaka/netshoot` to debug it via shared namespaces

## Prerequisites

- Docker installed
- Internet access to pull `gcr.io/distroless/nodejs18-debian11` and `nicolaka/netshoot`

## Steps

### Step 1: Build a distroless image

```bash
mkdir lab17-distroless && cd lab17-distroless

cat > server.js << 'EOF'
const http = require('http');
http.createServer((req, res) => {
  res.end('Hello from distroless\n');
}).listen(3000);
console.log('listening on 3000');
EOF

cat > Dockerfile << 'EOF'
FROM gcr.io/distroless/nodejs18-debian11
WORKDIR /app
COPY server.js .
EXPOSE 3000
CMD ["server.js"]
EOF

docker build -t lab17-distroless .
docker run -d --name distroless-app -p 3000:3000 lab17-distroless
sleep 1
curl localhost:3000
```

### Step 2: Try to exec in — observe the failure

```bash
docker exec -it distroless-app sh
# Expected: "OCI runtime exec failed: exec failed: unable to start container process: exec: \"sh\": executable file not found in $PATH"

docker exec -it distroless-app /bin/bash
# Same failure - no shell exists in this image
```

### Step 3: Attach a netshoot sidecar sharing the network namespace

```bash
docker run -it --rm \
  --network container:distroless-app \
  nicolaka/netshoot \
  curl -s http://localhost:3000
```

This works because `netshoot` shares `distroless-app`'s network namespace — `localhost:3000` inside netshoot IS the distroless container's port.

### Step 4: Attach sharing PID namespace too — inspect processes

```bash
docker run -it --rm \
  --pid container:distroless-app \
  --network container:distroless-app \
  nicolaka/netshoot \
  ps aux
```

You should see the `node server.js` process from the distroless container, visible from netshoot's `ps`.

### Step 5: Use netshoot for deeper network diagnostics

```bash
docker run -it --rm \
  --network container:distroless-app \
  nicolaka/netshoot \
  sh -c "netstat -tlnp; echo '---'; ss -tlnp"
```

### Step 6: Inspect the distroless container's filesystem from outside

```bash
# Find the container's overlay filesystem path (Linux hosts; on Docker Desktop, requires a privileged debug container)
docker inspect distroless-app --format '{{.GraphDriver.Data.MergedDir}}'

# Alternative: copy files out for inspection
docker cp distroless-app:/app/server.js ./extracted-server.js
cat extracted-server.js
```

### Step 7: Compare with `docker debug` (if using Docker Desktop)

```bash
docker debug distroless-app
# Drops into an ephemeral Ubuntu-based shell with access to the container's filesystem and processes
# (type 'exit' to leave)
```

## Expected Output

- Step 2: both exec attempts fail with "executable file not found"
- Step 3: netshoot's `curl` succeeds, returning "Hello from distroless"
- Step 4: `ps aux` from netshoot shows the `node` process (PID namespace shared)
- Step 5: shows port 3000 listening, owned by the shared process
- Step 6: `server.js` successfully copied out and readable
- Step 7 (if available): full shell access via Docker Desktop's debug feature

## Verification Checklist

- [ ] Confirmed distroless image has no shell (`docker exec sh` fails)
- [ ] Successfully diagnosed network connectivity via netshoot sharing network namespace
- [ ] Observed the target process via shared PID namespace
- [ ] Extracted a file from the container without a shell, using `docker cp`
- [ ] Articulated when you'd reach for this pattern vs. just using a non-distroless debug build

## Troubleshooting

| Problem | Cause | Fix |
|---|---|---|
| `gcr.io/distroless/nodejs18-debian11` pull fails | Network/registry restrictions | Try `gcr.io/distroless/nodejs20-debian12` or check connectivity to `gcr.io` |
| `docker inspect ... .GraphDriver.Data.MergedDir` returns empty or inaccessible | Docker Desktop runs containers in a VM; this path isn't directly accessible from macOS/Windows host | Use `docker cp` (Step 6 alternative) instead |
| `docker debug` command not found | Requires Docker Desktop with this feature enabled, not available in all versions | Skip Step 7, rely on netshoot pattern (Steps 3-5) which works everywhere |
| `--pid container:X` permission denied | Some Docker configurations restrict PID namespace sharing | Run Docker with appropriate permissions, or skip to network-namespace-only debugging (Step 3/5) |

## Cleanup

```bash
docker rm -f distroless-app
docker rmi lab17-distroless
rm -f extracted-server.js
cd .. && rm -rf lab17-distroless
```

## Reflection

Distroless images (Module 16) trade debuggability for security and size — this lab demonstrated the standard mitigation pattern (sidecar debugging via shared namespaces), which is exactly how you'd debug a production distroless container without rebuilding it with a shell "just in case." Module 18 builds these debugging skills into automated CI/CD pipelines that catch issues before they reach production.

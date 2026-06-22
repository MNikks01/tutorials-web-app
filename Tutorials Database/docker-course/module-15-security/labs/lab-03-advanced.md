# Lab 03 (Advanced) — Full Security Audit and Hardening of the MERN Stack

## Objectives

- Apply a complete security checklist to the Module 13 MERN stack
- Harden each service: capabilities, read-only filesystems, internal networks
- Scan all images and document findings

## Prerequisites

- Completed Module 13 (mern-production project)

## Steps

### Step 1: Recreate the project (or reuse from Module 13)

```bash
cd mern-production || { echo "Recreate from Module 13 Lab 02 first"; exit 1; }
```

### Step 2: Scan all images

```bash
alias trivy='docker run --rm -v /var/run/docker.sock:/var/run/docker.sock -v trivy-cache:/root/.cache/ aquasec/trivy:latest'

for img in mern-production-api mern-production-client; do
  echo "=== $img ==="
  trivy image --severity HIGH,CRITICAL "$img" | grep -E "Total|CRITICAL"
done
```

### Step 3: Harden `compose.yaml` — add security options to each service

Edit `compose.yaml` to add the following to each applicable service:

```yaml
services:
  client:
    # ... existing config ...
    cap_drop:
      - ALL
    cap_add:
      - NET_BIND_SERVICE   # nginx needs to bind port 80
    security_opt:
      - no-new-privileges:true

  api:
    # ... existing config ...
    cap_drop:
      - ALL
    read_only: true
    tmpfs:
      - /tmp
    security_opt:
      - no-new-privileges:true

  mongo:
    # ... existing config ...
    cap_drop:
      - ALL
    cap_add:
      - CHOWN
      - SETUID
      - SETGID
    security_opt:
      - no-new-privileges:true

  redis:
    # ... existing config ...
    cap_drop:
      - ALL
    security_opt:
      - no-new-privileges:true
```

### Step 4: Make `backend-net` internal-only

```yaml
networks:
  frontend-net:
  backend-net:
    internal: true   # no service on this network can reach the internet
```

> Note: `api` needing to reach external services (e.g., a third-party API) would break under `internal: true` — for this lab's stack (api/mongo/redis only), it's safe. Discuss what you'd do if `api` needed outbound internet access (e.g., a separate network for that, or an explicit egress proxy).

### Step 5: Rebuild and verify the stack still works

```bash
docker compose up -d --build
sleep 10
docker compose ps
curl localhost/health
curl localhost/api/products
```

### Step 6: Verify hardening took effect

```bash
echo "--- Capabilities ---"
docker inspect mern-production-api-1 --format '{{.HostConfig.CapDrop}}'
docker inspect mern-production-api-1 --format '{{.HostConfig.ReadonlyRootfs}}'

echo "--- Non-root ---"
docker exec mern-production-api-1 whoami

echo "--- Internal network ---"
docker network inspect mern-production_backend-net --format '{{.Internal}}'

echo "--- No DB ports published ---"
docker compose port mongo 27017 || echo "PASS: not published"
docker compose port redis 6379 || echo "PASS: not published"
```

### Step 7: Test that internal network actually blocks egress

```bash
docker compose exec api wget -T 3 -qO- http://example.com && echo "FAIL: egress allowed" || echo "PASS: egress blocked"
```

### Step 8: Write a security audit report

```bash
cat > SECURITY_AUDIT.md << 'EOF'
# Security Audit — mern-production

| Check | Status | Notes |
|---|---|---|
| Non-root containers (api) | PASS | runs as `node` |
| Capabilities dropped | PASS | cap_drop: ALL on api/redis, minimal cap_add on client/mongo |
| Read-only filesystem (api) | PASS | tmpfs for /tmp |
| No DB ports published | PASS | mongo/redis have no `ports:` |
| Secrets via files | PASS | mongo_root_password via Docker secret |
| Backend network isolated | PASS | backend-net is internal, no egress |
| Image scan (api) | <fill in from Step 2> | |
| Image scan (client) | <fill in from Step 2> | |
| no-new-privileges | PASS | set on all services |
EOF
cat SECURITY_AUDIT.md
```

## Expected Output

- Step 5: stack remains fully functional after hardening
- Step 6: all checks pass (CapDrop shows ALL, ReadonlyRootfs true, whoami=node, Internal=true, no DB ports)
- Step 7: `PASS: egress blocked` (backend-net is internal)

## Verification Checklist

- [ ] All 4 services rebuilt successfully with security options
- [ ] Stack functional (curl tests pass) despite hardening
- [ ] `cap_drop: ALL` applied everywhere, with minimal `cap_add` only where required
- [ ] `read_only: true` on `api` with `/tmp` tmpfs
- [ ] `backend-net` is `internal: true` and egress is blocked
- [ ] `SECURITY_AUDIT.md` completed with scan results

## Troubleshooting

| Problem | Cause | Fix |
|---|---|---|
| `client` (nginx) fails to start with `cap_drop: ALL` | nginx needs `NET_BIND_SERVICE` to bind port 80 (privileged port) | Add `cap_add: [NET_BIND_SERVICE]` as shown |
| `mongo` fails to start with `cap_drop: ALL` | MongoDB's entrypoint script needs to `chown`/`chmod` data directory on first run | Add back `CHOWN`, `SETUID`, `SETGID` as shown, or pre-create volume with correct ownership |
| `api` can't reach MongoDB after `internal: true` | `internal: true` blocks ALL external traffic, but container-to-container on the same network still works | This is expected — internal networks still allow inter-container communication; only blocks host/internet egress. If `api` truly can't reach `mongo`, check they're both still listed under `backend-net` |
| Stack works but `curl localhost/api/products` from Step 7's perspective inside container fails for `example.com` | This is the *expected* PASS case | No fix needed — that's the security control working |

## Cleanup

```bash
docker compose down -v
cd .. && rm -rf mern-production
```

## Reflection

This lab applied the full Module 15 checklist to a real multi-service stack and demonstrated that security hardening (non-root, capability dropping, read-only filesystems, network isolation) is achievable without sacrificing functionality — though it requires understanding *why* each service needs the privileges it has (nginx + port 80, MongoDB + data directory ownership) rather than blanket-removing everything. Module 16 turns to performance — many of the same images and configs will be revisited from a size/speed lens.

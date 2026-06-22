# Lab 03 (Advanced) — Troubleshoot a Broken Multi-Container Network Setup

## Objectives

- Diagnose a deliberately broken Compose-like multi-container setup
- Practice the systematic network troubleshooting workflow

## Steps

### Step 1: Set up the "broken" scenario

```bash
docker network create frontend-net
docker network create backend-net

# API container -- only on backend-net
docker run -d --name api --network backend-net \
  -e MONGO_URL=mongodb://mongo:27017/app \
  -p 3000:3000 \
  node:18-alpine sh -c "echo 'placeholder' && sleep 3600"

# Mongo -- only on frontend-net (deliberately wrong!)
docker run -d --name mongo --network frontend-net mongo:6

# nginx -- only on frontend-net, expects to reach api
docker run -d --name web --network frontend-net -p 8080:80 nginx
```

This mirrors a real bug: `mongo` and `api` ended up on different networks, so `api` can never reach `mongo`.

### Step 2: Diagnose — Step through the troubleshooting tree

```bash
# 1. Is the container running?
docker ps -a

# 2. What networks is each container on?
docker inspect api --format '{{json .NetworkSettings.Networks}}' | python3 -m json.tool
docker inspect mongo --format '{{json .NetworkSettings.Networks}}' | python3 -m json.tool

# 3. Can api resolve mongo?
docker exec api ping -c 2 mongo
```

**Expected:** ping fails — `api` is on `backend-net`, `mongo` is on `frontend-net`.

### Step 3: Fix it — connect mongo to backend-net too

```bash
docker network connect backend-net mongo
docker exec api ping -c 2 mongo
```

**Expected:** ping now succeeds.

### Step 4: Second bug — web can't reach api

```bash
docker exec web curl -s api:3000 || echo "FAILED"
```

**Expected:** fails — `web` is on `frontend-net`, `api` is on `backend-net`.

### Step 5: Decide the right fix

There are two valid fixes:
1. Connect `api` to `frontend-net` too (`docker network connect frontend-net api`)
2. OR (better architecture): put `web` on both `frontend-net` (for external access) and `backend-net` (to reach `api`), keeping `api` and `mongo` purely internal

Implement option 2:

```bash
docker network connect backend-net web
docker exec web curl -s api:3000 || echo "still failed - check api app code"
```

(Note: `api` is just a sleeping placeholder here, so `curl` may fail at the HTTP layer even once networking is fixed — the **goal of this lab is networking-level reachability**, verified by `ping`/`nc`, not a full HTTP response.)

```bash
docker exec web sh -c "apk add --no-cache busybox-extras 2>/dev/null; nc -zv api 3000"
```

## Expected Output

- Step 2: ping `mongo` from `api` fails (different networks)
- Step 3: after `network connect`, ping succeeds
- Step 5: `nc -zv api 3000` reports `succeeded` (TCP port reachable) once `web` is on `backend-net`

## Verification Checklist

- [ ] Identified the network mismatch using `docker inspect ... NetworkSettings.Networks`
- [ ] Used `ping` and `nc -zv` to verify Layer 3/4 connectivity independent of application logic
- [ ] Fixed connectivity using `docker network connect` without recreating containers
- [ ] Articulated the better long-term fix: design the network topology correctly upfront (this is a live-fix patch, not a replacement for correct Compose `networks:` definitions)

## Troubleshooting Decision Tree (reference)

```mermaid
graph TD
    A[Container A can't reach Container B] --> B{Are both containers running?}
    B -->|No| B1[docker ps -a, check exit code/logs]
    B -->|Yes| C{Same Docker network?}
    C -->|No| C1[docker network connect, or fix Compose networks:]
    C -->|Yes| D{DNS resolves name?}
    D -->|No| D1[Check container name/alias spelling,<br/>confirm user-defined bridge in use]
    D -->|Yes| E{Port reachable? nc -zv host port}
    E -->|No| E1[App not listening on expected port/interface<br/>- check it binds 0.0.0.0 not 127.0.0.1]
    E -->|Yes| F[Application-layer issue -<br/>check app logs, request format, auth]
```

## Cleanup

```bash
docker rm -f api mongo web
docker network rm frontend-net backend-net
```

# Module 05 — Containers Deep Dive

## Folder Structure

```
module-05-containers/
├── README.md
└── labs/
    ├── lab-01-beginner.md
    ├── lab-02-intermediate.md
    └── lab-03-advanced.md
```

---

## 1. Introduction

This module covers the full container **lifecycle command set**: `run`, `ps`, `stop`, `start`, `restart`, `rm`, `exec`, `logs`, `inspect`, `stats`, `cp`. You've used several of these already; here we go deep on every flag, the underlying mechanism (signals, process states), and production usage patterns.

---

## 2. Why This Topic Exists

A container is a process — and like any process, it has a lifecycle: created, running, paused, stopped, removed. Docker's container commands map almost 1:1 onto Unix process management concepts (`fork`, signals like `SIGTERM`/`SIGKILL`, `wait()`), but wrapped with container-specific concerns: networking, volumes, logs, resource stats.

---

## 3. Problem It Solves

- How do I start an app with specific config (env vars, ports, volumes, resource limits)? → `docker run`
- How do I see what's running? → `docker ps`
- How do I gracefully shut down vs forcefully kill? → `docker stop` vs `docker kill`
- How do I debug a running container without SSH? → `docker exec`, `docker logs`
- How do I see resource usage in real time? → `docker stats`
- How do I move files in/out of a container? → `docker cp`

---

## 4. Internal Architecture: Container Lifecycle State Machine

```mermaid
stateDiagram-v2
    [*] --> Created: docker create
    Created --> Running: docker start
    Running --> Paused: docker pause
    Paused --> Running: docker unpause
    Running --> Stopped: docker stop (SIGTERM, then SIGKILL after timeout)
    Running --> Stopped: docker kill (SIGKILL immediately)
    Running --> Stopped: process exits on its own
    Stopped --> Running: docker start
    Stopped --> Removed: docker rm
    Created --> Removed: docker rm
    Running --> Removed: docker rm -f
```

`docker run` = `docker create` + `docker start` (+ optionally attach).

---

## 5. Command Deep Dives

### 5.1 `docker run`

**Purpose:** Create and start a new container from an image.

**Syntax:**
```bash
docker run [OPTIONS] IMAGE [COMMAND] [ARG...]
```

**Key options:**

| Flag | Purpose |
|---|---|
| `-d, --detach` | Run in background |
| `-it` | Interactive + TTY (combine for shells) |
| `--name` | Assign a name |
| `-p, --publish` | Map host:container ports (`-p 8080:80`) |
| `-e, --env` | Set environment variable |
| `--env-file` | Load env vars from a file |
| `-v, --volume` | Mount volume or bind mount |
| `--network` | Attach to a specific network |
| `--restart` | Restart policy (`no`, `on-failure`, `always`, `unless-stopped`) |
| `--memory`, `--cpus` | Resource limits (cgroups) |
| `--rm` | Auto-remove on exit |
| `-w, --workdir` | Working directory |
| `-u, --user` | Run as specific user/UID |
| `--health-cmd` | Override healthcheck |

**Examples:**
```bash
# Basic detached web server
docker run -d --name web -p 8080:80 nginx

# Production-style Node API
docker run -d --name api \
  --restart unless-stopped \
  -e NODE_ENV=production \
  -e PORT=3000 \
  -p 3000:3000 \
  --memory=512m --cpus=1 \
  myapp:1.0

# One-off interactive debugging
docker run -it --rm node:18-alpine sh
```

**Production usage:** In practice, most production containers aren't started with `docker run` directly — they're declared in Compose files, ECS task definitions, or Kubernetes manifests, which generate equivalent `run` configurations under the hood. But understanding every flag here is essential because those higher-level tools are just structured wrappers around these primitives.

**Troubleshooting:**
- Container exits immediately → check `docker logs`, ensure the main process doesn't exit (e.g., `CMD ["node", "server.js"]` not a script that finishes)
- `port is already allocated` → another process/container is using that host port

---

### 5.2 `docker ps`

**Purpose:** List containers.

**Syntax:**
```bash
docker ps [OPTIONS]
```

**Key options:**
- `-a, --all`: include stopped containers
- `-q`: only IDs
- `--filter`: e.g., `--filter "status=exited"`, `--filter "name=api"`
- `--format`: custom Go template output

**Examples:**
```bash
docker ps
docker ps -a
docker ps --filter "status=exited"
docker ps --format "table {{.Names}}\t{{.Status}}\t{{.Ports}}"
```

**Production usage:** Health-check scripts often run `docker ps --filter "name=myapp" --filter "status=running" -q` to verify a container is alive before routing traffic to it.

---

### 5.3 `docker stop` / `docker start` / `docker restart`

**Purpose:** Stop (gracefully), start, or restart a container.

**`docker stop` mechanism:**
1. Sends `SIGTERM` to the container's PID 1
2. Waits for a grace period (default 10s, configurable with `-t`)
3. If still running, sends `SIGKILL`

**Syntax:**
```bash
docker stop [-t SECONDS] CONTAINER
docker start [-a] [-i] CONTAINER
docker restart [-t SECONDS] CONTAINER
```

**Examples:**
```bash
docker stop web                  # graceful, 10s timeout
docker stop -t 30 web            # 30s timeout for slow shutdowns
docker start -a web              # start and attach to see output
docker restart web
```

**Production usage:** Applications **must** handle `SIGTERM` to drain in-flight requests before exiting (graceful shutdown). In Express:

```javascript
process.on('SIGTERM', () => {
  console.log('SIGTERM received, closing server...');
  server.close(() => {
    mongoose.connection.close(false, () => process.exit(0));
  });
});
```

Without this, every deploy/restart abruptly kills in-flight requests after the grace period.

**Troubleshooting:**
- Container takes exactly 10s to stop every time → app isn't handling `SIGTERM`, Docker falls back to `SIGKILL` after timeout
- `docker start` on a container with old port bindings fails → port now in use by something else

---

### 5.4 `docker rm`

**Purpose:** Remove one or more stopped containers.

**Syntax:**
```bash
docker rm [OPTIONS] CONTAINER [CONTAINER...]
```

**Key options:**
- `-f, --force`: kill if running, then remove
- `-v`: also remove anonymous volumes associated with the container

**Examples:**
```bash
docker rm web
docker rm -f web                  # force-remove a running container
docker rm $(docker ps -aq -f status=exited)   # remove all exited containers
```

**Production usage:** Cleanup cron jobs / CI runners often run `docker container prune -f` to remove all stopped containers periodically.

---

### 5.5 `docker exec`

**Purpose:** Run an additional command inside an already-running container.

**Syntax:**
```bash
docker exec [OPTIONS] CONTAINER COMMAND [ARG...]
```

**Key options:**
- `-it`: interactive shell
- `-u`: run as a specific user
- `-w`: working directory
- `-e`: additional env vars for this exec session

**Examples:**
```bash
docker exec -it api sh
docker exec api env
docker exec -u root api apk add curl   # debug as root even if container runs non-root
docker exec api node -e "console.log(process.memoryUsage())"
```

**Production usage:** The primary tool for live debugging — checking env vars, running DB migrations (`docker exec api npm run migrate`), inspecting filesystem state.

**Troubleshooting:**
- `OCI runtime exec failed: exec: "bash": executable file not found` → Alpine-based images don't have `bash`; use `sh`
- `exec` works but changes don't persist → expected; `exec` runs in the container's current writable layer, but if the container restarts from the image, changes are lost (unless on a volume)

---

### 5.6 `docker logs`

**Purpose:** Fetch logs from a container's stdout/stderr.

**Syntax:**
```bash
docker logs [OPTIONS] CONTAINER
```

**Key options:**
- `-f, --follow`: stream logs (like `tail -f`)
- `--tail N`: show last N lines
- `--since`, `--until`: time-based filtering
- `-t, --timestamps`: show timestamps

**Examples:**
```bash
docker logs api
docker logs -f --tail 100 api
docker logs --since 10m api
```

**Production usage:** In production, `docker logs` is rarely the final destination — logs are forwarded via logging drivers (Module 14) to centralized systems (CloudWatch, ELK, Loki). But `docker logs -f` remains the fastest way to debug a single container live.

**Troubleshooting:**
- Empty logs from an app that's clearly running → app is logging to a file instead of stdout/stderr (anti-pattern in containers — Module 14 covers the "logs as streams" principle)

---

### 5.7 `docker inspect`

**Purpose:** Return detailed JSON about containers, images, networks, or volumes.

**Syntax:**
```bash
docker inspect [OPTIONS] NAME|ID [NAME|ID...]
```

**Key options:**
- `-f, --format`: Go template to extract specific fields

**Examples:**
```bash
docker inspect api
docker inspect -f '{{.State.Status}}' api
docker inspect -f '{{.NetworkSettings.IPAddress}}' api
docker inspect -f '{{json .Config.Env}}' api | jq
docker inspect -f '{{.HostConfig.Memory}}' api
```

**Production usage:** Automation scripts use `docker inspect -f` to extract specific fields (IP addresses, exit codes, mount points) for health checks and orchestration logic.

---

### 5.8 `docker stats`

**Purpose:** Live stream of resource usage (CPU, memory, network I/O, block I/O) per container.

**Syntax:**
```bash
docker stats [OPTIONS] [CONTAINER...]
```

**Key options:**
- `--no-stream`: one-shot snapshot instead of live stream
- `--format`: custom output

**Examples:**
```bash
docker stats
docker stats --no-stream
docker stats --format "table {{.Name}}\t{{.CPUPerc}}\t{{.MemUsage}}" api
```

**Production usage:** Quick sanity check on a host (`docker stats --no-stream`) before deeper investigation with Prometheus/cAdvisor (Module 14). Useful for catching memory leaks in real time.

---

### 5.9 `docker cp`

**Purpose:** Copy files/directories between a container and the local filesystem.

**Syntax:**
```bash
docker cp [OPTIONS] CONTAINER:SRC_PATH DEST_PATH
docker cp [OPTIONS] SRC_PATH CONTAINER:DEST_PATH
```

**Examples:**
```bash
docker cp api:/app/logs/error.log ./error.log
docker cp ./config.json api:/app/config.json
```

**Production usage:** Extracting crash dumps, heap snapshots, or log files from a container for offline analysis. Not a substitute for volumes for ongoing data exchange.

**Troubleshooting:**
- `Error: No such container:path` → check the path exists with `docker exec api ls /app`

---

## 6. Real-World Use Cases

- On-call engineer uses `docker exec -it api sh` to inspect environment variables and connectivity (`curl mongo:27017`) when a service can't reach its database.
- A deployment script: `docker pull myapp:new && docker stop old-container && docker run -d --name new-container ... myapp:new && docker rm old-container` (simplified blue-green).
- `docker stats` used live during a load test to watch memory growth and confirm no leak.

---

## 7. Production Use Cases

- Restart policies (`--restart unless-stopped` or `always`) ensure containers come back up after host reboots or crashes
- Graceful shutdown handling (`SIGTERM`) is required for zero-downtime deploys behind load balancers
- `docker cp` used in incident response to pull a heap dump (`--heapsnapshot-signal`) from a running Node container for offline analysis with Chrome DevTools

---

## 8. Common Mistakes

1. Using `docker kill` (SIGKILL immediately) instead of `docker stop` in normal operations — skips graceful shutdown, can corrupt in-flight writes (e.g., DB transactions).
2. Not setting `--restart` policies — a crashed container in production just... stays dead.
3. Forgetting that `docker exec` changes don't survive container recreation.
4. Running `docker rm -f` on a container that's mid-write to a database without a volume — data loss.
5. Ignoring `docker stats` until production OOMs occur.

---

## 9. Best Practices

- Always implement `SIGTERM` handlers in your Node apps for graceful shutdown
- Use `--restart unless-stopped` for long-running services in non-orchestrated environments
- Use `docker logs` + a logging driver (Module 14), not `docker cp` of log files, for ongoing observability
- Set resource limits on every production container

---

## 10. Security Considerations

- `docker exec -u root` should be restricted/audited — it's a way to escalate privileges inside a container that otherwise runs as non-root
- `docker cp` can be used to exfiltrate data from a compromised container — restrict access to the Docker socket
- Containers with `--restart always` that are compromised will keep restarting even after manual `docker stop` — use `docker update --restart=no` first when investigating an incident

---

## 11. Hands-On Labs

- [`labs/lab-01-beginner.md`](./labs/lab-01-beginner.md) — Full lifecycle walkthrough of all commands
- [`labs/lab-02-intermediate.md`](./labs/lab-02-intermediate.md) — Graceful shutdown handling in Express
- [`labs/lab-03-advanced.md`](./labs/lab-03-advanced.md) — Build a mini health-monitoring script using `inspect` and `stats`

---

## 12. Assignments

1. Write a bash one-liner that stops and removes ALL containers on your machine (be careful — test on throwaway containers first).
2. Build a small Express app that does NOT handle SIGTERM. Run it, `docker stop` it, and time how long it takes. Then add a SIGTERM handler and repeat. Compare.
3. Use `docker inspect -f` to extract: the container's IP address, its restart policy, and its memory limit, all in one command using a Go template with multiple fields.
4. Use `docker cp` to extract `/etc/hosts` from a running container and explain what you see (relate to Module 08 networking).

---

## 13. Interview Questions

**Q1: What's the difference between `docker stop` and `docker kill`?**
> `docker stop` sends `SIGTERM` first, waits for a grace period (default 10s), then sends `SIGKILL` if the process hasn't exited. `docker kill` sends `SIGKILL` (or a specified signal) immediately, with no grace period.

**Q2: Why is it important for containerized applications to handle SIGTERM?**
> Orchestrators and `docker stop` send SIGTERM to request graceful shutdown — closing DB connections, finishing in-flight requests, flushing logs. Without a handler, the process ignores SIGTERM, Docker waits out the timeout, then SIGKILLs it — potentially causing dropped requests or data corruption.

**Q3: How would you debug a container that's running but not responding to HTTP requests?**
> `docker logs` for errors, `docker exec -it <c> sh` to get a shell and check the process is alive (`ps aux`), test connectivity from inside (`curl localhost:PORT`), check `docker inspect` for port mappings and network settings, and `docker stats` for resource exhaustion.

**Q4: What happens to data written inside a container if it's removed without a volume?**
> It's permanently lost — the writable layer is deleted along with the container. This is why stateful data (databases, uploads) must use volumes or bind mounts.

---

## 14. Advanced Concepts

- **`docker update`**: change resource limits (`--memory`, `--cpus`, `--restart`) on a running container without recreating it
- **`docker container prune`**: bulk-remove stopped containers
- **Signal forwarding nuances**: `CMD ["npm", "start"]` (shell form) vs `CMD ["node", "server.js"]` (exec form) — shell form runs via `/bin/sh -c`, which may not forward signals properly to your Node process (Module 06 covers this)
- **`docker wait`**: blocks until a container stops, then prints its exit code — useful in scripts

---

## 15. Summary

- The container lifecycle mirrors Unix process lifecycle: create → start → (pause/unpause) → stop/kill → remove
- `docker run` = `create` + `start`; understand every flag, especially `-d`, `-p`, `-v`, `-e`, `--restart`, `--memory`/`--cpus`
- `exec`, `logs`, `inspect`, `stats`, `cp` are your debugging toolkit — master `docker inspect -f` with Go templates
- Graceful shutdown (SIGTERM handling) is a production *requirement*, not a nice-to-have

**Next:** [Module 06 — Dockerfile Deep Dive](../module-06-dockerfile/README.md) — every instruction, explained for production use.

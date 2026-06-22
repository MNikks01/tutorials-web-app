# Module 16: Linux for Docker

> **Module focus:** The Linux kernel features that make containers possible — namespaces, cgroups, OverlayFS — and how they map directly to Dockerfile instructions, `docker run` flags, and container behavior.

---

## 1. Introduction

This module pulls back the curtain on Docker: containers are NOT virtual machines — they're regular Linux processes (Module 06) given isolated views of the system using three core kernel features: **namespaces** (isolation), **cgroups** (resource limits), and **union filesystems like OverlayFS** (layered images). Understanding these demystifies Docker behavior and makes debugging container issues dramatically easier.

---

## 2. Why This Topic Matters

- **"Why does my container see different process IDs/network than the host?"** — namespaces.
- **"Why did my container get OOM-killed?"** — cgroup memory limits, connecting directly to Module 06/11's OOM killer discussion.
- **"Why is my Docker image so large, and why do layer order/caching matter?"** — OverlayFS and image layers (building on Module 08's package management caching lessons).
- **Debugging "container can't connect to X"** requires understanding network namespaces (Module 07's Docker networking section, revisited in depth here).
- This is the module where "Linux fundamentals" and "Docker knowledge" fuse — most Docker behavior that seems "magic" is just these three Linux primitives.

---

## 3. Theory

### 3.1 Containers = Processes + Namespaces + Cgroups

```mermaid
flowchart TB
    subgraph Host["Linux Host"]
        K["Kernel<br/>(shared by ALL containers and host)"]
        subgraph C1["Container 1 (just a process!)"]
            P1["PID 1 inside container<br/>(actually PID 4521 on host)"]
            NS1["Namespaces: PID, NET, MNT,<br/>UTS, IPC, USER"]
            CG1["cgroup: memory=512M,<br/>cpu=0.5"]
        end
        subgraph C2["Container 2 (just a process!)"]
            P2["PID 1 inside container<br/>(actually PID 4598 on host)"]
            NS2["Namespaces: PID, NET, MNT,<br/>UTS, IPC, USER"]
            CG2["cgroup: memory=1G,<br/>cpu=1.0"]
        end
    end
    K --> C1
    K --> C2
```

**Key insight**: there is NO hypervisor, NO separate kernel per container. `docker ps` and `ps aux` on the HOST show container processes as regular processes — just with restricted "views" via namespaces and resource caps via cgroups.

### 3.2 The Six (Main) Namespace Types

| Namespace | What it isolates | Docker effect |
|---|---|---|
| **PID** | Process IDs | Container's PID 1 is a different process than host's PID 1; container can't see/signal host processes |
| **NET** | Network interfaces, routing tables, ports | Container has its own `eth0`, IP address, can bind to port 80 without conflicting with host's port 80 |
| **MNT** | Filesystem mount points | Container sees its own root filesystem (from the image), not the host's |
| **UTS** | Hostname | Container has its own hostname (often the container ID) |
| **IPC** | Inter-process communication (shared memory, semaphores) | Container processes can't access host's shared memory segments |
| **USER** | User/group IDs | (If enabled) UID 0 inside container can map to a non-root UID on the host — extra security layer |

### 3.3 cgroups (Control Groups)

cgroups limit and account for resource usage (CPU, memory, disk I/O, network) for a group of processes. Docker creates a cgroup for each container.

```mermaid
flowchart LR
    A["docker run --memory=512m<br/>--cpus=0.5 myapp"] --> B["Docker creates cgroup<br/>for this container"]
    B --> C["cgroup limits:<br/>memory.max = 512MB<br/>cpu.max = 0.5 of one core"]
    C --> D{"Container process<br/>tries to use 600MB?"}
    D -->|"Exceeds memory.max"| E["OOM killer triggers<br/>WITHIN the cgroup<br/>(container killed,<br/>host unaffected)"]
```

This connects directly to Module 06/11's OOM killer discussion — but scoped to the cgroup (container) rather than the whole system.

---

## 4. Internal Working

### 4.1 Image Layers and OverlayFS

```mermaid
flowchart TB
    subgraph Image["Docker Image (read-only layers, each from a Dockerfile instruction)"]
        L1["Layer 1: FROM node:18<br/>(base OS + Node.js)"]
        L2["Layer 2: COPY package*.json ./<br/>RUN npm install"]
        L3["Layer 3: COPY . .<br/>(application code)"]
    end
    Container["Container Layer<br/>(read-write, created at 'docker run')"]
    L1 --> L2 --> L3 --> Container

    Note["OverlayFS merges all layers into a<br/>single unified view via 'union mount'.<br/>Reads check layers top-down;<br/>writes go to the container layer<br/>(copy-on-write for modified files)."]
```

**Why layer order matters** (from Module 08): if `COPY . .` (which changes often) comes BEFORE `RUN npm install` (which should only re-run when `package.json` changes), EVERY code change invalidates the npm install layer's cache, making builds slow.

```dockerfile
# BAD - npm install re-runs on every code change
COPY . .
RUN npm install

# GOOD - npm install only re-runs when package.json changes
COPY package*.json ./
RUN npm install
COPY . .
```

### 4.2 Docker Networking — Bridge Network Deep Dive (extends Module 07)

```mermaid
sequenceDiagram
    participant Client as Host: curl localhost:8080
    participant Iptables as iptables (DNAT rule)
    participant Bridge as docker0 bridge
    participant Veth as veth pair
    participant Container as Container (eth0, port 80)

    Client->>Iptables: Connect to localhost:8080
    Note over Iptables: docker run -p 8080:80<br/>created a DNAT rule:<br/>8080 -> container_ip:80
    Iptables->>Bridge: Forward to container's IP:80
    Bridge->>Veth: Route via virtual ethernet pair
    Veth->>Container: Packet arrives at container's eth0:80
    Container-->>Client: Response (reverse path)
```

`docker run -p 8080:80` creates an `iptables` DNAT (Destination NAT) rule — this is WHY `iptables -L -t nat` shows Docker-managed rules, and why `ufw` and Docker can interact unexpectedly (Module 13).

### 4.3 PID 1 in Containers (revisited from Module 06)

```mermaid
flowchart TD
    A["Container starts:<br/>CMD node app.js"] --> B["node process becomes<br/>PID 1 INSIDE the container's<br/>PID namespace"]
    B --> C{"docker stop sends SIGTERM"}
    C --> D{"Does node app.js<br/>handle SIGTERM?"}
    D -->|No - default behavior| E["PID 1 doesn't auto-terminate<br/>on SIGTERM unless handled!<br/>Docker waits 10s, then SIGKILL"]
    D -->|Yes - SIGTERM handler<br/>(Module 15)| F["Graceful shutdown,<br/>exits promptly"]

    G["Zombie processes<br/>(Module 06)"] --> H["PID 1 must reap zombies -<br/>Node doesn't do this automatically<br/>for spawned children"]
    H --> I["Solution: --init flag<br/>(docker run --init) or<br/>tini/dumb-init as entrypoint"]
```

---

## 5. Visual Diagrams

### 5.1 Multi-Stage Build Flow

```mermaid
flowchart LR
    subgraph Stage1["Stage 1: builder"]
        A["FROM node:18 AS builder"]
        B["COPY . .<br/>RUN npm install && npm run build"]
    end
    subgraph Stage2["Stage 2: production"]
        C["FROM node:18-alpine"]
        D["COPY --from=builder /app/dist ./dist<br/>COPY --from=builder /app/node_modules ./node_modules"]
        E["CMD node dist/server.js"]
    end
    A --> B
    B -.->|"only the needed<br/>artifacts copied"| D
    C --> D --> E

    Note["Final image excludes build tools,<br/>dev dependencies, source TypeScript<br/>(only Stage 2 layers ship)"]
```

### 5.2 Docker Security Layers (extends Module 13)

```mermaid
flowchart TB
    A["Host Kernel (shared)"] --> B["Namespaces<br/>(process/network isolation)"]
    A --> C["cgroups<br/>(resource limits)"]
    A --> D["Capabilities<br/>(--cap-drop=ALL --cap-add=X)"]
    A --> E["Seccomp profile<br/>(syscall filtering)"]
    A --> F["AppArmor/SELinux<br/>(MAC policy)"]
    B & C & D & E & F --> G["Container<br/>(defense in depth)"]
```

---

## 6. Detailed Explanations

### 6.1 Inspecting Containers as Linux Processes

```bash
# Run a container
docker run -d --name webtest nginx

# Find its process on the HOST
docker inspect --format '{{.State.Pid}}' webtest
# e.g., 12345

# View it as a regular process
ps -p 12345 -o pid,ppid,cmd
ps --forest -p 12345

# View its namespaces
sudo ls -la /proc/12345/ns/
# pid -> pid:[4026532XXX]
# net -> net:[4026532XXX]
# mnt -> mnt:[4026532XXX]
# ...

# Compare to host's namespaces (PID 1)
sudo ls -la /proc/1/ns/
# Different namespace IDs = isolated

# View cgroup limits
cat /sys/fs/cgroup/memory/docker/<full-container-id>/memory.limit_in_bytes
# (path varies by cgroup v1/v2)
```

### 6.2 Dockerfile Layer Caching (extends Module 08)

```dockerfile
# Dockerfile - optimized for layer caching
FROM node:18-alpine AS base
WORKDIR /app

# Layer 1: dependencies (changes rarely)
COPY package.json package-lock.json ./
RUN npm ci --production

# Layer 2: application code (changes often)
COPY . .

# Run as non-root (Module 13 capabilities)
USER node

EXPOSE 3000
CMD ["node", "server.js"]
```

```bash
# Build, observe layer caching
docker build -t myapp:v1 .

# Change only application code, rebuild
echo "// comment" >> server.js
docker build -t myapp:v2 .
# Layers 1 (npm ci) is CACHED - only layer 2+ rebuild
```

### 6.3 Resource Limits and the OOM Killer in Containers

```bash
# Run with memory limit
docker run -d --name limited --memory=100m --memory-swap=100m node:18-alpine \
  node -e "let arr=[]; setInterval(()=>arr.push(Buffer.alloc(10*1024*1024)), 100)"

# Watch it get OOM-killed
sleep 5
docker inspect limited --format '{{.State.OOMKilled}}'
# true

docker logs limited
# Process killed when memory.max exceeded - container's cgroup OOM, not host's
```

### 6.4 PID 1 and Signal Handling

```bash
# Without --init: SIGTERM may not propagate correctly to child processes
docker run -d --name no-init myapp

# With --init: tini becomes PID 1, properly forwards signals and reaps zombies
docker run -d --init --name with-init myapp

# Verify
docker exec with-init ps aux
# PID 1 should be 'tini' or '/sbin/docker-init'
```

---

## 7. Command Syntax

```bash
docker run [OPTIONS] IMAGE [COMMAND]
docker build -t NAME:TAG [PATH]
docker exec [-it] CONTAINER COMMAND
docker inspect CONTAINER
docker logs [-f] CONTAINER
docker system df / docker system prune
```

---

## 8. Command Breakdown

### `docker run` (security/resource-relevant flags)

| What it does | Creates and starts a container with specified isolation/resource settings |
|---|---|
| **Syntax** | `docker run [OPTIONS] IMAGE [COMMAND]` |
| **Key Options** | `--memory=LIMIT` (cgroup memory limit); `--cpus=N` (cgroup CPU limit); `--cap-drop=ALL --cap-add=X` (Linux capabilities, Module 13); `--read-only` (read-only root filesystem); `--init` (PID 1 signal handling/zombie reaping); `-p HOST:CONTAINER` (port mapping via iptables DNAT); `--network` (network namespace mode); `--user UID:GID` (run as non-root) |
| **Examples** | `docker run -d --memory=512m --cpus=0.5 --cap-drop=ALL --read-only --init -p 8080:80 myapp` |
| **Production use case** | Hardened production container invocation — combines resource limits, capability restriction, and PID 1 signal handling into one command (often expressed in `docker-compose.yml` or Kubernetes pod spec instead) |
| **Troubleshooting** | Container OOM-killed unexpectedly? `docker inspect CONTAINER --format '{{.State.OOMKilled}}'` confirms; check `--memory` setting against actual application memory usage (`docker stats`) |

### `docker inspect`

| What it does | Returns detailed JSON configuration/state of a container, image, network, or volume |
|---|---|
| **Syntax** | `docker inspect [--format TEMPLATE] OBJECT` |
| **Examples** | `docker inspect --format '{{.State.Pid}}' CONTAINER` (host PID); `docker inspect --format '{{.State.OOMKilled}}' CONTAINER`; `docker inspect --format '{{json .NetworkSettings.Networks}}' CONTAINER \| jq` |
| **Production use case** | Debugging "why was my container restarted/killed" — `.State` shows exit codes, OOM status, restart counts |

### `docker system df` / `docker system prune`

| What it does | Show/reclaim disk space used by Docker (images, containers, volumes, build cache) |
|---|---|
| **Syntax** | `docker system df [-v]`; `docker system prune [-a] [--volumes]` |
| **Examples** | `docker system df -v` (detailed breakdown); `docker system prune -a --volumes` (remove ALL unused images, containers, networks, volumes — DESTRUCTIVE) |
| **Production use case** | Resolving "/var/lib/docker is full" incidents (Module 14) |
| **Security/Caution** | `--volumes` removes unused volumes — verify nothing important is in an "unused" volume before running with this flag in production |

---

## 9. Real-World Examples

```bash
# Debugging: "container keeps restarting"
docker ps -a   # STATUS shows "Restarting (1) X seconds ago"
docker logs --tail 50 <container>           # check application errors
docker inspect <container> --format '{{.State.OOMKilled}}'  # check OOM
docker inspect <container> --format '{{.HostConfig.Memory}}'  # check limit
docker stats <container> --no-stream        # current resource usage

# If OOM-killed: increase memory limit OR fix memory leak in app (Module 11/15)
docker update --memory=1g --memory-swap=1g <container>
docker restart <container>

# Debugging: "container can't reach external API"
docker exec <container> cat /etc/resolv.conf   # DNS config (Module 07)
docker exec <container> curl -v https://api.example.com
docker exec <container> nslookup api.example.com

# If DNS fails inside container but works on host:
docker network inspect bridge   # check DNS settings
```

---

## 10. Production Use Cases

1. **Resource-aware scheduling**: setting accurate `--memory`/`--cpus` (or Kubernetes `resources.requests`/`limits`) based on observed `docker stats` usage prevents both OOM kills (limit too low) and node resource exhaustion (limit too high/unset).
2. **Multi-stage builds**: drastically reduce production image size by excluding build tools/dev dependencies — faster deploys, smaller attack surface.
3. **`--init` for Node.js/Python apps**: ensures proper signal handling and zombie reaping — directly prevents the "container won't stop gracefully, takes 10s+ to SIGKILL" issue.
4. **Layer caching strategy in CI**: ordering Dockerfile instructions (dependencies before code) to maximize cache hits, dramatically speeding up CI build times (Module 19).
5. **`docker system prune` in CI/CD pipelines**: scheduled cleanup on build servers to prevent disk exhaustion from accumulated images/build cache.

---

## 11. Common Mistakes

1. **Treating containers like VMs** — running multiple unrelated processes (app + cron + log shipper) in one container via supervisord, instead of one process per container with separate containers/sidecars.
2. **`COPY . .` before `RUN npm install`** — breaks layer caching, slows every build (Module 08 lesson revisited).
3. **No `--init`/`tini`** — Node.js/Python apps as PID 1 may not properly handle SIGTERM or reap zombie child processes.
4. **Running as root inside containers** (`USER` directive omitted) — if a container is compromised, the attacker has root within the container's namespace, a larger attack surface for namespace escape exploits.
5. **No memory limits set** — a single misbehaving container can consume all host memory, triggering the HOST's OOM killer to kill OTHER containers/processes (not just the offender).
6. **Confusing `docker stop` timeout**: `docker stop` sends SIGTERM, waits 10s (default), then SIGKILL — if the app doesn't handle SIGTERM (Module 15), every stop takes the full 10s and may not clean up properly.
7. **Bind-mounting the Docker socket** (`-v /var/run/docker.sock:/var/run/docker.sock`) — gives the container root-equivalent access to the HOST (can create privileged containers, mount host filesystem) — significant security risk.

---

## 12. Best Practices

- One process per container; use multiple containers (with shared volumes/networks) for multi-process needs.
- Order Dockerfile instructions from least-to-most frequently changing (dependencies → code).
- Always use multi-stage builds for compiled/transpiled languages (TypeScript, Go, etc.).
- Run as a non-root `USER` in the Dockerfile.
- Set `--memory` and `--cpus` (or Kubernetes equivalents) based on real measured usage (`docker stats`).
- Use `--init` (or `tini`/`dumb-init` as entrypoint) for proper PID 1 behavior.
- Implement SIGTERM handlers in application code (Module 15) regardless of `--init` — both layers matter.
- Use `.dockerignore` to exclude `node_modules`, `.git`, `.env` from the build context.
- Tag images meaningfully (avoid relying solely on `:latest` in production).

---

## 13. Security Considerations

- **Capabilities**: drop all (`--cap-drop=ALL`), add back only what's needed (Module 13).
- **Read-only root filesystem**: `--read-only` with explicit `--tmpfs` or volume mounts for directories that need write access (e.g., `/tmp`).
- **Non-root user**: `USER` directive in Dockerfile, or `--user` flag.
- **No privileged mode**: `--privileged` disables ALL isolation — essentially gives the container full host access; avoid except for specific, well-understood use cases (e.g., Docker-in-Docker in CI).
- **Image scanning**: scan images for known CVEs in dependencies/base images (`docker scout`, Trivy, Snyk) as part of CI (Module 19).
- **Avoid mounting the Docker socket** into containers unless absolutely necessary and the container is fully trusted.
- **Seccomp/AppArmor profiles**: Docker applies default profiles automatically — don't disable (`--security-opt seccomp=unconfined`) without strong justification.

---

## 14. Hands-on Labs

### Lab 1 (Beginner): Containers Are Just Processes

**Objective:** Observe a running container as a regular Linux process on the host, with its own namespaces.

**Steps:**
```bash
docker run -d --name nstest nginx
docker ps

# Find the host PID
HOSTPID=$(docker inspect --format '{{.State.Pid}}' nstest)
echo "Host PID: $HOSTPID"

# View it in the host's process tree
ps -p $HOSTPID -o pid,ppid,user,cmd
ps --forest -e | grep -A2 -B2 nginx

# View its namespaces vs host's PID 1
sudo ls -la /proc/$HOSTPID/ns/
sudo ls -la /proc/1/ns/
# Compare the inode numbers (in brackets) - all different = isolated namespaces

# View it from INSIDE the container
docker exec nstest ps aux
# nginx shows as PID 1 here, but PID $HOSTPID on the host

# Cleanup
docker rm -f nstest
```

**Expected Output:** The same nginx process has PID 1 inside the container's PID namespace but a different (higher) PID on the host. Namespace inode numbers under `/proc/$HOSTPID/ns/` differ from `/proc/1/ns/`, confirming isolation.

---

### Lab 2 (Intermediate): cgroup Memory Limits and OOM

**Objective:** Observe a container being OOM-killed due to a cgroup memory limit, and diagnose it.

**Steps:**
```bash
# Run a container that progressively allocates memory, limited to 100MB
docker run -d --name oomtest --memory=100m --memory-swap=100m \
  node:18-alpine node -e "
    let chunks = [];
    let i = 0;
    setInterval(() => {
      chunks.push(Buffer.alloc(10 * 1024 * 1024));
      console.log('Allocated chunk', ++i, '(' + (i*10) + 'MB)');
    }, 200);
  "

# Watch logs and wait for OOM kill
sleep 5
docker logs oomtest

docker ps -a --filter name=oomtest
# STATUS should show "Exited (137)" - 137 = 128 + 9 (SIGKILL)

docker inspect oomtest --format 'OOMKilled: {{.State.OOMKilled}}, ExitCode: {{.State.ExitCode}}'

# Cleanup
docker rm -f oomtest
```

**Expected Output:** Logs show progressively increasing allocations until ~100MB, then the container exits with code 137 and `OOMKilled: true` — the container's cgroup hit its memory limit, and the kernel's OOM killer terminated the process WITHIN that cgroup (the host itself remains unaffected).

**Troubleshooting:** Exit code 137 always means SIGKILL (128+9) — could be OOM, but also `docker stop` timeout. Always check `OOMKilled` field to distinguish.

---

### Lab 3 (Advanced): Multi-Stage Build and Layer Caching Analysis

**Objective:** Build a multi-stage Dockerfile, measure image size reduction, and verify layer caching behavior.

**Steps:**
```bash
mkdir -p ~/docker-lab && cd ~/docker-lab

cat > package.json << 'EOF'
{
  "name": "docker-lab",
  "version": "1.0.0",
  "scripts": { "build": "echo 'Building...' && mkdir -p dist && echo 'console.log(\"hello\")' > dist/server.js" },
  "dependencies": { "express": "^4.18.0" }
}
EOF

cat > Dockerfile.single << 'EOF'
FROM node:18
WORKDIR /app
COPY . .
RUN npm install
RUN npm run build
CMD ["node", "dist/server.js"]
EOF

cat > Dockerfile.multistage << 'EOF'
FROM node:18 AS builder
WORKDIR /app
COPY package*.json ./
RUN npm install
COPY . .
RUN npm run build

FROM node:18-alpine
WORKDIR /app
COPY --from=builder /app/dist ./dist
COPY --from=builder /app/node_modules ./node_modules
USER node
CMD ["node", "dist/server.js"]
EOF

docker build -f Dockerfile.single -t lab:single .
docker build -f Dockerfile.multistage -t lab:multi .

# Compare sizes
docker images | grep lab

# Test layer caching: change only application code, rebuild multistage
echo "// updated" >> package.json
docker build -f Dockerfile.multistage -t lab:multi-v2 .
# Observe: "COPY package*.json" and "RUN npm install" steps show CACHED
# (since we changed package.json this time, they'll actually rebuild -
# try touching a different file like creating src/index.js instead to
# see npm install stay cached)

docker run --rm lab:multi
```

**Expected Output:** `lab:multi` (alpine-based, multi-stage) is significantly smaller than `lab:single` (full node:18 with build tools and full node_modules including devDependencies). Build output shows `CACHED` for unchanged layers on rebuild.

---

## 15. Mini Assignments

1. Explain, in your own words, the difference between a Docker container and a virtual machine, using the terms "namespace," "cgroup," and "kernel."
2. Write a Dockerfile for a Node.js app that: uses multi-stage build, runs as non-root, and is configured to use `tini`/`--init`-style signal handling.
3. A container exits with code 137. List two possible causes and how you'd distinguish between them using `docker inspect`.
4. Research: what is the difference between cgroup v1 and cgroup v2, and which is default on modern Linux distributions (Ubuntu 22.04+)?

---

## 16. Quiz Questions

1. **What two Linux kernel mechanisms primarily make container isolation and resource limiting possible?**
   <details><summary>Answer</summary>Namespaces (isolation — PID, NET, MNT, UTS, IPC, USER namespaces give a process its own isolated view of process IDs, network interfaces, mount points, hostname, IPC, and user IDs) and cgroups (control groups — limit and account for CPU, memory, disk I/O, and network usage for a group of processes).</details>

2. **Why does changing application code in `COPY . .` cause `RUN npm install` to re-run if it comes AFTER that COPY in the Dockerfile, but NOT if `COPY package*.json` and `RUN npm install` come first?**
   <details><summary>Answer</summary>Docker's layer cache invalidates a layer (and ALL subsequent layers) if its inputs change. If `COPY . .` comes first, ANY file change (including unrelated source code) changes that layer's cache key, invalidating the subsequent `RUN npm install` layer too — forcing a full reinstall. By copying ONLY `package*.json` first and running `npm install` before copying the rest of the code, the npm install layer's cache key only changes when `package.json`/`package-lock.json` change — application code changes don't invalidate it.</details>

3. **A container exits with code 137. What does this mean, and what are two possible causes?**
   <details><summary>Answer</summary>Exit code 137 = 128 + 9, meaning the process was terminated by SIGKILL (signal 9). Two possible causes: (1) the container's cgroup memory limit was exceeded and the kernel's OOM killer terminated it (`docker inspect --format '{{.State.OOMKilled}}'` would show `true`); (2) `docker stop` was issued, the process didn't respond to SIGTERM within the timeout (default 10s), and Docker sent SIGKILL as a fallback (`OOMKilled` would show `false` in this case).</details>

4. **What does `docker run --init` do, and why is it relevant for Node.js applications?**
   <details><summary>Answer</summary>`--init` inserts a minimal init process (`tini`) as PID 1 inside the container, with the application as its child. This solves two PID 1 problems (Module 06): (1) proper signal forwarding — SIGTERM sent to the container is correctly forwarded to the application process (some runtimes don't handle PID 1 signals with default behavior), and (2) zombie process reaping — if the Node.js app spawns child processes that aren't properly waited on, `tini` (as PID 1) reaps them, preventing zombie accumulation.</details>

5. **Why is running a container with `--privileged` or with the Docker socket bind-mounted considered a significant security risk?**
   <details><summary>Answer</summary>`--privileged` disables nearly all of Docker's isolation mechanisms (namespaces, cgroups limits, capability restrictions, seccomp/AppArmor) — the container gets near-full access to host devices and kernel capabilities, largely defeating the purpose of containerization. Bind-mounting the Docker socket (`/var/run/docker.sock`) gives the container's process the ability to talk to the Docker daemon AS IF IT WERE THE HOST — it can create new containers (including privileged ones) with arbitrary host filesystem mounts, effectively granting root access to the host from within the container.</details>

---

## 17. Interview Questions

1. **Q: Explain how Docker achieves isolation without a hypervisor, and what this means for performance compared to VMs.**
   **A:** Docker containers are regular Linux processes that the kernel gives RESTRICTED VIEWS of system resources via namespaces (PID namespace makes a container see only its own processes; NET namespace gives it its own network stack/interfaces; MNT namespace gives it its own filesystem view via the image's layers + OverlayFS; UTS gives it its own hostname; IPC isolates shared memory). Resource consumption is bounded via cgroups (CPU, memory, I/O limits enforced by the kernel scheduler/memory subsystem). Critically, ALL containers share the SAME HOST KERNEL — there's no guest OS, no hypervisor translating hardware calls. This means containers start in milliseconds (vs seconds/minutes for VMs), have near-native performance (no virtualization overhead for CPU/memory access), and are much more resource-efficient (no duplicated OS/kernel per container) — but the tradeoff is a SHARED kernel attack surface: a kernel-level vulnerability could potentially allow a container to affect the host or other containers, which is why capabilities, seccomp, AppArmor/SELinux (Module 13) provide additional layered defenses.

2. **Q: A container in production keeps getting OOM-killed. How do you investigate and what are your remediation options?**
   **A:** First confirm: `docker inspect <container> --format '{{.State.OOMKilled}}'` returns `true`, and exit code is 137. Check the configured limit: `docker inspect <container> --format '{{.HostConfig.Memory}}'`. Check actual usage trend leading up to the kill — `docker stats` for current snapshots, or better, historical metrics from a monitoring system (Prometheus/cAdvisor) showing memory growth over time. If memory grows steadily until the limit (memory leak pattern, Module 11/15's Node.js memory leak discussion) — the fix is in the APPLICATION (find and fix the leak; in Node.js, check for unbounded caches, event listener leaks, or large in-memory buffers). If memory usage is consistently near/at the limit even under normal load (limit too tight for legitimate usage) — increase the `--memory`/Kubernetes `resources.limits.memory` based on observed steady-state usage plus headroom. Also check if the application can be configured to respect memory limits itself (e.g., Node.js `--max-old-space-size` set BELOW the container limit, so Node's GC acts before the cgroup OOM killer fires — a "soft" limit that allows graceful degradation instead of a hard kill).

3. **Q: Walk through what happens, at the Linux level, when you run `docker run -p 8080:80 -d nginx`.**
   **A:** Docker (1) creates a new set of namespaces for the container (PID, NET, MNT, UTS, IPC), (2) sets up a virtual ethernet (veth) pair — one end inside the container's network namespace (becomes `eth0`), the other end attached to the `docker0` bridge on the host, (3) assigns the container an IP address from the bridge's subnet (e.g., 172.17.0.2), (4) creates a cgroup for the container with default (or specified) resource limits, (5) sets up the container's root filesystem using OverlayFS — merging the nginx image's read-only layers with a new read-write container layer, (6) for the `-p 8080:80` mapping, adds an `iptables` DNAT rule in the `nat` table: traffic to the host's port 8080 gets rewritten to the container's IP:80, (7) starts the nginx process as PID 1 within the new namespaces. The result: `curl localhost:8080` on the host hits the iptables DNAT rule, routes through `docker0` to the container's `eth0:80`, where nginx (PID 1 in its own PID namespace, but some higher PID on the host) handles the request.

4. **Q: Your team's Dockerfile produces a 1.2GB image for a simple Node.js API. How would you reduce this, and what tradeoffs might you encounter?**
   **A:** Steps, roughly in order of impact: (1) Switch the base image from `node:18` (Debian-based, ~1GB) to `node:18-alpine` (~150MB) — tradeoff: Alpine uses `musl` libc instead of `glibc`, which can occasionally cause compatibility issues with native Node modules compiled against glibc (may need to rebuild native deps in the Alpine build stage). (2) Use a MULTI-STAGE build — install devDependencies and build tools (TypeScript compiler, etc.) in a `builder` stage, then copy ONLY the compiled output and production `node_modules` (`npm ci --production` or `npm prune --production`) into a clean final stage — eliminates build tools and dev dependencies from the final image. (3) Add a `.dockerignore` excluding `node_modules`, `.git`, test files, documentation from the BUILD CONTEXT (doesn't directly reduce final image size but speeds up builds and avoids accidentally copying host `node_modules`). (4) Audit dependencies — remove unused packages (`npm prune`, `depcheck`). After these changes, a typical Node.js API image can often go from 1.2GB to under 150-200MB. The main tradeoff is Alpine compatibility for native modules, and ensuring the multi-stage `COPY --from=builder` correctly captures everything the runtime needs (sometimes native modules need to be rebuilt in the final stage if the builder/runtime base images differ).

5. **Q: How do Linux namespaces relate to Kubernetes Pods, where multiple containers can share certain namespaces?**
   **A:** By default, each Docker container gets its OWN full set of namespaces (isolated from other containers). Kubernetes Pods introduce the concept of containers within a pod SHARING certain namespaces — specifically, all containers in a pod share the NETWORK namespace (same IP address, can reach each other via `localhost`) and often the IPC namespace, while typically still having SEPARATE PID and MNT namespaces (each container has its own filesystem and process tree) unless `shareProcessNamespace: true` is set. Under the hood, Kubernetes implements this via a "pause" container (or equivalent) that creates and holds the SHARED namespaces (especially network), and the actual application containers in the pod are started joining that pause container's network namespace rather than creating their own — this is why containers in the same pod can communicate via `localhost:PORT` (sidecar pattern, e.g., a logging sidecar or service mesh proxy like Envoy sharing the network namespace with the main app container).

---

## 18. Advanced Topics

- **cgroup v2 (unified hierarchy)**: the modern cgroup interface (default on Ubuntu 22.04+, Amazon Linux 2023) — single hierarchy vs cgroup v1's separate hierarchies per resource type.
- **User namespaces and rootless Docker**: mapping container UID 0 to a non-root host UID — `dockerd --userns-remap` or rootless Docker daemon for additional isolation.
- **`runc` and the OCI runtime spec**: Docker delegates actual container creation to `runc`, which implements the Open Container Initiative spec — understanding this clarifies how Kubernetes (via `containerd`/CRI-O) runs containers without Docker itself.
- **BuildKit**: modern Docker build engine — better caching, parallel build stages, build secrets (`--secret` flag avoids baking secrets into layers).
- **Image scanning and SBOMs**: Trivy, Grype, `docker scout` — scanning images for known vulnerabilities as part of CI/CD (Module 19).
- **Network namespace manipulation**: `nsenter` to enter a container's network namespace from the host for advanced debugging.

---

## 19. Summary

- Containers are Linux PROCESSES isolated via namespaces (PID, NET, MNT, UTS, IPC, USER) and resource-limited via cgroups — no hypervisor, shared host kernel.
- OverlayFS implements Docker's layered image system — read-only image layers plus a read-write container layer, with copy-on-write semantics.
- Dockerfile layer ORDER directly affects build cache efficiency — dependencies before code.
- `--init`/`tini` and application-level SIGTERM handlers (Module 15) together solve the PID 1 signal-handling and zombie-reaping problems.
- Exit code 137 = SIGKILL — check `OOMKilled` to distinguish memory limit kills from `docker stop` timeouts.
- Container security (Module 13) builds directly on namespaces/cgroups: capabilities, read-only filesystems, non-root users, seccomp/AppArmor all add layers atop this foundation.

**Connects To:**
- **Kubernetes** → Pods sharing namespaces, `resources.requests`/`limits` mapping to cgroups, `securityContext` (Module 17).
- **AWS** → ECS/EKS run these same containers at scale on EC2 instances (Module 18).
- **CI/CD** → multi-stage builds and image scanning as pipeline steps (Module 19).
- **Production Ops** → `docker system prune`, resource limit tuning, OOM debugging (Module 20).

**Previous module:** [Module 15 — Linux for Node.js](../module-15-linux-for-nodejs/README.md) | **Next module:** [Module 17 — Linux for Kubernetes](../module-17-linux-for-kubernetes/README.md)

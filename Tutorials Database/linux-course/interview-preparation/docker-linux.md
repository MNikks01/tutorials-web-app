# Interview Questions: Docker + Linux

---

**1. "Containers are lightweight VMs" — is this statement accurate? Explain using Linux concepts.**

> Not accurate, though a common simplification. A VM virtualizes HARDWARE — each VM runs its own full kernel, drivers, and OS, managed by a hypervisor. A container is just a NORMAL LINUX PROCESS that the kernel makes appear isolated using NAMESPACES (separate views of PIDs, network interfaces, mounts, hostnames, etc.) and resource-limited using CGROUPS (CPU/memory/IO limits) — all containers on a host SHARE the SAME KERNEL. This is why containers start in milliseconds (no kernel boot) vs VMs taking tens of seconds, and why containers are much lighter on resources — but it also means a kernel-level vulnerability can potentially affect ALL containers on a host (whereas a VM escape is much harder), and you can't run a different KERNEL (e.g., Windows containers on a Linux host without special compatibility layers). (Module 16)

---

**2. A container exits immediately after `docker run` with no error message. How would you debug this?**

> ```bash
> docker run myimage
> # Exits immediately
>
> docker ps -a   # find the container, note its exit code
> docker logs <container-id>   # check for application output/errors
>
> docker inspect <container-id> --format '{{.State.ExitCode}}'
> ```
> Common causes by exit code (Module 16): **exit code 0** — the container's main process completed successfully and exited normally; if this is a long-running service (e.g., a web server), check the Dockerfile's `CMD`/`ENTRYPOINT` — it might be running a command that finishes immediately rather than a server that blocks (e.g., `CMD ["npm", "run", "build"]` instead of `CMD ["npm", "start"]`). **Exit code 1 (or other non-zero)** — application error; `docker logs` should show a stack trace. **Exit code 127** — "command not found" — the `CMD`/`ENTRYPOINT` references a binary that doesn't exist in the image (common with Alpine-based images missing expected shell utilities). **Exit code 137** — `SIGKILL`, often OOM — check `docker inspect` for `OOMKilled: true` and consider memory limits.

---

**3. Explain Docker's UnionFS/OverlayFS layering and why `COPY package*.json ./` followed by `RUN npm install` BEFORE `COPY . .` improves build performance.**

> Docker images are composed of READ-ONLY LAYERS, each corresponding to a Dockerfile instruction, stacked using OverlayFS (Module 16). When rebuilding an image, Docker uses a CACHE — if a layer's instruction and its inputs are UNCHANGED from a previous build, Docker reuses the cached layer instead of re-executing it. Layers are invalidated SEQUENTIALLY: once one layer changes, ALL SUBSEQUENT layers must be rebuilt too. By copying ONLY `package*.json` and running `npm install` BEFORE copying the rest of the application code, the (often slow) `npm install` layer is cached and REUSED across builds where only application code (not dependencies) changed — `COPY . .` (which changes on every code edit) comes AFTER, so only that layer (and subsequent ones) get invalidated, while the expensive dependency-installation layer is skipped. Reversing the order (`COPY . .` then `npm install`) means ANY code change invalidates the dependency installation layer too, forcing a full `npm install` on every build.

---

**4. What are Linux capabilities, and how do they relate to the `--cap-drop`/`--cap-add` flags in `docker run`?**

> Traditionally, Linux had a binary distinction: a process is either run by `root` (UID 0, with UNRESTRICTED privileges) or a non-root user (with restricted privileges). CAPABILITIES break root's privileges into ~40 distinct units — e.g., `CAP_NET_BIND_SERVICE` (bind to ports < 1024), `CAP_SYS_ADMIN` (a broad set of administrative operations), `CAP_CHOWN` (change file ownership) — allowing a process to have JUST the specific privileged operations it needs WITHOUT full root. Docker containers run with a REDUCED default capability set (not ALL of root's capabilities, even if the container's process is UID 0) — `--cap-drop=ALL --cap-add=NET_BIND_SERVICE` (Module 13/16) follows the principle of least privilege: drop everything, then add back ONLY what's specifically needed (e.g., a web server needing to bind to port 80 inside the container, which requires `CAP_NET_BIND_SERVICE` for non-root users, OR running as root within the container but with capabilities otherwise minimized).

---

**5. How does Docker implement networking such that a container can have its own IP address and `localhost`, separate from the host?**

> Docker uses Linux NETWORK NAMESPACES (Module 16) — each container gets its own network namespace with its own loopback interface (`localhost`/127.0.0.1, isolated from the host's), its own routing table, and its own network interfaces. For the default BRIDGE network, Docker creates a virtual ethernet (veth) PAIR for each container — one end inside the container's namespace (appears as `eth0`), the other end attached to a virtual bridge (`docker0`) on the HOST. The bridge acts like a virtual switch connecting all containers' veth pairs (and the host). For PORT PUBLISHING (`-p 8080:80`), Docker configures `iptables` DNAT (Destination NAT) rules on the host that redirect traffic arriving on the host's port 8080 to the container's IP:80 via the bridge. This is why `docker inspect` shows each container with its OWN IP address (typically in the `172.17.0.0/16` range for the default bridge), and why containers can reach each other via these IPs (or via Docker's embedded DNS using container/service names on user-defined networks).

---

**6. A container running a Node.js app shows high memory usage in `docker stats` and was eventually killed. How do you confirm it was OOM-killed (vs crashed for another reason), and what are your options to fix it?**

> ```bash
> docker inspect <container-id> --format '{{.State.OOMKilled}} {{.State.ExitCode}}'
> # true 137 confirms OOM kill
>
> dmesg | grep -i "killed process"   # kernel log of the OOM killer's action (Module 11)
> ```
> Confirmed OOM-killed (`OOMKilled: true`, exit code 137 = 128 + SIGKILL's signal number 9). Options: (1) INCREASE the memory limit (`--memory=512m` or higher) if the workload genuinely needs more memory than allocated. (2) INVESTIGATE for a memory leak — use `docker stats` over time to see if memory grows UNBOUNDED (leak) vs plateaus at a higher-than-expected but STABLE level (just needs more memory). For Node.js specifically, check if `--max-old-space-size` is set appropriately relative to the container's memory limit — Node's default heap size assumptions may not account for a constrained container, leading to the OS killing the process before Node's own garbage collector/heap limits kick in. (3) For a genuine leak, profile the application (heap snapshots) to find the source — increasing the memory limit only delays the eventual OOM kill. (Module 11, Module 16)

---

**7. Explain the difference between a Docker volume, a bind mount, and `tmpfs` mount. When would you use each in production?**

> A NAMED VOLUME is storage MANAGED BY DOCKER, stored under Docker's data directory (`/var/lib/docker/volumes/`), with a lifecycle independent of any container — ideal for PERSISTENT DATA like a database's files (Module 14/16), since it survives container removal and can be backed up/migrated more predictably. A BIND MOUNT maps a SPECIFIC HOST PATH directly into the container — useful in DEVELOPMENT (mounting source code for live-reload) but in production can create tight coupling to the host's filesystem layout and bypasses some of Docker's storage management. A `tmpfs` MOUNT is stored in MEMORY (RAM) only, never written to disk — useful for TEMPORARY, SENSITIVE data (e.g., decrypted secrets used briefly during startup) that should never persist or be swapped to disk. In production: named volumes for databases/persistent app data, bind mounts sparingly (e.g., mounting a read-only configuration file), `tmpfs` for ephemeral sensitive data.

---

**8. How would you reduce a Node.js Docker image from 1.2GB down significantly, and what's the theoretical minimum you could approach?**

> Steps (Module 16): (1) Switch the base image from `node:18` (full Debian-based, ~1GB+) to `node:18-alpine` (Alpine Linux based, ~150-200MB) — Alpine uses `musl libc` and BusyBox, dramatically smaller. (2) Use a MULTI-STAGE BUILD — install dev dependencies and build tools (TypeScript compiler, etc.) in a `build` stage, then copy ONLY the production artifacts (`dist/`, `node_modules` after `npm ci --production`) into a clean final stage — avoids shipping build tools/dev dependencies in the final image. (3) Use `.dockerignore` to exclude `node_modules`, `.git`, test files, documentation from the build context. (4) Run `npm ci --production` (or `npm prune --production`) to exclude `devDependencies`. (5) Consider `node:18-slim` (Debian-based but minimal) if Alpine's `musl libc` causes compatibility issues with native dependencies (some npm packages with native bindings expect glibc). The theoretical minimum approaches the size of `node` binary + your app code + production `node_modules` — often achievable in the 100-250MB range for a typical Express app, vs 1.2GB+ for an unoptimized `node:18` + full `node_modules` (including devDependencies) + unnecessary build artifacts.

---

**9. What does `docker exec -it container_name bash` do, internally, in terms of namespaces?**

> `docker exec` creates a NEW PROCESS that JOINS the EXISTING namespaces of the target container's PID 1 — specifically, it uses `setns()` to enter the container's PID, network, mount, UTS, and IPC namespaces (the same namespaces the container's main process is running in), then executes `bash` within that joined-namespace context. This is why, once inside, `ps aux` shows only the container's processes (PID namespace), `ip addr` shows the container's network interfaces (network namespace), and the filesystem looks like the container's filesystem (mount namespace) — but the `bash` process itself is a SEPARATE process from the container's PID 1, visible in `ps aux` ON THE HOST as a normal process with its OWN PID in the host's PID namespace (and a different, namespaced PID — likely 1 or low number — when viewed FROM INSIDE the container). The `-it` flags allocate an interactive PSEUDO-TTY and keep STDIN open. (Module 16)

---

**10. How do Kubernetes Pods relate to Docker's namespace model — specifically, how do containers in the same Pod share a network namespace?**

> Each Kubernetes Pod gets its OWN network namespace, created and held open by a special "pause" (or "infra") container that does essentially nothing except hold the namespace open for the Pod's lifetime. ALL OTHER containers in the Pod are started with their network namespace set to JOIN the pause container's namespace (conceptually similar to `docker run --net=container:pause_container_id`) — meaning all containers in a Pod share the SAME IP address, port space (two containers in a pod CANNOT both bind to the same port), and `localhost` (one container can reach a service on another container in the same Pod via `127.0.0.1:PORT`). This is the technical mechanism behind the common Kubernetes pattern of "sidecar" containers (e.g., a logging agent or service mesh proxy) communicating with the main application container via `localhost`. PID namespaces, by contrast, are typically NOT shared between containers in a Pod by default (each container has its own PID namespace, PID 1 within its own container) unless `shareProcessNamespace: true` is set in the Pod spec. (Module 16, Module 17)

# Module 03 — Docker Architecture & Internals

## Folder Structure

```
module-03-docker-architecture/
├── README.md
└── labs/
    ├── lab-01-beginner.md
    ├── lab-02-intermediate.md
    └── lab-03-advanced.md
```

---

## 1. Introduction

This is the most important module in the entire course. If Module 01 was "why containers," this module is "**how**, exactly, mechanically, at the kernel level." We will trace `docker run nginx` from the moment you press Enter to the moment `nginx` is running as an isolated process — covering the Docker Engine, `containerd`, `runc`, OCI specs, namespaces, cgroups, and union filesystems (OverlayFS).

By the end, you should be able to draw this entire chain from memory and explain each box.

---

## 2. Why This Topic Exists

Every layer in this stack exists because of a specific historical/engineering need:

- **Docker Engine / dockerd**: needed a high-level API + CLI for developers (build, run, network, volume management)
- **containerd**: Docker split out the "container lifecycle management" piece so it could be reused by other systems (Kubernetes uses containerd directly via CRI, without needing all of `dockerd`)
- **runc**: needed a minimal, standardized tool that does ONE thing — create a container per the OCI spec, using namespaces/cgroups
- **OCI (Open Container Initiative)**: needed a vendor-neutral standard so that an image built by Docker could run under `containerd`, `CRI-O`, `Podman`, etc., without lock-in

This layering is a textbook example of the Unix philosophy: small, composable tools, each replaceable.

---

## 3. Problem It Solves

Before this layered architecture existed (early Docker, ~2013-2014):

- Docker was a **monolithic binary** that did everything: CLI, API, image management, container runtime, networking
- This made it hard for other projects (like Kubernetes) to reuse just the "run a container" piece without depending on all of Docker
- There was no standard image/runtime format — an image built for Docker might not run on another tool

The solution: **decompose** the monolith into layers, and **standardize** the interfaces (OCI Image Spec, OCI Runtime Spec) so any compliant tool can produce/consume images and run containers.

---

## 4. The Full Architecture

```mermaid
graph TB
    User[("You: docker run nginx")] --> CLI[Docker CLI]
    CLI -->|"REST API call<br/>via /var/run/docker.sock"| Dockerd[Docker Daemon - dockerd]
    Dockerd -->|gRPC| Containerd[containerd]
    Containerd -->|spawns per container| ContainerdShim["containerd-shim-runc-v2"]
    ContainerdShim -->|"creates container<br/>per OCI Runtime Spec"| Runc[runc]
    Runc -->|"clone() with namespace flags<br/>+ cgroup setup<br/>+ pivot_root"| Kernel[Linux Kernel]
    Kernel --> Process["nginx process<br/>(PID 1 inside container)"]
    Dockerd <-->|pull image layers| Registry[(Image Registry)]
    Dockerd --> Storage["Local Storage Driver<br/>(overlay2)"]
    Storage --> Layers["Image Layers<br/>(read-only) +<br/>Container Layer (writable)"]
```

### Component Responsibilities

| Component | Responsibility | Runs as |
|---|---|---|
| **Docker CLI** | Translates your commands into REST API calls | A short-lived process (the `docker` binary you run) |
| **dockerd (Docker Daemon)** | Image management, networking, volumes, build, exposes REST API | Long-running system service |
| **containerd** | Container lifecycle (create/start/stop/delete), image pull/push, storage | Long-running system service (separate from dockerd since ~2017) |
| **containerd-shim** | One per running container; allows containerd to restart without killing containers; reports exit status | One process per container |
| **runc** | OCI-compliant low-level runtime; actually creates namespaces, cgroups, and execs the process | Short-lived (exits after creating the container) |
| **Linux Kernel** | Provides namespaces, cgroups, OverlayFS, networking primitives | The OS kernel itself |

> **Why a shim per container?** If `dockerd` or `containerd` crashes or is upgraded, containers managed via shims keep running — the shim is the direct parent of the container process and survives daemon restarts. This is critical for **zero-downtime Docker upgrades** in production.

---

## 5. Step-by-Step: What *Exactly* Happens When You Run `docker run nginx`

Let's trace this command in detail, assuming the `nginx` image is **not** yet present locally.

```mermaid
sequenceDiagram
    participant U as User
    participant CLI as Docker CLI
    participant D as dockerd
    participant C as containerd
    participant S as containerd-shim
    participant R as runc
    participant K as Linux Kernel
    participant Reg as Registry (Docker Hub)

    U->>CLI: docker run nginx
    CLI->>D: POST /containers/create (REST API)
    D->>D: Check local image store for "nginx:latest"
    D->>Reg: Image not found locally - pull manifest
    Reg-->>D: Manifest + layer digests
    D->>Reg: Pull each layer (gzip tarballs)
    Reg-->>D: Layer blobs
    D->>D: Extract layers via storage driver (overlay2)
    D->>C: Create container (gRPC)
    C->>S: Spawn containerd-shim-runc-v2
    S->>R: runc create (OCI bundle: config.json + rootfs)
    R->>K: clone() with CLONE_NEWPID, CLONE_NEWNET, CLONE_NEWNS, etc.
    R->>K: Set up cgroups (cpu, memory limits)
    R->>K: pivot_root to merged OverlayFS rootfs
    R->>K: exec() the container's entrypoint (nginx)
    K-->>S: Process running, PID reported
    S-->>C: Container started
    C-->>D: Status: running
    D-->>CLI: Container ID
    CLI-->>U: Prints container ID
```

### Detailed Breakdown of Each Step

1. **CLI → dockerd**: The `docker` CLI sends an HTTP request to `dockerd`'s REST API (`POST /containers/create`, then `POST /containers/{id}/start`) over the Unix socket `/var/run/docker.sock`.

2. **Image resolution**: `dockerd` checks its local image store. If `nginx:latest` isn't cached, it contacts Docker Hub's registry API:
   - First fetches the **image manifest** (JSON describing the layers and config)
   - Then fetches each **layer blob** (compressed tarballs, identified by SHA256 digest)
   - Layers are downloaded in parallel and decompressed

3. **Layer extraction**: Each layer is extracted onto disk using the configured **storage driver** (default: `overlay2`). Layers are stored as directories under `/var/lib/docker/overlay2/<layer-id>/diff`.

4. **Handoff to containerd**: `dockerd` calls `containerd` via gRPC to create the container. `containerd` is responsible for the container's runtime lifecycle from this point.

5. **Shim spawned**: `containerd` spawns a `containerd-shim-runc-v2` process — this becomes the direct parent of the container process. This decouples the container's lifetime from `containerd`'s/`dockerd`'s lifetime.

6. **OCI bundle prepared**: The shim invokes `runc create`, passing an **OCI bundle** — a directory containing:
   - `config.json`: the OCI Runtime Spec describing namespaces, cgroups, mounts, capabilities, the entrypoint command, environment variables, etc.
   - `rootfs/`: the merged filesystem (via OverlayFS) combining all image layers + a new writable layer

7. **`runc` does the kernel work**:
   - Calls `clone()` (or `unshare()` + `fork()`) with flags like `CLONE_NEWPID`, `CLONE_NEWNET`, `CLONE_NEWNS` (mount), `CLONE_NEWUTS`, `CLONE_NEWIPC`, and optionally `CLONE_NEWUSER` — creating new namespaces for the process
   - Writes to `/sys/fs/cgroup/.../cgroup.procs` and sets limits in `cpu.max`, `memory.max`, etc., based on `--cpus`/`--memory` flags
   - Calls `pivot_root()` (or `chroot()` in older setups) to make the OverlayFS merged directory the new `/` for the process
   - Sets up the network namespace: creates a `veth` pair, attaches one end to the Docker bridge (`docker0`), moves the other end into the container's network namespace, assigns an IP
   - Finally calls `execve()` to replace itself with the container's entrypoint process (`nginx -g "daemon off;"`), which becomes **PID 1** inside the new PID namespace

8. **Reporting back**: The shim reports the running process's status back through `containerd` to `dockerd`, which returns the container ID to the CLI.

**Total elapsed time (with image cached): tens of milliseconds.** This is the magic — all of this kernel-level setup is so fast it feels instantaneous.

---

## 6. Linux Concepts Behind Docker — Deep Dive

### 6.1 Namespaces

Namespaces give a process a private *view* of a global resource. Linux has 8 namespace types; Docker uses these primarily:

| Namespace | Isolates | Without it... | Docker flag/behavior |
|---|---|---|---|
| **PID** | Process IDs | Container could see/kill all host processes | Default — container's first process is PID 1 inside |
| **NET** | Network interfaces, routing tables, ports | Container would share host's network stack/ports | Default; `--network host` disables this |
| **MNT** | Filesystem mount points | Container would see host's entire filesystem | Default — root filesystem is the image |
| **UTS** | Hostname, domain name | Container would share host's hostname | Default; `--hostname` sets it |
| **IPC** | Shared memory, semaphores, message queues | Containers could interfere via shared memory | Default; `--ipc host` disables |
| **USER** | User/group ID mappings | Root in container = root on host | Optional (`--userns-remap`), increasingly default in hardened setups |
| **CGROUP** | View of cgroup hierarchy | Container could see host's full cgroup tree | Default in modern Docker |

```mermaid
graph TB
    subgraph "Host Namespace"
        HostPID["PID 1: systemd<br/>PID 1234: dockerd<br/>PID 5678: containerd-shim"]
    end
    subgraph "Container PID Namespace"
        ContPID["PID 1: nginx (master)<br/>PID 7: nginx (worker)"]
    end
    HostPID -.->|"PID 5678 in host<br/>= PID 1 in container"| ContPID
```

The same physical process has **two PIDs**: one in the host's PID namespace (e.g., 5678) and one in the container's PID namespace (1). `ps aux` on the host shows 5678; `docker exec ... ps aux` shows 1.

### 6.2 cgroups (Control Groups)

cgroups **limit, account for, and isolate** resource usage (CPU, memory, disk I/O, network) of a group of processes.

| Resource | cgroup controller | Docker flag |
|---|---|---|
| CPU | `cpu`, `cpuset` | `--cpus`, `--cpuset-cpus`, `--cpu-shares` |
| Memory | `memory` | `--memory`, `--memory-swap` |
| Block I/O | `io` (blkio in v1) | `--device-read-bps`, `--device-write-bps` |
| PIDs | `pids` | `--pids-limit` |

Example: `docker run --memory=512m --cpus=1.5 myapp` creates a cgroup with `memory.max=536870912` and `cpu.max=150000 100000` (150ms per 100ms period = 1.5 CPUs), and adds the container's process(es) to it.

**What happens when memory limit is exceeded?** The kernel's OOM (Out Of Memory) killer triggers **inside the cgroup** — it kills a process in that cgroup (often the main process), and the container exits with code 137 (128 + SIGKILL's signal number 9).

### 6.3 Union/Layered Filesystems & OverlayFS

Docker images are made of **layers** — each a diff (added/changed/deleted files) relative to the layer below. OverlayFS merges multiple directories into a single unified view.

```mermaid
graph TB
    subgraph "OverlayFS Mount (merged view = container's /)"
        Merged["/var/lib/docker/overlay2/<id>/merged"]
    end
    Merged --> Upper["upperdir (writable)<br/>Container's own changes"]
    Merged --> Lower3["lowerdir 3 (read-only)<br/>Image Layer: COPY app code"]
    Merged --> Lower2["lowerdir 2 (read-only)<br/>Image Layer: RUN npm install"]
    Merged --> Lower1["lowerdir 1 (read-only)<br/>Image Layer: FROM node:18-alpine base"]
```

Key OverlayFS directories:

- **`lowerdir`**: one or more read-only layers (the image layers, stacked bottom to top)
- **`upperdir`**: the container's writable layer — all writes during the container's life go here
- **`workdir`**: internal directory OverlayFS uses for atomic operations
- **`merged`**: the unified view presented to the container as `/`

**Copy-on-Write (CoW)**: If a container modifies a file that exists in a lower (read-only) layer, OverlayFS copies that file up to `upperdir` first, then applies the modification there. The original file in the image layer is untouched — meaning **multiple containers from the same image share the same read-only layers** on disk, each only paying disk cost for their own *changes*.

This is why:
- Starting a new container from an existing image is nearly instant (no copying of the whole image)
- Many containers from the same image use very little extra disk space individually
- Deleting a file in a container doesn't free space in the image layer — it adds a "whiteout" file marking it as deleted in the upper layer

### 6.4 OCI Standards

The **Open Container Initiative** (under the Linux Foundation) defines two key specs:

1. **OCI Image Spec**: defines the format of container images — manifest (JSON listing layers + config), layer format (gzip tarballs), config (entrypoint, env, etc.). This is what allows `docker build` output to run under `containerd`, `Podman`, `CRI-O`, etc.

2. **OCI Runtime Spec**: defines `config.json` — the format describing how to run a container (namespaces, mounts, cgroups, capabilities, process to exec). `runc` is the **reference implementation** of this spec. Other implementations exist: `crun` (faster, written in C), `gVisor`'s `runsc`, `kata-runtime`.

```mermaid
graph LR
    DockerBuild[docker build] -->|produces| OCIImage["OCI Image<br/>(manifest + layers + config)"]
    OCIImage -->|pushed to| AnyRegistry["Any OCI-compliant Registry<br/>(Docker Hub, ECR, GHCR, Harbor)"]
    AnyRegistry -->|pulled by| AnyRuntime["Any OCI-compliant Runtime<br/>(containerd, CRI-O, Podman)"]
    AnyRuntime -->|generates| OCIBundle["OCI Bundle<br/>(config.json + rootfs)"]
    OCIBundle -->|consumed by| AnyLowLevel["Any OCI Runtime<br/>(runc, crun, gVisor, Kata)"]
```

---

## 7. Real-World Use Cases

- **Kubernetes** uses `containerd` (or `CRI-O`) directly via the **Container Runtime Interface (CRI)** — it doesn't need `dockerd` at all. This is why "Docker support deprecated in Kubernetes" (2022) wasn't actually a big deal — the underlying `containerd`/`runc` stack is the same.
- **AWS Fargate** uses Firecracker microVMs, each running a minimal kernel + `containerd`, for stronger isolation between tenants while still using OCI images.
- **GitHub Actions / GitLab CI runners** use `containerd`-based runtimes to spin up job containers extremely quickly.

---

## 8. Production Use Cases

- **Zero-downtime daemon upgrades**: because `containerd-shim` is the direct parent of container processes, you can restart `dockerd`/`containerd` for upgrades without killing running containers.
- **Resource isolation on shared hosts**: production hosts running many containers rely on cgroups to prevent a single noisy-neighbor container from starving others — critical when running cost-optimized, densely-packed EC2 instances.
- **Storage driver choice matters**: `overlay2` is standard on modern kernels; older systems might use `aufs`, `devicemapper`, or `btrfs`. Choosing the right driver affects performance, especially for write-heavy workloads (e.g., databases — which is why DBs should use volumes, not the writable layer; see Module 07).

---

## 9. Common Mistakes

1. **Believing containers are "fast VMs"** — they're processes; the speed comes from skipping kernel boot entirely.
2. **Not understanding why container exit code 137 happens** — it's almost always an OOM kill (cgroup memory limit exceeded), not an application bug.
3. **Writing large amounts of data to the container's writable layer** — OverlayFS CoW makes this slower than native filesystem writes and bloats `/var/lib/docker`. Use volumes.
4. **Assuming `docker run --privileged` is needed for "performance"** — it's almost never needed and disables most of the security isolation described here.
5. **Confusing `containerd` with `dockerd`** in interviews — know that `containerd` is a CNCF graduated project usable independently of Docker.

---

## 10. Best Practices

- Use `overlay2` storage driver (default on modern Linux + Docker)
- Set explicit `--memory` and `--cpus` limits in production to leverage cgroups properly
- Avoid writing application data to the container's writable layer — use volumes
- Understand exit codes: 0 (success), 1 (general error), 137 (SIGKILL/OOM), 143 (SIGTERM)
- Monitor cgroup memory/CPU usage with `docker stats` (Module 17)

---

## 11. Security Considerations

- **Namespaces are not a complete security boundary** — the kernel is shared, so kernel CVEs can potentially allow container escape
- **USER namespace remapping** (`--userns-remap`) maps container root to an unprivileged host user — strongly recommended for multi-tenant hosts
- **Seccomp profiles** restrict which syscalls a container can make (Docker applies a default seccomp profile blocking ~44 dangerous syscalls)
- **AppArmor/SELinux** add mandatory access control on top of namespaces
- **Capabilities**: Docker drops most Linux capabilities by default (e.g., `CAP_SYS_ADMIN`, `CAP_NET_ADMIN`) — never add them back unless absolutely required
- We dedicate all of Module 15 to this topic

---

## 12. Hands-On Labs

- [`labs/lab-01-beginner.md`](./labs/lab-01-beginner.md) — Observe namespaces and cgroups created by a running container
- [`labs/lab-02-intermediate.md`](./labs/lab-02-intermediate.md) — Inspect OverlayFS layers on disk directly
- [`labs/lab-03-advanced.md`](./labs/lab-03-advanced.md) — Trigger and analyze an OOM kill (exit code 137) and trace it via cgroups

---

## 13. Assignments

1. Draw (Mermaid or paper) the full chain from `docker run` to the kernel, labeling each component and the protocol/mechanism connecting them (REST, gRPC, OCI bundle, syscalls).
2. Run a container with `--memory=50m` and intentionally make it consume more memory than that (e.g., a small Node script that allocates large arrays). Observe `docker inspect` for the `OOMKilled` field and the exit code.
3. Find the `overlay2` directory for a running container on your system (`docker inspect <id> | grep -A5 GraphDriver`) and explore `diff`, `merged`, `lower`, `work` directories.
4. Explain why Kubernetes doesn't need `dockerd` even though it can run images built by `docker build`.

---

## 14. Interview Questions

**Q1: Walk me through what happens when you run `docker run nginx`.**
> (Expected to reproduce the full chain from Section 5: CLI → dockerd REST API → image pull if needed → containerd via gRPC → containerd-shim spawned → runc create with OCI bundle → kernel clone() with namespace flags → cgroup setup → pivot_root to OverlayFS merged dir → execve of nginx as PID 1.)

**Q2: What is the role of `containerd` vs `runc`?**
> `containerd` manages the container lifecycle (create, start, stop, image pull/push, storage) and is a long-running daemon. `runc` is a low-level, short-lived CLI tool that does the actual OS-level work of creating namespaces/cgroups and executing the container process per the OCI Runtime Spec, then exits.

**Q3: What's the difference between a Docker image layer and the container's writable layer?**
> Image layers are read-only and shared across all containers created from that image. The writable (container) layer is unique per container, created on top via OverlayFS, and holds all runtime changes (new/modified/deleted files). It's discarded when the container is removed (unless committed to a new image).

**Q4: A container exits with code 137. What does that mean and how do you investigate?**
> 137 = 128 + 9 (SIGKILL). Almost always indicates the container was killed by the kernel's OOM killer because it exceeded its cgroup memory limit. Investigate with `docker inspect <id>` (`State.OOMKilled: true`), check `--memory` limits, and review the app's memory usage with `docker stats` or in-app profiling.

**Q5: What are Linux namespaces and which ones does Docker use by default?**
> Namespaces give a process an isolated view of a global kernel resource. Docker uses PID, NET, MNT, UTS, IPC, and CGROUP namespaces by default; USER namespace isolation is optional but recommended for security.

**Q6: How does Copy-on-Write work with OverlayFS, and why does it matter for performance?**
> When a container modifies a file from a read-only lower layer, OverlayFS copies the file to the writable upper layer first ("copy-up"), then modifies the copy. This means many containers can share the same base image layers on disk, but write-heavy workloads (especially on large files) incur copy-up overhead — which is why databases should use volumes that bypass OverlayFS entirely.

---

## 15. Advanced Concepts

- **gVisor (`runsc`)**: an alternative OCI runtime that intercepts syscalls in userspace, providing a stronger security boundary at some performance cost
- **Kata Containers**: runs each "container" inside a lightweight VM, presenting an OCI-compatible interface — used where VM-level isolation is required but container UX is desired
- **CRI (Container Runtime Interface)**: the gRPC API Kubernetes' kubelet uses to talk to container runtimes (containerd, CRI-O) without depending on Docker
- **Rootless containers**: running the entire chain (dockerd/containerd/runc) without root, using user namespaces + `slirp4netns`/`rootlesskit` for networking
- **CRIU**: Checkpoint/Restore In Userspace — can freeze a running container's full state (memory, open files, namespaces) to disk and restore it later, even on a different host

---

## 16. Summary

- Docker's architecture is a layered, decomposed system: CLI → dockerd → containerd → shim → runc → kernel
- `runc` does the actual work: `clone()` for namespaces, cgroup configuration, `pivot_root` for the filesystem, `execve` for the process
- Namespaces isolate *views*; cgroups limit *resources*; OverlayFS provides the *layered, copy-on-write filesystem*
- OCI standards (Image Spec + Runtime Spec) ensure interoperability across the entire ecosystem (Docker, Kubernetes, Podman, etc.)
- This architecture is *the* foundation for everything that follows — especially security (Module 15) and Kubernetes (Module 20)

**Next:** [Module 04 — Images](../module-04-images/README.md) — deep dive into image layers, manifests, and the `docker images`/`pull`/`push`/`tag` command family.

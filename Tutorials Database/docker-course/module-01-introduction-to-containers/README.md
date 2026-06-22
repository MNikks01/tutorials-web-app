# Module 01 — Introduction to Containers

## Folder Structure

```
module-01-introduction-to-containers/
├── README.md          ← this file (main module content)
└── labs/
    ├── lab-01-beginner.md
    ├── lab-02-intermediate.md
    └── lab-03-advanced.md
```

---

## 1. Introduction

Before touching a single Docker command, you need to understand the *problem space* containers were built to solve. Most Docker tutorials start with `docker run hello-world` and skip straight to syntax. We're doing the opposite: we start with **why containers exist at all**, because that "why" is exactly what gets asked in DevOps interviews and is what separates someone who can run `docker-compose up` from someone who can *design* a containerized system.

By the end of this module, you'll understand containers the way a Linux kernel engineer or a Platform Engineer does — not as "lightweight VMs" (a useful lie for beginners), but as **isolated Linux processes**.

---

## 2. Why This Topic Exists

Think back to your MERN projects. You build an app on your laptop:

- Node 18.17, npm 9
- MongoDB 6.0 running locally
- Some `.env` file with local config
- Maybe Redis for sessions
- OS: macOS or Windows

Then you hand it off — to a teammate, to a staging server, to production. And it breaks.

```
"Works on my machine" — every developer, ever
```

Why does this happen?

- Different OS (Windows vs Linux)
- Different Node versions (`nvm` drift)
- Different system libraries (OpenSSL versions, glibc vs musl)
- Different environment variables
- Different MongoDB versions with different default behaviors
- Missing native dependencies (`node-gyp` build tools, Python, etc.)

Containers exist because **the industry needed a way to package an application with everything it needs to run — code, runtime, system tools, libraries, settings — into a single unit that behaves identically everywhere**: your laptop, a teammate's laptop, a CI runner, a staging server, and a production Kubernetes cluster.

---

## 3. The Problem(s) Containers Solve

### 3.1 The "Works on My Machine" Problem

Containers package the **entire runtime environment**, not just code. If your Node app runs in a container on your Mac, the *exact same image* runs identically on a Linux server, because it's literally the same filesystem and dependency tree — only the kernel is shared.

### 3.2 The "Dependency Hell" Problem

Before containers, running multiple apps on one server meant fighting over shared dependencies:

- App A needs Python 2.7, App B needs Python 3.11
- App A needs OpenSSL 1.0, App B needs OpenSSL 3.0
- App A needs Node 14, App B needs Node 20

Containers give each application **its own isolated filesystem and dependency tree**, while still sharing the same physical machine and kernel.

### 3.3 The "Slow, Heavy VMs" Problem

Before containers, the standard isolation tool was the **Virtual Machine (VM)**. A VM virtualizes an entire computer — including its own kernel — via a hypervisor (VMware, VirtualBox, KVM, Hyper-V).

Problems with VMs for app deployment:

- Each VM needs its own OS (gigabytes of disk, dedicated RAM)
- Booting a VM takes **30 seconds to minutes**
- Running 50 microservices = 50 full operating systems
- Heavy resource overhead = expensive in the cloud (you pay per VM)

### 3.4 The "Inconsistent Environments Across Teams" Problem

In a typical company:

- Dev team uses macOS
- QA uses a VM with Ubuntu 20.04
- Ops uses CentOS in production
- CI uses Docker-based runners

Without containers, "the same app" is actually four subtly different deployments. Containers make the artifact (the image) the **single source of truth**.

### 3.5 The "Slow Onboarding" Problem

New engineer joins your team. Without containers:

> Install Node 18, install MongoDB, install Redis, set up `.env`, install build tools, configure local DNS, hope nothing conflicts with what's already installed...

With containers:

```bash
git clone repo
docker compose up
```

Done. This is a huge part of why companies adopted Docker so fast — it's a **massive operational efficiency win**, not just a technical nicety.

---

## 4. Internal Architecture: VMs vs Containers

This is the single most important diagram in this entire course. Internalize it.

```mermaid
graph TB
    subgraph "Virtual Machine Architecture"
        direction TB
        HW1[Physical Hardware]
        HV[Hypervisor - e.g. VMware/KVM]
        HW1 --> HV
        HV --> VM1["VM 1<br/>Guest OS (Linux)<br/>+ Libraries<br/>+ App A"]
        HV --> VM2["VM 2<br/>Guest OS (Windows)<br/>+ Libraries<br/>+ App B"]
        HV --> VM3["VM 3<br/>Guest OS (Linux)<br/>+ Libraries<br/>+ App C"]
    end
```

```mermaid
graph TB
    subgraph "Container Architecture"
        direction TB
        HW2[Physical Hardware]
        HOS[Host OS - Linux Kernel]
        DE[Docker Engine / Container Runtime]
        HW2 --> HOS
        HOS --> DE
        DE --> C1["Container 1<br/>Libraries + App A<br/>(uses Host Kernel)"]
        DE --> C2["Container 2<br/>Libraries + App B<br/>(uses Host Kernel)"]
        DE --> C3["Container 3<br/>Libraries + App C<br/>(uses Host Kernel)"]
    end
```

### The Key Insight

| Aspect | Virtual Machine | Container |
|---|---|---|
| What's virtualized | Entire hardware (via hypervisor) | Operating system processes (via kernel features) |
| Kernel | Each VM has its own kernel | All containers **share the host's kernel** |
| Boot time | Seconds to minutes (boots a full OS) | Milliseconds (just starts a process) |
| Size | Gigabytes (full OS image) | Megabytes to low gigabytes (app + deps only) |
| Isolation strength | Very strong (hardware-level) | Process-level (namespaces + cgroups) |
| Density | Tens of VMs per host | Hundreds to thousands of containers per host |
| Portability | OS-image-dependent | Highly portable (same image runs anywhere with compatible kernel) |

**A container is NOT a lightweight VM.** A container is a **regular Linux process** that the kernel has been told to:

1. See a restricted view of the filesystem (its own root filesystem via `chroot`/`pivot_root`)
2. See a restricted view of processes, network interfaces, hostnames, users (via **namespaces**)
3. Be limited in CPU/memory/IO usage (via **cgroups**)

That's it. No hypervisor. No second kernel. Just a process with walls built around it using features that have existed in the Linux kernel since the early-to-mid 2000s (and significantly matured by 2008 with cgroups).

We'll go *very* deep on namespaces and cgroups in Module 03.

---

## 5. A Brief, Useful History

| Year | Milestone |
|---|---|
| 1979 | `chroot` introduced in Unix — first filesystem isolation primitive |
| 2000 | FreeBSD Jails — early OS-level virtualization |
| 2001 | Linux VServer |
| 2006 | Google starts work on what becomes **cgroups** (control groups) |
| 2008 | **LXC (Linux Containers)** released — combines namespaces + cgroups |
| 2013 | **Docker** released — built on top of LXC initially, then `libcontainer` |
| 2015 | **OCI (Open Container Initiative)** founded — standardizes image and runtime specs |
| 2015 | Kubernetes 1.0 released by Google |
| 2017 | Docker donates `containerd` to CNCF |
| 2019+ | `containerd` and `runc` become the de-facto industry standard runtimes used by Docker, Kubernetes (via CRI), and others |

**Why this matters for interviews:** Docker did not invent containers. Docker made containers **usable** — by adding a simple CLI, an image format, a build system (Dockerfile), and Docker Hub for distribution. The underlying kernel features (namespaces, cgroups) predate Docker by years.

---

## 6. Detailed Explanation: What *Is* a Container, Really?

A container is the combination of three Linux kernel mechanisms applied to a single process:

1. **Namespaces** — give the process its own isolated *view* of:
   - PID namespace → its own process tree (it thinks it's PID 1)
   - NET namespace → its own network interfaces, IP address, routing table
   - MNT namespace → its own filesystem mount points
   - UTS namespace → its own hostname
   - IPC namespace → its own inter-process communication resources
   - USER namespace → its own user/group ID mapping

2. **cgroups (control groups)** — limit and account for:
   - CPU usage
   - Memory usage
   - Disk I/O
   - Network bandwidth (with additional tooling)

3. **Union/layered filesystem** (e.g., OverlayFS) — gives the container its own root filesystem assembled from read-only **image layers** plus a writable **container layer**.

When you run `docker run nginx`, Docker:

1. Pulls the `nginx` image (a stack of read-only layers) if not present locally
2. Creates a new writable layer on top (via OverlayFS)
3. Creates new namespaces for the process (PID, NET, MNT, UTS, IPC, USER)
4. Sets up cgroups to limit resources (if specified)
5. Sets up a virtual network interface and connects it to a Docker bridge network
6. Executes the image's defined `ENTRYPOINT`/`CMD` (e.g., `nginx -g "daemon off;"`) as PID 1 inside the new namespaces

We will trace this **exact sequence**, command by command and kernel call by kernel call, in Module 03.

---

## 7. Real-World Use Cases

- **Netflix**: Runs thousands of microservices in containers for streaming infrastructure, enabling rapid deployment and scaling per region.
- **Spotify**: Migrated from a monolith to hundreds of containerized microservices, each independently deployable.
- **PayPal**: Reduced deployment time from hours to minutes by containerizing legacy Java + newer Node.js services side by side.
- **Airbnb**: Uses containers to standardize build/test/deploy across hundreds of services with different language stacks.
- **Your future MERN job**: Almost every modern Node.js backend you'll work on professionally is built into a Docker image, pushed to a registry (ECR/Docker Hub/GCR), and deployed via ECS, Kubernetes, or similar.

---

## 8. Production Use Cases

- **Consistent environments across dev/staging/prod**: the image that passed CI is the *exact same image* deployed to production — no "rebuild on the server" step.
- **Horizontal scaling**: spin up 10 identical containers behind a load balancer in seconds when traffic spikes.
- **Microservices isolation**: each service (auth, payments, notifications) runs in its own container with its own dependencies, deployed and scaled independently.
- **Blue-green and canary deployments**: swap container versions with near-zero downtime.
- **Resource isolation on shared hosts**: run a Node API, a Python ML service, and a Go worker on the same EC2 instance without dependency conflicts, each with its own CPU/memory limits.

---

## 9. Common Mistakes (Even Among Experienced Devs)

1. **Thinking a container is a "mini VM" with its own OS.** It shares the host kernel — this has real implications for security and compatibility (e.g., you can't run a Windows container on a Linux host without a VM underneath).
2. **Treating containers as persistent servers.** Containers are meant to be ephemeral — disposable, recreate-able. Storing important data inside a container's writable layer is a classic mistake (Module 07 covers volumes).
3. **Running everything as root inside the container** "because it's just a container" — this is a major security anti-pattern (Module 15).
4. **Confusing image and container.** An image is a *template* (like a class); a container is a *running instance* (like an object).
5. **Not understanding that containers exit when their main process exits.** If your `CMD` is a script that finishes, the container stops — even if you started a background process inside it.

---

## 10. Best Practices (Preview — Expanded Throughout the Course)

- One main process per container (don't cram Node + Mongo + Redis into one container)
- Treat containers as immutable and disposable
- Externalize configuration via environment variables
- Externalize state via volumes
- Keep images small and purpose-built
- Always pin versions (don't use `latest` in production)

---

## 11. Security Considerations (Preview)

- Containers share the host kernel — a kernel vulnerability can potentially be exploited across container boundaries (this is why **gVisor**, **Kata Containers**, and **Firecracker** exist for stronger isolation in multi-tenant environments).
- Never run untrusted code in containers without additional sandboxing.
- Container isolation is **not** equivalent to VM-level isolation — don't treat it as a hard security boundary for hostile multi-tenancy without extra layers (this is exactly why AWS Fargate and similar services use micro-VMs like Firecracker under the hood).

We'll dig much deeper into this in Module 15.

---

## 12. Hands-On Labs

See the `labs/` folder:

- [`labs/lab-01-beginner.md`](./labs/lab-01-beginner.md) — Install Docker, run your first containers, observe isolation
- [`labs/lab-02-intermediate.md`](./labs/lab-02-intermediate.md) — Compare container vs host process views (`ps`, `hostname`, filesystem)
- [`labs/lab-03-advanced.md`](./labs/lab-03-advanced.md) — Use `unshare` and `cgroups` directly (without Docker) to build a "container" from scratch

---

## 13. Assignments

1. Write a one-paragraph explanation (in your own words) of why containers are not "lightweight VMs," suitable for explaining to a junior developer.
2. List 3 problems you've personally faced in MERN development that containers would solve. Be specific (versions, OS differences, etc.).
3. Research and write 2–3 sentences each on: FreeBSD Jails, LXC, and the OCI. How does each relate to modern Docker?
4. Draw (on paper or with Mermaid) your own diagram comparing how 3 Node.js microservices would be deployed using VMs vs containers.

---

## 14. Interview Questions

**Q1: What is the difference between a container and a virtual machine?**
> A VM virtualizes hardware via a hypervisor and runs a full guest OS (including its own kernel). A container virtualizes the OS — it's an isolated process that shares the host kernel but has its own filesystem, process namespace, network namespace, and resource limits via cgroups. Containers are lighter, start faster, and have higher density per host.

**Q2: Is a container "more secure" or "less secure" than a VM?**
> Generally less secure by default, because containers share the host kernel — a kernel exploit could potentially escape container isolation. VMs have a stronger isolation boundary because each has its own kernel. This is why sensitive multi-tenant workloads often use additional isolation (gVisor, Kata Containers, Firecracker microVMs) on top of containers.

**Q3: Can you run a Windows container on a Linux host (or vice versa) directly?**
> No — because containers share the host kernel, you need a kernel that matches the container's expected OS. Docker Desktop on Mac/Windows actually runs a lightweight Linux VM under the hood to host Linux containers.

**Q4: What problem does Docker solve that `chroot` alone does not?**
> `chroot` only isolates the filesystem view. Docker (via namespaces) also isolates process IDs, network stacks, hostnames, and IPC, and (via cgroups) limits resource usage — plus it adds image packaging, versioning, and distribution (registries) on top.

**Q5: Why did the industry move from VMs to containers for microservices?**
> Density, speed, and cost. VMs have high overhead (full OS per service), slow startup, and high resource consumption — making them impractical for hundreds of small, independently-scaled microservices. Containers provide near-instant startup, minimal overhead, and high density, which matches the microservices deployment pattern.

---

## 15. Advanced Concepts

- **Sandboxed/secure containers**: gVisor (user-space kernel), Kata Containers (lightweight VMs presented as containers), AWS Firecracker (microVMs powering Fargate/Lambda)
- **Rootless containers**: running the container runtime itself without root privileges on the host (Podman, rootless Docker)
- **WASM as a "container alternative"**: WebAssembly runtimes (e.g., Wasmtime, WasmEdge) are emerging as an even lighter-weight sandboxing model for some workloads
- **Container Checkpoint/Restore (CRIU)**: freezing a running container's state to disk and resuming it later — used in some live-migration scenarios

---

## 16. Summary

- Containers solve the "works on my machine," dependency hell, slow VM, and inconsistent environment problems.
- A container is **not** a lightweight VM — it's an isolated Linux process using namespaces, cgroups, and a layered filesystem.
- All containers on a host share the same kernel; VMs each have their own.
- Docker popularized containers but didn't invent the underlying kernel primitives.
- This distinction (process isolation vs hardware virtualization) is foundational to everything else in this course — especially Module 03 (architecture) and Module 15 (security).

**Next:** [Module 02 — Docker Fundamentals](../module-02-docker-fundamentals/README.md) — installing Docker, core concepts, and running your first real containers with intent.

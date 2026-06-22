# Module 02 — Docker Fundamentals

## Folder Structure

```
module-02-docker-fundamentals/
├── README.md
└── labs/
    ├── lab-01-beginner.md
    ├── lab-02-intermediate.md
    └── lab-03-advanced.md
```

---

## 1. Introduction

Module 01 gave you the *why*. This module gives you the *what* — the core vocabulary and mental model of Docker: images, containers, the Docker daemon, the CLI, registries, and the basic command set you'll use every day. We'll go deeper into internals in Module 03, but you need this vocabulary first because everything else builds on it.

---

## 2. Why This Topic Exists

Docker's genius wasn't inventing namespaces or cgroups — it was wrapping them in a **simple, consistent developer experience**:

- A declarative build format (`Dockerfile`)
- A portable artifact format (`image`)
- A simple CLI (`docker run`, `docker build`, etc.)
- A distribution mechanism (`registry` / Docker Hub)

This module establishes that vocabulary so that when we go into internals (Module 03), Dockerfile (Module 06), networking (Module 08), etc., you already have the map.

---

## 3. Problem It Solves

Without a standard tool:

- Every team would invent its own packaging format
- Every team would invent its own "run this in isolation" script
- There'd be no standard way to share images between companies, clouds, and CI systems

Docker (and later, the OCI standard it helped establish) became the **lingua franca** of application packaging — the same way `npm` standardized JS package management, or `git` standardized version control.

---

## 4. Internal Architecture (High-Level Preview)

```mermaid
graph LR
    CLI["Docker CLI<br/>(docker command)"] -->|REST API over socket| Daemon["Docker Daemon<br/>(dockerd)"]
    Daemon --> Containerd[containerd]
    Containerd --> Runc[runc]
    Runc --> Container["Container Process<br/>(your app)"]
    Daemon <-->|pull/push images| Registry["Registry<br/>(Docker Hub / ECR / GHCR)"]
    Daemon --> ImagesStore["Local Image Store<br/>(layers on disk)"]
```

- **Docker CLI**: the `docker` command you type. It's a thin client that talks to the daemon over a REST API (usually via a Unix socket `/var/run/docker.sock`).
- **Docker Daemon (`dockerd`)**: long-running background service that manages images, containers, networks, volumes.
- **containerd**: a separate daemon (donated to CNCF) that manages the container lifecycle (start/stop/pause) and image transfer.
- **runc**: the low-level OCI-compliant tool that actually creates the namespaces/cgroups and `exec`s the container process.
- **Registry**: stores and distributes images (Docker Hub, AWS ECR, GitHub Container Registry, private registries).

We dissect this entire chain in Module 03.

---

## 5. Core Concepts & Vocabulary

| Term | Definition | MERN Analogy |
|---|---|---|
| **Image** | A read-only template containing app code, runtime, libraries, and config | A "frozen" `node_modules` + source + Node binary, versioned like an npm package |
| **Container** | A running (or stopped) instance of an image | A running `node server.js` process, but isolated |
| **Dockerfile** | A text file with build instructions to create an image | Like a build script (`build.sh`) but standardized and cacheable |
| **Layer** | An immutable filesystem diff that makes up part of an image | Like a git commit — each instruction in a Dockerfile creates a layer |
| **Registry** | A server that stores and serves images | Like npm registry, but for images |
| **Repository** | A named collection of related images (different tags/versions) | Like a GitHub repo with multiple releases/tags |
| **Tag** | A label for a specific image version (e.g., `node:18-alpine`) | Like a git tag / npm version |
| **Volume** | Persistent storage that lives outside the container's writable layer | Like a mounted disk for your DB data directory |
| **Network** | A virtual network that containers can join to communicate | Like a private VPC/subnet for your services |
| **Docker Compose** | A tool to define and run multi-container apps via YAML | Like a `docker-compose.yml` orchestrating Node + Mongo + Redis together |

---

## 6. Step-by-Step: Your First Real Workflow

### 6.1 Pull an image

```bash
docker pull node:18-alpine
```

### 6.2 Run a container interactively

```bash
docker run -it --rm node:18-alpine node -e "console.log('Hello from inside a container')"
```

- `-it`: interactive + TTY (so you get a usable shell/output)
- `--rm`: automatically remove the container when it exits (great for throwaway tests)

### 6.3 Run a container with a mounted project

```bash
docker run -it --rm \
  -v "$(pwd)":/app \
  -w /app \
  node:18-alpine \
  node -v
```

- `-v "$(pwd)":/app`: bind-mount your current directory into `/app` inside the container
- `-w /app`: set the working directory inside the container

### 6.4 Run an Express app (assuming you have `index.js` + `package.json`)

```bash
docker run -it --rm \
  -v "$(pwd)":/app \
  -w /app \
  -p 3000:3000 \
  node:18-alpine \
  sh -c "npm install && node index.js"
```

Visit `http://localhost:3000`.

### 6.5 List images and containers

```bash
docker images
docker ps -a
```

### 6.6 Clean up

```bash
docker system df       # see disk usage by images/containers/volumes
docker system prune    # remove unused data (be careful!)
```

---

## 7. Real-World Use Cases

- A backend team standardizes on `node:18-alpine` for every Node service to ensure consistent runtime versions across 30+ microservices.
- A QA team pulls the exact image tag that's deployed to staging (`myapp:staging-sha-abc123`) to reproduce a bug locally — byte-for-byte identical environment.
- A new hire clones a repo, runs `docker compose up`, and has the full stack (API + DB + cache) running in under 5 minutes.

---

## 8. Production Use Cases

- CI builds an image once, tags it with the git commit SHA, pushes to ECR — that exact image is promoted through dev → staging → prod without rebuilding.
- Production containers run with `--restart=unless-stopped` or are managed by an orchestrator (ECS/Kubernetes) that handles restarts, scaling, and health checks.
- Resource limits (`--memory`, `--cpus`) are set on every production container to prevent one container from starving others on a shared host.

---

## 9. Common Mistakes

1. **Using `latest` tag in production** — `node:latest` today might be Node 22; tomorrow it could be Node 24, silently breaking your build. Always pin (`node:18.19.0-alpine`).
2. **Confusing `docker run` with `docker start`** — `run` creates a *new* container every time; `start` resumes an *existing stopped* container. Running `docker run` repeatedly creates many duplicate containers.
3. **Forgetting `--rm` for throwaway containers** — leads to dozens of stopped containers cluttering `docker ps -a`.
4. **Not understanding image vs container disk usage** — images are shared/cached; containers add a thin writable layer. Removing an image doesn't remove containers using it (Docker will warn/block).
5. **Editing files inside a running container expecting persistence** — without a volume, those changes vanish when the container is removed.

---

## 10. Best Practices

- Always specify exact image tags (with digest pinning for maximum reproducibility in critical pipelines: `node:18-alpine@sha256:...`)
- Use `--rm` for ephemeral/test containers
- Name your containers (`--name`) for easier management
- Use `docker compose` for anything with more than one container
- Regularly prune unused images/containers/volumes in dev environments (`docker system prune`)
- Keep a personal cheat-sheet of the 15–20 commands you use daily (see `cheatsheets/`)

---

## 11. Security Considerations

- Never pull images from unknown/untrusted sources — they can contain malware or cryptominers
- Prefer official images or verified publisher images on Docker Hub
- Be cautious with `-v /:/host` style bind mounts — mounting the host root filesystem into a container effectively gives the container (and anyone who can exec into it) access to your entire host
- Avoid `--privileged` unless absolutely necessary (it disables most container isolation)

---

## 12. Hands-On Labs

- [`labs/lab-01-beginner.md`](./labs/lab-01-beginner.md) — Core CLI commands tour
- [`labs/lab-02-intermediate.md`](./labs/lab-02-intermediate.md) — Run a Node/Express app in a container with live mount
- [`labs/lab-03-advanced.md`](./labs/lab-03-advanced.md) — Image layers, history, and disk usage analysis

---

## 13. Assignments

1. Pull `node:18-alpine`, `node:18`, and `node:18-slim`. Compare their sizes with `docker images`. Explain the size differences.
2. Run a container with `--name`, stop it, start it again with `docker start`, and observe that it's the *same* container (check with `docker inspect <name> | grep Id`).
3. Create 5 throwaway containers without `--rm`, then write the commands to clean them all up in one line using `docker ps -aq` and `docker rm`.
4. Explain in your own words: what's the difference between an image's "tag" and its "digest"? Why would a production pipeline pin to a digest?

---

## 14. Interview Questions

**Q1: What is the difference between `docker run`, `docker start`, and `docker exec`?**
> `docker run` creates and starts a *new* container from an image. `docker start` restarts an *existing, stopped* container. `docker exec` runs an additional command/process inside an *already-running* container.

**Q2: What is the difference between an image and a container?**
> An image is an immutable, read-only template (filesystem + metadata). A container is a running instance of that image with an added writable layer and runtime state (process, network, etc.). Many containers can be created from one image.

**Q3: Why is using the `latest` tag discouraged in production?**
> `latest` is just a mutable label that can point to different image versions over time, leading to non-reproducible builds and "it worked yesterday" bugs. Production should pin specific version tags or image digests for reproducibility.

**Q4: What does `--rm` do and when would you use it?**
> It automatically removes the container's filesystem when the container exits. Useful for short-lived/throwaway containers (e.g., running a one-off script or test) to avoid clutter.

**Q5: How does the Docker CLI communicate with the Docker daemon?**
> Via a REST API, typically over a Unix socket (`/var/run/docker.sock` on Linux) or a TCP socket if configured. The CLI is a thin client; all real work happens in `dockerd` and its sub-components (`containerd`, `runc`).

---

## 15. Advanced Concepts

- **Docker contexts**: switch the CLI between multiple Docker daemons (local, remote, cloud) using `docker context`
- **BuildKit**: the modern build engine (default since Docker 23) with better caching, parallel builds, and secret-mounting (`--mount=type=secret`)
- **Docker API directly**: you can talk to `dockerd` via raw HTTP/curl against the Unix socket — useful for building tooling
- **Rootless Docker**: running the entire Docker daemon without root privileges, for higher security in shared environments

---

## 16. Summary

- Docker = CLI + Daemon + containerd + runc + Registry, working together
- Images are immutable templates; containers are running instances with a writable layer
- The basic workflow is: pull/build image → run container → manage with ps/logs/exec/stop/rm
- Pin versions, name containers, use `--rm` for throwaway work, and use Compose for multi-container apps

**Next:** [Module 03 — Docker Architecture & Internals](../module-03-docker-architecture/README.md) — we open the hood and trace `docker run nginx` all the way to the kernel.

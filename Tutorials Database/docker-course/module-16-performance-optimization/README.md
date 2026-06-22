# Module 16 — Performance Optimization

## Folder Structure

```
module-16-performance-optimization/
├── README.md
└── labs/
    ├── lab-01-beginner.md
    ├── lab-02-intermediate.md
    └── lab-03-advanced.md
```

---

## 1. Introduction

This module focuses on making images smaller, builds faster, and containers run more efficiently — image size optimization, layer caching strategies, BuildKit features, and runtime resource tuning.

---

## 2. Why This Topic Exists

Slow builds waste developer time and CI minutes (cost). Large images slow deployments, increase storage/transfer costs, and increase attack surface (Module 15). Poorly tuned runtime resources cause either wasted infrastructure spend (over-provisioned) or OOM kills/throttling (under-provisioned).

---

## 3. Problem It Solves

- "Our CI build takes 8 minutes — most of it is `npm install`"
- "Our images are 1.2GB — deploys are slow"
- "Containers keep getting OOM-killed in production but `docker stats` shows low usage most of the time"

---

## 4. Internal Architecture — Build Cache

```mermaid
graph TB
    Dockerfile --> L1[Layer 1: FROM node:18-alpine]
    L1 --> L2[Layer 2: COPY package*.json]
    L2 --> L3[Layer 3: RUN npm install]
    L3 --> L4[Layer 4: COPY src]
    L4 --> Image[Final Image]

    L2 -.->|"hash unchanged →<br/>cache hit"| Cache1[(Cache)]
    L3 -.->|"if L2 cached & L3 cached →<br/>skip npm install"| Cache2[(Cache)]
```

Docker caches each layer keyed by (instruction + content hash of relevant files). If `package.json` hasn't changed, `RUN npm install` is skipped entirely on rebuild — this is *why* Module 06/11 emphasized copying dependency manifests before source code.

---

## 5. Image Size Optimization Techniques (Recap + New)

| Technique | Savings | Notes |
|---|---|---|
| Multi-stage builds (Module 11) | Often 70-90% | Don't ship build tools/devDependencies |
| `alpine`/`slim`/distroless base images | 100s of MB | Fewer packages |
| `.dockerignore` | Build speed + avoids cache busting | Exclude `node_modules`, `.git`, logs |
| `--omit=dev` / `npm ci --omit=dev` | Removes devDependencies | Module 12 pattern |
| Combine `RUN` commands with `&&` | Fewer layers, smaller diffs | `RUN apt-get update && apt-get install -y X && rm -rf /var/lib/apt/lists/*` |
| Remove package manager caches in same layer | Avoids cache surviving in layer | `&& npm cache clean --force` or `&& rm -rf /var/lib/apt/lists/*` — must be in the SAME `RUN` as the install |

**Why "same layer" matters:**
```dockerfile
# BAD - cache files exist in layer 1, removal in layer 2 doesn't reduce layer 1's size
RUN apt-get update && apt-get install -y curl
RUN rm -rf /var/lib/apt/lists/*

# GOOD - single layer, no leftover cache
RUN apt-get update && apt-get install -y curl && rm -rf /var/lib/apt/lists/*
```

---

## 6. Layer Cache Ordering

```dockerfile
# Optimal order: least-frequently-changed first
FROM node:18-alpine
WORKDIR /app

# 1. Dependency manifests (change rarely)
COPY package*.json ./
RUN npm ci --omit=dev

# 2. Source code (changes frequently)
COPY src ./src

# Result: code changes don't invalidate the npm ci layer
```

**Anti-pattern:**
```dockerfile
# BAD - any source change invalidates npm ci cache
COPY . .
RUN npm ci --omit=dev
```

---

## 7. BuildKit Features

BuildKit (default in modern Docker) enables:

```bash
# Cache mounts - persist package manager cache across builds without baking into image
DOCKER_BUILDKIT=1 docker build .
```

```dockerfile
# syntax=docker/dockerfile:1
FROM node:18-alpine
WORKDIR /app
COPY package*.json ./
RUN --mount=type=cache,target=/root/.npm \
    npm ci

COPY src ./src
```

The `--mount=type=cache` persists `/root/.npm` across builds (even though it's not in the final image) — speeding up repeated builds without bloating the image.

**Parallel stage builds**: BuildKit automatically builds independent stages in multi-stage Dockerfiles in parallel.

```bash
# Inspect build with detailed timing
docker build --progress=plain .
```

---

## 8. Build Performance Benchmarking

```bash
# Time a build
time docker build -t myapp .

# Build without cache (worst case)
time docker build --no-cache -t myapp .

# Compare image sizes
docker images myapp --format "{{.Size}}"
docker history myapp           # see size per layer
dive myapp                      # interactive layer explorer (separate tool)
```

---

## 9. Runtime Resource Tuning

```yaml
services:
  api:
    mem_limit: 256m
    mem_reservation: 128m   # soft limit - scheduler hint
    cpus: 0.5
    # For Node.js specifically, set heap size BELOW container memory limit:
    environment:
      NODE_OPTIONS: "--max-old-space-size=192"  # leave headroom for non-heap memory
```

**Why `--max-old-space-size` matters**: Node's default heap limit may exceed the container's `mem_limit`, causing the container to be OOM-killed by the kernel before Node's own GC can react. Setting it explicitly below the container limit lets Node manage memory pressure gracefully.

---

## 10. Real-World Use Cases

- A CI pipeline builds 50 times/day; reducing build time from 8 min to 2 min via cache mounts saves significant compute cost and developer wait time
- An image reduced from 1.1GB to 180MB (multi-stage + alpine + `.dockerignore`) cuts deployment time on a rolling update from minutes to seconds across dozens of nodes

---

## 11. Production Use Cases

- Registries charge for storage and sometimes egress — smaller images reduce both
- Faster image pulls mean faster autoscaling response (new nodes/containers ready sooner)
- Correctly tuned `mem_limit`+`NODE_OPTIONS` prevents cascading OOM-kill restarts under load spikes

---

## 12. Common Mistakes

1. `COPY . .` before `RUN npm install` — busts cache on every source change
2. No `.dockerignore` — `node_modules`, `.git` copied into build context, slowing `docker build` and bloating images
3. Setting `mem_limit` without adjusting `NODE_OPTIONS` — Node thinks it has more heap than the container allows
4. Using `docker build --no-cache` habitually "to be safe" — wastes time; understand cache invalidation instead
5. Not removing package manager caches in the same `RUN` layer

---

## 13. Best Practices

- Order Dockerfile instructions from least to most frequently changing
- Use `.dockerignore` aggressively
- Use BuildKit cache mounts for package manager caches
- Set `mem_limit` and `NODE_OPTIONS --max-old-space-size` together, with headroom
- Periodically run `docker history`/`dive` to audit layer sizes
- Benchmark builds with and without cache to understand what's slow

---

## 14. Security Considerations

- Smaller images = smaller attack surface (fewer packages with potential CVEs) — performance and security optimizations often align
- Cache mounts (`--mount=type=cache`) must not be used for secrets — they can persist and leak across builds; use `--mount=type=secret` for that

---

## 15. Hands-On Labs

- [`labs/lab-01-beginner.md`](./labs/lab-01-beginner.md) — `.dockerignore`, layer ordering, before/after size comparison
- [`labs/lab-02-intermediate.md`](./labs/lab-02-intermediate.md) — BuildKit cache mounts, build time benchmarking
- [`labs/lab-03-advanced.md`](./labs/lab-03-advanced.md) — Memory tuning for Node.js under load, OOM-kill demonstration and fix

---

## Assignments

1. Take any project from this course, add a `.dockerignore`, reorder the Dockerfile for optimal caching, and measure the rebuild time after a source-only change (before vs after).
2. Add a BuildKit cache mount for `npm`/`pip` to any Dockerfile and measure the difference on a clean build.
3. Run `docker history` on the Module 13 `api` image and identify the largest layer. Can it be reduced?
4. Set `mem_limit: 128m` on a Node.js container without `NODE_OPTIONS`, generate memory pressure, and observe the OOM kill. Then fix it with `--max-old-space-size`.

---

## Interview Questions

**Q1: Why does instruction order in a Dockerfile affect build performance?**
> Docker caches each layer; a cache hit requires the instruction AND its inputs to be unchanged from a previous build, AND all previous layers to also be cache hits. Placing rarely-changing instructions (installing dependencies) before frequently-changing ones (copying source code) maximizes cache hits — a source code change only invalidates the layers from that point forward, not the dependency installation.

**Q2: What's the difference between `mem_limit` and `mem_reservation` in Compose?**
> `mem_limit` is a hard cap — the container is OOM-killed if it exceeds this. `mem_reservation` is a soft limit/scheduling hint used when the host is under memory pressure to prioritize reclaiming memory from containers exceeding their reservation, but doesn't kill the container by itself.

**Q3: How do BuildKit cache mounts differ from regular Docker layer caching?**
> Regular layer caching reuses an entire layer if its inputs are unchanged — an `npm install` layer is either fully reused or fully re-run. A cache mount (`--mount=type=cache,target=/root/.npm`) persists a directory's contents across builds independent of layer caching — so even when `npm ci` *does* need to re-run (e.g., `package-lock.json` changed), npm's download cache is still warm, only re-resolving/linking rather than re-downloading everything.

**Q4: Why might a Node.js container get OOM-killed even when `docker stats` shows memory usage below the limit "most of the time"?**
> Memory usage spikes (e.g., processing a large request, GC not yet run) can momentarily exceed the limit even if average usage is low — `docker stats` sampling may miss brief spikes. Additionally, if `--max-old-space-size` isn't set, V8's heap can grow toward the container limit gradually until a GC pause coincides with peak usage and the kernel's OOM killer acts before V8 can free memory.

**Q5: Give three changes that reduce both image size and security risk simultaneously.**
> (1) Multi-stage builds — exclude build tools and devDependencies from the final image, reducing both size and the package surface for CVEs. (2) Switching from a full Debian/Ubuntu base to alpine/distroless — fewer installed packages means smaller image and fewer potential vulnerabilities. (3) Removing package manager caches/lists in the same `RUN` layer — reduces size and removes stale package metadata that could reference vulnerable package versions.

---

## Advanced Concepts

- **`docker buildx`**: BuildKit's CLI frontend, supports multi-platform builds (`--platform linux/amd64,linux/arm64`), remote builders, and advanced caching backends (registry cache, S3)
- **Distroless images** (`gcr.io/distroless/*`): contain only the application and runtime, no shell, no package manager — minimal size and attack surface, harder to debug (no `docker exec sh`)
- **Ahead-of-time compilation** (e.g., Node.js single executable applications, Bun): emerging approaches that bundle the runtime and app into a single binary, eliminating `node_modules` entirely from the image

---

## Summary

- Image size and build speed optimizations compound: smaller images, faster pulls, faster scaling, smaller attack surface
- Dockerfile instruction order + `.dockerignore` + multi-stage builds are the highest-leverage changes
- BuildKit cache mounts speed up repeated builds without bloating images
- Memory tuning (`mem_limit` + `NODE_OPTIONS`) prevents OOM-kill surprises in production

**Next:** [Module 17 — Debugging & Troubleshooting](../module-17-debugging-and-troubleshooting/README.md) — systematic approaches to diagnosing container issues.

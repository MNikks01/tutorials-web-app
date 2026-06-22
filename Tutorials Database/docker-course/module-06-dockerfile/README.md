# Module 06 — Dockerfile Deep Dive

## Folder Structure

```
module-06-dockerfile/
├── README.md
└── labs/
    ├── lab-01-beginner.md
    ├── lab-02-intermediate.md
    └── lab-03-advanced.md
```

---

## 1. Introduction

The Dockerfile is the **declarative recipe** for building an image. This module covers every major instruction — `FROM`, `RUN`, `CMD`, `ENTRYPOINT`, `WORKDIR`, `COPY`, `ADD`, `EXPOSE`, `ENV`, `ARG`, `USER`, `LABEL`, `HEALTHCHECK` — with syntax, semantics, best practices, security implications, and production-grade examples for Node.js/Express.

---

## 2. Why This Topic Exists

A Dockerfile exists to make image builds **reproducible, versionable, and reviewable** — just like your application code. Before Dockerfiles, people built images by manually running commands inside a container and `docker commit`-ing the result — un-reproducible, undocumented, and unreviewable. The Dockerfile turns "infrastructure setup" into code that lives in your repo, goes through code review, and is tracked in git history.

---

## 3. Problem It Solves

- **Reproducibility**: anyone (or any CI runner) can produce an identical image from the same Dockerfile + context
- **Layer caching**: each instruction creates a layer; unchanged instructions reuse cached layers, dramatically speeding up rebuilds
- **Documentation**: the Dockerfile *is* the documentation of "how this app's environment is built"
- **Composability**: multi-stage builds let you separate build-time and run-time concerns (Module 11)

---

## 4. Internal Architecture: How `docker build` Processes a Dockerfile

```mermaid
graph TB
    DF["Dockerfile"] --> Parser["BuildKit Parser"]
    Context["Build Context<br/>(files sent to daemon, minus .dockerignore)"] --> Parser
    Parser --> DAG["Build DAG<br/>(dependency graph of instructions/stages)"]
    DAG --> Cache{"Layer in cache?<br/>(based on instruction + inputs hash)"}
    Cache -->|Yes| Reuse["Reuse cached layer"]
    Cache -->|No| Execute["Execute instruction in temp container"]
    Execute --> NewLayer["Commit new layer"]
    Reuse --> NextInstr["Next instruction"]
    NewLayer --> NextInstr
    NextInstr --> FinalImage["Final Image (manifest + layers + config)"]
```

**Key insight:** Each instruction that modifies the filesystem (`RUN`, `COPY`, `ADD`) creates a new layer. Instructions that only modify metadata (`ENV`, `LABEL`, `EXPOSE`, `CMD`, `ENTRYPOINT`, `WORKDIR`, `USER`, `ARG`) update the image **config**, not necessarily creating a filesystem layer (though historically each still created a thin metadata layer pre-BuildKit).

**Cache invalidation rule:** If an instruction's cache is invalidated (e.g., a `COPY`'d file changed), **every subsequent instruction's cache is also invalidated** — this is why instruction *order* matters enormously (covered in detail below).

---

## 5. Instruction-by-Instruction Deep Dive

### 5.1 `FROM`

**Purpose:** Sets the base image for subsequent instructions. Must be the first instruction (except `ARG` before `FROM`, for build-arg-based base image selection).

**Syntax:**
```dockerfile
FROM [--platform=<platform>] <image>[:<tag>|@<digest>] [AS <name>]
```

**Use cases:**
```dockerfile
FROM node:18-alpine
FROM node:18-alpine AS builder         # named stage for multi-stage builds
FROM --platform=linux/amd64 node:18    # force platform
FROM scratch                            # empty base (for static binaries)
```

**Best practices:**
- Pin specific versions: `node:18.19.1-alpine3.19`, not `node:latest`
- Prefer official, minimal images (`alpine`, `slim`, `distroless`)
- Use named stages for multi-stage builds

**Security implications:**
- Untrusted/unofficial base images can contain malware. Use Docker Official Images or Verified Publisher images.
- Older base images accumulate unpatched CVEs — rebuild regularly even if your code hasn't changed.

**Production example:**
```dockerfile
FROM node:18.19.1-alpine3.19 AS base
```

---

### 5.2 `RUN`

**Purpose:** Execute a command during the build, creating a new layer with the resulting filesystem changes.

**Syntax:**
```dockerfile
RUN <command>                    # shell form: runs via /bin/sh -c
RUN ["executable", "param1", ...] # exec form: runs directly, no shell
```

**Use cases:**
```dockerfile
# Install dependencies
RUN npm ci --omit=dev

# Combine commands to reduce layers AND clean up in the same layer
RUN apk add --no-cache python3 make g++ \
    && npm ci \
    && apk del python3 make g++

# Multi-line readable RUN
RUN set -eux; \
    apk add --no-cache curl; \
    curl -sSL https://example.com/install.sh | sh
```

**Best practices:**
- **Combine related commands with `&&`** and clean up in the *same* `RUN` — otherwise the cleanup creates a new layer that doesn't reduce the size of the previous layer (remember: layers are immutable diffs).
- Use `--no-cache` with `apk` and `rm -rf /var/lib/apt/lists/*` with `apt-get` to avoid caching package indexes in the image.
- Sort multi-line arguments alphabetically for easier diffs/merges.

**Security implications:**
- Avoid `curl | bash` patterns without checksum verification — supply chain risk
- Don't `RUN` commands that download and execute scripts from URLs you don't control

**Production example:**
```dockerfile
RUN npm ci --omit=dev && npm cache clean --force
```

---

### 5.3 `CMD`

**Purpose:** Provides the **default command** to run when the container starts. Can be overridden by `docker run <image> <other-command>`.

**Syntax:**
```dockerfile
CMD ["executable","param1","param2"]   # exec form (preferred)
CMD ["param1","param2"]                # as default params to ENTRYPOINT
CMD command param1 param2              # shell form
```

**Use cases:**
```dockerfile
CMD ["node", "server.js"]
CMD ["npm", "start"]
```

**Critical distinction — exec form vs shell form:**

| Form | Example | PID 1 | Signal handling |
|---|---|---|---|
| Exec form | `CMD ["node", "server.js"]` | `node` is PID 1 | Node receives SIGTERM directly |
| Shell form | `CMD node server.js` | `/bin/sh -c "node server.js"` is PID 1, `node` is a child | `/bin/sh` may not forward SIGTERM to `node`, causing slow/forced shutdowns |

**Best practices:**
- Always use **exec form** (`CMD ["node", "server.js"]`) for proper signal handling (relates directly to Module 05's SIGTERM lab)
- Only one `CMD` per Dockerfile (last one wins if multiple specified)

**Production example:**
```dockerfile
CMD ["node", "dist/server.js"]
```

---

### 5.4 `ENTRYPOINT`

**Purpose:** Configures the container to run as an **executable** — the command that always runs, with `CMD` (or `docker run` args) supplying default/overridable arguments.

**Syntax:**
```dockerfile
ENTRYPOINT ["executable", "param1", "param2"]   # exec form (preferred)
ENTRYPOINT command param1 param2                # shell form
```

**`ENTRYPOINT` vs `CMD`:**

| | `CMD` alone | `ENTRYPOINT` alone | Both together |
|---|---|---|---|
| `docker run image` | Runs `CMD` | Runs `ENTRYPOINT` | Runs `ENTRYPOINT` with `CMD` as args |
| `docker run image foo` | Runs `foo` (overrides CMD entirely) | Runs `ENTRYPOINT foo` (foo appended as arg) | Runs `ENTRYPOINT foo` (foo replaces CMD) |

**Use cases:**
```dockerfile
# Pattern: ENTRYPOINT for the binary, CMD for default args
ENTRYPOINT ["node"]
CMD ["server.js"]
# docker run myapp        -> node server.js
# docker run myapp test.js -> node test.js

# Pattern: entrypoint script for setup tasks (e.g., wait-for-db, migrations)
COPY docker-entrypoint.sh /usr/local/bin/
ENTRYPOINT ["docker-entrypoint.sh"]
CMD ["node", "server.js"]
```

Example `docker-entrypoint.sh`:
```bash
#!/bin/sh
set -e
echo "Waiting for MongoDB..."
until nc -z mongo 27017; do sleep 1; done
echo "MongoDB is up. Running migrations..."
npm run migrate
exec "$@"   # run CMD as PID 1, replacing this shell
```

**Best practices:**
- Use exec form
- Use `exec "$@"` at the end of entrypoint scripts so the final process becomes PID 1 (proper signal handling)

**Security implications:**
- Entrypoint scripts that run as root to fix permissions, then `su`/`gosu` to drop privileges before `exec "$@"`, are a common and acceptable pattern (e.g., official Postgres/Mongo images do this)

---

### 5.5 `WORKDIR`

**Purpose:** Sets the working directory for subsequent `RUN`, `CMD`, `ENTRYPOINT`, `COPY`, `ADD` instructions. Creates the directory if it doesn't exist.

**Syntax:**
```dockerfile
WORKDIR /path/to/dir
```

**Use cases:**
```dockerfile
WORKDIR /app
COPY package*.json ./
RUN npm ci
COPY . .
```

**Best practices:**
- Always use absolute paths
- Avoid `RUN cd /app && ...` — `cd` doesn't persist between `RUN` instructions (each `RUN` is a new shell); use `WORKDIR` instead

---

### 5.6 `COPY`

**Purpose:** Copy files/directories from the build context (or another build stage) into the image filesystem.

**Syntax:**
```dockerfile
COPY [--chown=<user>:<group>] [--from=<stage>] <src>... <dest>
```

**Use cases:**
```dockerfile
COPY package*.json ./              # copy only package files first (cache optimization)
COPY . .                           # copy everything else
COPY --chown=node:node . .         # set ownership during copy
COPY --from=builder /app/dist ./dist   # multi-stage copy
```

**Best practices:**
- **Order matters for caching**: copy `package*.json` and run `npm ci` *before* copying the rest of the source code. Source code changes far more often than dependencies — this ordering means `npm ci` is cached unless dependencies actually change.

```dockerfile
# GOOD: dependency layer cached across source code changes
COPY package*.json ./
RUN npm ci
COPY . .

# BAD: any source change invalidates the npm ci layer too
COPY . .
RUN npm ci
```

---

### 5.7 `ADD`

**Purpose:** Like `COPY`, but with two extra superpowers: it can fetch from URLs, and it auto-extracts local tar archives.

**Syntax:**
```dockerfile
ADD [--chown=<user>:<group>] <src>... <dest>
```

**Use cases:**
```dockerfile
ADD app.tar.gz /app/        # auto-extracts the tarball into /app
```

**Best practices / why `COPY` is usually preferred:**
- `ADD`'s URL-fetching feature doesn't clean up afterward and doesn't support authentication/checksums well — prefer `RUN curl -fsSL ... -o file && ...` with explicit verification, or multi-stage `COPY --from`
- `ADD`'s auto-extraction behavior can be surprising/non-obvious to readers
- **Rule of thumb: use `COPY` unless you specifically need tar auto-extraction.**

---

### 5.8 `EXPOSE`

**Purpose:** Documents which port(s) the container listens on. **Does NOT actually publish the port** — that's `-p`/`--publish` at runtime. It's metadata/documentation (and used by `docker run -P` to auto-publish all exposed ports).

**Syntax:**
```dockerfile
EXPOSE <port>[/<protocol>]
```

**Use cases:**
```dockerfile
EXPOSE 3000
EXPOSE 3000/tcp
EXPOSE 53/udp
```

**Best practices:**
- Always declare `EXPOSE` for documentation purposes, even though it's not enforced
- Match the port your app actually listens on (use `ENV PORT=3000` + `EXPOSE 3000` together)

---

### 5.9 `ENV`

**Purpose:** Set environment variables available during build (to subsequent instructions) AND at runtime (in the container).

**Syntax:**
```dockerfile
ENV <key>=<value> ...
```

**Use cases:**
```dockerfile
ENV NODE_ENV=production
ENV PORT=3000 \
    LOG_LEVEL=info
```

**Best practices:**
- Use `ENV` for defaults that make sense to bake into the image (`NODE_ENV=production`)
- **Don't** use `ENV` for secrets — they become part of the image and `docker history`/`docker inspect` (visible to anyone with image access)
- Override at runtime with `docker run -e` or via Compose `environment:`/`env_file:`

**Security implications:**
- `ENV SECRET_KEY=abc123` is baked into the image permanently and visible via `docker inspect`. Use runtime injection (Compose secrets, AWS Secrets Manager, K8s Secrets) instead.

---

### 5.10 `ARG`

**Purpose:** Defines a build-time variable, available only during `docker build` (not at container runtime, unless also set via `ENV`).

**Syntax:**
```dockerfile
ARG <name>[=<default value>]
```

**Use cases:**
```dockerfile
ARG NODE_VERSION=18.19.1
FROM node:${NODE_VERSION}-alpine

ARG BUILD_ENV=production
ENV NODE_ENV=${BUILD_ENV}
```

```bash
docker build --build-arg NODE_VERSION=20.11.0 -t myapp:node20 .
```

**`ARG` vs `ENV`:**

| | `ARG` | `ENV` |
|---|---|---|
| Available during build | Yes | Yes |
| Available at runtime | No (unless copied to ENV) | Yes |
| Set via | `--build-arg` | Dockerfile or `docker run -e` |
| Persisted in final image | No (value itself not stored, but **can leak into layer history if used in RUN commands**) | Yes |

**Security implications:**
- `ARG` values used in `RUN` commands (e.g., `RUN npm config set //registry.npmjs.org/:_authToken=${NPM_TOKEN}`) **leak into the image's layer history** and can be extracted (just like the secret-in-layer problem from Module 04). Use BuildKit secret mounts instead:

```dockerfile
# syntax=docker/dockerfile:1
RUN --mount=type=secret,id=npm_token \
    NPM_TOKEN=$(cat /run/secrets/npm_token) npm ci
```

```bash
docker build --secret id=npm_token,src=./npm_token.txt -t myapp .
```

This secret is **never** written to any layer.

---

### 5.11 `USER`

**Purpose:** Sets the user (and optionally group) that subsequent instructions AND the final container process run as.

**Syntax:**
```dockerfile
USER <user>[:<group>]
```

**Use cases:**
```dockerfile
# Many official Node images include a non-root "node" user
FROM node:18-alpine
WORKDIR /app
COPY --chown=node:node . .
USER node
CMD ["node", "server.js"]
```

```dockerfile
# Creating your own non-root user (Alpine)
RUN addgroup -S appgroup && adduser -S appuser -G appgroup
USER appuser
```

**Security implications — this is one of the most important Dockerfile instructions for security:**
- By default, containers run as **root**. If an attacker exploits a vulnerability in your app, they get root *inside the container* — and depending on misconfigurations (`--privileged`, mounted Docker socket, kernel vulnerabilities), this can be a stepping stone to host compromise.
- Always run as a non-root `USER` in production images (Module 15 expands on this significantly).

---

### 5.12 `LABEL`

**Purpose:** Add metadata key-value pairs to the image (used by tooling, registries, organizational policies).

**Syntax:**
```dockerfile
LABEL <key>=<value> <key>=<value> ...
```

**Use cases:**
```dockerfile
LABEL maintainer="nikhil@example.com"
LABEL org.opencontainers.image.source="https://github.com/myorg/myapp"
LABEL org.opencontainers.image.version="1.4.2"
LABEL org.opencontainers.image.description="MERN backend API"
```

**Best practices:**
- Use the [OCI predefined annotation keys](https://github.com/opencontainers/image-spec/blob/main/annotations.md) (`org.opencontainers.image.*`) for interoperability with tooling (vulnerability scanners, SBOM generators, registries)

---

### 5.13 `HEALTHCHECK`

**Purpose:** Defines a command Docker runs periodically to determine if the container is "healthy."

**Syntax:**
```dockerfile
HEALTHCHECK [OPTIONS] CMD <command>
HEALTHCHECK NONE   # disable inherited healthcheck
```

**Options:** `--interval=30s`, `--timeout=30s`, `--start-period=0s`, `--retries=3`

**Use cases:**
```dockerfile
HEALTHCHECK --interval=30s --timeout=3s --start-period=10s --retries=3 \
  CMD wget --no-verbose --tries=1 --spider http://localhost:3000/health || exit 1
```

Express health endpoint:
```javascript
app.get('/health', (req, res) => res.status(200).json({ status: 'ok', uptime: process.uptime() }));
```

**Production usage:**
- `docker ps` shows `(healthy)`/`(unhealthy)` status
- Orchestrators (ECS, Swarm) use this to decide whether to route traffic to / restart a container
- Kubernetes has its own liveness/readiness probes (often redundant with `HEALTHCHECK`, but good for non-K8s deployments)

---

## 6. Putting It All Together: Production Express Dockerfile

```dockerfile
# syntax=docker/dockerfile:1
ARG NODE_VERSION=18.19.1

FROM node:${NODE_VERSION}-alpine AS base
WORKDIR /app
ENV NODE_ENV=production

FROM base AS deps
COPY package*.json ./
RUN npm ci --omit=dev

FROM base AS runner
LABEL org.opencontainers.image.source="https://github.com/myorg/myapp"
COPY --from=deps /app/node_modules ./node_modules
COPY --chown=node:node . .

USER node
EXPOSE 3000
HEALTHCHECK --interval=30s --timeout=3s --retries=3 \
  CMD wget -qO- http://localhost:3000/health || exit 1

CMD ["node", "server.js"]
```

(Multi-stage builds get full treatment in Module 11.)

---

## 7. Real-World Use Cases

- Companies maintain a shared `Dockerfile.template` or base images that encode org-wide standards (non-root user, healthcheck, labels for compliance scanning)
- `ARG`-based version pinning allows the same Dockerfile to build images for Node 18 and Node 20 in parallel CI matrix builds

---

## 8. Production Use Cases

- `HEALTHCHECK` + `--restart unless-stopped` = self-healing single-host deployments
- `USER node` + `--read-only` filesystem flag at runtime = hardened containers resistant to tampering
- BuildKit secret mounts for private npm registries / private git repos during build, without leaking credentials

---

## 9. Common Mistakes

1. `COPY . .` before `RUN npm ci` — busts the dependency cache on every source change
2. Using shell-form `CMD`/`ENTRYPOINT` — breaks signal handling
3. Putting secrets in `ENV` or `ARG` used in `RUN` — leaks into image layers
4. Running as root by default — security risk
5. Not using `.dockerignore` — copies `node_modules`, `.git`, `.env` into the build context (slow builds, potential secret leakage)
6. Multiple `RUN apt-get update` / `RUN apt-get install` in separate layers — bloats image and can cause stale package lists

---

## 10. Best Practices Checklist

- [ ] Pin base image version (`node:18.19.1-alpine3.19`)
- [ ] Use `.dockerignore`
- [ ] Order `COPY`/`RUN` for optimal cache reuse (deps before source)
- [ ] Use exec form for `CMD`/`ENTRYPOINT`
- [ ] Run as non-root `USER`
- [ ] Add `HEALTHCHECK`
- [ ] Add `LABEL`s for traceability
- [ ] Use BuildKit secrets for any credentials needed at build time
- [ ] Use multi-stage builds to keep final image minimal (Module 11)

---

## 11. Security Considerations

- Non-root `USER` is non-negotiable for production
- Never bake secrets via `ENV`/`ARG`/`COPY`
- Use minimal base images to reduce CVE surface
- Validate `.dockerignore` excludes `.env`, `.git`, `node_modules`, `*.pem`, `*.key`

`.dockerignore` example:
```
node_modules
npm-debug.log
.git
.gitignore
.env
.env.*
*.pem
*.key
Dockerfile*
docker-compose*
README.md
```

---

## 12. Hands-On Labs

- [`labs/lab-01-beginner.md`](./labs/lab-01-beginner.md) — Write a Dockerfile for a simple Express app, instruction by instruction
- [`labs/lab-02-intermediate.md`](./labs/lab-02-intermediate.md) — Cache optimization experiment (measure rebuild times)
- [`labs/lab-03-advanced.md`](./labs/lab-03-advanced.md) — BuildKit secret mounts for private npm packages

---

## 13. Assignments

1. Write a Dockerfile for a TypeScript Express app that: pins Node version via `ARG`, uses a non-root user, has a `HEALTHCHECK`, and uses exec-form `CMD`.
2. Explain (with an example) why `COPY . .` followed by `RUN npm ci` is worse for caching than the reverse order with `package.json` copied first.
3. Take a Dockerfile that uses shell-form `CMD node server.js` and rewrite it to exec form. Test SIGTERM handling differences (relate to Module 05 lab).
4. Write a `.dockerignore` for a typical MERN monorepo with `client/` and `server/` directories.

---

## 14. Interview Questions

**Q1: What's the difference between `CMD` and `ENTRYPOINT`?**
> `CMD` provides default arguments that can be completely overridden by `docker run` arguments. `ENTRYPOINT` defines the command that always runs; `docker run` arguments are appended to it (or override `CMD` if both are defined). Together, `ENTRYPOINT` defines the "executable" and `CMD` defines its "default arguments."

**Q2: Why should you order `COPY package*.json ./` and `RUN npm ci` before `COPY . .`?**
> Docker caches layers based on the instruction and its inputs. If `package.json` hasn't changed, the `npm ci` layer is reused even if source code changed — avoiding a full dependency reinstall on every build. If you `COPY . .` first, any source change invalidates the cache for everything after it, including `npm ci`.

**Q3: Why is exec-form `CMD`/`ENTRYPOINT` preferred over shell form?**
> Shell form (`CMD npm start`) runs the command via `/bin/sh -c`, making the shell PID 1 and your app a child process — signals like SIGTERM may not propagate correctly, causing slow/forced shutdowns. Exec form (`CMD ["node", "server.js"]`) makes your app PID 1 directly, receiving signals as expected.

**Q4: How do you avoid leaking secrets into image layers when you need them at build time (e.g., a private npm token)?**
> Use BuildKit's `--mount=type=secret` feature, which mounts the secret into the build container's filesystem only for the duration of that `RUN` instruction — it's never written to any layer, unlike `ARG`/`ENV` which persist in layer history.

**Q5: Why is `EXPOSE` not sufficient to make a port accessible from outside the container?**
> `EXPOSE` is documentation/metadata only. Actual port publishing requires `-p hostPort:containerPort` (or `-P` to auto-publish all `EXPOSE`d ports to random host ports) at `docker run` time.

---

## 15. Advanced Concepts

- **BuildKit cache mounts** (`--mount=type=cache,target=/root/.npm`) — persist package manager caches across builds without baking them into layers
- **Heredoc syntax** in modern Dockerfiles for multi-line scripts:
  ```dockerfile
  RUN <<EOF
  apk add --no-cache curl
  curl -fsSL https://example.com | sh
  EOF
  ```
- **`COPY --link`**: improves cache efficiency and allows layer reordering without rebuilding
- **SBOM and provenance attestations**: `docker buildx build --sbom=true --provenance=true` for supply-chain security metadata

---

## 16. Summary

- Every Dockerfile instruction has specific build-time vs run-time semantics — know them precisely
- Instruction order drives layer caching efficiency — deps before source
- `CMD`/`ENTRYPOINT` exec form is required for correct signal handling
- `USER`, secrets handling, and `.dockerignore` are foundational security practices
- `HEALTHCHECK` and `LABEL` make images production- and tooling-friendly

**Next:** [Module 07 — Volumes](../module-07-volumes/README.md) — persisting data correctly, with MongoDB examples.

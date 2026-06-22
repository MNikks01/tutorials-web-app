# Module 09 — Docker Compose

## Folder Structure

```
module-09-docker-compose/
├── README.md
└── labs/
    ├── lab-01-beginner.md
    ├── lab-02-intermediate.md
    └── lab-03-advanced.md
```

---

## 1. Introduction

Up to now, every multi-container example has been a sequence of `docker run`, `docker network create`, `docker volume create` commands typed by hand. Docker Compose lets you describe an entire multi-container application — services, networks, volumes, environment variables, secrets — declaratively in a single `compose.yaml` file, and bring it up or down with one command.

---

## 2. Why This Topic Exists

Manually running `docker network create`, then `docker run` for Mongo with the right volume and network, then `docker run` for Redis, then `docker run` for the API with the right env vars and depends-on-ordering, is error-prone and not reproducible. Compose exists to make multi-container setups **declarative, version-controlled, and reproducible** — `git clone` + `docker compose up` should bring up the whole stack.

---

## 3. Problem It Solves

- "I have to remember 6 different `docker run` commands with specific flags every time" → one `compose.yaml`
- "I need my dev environment to match my teammate's exactly" → commit `compose.yaml` to git
- "I need to bring up Node + MongoDB + Redis together, networked correctly, with one command" → `docker compose up`
- "I need different configs for dev vs prod" → multiple compose files with overrides

---

## 4. Internal Architecture

```mermaid
graph TB
    subgraph "compose.yaml"
        Services[services:]
        Networks[networks:]
        Volumes[volumes:]
    end
    Compose["docker compose CLI<br/>(client-side orchestrator)"] -->|reads| Services
    Compose -->|reads| Networks
    Compose -->|reads| Volumes
    Compose -->|"translates to docker API calls:<br/>create networks, volumes,<br/>then containers in dependency order"| Engine[Docker Engine API]
    Engine --> C1[api container]
    Engine --> C2[mongo container]
    Engine --> C3[redis container]
    Engine --> N1[project_default network]
    Engine --> V1[mongo-data volume]
```

**Key insight:** Compose is **not a separate runtime** — it's a CLI tool that translates YAML into the same Docker Engine API calls (`docker network create`, `docker volume create`, `docker run`-equivalents) you'd otherwise issue manually. Everything you've learned about networks, volumes, and containers applies directly.

---

## 5. Anatomy of a `compose.yaml`

```yaml
name: mern-stack   # project name (prefixes resource names)

services:
  api:
    build: ./api                  # build from Dockerfile, or use `image:`
    ports:
      - "3000:3000"
    environment:
      - MONGO_URL=mongodb://mongo:27017/app
      - REDIS_URL=redis://redis:6379
    depends_on:
      mongo:
        condition: service_healthy
      redis:
        condition: service_started
    networks:
      - app-net

  mongo:
    image: mongo:6
    volumes:
      - mongo-data:/data/db
    healthcheck:
      test: ["CMD", "mongosh", "--eval", "db.runCommand('ping')"]
      interval: 10s
      timeout: 5s
      retries: 5
    networks:
      - app-net

  redis:
    image: redis:7-alpine
    networks:
      - app-net

networks:
  app-net:
    driver: bridge

volumes:
  mongo-data:
```

---

## 6. Services

Each top-level entry under `services:` becomes one container (or more, if scaled). Key fields:

| Field | Purpose |
|---|---|
| `image` | Use a pre-built image |
| `build` | Build from a Dockerfile (`context`, `dockerfile`, `args`) |
| `ports` | Equivalent to `-p` |
| `environment` / `env_file` | Equivalent to `-e` / `--env-file` |
| `volumes` | Equivalent to `-v` |
| `networks` | Which networks to attach to |
| `depends_on` | Startup ordering (with optional health-based conditions) |
| `restart` | Restart policy (`no`, `always`, `on-failure`, `unless-stopped`) |
| `command` | Override the image's default command |
| `healthcheck` | Same as Dockerfile `HEALTHCHECK`, but overridable per-environment |

### Build example

```yaml
services:
  api:
    build:
      context: ./api
      dockerfile: Dockerfile
      args:
        NODE_ENV: production
    image: myorg/api:1.0   # also tag the built image
```

---

## 7. Networks

By default, Compose creates **one network per project** (named `<project>_default`), and every service is attached to it automatically — they can resolve each other by **service name** (which is exactly the DNS-by-name behavior from Module 08, automatic here).

```yaml
networks:
  frontend-net:
  backend-net:

services:
  web:
    networks: [frontend-net, backend-net]
  api:
    networks: [backend-net]
  mongo:
    networks: [backend-net]
```

This directly implements the secure topology from Module 08: `mongo` is unreachable from `frontend-net`.

---

## 8. Volumes

```yaml
services:
  mongo:
    volumes:
      - mongo-data:/data/db                    # named volume
      - ./init-scripts:/docker-entrypoint-initdb.d:ro  # bind mount

volumes:
  mongo-data:    # declared here, managed by Compose (project-prefixed name)
```

`docker compose down` leaves volumes intact; `docker compose down -v` removes them — same semantics as Module 07, just declarative.

---

## 9. Environment Variables and `.env` Files

Compose automatically loads a `.env` file in the project directory for variable substitution in `compose.yaml`:

```bash
# .env
MONGO_VERSION=6
API_PORT=3000
```

```yaml
services:
  mongo:
    image: "mongo:${MONGO_VERSION}"
  api:
    ports:
      - "${API_PORT}:3000"
    env_file:
      - .env.api   # separate file injected as container env vars
```

**Important distinction:**
- `.env` (project root) → substitutes `${VARS}` *inside* `compose.yaml` itself
- `env_file:` → injects variables *into the container's environment* at runtime

---

## 10. Secrets

```yaml
services:
  mongo:
    image: mongo:6
    secrets:
      - mongo_root_password
    environment:
      MONGO_INITDB_ROOT_PASSWORD_FILE: /run/secrets/mongo_root_password

secrets:
  mongo_root_password:
    file: ./secrets/mongo_root_password.txt
```

Docker mounts the secret file at `/run/secrets/mongo_root_password` inside the container (tmpfs, not in the image or `docker inspect` env output) — far safer than putting passwords in `environment:`.

---

## 11. Building the Node + MongoDB + Redis Stack (Full Example)

**Project structure:**
```
mern-stack/
├── compose.yaml
├── .env
├── api/
│   ├── Dockerfile
│   ├── package.json
│   └── server.js
└── secrets/
    └── mongo_root_password.txt
```

**`api/server.js`:**
```javascript
const express = require('express');
const mongoose = require('mongoose');
const redis = require('redis');

const app = express();

mongoose.connect(process.env.MONGO_URL)
  .then(() => console.log('MongoDB connected'))
  .catch(e => console.error('Mongo error', e.message));

const redisClient = redis.createClient({ url: process.env.REDIS_URL });
redisClient.connect()
  .then(() => console.log('Redis connected'))
  .catch(e => console.error('Redis error', e.message));

app.get('/health', (req, res) => {
  res.json({
    mongo: mongoose.connection.readyState === 1,
    redis: redisClient.isReady
  });
});

app.listen(3000, () => console.log('API listening on 3000'));
```

**`api/Dockerfile`** (multi-stage, preview of Module 11):
```dockerfile
FROM node:18-alpine AS deps
WORKDIR /app
COPY package*.json ./
RUN npm ci --omit=dev

FROM node:18-alpine
WORKDIR /app
COPY --from=deps /app/node_modules ./node_modules
COPY . .
USER node
EXPOSE 3000
HEALTHCHECK --interval=10s --timeout=3s CMD wget -qO- http://localhost:3000/health || exit 1
CMD ["node", "server.js"]
```

**`compose.yaml`:**
```yaml
name: mern-stack

services:
  api:
    build: ./api
    ports:
      - "3000:3000"
    environment:
      MONGO_URL: mongodb://mongo:27017/app
      REDIS_URL: redis://redis:6379
    depends_on:
      mongo:
        condition: service_healthy
      redis:
        condition: service_healthy
    networks:
      - app-net
    restart: unless-stopped

  mongo:
    image: mongo:6
    volumes:
      - mongo-data:/data/db
    healthcheck:
      test: ["CMD", "mongosh", "--eval", "db.runCommand('ping').ok"]
      interval: 10s
      timeout: 5s
      retries: 5
    networks:
      - app-net

  redis:
    image: redis:7-alpine
    healthcheck:
      test: ["CMD", "redis-cli", "ping"]
      interval: 10s
      timeout: 3s
      retries: 5
    networks:
      - app-net

networks:
  app-net:
    driver: bridge

volumes:
  mongo-data:
```

**Bring it up:**
```bash
docker compose up -d --build
docker compose ps
docker compose logs -f api
curl localhost:3000/health
docker compose down        # stop and remove containers/networks (keeps volumes)
docker compose down -v      # also remove volumes
```

---

## 12. Essential `docker compose` Commands

```bash
docker compose up -d              # create and start everything, detached
docker compose up -d --build      # rebuild images first
docker compose down               # stop and remove containers/networks
docker compose down -v            # also remove volumes
docker compose ps                 # list project containers
docker compose logs -f [service]  # follow logs
docker compose exec api sh        # shell into a running service
docker compose restart api        # restart one service
docker compose build               # build images without starting
docker compose config              # validate and print resolved config
```

---

## 13. Real-World Use Cases

- Local development environments for full-stack apps — one `docker compose up` replaces a README full of setup steps
- CI pipelines spin up `compose.yaml`-defined dependencies (DB, cache) for integration tests, then `docker compose down -v`
- Multiple `compose.*.yaml` overlay files for dev/staging/prod variations (`docker compose -f compose.yaml -f compose.prod.yaml up`)

---

## 14. Production Use Cases

- Compose is widely used for **single-host production deployments** (small apps, internal tools) via `docker compose up -d` on an EC2 instance
- For multi-host/scaled production, the same conceptual model (services, declarative config) carries directly into **Kubernetes manifests** — Module 20 draws this parallel explicitly
- `docker compose -f compose.yaml -f compose.prod.yaml up -d` pattern: base file + environment-specific overrides

---

## 15. Common Mistakes

1. Putting secrets directly in `environment:` in `compose.yaml` committed to git
2. Forgetting `depends_on` only controls **start order**, not "wait until ready" — without `condition: service_healthy`, the API container can start before MongoDB is accepting connections
3. Not using named volumes for databases — `docker compose down -v` then wipes everything unintentionally, or bind-mounting to inconsistent paths
4. Running `docker compose down -v` in production thinking it's the same as `down` — **destroys all data**
5. Relying on the `version:` key — it's deprecated in modern Compose Spec; omit it

---

## 16. Best Practices

- Use `condition: service_healthy` with proper `healthcheck:` blocks for dependency ordering
- Keep secrets in `secrets:` blocks or external secret managers, never in `environment:`
- Separate `compose.yaml` (base) from `compose.override.yaml` (local dev tweaks, gitignored) and `compose.prod.yaml`
- Use `.dockerignore` in build contexts referenced by `build:`
- Pin image versions (`mongo:6.0.12`, not `mongo:latest`)

---

## 17. Security Considerations

- Never publish database ports unless explicitly needed for local debugging — and remove before production
- Use Docker secrets (or external vaults) instead of plaintext env vars for credentials
- Run application containers as non-root (`USER node` in Dockerfile, Module 06)
- Scope networks so databases are unreachable from "frontend" networks (Module 08 pattern, expressed declaratively here)

---

## 18. Hands-On Labs

- [`labs/lab-01-beginner.md`](./labs/lab-01-beginner.md) — Convert manual `docker run` commands to a `compose.yaml`
- [`labs/lab-02-intermediate.md`](./labs/lab-02-intermediate.md) — Multi-network Compose stack with healthchecks and `depends_on`
- [`labs/lab-03-advanced.md`](./labs/lab-03-advanced.md) — Secrets, `.env` files, and dev/prod overlay files

---

## Assignments

1. Take the `docker run` commands from Module 08's lab-01 (mongo + api on `app-net`) and convert them into a `compose.yaml`.
2. Add a `redis` service to your compose file, with a healthcheck, and make `api` depend on it being healthy.
3. Create `compose.override.yaml` that adds a bind mount of your source code for live-reload in dev, without modifying the base `compose.yaml`.
4. Explain the difference between `docker compose down` and `docker compose down -v`, and write a one-sentence policy for when each is safe to run.

---

## Interview Questions

**Q1: Is Docker Compose a separate runtime/orchestrator from the Docker Engine?**
> No — Compose is a client-side tool that parses `compose.yaml` and issues the same Docker Engine API calls (`create network`, `create volume`, `create`/`start container`) you could issue manually. It's a declarative wrapper, not a new runtime.

**Q2: How do services in the same Compose project resolve each other?**
> Compose creates a default project network (a user-defined bridge) and attaches all services to it. Docker's embedded DNS (Module 08) resolves service names to container IPs automatically.

**Q3: What's the difference between `depends_on` with and without `condition: service_healthy`?**
> Plain `depends_on` only waits for the dependency container to **start** (be in `running` state), not for the application inside to be ready. `condition: service_healthy` waits until the dependency's `healthcheck` reports healthy — critical for databases that take time to accept connections after the process starts.

**Q4: How should secrets be handled in Compose, and why not just use `environment:`?**
> Use the `secrets:` top-level key, which mounts secret files at `/run/secrets/<name>` (tmpfs). `environment:` values are visible via `docker inspect` and often end up in logs or shell history; secrets files are more isolated and not part of the container's process environment by default.

**Q5: What happens to named volumes when you run `docker compose down` vs `docker compose down -v`?**
> `down` stops and removes containers and the project's networks but **leaves named volumes intact** — data persists. `down -v` additionally removes volumes — **all data in those volumes is deleted**.

---

## Advanced Concepts

- **Compose Spec**: the modern, tool-agnostic YAML schema (no `version:` key needed) — Compose, but also other tools, can consume it
- **Profiles** (`profiles:` on a service): conditionally include services (e.g., a `debug` profile with a database admin UI, only started with `--profile debug`)
- **`docker compose watch`**: newer feature for automatic rebuild/sync on file changes — a built-in alternative to bind-mount-based dev workflows

---

## Summary

- Compose translates declarative YAML into the same Engine API calls as manual `docker run`/`network`/`volume` commands
- Services on the default project network resolve each other by name automatically
- `depends_on` + `healthcheck` = correct startup ordering for databases
- Secrets and `.env` files keep credentials out of `compose.yaml`
- `down` vs `down -v` is the most consequential command distinction — know it cold

**Next:** [Module 10 — Container Registries](../module-10-container-registries/README.md) — Docker Hub, ECR, private registries, and tagging strategies.

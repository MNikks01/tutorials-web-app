# Module 11 — Multi-Stage Builds

## Folder Structure

```
module-11-multi-stage-builds/
├── README.md
└── labs/
    ├── lab-01-beginner.md
    ├── lab-02-intermediate.md
    └── lab-03-advanced.md
```

---

## 1. Introduction

Multi-stage builds let a single Dockerfile use multiple `FROM` stages — one for building/compiling (with all the dev tools, source, and build dependencies), and a final, minimal stage that contains only what's needed at runtime. This module focuses on Node.js and TypeScript image size optimization.

---

## 2. Why This Topic Exists

A naive Node.js Dockerfile:

```dockerfile
FROM node:18
WORKDIR /app
COPY . .
RUN npm install
CMD ["node", "server.js"]
```

This image includes: `devDependencies` (TypeScript, ESLint, test frameworks, etc.), the full `node:18` image (~1GB, includes build tools, npm cache), source `.ts` files that need to be compiled, and potentially `.git`, test files, documentation. None of this is needed to *run* the app. Multi-stage builds exist to **separate "what's needed to build" from "what's needed to run."**

---

## 3. Problem It Solves

- "My Node image is 1.2GB and takes forever to push/pull" → multi-stage + alpine final stage → often under 150MB
- "I need TypeScript compiled but don't want `tsc`/`@types/*` in production" → build stage compiles, final stage copies only `dist/`
- "I want a smaller attack surface in production" → fewer packages = fewer CVEs (Module 15)

---

## 4. Internal Architecture

```mermaid
graph TB
    subgraph "Stage 1: builder (node:18)"
        A[COPY package*.json] --> B[RUN npm ci]
        B --> C[COPY src/]
        C --> D[RUN npm run build -> dist/]
    end
    subgraph "Stage 2: deps (node:18-alpine)"
        E[COPY package*.json] --> F["RUN npm ci --omit=dev"]
    end
    subgraph "Stage 3: final (node:18-alpine)"
        G[COPY --from=deps node_modules]
        H[COPY --from=builder dist/]
        G --> I[Final Image]
        H --> I
    end
```

Each `FROM` starts a new build stage with its own filesystem. `COPY --from=<stage>` pulls specific files/directories from an earlier stage into the current one. Only the **final stage** becomes the resulting image — earlier stages exist only during the build and are discarded (though cached for rebuilds).

---

## 5. Basic Multi-Stage Pattern (Plain Node.js)

```dockerfile
# Stage 1: install all deps (including dev) and run any build step
FROM node:18-alpine AS builder
WORKDIR /app
COPY package*.json ./
RUN npm ci
COPY . .
# (no build step needed for plain JS, but shown for parity with TS example)

# Stage 2: production deps only
FROM node:18-alpine AS deps
WORKDIR /app
COPY package*.json ./
RUN npm ci --omit=dev

# Stage 3: final minimal image
FROM node:18-alpine
WORKDIR /app
COPY --from=deps /app/node_modules ./node_modules
COPY --from=builder /app/src ./src
COPY package*.json ./
USER node
EXPOSE 3000
CMD ["node", "src/server.js"]
```

---

## 6. TypeScript Backend Multi-Stage Build

```dockerfile
# ---- Stage 1: build ----
FROM node:18-alpine AS builder
WORKDIR /app
COPY package*.json tsconfig.json ./
RUN npm ci
COPY src ./src
RUN npm run build          # tsc -> dist/

# ---- Stage 2: production deps ----
FROM node:18-alpine AS deps
WORKDIR /app
COPY package*.json ./
RUN npm ci --omit=dev

# ---- Stage 3: final ----
FROM node:18-alpine
WORKDIR /app
ENV NODE_ENV=production
COPY --from=deps /app/node_modules ./node_modules
COPY --from=builder /app/dist ./dist
COPY package.json ./
USER node
EXPOSE 3000
HEALTHCHECK --interval=30s --timeout=3s CMD wget -qO- http://localhost:3000/health || exit 1
CMD ["node", "dist/server.js"]
```

**What's NOT in the final image:** TypeScript compiler, `@types/*` packages, `src/*.ts` files, `tsconfig.json`, `devDependencies`, npm cache from `npm ci` (each stage's layers are discarded except what's explicitly `COPY --from`'d).

---

## 7. Image Size Comparison

```bash
docker build -t myapp:naive -f Dockerfile.naive .
docker build -t myapp:multistage -f Dockerfile.multistage .
docker images | grep myapp
```

Typical results:

| Approach | Base | Approx. size |
|---|---|---|
| Naive (`node:18`, all deps, source) | `node:18` (Debian) | ~1.1 GB |
| Multi-stage (`node:18-alpine`, prod deps, `dist/` only) | `node:18-alpine` | ~150-180 MB |
| Multi-stage + `node:18-slim` (Debian-based, smaller than full) | `node:18-slim` | ~250 MB |

---

## 8. Build Caching Across Stages

Multi-stage builds compose with the layer caching from Module 06:

```dockerfile
FROM node:18-alpine AS builder
WORKDIR /app
COPY package*.json ./        # cache layer - invalidated only if package.json changes
RUN npm ci
COPY src ./src                # cache layer - invalidated when source changes
RUN npm run build
```

If only `src/` changes, `npm ci` is skipped (cache hit) — the build only re-runs `COPY src` and `npm run build`.

---

## 9. Targeting a Specific Stage

```bash
# Build only up to the 'builder' stage (useful for running tests in CI)
docker build --target builder -t myapp:test-stage .
docker run --rm myapp:test-stage npm test
```

This is the basis of CI patterns: build the `builder` stage, run tests against it, and only build the final stage (and push) if tests pass.

---

## 10. Real-World Use Cases

- React frontend: Stage 1 runs `npm run build` (Vite/CRA) producing static files; Stage 2 is `nginx:alpine` serving those static files — final image has no Node.js at all
- Go/Rust backends: Stage 1 compiles a static binary; Stage 2 is `scratch` or `distroless` — final image is just the binary (a few MB)

```dockerfile
# React frontend example
FROM node:18-alpine AS builder
WORKDIR /app
COPY package*.json ./
RUN npm ci
COPY . .
RUN npm run build

FROM nginx:alpine
COPY --from=builder /app/dist /usr/share/nginx/html
EXPOSE 80
CMD ["nginx", "-g", "daemon off;"]
```

---

## 11. Production Use Cases

- CI pipelines build and test against the `builder` stage, then build+push only the final stage — avoiding shipping test frameworks
- Distroless final images (`gcr.io/distroless/nodejs18`) — even smaller than alpine, no shell/package manager at all (harder to debug, but minimal attack surface)

---

## 12. Common Mistakes

1. `COPY . .` in the builder stage before `COPY package*.json` + `npm ci` — breaks layer caching (any source change invalidates the dependency install layer)
2. Forgetting `--omit=dev` in the deps stage — ships `devDependencies` to production unnecessarily
3. Not using `.dockerignore` — copies `node_modules`, `.git`, `dist` from the host into the build context, bloating it and potentially causing stale-file bugs
4. Using `node:18` (Debian, large) for the final stage when `node:18-alpine` or `-slim` would work
5. Forgetting `USER node` in the final stage (security, Module 06/15)

---

## 13. Best Practices

- Order Dockerfile instructions from least-to-most frequently changing (deps before source)
- Use named stages (`AS builder`, `AS deps`) for clarity and `--target` support
- Final stage: alpine/slim/distroless base, prod deps only, non-root user, healthcheck
- Use `--target` in CI to run tests against the builder stage before building/pushing the final image

---

## 14. Security Considerations

- Smaller final images = fewer packages = smaller CVE surface (Module 15's scanning will report fewer findings)
- Multi-stage prevents build-time secrets (npm tokens, Module 06's BuildKit secret mounts) from ever reaching the final image's layers
- Distroless images have no shell — `docker exec ... sh` won't work, which is good for security but harder to debug (trade-off to discuss with your team)

---

## 15. Hands-On Labs

- [`labs/lab-01-beginner.md`](./labs/lab-01-beginner.md) — Convert a single-stage Node Dockerfile to multi-stage, compare sizes
- [`labs/lab-02-intermediate.md`](./labs/lab-02-intermediate.md) — TypeScript backend multi-stage build with `--target` for testing
- [`labs/lab-03-advanced.md`](./labs/lab-03-advanced.md) — React frontend multi-stage build served by nginx, full size analysis

---

## Assignments

1. Take any single-stage Node.js Dockerfile from earlier modules and convert it to multi-stage. Measure the size difference with `docker images`.
2. Write a multi-stage Dockerfile for a TypeScript Express app with a `--target builder` usable for `npm test` in CI.
3. Build the same app with `node:18`, `node:18-alpine`, and a distroless base for the final stage. Compare sizes and document what breaks (if anything) with distroless.
4. Explain how multi-stage builds interact with the BuildKit secret mounts from Module 06 — why is a multi-stage build alone NOT sufficient to keep a secret out of the final image if you `COPY` it carelessly?

---

## Interview Questions

**Q1: What problem do multi-stage builds solve that `.dockerignore` and `RUN rm` don't?**
> `RUN rm -rf src devDependencies` in a single-stage Dockerfile doesn't reduce image size — OverlayFS layers are additive; the deleted files still exist in earlier layers and count toward image size (and could be recovered). Multi-stage builds physically exclude those layers from the final image because the final stage is a fresh `FROM` with only explicitly `COPY --from`'d files.

**Q2: How does `COPY --from=builder` work across stages?**
> Each `FROM` in a Dockerfile starts a new, independent build stage with its own filesystem and layer history. `COPY --from=<stage-name-or-index> <src> <dest>` copies files from a previous stage's filesystem (at the point that stage finished) into the current stage — without bringing along that stage's layer history.

**Q3: Why copy `package*.json` and run `npm ci` before `COPY . .`?**
> Docker layer caching is based on instruction + content hash, in order. If `package*.json` is copied and `npm ci` run first, that layer is cached and reused as long as dependencies don't change — even if source code changes constantly. Copying everything first means any source change invalidates the (expensive) `npm ci` layer.

**Q4: What's `--target` used for?**
> `docker build --target <stage>` builds only up to a named stage, stopping there. Useful for CI: build the `builder` stage (which has dev dependencies and source) to run tests, separate from building the lean final production image.

**Q5: What are the trade-offs of using a distroless base image for the final stage?**
> Pros: minimal attack surface, smaller size, fewer CVEs (no shell, package manager, or unnecessary binaries). Cons: harder to debug (`docker exec ... sh` doesn't work), some tools/health checks that assume a shell need rework (e.g., `HEALTHCHECK CMD wget` won't work without wget — need `CMD-SHELL` alternatives or a Node-based healthcheck script).

---

## Advanced Concepts

- **Distroless images** (`gcr.io/distroless/nodejs18-debian12`): contain only the Node runtime and your app, no shell/package manager
- **BuildKit cache mounts** (`RUN --mount=type=cache,target=/root/.npm npm ci`): persist npm's cache across builds without it ending up in any layer
- **Cross-compilation in multi-stage** (more relevant for Go/Rust, but conceptually: build for `linux/amd64` on an `arm64` CI runner using `--platform` flags in `FROM`)

---

## Summary

- Multi-stage builds separate build-time tooling/dependencies from the runtime image
- Typical Node.js result: ~1GB → ~150MB
- `COPY --from=<stage>` is the key mechanism; `--target` enables CI testing against intermediate stages
- Combine with alpine/slim/distroless bases, non-root users, and `.dockerignore` for production-grade images

**Next:** [Module 12 — Production Node.js](../module-12-production-nodejs/README.md) — Dockerizing Express, REST, GraphQL, and TypeScript backends end-to-end.

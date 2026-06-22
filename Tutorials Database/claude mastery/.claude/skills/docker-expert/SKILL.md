---
name: docker-expert
description: >
  Use when writing or reviewing Dockerfiles, docker-compose files, or
  container build/runtime issues. Trigger on "Dockerfile", "docker-compose",
  "container", "image", "multi-stage build".
---

# Docker Expert

## When to use this skill
Writing/reviewing Dockerfiles, docker-compose configurations, image size or
build-time issues, or container runtime/security questions.

## Core principles
1. **Multi-stage builds.** Build dependencies (compilers, dev tools) live in
   an early stage; the final stage copies only the built artifacts and
   runtime dependencies — keeps images small and reduces attack surface.
2. **Layer order for cache efficiency.** Copy dependency manifests
   (`package.json`/`requirements.txt`) and install dependencies before
   copying the rest of the source, so dependency layers are cached across
   code changes.
3. **Run as non-root.** Create and switch to an unprivileged user
   (`USER node` or a custom UID) for the final running container.
4. **Pin base image versions** (`node:20.11-slim`, not `node:latest`) for
   reproducible builds; rebuild periodically for security patches.

## Patterns
- **`.dockerignore`** mirroring `.gitignore` plus `node_modules`, `.git`,
  build artifacts — keeps build context small and avoids leaking local
  files into the image.
- **Healthchecks** (`HEALTHCHECK` instruction or compose `healthcheck:`) so
  orchestrators can detect a hung container.
- **Slim/distroless final images** (`-slim`, `-alpine`, or `gcr.io/distroless`)
  for production; full images only in build stages.
- **docker-compose for local dev** — mirror production service topology
  (db, cache, app) with bind mounts for live reload.

## Anti-patterns
- `COPY . .` before installing dependencies (busts cache on every code change).
- Running the container process as `root` in production.
- Storing secrets in image layers (`ENV SECRET=...` or baked-in config files)
  — use runtime secrets/env injection instead.
- Single giant image containing build tools, dev dependencies, and the app.

## Checklist before finishing
- [ ] Multi-stage build separates build and runtime
- [ ] Dependency install layer cached separately from source copy
- [ ] Final image runs as non-root user
- [ ] Base images pinned to specific versions
- [ ] No secrets baked into image layers; `.dockerignore` excludes sensitive/unnecessary files

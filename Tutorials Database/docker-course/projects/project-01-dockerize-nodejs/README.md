# Project 01 — Dockerize a Node.js REST API

## Overview

Take a simple Express REST API (or write a new one) and containerize it production-style: multi-stage build, non-root user, small final image, proper `.dockerignore`, and a healthcheck. This is the foundation every later project builds on.

**Primary Modules:** 02 (Fundamentals), 04 (Images), 05 (Containers), 06 (Dockerfile), 11 (Multi-Stage Builds)

## Requirements

Build (or reuse) an Express API with at least:

- `GET /health` — returns `200 ok`
- `GET /api/items` — returns a JSON array (in-memory data is fine)
- `POST /api/items` — adds an item
- A `package.json` with a `test` script (even a trivial test) and a `start` script

## Acceptance Criteria

- [ ] Multi-stage `Dockerfile`: a `deps`/`build` stage and a slim `production` stage (Module 11)
- [ ] Final image based on `node:18-alpine` or smaller
- [ ] Runs as a non-root user (`USER node`)
- [ ] `.dockerignore` excludes `node_modules`, `.git`, logs, `.env`
- [ ] `HEALTHCHECK` instruction pointing at `/health`
- [ ] Image size documented (before/after multi-stage — use `docker images` and `dive`)
- [ ] `docker run` with `--read-only` and `--tmpfs /tmp` works without errors
- [ ] README documents: how to build, run, test, and the final image size

## Suggested Architecture

```mermaid
graph LR
    Dev[Source code] -->|docker build| Builder[Builder stage<br/>node:18 - npm ci, npm run build]
    Builder -->|copy artifacts only| Prod[Production stage<br/>node:18-alpine - USER node]
    Prod -->|docker run| Container[Running container<br/>read-only, healthcheck]
```

## Implementation Guide

1. **Scaffold the API** (or reuse one from Module 12's labs) with the four endpoints above.
2. **Write `.dockerignore`** first (Module 16 lesson: this affects build context size and cache).
3. **Write a multi-stage Dockerfile**:
   - Stage `deps`: `FROM node:18-alpine`, `COPY package*.json .`, `RUN npm ci`
   - Stage `production`: `FROM node:18-alpine`, copy `node_modules` and source from `deps`, `USER node`, `EXPOSE 3000`, `HEALTHCHECK`, `CMD`
4. **Build and measure**: `docker build -t project01-api .` then `docker images project01-api` — note the size.
5. **Run hardened**: `docker run -d -p 3000:3000 --read-only --tmpfs /tmp --cap-drop ALL --name api project01-api`
6. **Verify**: `curl localhost:3000/health`, `curl localhost:3000/api/items`, `docker inspect --format='{{json .State.Health}}' api`
7. **Inspect layers**: `docker history project01-api` and (optionally) `dive project01-api` to confirm no unnecessary layers.

## Stretch Goals

- Add a `Dockerfile.dev` with hot-reload (`nodemon`) and a bind mount for development, contrasted with the production image
- Add a basic Jest test suite and a `test` build stage that runs it during `docker build`
- Document the exact `docker history` output showing layer sizes, and explain in your README why each layer is the size it is

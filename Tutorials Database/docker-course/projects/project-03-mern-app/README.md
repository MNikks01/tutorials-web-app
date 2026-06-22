# Project 03 — Full MERN Stack with Docker Compose

## Overview

Combine Projects 01 and 02 into a complete MERN application: a React client, an Express/Node API, and MongoDB, all orchestrated with Docker Compose, communicating over a custom network with proper environment configuration.

**Primary Modules:** 08 (Networking), 09 (Compose), 13 (Production MERN)

## Requirements

- `client/` — a React app (Create React App or Vite) with at least one page that fetches data from the API
- `api/` — an Express API (extend Project 01) with MongoDB connectivity via Mongoose
- MongoDB — extend Project 02's setup
- A `docker-compose.yml` orchestrating all three

## Acceptance Criteria

- [ ] Three services: `client`, `api`, `mongo`, each with its own Dockerfile
- [ ] Custom bridge network(s) — consider separating a `frontend-net` (client <-> api) and `backend-net` (api <-> mongo), with mongo NOT exposed to the client network
- [ ] `api` connects to `mongo` using the service name as hostname (Compose DNS) — no hardcoded IPs
- [ ] Environment variables managed via `.env` file(s), not hardcoded in `docker-compose.yml`
- [ ] `client` built with multi-stage Dockerfile (build stage with Node, serve stage with Nginx)
- [ ] `docker compose up` brings up the full stack; visiting the client in a browser successfully displays data fetched from the API, which reads from MongoDB
- [ ] `docker compose down -v` and `docker compose up` again — data should NOT persist (named volume removed) unless you explicitly choose to keep the volume — document this behavior
- [ ] README includes an architecture diagram (Mermaid) and a table of all environment variables

## Suggested Architecture

```mermaid
graph TB
    User[Browser] --> Client[client - Nginx serving React build - port 80]
    Client -->|/api proxy or CORS| API[api - Express - port 3000]
    API --> Mongo[(mongo - port 27017)]

    subgraph "frontend-net"
        Client
        API
    end
    subgraph "backend-net"
        API
        Mongo
    end
```

## Implementation Guide

1. Scaffold `client/` (Vite + React recommended for smaller builds) with a component that calls `fetch('/api/items')`
2. Scaffold/extend `api/` with a Mongoose model and `GET/POST /api/items` backed by MongoDB
3. Write `client/Dockerfile`: build stage (`node:18-alpine`, `npm run build`) + serve stage (`nginx:alpine`, copy `dist/` to `/usr/share/nginx/html`)
4. Write an `nginx.conf` that proxies `/api/*` to `http://api:3000` (this avoids CORS issues entirely — Module 08 networking + Module 13 production patterns)
5. Write `api/Dockerfile` (reuse Project 01's pattern)
6. Write `docker-compose.yml`:
   - Define `frontend-net` and `backend-net` (both `driver: bridge`)
   - `mongo` service: only on `backend-net`, named volume for `/data/db`
   - `api` service: on both networks, `environment`/`env_file` for `MONGO_URI`
   - `client` service: on `frontend-net`, `ports: ["80:80"]`
7. `docker compose up --build`, open `http://localhost`, confirm data flows end-to-end
8. Test the network isolation: `docker compose exec client ping mongo` should **fail** (client is not on `backend-net`) — this proves your isolation works
9. Document everything in your project README

## Stretch Goals

- Add Redis as a caching layer (extra service + network membership)
- Add a `docker-compose.override.yml` for local dev (bind mounts + hot reload) vs the base file for "production-like" mode
- Add resource limits (`mem_limit`, `cpus`) to each service and document why you chose those values

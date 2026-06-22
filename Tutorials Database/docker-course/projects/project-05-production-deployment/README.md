# Project 05 — Production-Hardened Deployment

## Overview

Take the MERN stack from Project 03 and harden it to production standards: secrets management, resource limits, security restrictions, log rotation, and a production vs. development Compose split. This project is where "it works on my machine" becomes "this is how it would actually run in production."

**Primary Modules:** 12 (Production Node.js), 15 (Security), 16 (Performance Optimization)

## Requirements

Take Project 03's `docker-compose.yml` and produce:

- `docker-compose.yml` — base configuration shared by all environments
- `docker-compose.override.yml` — local development overrides (bind mounts, exposed ports for debugging, hot reload)
- `docker-compose.prod.yml` — production overrides (resource limits, security restrictions, logging config, no exposed debug ports)

## Acceptance Criteria

- [ ] Docker secrets (or `secrets:` in Compose backed by files) used for `MONGO_ROOT_PASSWORD` and any API keys — never in `environment:` directly in the prod file
- [ ] Every service has `mem_limit`/`mem_reservation` and `cpus` set, with values justified in the README (based on actual `docker stats` observations)
- [ ] `api` service runs with `cap_drop: [ALL]`, adding back only what's strictly needed
- [ ] At least one service runs with `read_only: true` plus `tmpfs` for any directories it needs to write to
- [ ] `security_opt: ["no-new-privileges:true"]` on all services
- [ ] Logging configured with `max-size`/`max-file` to prevent disk exhaustion (Module 14)
- [ ] Database service on an `internal: true` network — not reachable from outside the Docker host at all
- [ ] Image vulnerability scan (Trivy or Docker Scout) run against all images, with a documented plan for any findings (fix, accept with justification, or upgrade base image)
- [ ] A `PRODUCTION_CHECKLIST.md` documenting every hardening decision and why

## Suggested Architecture

```mermaid
graph TB
    subgraph "docker-compose.yml + docker-compose.prod.yml"
        Client[client - read-only, resource limited]
        API[api - cap_drop ALL, read-only + tmpfs]
        Mongo[(mongo - internal network only)]
        Secrets[/Docker secrets:<br/>mongo_password, api_key/]
    end
    Client --> API
    API --> Mongo
    Secrets -.mounted at /run/secrets.-> API
    Secrets -.mounted at /run/secrets.-> Mongo
```

## Implementation Guide

1. Create `secrets/mongo_root_password.txt` (and `.gitignore` it!) and reference it via Compose `secrets:`
2. Update the API to read the Mongo password from `/run/secrets/mongo_root_password` (read the file at startup, not from `process.env`)
3. Run `docker stats` against the dev stack under light load (use a tool like `autocannon` or `ab` against the API) to get realistic memory/CPU numbers, then set `mem_limit`/`cpus` with headroom (Module 16)
4. Apply `cap_drop`/`cap_add`, `read_only`+`tmpfs`, and `security_opt` to each service per Module 15's lab pattern
5. Configure `logging:` driver options (`max-size: "10m"`, `max-file: "3"`) for every service
6. Set `mongo`'s network to `internal: true` — verify the `client` container cannot resolve or reach `mongo` directly (only `api` can, on a separate non-internal-but-unpublished network if `api` itself needs external access)
7. Run Trivy against every built image: `trivy image --severity HIGH,CRITICAL <image>` — fix what you can (base image upgrades), document the rest
8. Write `PRODUCTION_CHECKLIST.md` as a table: hardening measure | applied? | notes

## Stretch Goals

- Add `docker-compose.test.yml` with a `test` profile that runs your test suite against the full stack in CI-like conditions
- Generate an SBOM (`docker sbom` or `syft`) for each image and commit it alongside the Dockerfile
- Add a `Makefile` or shell scripts (`./scripts/dev.sh`, `./scripts/prod.sh`) that compose the right combination of `-f` flags

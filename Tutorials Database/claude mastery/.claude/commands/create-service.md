---
description: Scaffold a new microservice (folder structure, Dockerfile, CI entry, health check)
---

Scaffold a new service named `$1`.

Optional `--lang=node|python|go` may appear in `$ARGUMENTS` (default: node).

1. Look for an existing service in this monorepo to use as a template
   (folder structure, Dockerfile, CI workflow, health-check endpoint
   pattern). If none exists, use the conventions appropriate for the
   chosen language and the patterns described in
   `REAL_WORLD_PROJECTS.md` (Project 6/7) and `docker-expert`/`devops-expert`
   skills.
2. Create the service directory `services/$1/` (or the monorepo's
   convention) with:
   - Source entrypoint (`src/index.ts`, `main.py`, `main.go`, etc.)
   - A `/health` endpoint returning 200 when ready
   - Dependency manifest (`package.json`, `requirements.txt`, `go.mod`)
3. Add a multi-stage `Dockerfile` per the `docker-expert` skill (non-root
   user, pinned base image, minimal final image).
4. Add a `docker-compose` entry for local development if a compose file
   exists at the repo root.
5. Add a CI job (or update the existing CI workflow matrix) to build/test
   this new service.
6. Write a `CLAUDE.md` for `services/$1/` describing its purpose,
   structure, and how to run it locally.
7. Summarize files created and next steps (e.g., "add real business logic
   to src/index.ts").

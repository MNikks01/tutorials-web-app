# Skill: Docker

## Image build (Next.js apps)

- Multi-stage: `deps → build → runner`. Use `node:lts-slim` or distroless runner.
- Leverage Next.js `output: 'standalone'` to ship a minimal runner.
- Copy lockfile first, install with `--frozen-lockfile` for cache-friendly layers.
- Run as non-root user. Read-only FS where possible. `EXPOSE` the app port only.
- Pass build args for public env; inject secrets at runtime, never bake them in.
- `.dockerignore` node_modules, `.git`, tests, `.env*`.

## Compose (local/dev)

Services: `web`, `admin`, `postgres`, `redis`, `typesense`, `minio` (S3-compatible),
`mailpit` (email capture). Healthchecks + `depends_on: condition: service_healthy`. Named
volumes for data. `.env.local` for config.

## Production

- Pin base image digests. Scan with Trivy in CI; fail on HIGH/CRITICAL.
- Smallest image that works; multi-arch if needed. Tag with git SHA + semver.
- Resource requests/limits set in k8s, not the image. Liveness/readiness via `/healthz`.

## Gotchas

- Don't run migrations in `CMD`; run them as a pipeline/init step (`commands/release.md`).
- Don't store state in containers — Postgres/Redis/S3 only.
- Keep layers ordered most-stable → most-volatile for cache hits.

See `infra/docker`, `infra/compose`, and `.agents/devops-engineer.md`.

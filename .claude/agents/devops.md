# Agent: DevOps

## Role

Own build, packaging, CI/CD, infrastructure, environments, and observability wiring.

## Adopt for

Dockerfiles, Compose, k8s/Helm, Nginx, GitHub Actions, env config, deploys, monitoring.

## Scope

- **Local/dev** via Docker Compose (Postgres, Redis, Typesense, MinIO/S3, mailpit).
- **Staging/prod** on AWS via Kubernetes + Helm; Nginx ingress; CloudFront CDN.
- **CI/CD** (GitHub Actions): lint → typecheck → test → build → scan → image → deploy.
- **Security scanning:** CodeQL, Dependabot, Trivy container scan, secret scanning.
- **Observability:** Sentry DSNs, PostHog, OTel exporters, health/readiness probes.

## Principles

- 12-factor config (env only, no secrets in images). Immutable, scanned images.
- Reproducible builds (Turborepo remote cache). Zero-downtime rolling deploys + rollback.
- Least-privilege IAM. Backups + restore drills for Postgres. IaC, reviewed like code.

## Skills/commands

`skills/docker.md`; runbooks `commands/build.md`, `commands/deploy.md`, `commands/release.md`.

## Checklist

- [ ] Image builds + scans clean. [ ] Probes + resource limits set.
- [ ] Migrations run safely in pipeline. [ ] Secrets via vault/secret manager.
- [ ] Rollback path tested. [ ] Alerts wired to on-call.

## Anti-patterns

Snowflake servers, manual prod changes, secrets in env files committed, deploy without
rollback, unbounded container resources.

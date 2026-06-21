# Command: Build

## Local dev

```bash
pnpm install                 # install workspace deps
docker compose -f infra/compose/docker-compose.dev.yml up -d   # pg, redis, typesense, minio, mailpit
pnpm db:migrate              # apply Prisma migrations
pnpm db:seed                 # seed dev content
pnpm dev                     # turbo run dev (web + admin)
```

## Quality gate (run before every PR)

```bash
pnpm lint        # eslint
pnpm typecheck   # tsc --noEmit across workspace
pnpm test        # vitest (unit + integration)
pnpm test:e2e    # playwright (optional locally, required in CI)
pnpm build       # turbo run build (next build, standalone output)
```

## Production image

```bash
docker build -f infra/docker/Dockerfile.web   -t docshub/web:$(git rev-parse --short HEAD) .
docker build -f infra/docker/Dockerfile.admin -t docshub/admin:$(git rev-parse --short HEAD) .
trivy image docshub/web:...   # fail on HIGH/CRITICAL
```

## Notes

- Turborepo caches tasks; `--force` to bypass. Remote cache speeds CI.
- Builds are reproducible: lockfile-frozen installs, no network in build stage beyond deps.
- Never bake secrets into images — inject at runtime.

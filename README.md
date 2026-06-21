# DocsHub

A documentation & knowledge SaaS platform — technical docs, setup guides, an AI-tools
directory, and a blog. Reading-first (GitHub Docs × MDN × Stripe Docs × Notion), free +
premium.

## Monorepo (Turborepo + pnpm)

```
apps/
  web      Public reading + SaaS app  (Next.js, :3000)
  admin    Authoring dashboard        (Next.js, :3001)
packages/
  ui       Design system (tokens + components)
  database Prisma schema + client
  auth     RBAC + Auth.js config
  content  MDX pipeline + TOC + search indexer
  shared   Types, Zod schemas, entitlements, utils
  config   eslint / tsconfig / tailwind presets
infra/     docker compose, (k8s/helm to come)
docs/      product documentation (PRD, TDD, strategies, roadmap)
.claude/   AI operating system   ·   .agents/  product-team roles
```

## Getting started

```bash
# 1. Tooling
corepack enable && pnpm install

# 2. Local services (Postgres, Redis, Typesense, MinIO, Mailpit)
docker compose -f infra/compose/docker-compose.dev.yml up -d

# 3. Env + database
cp .env.example .env
pnpm db:migrate        # apply Prisma migrations
pnpm db:seed           # seed dev content

# 4. Run everything
pnpm dev               # web :3000, admin :3001
```

## Common scripts

| Command                               | What                        |
| ------------------------------------- | --------------------------- |
| `pnpm dev`                            | run all apps                |
| `pnpm lint` / `pnpm typecheck`        | quality checks              |
| `pnpm test`                           | unit + integration (Vitest) |
| `pnpm --filter @docshub/web test:e2e` | Playwright E2E              |
| `pnpm build`                          | build all                   |
| `pnpm db:studio`                      | Prisma Studio               |

## Documentation

- **Product/strategy:** [`docs/`](./docs/README.md) — PRD, TDD, diagrams, SEO, security,
  testing, roadmap.
- **Engineering source of truth:** [`.claude/project/`](./.claude/CLAUDE.md) — architecture,
  schema, API contracts, coding standards, tech stack.

## Status

Docs-first complete · monorepo scaffold + Phase 1 (landing page) in progress. See
[`docs/18-roadmap.md`](./docs/18-roadmap.md).

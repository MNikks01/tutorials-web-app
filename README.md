# DocsHub

A documentation & knowledge SaaS platform — technical docs, setup guides, an AI-tools
directory, and a blog. Reading-first (GitHub Docs × MDN × Stripe Docs × Notion), free + premium.

**Stack:** Next.js 15 · React 19 · TypeScript · TailwindCSS · PostgreSQL + Prisma · Auth.js v5 ·
Stripe · AWS S3 · Typesense · Redis (BullMQ) · Resend · PostHog · Sentry · next-intl (en/es) ·
Turborepo + pnpm.

---

## Monorepo layout

```
apps/
  web        Public reading + SaaS app   (Next.js, :3000)
  admin      Authoring dashboard (RBAC)  (Next.js, :3001)
packages/
  ui         Design system (tokens + components)
  database   Prisma schema + client + seed
  auth       Auth.js config + RBAC helpers
  content    MDX/TOC pipeline + Typesense indexer
  shared     Types, Zod schemas, entitlements, utils
  jobs       BullMQ email/job queue + worker
  config     eslint / tsconfig / tailwind presets
infra/
  docker     Dockerfiles (web, admin, worker)
  compose    docker-compose (dev + prod)
  helm       Helm chart (deployments, ingress, migration job, HPA)
  k8s        base namespaces
  nginx      reverse-proxy config
docs/        product documentation (PRD, TDD, strategies, roadmap)
.claude/     AI operating system   ·   .agents/  product-team roles
```

---

## Prerequisites

- **Node.js 20+** and **pnpm 9** (`corepack enable` provides pnpm)
- **Docker** (for the local datastores)

---

## Local development

```bash
# 1. Install dependencies
corepack enable
pnpm install

# 2. Start local services (Postgres, Redis, Typesense, MinIO, Mailpit)
docker compose -f infra/compose/docker-compose.dev.yml up -d

# 3. Configure environment
cp .env.example .env
#   then set AUTH_SECRET (required):
#   openssl rand -base64 32

# 4. Database: apply schema + seed demo content
pnpm db:migrate        # prisma migrate dev (creates the initial migration on first run)
pnpm db:seed           # seeds a Docker doc, AI tools, and a blog post

# 5. Run both apps
pnpm dev               # web → http://localhost:3000   admin → http://localhost:3001
```

Sign in at `http://localhost:3000/sign-in`. To access the admin app, the seeded
`admin@docshub.local` user has the `ADMIN` role — sign in with that email (Mailpit captures the
magic-link at `http://localhost:8025` when Resend is configured; otherwise set an OAuth provider).

### Optional: email/job worker

Email (newsletter confirmation) is sent directly via Resend when no Redis queue is used. To run
the **durable BullMQ worker** (retries/backoff):

```bash
pnpm --filter @docshub/jobs worker
# or via Compose:  docker compose -f infra/compose/docker-compose.dev.yml --profile worker up -d worker
```

### Internationalization

Routes are locale-prefixed (`as-needed`): the default locale (`en`) is unprefixed (`/docs`),
others are prefixed (`/es/docs`). Switch via the header language toggle. Add locales in
`apps/web/i18n/routing.ts` + `apps/web/messages/<locale>.json`.

---

## Environment variables

Everything external is **lazy / fail-soft** — the app builds and runs with only `DATABASE_URL`
and `AUTH_SECRET` set; unset integrations simply no-op. See `.env.example` for the full list.

| Variable                                                                 | Required? | Purpose                                             |
| ------------------------------------------------------------------------ | --------- | --------------------------------------------------- |
| `DATABASE_URL`                                                           | **yes**   | PostgreSQL connection                               |
| `AUTH_SECRET`                                                            | **yes**   | Auth.js session signing (`openssl rand -base64 32`) |
| `AUTH_GITHUB_ID/SECRET`, `AUTH_GOOGLE_ID/SECRET`                         | optional  | OAuth sign-in (enabled per-provider when set)       |
| `RESEND_API_KEY`, `EMAIL_FROM`                                           | optional  | Transactional + newsletter email                    |
| `REDIS_URL`                                                              | optional  | Enables the BullMQ email queue (else direct send)   |
| `TYPESENSE_HOST/PORT/PROTOCOL/API_KEY`                                   | optional  | Search (else Postgres `contains` fallback)          |
| `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET`, `STRIPE_PRICE_PRO_MONTHLY` | optional  | Subscriptions                                       |
| `S3_*`                                                                   | optional  | Downloads (bundles) + admin media uploads           |
| `NEXT_PUBLIC_POSTHOG_KEY`, `SENTRY_DSN` / `NEXT_PUBLIC_SENTRY_DSN`       | optional  | Analytics + error monitoring                        |

To exercise **Stripe** locally: `stripe listen --forward-to localhost:3000/api/webhooks/stripe`.

---

## Scripts

| Command                                               | What                                           |
| ----------------------------------------------------- | ---------------------------------------------- |
| `pnpm dev`                                            | run all apps                                   |
| `pnpm build`                                          | build all apps                                 |
| `pnpm lint` / `pnpm typecheck`                        | quality checks                                 |
| `pnpm test`                                           | unit + integration (Vitest)                    |
| `pnpm --filter @docshub/web test:e2e`                 | Playwright E2E (needs running app + seeded DB) |
| `pnpm format`                                         | Prettier write                                 |
| `pnpm db:migrate` / `pnpm db:seed` / `pnpm db:studio` | Prisma migrate / seed / studio                 |

Husky runs `lint-staged` on commit and `lint · typecheck · test` on push.

---

## Deployment

Production runs on **Kubernetes via Helm**; a single-host Docker Compose option is also provided.

### Images

Three images are built from the repo root (Turborepo prune + Next.js standalone):

```bash
docker build -f infra/docker/Dockerfile.web    -t ghcr.io/<owner>/web:<tag>    .
docker build -f infra/docker/Dockerfile.admin  -t ghcr.io/<owner>/admin:<tag>  .
docker build -f infra/docker/Dockerfile.worker -t ghcr.io/<owner>/worker:<tag> .
```

### CI/CD

- **`.github/workflows/ci.yml`** — on every PR/push: lint · typecheck · test · build.
- **`.github/workflows/deploy.yml`** — on a `v*` tag or manual dispatch: builds + pushes the
  three images to GHCR, **Trivy-scans** them (fails on HIGH/CRITICAL), then `helm upgrade --atomic`
  to the chosen environment.

Repo secrets needed for deploys: `KUBE_CONFIG` (base64 kubeconfig). The app reads its config from
a Kubernetes **Secret** named `docshub-secrets` (see `envSecret` in the chart) containing
`DATABASE_URL`, `AUTH_SECRET`, `STRIPE_*`, `S3_*`, `REDIS_URL`, etc.

### Helm (manual)

```bash
helm template docshub ./infra/helm -f infra/helm/values.prod.yaml   # render & review first

# staging
helm upgrade --install docshub-staging ./infra/helm \
  -f infra/helm/values.staging.yaml --set image.tag=$GIT_SHA \
  --namespace staging --create-namespace --wait --atomic

# production
helm upgrade --install docshub-prod ./infra/helm \
  -f infra/helm/values.prod.yaml --set image.tag=$GIT_SHA \
  --namespace prod --create-namespace --wait --atomic
```

The chart includes a **pre-upgrade Job** that runs `prisma migrate deploy` before the rollout
(migrations must be additive/backward-compatible — expand → migrate → contract). Rollback with
`helm rollback docshub-prod <revision> --namespace prod`. Deployments are zero-downtime rolling
updates; `--atomic` auto-rolls back on failure. The web deployment autoscales via HPA.

### Single-host (Docker Compose)

```bash
cp .env.example .env   # fill production values
docker compose -f infra/compose/docker-compose.prod.yml up -d --build
```

This runs web + admin + worker behind Nginx (`infra/nginx/nginx.conf`) with Postgres + Redis.

---

## Documentation

- **Product / strategy:** [`docs/`](./docs/README.md) — PRD, TDD, architecture & CI/CD diagrams,
  SEO, security, testing, 12-month roadmap.
- **Engineering source of truth:** [`.claude/`](./.claude/CLAUDE.md) — architecture, DB schema,
  API contracts, coding standards, tech stack, ADRs, changelog.

---

## Repository setup (one-time, in GitHub settings)

- **CodeRabbit** AI reviews: install the app at <https://github.com/apps/coderabbitai> (config in
  `.coderabbit.yaml`).
- **CodeQL** scanning: Settings → Code security → CodeQL analysis → **Default**.
- **Dependabot** is configured (`.github/dependabot.yml`); merge minor/patch bumps, handle majors
  as dedicated upgrades.

## License

MIT — see [LICENSE](./LICENSE).

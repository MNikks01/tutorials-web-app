# Tech Stack — Authoritative

This document governs the product. When any other file disagrees about technology, this
file wins (and the other file should be corrected).

## Frontend

- **Next.js (latest, App Router)** — RSC-first, route handlers, server actions.
- **React** + **TypeScript** (strict).
- **TailwindCSS** — utility-first styling, design tokens via CSS variables.
- **shadcn/ui** — accessible Radix-based component primitives, owned in `packages/ui`.
- **react-markdown + remark/rehype** — content rendering (code highlight, heading anchors).
- **next-themes** — light/dark theming.
- **next-intl** — i18n with locale-prefixed routing (`app/[locale]`, en/es).

## Backend

- **Next.js Route Handlers + Server Actions** — primary API surface.
- **Node.js LTS** runtime.
- Zod for validation at every boundary.

## Data

- **PostgreSQL** — primary relational store.
- **Prisma** — ORM, migrations, type-safe client (`packages/database`).
- **Redis** — caching, rate limiting, and the BullMQ job queue.
- **BullMQ** — durable email/job worker (`packages/jobs`); falls back to direct send w/o Redis.
- **Typesense** — full-text + typo-tolerant search (Postgres `contains` fallback when unset).

## Platform services

- **Auth.js (NextAuth)** — Email + Google OAuth + GitHub OAuth, JWT/session, RBAC.
- **Stripe** — subscriptions, billing portal, webhooks.
- **AWS S3** — generated PDFs, offline bundles, image assets (+ CloudFront CDN).
- **Resend** — transactional + newsletter email.

## Observability & analytics

- **PostHog** — product analytics, funnels, feature flags.
- **Sentry** — error + performance monitoring (frontend + backend).
- **OpenTelemetry** — traces/metrics export (optional, prod).

## Tooling & repo

- **Turborepo** — monorepo orchestration + remote caching.
- **pnpm** — package manager (workspaces).
- **Vitest** + **Testing Library** — unit/integration.
- **Playwright** — E2E.
- **ESLint + Prettier** — lint/format (`packages/config`).
- **Docker / Compose / Kubernetes / Helm** — packaging & deploy.
- **GitHub Actions** — CI/CD; CodeQL, Dependabot, Trivy container scans.

## Versioning policy

- Pin majors in `package.json`; renovate/dependabot for minors/patches.
- Node + pnpm versions fixed via `.nvmrc` / `packageManager` field.

## Explicitly NOT in the product runtime

Express, MongoDB, Firebase. These appear in `.claude/skills/` as general reference only.
See `memory/decisions.md` (ADR-0001).

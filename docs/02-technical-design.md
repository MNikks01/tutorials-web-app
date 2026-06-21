# 02 — Technical Design Document (TDD)

Implements the [PRD](./01-product-requirements.md). Engineering source-of-truth:
`.claude/project/*`.

## 1. Overview

Turborepo monorepo; two Next.js (App Router) apps — `web` (public reading + SaaS) and `admin`
(authoring). Server-first (RSC + Server Actions). PostgreSQL via Prisma; Typesense search;
Redis cache/rate-limit/jobs; S3 + CloudFront for files; Stripe billing; Auth.js auth; Resend
email; PostHog + Sentry observability. See [03 — Diagrams](./03-architecture-diagrams.md).

## 2. Components

| Component           | Tech               | Responsibility                                              |
| ------------------- | ------------------ | ----------------------------------------------------------- |
| `apps/web`          | Next.js            | Reading UI, search, account, billing, downloads, public API |
| `apps/admin`        | Next.js            | RBAC-gated authoring CRUD, publish, analytics, user mgmt    |
| `packages/ui`       | shadcn/ui + tokens | Design system, accessible primitives                        |
| `packages/database` | Prisma             | Schema, migrations, typed client                            |
| `packages/auth`     | Auth.js            | Providers, sessions, RBAC helpers                           |
| `packages/content`  | MDX                | MDX pipeline, TOC, reading-time, search indexer             |
| `packages/shared`   | TS + Zod           | Types, schemas, constants, utils                            |
| `packages/config`   | —                  | eslint/tsconfig/tailwind/prettier presets                   |

## 3. Key design decisions (see ADRs in `.claude/memory/decisions.md`)

- **Server-first rendering** for SEO/AI-discovery, TTFB, smaller JS.
- **Typesense** for typo-tolerant instant search (Postgres `tsvector` fallback).
- **Downloads as async jobs → S3 → signed URLs** (no request-time blocking).
- **Monorepo** with shared packages; apps never import each other.
- **Stack locked** to PG/Prisma/Next/Auth.js (ADR-0001).

## 4. Data flows

- **Read page:** RSC route → Postgres (cached, tag `doc:{id}`) → render MDX → stream. Anonymous
  allowed for published/free; premium gated server-side with paywall preview.
- **Search:** client instant-search → Typesense collection per content type → deep-link.
- **Subscribe:** Server Action → Stripe Checkout → webhook (verified) → update Subscription +
  Entitlement → cache bust.
- **Premium download:** entitlement check → enqueue job → render PDF/zip → S3 → signed,
  expiring URL → audit log.
- **Publish:** admin sets PUBLISHED → reindex + sitemap/RSS/llms regen + cache invalidation +
  audit log.

## 5. Caching & invalidation

RSC fetch cache + `unstable_cache` keyed by entity tags; `revalidateTag` on writes. Redis for
hot lists, rate limits, idempotency keys. CloudFront for assets + immutable download artifacts.

## 6. Background jobs (Redis/BullMQ)

PDF/offline bundle generation, search reindex, email sends, sitemap/llms/RSS regeneration,
analytics rollups. All idempotent + retryable with backoff.

## 7. Auth & RBAC

Auth.js (email + Google + GitHub). Roles `GUEST|USER|SUBSCRIBER|EDITOR|ADMIN`; enforced on
every mutation in `packages/auth`. See [15 — Security](./15-security-strategy.md).

## 8. Entitlements

Derived from Stripe subscription status, cached as `Entitlement` (canDownloadBundles,
adsDisabled, premiumAccess). Recomputed on webhook events.

## 9. Error handling & resilience

Typed errors → API envelope `{ error: { code, message } }`; graceful degradation (search
outage → Postgres fallback; PDF job failure → retry + user notice). Idempotent webhooks/jobs.

## 10. Multi-environment & config

12-factor; typed Zod-validated `env.ts`. local→dev→staging→prod. See
[13 — DevOps](./13-devops-strategy.md).

## 11. Observability

Sentry (errors/perf), PostHog (product analytics + flags), structured logs (no PII), OTel
traces. See [14 — Monitoring](./14-monitoring-strategy.md).

## 12. Open questions

i18n approach; versioned docs model; partner API surface; comment moderation tooling — tracked
for Q4 (roadmap).

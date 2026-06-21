# Architecture

## 1. System overview

DocsHub is a Turborepo monorepo with two Next.js apps (`web`, `admin`) sharing packages.
Content is authored as MDX/structured records, stored in PostgreSQL, indexed in Typesense,
served by Next.js (RSC), cached in Redis/CDN, with downloads generated to S3.

```
                      ┌────────────────────────────────────────────┐
   Readers ─────────► │  apps/web (Next.js, RSC)                    │
   (Claude/ChatGPT    │  - reading UI, search, bookmarks, billing   │
    crawlers via      └───────┬───────────────┬───────────┬─────────┘
    llms.txt/mcp.json)        │               │           │
   Admins ──────────► apps/admin (auth, RBAC) │           │
                              │               │           │
                    ┌─────────▼───┐   ┌───────▼─────┐  ┌──▼────────┐
                    │ PostgreSQL  │   │  Typesense  │  │   Redis   │
                    │  (Prisma)   │   │  (search)   │  │ cache/RL  │
                    └─────────────┘   └─────────────┘  └───────────┘
                              │
            ┌────────┬────────┼─────────┬──────────┬──────────┐
         Stripe    S3/CDN   Resend    PostHog    Sentry    Auth.js
        (billing) (files)  (email)  (analytics) (errors)  (OAuth)
```

## 2. Architectural principles

- **Server-first.** Default to React Server Components; client components only for
  interactivity. Data fetching in RSC/server actions, never expose DB to the client.
- **Type safety end-to-end.** Prisma types → shared Zod schemas → typed server actions →
  typed UI props.
- **Boundaries are validated.** Every request body, search param, and webhook is Zod-parsed.
- **Stateless app tier.** Horizontal scaling; all state in Postgres/Redis/S3.
- **Cache aggressively, invalidate precisely.** Next.js `revalidateTag` keyed by entity.
- **Separation of apps.** `web` is public/low-privilege; `admin` is authoring/high-privilege
  behind stricter auth. They share packages, not deployments.

## 3. Request lifecycles

### Reading a doc page

`web` RSC route `/docs/[slug]/[...path]` → load published doc from Postgres (cached, tag
`doc:{id}`) → render MDX → stream HTML. Reading progress + bookmarks via server actions
(authed). Anonymous reads allowed for published/free content.

### Search

Client search box → Typesense instant-search (scoped collection per content type) → results
link into docs. Index updated on publish via `packages/content` indexer + background job.

### Subscription

Stripe Checkout (server action creates session) → Stripe webhook (`/api/webhooks/stripe`)
verifies signature → updates `Subscription` + user entitlement → cache bust. Billing portal
for management.

### Premium download

Authed + entitled user requests bundle → enqueue job → render PDF/zip → upload S3 → return
signed, expiring URL. Rate-limited; audit-logged.

## 4. Caching strategy

- RSC fetch cache + `unstable_cache` with entity tags.
- Redis for hot lists (popular docs, directory), rate limits, idempotency keys.
- CDN (CloudFront) for static assets and immutable download artifacts.

## 5. Background work

Lightweight queue (Redis-backed, e.g. BullMQ) for: PDF/offline bundle generation, search
reindex, email sends, sitemap/llms.txt regeneration, analytics rollups.

## 6. Multi-environment

`local → development → staging → production`. Config via env vars (12-factor). Infra as
code; see `.agents/devops-engineer.md` and `commands/deploy.md`.

## 7. Cross-cutting

- **AuthZ:** RBAC (`guest`, `user`, `subscriber`, `editor`, `admin`) — `packages/auth`.
- **Observability:** Sentry + PostHog + structured logs (no PII).
- **SEO/AI-discovery:** sitemap.xml, robots.txt, RSS, llms.txt, llms-full.txt, mcp.json,
  JSON-LD structured data. See product PRD/SEO strategy.

See also: `database-schema.md`, `api-contracts.md`, `folder-structure.md`.

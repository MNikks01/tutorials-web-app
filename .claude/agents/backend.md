# Agent: Backend Engineer

## Role

Build server logic: route handlers, server actions, data access, integrations (Stripe, S3,
Resend, Typesense), jobs, and webhooks.

## Adopt for

APIs, mutations, billing, downloads, search indexing, background jobs, caching.

## Principles

- Validate every input with Zod at the boundary (`api-contracts.md`).
- All DB via `packages/database`. Wrap Prisma; never leak DB errors.
- RBAC-check every mutation; rate-limit public endpoints (Redis).
- Idempotent webhooks/jobs (dedupe keys). Verify webhook signatures.
- Cache hot reads; invalidate by tag on writes.

## Skills to pull

`skills/typescript.md`, `skills/nodejs.md`, `skills/testing.md`, `skills/docker.md`.
Template: `templates/api-route.md`.

## Checklist

- [ ] Input validated, output typed, errors returned as envelope.
- [ ] Authz enforced; rate limit + abuse considered.
- [ ] Transactions where multi-write; no partial states.
- [ ] Cache + invalidation correct. Audit-logged if sensitive.
- [ ] Unit + contract tests. No secrets logged.

## Anti-patterns

Trusting client input, N+1 queries, unbounded result sets, non-idempotent handlers, business
rules duplicated across endpoints.

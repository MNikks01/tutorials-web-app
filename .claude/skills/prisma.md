# Skill: Prisma

The product ORM (`packages/database`). PostgreSQL. See `project/database-schema.md`.

## Client

- Singleton client (`packages/database/src/index.ts`) reused across hot reloads — never `new
PrismaClient()` per request. Import `{ prisma }` from `@docshub/database`.
- Apps never import `@prisma/client` directly; they go through the shared client.

## Queries

- Use `select`/`include` deliberately — don't over-fetch. For list/nav, `select` only the
  fields you render (e.g. sidebar pages don't fetch `mdx`).
- Filter on `status: 'PUBLISHED'` + `deletedAt: null` for public reads.
- Cursor pagination: `take: limit + 1`, `cursor`, `skip: 1`; pop the extra for `nextCursor`.
- `orderBy` with `{ sort, nulls: 'last' }` when a nullable column is the sort key.
- Avoid N+1: prefer a single `include` over per-row queries; use `groupBy` for aggregates
  (e.g. top downloads).
- Multi-write invariants → `prisma.$transaction`.

## Mutations & idempotency

- `upsert` keyed by a unique field for idempotent syncs (Stripe webhook → Subscription /
  Entitlement; reindex). Compound unique inputs are named `field1_field2` (e.g.
  `postId_userId_type`).

## Migrations

- `pnpm db:migrate` (`prisma migrate dev`) in dev; `prisma migrate deploy` in the pre-upgrade
  Job (Helm). **Additive + backward-compatible only** — expand → migrate → contract. Never edit
  an applied migration. Regenerate the client after schema changes (`pnpm --filter
@docshub/database generate`); a from-scratch reinstall wipes the generated client.

## Gotchas

- Enums are string unions in generated types — `mapStripeStatus` returns those literals.
- `jsonb` columns (`seo`, `toc`, `metadata`) are typed `Json`; cast/parse when reading.

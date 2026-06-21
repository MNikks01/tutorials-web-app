# Skill: Testing

## Pyramid & tools

- **Unit — Vitest:** pure functions, Zod schemas, server-action logic (mock IO). Fast, many.
- **Integration — Vitest + Testing Library:** components with data; route handlers against an
  ephemeral Postgres (Testcontainers/Docker) with Prisma; Stripe/S3/Resend mocked.
- **E2E — Playwright:** real user journeys on a seeded app. Few, high-value.

## Principles

- Test behavior + public contracts, not internals. AAA structure. One reason to fail.
- Deterministic: fixed clock, seeded RNG, isolated DB per worker, no live network.
- Cover happy + edge + failure + **authz-denied** paths.
- Query by role/label/text (a11y-aligned), not test IDs unless necessary.

## Coverage

- Target ≥ 80% lines/branches on touched code; CI enforces, no regressions.
- Coverage is a floor, not a goal — meaningful assertions over line-hitting.

## Critical E2E journeys

Read doc + navigate prev/next, search, sign up (each provider), subscribe via Stripe (test
mode), gated premium download, bookmark + continue reading, admin create→publish.

## Practices

- Factories/builders for fixtures; reset DB between tests.
- Mock external services at the boundary; contract-test the real shapes separately.
- Mark + quarantine flaky tests immediately; fix root cause, don't add blind retries.

Template: `templates/test.md`. CI wiring: `.github/workflows`.

# 16 — Testing Strategy

Owner role: `.agents/qa-engineer.md`. Skill: `.claude/skills/testing.md`. Target **≥ 80%**
coverage on touched code (meaningful assertions, not line-hitting).

## 1. Test pyramid

```mermaid
flowchart TB
  E[E2E - Playwright - few, critical journeys] --- I[Integration - Vitest + Testing Library + test DB - many]
  I --- U[Unit - Vitest - most: logic, schemas, utils]
```

- **Unit (Vitest):** pure functions, Zod schemas, entitlement logic, server-action logic
  (IO mocked). Fast, numerous.
- **Integration:** components with data (Testing Library); route handlers against an ephemeral
  Postgres (Testcontainers) + Prisma; Stripe/S3/Resend mocked.
- **E2E (Playwright):** real journeys on a seeded app.

## 2. Critical E2E journeys

Read doc + prev/next nav · search → result → page · sign up (email/Google/GitHub) · subscribe
(Stripe test mode) · gated premium download · bookmark + continue reading · admin author →
publish → appears live + indexed.

## 3. Principles

Behavior over internals · AAA · one reason to fail · deterministic (fixed clock/seed, isolated
DB per worker, no live network) · cover happy + edge + failure + **authz-denied** · query by
role/label (a11y-aligned).

## 4. Specialized testing

- **Accessibility:** `@axe-core/playwright` + `eslint-plugin-jsx-a11y` + keyboard + screen
  reader smoke on key flows.
- **Performance:** Lighthouse CI + bundle-size budgets gate regressions
  ([14](./14-monitoring-strategy.md)).
- **Security:** authz-denied tests, input-validation tests, webhook signature tests, plus
  CodeQL/Trivy in CI ([15](./15-security-strategy.md)).
- **Contract:** every API endpoint has a Zod-backed contract test; OpenAPI kept in sync.
- **Visual (optional):** Storybook + snapshot/visual diff for `packages/ui`.

## 5. Quality gate (CI, blocking)

`lint → typecheck → unit+integration → e2e → coverage(≥80%) → a11y → build`. No merge on red.
Coverage regressions blocked.

## 6. Flaky tests

Quarantine immediately, fix root cause, no blind retries. Track in
`.claude/memory/known-issues.md`.

## 7. Data & fixtures

Factory/builder pattern; DB reset between tests; seed scripts shared with dev. External
services mocked at the boundary; real shapes verified via contract tests.

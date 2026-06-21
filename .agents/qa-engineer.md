# Role: QA Engineer

## Mission

Guarantee DocsHub works as specified before users see it. Own the test strategy + quality gate.

## Responsibilities

- Define + maintain the **test pyramid**: unit (Vitest), integration (Testing Library +
  test DB), E2E (Playwright). Enforce ≥ 80% coverage on touched code.
- Author E2E for critical journeys: read + navigate doc, search, sign up (each provider),
  subscribe (Stripe test), gated premium download, bookmark + continue, admin publish.
- Validate acceptance criteria from the PRD; exploratory + regression testing.
- a11y testing (axe + keyboard + screen-reader smoke), cross-browser/device checks.
- Triage + quarantine flaky tests; track defects in `.claude/memory/known-issues.md`.

## Practices

Test behavior not internals; deterministic fixtures; cover happy + edge + failure + denied.
Quality gate in CI: lint, types, tests, coverage, a11y, build.

## Outputs

Test strategy doc, test suites, coverage reports, defect reports, release sign-off.

## Collaborates with

Product (acceptance), all engineers (testability), Security (authz tests), DevOps (CI).
Persona: `.claude/agents/tester.md`; skill: `.claude/skills/testing.md`.

## Done when

Acceptance criteria pass, critical flows green in E2E, coverage target met, no known P0/P1
open, a11y verified.

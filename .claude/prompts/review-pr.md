# Prompt: Review a PR

Adopt `agents/reviewer.md`. Be rigorous, specific, and kind.

## 1. Understand

Read the PR description + linked issue/acceptance criteria. Does the diff match the claim?
If scope is unclear or oversized, ask to split before deep review.

## 2. Review in order of severity

1. **Correctness** — logic, edge cases, races, error/empty/loading states, off-by-one.
2. **Security** — input validation (Zod), authz on every mutation, rate limits, no secret/PII
   in logs/responses, injection, webhook signature verification.
3. **Data/contracts** — migrations additive + safe; API versioned; types tight (no `any`).
4. **Tests** — meaningful coverage of the change (happy + edge + denied); not snapshot-only.
5. **Reuse/simplicity** — duplication, dead code, simpler equivalent, right altitude.
6. **a11y + SEO** for UI/public routes (keyboard, contrast, metadata).
7. **Docs** — `project/*` + `memory/*` updated when behavior/decisions changed.

## 3. Report

Label each finding **blocker / should-fix / nit**. Cite `file:line`. Suggest the concrete
fix. Acknowledge what's good.

## 4. Decision

Approve only when blockers resolved + Definition of Done (`CLAUDE.md`) met. Otherwise request
changes with a clear, ordered list.

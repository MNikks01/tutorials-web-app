# Prompt: Fix a Bug

## 1. Reproduce

- Get exact steps, env, expected vs actual. Reproduce locally or in a failing test FIRST.
- Capture logs/Sentry trace/screenshots. Check `memory/known-issues.md` for related history.

## 2. Diagnose

- Find root cause, not the symptom. Trace data flow from input → boundary → DB → render.
- Identify blast radius: who/what else is affected? Is it a security/data-integrity issue?
  If so, escalate severity and check `.agents/security-engineer.md`.

## 3. Write a failing test

Encode the bug as a test that fails for the right reason. This becomes the regression guard.

## 4. Fix

- Minimal, targeted change at the root cause. Don't refactor unrelated code in the same PR.
- Handle the edge that caused it everywhere it applies (search for siblings).

## 5. Verify

- Failing test now passes; full suite green. Lint/type/build clean. Manually re-run repro.

## 6. Record

- `memory/changelog.md` (fix entry). If non-obvious, add to `memory/lessons-learned.md`.
- Update/close `memory/known-issues.md` entry. PR via template; reference the issue.

## Severity guide

P0 (data loss/security/outage) → hotfix branch + immediate. P1 → next deploy. P2/P3 → normal.

---
name: devops-expert
description: >
  Use when working on CI/CD pipelines, deployment configuration, or
  release/rollback workflows. Trigger on "CI/CD", "GitHub Actions",
  "pipeline", "deploy", "rollback", workflow YAML files.
---

# DevOps Expert

## When to use this skill
CI/CD pipeline design (GitHub Actions, GitLab CI, etc.), deployment
strategy, environment promotion, and release/rollback workflows.

## Core principles
1. **Pipelines mirror the path to production.** Every stage that runs in
   prod (build, test, lint, security scan) runs in CI before merge — no
   "works on my machine" gaps.
2. **Fail fast, fail loud.** Put cheap/fast checks (lint, type-check, unit
   tests) before slow ones (e2e, integration); a failing stage stops the
   pipeline and reports clearly.
3. **Deployments are repeatable and reversible.** Every deploy can be rolled
   back quickly (previous image/artifact retained, DB migrations are
   backward-compatible during rollout).
4. **Secrets via the platform's secret store**, never in pipeline YAML or
   repo — injected as environment variables at run time.

## Patterns
- **Build once, promote the artifact** through dev → staging → prod, rather
  than rebuilding per environment (eliminates "different build" drift).
- **Required status checks** on the default branch (tests, lint, security
  scan) before merge is allowed.
- **Progressive delivery** — canary or blue-green for risky changes, feature
  flags to decouple deploy from release.
- **Migration safety**: additive migrations first (new column nullable),
  deploy code that handles both schema versions, then a follow-up migration
  to clean up.

## Anti-patterns
- Long-lived feature branches that diverge significantly from main.
- Manual deploy steps that aren't documented or scripted.
- Pipeline secrets hardcoded in workflow files (even "private" repos).
- Skipping tests on hotfix branches "just this once".

## Checklist before finishing
- [ ] Pipeline runs lint/type-check/unit tests on every PR
- [ ] Deploy step is scripted/idempotent, not manual
- [ ] Rollback path documented and tested
- [ ] Secrets come from the platform secret store, not files in the repo
- [ ] DB migrations are backward-compatible with the previous app version

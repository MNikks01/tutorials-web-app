---
description: Pre-deployment checklist (mirrors engineering:deploy-checklist skill)
---

Run a pre-deployment check for `$ARGUMENTS` (e.g., `--env=production`;
default: `staging` if not specified).

1. **CI status** — Check that the latest commit on the relevant branch has
   passing CI (lint, tests, build). If you can't query CI directly, check
   for local indicators (e.g., look for a CI config and confirm what it
   runs, then confirm those checks pass locally).
2. **Pending migrations** — Search for new/unapplied database migration
   files since the last deploy tag/commit. Confirm they're backward-compatible
   with the currently-running app version (per `devops-expert` skill).
3. **Feature flags** — Identify any new feature flags introduced in this
   release and confirm their default state is appropriate for `$ARGUMENTS`.
4. **Rollback plan** — Confirm a rollback path exists: previous artifact/image
   is retained, and migrations (if any) don't break the previous version.
5. **Secrets/config** — Confirm any new environment variables or config keys
   are documented and have been set in the target environment (ask the user
   to confirm if you can't verify directly).
6. Summarize as a checklist (✅/⚠️/❌ per item) and give an overall risk
   level (Low/Medium/High) with reasoning.

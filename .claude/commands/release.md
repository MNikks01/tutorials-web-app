# Command: Release

Cut a versioned release from `main`. SemVer.

## Steps

1. Ensure `main` is green (full CI). Freeze risky merges.
2. Move `[Unreleased]` items in `memory/changelog.md` under a new `## [x.y.z] - DATE`.
3. Bump version (Changesets or `pnpm version`), update lockfile if needed.
4. Tag: `git tag -a vX.Y.Z -m "vX.Y.Z" && git push --tags`.
5. CI builds + scans images tagged `vX.Y.Z`, publishes release notes from changelog.
6. Deploy to staging → verify → promote to production (`commands/deploy.md`).

## Database migrations

- Additive + backward-compatible so old + new app versions coexist during rollout.
- Pattern for breaking changes: **expand → migrate/backfill → contract** across releases.
- Migrations run as a pre-deploy Job; never destructive in the same release as the code that
  stops using a column. Record schema changes in `project/database-schema.md`.

## Versioning rules

- **MAJOR** breaking API/contract. **MINOR** new backward-compatible feature. **PATCH** fixes.
- Public API (`/api/v1`) breaking change → new version path + deprecation window, logged in
  `memory/changelog.md` + `project/api-contracts.md`.

## After release

Tag GitHub Release, announce, monitor (Sentry/PostHog) per deploy runbook.

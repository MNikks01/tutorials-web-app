# Prompt: Create a Feature

Use this recipe for any new feature.

## 1. Frame

- Restate the goal + acceptance criteria. Link the PRD/issue.
- Adopt `agents/architect.md` first if it spans packages or touches schema/API.

## 2. Design

- Read relevant `project/*` (architecture, schema, api-contracts, folder-structure).
- Decide: data model changes? new API/server actions? UI surface? jobs? entitlement gating?
- Write a short plan: files to add/change, tests to add, risks. Record big choices in
  `memory/decisions.md`.

## 3. Build (in order)

1. **Schema** (`packages/database`) — additive migration + types.
2. **Shared types/Zod** (`packages/shared`).
3. **Server** — actions/route handlers; validate input; RBAC; cache/invalidate; jobs.
4. **UI** — RSC pages + `packages/ui` components; loading/error/empty; a11y; theming.
5. **SEO** — metadata, sitemap entry, structured data for public routes.

## 4. Test

Unit (logic), integration (endpoint/component), E2E for a critical flow. ≥80% on touched code.

## 5. Verify

`pnpm lint && pnpm typecheck && pnpm test && pnpm build`. Manual keyboard + dark-mode pass.

## 6. Document & PR

Update `project/*` + `memory/changelog.md`. Open PR with `templates/pr-template.md`,
one concern, screenshots for UI.

## Definition of Done

See `CLAUDE.md` → Definition of Done.

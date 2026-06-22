# MERN App — Worked Example

This is a small, runnable scaffold of the MERN stack project described in
[REAL_WORLD_PROJECTS.md §2](../../../REAL_WORLD_PROJECTS.md#2-project-1-mern-stack-app).
It demonstrates the full Claude Code project layout — root + nested
`CLAUDE.md`, `.claude/skills`, `.claude/commands`, `.claude/hooks`,
`.claude/memory`, shared types, and an `artifacts/` directory — applied to a
real (if minimal) full-stack app.

## What's here

- `client/` — Vite + React + TypeScript frontend
- `server/` — Express + TypeScript backend (in-memory data store standing in
  for MongoDB, so this runs with zero external services)
- `shared/types/` — types imported by both client and server
- `.claude/` — project-scoped skills/commands/hooks/memory (subset relevant
  to this project, copied from the repo-wide `.claude/`)
- `artifacts/` — a sample PRD and architecture note
- `docs/API_REFERENCE.md` — endpoint documentation, kept in sync per
  `CLAUDE.md`'s convention

## Running it

```bash
# server
cd server && npm install && npm run dev   # http://localhost:4000

# client (separate terminal)
cd client && npm install && npm run dev   # http://localhost:5173
```

## Why "in-memory" instead of real MongoDB?

This scaffold prioritizes "clone and run in under a minute" over fidelity to
"MongoDB" specifically. `server/src/db.ts` exposes the same interface a
Mongoose model would (`find`, `findById`, `findByIdAndUpdate`) backed by an
in-memory array. Swapping in real MongoDB means: add `mongoose`, replace
`db.ts` with a Mongoose model per `mongodb-expert`'s schema-design
principles, and update `server/CLAUDE.md` accordingly — the routes and
client don't need to change.

## How this maps to the masterclasses

| Concept | Where it shows up here |
|---|---|
| Root + nested CLAUDE.md | `CLAUDE.md`, `client/CLAUDE.md`, `server/CLAUDE.md` |
| Skills | `.claude/skills/{react,nodejs,express,mongodb,testing}-expert` |
| Commands | `.claude/commands/{create-component,create-api,write-tests,review-code}.md` |
| Hooks | `.claude/hooks/{format-and-lint.sh,run-affected-tests.py}` |
| Memory | `.claude/memory/decisions.md` |
| Shared types | `shared/types/user.ts` |
| Artifacts | `artifacts/prds/profile-editing.md`, `artifacts/architecture/profile-editing.md` |
| The "typical workflow" example feature | `ProfileEditForm` (client) + `PATCH /api/users/:id` (server) — see below |

## The worked feature: profile editing

This scaffold implements the exact example walked through in
REAL_WORLD_PROJECTS.md §2's "Typical workflow":

1. `PATCH /api/users/:id` — `server/src/routes/users.ts`, validated with zod
2. `ProfileEditForm` — `client/src/components/ProfileEditForm.tsx`, a
   Server-state-aware form following `react-expert` conventions
3. Tests for both — `server/src/routes/users.test.ts`,
   `client/src/components/ProfileEditForm.test.tsx`
4. `artifacts/prds/profile-editing.md` — the PRD an agent following
   `.claude/agents/product-manager.md` would produce for this feature
5. `.claude/memory/decisions.md` — records the decision to use zod for
   validation and an in-memory store for this scaffold

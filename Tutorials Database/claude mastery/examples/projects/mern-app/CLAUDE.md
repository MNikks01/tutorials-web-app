# MERN App

Full-stack app: React (`client/`) + Express/Node (`server/`) + MongoDB
(this scaffold uses an in-memory store with the same interface — see
`server/src/db.ts` and the root README).

## Commands

- `cd server && npm run dev` — runs the API on http://localhost:4000
- `cd client && npm run dev` — runs the frontend on http://localhost:5173
- `npm test` (in either `client/` or `server/`) — runs that workspace's tests
- `npm run lint` (in either workspace) — eslint

## Conventions

- API routes live in `server/src/routes/`, one file per resource.
- React components: function components + hooks only, no class components.
- Shared types live in `shared/types/` — import from both client and server
  (see `shared/types/user.ts`).
- All new endpoints need: route handler, zod validation, a test, and an
  entry in `docs/API_REFERENCE.md`.
- New components: typed props, loading/error/empty states for anything
  async (per `.claude/skills/react-expert/SKILL.md`).

## Subdirectory CLAUDE.md

- `client/CLAUDE.md` — React/frontend conventions
- `server/CLAUDE.md` — Express/API conventions

See [CLAUDE_MD_MASTERCLASS.md](../../../CLAUDE_MD_MASTERCLASS.md) for how
root and nested CLAUDE.md files merge.

## Skills, commands, agents, hooks in use

| Component | Used |
|---|---|
| Skills | `react-expert`, `nodejs-expert`, `express-expert`, `mongodb-expert`, `testing-expert` |
| Commands | `/create-component`, `/create-api`, `/write-tests`, `/review-code` |
| Agents | Reviewer (PR review), Tester (writes/runs tests) — see `../../../.claude/agents/` |
| Hooks | `format-and-lint.sh` (PostToolUse), `run-affected-tests.py` (PostToolUse) |

## Memory

`.claude/memory/decisions.md` records durable decisions for this project
(e.g., "use zod for all request validation"). Read it before making
architectural changes; append to it after making one.

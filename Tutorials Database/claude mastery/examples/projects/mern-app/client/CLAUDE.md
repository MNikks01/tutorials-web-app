# Client (Vite + React + TypeScript)

Frontend for the MERN app example. See root [`../CLAUDE.md`](../CLAUDE.md)
for overall project conventions — this file only adds frontend-specific
rules, per `.claude/skills/react-expert/SKILL.md`.

## Components

- Function components + hooks only — no class components.
- Typed props via an explicit `interface` (no inline object types for
  anything reused).
- Anything that fetches data must render three states: loading, error, and
  empty/success. See `src/components/ProfileEditForm.tsx` for the pattern.

## Data fetching

- API base URL comes from `VITE_API_URL` (defaults to
  `http://localhost:4000`).
- Shared request/response shapes come from `../shared/types/` — do not
  redeclare `User` locally.

## Testing

Component tests live alongside the component (`Component.test.tsx`) and use
Vitest + Testing Library. Run with `npm test`.

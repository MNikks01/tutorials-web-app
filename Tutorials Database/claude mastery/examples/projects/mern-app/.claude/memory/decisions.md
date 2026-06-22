# Decisions

Durable architectural decisions for the MERN app example. Per the memory
masterclass, agents should read this before making structural changes and
append a new entry after making one.

## 2026-06-10 — Use zod for all request validation

**Decision**: Every mutating endpoint validates `req.body` with a zod schema
defined alongside the route (see `server/src/routes/users.ts`).

**Why**: Matches `express-expert` ("validate input at the edge") and
`typescript-expert` ("infer types from a single source of truth") — the zod
schema is also the source for the request type, so the type and the runtime
check can't drift apart.

**Alternatives considered**: hand-written `if` checks (rejected — easy to
miss a field); `joi` (rejected — zod gives us inferred TS types for free).

## 2026-06-10 — In-memory store instead of MongoDB for this scaffold

**Decision**: `server/src/db.ts` is a plain in-memory array behind a
Mongoose-like interface (`find`, `findById`, `findByIdAndUpdate`).

**Why**: Lets the example run with `npm install && npm run dev` and no
external services, while keeping the same interface a real Mongoose model
would have — see `mongodb-expert`'s "model for access patterns" principle.
The route layer and client are written against this interface, so swapping
in real MongoDB only changes `db.ts`.

**Revisit when**: this scaffold needs to demonstrate persistence across
restarts, multi-document transactions, or aggregation pipelines — at that
point, replace `db.ts` with a real Mongoose model per
`.claude/skills/mongodb-expert/SKILL.md`.

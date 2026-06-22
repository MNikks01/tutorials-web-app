# Server (Express + TypeScript)

API for the MERN app example. See root [`../CLAUDE.md`](../CLAUDE.md) for
overall project conventions — this file only adds backend-specific rules.

## Layering

`route -> handler -> service -> db` (per `express-expert`/`nodejs-expert`
skills):

- `src/routes/*.ts` — route registration + zod validation only
- `src/db.ts` — data access (in-memory store; same shape as a Mongoose model)
- No business logic directly in route handlers beyond calling `db` and
  shaping the response

## Validation

Every mutating endpoint validates `req.body` with a zod schema defined in
the same file as the route, before touching `db`. Return `400` with the
zod error message on failure (see `src/routes/users.ts`).

## Errors

Centralized error handler in `src/index.ts` — route handlers call
`next(err)` for unexpected errors; expected errors (validation, not found)
are returned directly with the appropriate status code.

## Testing

`src/routes/users.test.ts` uses the project's test runner (vitest) +
`supertest`-style request helper. Run with `npm test`.

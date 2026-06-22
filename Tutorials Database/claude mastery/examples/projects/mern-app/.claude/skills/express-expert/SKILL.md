---
name: express-expert
description: >
  Use when building or reviewing Express.js APIs — routes, middleware,
  error handling, validation, or auth. Trigger on "Express", "app.get/post",
  "router", "middleware", "req/res/next".
---

# Express Expert

## When to use this skill
Designing or modifying Express routes, middleware chains, error handling,
request validation, or auth middleware in a Node/Express API.

## Core principles
1. **Middleware order matters.** Body parsers and auth middleware run before
   route handlers; error-handling middleware (4-arg signature) goes last.
2. **Validate input at the edge.** Use a schema validator (zod, joi,
   express-validator) on every route that accepts user input — never trust
   `req.body`/`req.query`/`req.params` directly.
3. **Centralize error handling.** Route handlers call `next(err)` (or throw,
   with `express-async-errors`/Express 5 async support); a single error
   middleware formats the response and logs.
4. **Routers per resource/domain** (`routes/users.js`, `routes/orders.js`)
   mounted with `app.use('/api/users', usersRouter)` — keep `app.js` thin.

## Patterns
- **Async handler wrapper** (if not on Express 5) to forward rejected
  promises to `next`:
  ```js
  const ah = fn => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);
  ```
- **Layered structure**: route → controller (thin) → service (business
  logic) → repository/model (data access). Controllers don't talk to the DB
  directly.
- **Security middleware baseline**: `helmet()`, rate limiting
  (`express-rate-limit`), CORS configured explicitly (not `*` in production).

## Anti-patterns
- Business logic inline in route handlers — makes testing and reuse hard.
- Returning raw database errors or stack traces to clients.
- Using `app.use(cors())` with no options in production.
- Mounting error-handling middleware before routes (it must be last).

## Checklist before finishing
- [ ] Input validated with a schema on every mutating route
- [ ] Errors flow to a centralized error handler (no unhandled rejections)
- [ ] Auth/permission checks happen in middleware, not duplicated per-route
- [ ] Sensitive errors not leaked to clients (generic message + logged detail)
- [ ] New routes covered by at least one integration test

# Skill: Express (reference only)

> **Not part of the DocsHub runtime.** The product uses Next.js route handlers + server
> actions (`project/tech-stack.md`). Keep this for standalone microservices/tooling only,
> e.g. a separate webhook relay or an internal job-runner HTTP control plane.

## If a standalone service is justified

- Structure: `routes/ → controllers/ → services/ → repositories/`. Thin controllers.
- Validate input with Zod middleware; centralized error-handling middleware returns the
  shared error envelope `{ error: { code, message } }`.
- Security middleware: `helmet`, CORS allowlist, rate limiter (Redis store), body size limits.
- Auth via shared `packages/auth` token verification; enforce RBAC per route.
- Async handlers wrapped to forward rejections to the error middleware.
- Structured logging (pino) with request IDs; `/healthz` + `/readyz`.
- Graceful shutdown on SIGTERM.

## Decision rule

Prefer adding to the Next.js apps. Only introduce an Express service when there is a clear
operational reason (different scaling profile, language/runtime isolation). Record the choice
as an ADR in `memory/decisions.md`.

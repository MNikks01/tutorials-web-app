---
name: nodejs-expert
description: >
  Use when writing or reviewing Node.js backend code — async patterns,
  streams, error handling, module structure, or runtime/perf issues.
  Trigger on "Node.js", "async/await", "event loop", "stream", "process.env",
  files like server.js/index.js outside a framework-specific context.
---

# Node.js Expert

## When to use this skill
Backend Node.js code: server bootstrapping, async control flow, streams,
process/error handling, module organization, or performance/memory issues
not specific to a particular framework (Express has its own skill).

## Core principles
1. **Never block the event loop.** Avoid sync APIs (`fs.readFileSync`,
   `crypto.*Sync`, heavy CPU loops) on the request path. Offload CPU-heavy
   work to worker threads or a separate service.
2. **Handle every promise.** Unhandled rejections crash modern Node — use
   `try/catch` around `await`, or `.catch()` on fire-and-forget promises, and
   set up a `process.on('unhandledRejection', ...)` safety net for logging.
3. **Fail fast on startup, fail gracefully at runtime.** Validate required
   env vars and config at boot (crash immediately if missing); for runtime
   errors, return proper error responses and keep the process alive.
4. **Structure by feature/domain, not by technical layer**, for anything
   beyond a small script (`users/`, `orders/` rather than
   `controllers/`, `models/`, `services/` each containing every domain).

## Patterns
- **Graceful shutdown**: listen for `SIGTERM`/`SIGINT`, stop accepting new
  connections, finish in-flight requests, close DB pools, then exit.
- **Streams** for large file/data processing instead of loading everything
  into memory (`fs.createReadStream().pipe(transform).pipe(dest)`).
- **Centralized error handling** — a single place that maps internal errors
  to HTTP responses / log entries / alerts, rather than ad-hoc per-route.
- **Structured logging** (JSON) with request IDs for traceability across
  services.

## Anti-patterns
- `console.log` debugging left in production code instead of a logger.
- Catching errors and silently swallowing them (`catch (e) {}`).
- Storing secrets in code or committing `.env` files.
- Synchronous `JSON.parse`/heavy regex on large untrusted input on the hot path
  without size limits (DoS risk).

## Checklist before finishing
- [ ] No blocking sync calls on request paths
- [ ] All promises handled (await/catch or explicit `.catch`)
- [ ] Required env vars validated at startup
- [ ] Errors logged with context (request id, user id where applicable)
- [ ] Graceful shutdown handles in-flight work

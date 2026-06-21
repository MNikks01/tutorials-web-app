# Skill: Node.js

## Runtime

- Node LTS. ESM modules. Use the Web Fetch API (global `fetch`) over ad-hoc HTTP libs.
- Distinguish Edge vs Node runtime in Next.js; crypto/stream/S3 SDK need Node runtime.

## Async

- `async/await` everywhere; never block the event loop with sync CPU work (offload heavy
  PDF/zip generation to background jobs/workers).
- Bound concurrency (`p-limit`) for fan-out (e.g. reindex, batch emails). Always set timeouts.
- Handle `unhandledRejection`/`uncaughtException` at process edge; fail fast, let orchestrator
  restart.

## I/O & integrations

- Reuse clients (Prisma, Redis, S3) as singletons; don't reconnect per request.
- Stream large files to/from S3; don't buffer entire payloads in memory.
- Idempotency keys for external side effects; retries with backoff + jitter.

## Security

- Validate/parse all input (Zod). Never interpolate untrusted data into shell/SQL.
- Secrets from env/secret manager only. Don't log secrets/PII. Set security headers.

## Performance & ops

- Cache hot reads in Redis. Use connection pooling for Postgres.
- Structured JSON logging with request IDs. Health (`/healthz`) + readiness probes.
- Graceful shutdown: drain server, close DB/Redis, flush logs/telemetry.

## Background jobs

Redis-backed queue (BullMQ): PDF/bundle gen, search reindex, emails, sitemap/llms refresh.
Jobs idempotent + retryable; record outcomes in `AuditLog` where relevant.

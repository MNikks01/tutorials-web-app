# Production Checklist

> Status: detailed outline — a cross-cutting checklist drawn from Modules 10, 11, 14, 18, 19, 20, 21, 22. Use this before shipping any new service or major feature to production. Each item links conceptually to the module that covers it in depth.

## How to Use This Checklist
Run through each section before a production launch or major release. Not every item applies to every project — but every item should be a *conscious decision*, not an oversight. Items marked **(Full depth pending)** will get expanded code/diagram treatment in future passes.

## 1. Correctness & Testing (Module 23)
- [ ] Unit tests cover core business logic, including edge cases and failure paths.
- [ ] Integration tests cover real DB/cache/queue interactions.
- [ ] Critical user flows have E2E coverage.
- [ ] CI pipeline runs all of the above on every PR (Module 22).

## 2. API Design (Module 04)
- [ ] Consistent error response format across all endpoints.
- [ ] Input validation on all endpoints (e.g., Zod schemas).
- [ ] Idempotency keys on all non-idempotent mutating endpoints that may be retried.
- [ ] API versioning strategy defined before first breaking change is needed.
- [ ] Pagination implemented for all list endpoints (cursor-based for large datasets).

## 3. Database (Modules 06/07/08)
- [ ] All foreign-key relationships have appropriate indexes.
- [ ] Slow query analysis (`EXPLAIN ANALYZE`) done on new queries under realistic data volume.
- [ ] Migrations are additive-first and reversible; tested in staging.
- [ ] Connection pool sized appropriately for expected concurrency.
- [ ] Backup and restore procedure exists and has been tested (not just configured).

## 4. Caching (Module 09)
- [ ] Cache invalidation strategy defined for every cached entity.
- [ ] Stampede protection in place for high-traffic cache keys.
- [ ] Behavior when cache is unavailable is defined (graceful degradation, not failure).

## 5. Authentication & Authorization (Module 10)
- [ ] Every endpoint has an explicit authZ check (no "forgot to add the check" endpoints).
- [ ] Token expiry and refresh flow tested, including revocation on logout.
- [ ] MFA available for privileged accounts/actions.

## 6. Security (Module 11)
- [ ] Dependency vulnerability scan run and reviewed.
- [ ] Secrets loaded from a secret manager, not committed to source control or baked into images.
- [ ] Security headers configured (CSP, HSTS, X-Content-Type-Options).
- [ ] IDOR review done on all endpoints accepting resource IDs.
- [ ] Rate limiting in place on authentication and other abuse-prone endpoints.

## 7. Messaging & Async Work (Module 14)
- [ ] All queue consumers are idempotent (safe to process the same message twice).
- [ ] Dead letter queues configured with alerting.
- [ ] Consumer lag is monitored.

## 8. Observability (Module 18)
- [ ] Structured logging with request/trace IDs across all services.
- [ ] Key business and system metrics exposed (RED method).
- [ ] Distributed tracing enabled for multi-service requests.
- [ ] SLOs defined for critical endpoints, with alerting on error budget burn.

## 9. Performance (Module 19)
- [ ] Load testing performed at expected (and 2x expected) traffic, with p95/p99 latency thresholds.
- [ ] No known blocking operations on the main event loop.
- [ ] N+1 query patterns checked and eliminated.

## 10. Deployment & Infrastructure (Modules 20-22)
- [ ] Health checks (liveness/readiness) configured.
- [ ] Resource requests/limits set appropriately.
- [ ] Auto-scaling configured with sensible min/max bounds.
- [ ] Rollback procedure tested (not just theoretically possible).
- [ ] Feature flags used for risky changes, enabling rollback without redeploy.

## 11. Incident Readiness (ties to `engineering:incident-response` skill)
- [ ] On-call rotation and escalation path defined.
- [ ] Runbooks exist for known failure modes.
- [ ] Alerting routes to the right people with actionable context (not just "something is wrong").

## 12. Cost (Module 20/24)
- [ ] Expected infrastructure cost at launch scale estimated and reviewed.
- [ ] Cost alerts configured for unexpected spend spikes.

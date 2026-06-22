# Module 13 — Production Architectures: Interview Questions

## Beginner

**Q: What's the difference between a single-AZ and Multi-AZ RDS deployment?**

A: Single-AZ has one DB instance. If that AZ has a hardware failure, your app loses DB access until AWS recovers the instance — potentially hours. Multi-AZ maintains a synchronous standby replica in a second AZ. On failure, AWS automatically promotes the standby (60–120 seconds). The application reconnects to the same endpoint. You pay ~2× the storage and instance cost but get near-zero data loss (RPO ≈ 0) and fast recovery (RTO ≈ 2 minutes).

---

**Q: Why use an ALB instead of pointing Route 53 directly at EC2 instances?**

A: ALBs provide: (1) health checking — stops routing to unhealthy instances; (2) SSL termination — centralized certificate management; (3) path-based routing — route `/api/*` to backend, `/` to frontend; (4) sticky sessions; (5) connection draining on deploys. Pointing Route 53 directly at EC2 means a failed instance still receives traffic until DNS TTL expires (60 seconds minimum) — users get errors.

---

**Q: What does "immutable infrastructure" mean and why does it matter?**

A: Immutable infrastructure means you never modify a running server. Instead of SSHing in to fix a bug, you build a new Docker image (or AMI), deploy it, and the old one is replaced. Benefits: every deployment is reproducible, there's no "configuration drift" where prod differs from what's in source control, and rollback is trivial (deploy the previous image).

---

## Intermediate

**Q: Walk me through how you'd migrate a Node.js app from a single EC2 to ECS Fargate with zero downtime.**

A: The key is a gradual traffic shift using weighted ALB listener rules:

1. Containerize the app (Dockerfile), push to ECR
2. Create ECS cluster, task definition, and a new ALB target group pointing to Fargate tasks
3. Start with weighted routing: 90% to existing EC2 target group, 10% to Fargate target group
4. Monitor error rates and latency on Fargate tasks for 30 minutes
5. Shift to 50/50, monitor again
6. Shift to 100% Fargate
7. Keep EC2 group in ALB for 24 hours (easy rollback), then decommission

This keeps EC2 as the fallback throughout.

---

**Q: How does PostgreSQL Row-Level Security work, and why is it better than filtering in application code?**

A: RLS policies are enforced by the PostgreSQL engine on every query, even direct psql connections. The pattern: enable RLS on the table, create a policy `USING (tenant_id = current_setting('app.current_tenant_id')::UUID)`, and in the app, run `SET LOCAL app.current_tenant_id = 'uuid'` before any tenant-scoped query.

Application-layer filtering (`WHERE tenant_id = $tenantId`) can be bypassed if a developer forgets to add the clause, if a bug introduces a query without the filter, or if anyone with DB access runs queries directly. RLS cannot be bypassed — it's enforced at the engine level regardless of how the query arrives. Defense in depth: you do both.

---

**Q: Your ECS service has 4 tasks. Each uses a pg.Pool with max: 20. Your RDS instance is db.t3.medium with max_connections ~170. Is this a problem?**

A: Yes — 4 tasks × 20 connections = 80 connections, well under 170, so it's fine now. But if the service scales to 10 tasks, that's 200 connections — exceeding the limit, causing connection refused errors. Solutions: (1) Use RDS Proxy, which pools connections server-side (the app connects to the proxy, not directly to RDS); (2) Lower `max` in pg.Pool — for Fargate tasks, 5–10 is usually sufficient; (3) Right-size formula: (pool_max × task_count) < RDS max_connections × 0.8 (20% buffer).

---

**Q: What's the difference between RTO and RPO, and how do your architecture choices affect them?**

A: RPO (Recovery Point Objective) — how much data you can afford to lose, measured in time. "RPO of 5 minutes" means you can lose up to 5 minutes of writes. RTO (Recovery Time Objective) — how long it takes to restore service after a failure.

| Architecture | RPO | RTO |
|---|---|---|
| EC2 single AZ, no backups | Unlimited (all data gone) | Hours |
| RDS Multi-AZ | ~0 (synchronous replica) | 2 min |
| Aurora Global DB | < 1 second | 15–30 min (manual promote) |
| Route 53 failover | RPO of secondary lag | 3–5 min (DNS) |

---

## Advanced

**Q: Explain how you'd design a multi-tenant SaaS where Tenant A's data is provably isolated from Tenant B.**

A: Four layers of defense:

1. **JWT claims**: Cognito pre-token Lambda injects `tenant_id` into every access token. The token is signed by Cognito — the app cannot forge or alter it.
2. **Application middleware**: `requireAuth` extracts `tenant_id` from the verified JWT and attaches it to `req.tenantId`. All queries use this value.
3. **Database RLS**: `SET LOCAL app.current_tenant_id = 'uuid'` before every query; RLS policy enforces `tenant_id = current_setting(...)`. A developer cannot accidentally expose another tenant's data through a missing WHERE clause.
4. **S3 prefix isolation**: Files stored under `tenants/{tenantId}/`. Presigned URL generation always scopes the key to the requesting tenant's prefix.

For maximum isolation, use schema-per-tenant or DB-per-tenant — but these don't scale beyond ~100 tenants without significant operational overhead.

---

**Q: How do you handle a database schema migration in a zero-downtime ECS rolling deployment?**

A: The critical constraint is backward compatibility. During a rolling deploy, old and new task versions run simultaneously. The new code must work with the old schema (before migration), and the old code must work with the new schema (after migration).

Strategy — expand/contract pattern:
1. **Deploy 1 (Expand)**: Migration adds the new column as nullable, no application change needed. Old code ignores it.
2. **Deploy 2 (Migrate)**: Application code starts reading/writing the new column. Migration backfills existing rows.
3. **Deploy 3 (Contract)**: Make column NOT NULL (optional), drop old column if replacing.

Never: rename a column, change a column's type, or remove a column in the same deploy as the code that depends on the new schema.

---

**Q: You're seeing 503 errors on your ALB every day at 9 AM when users log in. What are the likely causes and how do you investigate?**

A: 503 from ALB means no healthy targets. Likely causes: (1) ECS task count is at minimum (2 tasks) and all are handling requests; auto-scaling triggered but new tasks take 60–90 seconds to become healthy — so there's a gap. Fix: increase minimum task count or enable scheduled scaling to pre-warm at 8:45 AM. (2) The health check on `/api/health` makes a DB query and the DB is slow at 9 AM (connection pool exhausted from the spike). Fix: make `/api/health` stateless (no DB call) — separate `/api/health/deep` for monitoring. (3) The ECS tasks are crashing due to OOM — memory too low for the morning traffic burst.

Investigation: CloudWatch → ALB metrics (HealthyHostCount drops to 0), ECS service events (task stopped reasons), CloudWatch Logs (OOM, unhandled exceptions), RDS metrics (connection count at 9 AM).

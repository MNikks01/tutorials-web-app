# Module 13 — Production Architectures: Common Mistakes

## Mistake 1: Skipping the HA Architecture to "Save Money"

**What happens:** A startup deploys to a single EC2 instance (or single-AZ RDS). Everything works fine for 6 months. Then the AZ has a hardware issue at 2 PM on a Tuesday — the app is down for 4 hours. An enterprise customer files a support ticket, escalates to legal, and the company loses a $200K contract. The cost to fix after the fact (re-architecting under pressure, compensation to customers) far exceeds what Multi-AZ would have cost.

**Fix:** If you have paying customers, Multi-AZ ALB + RDS Multi-AZ is non-negotiable. The cost increase from ~$35 to ~$200/month is insignificant versus the cost of downtime.

---

## Mistake 2: DB Query Inside the ALB Health Check

```javascript
// WRONG — one slow DB query causes cascade failure
app.get('/api/health', async (req, res) => {
  await db.query('SELECT 1');   // If DB is slow, this times out
  res.json({ status: 'ok' });
});
```

**What happens:** RDS has a 5-minute maintenance window. During it, connections are briefly disrupted. The health check endpoint queries the DB → health check times out → ALB marks all tasks unhealthy → ALB 503s for all users → RDS comes back → health check passes → service recovers. A 5-minute maintenance window became a 10-minute outage.

**Fix:** The ALB health check must respond immediately without any external dependency. Use `/api/health/deep` (with DB check) only for monitoring dashboards.

---

## Mistake 3: Using `:latest` Image Tag

**What happens:** You deploy with `image: myrepo:latest`. A bug is discovered. You want to roll back. But `latest` has already been overwritten with the bad image in ECR. The previous task definition also references `latest` — rolling back re-deploys the broken code. You're stuck.

**Fix:** Always tag images with the git commit SHA: `myrepo:$(git rev-parse --short HEAD)`. Each deployment creates an immutable artifact. Rolling back is `aws ecs update-service --task-definition family:previous-revision`.

---

## Mistake 4: Not Enabling the ECS Circuit Breaker

**What happens:** You deploy broken code (missing env var, DB connection string wrong). New tasks start, fail health checks, are replaced by more new tasks, which also fail. ECS keeps trying to reach desired count with failing tasks. After 30 minutes, half your tasks are the broken version, half the old version. ALB is routing to both. Users get intermittent errors.

**Fix:** Enable `deploymentCircuitBreaker: { enable: true, rollback: true }`. After a configurable number of failed tasks, ECS automatically reverts to the previous task definition. The deployment fails cleanly in under 5 minutes instead of degrading for 30 minutes.

---

## Mistake 5: Multi-Tenant Isolation Only in Application Layer

**What happens:** Your MERN app has a `WHERE tenant_id = $tenantId` clause in every query. A developer writes a new analytics endpoint and forgets the WHERE clause. All tenants' data is returned. Or: someone with psql access runs a query without the filter — same result.

**Fix:** PostgreSQL RLS is the correct defense. Application code can still include the filter (defense in depth), but RLS at the DB engine level is the authoritative control. Even a direct DB connection via psql can't bypass an RLS policy unless the user has `BYPASSRLS` privilege.

---

## Mistake 6: Terraform State in Local Files

**What happens:** Two engineers run `terraform apply` simultaneously. Local state files conflict. Engineer A's apply succeeds; Engineer B's apply uses stale state and creates duplicate resources — two NAT Gateways, two security groups with the same name (fails). Or: an engineer's laptop dies with the only copy of `terraform.tfstate`. You can import existing resources back, but it takes days.

**Fix:** Always use remote state from day 1: S3 bucket (versioned) + DynamoDB table for lock. Add this to `backend.tf` before the first `terraform apply`.

---

## Mistake 7: Putting RDS in a Public Subnet

**What happens:** RDS with `publicly_accessible = true` in a public subnet is directly reachable from the internet on port 5432. Automated scanners find it within hours. Combined with a weak password (or a developer accidentally using a dev password in prod), your entire database is exposed.

**Fix:** RDS belongs in the **DB subnet** (private, no internet route, no NAT). The only inbound rule on the RDS security group is TCP 5432 from the application security group. `publicly_accessible = false` always.

---

## Mistake 8: Ignoring Cost Until the Bill Arrives

**What happens:** A developer enables VPC Flow Logs to CloudWatch (not S3). Flow logs are high-volume. CloudWatch charges $0.50/GB ingested. After a week, the monthly CloudWatch bill is $3,000. Or: a NAT Gateway processing logs from an ECS service to CloudWatch at 10 GB/hour generates $108/day in NAT transfer costs.

**Fix:** Enable Cost Anomaly Detection before any deploy. Set a daily budget alert at 150% of expected spend. Review the Cost Explorer weekly for the first month of any new architecture. Common culprits: CloudWatch Logs ingestion (use S3 for Flow Logs), NAT Gateway data transfer (use S3 Gateway + Secrets Manager endpoints), unused Elastic IPs ($0.005/hr each), snapshot storage that accumulates.

# Module 13 — Production Architectures: Production Best Practices

## 1. Never Deploy with Root or Admin IAM

Every component gets a least-privilege IAM role scoped to exactly what it needs:

- EC2 instances → instance profiles (never access keys on the instance)
- ECS tasks → task role (runtime) + execution role (startup: pull image, fetch secrets)
- Lambda → execution role (only the specific DynamoDB tables, S3 buckets, and secrets it uses)
- GitHub Actions → OIDC role (no long-lived keys anywhere in CI/CD)

Test your roles: if removing a permission breaks the app, it was needed. If not, remove it. Review IAM Access Analyzer findings quarterly.

---

## 2. Immutable, Versioned Deployments

Tag Docker images with the git commit SHA (`ECR_REPO:abc1234`), never `:latest`. This makes rollbacks trivial: `aws ecs update-service --task-definition family:previous-revision`. It also makes debugging possible — you know exactly what code is running.

In Terraform: use `lifecycle { create_before_destroy = true }` on launch templates and other replaceable resources to prevent downtime during updates.

---

## 3. Health Checks Must Be Stateless

The ALB health check endpoint should return 200 immediately — never make a DB query inside it. If the DB is slow, the health check will fail and ALB will mark the target unhealthy, triggering cascading failures.

```javascript
// CORRECT — fast, stateless
app.get('/api/health', (req, res) => {
  res.json({ status: 'healthy', timestamp: new Date().toISOString() });
});

// WRONG — DB query in health check causes cascade failures
app.get('/api/health', async (req, res) => {
  await db.query('SELECT 1');  // If DB is slow, health check fails
  res.json({ status: 'healthy' });
});
```

Keep the deep health check (`/api/health/deep`) for monitoring dashboards only — never as the ALB target group health check path.

---

## 4. Circuit Breaker on ECS Deployments

Always enable the ECS deployment circuit breaker:

```json
{
  "deploymentCircuitBreaker": {
    "enable": true,
    "rollback": true
  }
}
```

Without this, a bad deploy (tasks that fail health checks) keeps trying to place tasks indefinitely. With it, ECS automatically rolls back to the previous task definition after repeated failures. This is the most important ECS safety setting.

---

## 5. Deletion Protection on Stateful Resources

```hcl
# RDS
resource "aws_db_instance" "main" {
  deletion_protection = true   # Requires manual disable before destroy
}

# ALB
resource "aws_lb" "main" {
  enable_deletion_protection = true
}

# Terraform — prevent accidental destroy
resource "aws_db_instance" "main" {
  lifecycle {
    prevent_destroy = true
  }
}
```

---

## 6. Database Migration Safety

Follow the expand/contract pattern for all schema changes:

| Phase | What you do | Risk |
|-------|-------------|------|
| Expand | Add nullable column | Safe — old code ignores new column |
| Migrate | Backfill data, switch code to use new column | Deploy with rolling update |
| Contract | Make NOT NULL, drop old column | Only after all tasks use new schema |

Never rename a column or change its type in a single deploy. This breaks the running old tasks immediately.

---

## 7. Connection Pool Sizing Formula

```
max_pool_size = floor(RDS.max_connections × 0.8 / number_of_tasks)

Example:
  RDS db.t3.medium: max_connections ≈ 170
  Target tasks: 10 (auto-scaling max)
  max_pool_size = floor(170 × 0.8 / 10) = 13 per task

Set pg.Pool({ max: 13 })
```

Use RDS Proxy when scaling beyond 20 ECS tasks — it multiplexes connections and eliminates the math.

---

## 8. Secrets Manager — Never Cache Miss in Production

The SecretCache pattern (1-hour TTL, in-memory) is mandatory. Per-request calls to Secrets Manager:
- Add 10–100ms latency to every request
- Risk Secrets Manager rate limit (10,000 API calls/second per region — sounds like a lot but a large service hits it)
- Cost money ($0.05 per 10,000 API calls)

```javascript
// Initialize once at module level — never inside request handlers
const cache = new Map();
const TTL = 60 * 60 * 1000;   // 1 hour

export async function getSecret(name) {
  const cached = cache.get(name);
  if (cached && cached.expiresAt > Date.now()) return cached.value;
  // ... fetch from SM, cache for 1hr
}
```

---

## 9. Monitoring Trio: Metrics + Logs + Traces

No single observability signal is enough:

- **Metrics** (CloudWatch): tell you _something_ is wrong — CPU spike, error count increase
- **Logs** (CloudWatch Logs Insights): tell you _what_ went wrong — specific error messages, request IDs
- **Traces** (X-Ray): tell you _where_ in the request chain it went wrong — which service or DB query is slow

Set up all three before going live. In production, structured JSON logging is mandatory — text logs are unsearchable at scale.

---

## 10. Cost Anomaly Detection

Enable AWS Cost Anomaly Detection (free service) to catch unexpected cost spikes before they become huge bills:

```bash
aws ce create-anomaly-monitor \
  --anomaly-monitor '{"MonitorName":"MERNMonitor","MonitorType":"DIMENSIONAL","MonitorDimension":"SERVICE"}'

aws ce create-anomaly-subscription \
  --anomaly-subscription '{
    "SubscriptionName": "AlertOnAnomaly",
    "MonitorArnList": ["arn:aws:ce::ACCOUNT_ID:anomalymonitor/MONITOR_ID"],
    "Subscribers": [{"Address":"your@email.com","Type":"EMAIL"}],
    "Threshold": 20,
    "Frequency": "DAILY"
  }'
```

Common causes of cost anomalies: NAT Gateway data transfer spike (check for log shipping to S3 not using endpoint), S3 API call spike (missing S3 gateway endpoint), EC2 instances accidentally launched in wrong region.

---

## Production Readiness Checklist

```
Security:
  [ ] No hardcoded credentials anywhere (check with git grep -r "AKIA")
  [ ] All EC2 instances use IMDSv2 (HttpTokens: required)
  [ ] All S3 buckets block public access
  [ ] RDS publicly_accessible = false
  [ ] Security groups: source is SG, not 0.0.0.0/0 for app ports

Reliability:
  [ ] ALB health checks on /api/health (stateless)
  [ ] ECS circuit breaker + rollback enabled
  [ ] RDS deletion_protection = true
  [ ] Minimum 2 ECS tasks across 2 AZs
  [ ] Auto Scaling Group min >= 2 if using EC2

Observability:
  [ ] Structured JSON logging to CloudWatch
  [ ] Log retention <= 90 days (cost)
  [ ] Alarms: CPU, memory, error rate, latency
  [ ] SNS topic with email/Slack subscription

Operations:
  [ ] Deployment via CI/CD (never manual ssh + edit)
  [ ] Terraform remote state (S3 + DynamoDB lock)
  [ ] Rollback procedure documented and tested
  [ ] Cost anomaly detection enabled
```

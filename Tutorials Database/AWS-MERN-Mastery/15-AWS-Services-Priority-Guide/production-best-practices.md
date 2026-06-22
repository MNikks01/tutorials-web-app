# Module 15 — AWS Services Priority Guide: Production Best Practices

## Practice 1: Never Hardcode Credentials — Ever

AWS SDK v3 automatically discovers credentials via the credential chain: environment variables → `~/.aws/credentials` → ECS task metadata → EC2 instance metadata. Every compute service has a corresponding IAM role:

- EC2 → instance profile
- ECS Fargate → task role
- Lambda → execution role
- GitHub Actions → OIDC role

**The rule:** If you're passing `accessKeyId` and `secretAccessKey` to an SDK client constructor in production code, that code is wrong. Remove it and use IAM roles.

---

## Practice 2: Secrets Manager SecretCache Pattern

Never call `GetSecretValueCommand` inside a request handler — that's an API call on every request (adds 50–200ms latency, costs money, and can hit rate limits).

Initialize a cache at module level:

```javascript
const cache = new Map();
const TTL   = 60 * 60 * 1000; // 1 hour

export async function getSecret(name) {
  const cached = cache.get(name);
  if (cached && cached.expiresAt > Date.now()) return cached.value;
  const { SecretString } = await smClient.send(new GetSecretValueCommand({ SecretId: name }));
  const value = JSON.parse(SecretString);
  cache.set(name, { value, expiresAt: Date.now() + TTL });
  return value;
}
```

The 1-hour TTL means rotated secrets take up to 1 hour to propagate — acceptable for DB credentials. For highly sensitive secrets that rotate more frequently, use a shorter TTL.

---

## Practice 3: Structured JSON Logging

Every log line should be parseable by CloudWatch Logs Insights:

```javascript
console.log(JSON.stringify({
  level:     'INFO',
  message:   'Order processed',
  orderId:   order.id,
  userId:    req.user.sub,
  requestId: req.id,             // correlation ID
  duration:  Date.now() - start,
  timestamp: new Date().toISOString(),
}));
```

This enables queries like:
```
fields @timestamp, duration, userId
| filter level = "ERROR" and duration > 5000
| stats count() by userId
```

Never log PII (email, phone, address, SSN) or secrets. Log IDs that let you look up the real data in the database.

---

## Practice 4: Graceful Shutdown for Zero-Downtime Deploys

ECS sends `SIGTERM` when replacing a task. Without a SIGTERM handler, the process dies immediately — in-flight requests fail. With a handler:

```javascript
process.on('SIGTERM', async () => {
  // 1. Stop accepting new connections
  server.close(async () => {
    // 2. Wait for in-flight requests to complete
    await pgPool.end();
    await redisClient.quit();
    process.exit(0);
  });
  // 3. Force exit after 25 seconds (ECS default SIGKILL timeout)
  setTimeout(() => process.exit(1), 25000);
});
```

Also required: `app.set('trust proxy', 1)` when running behind an ALB, so `req.ip` returns the real client IP (not the ALB IP), and rate limiting works correctly.

---

## Practice 5: Delete Protection on Critical Resources

Prevent accidental destruction:

```hcl
# RDS
resource "aws_db_instance" "app" {
  deletion_protection = true
  lifecycle { prevent_destroy = true }
}

# S3 bucket with user data
resource "aws_s3_bucket" "uploads" {
  lifecycle { prevent_destroy = true }
}
```

Also: `skip_final_snapshot = false` on RDS — always take a snapshot before deletion. Even with `prevent_destroy`, someone could remove the lifecycle block and `terraform apply`. The final snapshot is the last line of defense.

---

## Practice 6: ECS Circuit Breaker + Rollback

Bad deploys should fail fast and roll back automatically:

```hcl
resource "aws_ecs_service" "app" {
  deployment_circuit_breaker {
    enable   = true
    rollback = true   # Automatically roll back on deployment failure
  }
}
```

Without this, a broken image causes ECS to repeatedly try to start the new task, fail, and leave the service degraded. With circuit breaker, ECS detects repeated failures and rolls back to the last stable task definition.

---

## Practice 7: RDS Never Publicly Accessible

```hcl
resource "aws_db_instance" "app" {
  publicly_accessible = false   # ALWAYS
  # Place in private/DB subnets only
  db_subnet_group_name = aws_db_subnet_group.app.name
}
```

Access RDS from your application servers via the private endpoint. For manual DB access during development/debugging, use EC2 bastion (or preferably SSM Session Port Forwarding — no bastion host needed):

```bash
aws ssm start-session \
  --target <ec2-instance-id> \
  --document-name AWS-StartPortForwardingSessionToRemoteHost \
  --parameters '{"host":["mydb.cluster-xxx.us-east-1.rds.amazonaws.com"],"portNumber":["5432"],"localPortNumber":["5432"]}'
```

Then connect `psql` to `localhost:5432`.

---

## Practice 8: Cognito JWT Verification at Module Level

```javascript
// CORRECT: verifier created ONCE at module load — JWKS cached
import { CognitoJwtVerifier } from 'aws-jwt-verify';

const verifier = CognitoJwtVerifier.create({
  userPoolId: process.env.COGNITO_USER_POOL_ID,
  tokenUse:   'access',
  clientId:   process.env.COGNITO_CLIENT_ID,
});

export const requireAuth = async (req, res, next) => {
  try {
    req.user = await verifier.verify(req.headers.authorization?.slice(7));
    next();
  } catch {
    res.status(401).json({ error: 'Unauthorized' });
  }
};
```

Never use `jsonwebtoken` with a shared secret for Cognito — Cognito uses asymmetric RSA keys. Never create the verifier inside the request handler — that re-fetches JWKS on every request.

---

## Practice 9: S3 Block Public Access on All Buckets

```hcl
resource "aws_s3_bucket_public_access_block" "app" {
  bucket                  = aws_s3_bucket.app.id
  block_public_acls       = true
  block_public_policy     = true
  ignore_public_acls      = true
  restrict_public_buckets = true
}
```

All four settings must be true. Use CloudFront + OAC for public content delivery. Use presigned URLs for private file access. Never make an S3 bucket public — even for a "public" website.

---

## Practice 10: CloudWatch Alarms at Minimum 3 Evaluation Periods

```hcl
resource "aws_cloudwatch_metric_alarm" "api_errors" {
  evaluation_periods  = 3               # Not 1 — reduces false positives
  treat_missing_data  = "notBreaching"  # Not "breaching" — data gaps shouldn't alert
  alarm_actions       = [aws_sns_topic.alerts.arn]
  ok_actions          = [aws_sns_topic.alerts.arn]  # Alert on recovery too
}
```

Alarms to set on every production ECS service:
- CPU > 80% for 3 minutes
- Memory > 85% for 3 minutes
- ALB 5XX error rate > 1% for 3 minutes
- ALB p99 response time > 2000ms for 3 minutes
- Task count < desired count for 5 minutes (task crash detection)

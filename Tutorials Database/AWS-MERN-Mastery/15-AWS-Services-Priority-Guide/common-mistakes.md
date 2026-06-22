# Module 15 — AWS Services Priority Guide: Common Mistakes

## Mistake 1: Hardcoded AWS Credentials in Code

**Wrong:**
```javascript
const s3 = new S3Client({
  region: 'us-east-1',
  credentials: {
    accessKeyId:     'AKIAIOSFODNN7EXAMPLE',   // NEVER
    secretAccessKey: 'wJalrXUtnFEMI/K7MDENG/bPxRfiCYEXAMPLEKEY', // NEVER
  }
});
```

**Why it's bad:** Credentials committed to git get leaked — there are bots that scan GitHub for AWS keys within seconds of pushing. AWS will email you and sometimes revoke them automatically. But the damage (charges, data exfiltration) may already be done.

**Fix:** Remove the `credentials` property entirely. The SDK automatically uses the IAM role attached to EC2/ECS/Lambda via the credential chain.

---

## Mistake 2: Calling Secrets Manager on Every Request

**Wrong:**
```javascript
app.get('/products', async (req, res) => {
  // This runs on EVERY request — 100 req/s = 100 API calls/s to Secrets Manager
  const secret = await smClient.send(new GetSecretValueCommand({
    SecretId: 'production/myapp/db-creds'
  }));
  const creds = JSON.parse(secret.SecretString);
  const pool  = new Pool(creds); // Creates a new pool on every request!
  // ...
});
```

**Why it's bad:** Secrets Manager charges per API call ($0.05 per 10,000 calls — adds up at scale). Creates a new connection pool on every request (thousands of idle connections). Adds 100–200ms to every request.

**Fix:** Use the SecretCache pattern (module-level Map with 1-hour TTL). Create the pool once lazily at module level.

---

## Mistake 3: RDS with `publicly_accessible = true`

**Wrong:**
```hcl
resource "aws_db_instance" "app" {
  publicly_accessible = true  # Database reachable from internet
  # ...
}
```

**Why it's bad:** Your database is exposed to the entire internet. Even with a strong password, this is a significant attack surface. Bots continuously scan for publicly accessible RDS instances.

**Fix:** `publicly_accessible = false`, place in private subnets, and use SSM Session Manager port forwarding for admin access.

---

## Mistake 4: DynamoDB TTL Set in Milliseconds

**Wrong:**
```javascript
const item = {
  PK:  `SESSION#${sessionId}`,
  TTL: Date.now() + 7 * 24 * 60 * 60 * 1000, // milliseconds — 1000x too large
};
```

**Why it's bad:** `Date.now()` returns milliseconds. DynamoDB TTL expects a Unix timestamp in **seconds**. Your item will expire in the year 35000+ instead of in 7 days. The item never gets deleted.

**Fix:**
```javascript
TTL: Math.floor(Date.now() / 1000) + 7 * 24 * 3600, // seconds
```

---

## Mistake 5: `SET` Instead of `SET LOCAL` for PostgreSQL RLS

**Wrong:**
```javascript
// In a connection pool scenario
await client.query(`SET app.current_tenant_id = '${tenantId}'`);
await client.query('SELECT * FROM resources WHERE ...');
client.release(); // Connection returns to pool WITH tenant_id still set!
```

**Why it's bad:** Session-level `SET` persists across transactions. When the connection is returned to the pool and the next request gets it, it still has the previous tenant's `app.current_tenant_id`. This causes cross-tenant data leakage.

**Fix:** Always wrap in a transaction and use `SET LOCAL`:
```javascript
await client.query('BEGIN');
await client.query(`SET LOCAL app.current_tenant_id = '${tenantId}'`);
await client.query('SELECT * FROM resources WHERE ...');
await client.query('COMMIT');
// SET LOCAL is cleared at COMMIT — safe for pool reuse
```

---

## Mistake 6: No Graceful Shutdown Handler

**Wrong:**
```javascript
// No SIGTERM handler — ECS rolling deploy kills requests abruptly
const server = app.listen(3000);
```

**Why it's bad:** ECS sends SIGTERM before replacing a task. Without a handler, Node.js exits immediately (default behavior). In-flight HTTP requests return 502/503 to clients. Users see errors during every deploy.

**Fix:**
```javascript
process.on('SIGTERM', () => {
  server.close(async () => {
    await pool.end();
    process.exit(0);
  });
  setTimeout(() => process.exit(1), 25000);
});
```

---

## Mistake 7: Deploying `:latest` Docker Tag to ECS

**Wrong:**
```hcl
resource "aws_ecs_task_definition" "app" {
  container_definitions = jsonencode([{
    image = "${aws_ecr_repository.app.repository_url}:latest"
    # ECS can't tell if latest changed — may not pull new image
  }])
}
```

**Why it's bad:** `:latest` is mutable — ECS doesn't know if the image changed. After pushing a new build tagged `:latest`, ECS may use the cached local image from the previous task, not the new one. Rollbacks are impossible (you can't go back to a specific `:latest`).

**Fix:** Use immutable tags (git SHA or version number):
```bash
IMAGE_TAG=$(git rev-parse --short HEAD)
docker tag myapp:latest $ECR_REPO:$IMAGE_TAG
docker push $ECR_REPO:$IMAGE_TAG
# Update task definition with the specific tag
```

---

## Mistake 8: CloudWatch Alarm with `evaluation_periods = 1`

**Wrong:**
```hcl
resource "aws_cloudwatch_metric_alarm" "cpu" {
  evaluation_periods  = 1    # Fires on a single data point spike
  treat_missing_data  = "breaching"  # Fires when data is missing
}
```

**Why it's bad:** A 1-minute CPU spike from a cron job or garbage collection triggers a false alarm. `treat_missing_data = "breaching"` causes alarms to fire during deployments when the old task is stopping and metrics briefly disappear.

**Fix:**
```hcl
evaluation_periods  = 3               # Requires 3 consecutive breaches
treat_missing_data  = "notBreaching"  # Missing data is not a problem
```

---

## Mistake 9: Missing `app.set('trust proxy', 1)` Behind ALB

**Wrong:**
```javascript
const app = express();
// No trust proxy setting — app is behind ALB

app.use(rateLimit({
  keyGenerator: (req) => req.ip,  // req.ip is the ALB IP, not the client!
  // Rate limiting now applies to all users collectively (the ALB)
}));
```

**Why it's bad:** ALB terminates HTTPS and forwards requests to ECS. Without `trust proxy`, `req.ip` is the ALB's private IP — all users share the same rate limit bucket. Logs show ALB IP instead of client IP. Geo-based logic breaks.

**Fix:**
```javascript
app.set('trust proxy', 1);  // Trust one layer of proxy (the ALB)
// Now req.ip reads from X-Forwarded-For correctly
```

---

## Mistake 10: Terraform Local State in Production

**Wrong:**
```hcl
# No backend block — state stored in terraform.tfstate on local disk
terraform {
  required_providers {
    aws = { source = "hashicorp/aws" }
  }
}
```

**Why it's bad:** Local state means only one person can run Terraform safely. If two people run `terraform apply` simultaneously, state gets corrupted. If your laptop dies, you lose the state file — Terraform no longer knows what it manages, and you'd have to import every resource manually.

**Fix:**
```hcl
terraform {
  backend "s3" {
    bucket         = "myapp-terraform-state"
    key            = "production/terraform.tfstate"
    region         = "us-east-1"
    encrypt        = true
    dynamodb_table = "terraform-state-lock"  # Prevents concurrent applies
  }
}
```

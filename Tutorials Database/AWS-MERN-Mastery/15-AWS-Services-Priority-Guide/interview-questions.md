# Module 15 — AWS Services Priority Guide: Interview Questions

## Beginner Level

**Q: What is IAM and why does every AWS service require it?**

A: IAM (Identity and Access Management) is AWS's permission system. Every API call to any AWS service must be authenticated (who is calling?) and authorized (are they allowed?). IAM Roles are attached to compute resources — EC2 instance profiles, ECS task roles, Lambda execution roles — so code can call AWS APIs without hardcoding credentials. The credential chain automatically finds the role: environment variables → ECS metadata → EC2 metadata. You never pass `accessKeyId`/`secretAccessKey` in production code.

---

**Q: What's the difference between S3 and EBS?**

A: S3 is object storage — you store files identified by a key (path), accessible over HTTP, unlimited scale, pay per GB stored. EBS is block storage — it's a virtual disk attached to a specific EC2 instance, like a hard drive. Use S3 for files, images, backups, and static websites. Use EBS only when the application needs a real filesystem (database data files, EC2 root volume). Files on EBS are lost if you terminate the EC2 instance (unless you take a snapshot). Files on S3 persist independently of any compute.

---

**Q: Why use CloudFront in front of S3 instead of serving directly from S3?**

A: Three reasons. First, security: S3 buckets should block all public access; CloudFront uses Origin Access Control (OAC) — only CloudFront can read from the bucket. Second, performance: CloudFront has 400+ edge locations worldwide; S3 is in one region. Users in Singapore get content from Singapore, not us-east-1. Third, cost: CloudFront data transfer is cheaper than S3 data transfer out, and caching reduces S3 requests.

---

**Q: What is a VPC and why do I need one?**

A: A VPC (Virtual Private Cloud) is a logically isolated network in AWS. Without it, your EC2 instances and RDS databases would be on the public internet. A VPC lets you put compute in private subnets (no direct internet access) and databases in DB subnets (only reachable from your app). Security groups act as firewalls — your RDS only accepts connections from your app's security group. Your EC2 instances reach the internet through a NAT Gateway without having a public IP. In practice: every production MERN app needs a VPC.

---

**Q: What's the difference between SQL (RDS) and NoSQL (DynamoDB)?**

A: RDS PostgreSQL is relational — tables with fixed schemas, foreign keys, JOINs, ACID transactions. Great for complex queries and data integrity. DynamoDB is key-value/document — flexible schema, scales to millions of requests/sec, but no JOINs. You look up items by a partition key (PK) and optional sort key (SK). Great for carts, sessions, event logs, real-time data. In MERN apps: use PostgreSQL for users/orders/products (relational), DynamoDB for carts/sessions/activity feeds (high-scale, simple access patterns).

---

## Intermediate Level

**Q: Explain how Cognito authentication works in a MERN app.**

A: User submits email/password. Your Node.js backend (or directly from frontend) calls Cognito `InitiateAuth`. Cognito verifies credentials and returns an AccessToken (JWT, 1hr expiry), IdToken, and RefreshToken. The frontend sends `Authorization: Bearer <AccessToken>` on every API request. The Node.js backend verifies the JWT using `aws-jwt-verify` (never `jsonwebtoken` with a shared secret — that requires fetching the secret). `aws-jwt-verify` fetches Cognito's public keys (JWKS) once and caches them, so verification is local and fast. The JWT contains `sub` (userId), `email`, `cognito:groups`, and any custom attributes.

---

**Q: Why is `SET LOCAL` required for PostgreSQL Row-Level Security instead of `SET`?**

A: Connection pooling is the reason. `SET app.current_tenant_id = 'tenant-123'` sets a session-level variable. When the query finishes and the connection returns to the pool, the variable persists on that connection. The next request that gets this connection from the pool will have the previous tenant's ID set — cross-tenant data leakage. `SET LOCAL` limits the variable to the current transaction only. When the transaction ends, the variable is automatically cleared. So every request must use a transaction with `BEGIN` / `SET LOCAL` / query / `COMMIT`, which is exactly how `withTenantScope` middleware works.

---

**Q: What's the difference between ECS task role and ECS execution role?**

A: The execution role is used by the ECS control plane to pull the Docker image from ECR and write logs to CloudWatch before the container starts. The task role is used by the code running inside the container to call AWS APIs (S3, DynamoDB, Secrets Manager). They're separate because the permissions needed to start a container are different from the permissions the application code needs. In Terraform: `execution_role_arn` = ECR pull + CloudWatch logs. `task_role_arn` = whatever your app code needs (S3, DynamoDB, etc.).

---

**Q: When would you use Lambda instead of ECS Fargate?**

A: Lambda for: event-driven tasks (S3 trigger, SQS consumer, EventBridge cron), infrequent operations (< 1 invocation/second sustained), short-lived tasks (< 15 minutes), and spiky traffic where you'd otherwise overprovision. ECS Fargate for: long-running HTTP servers, WebSocket connections, tasks that need > 10 GB memory or > 6 vCPU, apps where cold starts are unacceptable, or workloads running continuously where Lambda per-invocation pricing becomes more expensive than reserved containers. Key cost inflection: at ~1M+ invocations/month with significant duration, ECS becomes cheaper.

---

**Q: What is the purpose of `evaluation_periods = 3` in a CloudWatch alarm?**

A: An alarm fires when the threshold is breached for `evaluation_periods` consecutive data points. With `evaluation_periods = 1`, a single spike triggers the alarm — lots of false positives. With 3, CPU must be > 80% for 3 consecutive minutes before alerting. This filters out transient spikes (a batch job, a cron task) from sustained high load that actually needs attention. Also use `treat_missing_data = "notBreaching"` — if an ECS task is cycling and temporarily produces no metrics, you don't want an alarm firing because data disappeared.

---

## Advanced Level

**Q: How does GitHub Actions OIDC authentication work with AWS, and why is it better than storing AWS keys?**

A: GitHub Actions can get a short-lived token from GitHub's OIDC provider, then exchange it for temporary AWS credentials using `sts:AssumeRoleWithWebIdentity` — no long-term AWS access keys stored in GitHub Secrets. The trust policy on the IAM role restricts which GitHub repo and branch can assume it (`StringLike` condition on `token.actions.githubusercontent.com:sub` = `repo:myorg/myrepo:*`). The credentials are valid only for the duration of the workflow run. If GitHub is compromised, there are no long-lived keys to steal. If you accidentally expose the OIDC token, it's already expired.

---

**Q: Describe the expand/contract migration pattern. When is it required?**

A: For zero-downtime schema changes on tables with live traffic. The naive approach — `ALTER TABLE ADD COLUMN NOT NULL` — locks the table for seconds/minutes on large tables, causing outages. Expand/contract does it in 3 deployments. Phase 1 (expand): add the column as nullable, deploy app code that writes to both old and new column. Phase 2: backfill existing rows with `UPDATE` in batches (not a single transaction — that locks the whole table). Phase 3 (contract): add NOT NULL constraint + DROP old column, deploy app code that reads only new column. Required whenever: adding NOT NULL columns, renaming columns, changing column types, or any change that would require a table lock on a large table.

---

**Q: How do you size a PostgreSQL connection pool for ECS Fargate?**

A: Formula: `max_connections_per_task = floor(rds_max_connections × 0.8 / task_count)`. RDS `max_connections` is determined by instance class (db.t3.medium = ~170 connections). Reserve 20% for admin/monitoring. Divide by task count. Example: db.t3.medium with 3 ECS tasks → `floor(170 × 0.8 / 3)` = 45 connections per task. Use RDS Proxy when task count is high (> 10 tasks) — Proxy multiplexes connections and keeps the actual DB connection count low regardless of how many tasks you run. Never exceed `max_connections` — PostgreSQL starts rejecting all new connections with "FATAL: sorry, too many clients already".

---

**Q: How would you debug intermittent 5xx errors in an ECS service?**

A: Systematic approach: (1) CloudWatch Logs Insights — query for ERROR level logs in the time window, check for patterns (specific endpoint, specific user, memory/timeout messages). (2) ALB access logs — 502s come from ALB failing to reach the task (task crashed or rejected connection). 504s are timeouts. 503s mean no healthy targets (ECS circuit breaker triggered?). (3) ECS service events — `aws ecs describe-services` shows if tasks are crashing and restarting (exit code 1 = app error, 137 = OOM killed, 143 = SIGTERM not handled). (4) CloudWatch Container Insights — memory and CPU usage patterns. (5) `aws ecs execute-command` into a running task to check env vars, connectivity to RDS/Redis. Fix: most 5xx from ECS are either OOM (increase memory or fix memory leak), connection pool exhaustion (tune pool size), or dependency outages (RDS restart, Redis failover). Graceful shutdown + circuit breaker prevent cascading failures.

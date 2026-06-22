# Module 15 — AWS Services Priority Guide: Theory

## Why a Priority Guide?

AWS offers 200+ services. Learning all of them is neither practical nor useful. The priority guide answers the question MERN developers actually ask: **which services do I need to know, in what order, and to what depth?**

The answer depends on three factors: how frequently the service appears in job descriptions and system design interviews, how directly it integrates with the MERN stack, and how much leverage it provides (one service solves many problems).

---

## Tier 1: Must Know Deeply (Every MERN Job Requires These)

These are not optional. A MERN developer who cannot discuss these services in detail will fail AWS-focused technical interviews and will be unable to maintain production MERN applications.

**EC2** — The fundamental compute unit. Even if you deploy to ECS or Lambda, you need to understand EC2 concepts (instance types, AMIs, security groups, IAM instance profiles) because they underpin everything else. Know: instance types for different workloads, IMDSv2, instance profiles vs access keys.

**S3** — Every MERN app stores files. Know: presigned URLs (3-step upload), public vs private buckets, versioning, lifecycle rules, OAC for CloudFront, CORS configuration.

**RDS** — PostgreSQL is the most common relational DB in MERN stacks. Know: connection pooling (pg.Pool), Multi-AZ, `publicly_accessible = false`, connection limits, performance insights.

**IAM** — The security foundation for everything. Know: roles vs users vs groups, least privilege, instance profiles, OIDC for CI/CD, trust policies, permission boundaries.

**CloudFront** — CDN for React SPA + static assets. Know: OAC for S3, cache behaviors, custom error responses (SPA routing), CloudFront Functions for URL rewriting.

**Route 53** — DNS for production apps. Know: Alias vs CNAME (Alias for apex domains), health checks, failover routing, TTL impact on deploy rollbacks.

**VPC** — Network isolation. Know: public/private/DB subnet tiers, security groups (source = SG not CIDR), NAT Gateways (HA design), VPC endpoints (S3 gateway free).

---

## Tier 2: Must Know Well (Required for Senior/Lead Roles)

**ECS Fargate** — Container-based deployment without server management. The modern alternative to EC2 for most MERN backends. Know: task definitions, rolling deployments, circuit breaker, Fargate Spot, auto scaling.

**Cognito** — Managed authentication for MERN apps. Know: User Pools, App Clients (no secret for SPA), JWT verification with aws-jwt-verify, Groups for RBAC, pre-token Lambda for custom claims.

**Secrets Manager** — Store and rotate credentials. Know: SecretCache pattern (1hr TTL), ignore_changes in Terraform, never per-request API calls.

**Lambda** — Serverless compute for event-driven patterns. Know: cold starts, connection reuse outside handler, Lambda Layers, EventBridge warmup.

**DynamoDB** — NoSQL for high-throughput/ephemeral data. Know: single-table design, PK/SK patterns, GSIs, TTL, transactions.

**CloudWatch** — Monitoring and logging. Know: structured JSON logging, Logs Insights queries, metric filters, alarms with proper evaluation periods.

**Elastic Load Balancing (ALB)** — Traffic distribution. Know: target groups, health checks, HTTPS listeners, deregistration delay.

---

## Tier 3: Know Enough to Use (Common in Production)

**ElastiCache (Redis)** — Caching and pub/sub. Required for Socket.io multi-task deployments.

**SSM Parameter Store** — Non-sensitive configuration. Free tier for String parameters.

**ECR** — Docker image registry. Know: ECR lifecycle policies, image scanning, immutable tags.

**SNS** — Notifications. Know: SNS → email/Slack for CloudWatch alarms.

**SQS** — Message queues. Know: when to use SQS over direct API calls (async processing, decoupling).

**ACM** — SSL/TLS certificates. Know: DNS validation, us-east-1 requirement for CloudFront certs.

**CodePipeline/CodeBuild** — AWS-native CI/CD alternative to GitHub Actions.

---

## Tier 4: Know They Exist (Use When Problem Fits)

**Aurora** — MySQL/PostgreSQL-compatible DB with better scaling and global database support.

**EventBridge** — Event bus for Lambda triggers (warmup, scheduled jobs).

**Step Functions** — Orchestrate multi-step workflows.

**API Gateway** — REST/HTTP API gateway. HTTP API version pairs with Lambda.

**Kinesis** — Real-time data streaming (logs, analytics at massive scale).

**Athena** — Query S3 data with SQL (analytics, log analysis).

**WAF** — Web Application Firewall for rate limiting and IP blocking at CloudFront/ALB level.

---

## The 80/20 Rule for AWS

80% of MERN production architectures use: EC2 or ECS, ALB, RDS, S3, CloudFront, Cognito, Secrets Manager, Route 53, VPC, and CloudWatch. Knowing these 10 services deeply is more valuable than knowing 50 services superficially.

The remaining 20% (Lambda, DynamoDB, SQS, ElastiCache, etc.) are used for specific patterns — learn them when you need them, not upfront.

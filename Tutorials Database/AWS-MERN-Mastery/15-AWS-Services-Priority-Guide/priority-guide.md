# Module 15: AWS Services Priority Guide for MERN Developers

The honest answer to "which AWS services should I learn?" — ranked by how often you'll actually use them in production MERN apps.

---

## Tier 1: Must Know (use in almost every project)

These are non-negotiable. You cannot ship a production MERN app without them.

### IAM
**What:** Identity and access management — users, roles, policies.
**Why essential:** Every AWS action requires permissions. Getting IAM wrong = security breach or broken deployments.
**Key concepts:** Roles for EC2/Lambda/ECS, least-privilege policies, OIDC for CI/CD.

### EC2
**What:** Virtual servers.
**Why essential:** The foundation of AWS. Even if you move to containers, you need to understand EC2 for debugging, bastion hosts, and understanding cost.
**Key concepts:** Instance types, security groups, AMIs, key pairs, Elastic IPs.

### S3
**What:** Object storage.
**Why essential:** You'll use S3 in every app — file uploads, static hosting, deployment artifacts, backups, Lambda zip files.
**Key concepts:** Presigned URLs, bucket policies, CORS, lifecycle rules, versioning.

### CloudFront
**What:** CDN.
**Why essential:** Every React frontend should be on CloudFront. Dramatically improves load time globally and reduces S3 costs.
**Key concepts:** Distributions, cache behaviors, TTL strategy, OAC with S3, SPA routing fix via CloudFront Functions.

### Route 53
**What:** DNS.
**Why essential:** You need a domain. Route 53 integrates natively with all AWS services.
**Key concepts:** A vs CNAME vs ALIAS records, health checks, ACM for HTTPS.

### ACM (Certificate Manager)
**What:** Free SSL/TLS certificates.
**Why essential:** HTTPS is mandatory. ACM is free and auto-renews.
**Note:** Must provision in us-east-1 for CloudFront.

### CloudWatch
**What:** Monitoring, logs, alarms, dashboards.
**Why essential:** You're flying blind without it. Lambda, ECS, RDS all send logs here automatically.
**Key concepts:** Log Groups, Log Insights queries, metric alarms, dashboards.

### Secrets Manager
**What:** Secure storage for credentials, API keys, connection strings.
**Why essential:** Never put secrets in environment variables in plain text. All production apps need this.
**Key concepts:** GetSecretValue, caching, rotation, vs SSM Parameter Store.

---

## Tier 2: Frequently Used (learn after Tier 1)

You'll need these for most production apps beyond MVP.

### ECS Fargate
**What:** Serverless containers.
**Why important:** The best way to run Node.js APIs at scale. No server management, auto-scaling, zero-downtime deployments.
**Learn when:** You outgrow EC2 or need multiple services.

### VPC
**What:** Virtual private network — your isolated network in AWS.
**Why important:** Production apps put databases in private subnets. Understand this or your security posture is weak.
**Key concepts:** Public vs private subnets, NAT Gateway, security group layering, VPC endpoints.

### RDS
**What:** Managed relational databases (PostgreSQL, MySQL).
**Why important:** MongoDB Atlas is great, but many teams use PostgreSQL. RDS handles backups, patches, Multi-AZ automatically.
**Key concepts:** db.t4g instance types, Multi-AZ, connection pooling, RDS Proxy.

### DynamoDB
**What:** Managed NoSQL database.
**Why important:** When you need unlimited scale with single-digit millisecond latency. Sessions, user activity, game state.
**Key concepts:** Partition key design, GSIs, on-demand vs provisioned, DynamoDB Streams.

### Lambda
**What:** Serverless functions, run on demand.
**Why important:** Incredible for async processing, cron jobs, webhooks, image processing, SQS consumers.
**Key concepts:** Cold starts, execution context reuse, layers, event sources.

### API Gateway
**What:** Managed HTTP/WebSocket API layer.
**Why important:** Front for Lambda functions. HTTP API is cheap and simple; WebSocket API enables real-time features.
**Key concepts:** HTTP API vs REST API, Lambda proxy integration, CORS configuration.

### Cognito
**What:** Managed authentication service.
**Why important:** Building auth from scratch is dangerous and time-consuming. Cognito handles signup, login, MFA, social logins.
**Key concepts:** User Pools vs Identity Pools, JWT verification, Lambda triggers.

### ECR
**What:** Private Docker container registry.
**Why important:** You need somewhere to push Docker images. ECR integrates seamlessly with ECS and CodeBuild.

### ALB (Application Load Balancer)
**What:** Layer-7 HTTP load balancer.
**Why important:** Required for ECS multi-task deployments, path-based routing, SSL termination.

---

## Tier 3: Situation-Specific (learn when you need them)

These are powerful but only relevant in specific scenarios.

### SQS (Simple Queue Service)
**When:** Async job processing — order emails, image processing, report generation. Anything that doesn't need to happen in the user's request.
**Pattern:** API → SQS → Lambda consumer. Decouples services, handles burst traffic.

### SNS (Simple Notification Service)
**When:** Fan-out notifications — one event, many consumers. New user registered → send welcome email + notify analytics + update CRM.
**Pattern:** SQS for queuing, SNS for broadcasting.

### ElastiCache (Redis)
**When:** You need sub-millisecond data access: sessions, shopping carts, rate limiting, caching DB query results.
**Node.js:** Use `ioredis` client with TLS (ElastiCache requires TLS in production).

### CodePipeline + CodeBuild
**When:** Your team wants an AWS-native CI/CD pipeline (no GitHub Actions). Or compliance requires build artifacts to stay in your AWS account.
**Recommendation:** Start with GitHub Actions — simpler, free tier is generous. Add CodePipeline if you have specific AWS-native requirements.

### CloudFormation / CDK
**When:** You need AWS-native IaC. CDK is TypeScript-first and excellent.
**Recommendation:** Learn Terraform first (cross-cloud, bigger community for MERN devs). Add CDK/CloudFormation if you go deep into AWS.

### Step Functions
**When:** Multi-step workflows with branching, retries, parallel execution. Order fulfillment flow, video processing pipeline, onboarding sequences.
**Key insight:** When you have 5+ Lambda functions chained together, Step Functions is cleaner than ad-hoc SQS chaining.

### EventBridge
**When:** Event-driven architecture — services emit events, multiple consumers react. More structured than SNS, better filtering, custom event buses.

### SES (Simple Email Service)
**When:** Sending transactional emails from your app (order confirmations, password resets, invitations). Much cheaper than SendGrid at scale.
**Note:** Requires domain verification and moving out of sandbox for production sends.

### OpenSearch (Elasticsearch)
**When:** Full-text search, log analytics, product search with facets/filters.
**MongoDB Atlas Search is often better** for MERN apps — same cluster, no extra service.

### Kinesis
**When:** Real-time data streaming — clickstream analytics, IoT sensor data, real-time dashboards. High-volume event ingestion.
**Most MERN apps don't need this** — use SQS + Lambda instead.

### WAF (Web Application Firewall)
**When:** You're getting bot traffic, need to block countries, protect against SQLi/XSS at the CDN layer, or have compliance requirements.
**Cost:** ~$5/month base + $1/million requests.

---

## Tier 4: Enterprise / Nice to Know

Learn these when you have dedicated DevOps resources or specific enterprise requirements.

| Service | What | When |
|---------|------|------|
| **AWS Organizations** | Multi-account management | Managing prod/staging/dev as separate AWS accounts |
| **Control Tower** | Landing zone for multi-account | Enterprise governance setup |
| **GuardDuty** | Threat detection | Always enable — $3/month, catches credential compromise |
| **Config** | Resource compliance auditing | Compliance requirements (SOC2, HIPAA) |
| **CloudTrail** | API audit log | Who did what and when — enable by default |
| **Inspector** | Vulnerability scanning | ECR image scanning, EC2 CVE detection |
| **Macie** | S3 data classification | Find PII accidentally stored in S3 |
| **Backup** | Centralized backup policy | Multi-resource backup orchestration |
| **Transfer Family** | SFTP/FTPS server | Legacy systems needing FTP uploads |
| **App Runner** | Simplified container hosting | Simpler than ECS but less control |
| **Amplify** | Full-stack React hosting | Fast prototyping, opinionated React/Next.js deployment |
| **Aurora Serverless v2** | Auto-scaling RDS | Variable workloads where you want DB that scales to zero |

---

## Learning Order Recommendation

**Week 1–2:** IAM, S3, CloudFront, Route 53, ACM
→ Deploy a React app to CloudFront with custom domain

**Week 3–4:** EC2, Secrets Manager, CloudWatch
→ Deploy Node.js API on EC2 with monitoring

**Week 5–6:** VPC, ECS Fargate, ECR, ALB
→ Containerize and deploy to ECS

**Week 7–8:** Cognito, RDS or DynamoDB
→ Add auth and a proper database

**Week 9–10:** Lambda, API Gateway, SQS
→ Add async job processing

**Week 11–12:** CI/CD (GitHub Actions + OIDC), production hardening
→ Automated deployments, alerts, cost optimization

---

## Services to Avoid (or use carefully) as a MERN Developer

**Elastic Beanstalk** — abstraction over EC2/ECS that adds complexity without much benefit. Use EC2 directly or ECS instead.

**Lightsail** — good for very simple use cases but you'll outgrow it quickly and migration is painful.

**EKS (Kubernetes)** — enormous operational complexity. Unless you have a dedicated DevOps team and > 50 microservices, ECS Fargate achieves the same goals with 1/10th the complexity.

**OpsWorks** — legacy Chef/Puppet-based configuration management. Use Terraform + Ansible or just user-data scripts instead.

**SimpleDB** — legacy, superseded by DynamoDB.

---

## Quick Reference: Service → Use Case

| Use Case | Service |
|----------|---------|
| Host React SPA | S3 + CloudFront |
| Run Node.js API (simple) | EC2 t3.small |
| Run Node.js API (production) | ECS Fargate |
| Run background jobs | Lambda |
| Store user files | S3 + presigned URLs |
| PostgreSQL database | RDS or Aurora |
| MongoDB | MongoDB Atlas (preferred) or DocumentDB |
| Key-value / session store | DynamoDB or ElastiCache Redis |
| Authentication | Cognito |
| Async message queue | SQS |
| Real-time / WebSocket | API Gateway WebSocket + Lambda |
| Store secrets | Secrets Manager |
| DNS + domain | Route 53 |
| SSL certificate | ACM |
| Logs + monitoring | CloudWatch |
| Distributed tracing | X-Ray |
| Container registry | ECR |
| CI/CD | GitHub Actions + OIDC |
| IaC | Terraform |
| Cost management | Cost Explorer + Budgets + Anomaly Detection |

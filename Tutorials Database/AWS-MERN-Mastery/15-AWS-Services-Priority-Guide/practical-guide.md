# Module 15 — AWS Services Priority Guide: Practical Guide

## Learning Path by Experience Level

### Junior MERN Developer (0–2 years)
**Focus on:** EC2, S3, IAM, CloudFront, Route 53, RDS basics

**Monthly learning goals:**
- Month 1: Deploy a Node.js app to EC2 with PM2 + Nginx. Connect to MongoDB Atlas. Serve React from S3 + CloudFront.
- Month 2: Add a custom domain with Route 53. Get an HTTPS cert from ACM. Add Cognito authentication.
- Month 3: Move secrets to Secrets Manager. Add CloudWatch logging and your first alarm.

**What to skip for now:** Lambda, DynamoDB, ECS, VPC (use default VPC), multi-region.

---

### Mid-Level MERN Developer (2–4 years)
**Focus on:** ECS Fargate, VPC networking, DynamoDB, Lambda, GitHub Actions OIDC

**Monthly learning goals:**
- Month 1: Containerize the app with Docker. Push to ECR. Deploy to ECS Fargate. Set up ALB.
- Month 2: Build a proper 3-tier VPC (public/private/DB subnets). Move EC2/ECS to private subnets.
- Month 3: Add DynamoDB for session/cart data. Implement GitHub Actions CI/CD with OIDC (no AWS keys).

---

### Senior MERN Developer (4+ years)
**Focus on:** Multi-region DR, Aurora Global DB, performance at scale, cost optimization, security hardening

**Goals:**
- Design and implement Architecture 4 (multi-region failover)
- Implement PostgreSQL RLS for multi-tenant SaaS
- Master Terraform modules and remote state
- Cost optimization: Fargate Spot, Reserved Instances, NAT Gateway consolidation

---

## Service Decision Checklists

### "Which database should I use?"

```
Is the data highly relational (many JOINs, foreign keys)?
  → PostgreSQL (RDS)

Is the data document-structured (flexible schema, nested)?
  → MongoDB Atlas (external) or DocumentDB

Do I need < 10ms reads, massive scale, or TTL auto-expiry?
  → DynamoDB

Do I need caching or pub/sub?
  → ElastiCache Redis

Do I need full-text search?
  → RDS PostgreSQL with pg_tsvector, or OpenSearch (Tier 4)
```

### "Which compute should I use?"

```
Is the workload event-driven / spiky / short-lived (< 15 min)?
  → Lambda

Is the workload long-running, always-on, stateless?
  → ECS Fargate (no server management) or EC2 ASG (more control)

Does the workload need stateful local storage?
  → EC2 with EBS volume

Is cost the primary constraint for low-traffic apps?
  → EC2 t3.micro (or Lambda free tier)
```

### "Which storage should I use?"

```
Files, media, backups (unstructured, any size)?
  → S3

Relational data with transactions?
  → RDS

High-throughput key-value / document?
  → DynamoDB

Temporary computation scratch space?
  → EFS (shared) or EC2 EBS (local)
```

---

## Service-Specific Quick Reference

### IAM — The Foundation

Every AWS service interaction requires the right IAM permission. The mental model:

- **Who is asking?** → IAM Principal (EC2 instance profile, Lambda execution role, ECS task role, GitHub Actions OIDC role)
- **What are they allowed to do?** → IAM Policy (allow `s3:PutObject` on `arn:aws:s3:::my-bucket/*`)
- **Where can they do it?** → Resource ARN in the policy

Golden rule: create a new IAM role for each distinct component. Never share roles between services.

### S3 — The Storage Default

```
Presigned URL → used when client uploads directly to S3
OAC + CloudFront → used when browser reads from S3 (never direct public S3 URL)
Lifecycle rules → mandatory for any bucket that accumulates data
Block public access → always enabled (4 settings all true)
Versioning → enable for any bucket containing important user data
```

### RDS — The Relational DB Default

```
Connection string format: postgresql://user:pass@host:5432/dbname?sslmode=require
Pool sizing: max = floor(rds_max_connections × 0.8 / task_count)
Multi-AZ: production always; dev/staging can be single-AZ
publicly_accessible: ALWAYS false
SSL: ALWAYS required (set rds.force_ssl=1 in parameter group)
```

### CloudWatch — The Monitoring Default

```
Every resource logs to CloudWatch → log group → log stream
Retention: NEVER set to 0 (never expire) — use 30-90 days
Alarms: evaluation_periods = 3 minimum (reduces false positives)
treat_missing_data = "notBreaching" for intermittent metrics
Metric filters: "{ $.level = \"ERROR\" }" → ErrorCount metric → alarm
```

---

## Study Resources by Priority

**Free, high-value:**
- AWS Well-Architected Framework (free PDF/web) — framework that most interview questions reference
- AWS documentation "Getting Started" for each service — more accurate than blog posts
- CloudFormation documentation — understand resource properties even if you use Terraform

**Practice:**
- AWS free tier account — run the exercises from this course for real
- AWS Skill Builder — free tier includes foundational courses
- CloudGuru or Linux Academy — structured learning paths

**Interview prep:**
- Study the AWS SAA-C03 exam objectives — covers 80% of what MERN interviews ask
- System design: "Designing Data-Intensive Applications" (book) + AWS architecture docs
- Draw 5 architecture diagrams from memory: startup, HA, container, serverless, multi-tenant

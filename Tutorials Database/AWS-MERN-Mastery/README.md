# AWS-MERN-Mastery

A practical, production-grade AWS course for MERN Stack developers. Not certification prep — actual patterns used in real apps.

## What Makes This Different

Every module answers three questions: **Why** (the problem it solves), **When** (the right scenario), and **When Not** (when to use something simpler). All examples use Node.js, React, and MongoDB.

## Course Structure

```
AWS-MERN-Mastery/
├── 00-Course-Roadmap/          Learning path, study plans, prerequisites
├── 01-AWS-Foundations/         IAM, Regions, Billing, Security
├── 02-EC2-and-Backend/         EC2, Nginx, PM2, production Node.js
├── 03-S3-and-File-Uploads/     S3, presigned URLs, multipart uploads
├── 04-CloudFront/              CDN, SPA deployment, cache strategy
├── 05-Databases/               RDS PostgreSQL, DynamoDB, connection pooling
├── 06-Authentication-Cognito/  Cognito User Pools, JWT, React auth context
├── 07-Secrets-Manager/         Secrets caching, rotation, vs SSM
├── 08-Networking-VPC/          VPC, subnets, NAT Gateway, Route 53
├── 09-Serverless/              Lambda, API Gateway, cold starts
├── 10-Containers-Docker-ECS/   Docker, ECR, ECS Fargate, auto-scaling
├── 11-DevOps-CICD/             GitHub Actions OIDC, CodePipeline, rollbacks
├── 12-Monitoring-CloudWatch/   Metrics, alarms, Log Insights, dashboards
├── 13-Production-Architectures/  5 complete architectures ($30–$5000/month)
├── 14-Real-Projects/           5 end-to-end MERN projects
└── 15-AWS-Services-Priority/   Tier ranking — what to learn first
```

## Each Module Includes

- `theory.md` — Why, When, When Not + core concepts
- `architecture-diagrams.md` — ASCII diagrams of real deployment patterns
- `practical-guide.md` — Step-by-step Console + CLI guide
- `aws-cli-examples.md` — Every command you'll need
- `terraform/` — Production-ready IaC
- `source-code/` — Working Node.js + React code
- `interview-questions.md` — Beginner to advanced Q&A
- `production-best-practices.md` — Checklist before going live
- `common-mistakes.md` — Errors that cost people money or cause outages
- `cost-optimization.md` — Real numbers, real strategies
- `exercises.md` + `solutions.md` — Hands-on practice
- `project.md` — Module capstone project

## Quick Start

```bash
# 1. Check prerequisites
cat 00-Course-Roadmap/prerequisites.md

# 2. Choose your study pace
cat 00-Course-Roadmap/study-plan.md

# 3. Start Module 1
cat 01-AWS-Foundations/theory.md
```

## Estimated Costs (while learning)

If you follow the course exercises:
- **Free tier account (first 12 months):** ~$0–5/month
- **After free tier:** ~$15–25/month (remember to stop EC2 when not using it)
- **Full production setup (all modules):** ~$100–165/month

Cost-saving rules are covered in `01-AWS-Foundations/cost-optimization.md`.

## 5 Capstone Projects

| Project | AWS Stack | Difficulty |
|---------|----------|------------|
| TaskFlow (Project Management) | EC2, S3, CloudFront, Cognito | ⭐⭐ |
| ShopWave (E-Commerce API) | ECS, RDS, Redis, SQS, SES | ⭐⭐⭐ |
| StreamChat (Real-time Chat) | WebSocket API, Lambda, DynamoDB | ⭐⭐⭐ |
| VaultDrive (File Sharing) | S3, Lambda, DynamoDB, CloudFront | ⭐⭐⭐ |
| SaaSKit (Multi-Tenant SaaS) | ECS, RDS, Cognito, Stripe, Redis | ⭐⭐⭐⭐⭐ |

## Key Principles

1. **Production patterns only** — no toy examples
2. **Security first** — IAM roles, not access keys; Secrets Manager, not .env
3. **Cost-aware** — real pricing in every module, optimization strategies throughout
4. **MERN-specific** — every example uses Node.js, React, or MongoDB
5. **IaC everything** — Terraform for every resource, not just console clicks

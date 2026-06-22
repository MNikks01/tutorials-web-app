# Module 13: Production Architectures

Five complete, battle-tested architectures for real MERN applications — from $30/month startup to enterprise-grade.

---

## Architecture 1: Solo/Startup MVP ($30–60/month)

**Use when:** You're validating an idea, have < 1000 daily users, budget is tight.

```
Internet
    │
    ▼
┌──────────────────────────────────────────────────────────┐
│                   Route 53 (DNS)                         │
│          api.myapp.com → EC2 Elastic IP                  │
│          app.myapp.com → CloudFront                      │
└──────────────┬───────────────────────┬───────────────────┘
               │                       │
               ▼                       ▼
    ┌──────────────────┐    ┌──────────────────────┐
    │   EC2 t3.small   │    │  CloudFront + S3     │
    │   (us-east-1a)   │    │  React frontend      │
    │                  │    │  (static files)      │
    │  Nginx (443/80)  │    └──────────────────────┘
    │  PM2 (Node.js)   │
    │  Port 3000       │
    └────────┬─────────┘
             │
             ▼
    ┌──────────────────┐
    │  MongoDB Atlas   │
    │  M0 Free / M10   │
    │  (managed, no    │
    │   EC2 cost)      │
    └──────────────────┘
```

**AWS services:** EC2 t3.small, S3, CloudFront, Route 53, ACM, Secrets Manager (1 secret)

**Monthly cost breakdown:**
| Service | Cost |
|---------|------|
| EC2 t3.small (24/7) | $15.18 |
| Elastic IP | $0 (attached) |
| S3 (5GB frontend) | $0.12 |
| CloudFront (100GB transfer) | $8.50 |
| Route 53 hosted zone | $0.50 |
| ACM SSL | Free |
| Secrets Manager (1 secret) | $0.40 |
| MongoDB Atlas M10 | $57/month |
| **Total** | **~$82/month** |

> Use Atlas M0 free tier and it drops to ~$25/month.

**Deployment:**
```bash
# Single deploy script
ssh ec2-user@YOUR_IP 'cd /app && git pull && npm ci && pm2 reload all'
```

**Limitations:** Single AZ (downtime if AZ fails), no auto-scaling, manual deployments, no container isolation.

**When to upgrade:** When you regularly see > 80% CPU, have paying customers who need uptime SLA, or team > 2 engineers.

---

## Architecture 2: Production-Ready Small App ($150–300/month)

**Use when:** 1K–20K daily users, paying customers, small team (2–5 engineers).

```
Internet
    │
    ▼
┌──────────────────────────────────────────────────────────────┐
│                       Route 53                               │
│  api.myapp.com → ALB    app.myapp.com → CloudFront           │
└────────────────┬────────────────────────────────┬────────────┘
                 │                                │
                 ▼                                ▼
    ┌────────────────────────┐      ┌─────────────────────┐
    │  Application Load      │      │ CloudFront + S3     │
    │  Balancer (HTTPS)      │      │ React SPA           │
    └──────┬──────────┬──────┘      └─────────────────────┘
           │          │
     ┌─────▼──┐  ┌────▼───┐
     │ ECS    │  │ ECS    │   ← Auto-scales 2–10 tasks
     │ Task 1 │  │ Task 2 │     based on CPU
     │(us-1a) │  │(us-1b) │
     └────┬───┘  └───┬────┘
          └─────┬────┘
                │
    ┌───────────▼───────────────────────────────────────────┐
    │                  Private VPC                          │
    │                                                       │
    │  ┌──────────────┐    ┌─────────────────────────┐     │
    │  │ MongoDB Atlas│    │  Secrets Manager        │     │
    │  │   M10        │    │  /myapp/prod/*          │     │
    │  │ (VPC peered) │    └─────────────────────────┘     │
    │  └──────────────┘                                     │
    │                                                       │
    │  ┌──────────────┐    ┌─────────────────────────┐     │
    │  │  S3 Uploads  │    │  ElastiCache Redis      │     │
    │  │  bucket      │    │  (session cache)        │     │
    │  └──────────────┘    └─────────────────────────┘     │
    └───────────────────────────────────────────────────────┘
```

**AWS services:** ECS Fargate, ALB, VPC, S3, CloudFront, Route 53, Secrets Manager, ECR, GitHub Actions CI/CD

**Monthly cost:**
| Service | Cost |
|---------|------|
| ECS Fargate (2 tasks, 0.5vCPU/1GB) | $29 |
| ALB | $16 |
| NAT Gateway | $32 |
| S3 + CloudFront | $15 |
| Route 53 | $0.50 |
| Secrets Manager (5 secrets) | $2 |
| ElastiCache t3.micro | $12 |
| ECR | $1 |
| **Total (no DB)** | **~$108/month** |
| + MongoDB Atlas M10 | +$57 |
| **Total** | **~$165/month** |

**Key features:** Zero-downtime deployments, multi-AZ resilience, auto-scaling, CI/CD pipeline, secrets management.

---

## Architecture 3: Serverless MERN ($50–150/month for moderate traffic)

**Use when:** Spiky/unpredictable traffic, pay-per-request model preferred, small team.

```
Internet
    │
    ▼
┌──────────────────────────────────────────────────┐
│           CloudFront + S3 (React SPA)            │
└──────────────────────┬───────────────────────────┘
                       │ /api/* → API Gateway
                       ▼
          ┌────────────────────────┐
          │  API Gateway HTTP API  │
          │  (CORS, throttling)    │
          └───────────┬────────────┘
                      │
                      ▼
          ┌────────────────────────┐
          │  Lambda (Node.js 20)   │
          │  Express app via       │
          │  @vendia/serverless-   │
          │  express               │
          │  arm64 Graviton2       │
          └───────┬────────────────┘
                  │
    ┌─────────────┼─────────────────┐
    ▼             ▼                 ▼
┌───────┐   ┌─────────┐    ┌──────────────┐
│MongoDB│   │DynamoDB │    │ S3 uploads   │
│ Atlas │   │(sessions│    │              │
│       │   │ cache)  │    │              │
└───────┘   └─────────┘    └──────────────┘
```

**Cost at 1M requests/month:**
| Service | Cost |
|---------|------|
| Lambda (1M req, 512MB, 500ms avg) | $4.20 |
| API Gateway HTTP (1M req) | $1.00 |
| CloudFront + S3 | $8 |
| DynamoDB (on-demand, light use) | $5 |
| **Total** | **~$18/month** |

> At 10M requests/month: ~$45. At 100M: ~$280 — then switch to ECS containers.

**Break-even vs ECS Fargate:** ~10M requests/month. Above that, ECS is cheaper.

**Limitations:** Cold starts (100–500ms on first request), 15-minute execution limit, no persistent connections to MongoDB (use connection pooling carefully), VPC adds latency.

---

## Architecture 4: High-Traffic Production ($1000–3000/month)

**Use when:** 100K+ daily users, SLA requirements, dedicated ops/DevOps engineer.

```
                        Route 53
                   ┌────────────────┐
                   │  Health checks │
                   │  Failover DNS  │
                   └───────┬────────┘
                           │
                    ┌──────▼──────┐
                    │  CloudFront  │  ← Global CDN + WAF
                    │  + AWS WAF  │
                    └──────┬──────┘
                           │
              ┌────────────┴─────────────┐
              │                          │
    ┌─────────▼─────────┐   ┌────────────▼──────────┐
    │  ALB (us-east-1)  │   │  S3 + CF (React SPA)  │
    └─────────┬─────────┘   └───────────────────────┘
              │
    ┌─────────▼──────────────────────────────┐
    │          ECS Cluster                   │
    │  ┌──────────┐  ┌──────────┐            │
    │  │ API svc  │  │ Worker   │            │
    │  │ 4–20 tsk │  │ svc      │ ← SQS-   │
    │  │ (Fargate)│  │ (Fargate)│   driven  │
    │  └──────────┘  └──────────┘            │
    └──────────────────┬─────────────────────┘
                       │
    ┌──────────────────┼───────────────────────────────┐
    │                  │    Private subnets             │
    │   ┌──────────────▼────────┐                      │
    │   │   RDS Aurora (PG)     │                      │
    │   │   Multi-AZ Writer     │                      │
    │   │   2x Read Replicas    │                      │
    │   │   RDS Proxy           │ ← Connection pooling │
    │   └───────────────────────┘                      │
    │                                                   │
    │   ┌───────────────┐  ┌──────────────────────┐   │
    │   │ ElastiCache   │  │  OpenSearch (logs +  │   │
    │   │ Redis cluster │  │  full-text search)   │   │
    │   │ (sessions +   │  └──────────────────────┘   │
    │   │  rate limits) │                              │
    │   └───────────────┘                              │
    │                                                   │
    │   ┌───────────────┐  ┌──────────────────────┐   │
    │   │  SQS queues   │  │  SNS topics          │   │
    │   │  (async jobs) │  │  (notifications)     │   │
    │   └───────────────┘  └──────────────────────┘   │
    └───────────────────────────────────────────────────┘
```

**Additional services:** AWS WAF (block SQLi/XSS), Shield Standard (DDoS), GuardDuty, CloudTrail, Config, AWS Backup.

**Monthly cost (estimate, 100K DAU):**
| Service | Cost |
|---------|------|
| ECS Fargate (8 tasks avg, 1vCPU/2GB) | $233 |
| ALB | $25 |
| RDS Aurora (r6g.large Multi-AZ + 2 replicas) | $450 |
| ElastiCache r6g.large (cluster) | $200 |
| SQS + SNS | $10 |
| CloudFront (1TB/month) | $85 |
| NAT Gateway (2 AZs) | $65 |
| WAF | $20 |
| Monitoring + misc | $50 |
| **Total** | **~$1,140/month** |

---

## Architecture 5: Multi-Region / Global ($5000+/month)

**Use when:** Users worldwide, < 100ms latency globally required, financial/healthcare/compliance requirements.

```
        Users (Global)
             │
    ┌────────▼────────┐
    │  Route 53       │
    │  Latency-based  │  ← Routes to nearest healthy region
    │  routing        │
    └────┬───────┬────┘
         │       │
  ┌──────▼──┐ ┌──▼──────┐
  │ US-EAST │ │ EU-WEST │   (+ AP-SOUTHEAST if needed)
  │  Stack  │ │  Stack  │
  └──┬──────┘ └──────┬──┘
     │               │
  (each region has identical stack)
  ┌──┴────────────────────────────────┐
  │  CloudFront (regional origin)     │
  │  ALB → ECS cluster                │
  │  RDS Aurora (regional writer)     │
  │  ElastiCache                      │
  └───────────────┬───────────────────┘
                  │
     ┌────────────▼───────────────┐
     │  DynamoDB Global Tables    │  ← Active-active replication
     │  (replicated across all    │     < 1 second lag
     │   regions automatically)  │
     └────────────────────────────┘
     ┌────────────────────────────┐
     │  RDS Aurora Global DB      │  ← Read replica in each region
     │  < 1 second replication   │     Failover in < 1 minute
     └────────────────────────────┘
     ┌────────────────────────────┐
     │  S3 Cross-Region           │  ← Media/uploads mirrored
     │  Replication               │
     └────────────────────────────┘
```

**Key design decisions:**
- DynamoDB Global Tables for session data (low latency, active-active)
- Aurora Global DB for transactional data (single writer, read replicas globally)
- CloudFront handles static assets globally — origin only for API misses
- Route 53 latency routing + health checks = automatic regional failover

**When you actually need this:** When your analytics show > 20% of users outside your primary region with > 300ms latency, or when your compliance requires data residency in specific regions.

---

## Architecture Decision Matrix

| Criteria | MVP | Production | Serverless | High-Traffic | Multi-Region |
|----------|-----|-----------|------------|-------------|--------------|
| Monthly cost | $25–80 | $150–300 | $20–150 | $1000–3000 | $5000+ |
| Setup time | 1 day | 1 week | 2 days | 2–4 weeks | 2+ months |
| Ops effort | Minimal | Low | Very low | Medium | High |
| Scale ceiling | ~1K DAU | ~50K DAU | ~500K DAU | ~1M DAU | Unlimited |
| Zero-downtime | No | Yes | Yes | Yes | Yes |
| Multi-AZ | No | Yes | Yes | Yes | Yes |
| Multi-region | No | No | No | No | Yes |
| Team size | Solo | 2–5 | 1–3 | 5–20 | 20+ |

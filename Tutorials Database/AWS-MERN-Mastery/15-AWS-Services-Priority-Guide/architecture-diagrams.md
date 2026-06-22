# Module 15 — AWS Services Priority Guide: Architecture Diagrams

## Service Relationship Map

```
┌─────────────────────────────────────────────────────────────────────┐
│                        AWS MERN Stack                               │
│                                                                     │
│  Browser/Mobile                                                     │
│      │                                                              │
│      ▼                                                              │
│  Route 53 (DNS) ──────────────────────────────────────────────┐    │
│      │                                                         │    │
│      ▼                                                         ▼    │
│  CloudFront ◄──────── S3 (React SPA)          ACM (TLS cert)       │
│  (CDN + HTTPS)                                                      │
│      │                                                              │
│      ▼                                                              │
│  ALB (Load Balancer)                                               │
│      │                                                              │
│      ▼                                                              │
│  ECS Fargate / EC2 (Node.js API)                                   │
│      │          │              │                                    │
│      ▼          ▼              ▼                                    │
│    RDS       DynamoDB    ElastiCache        Secrets Manager         │
│  (PostgreSQL) (NoSQL)    (Redis/cache)      (credentials)           │
│                                                                     │
│  Supporting: Cognito (auth) · S3 (files) · Lambda (events)         │
│              CloudWatch (logs/metrics) · IAM (permissions)         │
└─────────────────────────────────────────────────────────────────────┘
```

---

## Service Priority Tiers

```
TIER 1 — Learn First (use in every app)
┌──────────────────────────────────────────────────────┐
│  IAM        → permissions for everything             │
│  S3         → file storage, React SPA hosting        │
│  EC2        → first server, simplest compute         │
│  RDS        → PostgreSQL, relational data            │
│  CloudFront → CDN for React app                      │
│  Route 53   → DNS, custom domain                     │
│  ACM        → free TLS certificates                  │
│  Secrets Manager → credentials, API keys            │
│  CloudWatch → logs, metrics, alarms                  │
└──────────────────────────────────────────────────────┘

TIER 2 — Learn Next (needed for production)
┌──────────────────────────────────────────────────────┐
│  Cognito    → user authentication, JWT               │
│  ECS Fargate → containers, no server management     │
│  ALB        → load balancer for ECS/EC2              │
│  VPC        → network isolation                      │
│  ECR        → Docker image registry                  │
│  DynamoDB   → NoSQL for carts, sessions, events      │
│  Lambda     → event handlers, scheduled tasks        │
│  SNS/SQS    → async messaging, decoupling            │
└──────────────────────────────────────────────────────┘

TIER 3 — Learn for Scale
┌──────────────────────────────────────────────────────┐
│  ElastiCache → Redis (caching, pub/sub, sessions)   │
│  API Gateway → managed REST/HTTP API endpoint        │
│  EventBridge → event bus, cron scheduling            │
│  SSM Parameter Store → config, feature flags        │
│  CodePipeline/CodeBuild → CI/CD alternative          │
│  RDS Proxy  → connection pooling for Lambda+RDS      │
└──────────────────────────────────────────────────────┘

TIER 4 — Specialized (learn when needed)
┌──────────────────────────────────────────────────────┐
│  Aurora Global → multi-region databases              │
│  OpenSearch → full-text search                       │
│  Kinesis → real-time data streaming                  │
│  Step Functions → orchestrate multi-step workflows   │
│  WAF → web application firewall                      │
│  Shield → DDoS protection                            │
└──────────────────────────────────────────────────────┘
```

---

## Request Flow Diagrams

### Standard Read Request (CloudFront cache HIT)

```
Browser ──GET /api/products──► CloudFront
                                   │
                            [cache HIT?]
                                   │ YES
                                   ▼
                              Response (< 5ms)
```

### Standard Read Request (cache MISS → backend)

```
Browser ──GET /api/products──► CloudFront
                                   │
                            [cache MISS]
                                   │
                                   ▼
                               ALB ──► ECS Task (Node.js)
                                           │
                                    ┌──────┴───────┐
                                    ▼              ▼
                                  RDS         DynamoDB
                             (PostgreSQL)    (cart data)
                                    │
                                    ▼
                            CloudFront caches
                            response for TTL
```

### S3 File Upload (Presigned URL Flow)

```
Browser ──POST /files/presign──► Node.js API
                                      │
                              GetSignedUrl (S3 SDK)
                                      │
                              returns { uploadUrl, fileId }
                                      │
Browser ◄──────────────────────────────┘

Browser ──PUT uploadUrl──► S3 (direct, no backend involved)
    (with Content-Type header, tracks progress with XHR)
                               │
                         S3 stores object

Browser ──POST /files/:id/confirm──► Node.js API
                                         │
                                    HeadObject (verify)
                                         │
                                    saves metadata to DB
                                         │
Browser ◄────────────────── { url, metadata }
```

### Cognito JWT Auth Flow

```
Browser ──POST /auth/login──► Node.js API
                                   │
                           InitiateAuthCommand
                                   │
                               Cognito
                                   │
                        AccessToken + RefreshToken
                                   │
Browser ◄──────────────────────────┘
    stores access_token in memory/localStorage

Browser ──GET /api/orders──► CloudFront ──► ALB ──► Node.js API
    Authorization: Bearer <token>                       │
                                              CognitoJwtVerifier.verify()
                                                        │ (cached JWKS)
                                              req.user = { sub, email, groups }
                                                        │
                                                   DB query
                                                        │
Browser ◄──────────────────────────────────────── response
```

---

## Decision Diagrams

### "Which AWS compute to choose?"

```
                    My workload is...
                          │
         ┌────────────────┼─────────────────┐
         ▼                ▼                 ▼
   Event-driven      Always-on          Batch/jobs
   short-lived      long-running       (hours/days)
         │                │                 │
         ▼                ▼                 ▼
      Lambda          ECS Fargate       ECS/EC2
   (< 15 min,      (no server mgmt,    with Fargate
   spiky traffic)   stateless apps)   Spot savings
```

### "Which database to choose?"

```
                    My data is...
                          │
         ┌────────────────┼─────────────────┐
         ▼                ▼                 ▼
   Relational          Document         Key-value
   (JOINs, FK)     (flexible schema)   (fast reads,
         │                │             TTL, scale)
         ▼                ▼                 ▼
     RDS (PostgreSQL)  DocumentDB      DynamoDB
                    or MongoDB Atlas

   Also need:
     Caching/sessions → ElastiCache Redis
     Full-text search → RDS pg_tsvector (simple) or OpenSearch (advanced)
```

---

## VPC Architecture Quick Reference

```
VPC (10.0.0.0/16)
├── Public Subnets (10.0.1.0/24, 10.0.2.0/24)
│     ├── ALB (internet-facing)
│     ├── NAT Gateway (1 per AZ for HA)
│     └── Bastion host (optional, use SSM instead)
│
├── Private Subnets (10.0.11.0/24, 10.0.12.0/24)
│     ├── ECS Fargate tasks
│     ├── EC2 instances
│     └── Lambda functions (VPC-attached)
│
└── DB Subnets (10.0.21.0/24, 10.0.22.0/24)
      ├── RDS PostgreSQL (Multi-AZ)
      └── ElastiCache Redis

Security Groups (layered):
  alb-sg:  inbound 443 from 0.0.0.0/0
  app-sg:  inbound 3000 from alb-sg only
  db-sg:   inbound 5432 from app-sg only
```

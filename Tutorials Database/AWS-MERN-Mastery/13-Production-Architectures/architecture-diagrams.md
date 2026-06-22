# Module 13 — Production Architectures: Architecture Diagrams

## Architecture 1: EC2 Single Instance (Startup, ~$35/month)

```
Internet
    │ HTTPS
    ▼
Route 53 → api.example.com (A record → Elastic IP)
    │
    ▼
EC2 t3.small (Public Subnet)
    ├── Nginx (port 443 → :5000)
    ├── Node.js Express app (port 5000)
    ├── PM2 cluster mode (2 workers)
    └── IAM Instance Profile (no keys)
         ├── → Secrets Manager (MongoDB URI)
         ├── → S3 (file uploads)
         └── → SSM (config params)

MongoDB Atlas (External) ←── EC2 connects via Atlas URI
S3 + CloudFront ←── Static files + React SPA

Failure modes:
  ✗ EC2 instance crash → full downtime
  ✗ AZ outage → full downtime
  ✗ Deploy → ~30 sec restart downtime
  ✓ MongoDB Atlas → managed HA
```

---

## Architecture 2: High Availability EC2 + ALB (~$200/month)

```
Internet
    │ HTTPS
    ▼
Route 53 → api.example.com
    │       Alias → ALB DNS (free, works at apex)
    ▼
Application Load Balancer (Multi-AZ, Public Subnets)
    │  HTTPS listener (TLS terminated here)
    │  HTTP→HTTPS redirect
    │
    ├──────────────────────────┐
    │                          │
    ▼                          ▼
EC2 t3.medium (AZ-a)      EC2 t3.medium (AZ-b)
Private Subnet             Private Subnet
Node.js app                Node.js app
    │                          │
    └──────────┬───────────────┘
               │
               ▼
    RDS PostgreSQL (Multi-AZ)
    Primary (AZ-a) ←sync→ Standby (AZ-b)
    Automatic failover < 60 seconds

    ElastiCache Redis (Multi-AZ)
    Primary + Replica
    Session storage, caching

Auto Scaling Group: 2–10 instances
Scale-out: CPU > 70% for 3 min → add instance
Scale-in:  CPU < 30% for 15 min → remove instance
```

---

## Architecture 3: ECS Fargate (Container-based, ~$300/month)

```
GitHub Actions (OIDC — no AWS keys)
    │ docker push :sha-abc1234
    ▼
ECR Repository
    │ Image pull (execution role)
    ▼
ECS Fargate Cluster
    │
    ├── FARGATE_SPOT tasks (80%) — 70% cheaper, can be interrupted
    └── FARGATE tasks (20%)      — always on

ALB → Target Group (IP-based)
    │
    ├── Task 1 (AZ-a, 0.5 vCPU, 1GB)
    ├── Task 2 (AZ-b, 0.5 vCPU, 1GB)
    └── Task 3 (AZ-a, 0.5 vCPU, 1GB) ← auto-scaled

Rolling Deploy:
  New task starts (health check passes)
  → Old task deregistered from ALB
  → Old task SIGTERM → 30s drain → stopped
  → Zero downtime

Secrets: ECS Secrets injection (task execution role reads SM at startup)
  ✓ Never in env vars as plaintext
  ✓ Not in Docker image layers
```

---

## Architecture 4: Multi-Region Failover (~$800/month)

```
Users (global)
    │
    ▼
CloudFront (inherently global — 400+ edge locations)
    │ api.* traffic not cached
    ▼
Route 53 Health-Checked Failover
    │
    ├── PRIMARY: us-east-1 (active, health checked)
    │       ALB → ECS Fargate → RDS Aurora Primary
    │       Route 53 HC: HTTPS /api/health every 30s
    │
    └── SECONDARY: us-west-2 (standby — only if primary fails)
            ALB → ECS Fargate → Aurora Read Replica
            Promoted to writer on DR activation

Failover sequence:
  1. Route 53 HC detects primary unhealthy (3 failures × 30s = 90s)
  2. Route 53 stops returning primary ALB record
  3. DNS TTL (60s) expires for cached clients
  4. Traffic routes to us-west-2
  5. Manual/automated Aurora replica promotion
Total RTO: ~3 minutes (DNS propagation + promotion)

RDS Aurora Global Database:
  us-east-1 writer → replication lag < 1s → us-west-2 reader
  Cross-region data transfer: ~$0.02/GB
  RPO (max data loss on failover): < 1 second
```

---

## Architecture 5: Multi-Tenant SaaS (~$500/month)

```
Browser (Tenant A user)
    │ POST /login (email + password)
    ▼
Cognito User Pool
    │ Pre-token Lambda trigger
    │   → Reads custom:tenant_id from user attributes
    │   → Injects tenant_id claim into access token
    ▼
Access Token (JWT):
  {
    "sub": "user-uuid",
    "tenant_id": "tenant-A-uuid",   ← injected by Lambda
    "custom:role": "admin",
    "exp": 1234567890
  }
    │ Bearer token on every request
    ▼
ALB → ECS Task
    │ tenantAuth middleware:
    │   aws-jwt-verify.verify(token) → extracts tenant_id
    │   req.tenantId = "tenant-A-uuid"
    ├─→ PostgreSQL (with RLS)
    │     SET LOCAL app.current_tenant_id = 'tenant-A-uuid'
    │     RLS policy: USING (tenant_id = current_setting(...))
    │     Any query automatically scoped to Tenant A
    │
    └─→ S3 presigned URL: tenants/tenant-A-uuid/files/...
          Tenant B cannot guess or access Tenant A's prefix

Tenant isolation layers:
  1. JWT tenant_id claim (Cognito + Lambda)
  2. Application middleware (req.tenantId check)
  3. PostgreSQL RLS (database engine enforces)
  4. S3 key prefix (naming convention + IAM)
  Defense in depth: breach at layer N still blocked by N+1
```

---

## Component Decision Matrix

```
┌─────────────────────┬──────────────┬──────────────┬─────────────────┐
│ Need                │ Architecture │ Service      │ Cost/Month      │
├─────────────────────┼──────────────┼──────────────┼─────────────────┤
│ Simple deploy       │ 1            │ EC2          │ $12–25          │
│ HA + zero downtime  │ 2+           │ ALB + ASG    │ +$50            │
│ No server mgmt      │ 3+           │ ECS Fargate  │ similar to EC2  │
│ Serverless spiky    │ —            │ Lambda       │ $0–50 (usage)   │
│ Relational data     │ 2+           │ RDS          │ $25–200         │
│ NoSQL / flexible    │ any          │ MongoDB Atlas│ $0–100          │
│ Cache / sessions    │ 2+           │ ElastiCache  │ $30–100         │
│ File storage        │ any          │ S3           │ $2–50           │
│ CDN + SPA           │ any          │ CloudFront   │ $1–50           │
│ Auth                │ any          │ Cognito      │ $0–50           │
│ Multi-region DR     │ 4+           │ Route53+RDS  │ +$300           │
│ Multi-tenant        │ 5            │ Cognito+RLS  │ +$0 (design)    │
└─────────────────────┴──────────────┴──────────────┴─────────────────┘
```

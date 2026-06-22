# Module 10: Containers, Docker & ECS — Architecture Diagrams

## 1. ECS Fargate Service Architecture

```
Internet
    │
    ▼
┌──────────────────────────────────────────────────┐
│ Public Subnet                                    │
│  ┌─────────────────────────────────────────────┐ │
│  │ Application Load Balancer (ALB)             │ │
│  │ - SSL termination                           │ │
│  │ - Health checks                             │ │
│  │ - Target group routing                      │ │
│  └───────────────────┬─────────────────────────┘ │
└──────────────────────┼───────────────────────────┘
                       │ Port 5000
┌──────────────────────┼───────────────────────────┐
│ Private Subnet       ▼                           │
│  ┌──────────────────────────────────────────┐    │
│  │ ECS Fargate Tasks (auto-scaled)          │    │
│  │                                          │    │
│  │  ┌──────────┐  ┌──────────┐  ┌────────┐ │    │
│  │  │ Task 1   │  │ Task 2   │  │ Task N │ │    │
│  │  │ mern-api │  │ mern-api │  │(scaled)│ │    │
│  │  │ container│  │ container│  │        │ │    │
│  │  └──────────┘  └──────────┘  └────────┘ │    │
│  └──────────────────────────────────────────┘    │
└──────────────────────┬───────────────────────────┘
                       │
        ┌──────────────┴──────────────┐
        ▼                             ▼
   MongoDB Atlas               AWS Services
   (Private link               (Secrets Manager,
   or IP allowlist)             S3, SES, SNS)
```

## 2. Container Image Build & Deploy Pipeline

```
Developer workstation
        │
        │  git push
        ▼
┌──────────────────────┐
│   GitHub             │
│   (source code)      │
└──────────┬───────────┘
           │  trigger
           ▼
┌──────────────────────┐
│  GitHub Actions /    │
│  CodePipeline        │
│                      │
│  1. docker build     │
│  2. docker push ECR  │
│  3. ecs update       │
└──────────┬───────────┘
           │
    ┌──────┴──────┐
    ▼             ▼
┌───────┐    ┌────────────────────────┐
│  ECR  │    │  ECS (Rolling deploy)  │
│ Image │    │                        │
│ Store │    │  Old task → draining   │
└───────┘    │  New task → starting   │
             │  Health check → pass   │
             │  Old task → stopped    │
             └────────────────────────┘
```

## 3. Multi-Stage Docker Build Layers

```
FROM node:20-alpine AS base          → Layer 1: Node.js runtime
WORKDIR /app                         → Layer 2: Working directory

FROM base AS deps                    → (cache-friendly)
COPY package*.json ./                → Layer 3: package files
RUN npm ci --only=production         → Layer 4: node_modules (heavy)

FROM base AS runner                  → Clean production image
COPY --from=deps /app/node_modules   → Copies only artifacts
COPY src/ ./                         → Layer 5: your source code
CMD ["node", "src/server.js"]

Result:
  Final image size: ~180MB
  Build time (cache hit): ~10s
  Build time (cold): ~60s
```

## 4. ECS Task vs Service

```
ECS Cluster
    │
    ├── Service (long-running)
    │   ├── Desired count: 3
    │   ├── Auto-scaling: yes
    │   ├── Load balancer: yes
    │   └── Manages: Task 1, Task 2, Task 3
    │
    └── Task (one-off job)
        ├── DB migration: runs once, exits
        ├── Batch processing: runs on schedule
        └── Manual admin tasks

ECS Service guarantees: always N tasks running
ECS Task (run-task): fires and forgets
```

## 5. Container Health Check Flow

```
ECS Fargate Task starts
        │
        │ 60s start period
        ▼
ALB Health Check: GET /api/health
        │
   ┌────┴────┐
   │ 200 OK  │  → Task is HEALTHY → receives traffic
   └────┬────┘
        │ After 3 consecutive failures
        ▼
  Task is UNHEALTHY
        │
  ECS stops task + starts replacement
        │
  ALB drains connections (30s)
        │
  New task starts
```

## 6. ECS Auto Scaling

```
CloudWatch Metric: ECSServiceAverageCPUUtilization

CPU 70%+ for 60s → Scale OUT
                  ┌─────────────────────────┐
                  │ Add 2 tasks             │
                  │ New desired count: n+2  │
                  │ Scale-out cooldown: 60s │
                  └─────────────────────────┘

CPU 30%- for 300s → Scale IN
                  ┌─────────────────────────┐
                  │ Remove 1 task           │
                  │ New desired count: n-1  │
                  │ Scale-in cooldown: 300s │
                  └─────────────────────────┘

Limits: min=2 (HA), max=20 (cost control)
```

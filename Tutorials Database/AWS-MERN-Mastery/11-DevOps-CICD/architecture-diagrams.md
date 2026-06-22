# Module 11: DevOps & CI/CD — Architecture Diagrams

## 1. GitHub Actions CI/CD Pipeline

```
Developer
    │
    │  git push origin main
    ▼
┌─────────────────┐
│   GitHub        │
│   Repository    │
└────────┬────────┘
         │ Triggers workflow
         ▼
┌─────────────────────────────────────────────────────┐
│  GitHub Actions Runner                              │
│                                                     │
│  Job 1: test                                        │
│    ├── npm ci                                       │
│    ├── npm test       ← fails here = stop           │
│    └── npm run lint                                 │
│                                                     │
│  Job 2: build-and-deploy (needs: test)              │
│    ├── OIDC → assume IAM role (no keys!)           │
│    ├── docker build                                 │
│    ├── docker push → ECR                           │
│    ├── Update ECS task definition                   │
│    └── aws ecs update-service                       │
│        └── wait for stability                       │
└─────────────────────────────────────────────────────┘
         │
         ▼
┌─────────────────┐
│  Amazon ECR     │
│  (Image Store)  │
└────────┬────────┘
         │
         ▼
┌─────────────────────────┐
│  ECS Fargate            │
│  Rolling deployment     │
│  Old → New tasks        │
└─────────────────────────┘
```

## 2. OIDC Authentication (No AWS Keys in CI)

```
GitHub Actions          AWS IAM              Your Code
      │                    │                     │
      │  OIDC JWT token     │                     │
      ├───────────────────►│                     │
      │                    │ Verify token        │
      │                    │ (GitHub public key) │
      │  Temporary creds   │                     │
      │◄───────────────────┤                     │
      │  (15 min expiry)   │                     │
      │                    │                     │
      │  aws ecr push      │                     │
      │  aws ecs update    │                     │
      │─────────────────────────────────────────►│

No long-lived access keys stored anywhere.
Credentials expire in 15 minutes.
```

## 3. Deployment Strategies

```
Rolling Deployment (default):
──────────────────────────────
Time →
Task 1: [v1][v1][v1] → [draining] → [  v2  ]
Task 2: [v1][v1][v1] → [v1][v1]  → [draining] → [v2]
Task 3: [v1][v1][v1] → [v1][v1]  → [v1][v1]   → [v2]
                ↑ always ≥ 100% healthy tasks

Blue/Green (CodeDeploy):
──────────────────────────────
Blue (current):  [v1][v1][v1] → 100% traffic
                     ↓ deploy
Green (new):     [v2][v2][v2] → 0% traffic
                     ↓ health checks pass
                     ↓ shift traffic 10% → 50% → 100%
Green (new):     [v2][v2][v2] → 100% traffic
Blue (old):      [v1][v1][v1] → decommissioned

Canary:
──────────────────────────────
v1 tasks: 90% traffic
v2 tasks: 10% traffic (monitor for errors)
    ↓ if OK after 30 min
v1 tasks: 0%
v2 tasks: 100%
```

## 4. Branch Strategy

```
main ──────────────────────────────────► Production
 │                                         ↑
 ├── feature/add-payment ──► PR ──► merge ─┘
 │
 ├── staging branch ──────────────────────► Staging
 │
 └── hotfix/fix-login ──► PR (fast-track) ──► Production
```

## 5. Artifact Flow

```
Source Code
    │
    │ docker build
    ▼
Docker Image (sha256:abc123)
    │
    │ docker push
    ▼
ECR Repository
    mern-api:latest
    mern-api:abc1234  ← git commit SHA tag
    mern-api:v1.2.3   ← semver tag
    │
    │ task definition update
    ▼
ECS Task Definition
    image: ACCOUNT.dkr.ecr.REGION.amazonaws.com/mern-api:abc1234
    │
    │ ecs update-service
    ▼
ECS Service → running containers
```

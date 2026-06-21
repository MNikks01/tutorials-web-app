# 03 — Architecture Diagrams

Mermaid diagrams. Source-of-truth narrative: `.claude/project/architecture.md`.

## 3.1 System context

```mermaid
flowchart TB
  subgraph Clients
    R[Readers / Browsers]
    AI[AI Crawlers: Claude, ChatGPT, Gemini, Perplexity, Grok]
    AD[Admins / Editors]
  end
  subgraph Edge
    CDN[CloudFront CDN]
    NG[Nginx Ingress]
  end
  subgraph Apps
    WEB[apps/web - Next.js RSC]
    ADMIN[apps/admin - Next.js RBAC]
  end
  subgraph Data
    PG[(PostgreSQL)]
    RD[(Redis)]
    TS[(Typesense)]
    S3[(S3 + CloudFront)]
  end
  subgraph External
    STR[Stripe]
    AUTH[Auth.js OAuth: Google/GitHub]
    RES[Resend]
    PH[PostHog]
    SEN[Sentry]
  end
  R --> CDN --> NG --> WEB
  AI --> CDN
  AD --> NG --> ADMIN
  WEB --> PG & RD & TS & S3
  ADMIN --> PG & RD & TS & S3
  WEB --> STR & AUTH & RES & PH & SEN
  ADMIN --> PH & SEN
```

## 3.2 Read-a-page request flow

```mermaid
sequenceDiagram
  participant U as User
  participant W as apps/web (RSC)
  participant C as Redis cache
  participant DB as PostgreSQL
  U->>W: GET /docs/docker/setup
  W->>C: get tag doc:{id}
  alt cache hit
    C-->>W: cached doc tree
  else miss
    W->>DB: load published doc + page (Prisma)
    DB-->>W: data
    W->>C: set (tag doc:{id})
  end
  W->>W: gate premium? render MDX
  W-->>U: streamed HTML (+ TOC, prev/next)
```

## 3.3 Subscription + entitlement

```mermaid
sequenceDiagram
  participant U as User
  participant W as Server Action
  participant S as Stripe
  participant H as /api/webhooks/stripe
  participant DB as PostgreSQL
  U->>W: subscribe()
  W->>S: create Checkout session
  S-->>U: hosted checkout
  U->>S: pay
  S->>H: webhook (signed)
  H->>H: verify signature + idempotency
  H->>DB: upsert Subscription + Entitlement
  H->>W: revalidateTag(user:{id})
```

## 3.4 Premium download (async)

```mermaid
flowchart LR
  A[Request download] --> B{Entitled?}
  B -- no --> X[402 + upgrade CTA]
  B -- yes --> C[Enqueue job - BullMQ]
  C --> D[Render PDF/ZIP]
  D --> E[Upload to S3]
  E --> F[Signed expiring URL]
  F --> G[Return to user + AuditLog]
```

## 3.5 Deployment (AWS / Kubernetes)

```mermaid
flowchart TB
  subgraph AWS
    R53[Route 53] --> CF[CloudFront]
    CF --> ALB[ALB / Nginx Ingress]
    subgraph EKS[Kubernetes - EKS]
      WP[web pods x N + HPA]
      AP[admin pods x N]
      WK[worker pods - jobs]
    end
    ALB --> WP & AP
    WP & AP & WK --> RDS[(RDS PostgreSQL)]
    WP & AP & WK --> EC[(ElastiCache Redis)]
    WP & AP & WK --> TSC[(Typesense)]
    WP & AP & WK --> S3B[(S3 Buckets)]
    SM[Secrets Manager] --> EKS
  end
```

## 3.6 CI/CD pipeline

```mermaid
flowchart LR
  PR[PR / push] --> L[Lint] --> T[Typecheck] --> U[Unit+Integration] --> E[E2E Playwright]
  E --> Q[CodeQL] --> SC[Trivy scan] --> B[Build images]
  B --> PUSH[Push to ECR]
  PUSH --> MIG[Pre-deploy migration Job]
  MIG --> STG[Helm upgrade staging --atomic]
  STG --> SMK[Smoke tests]
  SMK --> APP{Manual approval}
  APP --> PRD[Helm upgrade prod --atomic]
  PRD --> MON[Monitor Sentry/PostHog]
```

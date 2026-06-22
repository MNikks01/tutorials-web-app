# Module 07: Secrets Manager — Architecture Diagrams

## 1. Secret Access Flow with IAM Role

```
EC2 Instance (IAM Role: mern-app-role)
    │
    │ No credentials in code/env vars
    │
    ▼
AWS SDK (auto-detects IAM role from EC2 metadata)
    │
    │ GetSecretValue API call
    ▼
┌────────────────────────────────────────────────┐
│              Secrets Manager                    │
│                                                 │
│  ① IAM AuthZ: does mern-app-role have          │
│    secretsmanager:GetSecretValue permission?   │
│    → Yes: proceed                              │
│                                                 │
│  ② KMS Decrypt: decrypt secret using KMS key   │
│    → Returns plaintext secret value            │
│                                                 │
│  ③ Audit: writes event to CloudTrail           │
│    {who, what secret, when, from which IP}     │
└────────────────────────────────────────────────┘
    │
    ▼
Secret JSON: {"uri":"mongodb+srv://..."}
    │
    ▼
Application uses secret to connect to DB
(secret never touches .env or shell environment)
```

## 2. SecretCache Pattern (Avoid Per-Request API Calls)

```
Request #1 (cold start):
  App → Secrets Manager API → {secret} → Cache (TTL: 1hr) → use

Request #2-N (within TTL):
  App → In-memory cache → {secret} (no API call)

Request N+1 (after TTL):
  App → Secrets Manager API → fresh {secret} → update cache → use

Cost impact:
  Without cache: $0.05/10K requests × 1M requests = $5/month
  With cache (1hr TTL): ~$0.0002/month (720 refreshes/day vs 1M)
```

## 3. Secret Naming Strategy

```
Hierarchical naming by environment:
  /<project>/<environment>/<service>/<key>

Examples:
  mern-app/dev/mongodb          → dev MongoDB URI
  mern-app/dev/stripe           → dev Stripe keys  
  mern-app/dev/rds              → dev RDS credentials
  mern-app/staging/mongodb      → staging MongoDB URI
  mern-app/prod/mongodb         → prod MongoDB URI
  mern-app/prod/rds             → prod RDS credentials (rotated)
  mern-app/prod/cognito-trigger → Cognito Lambda trigger config

IAM policy by environment:
  dev role   → can read mern-app/dev/*
  staging role → can read mern-app/staging/*
  prod role  → can read mern-app/prod/*

No cross-env access — prod code cannot read dev secrets
```

## 4. SSM Parameter Store vs Secrets Manager

```
Use Case               │ SSM Parameter Store    │ Secrets Manager
───────────────────────┼────────────────────────┼─────────────────────
DB passwords           │ ⚠️ SecureString OK      │ ✅ Recommended
API keys (external)    │ ⚠️ SecureString OK      │ ✅ Recommended
Automatic rotation     │ ❌ Manual only          │ ✅ Built-in (RDS)
Audit trail            │ CloudTrail (partial)    │ ✅ Full CloudTrail
Cross-account access   │ Complex                │ ✅ Resource policy
JSON structured value  │ ❌ String only          │ ✅ Native JSON
Cost                   │ Standard: Free          │ $0.40/secret/month
                       │ SecureString: $0.05/mo │ + $0.05/10K calls
Feature flags          │ ✅ Recommended          │ Overkill
Non-sensitive config   │ ✅ Free tier            │ Unnecessary cost
Versioning             │ Last 100 versions       │ Full version history
Rotation               │ None built-in           │ ✅ Built-in Lambda

Decision: 
  DB credentials, API keys → Secrets Manager
  Feature flags, app config, non-sensitive → SSM Parameter Store
```

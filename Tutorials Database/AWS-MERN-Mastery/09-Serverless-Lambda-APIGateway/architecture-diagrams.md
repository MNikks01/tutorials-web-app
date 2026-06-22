# Module 09: Serverless Lambda & API Gateway — Architecture Diagrams

## 1. Basic Serverless Architecture

```
Internet
    │
    ▼
┌─────────────────┐
│  API Gateway    │  HTTP API (pay per request)
│  HTTP API       │  CORS, throttling, auth
└────────┬────────┘
         │  Lambda Proxy Integration
         ▼
┌─────────────────┐
│  AWS Lambda     │  Node.js 20.x handler
│  mern-api       │  128–1024 MB RAM
└────────┬────────┘
         │
    ┌────┴────┐
    ▼         ▼
MongoDB     AWS Services
(Atlas)    (SecretsManager,
            S3, SES, etc.)
```

## 2. Cold Start vs Warm Invocation

```
Cold Start (first invocation after idle period):
─────────────────────────────────────────────────
  Download code  │  Init runtime  │  Init handler  │  Execute
  ~200-500ms     │  ~100-200ms    │  ~100-500ms    │  ~10-100ms
  ──────────────────────────────────────────────────────────
  Total: 400ms - 1300ms

Warm Invocation (Lambda container reused):
─────────────────────────────────────────────────
                                                   Execute
                                                   ~10-100ms
  ──────────────────────────────────────────────────────────
  Total: 10-100ms

Variables outside handler() persist across warm invocations:
  ┌─────────────────────────────────────┐
  │  const verifier = CognitoJwtVerifier│ ← init once, reused
  │  let cachedClient = null            │ ← DB connection reused
  │                                     │
  │  export const handler = async () => │
  │  { ... }                            │
  └─────────────────────────────────────┘
```

## 3. Lambda Scaling Model

```
Concurrent Requests: 1000
                     │
    ┌────────────────┼────────────────┐
    ▼                ▼                ▼
Lambda #1        Lambda #2        Lambda #1000
(container A)    (container B)    (container N)
    │                │                │
 warm/cold        warm/cold        cold start
    │                │                │
  MongoDB          MongoDB          MongoDB
 connection      connection       new connection
```

**Key insight:** Lambda scales out, not up. At 1000 concurrent requests, you get 1000 Lambda containers each with their own MongoDB connection → connection pool exhaustion.

**Solution:** Use MongoDB Atlas connection limits + a connection pooler (Atlas has built-in pooling), or RDS Proxy for RDS.

## 4. API Gateway HTTP API vs REST API

```
HTTP API (v2):                    REST API (v1):
─────────────                     ─────────────
✓ Cheaper ($1/million vs $3.50)   ✓ Request/response transforms
✓ Lower latency (~10ms less)      ✓ Usage plans & API keys
✓ JWT authorizer built-in         ✓ AWS WAF integration
✓ Simpler configuration           ✓ Mock integrations
✗ Less features                   ✗ More complex, more expensive

→ Use HTTP API for MERN backends (simpler, cheaper)
→ Use REST API only if you need request transforms or WAF
```

## 5. Lambda + VPC Architecture (for Private DB Access)

```
┌─────────────────────────────────────────────────────────┐
│ VPC                                                     │
│                                                         │
│  Public Subnet          Private Subnet                  │
│  ┌──────────┐           ┌──────────────────────────┐    │
│  │ NAT GW   │◄──────────│ Lambda                   │    │
│  └──────────┘           │ (ENI auto-created by AWS) │    │
│        │                └───────────┬──────────────┘    │
│        ▼ (internet)                 │ (VPC internal)     │
│  (Secrets Manager,                  ▼                    │
│   npm, etc.)             ┌──────────────────────────┐    │
│                          │ RDS / DocumentDB          │    │
│                          │ (Private/DB Subnet)       │    │
│                          └──────────────────────────┘    │
└─────────────────────────────────────────────────────────┘

⚠ VPC adds ~100ms to Lambda cold start (ENI attachment)
⚠ Lambda in VPC requires NAT Gateway for internet access
✓ Use VPC Interface Endpoints to avoid NAT for AWS services
```

## 6. EventBridge Warmup Pattern

```
EventBridge (cron: every 5 min)
        │
        │ Scheduled Event
        ▼
  Lambda (mern-api)
        │
        │ if event.source === 'warmup' → return immediately
        │ else → run business logic
        ▼
   MongoDB (existing connection reused)

Result: Lambda stays warm, cold starts eliminated
Cost: ~8640 warmup invocations/month = $0.017/month (negligible)
```

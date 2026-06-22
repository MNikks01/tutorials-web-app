# Module 14 — Real Projects: Architecture Diagrams

## Project 01: Blog Platform

```
Browser
  │ GET /posts       → CloudFront → S3 (React SPA)
  │ GET /api/posts   → ALB → ECS Task (Express)
  │                            │
  │                            ├── MongoDB Atlas (posts)
  │                            └── S3 (images via presigned)
  │
  │ Image Upload Flow (3-step):
  │  1. POST /api/upload → ECS Task → returns presigned URL + S3 key
  │  2. Browser PUT image bytes → S3 directly (no backend proxy)
  │     Sharp resizes to 1200×630 WebP BEFORE presign
  │     (Actually: multer buffers → sharp → PutObject → URL)
  │  3. ECS returns CDN URL: https://cdn.example.com/processed/uuid.webp

Image CDN:
  S3 (private, OAC) ← CloudFront ← Browser image requests
  Cache-Control: public, max-age=31536000, immutable
```

---

## Project 02: E-Commerce — Hybrid Database Architecture

```
                    ┌─────────────────┐
                    │   ECS Fargate    │
                    │   Express API    │
                    └────────┬────────┘
                             │
              ┌──────────────┴──────────────┐
              │                             │
              ▼                             ▼
   PostgreSQL (RDS Multi-AZ)        DynamoDB (on-demand)
   ─────────────────────────        ─────────────────────
   Products table                   PK = USER#userId
   Orders table (ACID)              SK = CART#productId
   Order_items table                Quantity, TTL (7 days)
   Stock column (FOR UPDATE)
   Price history
              │
    Why two databases?
    ─────────────────────────────────────────────────
    Cart: ephemeral, user-scoped, millisecond reads → DynamoDB
    Orders: permanent, requires transaction, joins → PostgreSQL
    Products: read-heavy, rich queries (ILIKE, filters) → PostgreSQL
    
    Order creation flow:
    1. Query cart from DynamoDB (all CART# items for user)
    2. Begin PostgreSQL transaction
    3. SELECT product FOR UPDATE (row lock prevents oversell)
    4. Verify stock >= requested quantity
    5. UPDATE stock (decrement)
    6. INSERT order + order_items
    7. COMMIT
    8. Delete cart items from DynamoDB (fire-and-forget)
```

---

## Project 03: Real-Time Chat — Multi-Task Broadcasting

```
WITHOUT Redis adapter (WRONG):
  User A (connected to Task 1) sends message
  Task 1 broadcasts to Task 1's connections only
  User B (connected to Task 2) → never receives the message

WITH Redis adapter (CORRECT):
  User A (Task 1) → socket.emit('message:send')
  Task 1 publishes to Redis channel "socket.io#room:general"
  Task 2 subscribed to same Redis channel
  Task 2 receives pub/sub event → broadcasts to its connections
  User B (Task 2) ← receives message ✓

Architecture:
  ┌──────────┐    ┌──────────┐    ┌──────────┐
  │  Task 1  │    │  Task 2  │    │  Task 3  │
  │ Socket.io│    │ Socket.io│    │ Socket.io│
  └────┬─────┘    └────┬─────┘    └────┬─────┘
       │               │               │
       └───────────────┼───────────────┘
                       │ pub/sub
               ┌───────┴────────┐
               │ ElastiCache     │
               │ Redis 7         │
               │ Primary+Replica │
               └────────────────┘
                       │
               ┌───────┴────────┐
               │ DynamoDB       │
               │ Message history│
               │ (30-day TTL)   │
               └────────────────┘
```

---

## Project 04: File Sharing — Presigned URL Flow

```
Step 1 — Presign (backend)
  Browser → POST /api/files/presign { fileName, fileType, fileSize }
  ECS Task:
    1. Validate file type + size
    2. Generate key: uploads/{userId}/{uuid}/{fileName}
    3. Call S3 presign SDK → returns time-limited signed URL (1hr)
    4. Write PENDING record to DynamoDB: { PK, SK, s3Key, status='pending', TTL=+1day }
  Returns: { fileId, uploadUrl }

Step 2 — Direct Upload (no backend involved)
  Browser → PUT {uploadUrl} Content-Type: {fileType} body: <bytes>
  → S3 validates signature, stores file
  Browser: XHR.upload.onprogress → shows progress bar

Step 3 — Confirm (backend)
  Browser → POST /api/files/{fileId}/confirm
  ECS Task:
    1. Get DynamoDB record by fileId (verify status=pending)
    2. HeadObject on S3 key (verify file actually exists)
    3. Generate shareToken = randomUUID()
    4. Update DynamoDB: status=active, shareToken, expiresAt=+30days, remove TTL
  Returns: { shareUrl: "https://app.example.com/share/{token}" }

Share Download:
  Browser → GET /api/share/{token}
  ECS Task:
    1. Query DynamoDB GSI: shareToken-index, KeyCondition shareToken = token
    2. Verify status=active, expiresAt > now
    3. GetSignedUrl(GetObjectCommand, { expiresIn: 300 })  ← 5 minute download URL
  Returns: { downloadUrl }
  
  Why short download URL expiry?
  Share URLs are long-lived (30 days) and shareable.
  If the download URL were also long-lived, anyone with the URL
  could bypass the share expiry. 5-minute download URLs force
  a fresh authorization check on every download attempt.
```

---

## Project 05: Multi-Tenant Isolation Layers

```
Layer 1: Cognito JWT (signed, tamper-proof)
  User authenticates → Cognito issues access token
  Pre-token Lambda reads custom:tenant_id from user attributes
  Injects tenant_id into token claims
  App verifies token with aws-jwt-verify (checks Cognito signature)
  → Cannot be forged; cannot be altered without invalidating signature

Layer 2: Application Middleware  
  requireAuth verifies JWT
  req.tenantId = payload.tenant_id
  Every route that needs tenant scope calls withTenantScope(req)
  → Developer must opt in; no default-allow

Layer 3: PostgreSQL Row-Level Security
  SET LOCAL app.current_tenant_id = '{tenantId}'
  CREATE POLICY tenant_isolation ON resources
    USING (tenant_id = current_setting('app.current_tenant_id')::UUID)
  → Enforced at DB engine level regardless of query origin
  → Direct psql access also scoped (unless BYPASSRLS)

Layer 4: S3 Key Prefix
  All files: tenants/{tenantId}/...
  Presigned URLs embed the key — cannot be modified after signing
  → Structural isolation: wrong tenant = wrong path = access denied

Attack scenario — what if layer 2 is bypassed?
  Layer 3 (RLS) still blocks: SET LOCAL was never called without tenantId
  → Attacker gets all rows visible to current_setting() = NULL → empty result
  RLS makes SQL injection dramatically less impactful
```

# Module 03: S3 & File Uploads — Architecture Diagrams

## 1. Presigned URL Upload Flow (Recommended)

```
Browser/React App                  Your API (Node.js)           AWS S3
       │                                  │                        │
       │  POST /api/uploads/presign       │                        │
       │  {fileName, contentType, size}   │                        │
       │─────────────────────────────────▶│                        │
       │                                  │  GeneratePresignedUrl  │
       │                                  │───────────────────────▶│
       │                                  │  {uploadUrl, key}      │
       │                                  │◀───────────────────────│
       │  {uploadUrl, key, publicUrl}     │                        │
       │◀─────────────────────────────────│                        │
       │                                  │                        │
       │  PUT {uploadUrl}                 │                        │
       │  Headers: Content-Type           │                        │
       │  Body: file binary               │                        │
       │──────────────────────────────────────────────────────────▶│
       │  200 OK + ETag                   │                        │
       │◀──────────────────────────────────────────────────────────│
       │                                  │                        │
       │  POST /api/uploads/confirm       │                        │
       │  {key, fileName, fileSize}       │                        │
       │─────────────────────────────────▶│                        │
       │                                  │  HeadObject (verify)   │
       │                                  │───────────────────────▶│
       │                                  │  200 OK (confirmed)    │
       │                                  │◀───────────────────────│
       │                                  │  Save to DB            │
       │  {fileId, publicUrl}             │                        │
       │◀─────────────────────────────────│                        │

Why this pattern?
  - Files never pass through your server (no bandwidth cost)
  - Upload speed = user's internet ↔ S3 (no server bottleneck)
  - Server only handles small JSON metadata requests
  - S3 handles 100GB files as easily as 1KB files
```

## 2. S3 + CloudFront Download Flow

```
Browser                      CloudFront                    S3 Bucket
   │                              │                           │
   │  GET cdn.myapp.com/img.jpg   │                           │
   │─────────────────────────────▶│                           │
   │                              │  Cache HIT?               │
   │                              │──────────┐                │
   │                              │          │ YES            │
   │                              │◀─────────┘                │
   │  200 OK (from edge cache)    │                           │
   │◀─────────────────────────────│                           │
   │                              │                           │
   │  GET cdn.myapp.com/new.jpg   │                           │
   │─────────────────────────────▶│                           │
   │                              │  Cache MISS               │
   │                              │  GET s3://bucket/new.jpg  │
   │                              │──────────────────────────▶│
   │                              │  200 OK + file body       │
   │                              │◀──────────────────────────│
   │                              │  Store in edge cache      │
   │  200 OK (from S3 via CF)     │                           │
   │◀─────────────────────────────│                           │

Benefits:
  - S3 never directly accessed by users (OAC policy blocks direct access)
  - Files cached at 450+ CloudFront edge locations globally
  - Latency drops from 200ms (S3 us-east-1) to <20ms (nearby edge)
  - S3 data transfer cost: $0.09/GB → CloudFront: $0.085/GB (with free tier savings)
```

## 3. Multipart Upload for Large Files

```
Client                    Your API             S3
  │                          │                  │
  │  POST /uploads/init      │                  │
  │  {fileName, size}        │  CreateMultipart │
  │─────────────────────────▶│ ─────────────────▶│
  │  {uploadId, partUrls[]}  │  {uploadId}      │
  │◀─────────────────────────│◀─────────────────│
  │                          │                  │
  │  PUT partUrls[0] (Part 1)│                  │
  │──────────────────────────────────────────────▶│
  │  ETag1                   │                  │
  │◀──────────────────────────────────────────────│
  │                          │                  │
  │  PUT partUrls[1] (Part 2)│                  │
  │──────────────────────────────────────────────▶│
  │  ETag2                   │                  │
  │◀──────────────────────────────────────────────│
  │                          │                  │
  │  POST /uploads/complete  │                  │
  │  {uploadId, parts[]}     │  CompleteMultipart│
  │─────────────────────────▶│ ─────────────────▶│
  │  {publicUrl}             │  {Location}      │
  │◀─────────────────────────│◀─────────────────│

Rules:
  - Each part must be ≥ 5MB (except last part)
  - Max 10,000 parts
  - Files over 5GB MUST use multipart
  - Incomplete uploads accumulate charges — use lifecycle rule to abort after 7 days
```

## 4. S3 Bucket Architecture (MERN App)

```
┌─────────────────────────────────────────────────────────────────┐
│                     AWS Account                                  │
│                                                                 │
│  ┌──────────────────────┐    ┌──────────────────────────────┐  │
│  │  myapp-uploads-prod  │    │  myapp-frontend-prod         │  │
│  │                      │    │                              │  │
│  │  /users/{id}/        │    │  /index.html (no-cache)      │  │
│  │    avatars/          │    │  /static/js/*.js (1yr cache) │  │
│  │    documents/        │    │  /static/css/*.css (1yr)     │  │
│  │  /products/{id}/     │    │  /assets/*.png (1yr)         │  │
│  │    images/           │    │                              │  │
│  │  /temp/ (1 day TTL)  │    │  Block Public Access: ON     │  │
│  │  /exports/ (7 day)   │    │  OAC policy (CloudFront only)│  │
│  │                      │    └──────────────────────────────┘  │
│  │  Block Public Access │                   │                   │
│  │  Versioning: ON      │          ┌────────▼──────────┐       │
│  │  SSE-AES256: ON      │          │    CloudFront     │       │
│  │  CORS: configured    │          │  d1234.cf.net     │       │
│  └──────────┬───────────┘          └────────┬──────────┘       │
│             │                               │                   │
│      IAM Role                        myapp.com                  │
│      (server only)                                              │
└─────────────────────────────────────────────────────────────────┘

Key decisions:
  - Two separate buckets: uploads (private) vs frontend (via CloudFront)
  - Upload bucket never has public access
  - Frontend bucket only accessible via CloudFront OAC
  - Lifecycle rules on uploads bucket reduce cost automatically
```

## 5. Storage Class Decision Tree

```
File uploaded
     │
     ▼
Will it be accessed
within 30 days?
     │
    YES ──▶ STANDARD ($0.023/GB)
     │
    NO
     │
     ▼
Will it be accessed
within 90 days?
     │
    YES ──▶ STANDARD_IA ($0.0125/GB, $0.01/GB retrieval)
     │
    NO
     │
     ▼
Need access within
minutes?
     │
    YES ──▶ GLACIER_IR ($0.004/GB, $0.03/GB retrieval)
     │
    NO
     │
     ▼
Need access within
hours?
     │
    YES ──▶ GLACIER ($0.0036/GB, $0.01/GB retrieval, 3-5hr restore)
     │
    NO
     │
     ▼
DEEP_ARCHIVE ($0.00099/GB, 12hr restore) — cheapest long-term
```

## 6. Security Layers

```
Request to access S3 object
           │
    ┌──────▼──────┐
    │ Block Public │  ← First line: Blocks ALL public access
    │ Access (BPA) │    regardless of bucket/object policies
    └──────┬───────┘
           │ (passes if request has credentials)
    ┌──────▼──────┐
    │  Bucket     │  ← Explicit deny for non-HTTPS
    │  Policy     │    Explicit allow for app IAM role
    └──────┬───────┘
           │
    ┌──────▼──────┐
    │  IAM Policy │  ← App role must have s3:GetObject permission
    │  (identity) │    Combined with bucket policy = final decision
    └──────┬───────┘
           │ (if presigned URL)
    ┌──────▼──────┐
    │  Presigned  │  ← Time-limited, single-operation credential
    │  URL Check  │    Signed with app's IAM credentials
    └─────────────┘
```

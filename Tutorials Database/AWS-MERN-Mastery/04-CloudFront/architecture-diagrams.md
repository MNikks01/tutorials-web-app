# Module 04: CloudFront — Architecture Diagrams

## 1. CloudFront with S3 Origin (OAC)

```
Browser
  │
  │ HTTPS request (myapp.com)
  ▼
┌─────────────────────────────────────────────────────────┐
│                   CloudFront Edge                        │
│  ┌───────────────────────────────────────────────────┐  │
│  │ Cache Behavior: /*                                │  │
│  │ - Viewer Protocol: redirect-to-https              │  │
│  │ - Cache Policy: CachingOptimized                  │  │
│  │ - Compress: true (gzip/brotli)                    │  │
│  │ - CloudFront Function: SPA routing (viewer req)   │  │
│  └──────────────────────┬────────────────────────────┘  │
│                         │                               │
│              Cache HIT? │ Cache MISS?                   │
│                   ↙     ↘                               │
│             Return    Forward to origin                  │
│            cached     with SigV4 (OAC)                  │
└─────────────────────────────────────────────────────────┘
                         │
                    SigV4 signed request
                         │
                         ▼
              ┌──────────────────┐
              │   S3 Bucket      │
              │  (private — no   │
              │   public access) │
              │                  │
              │  index.html      │
              │  /static/main.js │
              │  /static/main.css│
              └──────────────────┘

OAC: CloudFront signs all requests to S3 with SigV4.
S3 bucket policy: only allow requests from this specific distribution ARN.
Result: S3 is completely private. Only CloudFront can access it.
```

## 2. Dual-Origin: Frontend + API

```
                        Browser
                           │
                    ┌──────┴──────┐
                    │             │
             GET /assets/*   GET /api/*
                    │             │
                    ▼             ▼
         ┌─────────────────────────────────┐
         │        CloudFront               │
         │                                 │
         │  Behavior 1: /api/*             │
         │  → ALB origin (no cache)        │
         │    Cache: CachingDisabled        │
         │    Forward: all headers/cookies  │
         │                                 │
         │  Behavior 2: /* (default)        │
         │  → S3 origin (cache aggressive)  │
         │    Cache: CachingOptimized       │
         │    CF Function: SPA routing      │
         └──────┬──────────────┬───────────┘
                │              │
                ▼              ▼
         ┌───────────┐  ┌──────────┐
         │   ALB     │  │    S3    │
         │  (EC2 /   │  │(Frontend │
         │   ECS)    │  │  Build)  │
         └───────────┘  └──────────┘
```

## 3. Cache HIT vs MISS Flow

```
Request to CloudFront
        │
        ▼
  Check edge cache
        │
   ┌────┴────┐
   │         │
  HIT       MISS
   │         │
   │         ▼
   │   Is it in
   │   regional cache?
   │    ┌──┴──┐
   │   HIT   MISS
   │    │     │
   │    │     ▼
   │    │  Fetch from origin
   │    │  Cache the response
   │    │  at edge + regional
   │    │
   ▼    ▼
Return cached response
(no origin request)

Cache HIT: ~1ms response, no S3 cost
Cache MISS (cold start): ~50-200ms, S3 GET request ($0.0004/1000)
Target: >90% cache hit rate for static assets
```

## 4. SPA Routing Problem and Solution

```
Without CloudFront Function:

Browser navigates to /users/123
        │
        ▼
CloudFront looks for /users/123 in S3
        │
        ▼
S3: Key doesn't exist → 403/404
        │
        ▼
User sees "Access Denied" or 404 page ❌

──────────────────────────────────────

With CloudFront Function (Viewer Request):

Browser navigates to /users/123
        │
        ▼
CloudFront Function runs BEFORE cache check
        │
        ▼
Function: Does URI have file extension? No.
        │
        ▼
Function: Rewrite URI to /index.html
        │
        ▼
CloudFront returns cached /index.html ✅
        │
        ▼
React Router reads URL bar, renders /users/123 component
```

## 5. CloudFront Security Layers

```
Internet
  │
  ▼
┌─────────────────────────────────────────┐
│           CloudFront Edge               │
│                                         │
│  ① AWS Shield Standard (DDoS) — Free   │
│  ② WAF (optional) — $5/mo + rules      │
│     - Block bad IPs                     │
│     - Rate limiting                     │
│     - OWASP Top 10 rules               │
│  ③ Geo-restriction (optional)          │
│  ④ HTTPS enforce (viewer protocol)     │
│  ⑤ HSTS header                        │
│  ⑥ Signed URLs/Cookies (private CDN)  │
└──────────────────┬──────────────────────┘
                   │ Signed requests (OAC)
                   ▼
         ┌─────────────────┐
         │  S3 (Private)   │
         │  - Block public │
         │  - Only CF OAC  │
         │    can access   │
         └─────────────────┘
```

## 6. Cache TTL Strategy

```
File type           │ Cache-Control                      │ CloudFront TTL
────────────────────┼────────────────────────────────────┼──────────────
index.html          │ no-cache,no-store                  │ 0 (always fresh)
/static/main.abc.js │ public,max-age=31536000,immutable  │ 1 year
/static/main.abc.css│ public,max-age=31536000,immutable  │ 1 year
images (hashed)     │ public,max-age=31536000,immutable  │ 1 year
images (not hashed) │ public,max-age=86400               │ 24 hours
fonts               │ public,max-age=31536000,immutable  │ 1 year
/api/*              │ no-store                           │ 0 (never cached)
user uploads        │ private,max-age=3600               │ 0 (never cached by CF)

Key insight: Hashed filenames (Webpack/Vite adds content hash) let you
cache forever. index.html must always be fresh so browsers get the latest
chunk filenames. Only invalidate index.html after each deploy.
```

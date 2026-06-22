# Module 04: CloudFront & CDN — Theory

## What is CloudFront?

**CloudFront** is AWS's Content Delivery Network (CDN). It caches copies of your content at 400+ edge locations worldwide, so users get data from the nearest server instead of your origin (S3 or EC2).

**Why it matters for MERN:**
- React apps served globally at low latency
- Images/files cached close to users
- HTTPS termination at edge
- DDoS protection (AWS Shield Standard — free)
- Reduces load on your origin servers
- API caching for idempotent endpoints

**When to use:**
- Hosting React builds (S3 + CloudFront = perfect combo)
- Any file stored in S3 that's accessed by users
- API responses that can be cached

**When NOT to use:**
- Real-time data that must always be fresh (use websockets or no cache)
- Highly personalized responses that can't be cached

---

## Core Concepts

### Distributions
A CloudFront **Distribution** is your CDN configuration. It has:
- One or more **Origins** (where to fetch content: S3, EC2, ALB)
- **Behaviors** (rules for which paths use which cache policies)
- A domain like `d123abc.cloudfront.net` (or your custom domain)

### Origins
- **S3 Origin** — static files (React build, images)
- **Custom Origin** — any HTTP server (your EC2 Node.js API, ALB)

### Cache Behavior
Controls HOW CloudFront handles requests to specific paths:

| Pattern | Cache | TTL | Use Case |
|---------|-------|-----|----------|
| `/index.html` | No | 0 | Always fresh — must not cache |
| `/static/*` | Yes | 1 year | Hashed filenames, safe to cache forever |
| `/api/*` | No | 0 | API responses (usually) |
| `*.jpg, *.png` | Yes | 7 days | Images |

### TTL (Time To Live)
How long CloudFront caches content before checking the origin again.

```
Short TTL (0-60s) = always fresh, high origin load
Long TTL (1 year) = great performance, stale risk → solve with cache invalidation
```

**React build strategy:** Webpack adds content hashes to filenames (`main.abc123.js`). Cache these forever (1 year TTL). The HTML file (`index.html`) has no hash — cache for 0 seconds. Users always get fresh HTML with new asset URLs.

### Cache Invalidation
Force CloudFront to discard cached content before TTL expires.

```bash
# Invalidate specific files (paid — $0.005/1000 paths after first 1000/month)
aws cloudfront create-invalidation \
  --distribution-id EDFDVBD6EXAMPLE \
  --paths "/index.html" "/manifest.json"

# Invalidate everything (use sparingly)
aws cloudfront create-invalidation \
  --distribution-id EDFDVBD6EXAMPLE \
  --paths "/*"
```

**Better strategy:** Version your files with content hashes. Never invalidate — just deploy new files with new hash names.

### Origin Access Control (OAC)
Restricts S3 access to CloudFront only. Without OAC, your S3 bucket must be public. With OAC, S3 stays private — only CloudFront can read it.

```
User → CloudFront → S3 (private, OAC signed request)
                 ↗ (direct S3 URL BLOCKED — 403)
User → S3 directly
```

**Always use OAC for production.**

---

## React Deployment Architecture

```
npm run build
      │
      ▼
dist/ directory
├── index.html           → No cache (CloudFront: no-cache, max-age=0)
├── static/
│   ├── main.abc123.js   → Cache 1 year (content hash prevents stale)
│   ├── chunk.def456.js  → Cache 1 year
│   └── main.ghi789.css  → Cache 1 year
└── assets/
    └── logo.png         → Cache 1 week

Upload to S3 → CloudFront distributes globally
```

---

## HTTPS and Custom Domains

CloudFront gives you free SSL certificates via **ACM (AWS Certificate Manager)**:
1. Request certificate in ACM (`us-east-1` — required for CloudFront)
2. Validate via DNS (add CNAME to Route 53)
3. Attach certificate to CloudFront distribution
4. Update Route 53: `myapp.com` → CloudFront domain (ALIAS record)

Result: `https://myapp.com` → CloudFront → S3 (free, auto-renewing SSL)

---

## Cost

| Resource | Cost |
|----------|------|
| Data transfer out (first 1 TB/month) | $0.085/GB |
| Data transfer from CloudFront (always free tier) | 1 TB + 10M requests free (always) |
| HTTP requests | $0.0075/10,000 |
| HTTPS requests | $0.0100/10,000 |
| Cache invalidations | $0.005/1,000 paths (first 1,000 free/month) |

**For a typical React app:** CloudFront is essentially free within the always-free tier for small to medium apps.

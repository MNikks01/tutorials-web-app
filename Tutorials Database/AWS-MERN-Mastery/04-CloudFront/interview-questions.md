# Module 04: CloudFront — Interview Questions & Answers

## Q1: What is the difference between OAC and OAI? Which should you use?

**OAI (Origin Access Identity)** is the legacy method. A virtual CloudFront identity is granted S3 access via a bucket policy. It uses SigV2 signing, which AWS deprecated.

**OAC (Origin Access Control)** is the current standard. It uses SigV4 (same signing AWS uses for all API calls), supports AWS KMS-encrypted S3 buckets, and is required for Server Side Encryption with SSE-KMS.

Always use OAC for new distributions. OAI still works but won't receive new features and doesn't support encrypted buckets.

**OAC bucket policy example:**
```json
{
  "Statement": [{
    "Effect": "Allow",
    "Principal": { "Service": "cloudfront.amazonaws.com" },
    "Action": "s3:GetObject",
    "Resource": "arn:aws:s3:::my-bucket/*",
    "Condition": {
      "StringEquals": {
        "AWS:SourceArn": "arn:aws:cloudfront::123456789:distribution/EDFDVBD6EXAMPLE"
      }
    }
  }]
}
```

---

## Q2: Why does the ACM certificate need to be in us-east-1 for CloudFront?

CloudFront is a global service — it has no single region. All CloudFront configuration is managed from a global control plane that lives in `us-east-1`. When CloudFront needs to validate your SSL certificate, it looks it up in `us-east-1`'s ACM. Certificates in other regions simply aren't visible to CloudFront.

This is a frequently made mistake. Terraform will fail with: `The SSL certificate that you specified doesn't exist.` even though your certificate does exist — just in the wrong region.

Fix: create a second `aws` provider with `alias = "us_east_1"` and `region = "us-east-1"`, then use `provider = aws.us_east_1` on the `aws_acm_certificate` resource.

---

## Q3: How do you handle SPA routing (React Router) with CloudFront?

React Router routes like `/users/123` only exist in the browser. If a user navigates directly to that URL or refreshes the page, CloudFront tries to find an S3 object at key `/users/123`, which doesn't exist.

**Two solutions:**

1. **Custom error response (simpler):** Configure CloudFront to return `index.html` with HTTP 200 when S3 returns 403. This works but returns a 403 error code to clients before redirecting.

2. **CloudFront Function on Viewer Request (better):** A JavaScript function runs at every edge location before the cache check. It rewrites any URI without a file extension to `/index.html`. This is transparent to the client and adds near-zero latency (~<1ms).

```javascript
// CloudFront Function
function handler(event) {
  const uri = event.request.uri;
  if (!uri.match(/\.[a-zA-Z0-9]+$/)) {
    event.request.uri = '/index.html';
  }
  return event.request;
}
```

---

## Q4: What is a Cache Policy vs Origin Request Policy?

**Cache Policy** controls what CloudFront uses as the cache key (URL, headers, cookies, query strings) and the TTL. Responses are served from cache when the cache key matches.

**Origin Request Policy** controls what CloudFront includes in requests forwarded to the origin. You might cache based on only the URL but still forward the `Authorization` header to the origin.

Example: for an API endpoint that returns different data per user:
- Cache Policy: URL + `Authorization` header (each user gets their own cached response)
- Origin Request Policy: forward all headers (so the EC2 server sees the full request)

---

## Q5: What is the difference between CloudFront Functions and Lambda@Edge?

| Feature | CloudFront Functions | Lambda@Edge |
|---------|---------------------|-------------|
| Runtime | JavaScript (ES5.1) | Node.js, Python |
| Trigger | Viewer request/response | Viewer + origin request/response |
| Execution location | All 450+ edge locations | ~20 regional edge caches |
| Latency | <1ms | ~1-50ms |
| Cost | $0.10/million | $0.60/million + compute |
| Memory | 2MB | 128MB-10GB |
| Network access | None | Yes |
| Use case | URL rewrites, header manipulation | Complex auth, A/B testing, API calls |

Use CloudFront Functions for simple URL rewrites and adding security headers. Use Lambda@Edge for anything requiring network calls, complex logic, or larger code.

---

## Q6: How do you invalidate CloudFront cache? When should you use `/*` vs specific paths?

```bash
# Invalidate everything
aws cloudfront create-invalidation --distribution-id $ID --paths "/*"

# Invalidate specific path
aws cloudfront create-invalidation --distribution-id $ID --paths "/index.html"
```

**When to use each:**

- `/*` — after a full deploy that changes many files. Costs the same as one path ($0.005 per 1,000 paths, first 1,000/month free). `/*` = 1 wildcard path.
- `/index.html` — after a deploy where only the HTML changes (hashed assets don't need invalidation because their cache-busting filenames change automatically).
- Specific paths — when only one file changed (e.g., updated a static JSON file).

**Best practice:** Use hashed filenames for all JS/CSS/images (Webpack/Vite does this automatically). Then you only ever need to invalidate `/index.html` after deploy. Hashed files can be cached forever.

---

## Q7: How do you serve both a React frontend and an Express API from the same CloudFront domain?

Use **multiple cache behaviors**:

1. Behavior for `/api/*` — forward to your ALB/EC2 origin, no caching, forward all headers
2. Default behavior `/*` — forward to S3 origin, aggressive caching

CloudFront evaluates behaviors from most specific to least specific. `/api/users` matches `/api/*` before `/*`.

This approach:
- Avoids CORS (same domain for frontend and API)
- API responses aren't cached (controlled by behavior settings)
- Frontend assets are cached aggressively
- Single SSL certificate for both

---

## Q8: How does CloudFront reduce costs compared to serving directly from S3?

**Direct S3:** $0.09/GB data transfer to internet. No edge caching — every request hits S3 and incurs both transfer and GET request costs.

**CloudFront:** $0.085/GB (slightly cheaper), but the real saving is the cache hit rate. If CloudFront serves 90% of requests from cache:
- 90% of requests: $0 (cached — no S3 GET, no S3 transfer)
- 10% of requests: S3 transfer is free (S3 to CloudFront is free within the same region)

Result: Same content costs ~90% less in S3 GET requests and transfer fees, plus lower latency from edge locations.

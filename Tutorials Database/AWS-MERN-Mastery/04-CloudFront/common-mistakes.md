# Module 04: CloudFront — Common Mistakes

## 1. ACM Certificate in the Wrong Region

**Mistake:** Creating an ACM certificate in `ap-south-1` or `eu-west-1` and attaching it to CloudFront.

**Symptom:** Terraform error: `The specified SSL certificate doesn't exist, isn't valid, or isn't supported.` Console: the certificate dropdown in CloudFront is empty.

**Fix:**
```hcl
# Always use a separate provider alias for us-east-1
provider "aws" {
  alias  = "us_east_1"
  region = "us-east-1"
}

resource "aws_acm_certificate" "cf_cert" {
  provider    = aws.us_east_1  # ← Must be here, nowhere else
  domain_name = "myapp.com"
  subject_alternative_names = ["*.myapp.com"]
  validation_method = "DNS"
}
```

---

## 2. Not Setting Custom Error Response for SPA

**Mistake:** Deploying a React app without handling the case where S3 returns 403 for unknown paths.

**Symptom:** Users can navigate the app internally, but if they bookmark a URL or refresh the page on a non-root route (e.g., `/profile`), they see "Access Denied" from S3.

**Fix (Option A — Custom Error Response):**
```hcl
custom_error_response {
  error_code         = 403
  response_code      = 200
  response_page_path = "/index.html"
}
```

**Fix (Option B — CloudFront Function, preferred):**
Rewrites URIs without file extensions to `/index.html` at the edge before the cache is even consulted.

---

## 3. Making S3 Bucket Publicly Accessible

**Mistake:** Enabling static website hosting on the S3 bucket and using the S3 website URL as the CloudFront origin instead of the REST API endpoint.

**Problems:**
- Bucket must be public for website hosting, exposing files to direct access
- Cannot use OAC with S3 website endpoints (only REST endpoints support OAC)
- Users can bypass CloudFront and access S3 directly

**Fix:** Use the S3 REST endpoint (`bucket.s3.region.amazonaws.com`) as the origin, not the website endpoint. Enable OAC. Keep bucket private.

---

## 4. Wrong Cache-Control on index.html

**Mistake:** Setting `public, max-age=86400` on `index.html`.

**Symptom:** After deploying new code, users see the old version for up to 24 hours because their browser cached the old index.html pointing to old JS filenames.

**Fix:**
```bash
aws s3 cp build/index.html s3://my-bucket/ \
  --cache-control "no-cache,no-store,must-revalidate"
```

`index.html` must always be fresh because it contains the hashed filenames for the current build.

---

## 5. Invalidating `/*` on Every Deploy

**Mistake:** Running `aws cloudfront create-invalidation --paths "/*"` on every code change.

**Problems:**
- Costs $0.005 per 1,000 paths (adds up at scale)
- Removes all cached content from edge nodes — next requests will be slower until cache warms up
- Unnecessary: hashed JS/CSS/images are automatically cache-busted by filename change

**Fix:** Only invalidate `/index.html` after deploys. Hashed files don't need invalidation because the filename includes the content hash.

```bash
aws cloudfront create-invalidation --distribution-id $ID --paths "/index.html"
```

---

## 6. Not Forwarding Required Headers to API Origin

**Mistake:** Setting CloudFront to cache API responses, or not configuring the origin request policy to forward `Authorization` header.

**Symptom:** All users get the same cached API response. User A's data appears for User B.

**Fix:** For API paths, use the `CachingDisabled` managed cache policy and forward all headers:
```hcl
ordered_cache_behavior {
  path_pattern     = "/api/*"
  cache_policy_id  = "4135ea2d-6df8-44a3-9df3-4b5a84be39ad"  # CachingDisabled
  origin_request_policy_id = "b689b0a8-53d0-40ab-baf2-68738e2966ac"  # AllViewer
  viewer_protocol_policy = "https-only"
  allowed_methods  = ["DELETE","GET","HEAD","OPTIONS","PATCH","POST","PUT"]
  cached_methods   = ["GET","HEAD"]
  target_origin_id = "APIOrigin"
}
```

---

## 7. Serving API Through CloudFront Without Allowing POST/PUT

**Mistake:** Using the default CloudFront allowed methods `["GET","HEAD"]` for an API origin.

**Symptom:** POST/PUT/DELETE requests fail with `405 Method Not Allowed`.

**Fix:** Set `allowed_methods` to all HTTP methods for API behaviors:
```hcl
allowed_methods = ["DELETE","GET","HEAD","OPTIONS","PATCH","POST","PUT"]
```

---

## 8. Not Compressing Responses

**Mistake:** Leaving `Compress = false` (the default in some configs) on cache behaviors.

**Impact:** JS bundles, CSS, and HTML are served uncompressed. A 500KB JS bundle becomes 500KB over the wire instead of ~150KB compressed.

**Fix:** Always set `compress = true` in Terraform or enable "Compress objects automatically" in the console. CloudFront supports both gzip and brotli (brotli is ~10-20% better than gzip).

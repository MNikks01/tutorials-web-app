# Module 04 Project: Production CDN with CloudFront

## Overview

Deploy your MERN app frontend behind CloudFront with OAC, SPA routing, security headers, proper cache-control, CI/CD integration, and cost-optimized cache settings.

---

## Architecture

```
Browser → Route 53 → CloudFront → S3 (React build)
                   ↓ /api/*
                   ALB → EC2 (Express API)
```

---

## Deliverables

### 1. Terraform Infrastructure

Create `terraform/cloudfront.tf`:

```hcl
# Origin Access Control
resource "aws_cloudfront_origin_access_control" "s3" {
  name                              = "${var.project}-s3-oac"
  origin_access_control_origin_type = "s3"
  signing_behavior                  = "always"
  signing_protocol                  = "sigv4"
}

# Security headers policy
resource "aws_cloudfront_response_headers_policy" "security" {
  name = "${var.project}-security-headers"
  security_headers_config {
    strict_transport_security {
      access_control_max_age_sec = 31536000
      include_subdomains         = true
      preload                    = true
      override                   = true
    }
    content_type_options { override = true }
    frame_options { frame_option = "DENY"; override = true }
    xss_protection { mode_block = true; protection = true; override = true }
  }
}

# CloudFront distribution
resource "aws_cloudfront_distribution" "main" {
  comment             = "${var.project} distribution"
  default_root_object = "index.html"
  enabled             = true
  http_version        = "http2and3"
  price_class         = "PriceClass_100"

  # S3 origin (frontend)
  origin {
    origin_id                = "S3Frontend"
    domain_name              = aws_s3_bucket.frontend.bucket_regional_domain_name
    origin_access_control_id = aws_cloudfront_origin_access_control.s3.id
  }

  # API origin (ALB/EC2)
  origin {
    origin_id   = "APIOrigin"
    domain_name = var.api_domain
    custom_origin_config {
      http_port              = 80
      https_port             = 443
      origin_protocol_policy = "https-only"
      origin_ssl_protocols   = ["TLSv1.2"]
    }
  }

  # API behavior (first, more specific)
  ordered_cache_behavior {
    path_pattern           = "/api/*"
    target_origin_id       = "APIOrigin"
    viewer_protocol_policy = "https-only"
    allowed_methods        = ["DELETE","GET","HEAD","OPTIONS","PATCH","POST","PUT"]
    cached_methods         = ["GET","HEAD"]
    cache_policy_id        = "4135ea2d-6df8-44a3-9df3-4b5a84be39ad"         # CachingDisabled
    origin_request_policy_id = "b689b0a8-53d0-40ab-baf2-68738e2966ac"       # AllViewer
    compress               = true
  }

  # Default behavior (S3 frontend)
  default_cache_behavior {
    target_origin_id             = "S3Frontend"
    viewer_protocol_policy       = "redirect-to-https"
    allowed_methods              = ["GET","HEAD","OPTIONS"]
    cached_methods               = ["GET","HEAD"]
    cache_policy_id              = "658327ea-f89d-4fab-a63d-7e88639e58f6"  # CachingOptimized
    response_headers_policy_id   = aws_cloudfront_response_headers_policy.security.id
    compress                     = true

    function_association {
      event_type   = "viewer-request"
      function_arn = aws_cloudfront_function.spa_routing.arn
    }
  }

  # SPA: return 200/index.html for 403s
  custom_error_response {
    error_code         = 403
    response_code      = 200
    response_page_path = "/index.html"
    error_caching_min_ttl = 0
  }

  restrictions {
    geo_restriction { restriction_type = "none" }
  }

  viewer_certificate {
    cloudfront_default_certificate = true
    # Replace with custom cert for production domain:
    # acm_certificate_arn      = aws_acm_certificate.main.arn
    # ssl_support_method       = "sni-only"
    # minimum_protocol_version = "TLSv1.2_2021"
  }
}

# CloudFront Function for SPA routing
resource "aws_cloudfront_function" "spa_routing" {
  name    = "${var.project}-spa-routing"
  runtime = "cloudfront-js-2.0"
  publish = true
  code    = file("${path.module}/../src/cloudfront-function.js")
}

output "cloudfront_domain" { value = aws_cloudfront_distribution.main.domain_name }
output "distribution_id"   { value = aws_cloudfront_distribution.main.id }
```

### 2. CloudFront Function

`src/cloudfront-function.js`:
```javascript
function handler(event) {
  var request = event.request;
  var uri = request.uri;
  if (uri === '/' || /\.[a-zA-Z0-9]{1,10}$/.test(uri)) return request;
  request.uri = '/index.html';
  return request;
}
```

### 3. Deployment Script

`scripts/deploy.sh`:
```bash
#!/bin/bash
set -e
BUCKET="${FRONTEND_BUCKET:?}"
DIST_ID="${CLOUDFRONT_DISTRIBUTION_ID:?}"

npm run build

aws s3 cp build/index.html s3://$BUCKET/ --cache-control "no-cache,no-store,must-revalidate"
aws s3 sync build/static s3://$BUCKET/static --cache-control "public,max-age=31536000,immutable" --delete
aws s3 sync build s3://$BUCKET --exclude "index.html" --exclude "static/*" --cache-control "public,max-age=86400" --delete
aws cloudfront create-invalidation --distribution-id $DIST_ID --paths "/index.html"

echo "Deploy complete"
```

---

## Acceptance Criteria

- [ ] React app loads via CloudFront domain
- [ ] Direct S3 access returns 403 (bucket is private)
- [ ] `/dashboard` and other React Router paths load correctly
- [ ] `/api/*` paths reach the Express backend
- [ ] `curl -I` shows security headers on HTML response
- [ ] JS/CSS files have `Cache-Control: public, max-age=31536000`
- [ ] `index.html` has `Cache-Control: no-cache`
- [ ] Second request returns `X-Cache: Hit from cloudfront`
- [ ] Updating App.js text, rebuilding, and redeploying shows new version after invalidation

## Stretch Goals

- [ ] Add a custom domain (Route 53 + ACM in us-east-1)
- [ ] Add WAF with AWS Managed Rules
- [ ] Set up access logging to S3
- [ ] Add a CloudWatch alarm on 5xx error rate
- [ ] Configure geo-restriction for countries not served

# Module 04 — CloudFront CDN: Terraform Examples

## 1. CloudFront for React SPA (S3 Origin)

```hcl
# terraform/cloudfront_spa.tf

resource "aws_s3_bucket" "frontend" {
  bucket = "${var.app_name}-frontend-${var.environment}"
}

resource "aws_s3_bucket_public_access_block" "frontend" {
  bucket                  = aws_s3_bucket.frontend.id
  block_public_acls       = true
  block_public_policy     = true
  ignore_public_acls      = true
  restrict_public_buckets = true
}

resource "aws_s3_bucket_server_side_encryption_configuration" "frontend" {
  bucket = aws_s3_bucket.frontend.id
  rule {
    apply_server_side_encryption_by_default { sse_algorithm = "AES256" }
  }
}

# OAC — modern replacement for OAI
resource "aws_cloudfront_origin_access_control" "frontend" {
  name                              = "${var.app_name}-frontend-oac"
  origin_access_control_origin_type = "s3"
  signing_behavior                  = "always"
  signing_protocol                  = "sigv4"
}

# CloudFront Function — SPA routing (rewrites /path → /index.html)
resource "aws_cloudfront_function" "spa_router" {
  name    = "${var.app_name}-spa-router"
  runtime = "cloudfront-js-2.0"
  publish = true

  code = <<-EOF
    async function handler(event) {
      const request = event.request;
      const uri = request.uri;
      // If requesting a file with extension, serve as-is
      if (/\.[^/]+$/.test(uri)) return request;
      // Otherwise route to index.html for React Router
      request.uri = '/index.html';
      return request;
    }
  EOF
}

resource "aws_cloudfront_distribution" "frontend" {
  enabled             = true
  default_root_object = "index.html"
  price_class         = "PriceClass_100"
  aliases             = [var.domain_name, "www.${var.domain_name}"]
  http_version        = "http2and3"

  origin {
    domain_name              = aws_s3_bucket.frontend.bucket_regional_domain_name
    origin_id                = "FrontendS3"
    origin_access_control_id = aws_cloudfront_origin_access_control.frontend.id
  }

  # Default: serve React app with SPA routing
  default_cache_behavior {
    target_origin_id       = "FrontendS3"
    viewer_protocol_policy = "redirect-to-https"
    allowed_methods        = ["GET", "HEAD", "OPTIONS"]
    cached_methods         = ["GET", "HEAD"]
    compress               = true

    forwarded_values {
      query_string = false
      cookies { forward = "none" }
    }

    # HTML: no-cache (ensures latest app shell)
    min_ttl     = 0
    default_ttl = 0
    max_ttl     = 0

    # Attach SPA router function
    function_association {
      event_type   = "viewer-request"
      function_arn = aws_cloudfront_function.spa_router.arn
    }
  }

  # Static assets (JS/CSS) — long cache with immutable hint
  ordered_cache_behavior {
    path_pattern           = "/assets/*"
    target_origin_id       = "FrontendS3"
    viewer_protocol_policy = "redirect-to-https"
    allowed_methods        = ["GET", "HEAD"]
    cached_methods         = ["GET", "HEAD"]
    compress               = true

    forwarded_values {
      query_string = false
      cookies { forward = "none" }
    }

    min_ttl     = 31536000
    default_ttl = 31536000
    max_ttl     = 31536000
  }

  # Security headers via Response Headers Policy
  default_cache_behavior {
    # (merge with above)
    response_headers_policy_id = aws_cloudfront_response_headers_policy.security.id
  }

  custom_error_response {
    error_code            = 403
    response_code         = 200
    response_page_path    = "/index.html"
    error_caching_min_ttl = 10
  }

  custom_error_response {
    error_code            = 404
    response_code         = 200
    response_page_path    = "/index.html"
    error_caching_min_ttl = 10
  }

  restrictions {
    geo_restriction { restriction_type = "none" }
  }

  viewer_certificate {
    acm_certificate_arn      = var.acm_cert_arn
    ssl_support_method       = "sni-only"
    minimum_protocol_version = "TLSv1.2_2021"
  }

  tags = { Name = "${var.app_name}-frontend-cdn" }
}

# Bucket policy — only CloudFront OAC can read
data "aws_iam_policy_document" "frontend_s3" {
  statement {
    principals {
      type        = "Service"
      identifiers = ["cloudfront.amazonaws.com"]
    }
    actions   = ["s3:GetObject"]
    resources = ["${aws_s3_bucket.frontend.arn}/*"]
    condition {
      test     = "StringEquals"
      variable = "AWS:SourceArn"
      values   = [aws_cloudfront_distribution.frontend.arn]
    }
  }
}

resource "aws_s3_bucket_policy" "frontend" {
  bucket = aws_s3_bucket.frontend.id
  policy = data.aws_iam_policy_document.frontend_s3.json
}
```

---

## 2. Security Response Headers Policy

```hcl
resource "aws_cloudfront_response_headers_policy" "security" {
  name = "${var.app_name}-security-headers"

  security_headers_config {
    content_type_options { override = true }

    frame_options {
      frame_option = "DENY"
      override     = true
    }

    referrer_policy {
      referrer_policy = "strict-origin-when-cross-origin"
      override        = true
    }

    xss_protection {
      mode_block = true
      protection = true
      override   = true
    }

    strict_transport_security {
      access_control_max_age_sec = 63072000   # 2 years
      include_subdomains         = true
      preload                    = true
      override                   = true
    }

    content_security_policy {
      content_security_policy = "default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; img-src 'self' data: https:; connect-src 'self' https://api.${var.domain_name};"
      override                = true
    }
  }
}
```

---

## 3. CloudFront Distribution for API (ALB Origin)

```hcl
# terraform/cloudfront_api.tf
resource "aws_cloudfront_distribution" "api" {
  enabled     = true
  price_class = "PriceClass_100"
  aliases     = ["api.${var.domain_name}"]

  origin {
    domain_name = var.alb_dns_name
    origin_id   = "ALBAPI"

    custom_origin_config {
      http_port              = 80
      https_port             = 443
      origin_protocol_policy = "https-only"
      origin_ssl_protocols   = ["TLSv1.2"]
    }

    # Custom header for ALB to verify requests come from CloudFront
    custom_header {
      name  = "X-CloudFront-Secret"
      value = var.cloudfront_secret   # Checked in Express: req.headers['x-cloudfront-secret']
    }
  }

  default_cache_behavior {
    target_origin_id       = "ALBAPI"
    viewer_protocol_policy = "redirect-to-https"
    allowed_methods        = ["DELETE", "GET", "HEAD", "OPTIONS", "PATCH", "POST", "PUT"]
    cached_methods         = ["GET", "HEAD"]

    # Don't cache API responses — forward everything to ALB
    cache_policy_id          = "4135ea2d-6df8-44a3-9df3-4b5a84be39ad"  # CachingDisabled managed policy
    origin_request_policy_id = "b689b0a8-53d0-40ab-baf2-68738e2966ac"  # AllViewerExceptHostHeader
  }

  restrictions {
    geo_restriction { restriction_type = "none" }
  }

  viewer_certificate {
    acm_certificate_arn      = var.acm_cert_arn
    ssl_support_method       = "sni-only"
    minimum_protocol_version = "TLSv1.2_2021"
  }
}
```

---

## 4. Route 53 — Alias Records for CloudFront

```hcl
# terraform/route53.tf
data "aws_route53_zone" "main" {
  name         = var.domain_name
  private_zone = false
}

resource "aws_route53_record" "frontend" {
  zone_id = data.aws_route53_zone.main.zone_id
  name    = var.domain_name
  type    = "A"

  alias {
    name                   = aws_cloudfront_distribution.frontend.domain_name
    zone_id                = aws_cloudfront_distribution.frontend.hosted_zone_id
    evaluate_target_health = false
  }
}

resource "aws_route53_record" "www" {
  zone_id = data.aws_route53_zone.main.zone_id
  name    = "www.${var.domain_name}"
  type    = "A"

  alias {
    name                   = aws_cloudfront_distribution.frontend.domain_name
    zone_id                = aws_cloudfront_distribution.frontend.hosted_zone_id
    evaluate_target_health = false
  }
}
```

---

## 5. Invalidation via null_resource (post-deploy)

```hcl
# terraform/invalidation.tf
# Triggers CloudFront invalidation after S3 deploy
resource "null_resource" "invalidate_cache" {
  triggers = {
    # Re-runs when any S3 object changes
    bucket_version = timestamp()
  }

  provisioner "local-exec" {
    command = <<EOT
      aws cloudfront create-invalidation \
        --distribution-id ${aws_cloudfront_distribution.frontend.id} \
        --paths "/*"
    EOT
  }

  depends_on = [aws_cloudfront_distribution.frontend]
}
```

**Note:** In CI/CD, run the invalidation as a pipeline step instead — `null_resource` runs only during `terraform apply`.

---

## 6. Outputs

```hcl
output "frontend_cdn_domain"    { value = aws_cloudfront_distribution.frontend.domain_name }
output "frontend_cdn_id"        { value = aws_cloudfront_distribution.frontend.id }
output "frontend_bucket"        { value = aws_s3_bucket.frontend.bucket }
output "api_cdn_domain"         { value = aws_cloudfront_distribution.api.domain_name }
```

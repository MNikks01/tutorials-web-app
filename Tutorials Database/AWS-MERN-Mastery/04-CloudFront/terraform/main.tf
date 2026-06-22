/**
 * Module 04: CloudFront Distribution + S3 Origin
 * Serves React app from S3 via CloudFront with OAC
 */

# ============================================================
# Origin Access Control (OAC) — replaces deprecated OAI
# ============================================================

resource "aws_cloudfront_origin_access_control" "frontend" {
  name                              = "${var.project_name}-frontend-oac"
  description                       = "OAC for React frontend S3 bucket"
  origin_access_control_origin_type = "s3"
  signing_behavior                  = "always"
  signing_protocol                  = "sigv4"
}

# ============================================================
# CloudFront Distribution
# ============================================================

resource "aws_cloudfront_distribution" "frontend" {
  enabled             = true
  is_ipv6_enabled     = true
  default_root_object = "index.html"
  comment             = "${var.project_name} React frontend"
  price_class         = "PriceClass_100" # US, Canada, Europe (cheapest)

  # Custom domain (optional)
  aliases = var.domain_name != "" ? [var.domain_name, "www.${var.domain_name}"] : []

  # ── S3 Origin ──────────────────────────────────────────────
  origin {
    domain_name              = var.s3_bucket_regional_domain  # e.g., my-bucket.s3.us-east-1.amazonaws.com
    origin_id                = "S3-frontend"
    origin_access_control_id = aws_cloudfront_origin_access_control.frontend.id
  }

  # ── Default Cache Behavior (for /) ─────────────────────────
  default_cache_behavior {
    target_origin_id       = "S3-frontend"
    viewer_protocol_policy = "redirect-to-https"
    allowed_methods        = ["GET", "HEAD", "OPTIONS"]
    cached_methods         = ["GET", "HEAD"]
    compress               = true

    cache_policy_id = aws_cloudfront_cache_policy.react_app.id

    function_association {
      event_type   = "viewer-request"
      function_arn = aws_cloudfront_function.spa_redirect.arn
    }
  }

  # ── Static Assets Cache Behavior (1 year TTL) ──────────────
  ordered_cache_behavior {
    path_pattern           = "/static/*"
    target_origin_id       = "S3-frontend"
    viewer_protocol_policy = "redirect-to-https"
    allowed_methods        = ["GET", "HEAD"]
    cached_methods         = ["GET", "HEAD"]
    compress               = true

    cache_policy_id = aws_cloudfront_cache_policy.static_assets.id
  }

  # ── Restrictions ───────────────────────────────────────────
  restrictions {
    geo_restriction {
      restriction_type = "none"
    }
  }

  # ── SSL Certificate ────────────────────────────────────────
  viewer_certificate {
    # Use ACM cert for custom domain:
    # acm_certificate_arn = var.acm_certificate_arn
    # ssl_support_method  = "sni-only"
    # minimum_protocol_version = "TLSv1.2_2021"

    # Default CloudFront certificate (for *.cloudfront.net domain):
    cloudfront_default_certificate = var.domain_name == "" ? true : false

    # Custom domain certificate:
    acm_certificate_arn      = var.domain_name != "" ? var.acm_certificate_arn : null
    ssl_support_method        = var.domain_name != "" ? "sni-only" : null
    minimum_protocol_version  = "TLSv1.2_2021"
  }

  # ── Custom Error Pages (SPA routing) ───────────────────────
  custom_error_response {
    error_code            = 403
    response_code         = 200
    response_page_path    = "/index.html"
    error_caching_min_ttl = 0
  }

  custom_error_response {
    error_code            = 404
    response_code         = 200
    response_page_path    = "/index.html"
    error_caching_min_ttl = 0
  }

  tags = {
    Name    = "${var.project_name}-frontend-cdn"
    Purpose = "react-frontend"
  }
}

# ============================================================
# Cache Policies
# ============================================================

resource "aws_cloudfront_cache_policy" "react_app" {
  name    = "${var.project_name}-react-app-policy"
  comment = "No cache for HTML files"

  default_ttl = 0
  max_ttl     = 0
  min_ttl     = 0

  parameters_in_cache_key_and_forwarded_to_origin {
    cookies_config  { cookie_behavior  = "none" }
    headers_config  { header_behavior  = "none" }
    query_strings_config { query_string_behavior = "none" }
    enable_accept_encoding_gzip   = true
    enable_accept_encoding_brotli = true
  }
}

resource "aws_cloudfront_cache_policy" "static_assets" {
  name    = "${var.project_name}-static-assets-policy"
  comment = "1 year cache for content-hashed static assets"

  default_ttl = 31536000  # 1 year
  max_ttl     = 31536000
  min_ttl     = 31536000

  parameters_in_cache_key_and_forwarded_to_origin {
    cookies_config  { cookie_behavior  = "none" }
    headers_config  { header_behavior  = "none" }
    query_strings_config { query_string_behavior = "none" }
    enable_accept_encoding_gzip   = true
    enable_accept_encoding_brotli = true
  }
}

# ============================================================
# CloudFront Function: SPA Routing
# Rewrites paths like /users/123 to /index.html
# ============================================================

resource "aws_cloudfront_function" "spa_redirect" {
  name    = "${var.project_name}-spa-redirect"
  runtime = "cloudfront-js-2.0"
  comment = "Redirect all routes to index.html for SPA routing"
  publish = true

  code = <<-EOF
    async function handler(event) {
      const request = event.request;
      const uri = request.uri;

      // If URI has a file extension, serve as-is
      if (/\.[a-z0-9]{1,5}$/i.test(uri)) {
        return request;
      }

      // For SPA routes, serve index.html
      request.uri = '/index.html';
      return request;
    }
  EOF
}

# ============================================================
# Outputs
# ============================================================

output "cloudfront_domain" {
  description = "CloudFront domain — point your DNS here"
  value       = aws_cloudfront_distribution.frontend.domain_name
}

output "cloudfront_distribution_id" {
  description = "Distribution ID (use for cache invalidation)"
  value       = aws_cloudfront_distribution.frontend.id
}

output "cloudfront_url" {
  value = "https://${aws_cloudfront_distribution.frontend.domain_name}"
}

variable "project_name" { default = "mern-app" }
variable "s3_bucket_regional_domain" { default = "" }
variable "domain_name" { default = "" }
variable "acm_certificate_arn" { default = "" }

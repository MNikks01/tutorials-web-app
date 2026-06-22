# Module 04: CloudFront — Production Best Practices

## Security Headers via CloudFront Response Headers Policy

Rather than setting headers in Nginx or Express, set them once in CloudFront. They apply to all responses regardless of origin.

```hcl
resource "aws_cloudfront_response_headers_policy" "security" {
  name = "security-headers"

  security_headers_config {
    strict_transport_security {
      access_control_max_age_sec = 31536000
      include_subdomains         = true
      preload                    = true
      override                   = true
    }
    content_type_options {
      override = true  # Adds X-Content-Type-Options: nosniff
    }
    frame_options {
      frame_option = "DENY"
      override     = true
    }
    xss_protection {
      mode_block = true
      protection = true
      override   = true
    }
    referrer_policy {
      referrer_policy = "strict-origin-when-cross-origin"
      override        = true
    }
  }

  custom_headers_config {
    items {
      header   = "Permissions-Policy"
      value    = "camera=(), microphone=(), geolocation=()"
      override = true
    }
  }
}
```

## WAF (Web Application Firewall) for CloudFront

```hcl
resource "aws_wafv2_web_acl" "cf" {
  provider = aws.us_east_1  # WAF for CloudFront must also be in us-east-1
  name     = "cloudfront-waf"
  scope    = "CLOUDFRONT"

  default_action { allow {} }

  # AWS Managed Rules — OWASP Top 10 protection
  rule {
    name     = "AWSManagedRulesCommonRuleSet"
    priority = 1
    override_action { none {} }
    statement {
      managed_rule_group_statement {
        name        = "AWSManagedRulesCommonRuleSet"
        vendor_name = "AWS"
      }
    }
    visibility_config {
      cloudwatch_metrics_enabled = true
      metric_name                = "CommonRuleSet"
      sampled_requests_enabled   = true
    }
  }

  # Rate limiting: max 100 requests/5min per IP
  rule {
    name     = "RateLimit"
    priority = 2
    action { block {} }
    statement {
      rate_based_statement {
        limit              = 100
        aggregate_key_type = "IP"
      }
    }
    visibility_config {
      cloudwatch_metrics_enabled = true
      metric_name                = "RateLimit"
      sampled_requests_enabled   = true
    }
  }

  visibility_config {
    cloudwatch_metrics_enabled = true
    metric_name                = "CloudFrontWAF"
    sampled_requests_enabled   = true
  }
}
```

## Deployment Checklist

```bash
#!/bin/bash
# pre-deploy-check.sh — run before every frontend deploy

DIST_ID="${CLOUDFRONT_DISTRIBUTION_ID:?}"
BUCKET="${FRONTEND_BUCKET:?}"

echo "Pre-deploy checks:"

# 1. Verify distribution is deployed (not InProgress)
STATUS=$(aws cloudfront get-distribution --id $DIST_ID \
  --query 'Distribution.Status' --output text)
if [ "$STATUS" != "Deployed" ]; then
  echo "FAIL: Distribution status is $STATUS (not Deployed)"
  exit 1
fi
echo "✓ Distribution status: Deployed"

# 2. Verify S3 bucket is private
PUBLIC=$(aws s3api get-public-access-block --bucket $BUCKET \
  --query 'PublicAccessBlockConfiguration.BlockPublicAcls' --output text 2>/dev/null)
if [ "$PUBLIC" != "True" ]; then
  echo "FAIL: S3 bucket public access not fully blocked"
  exit 1
fi
echo "✓ S3 bucket: private"

# 3. Verify certificate is issued
CERT_ARN=$(aws cloudfront get-distribution --id $DIST_ID \
  --query 'Distribution.DistributionConfig.ViewerCertificate.ACMCertificateArn' \
  --output text 2>/dev/null)
if [ "$CERT_ARN" != "None" ] && [ -n "$CERT_ARN" ]; then
  CERT_STATUS=$(aws acm describe-certificate --certificate-arn $CERT_ARN \
    --region us-east-1 --query 'Certificate.Status' --output text)
  echo "✓ SSL Certificate: $CERT_STATUS"
fi

echo "All checks passed. Proceeding with deploy..."
```

## Access Logging

Enable CloudFront access logs to S3 for debugging, compliance, and cost attribution:

```hcl
resource "aws_s3_bucket" "cf_logs" {
  bucket = "myapp-cloudfront-logs"
}

resource "aws_cloudfront_distribution" "main" {
  # ... other config ...

  logging_config {
    bucket          = aws_s3_bucket.cf_logs.bucket_domain_name
    prefix          = "cloudfront/"
    include_cookies = false  # Enable if you need cookie debugging
  }
}
```

Analyze logs with CloudWatch Logs Insights or Athena.

## Geo-Restriction for Compliance

```hcl
restrictions {
  geo_restriction {
    restriction_type = "blacklist"
    locations        = ["CN", "RU", "KP"]  # Block specific countries
  }
}

# Or whitelist only allowed countries:
restrictions {
  geo_restriction {
    restriction_type = "whitelist"
    locations        = ["IN", "US", "GB", "CA", "AU"]
  }
}
```

## CloudWatch Alarms for CloudFront

```hcl
resource "aws_cloudwatch_metric_alarm" "cf_5xx" {
  alarm_name          = "cloudfront-5xx-rate-high"
  comparison_operator = "GreaterThanThreshold"
  evaluation_periods  = 2
  metric_name         = "5xxErrorRate"
  namespace           = "AWS/CloudFront"
  period              = 300
  statistic           = "Average"
  threshold           = 1   # Alert if >1% 5xx errors

  dimensions = {
    DistributionId = var.distribution_id
    Region         = "Global"
  }

  alarm_actions = [aws_sns_topic.alerts.arn]
}
```

## Production Checklist

- [ ] OAC configured (not legacy OAI)
- [ ] S3 bucket policy restricts to CloudFront OAC ARN only
- [ ] Block public access enabled on S3 bucket
- [ ] Custom domain configured with ACM certificate (us-east-1)
- [ ] HTTPS only (redirect-to-https viewer protocol policy)
- [ ] HTTP/2 and HTTP/3 enabled (`http2and3`)
- [ ] Compression enabled
- [ ] Security response headers policy attached
- [ ] CloudFront Function for SPA routing deployed
- [ ] `index.html` has `no-cache` Cache-Control
- [ ] Hashed JS/CSS assets have `max-age=31536000,immutable`
- [ ] API cache behaviors use CachingDisabled policy
- [ ] WAF ACL attached (for production)
- [ ] Access logging enabled
- [ ] CloudWatch alarms for 5xx rate and cache hit rate
- [ ] Invalidation only triggers on `index.html` in CI/CD

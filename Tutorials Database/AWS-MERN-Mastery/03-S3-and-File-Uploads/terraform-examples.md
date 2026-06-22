# Module 03 — S3 & File Uploads: Terraform Examples

## 1. S3 Bucket (Private, Encrypted, Versioned)

```hcl
# terraform/s3.tf
resource "aws_s3_bucket" "uploads" {
  bucket = "${var.app_name}-uploads-${var.environment}"

  tags = { Name = "${var.app_name}-uploads", Environment = var.environment }
}

# Block all public access — CloudFront uses OAC, not public URLs
resource "aws_s3_bucket_public_access_block" "uploads" {
  bucket = aws_s3_bucket.uploads.id

  block_public_acls       = true
  block_public_policy     = true
  ignore_public_acls      = true
  restrict_public_buckets = true
}

# AES-256 server-side encryption
resource "aws_s3_bucket_server_side_encryption_configuration" "uploads" {
  bucket = aws_s3_bucket.uploads.id

  rule {
    apply_server_side_encryption_by_default {
      sse_algorithm = "AES256"
    }
    bucket_key_enabled = true   # Reduces KMS API calls if you later switch to KMS
  }
}

# Versioning — enables recovery from accidental deletes
resource "aws_s3_bucket_versioning" "uploads" {
  bucket = aws_s3_bucket.uploads.id

  versioning_configuration {
    status = "Enabled"
  }
}

# CORS — allow presigned URL uploads from browser
resource "aws_s3_bucket_cors_configuration" "uploads" {
  bucket = aws_s3_bucket.uploads.id

  cors_rule {
    allowed_headers = ["*"]
    allowed_methods = ["GET", "PUT", "POST", "HEAD"]
    allowed_origins = var.allowed_origins     # e.g., ["https://app.example.com"]
    expose_headers  = ["ETag"]
    max_age_seconds = 3000
  }
}
```

---

## 2. Lifecycle Rules (Cost Optimization)

```hcl
resource "aws_s3_bucket_lifecycle_configuration" "uploads" {
  bucket = aws_s3_bucket.uploads.id

  # Move originals to cheaper storage after 30 days
  rule {
    id     = "archive-originals"
    status = "Enabled"

    filter { prefix = "originals/" }

    transition {
      days          = 30
      storage_class = "STANDARD_IA"
    }

    transition {
      days          = 90
      storage_class = "GLACIER_IR"
    }
  }

  # Delete temp upload directory after 1 day (presigned upload cleanup)
  rule {
    id     = "cleanup-temp"
    status = "Enabled"

    filter { prefix = "tmp/" }

    expiration {
      days = 1
    }
  }

  # Remove non-current versions after 30 days
  rule {
    id     = "expire-old-versions"
    status = "Enabled"

    filter {}

    noncurrent_version_expiration {
      noncurrent_days = 30
    }
  }
}
```

---

## 3. IAM Policy for Presigned URL Generation

```hcl
# terraform/iam.tf

# Attach to EC2 instance profile or Lambda execution role
data "aws_iam_policy_document" "s3_access" {
  # Read + write own prefix
  statement {
    sid     = "UploadAccess"
    actions = ["s3:PutObject", "s3:GetObject", "s3:DeleteObject"]
    resources = [
      "${aws_s3_bucket.uploads.arn}/uploads/*",
      "${aws_s3_bucket.uploads.arn}/processed/*",
    ]
  }

  # List bucket (needed to verify file existence)
  statement {
    sid       = "ListAccess"
    actions   = ["s3:ListBucket"]
    resources = [aws_s3_bucket.uploads.arn]
    condition {
      test     = "StringLike"
      variable = "s3:prefix"
      values   = ["uploads/*", "processed/*"]
    }
  }
}

resource "aws_iam_role_policy" "s3" {
  name   = "${var.app_name}-s3-policy"
  role   = aws_iam_role.app.id
  policy = data.aws_iam_policy_document.s3_access.json
}
```

---

## 4. CloudFront Distribution (OAC for S3)

```hcl
# terraform/cloudfront.tf

# Origin Access Control — replaces legacy OAI
resource "aws_cloudfront_origin_access_control" "s3" {
  name                              = "${var.app_name}-oac"
  description                       = "OAC for ${var.app_name} S3 bucket"
  origin_access_control_origin_type = "s3"
  signing_behavior                  = "always"
  signing_protocol                  = "sigv4"
}

resource "aws_cloudfront_distribution" "cdn" {
  enabled             = true
  default_root_object = "index.html"
  price_class         = "PriceClass_100"   # US + Europe only (cheapest)
  aliases             = ["cdn.${var.domain_name}"]

  origin {
    domain_name              = aws_s3_bucket.uploads.bucket_regional_domain_name
    origin_id                = "S3Origin"
    origin_access_control_id = aws_cloudfront_origin_access_control.s3.id
  }

  # Serve processed images (WebP, thumbnails)
  default_cache_behavior {
    target_origin_id       = "S3Origin"
    viewer_protocol_policy = "redirect-to-https"
    allowed_methods        = ["GET", "HEAD"]
    cached_methods         = ["GET", "HEAD"]
    compress               = true

    forwarded_values {
      query_string = false
      cookies { forward = "none" }
    }

    # 1-year cache for hashed filenames
    min_ttl     = 0
    default_ttl = 86400
    max_ttl     = 31536000
  }

  restrictions {
    geo_restriction { restriction_type = "none" }
  }

  viewer_certificate {
    acm_certificate_arn      = var.acm_cert_arn
    ssl_support_method       = "sni-only"
    minimum_protocol_version = "TLSv1.2_2021"
  }

  tags = { Name = "${var.app_name}-cdn" }
}

# S3 bucket policy — allows only CloudFront OAC
data "aws_iam_policy_document" "s3_cloudfront" {
  statement {
    principals {
      type        = "Service"
      identifiers = ["cloudfront.amazonaws.com"]
    }
    actions   = ["s3:GetObject"]
    resources = ["${aws_s3_bucket.uploads.arn}/*"]

    condition {
      test     = "StringEquals"
      variable = "AWS:SourceArn"
      values   = [aws_cloudfront_distribution.cdn.arn]
    }
  }
}

resource "aws_s3_bucket_policy" "cdn" {
  bucket = aws_s3_bucket.uploads.id
  policy = data.aws_iam_policy_document.s3_cloudfront.json
}
```

---

## 5. ACM Certificate (must be in us-east-1 for CloudFront)

```hcl
# terraform/acm.tf
provider "aws" {
  alias  = "us_east_1"
  region = "us-east-1"   # CloudFront requires certs in us-east-1
}

resource "aws_acm_certificate" "cdn" {
  provider          = aws.us_east_1
  domain_name       = "cdn.${var.domain_name}"
  validation_method = "DNS"

  lifecycle { create_before_destroy = true }
}

resource "aws_acm_certificate_validation" "cdn" {
  provider                = aws.us_east_1
  certificate_arn         = aws_acm_certificate.cdn.arn
  validation_record_fqdns = [for dvo in aws_acm_certificate.cdn.domain_validation_options : dvo.resource_record_name]
}
```

---

## 6. S3 Event Notification (trigger Lambda on upload)

```hcl
# terraform/s3_events.tf
resource "aws_s3_bucket_notification" "upload_trigger" {
  bucket = aws_s3_bucket.uploads.id

  lambda_function {
    lambda_function_arn = aws_lambda_function.image_processor.arn
    events              = ["s3:ObjectCreated:*"]
    filter_prefix       = "uploads/"
    filter_suffix       = ".jpg"
  }

  depends_on = [aws_lambda_permission.s3_invoke]
}

resource "aws_lambda_permission" "s3_invoke" {
  statement_id  = "AllowS3Invoke"
  action        = "lambda:InvokeFunction"
  function_name = aws_lambda_function.image_processor.arn
  principal     = "s3.amazonaws.com"
  source_arn    = aws_s3_bucket.uploads.arn
}
```

---

## 7. Outputs

```hcl
output "bucket_name"        { value = aws_s3_bucket.uploads.bucket }
output "bucket_arn"         { value = aws_s3_bucket.uploads.arn }
output "cloudfront_domain"  { value = aws_cloudfront_distribution.cdn.domain_name }
output "cloudfront_id"      { value = aws_cloudfront_distribution.cdn.id }
```

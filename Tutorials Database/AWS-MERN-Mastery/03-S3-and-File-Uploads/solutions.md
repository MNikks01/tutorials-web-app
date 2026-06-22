# Module 03: S3 & File Uploads — Solutions

## Exercise 1 Solution: Secure Bucket Setup

```bash
BUCKET="yourname-mern-uploads-dev"
REGION="us-east-1"

# Create bucket
aws s3api create-bucket --bucket $BUCKET --region $REGION

# Block all public access
aws s3api put-public-access-block --bucket $BUCKET \
  --public-access-block-configuration \
  BlockPublicAcls=true,IgnorePublicAcls=true,BlockPublicPolicy=true,RestrictPublicBuckets=true

# Enable versioning
aws s3api put-bucket-versioning --bucket $BUCKET \
  --versioning-configuration Status=Enabled

# Enable AES-256 encryption
aws s3api put-bucket-encryption --bucket $BUCKET \
  --server-side-encryption-configuration \
  '{"Rules":[{"ApplyServerSideEncryptionByDefault":{"SSEAlgorithm":"AES256"},"BucketKeyEnabled":true}]}'

# Deny non-HTTPS access
aws s3api put-bucket-policy --bucket $BUCKET --policy "{
  \"Statement\":[{
    \"Effect\":\"Deny\",
    \"Principal\":\"*\",
    \"Action\":\"s3:*\",
    \"Resource\":[\"arn:aws:s3:::$BUCKET\",\"arn:aws:s3:::$BUCKET/*\"],
    \"Condition\":{\"Bool\":{\"aws:SecureTransport\":\"false\"}}
  }]
}"

# Lifecycle: abort incomplete multipart after 7 days
aws s3api put-bucket-lifecycle-configuration --bucket $BUCKET \
  --lifecycle-configuration '{
    "Rules":[{
      "ID":"abort-incomplete-multipart",
      "Status":"Enabled",
      "Filter":{"Prefix":""},
      "AbortIncompleteMultipartUpload":{"DaysAfterInitiation":7}
    }]
  }'
```

**Expected output for public access check:**
```json
{
  "PublicAccessBlockConfiguration": {
    "BlockPublicAcls": true,
    "IgnorePublicAcls": true,
    "BlockPublicPolicy": true,
    "RestrictPublicBuckets": true
  }
}
```

---

## Exercise 3 Solution: CORS Configuration

```bash
aws s3api put-bucket-cors --bucket yourname-mern-uploads-dev \
  --cors-configuration '{
    "CORSRules":[{
      "AllowedHeaders":["*"],
      "AllowedMethods":["GET","PUT","POST","DELETE","HEAD"],
      "AllowedOrigins":["http://localhost:3000","https://yourapp.com"],
      "ExposeHeaders":["ETag","Content-Length"],
      "MaxAgeSeconds":3600
    }]
  }'
```

**Why your test upload would fail without CORS:**
The browser sends a preflight `OPTIONS` request to S3. Without CORS rules, S3 responds without `Access-Control-Allow-Origin` and the browser blocks the actual PUT. The file never leaves the browser. This is a browser enforcement — the CLI and curl are not affected because they don't enforce CORS.

---

## Exercise 5 Solution: Lifecycle Rules

```json
{
  "Rules": [
    {
      "ID": "expire-temp-files",
      "Status": "Enabled",
      "Filter": { "Prefix": "temp/" },
      "Expiration": { "Days": 1 }
    },
    {
      "ID": "transition-uploads-to-ia",
      "Status": "Enabled",
      "Filter": { "Prefix": "uploads/" },
      "Transitions": [
        { "Days": 30, "StorageClass": "STANDARD_IA" },
        { "Days": 90, "StorageClass": "GLACIER_IR" }
      ]
    },
    {
      "ID": "abort-incomplete-multipart",
      "Status": "Enabled",
      "Filter": { "Prefix": "" },
      "AbortIncompleteMultipartUpload": { "DaysAfterInitiation": 7 }
    },
    {
      "ID": "clean-delete-markers",
      "Status": "Enabled",
      "Filter": { "Prefix": "" },
      "Expiration": { "ExpiredObjectDeleteMarker": true }
    }
  ]
}
```

---

## Exercise 6 Solution: Avatar Upload with Sharp

```javascript
// routes/users.js (add to existing routes)
const multer = require('multer');
const sharp = require('sharp');
const { S3Client, PutObjectCommand } = require('@aws-sdk/client-s3');

const s3 = new S3Client({ region: process.env.AWS_REGION });
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter: (req, file, cb) => {
    file.mimetype.startsWith('image/') ? cb(null, true) : cb(new Error('Images only'));
  },
});

router.post('/avatar', authenticate, upload.single('avatar'), async (req, res, next) => {
  try {
    if (!req.file) return res.status(400).json({ error: 'No file' });

    // Process: square crop, resize, convert to WebP
    const processed = await sharp(req.file.buffer)
      .resize(200, 200, { fit: 'cover', position: 'center' })
      .webp({ quality: 85 })
      .toBuffer();

    const key = `avatars/${req.user.id}/avatar.webp`;
    await s3.send(new PutObjectCommand({
      Bucket: process.env.UPLOADS_BUCKET,
      Key: key,
      Body: processed,
      ContentType: 'image/webp',
    }));

    const avatarUrl = `https://${process.env.CLOUDFRONT_DOMAIN}/${key}`;
    await User.findByIdAndUpdate(req.user.id, { avatarKey: key });

    res.json({ avatar: avatarUrl });
  } catch (err) {
    next(err);
  }
});
```

**Why `fit: 'cover'` not `fit: 'inside'`:**
- `inside`: preserves aspect ratio, adds white bars if not square
- `cover`: crops to fill the square — correct for profile photos

---

## Exercise 8 Solution: Terraform for S3

```hcl
# terraform/main.tf
terraform {
  required_providers {
    aws = { source = "hashicorp/aws", version = "~> 5.0" }
  }
}

variable "project" { default = "mern-app" }
variable "env"     { default = "dev" }

locals {
  uploads_bucket  = "${var.project}-uploads-${var.env}"
  frontend_bucket = "${var.project}-frontend-${var.env}"
}

# --- Uploads Bucket ---
resource "aws_s3_bucket" "uploads" {
  bucket = local.uploads_bucket
}

resource "aws_s3_bucket_versioning" "uploads" {
  bucket = aws_s3_bucket.uploads.id
  versioning_configuration { status = "Enabled" }
}

resource "aws_s3_bucket_server_side_encryption_configuration" "uploads" {
  bucket = aws_s3_bucket.uploads.id
  rule {
    apply_server_side_encryption_by_default { sse_algorithm = "AES256" }
    bucket_key_enabled = true
  }
}

resource "aws_s3_bucket_public_access_block" "uploads" {
  bucket                  = aws_s3_bucket.uploads.id
  block_public_acls       = true
  ignore_public_acls      = true
  block_public_policy     = true
  restrict_public_buckets = true
}

resource "aws_s3_bucket_lifecycle_configuration" "uploads" {
  bucket = aws_s3_bucket.uploads.id
  rule {
    id     = "transition-and-abort"
    status = "Enabled"
    filter { prefix = "uploads/" }
    transition { days = 30; storage_class = "STANDARD_IA" }
    transition { days = 90; storage_class = "GLACIER_IR" }
    abort_incomplete_multipart_upload { days_after_initiation = 7 }
  }
  rule {
    id     = "expire-temp"
    status = "Enabled"
    filter { prefix = "temp/" }
    expiration { days = 1 }
  }
}

# --- Frontend Bucket ---
resource "aws_s3_bucket" "frontend" {
  bucket = local.frontend_bucket
}

resource "aws_s3_bucket_public_access_block" "frontend" {
  bucket                  = aws_s3_bucket.frontend.id
  block_public_acls       = true
  ignore_public_acls      = true
  block_public_policy     = true
  restrict_public_buckets = true
}

resource "aws_s3_bucket_website_configuration" "frontend" {
  bucket = aws_s3_bucket.frontend.id
  index_document { suffix = "index.html" }
  error_document  { key    = "index.html" }  # SPA routing
}

# --- VPC Endpoint for S3 (free — no NAT Gateway needed for S3) ---
data "aws_vpc" "default" { default = true }

resource "aws_vpc_endpoint" "s3" {
  vpc_id       = data.aws_vpc.default.id
  service_name = "com.amazonaws.${data.aws_region.current.name}.s3"
  vpc_endpoint_type = "Gateway"
}

data "aws_region" "current" {}

# --- Outputs ---
output "uploads_bucket_name" { value = aws_s3_bucket.uploads.id }
output "uploads_bucket_arn"  { value = aws_s3_bucket.uploads.arn }
output "frontend_bucket_name" { value = aws_s3_bucket.frontend.id }
output "frontend_bucket_arn"  { value = aws_s3_bucket.frontend.arn }
```

**Key concepts to understand:**
- `bucket_key_enabled = true` on encryption reduces S3 API calls by 99%, reducing SSE-KMS costs. Even for AES-256 (free), good habit.
- The S3 VPC Gateway endpoint is FREE and routes S3 traffic privately, avoiding NAT Gateway charges ($0.045/GB).
- Frontend bucket blocks public access — CloudFront accesses it via OAC (Origin Access Control), not public URLs.

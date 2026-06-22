# Module 03: S3 & File Uploads — Common Mistakes

## 1. Making S3 Buckets Public

**Mistake:**
```hcl
resource "aws_s3_bucket_public_access_block" "bad" {
  bucket = aws_s3_bucket.uploads.id
  block_public_acls       = false  # ← WRONG
  ignore_public_acls      = false  # ← WRONG
  block_public_policy     = false  # ← WRONG
  restrict_public_buckets = false  # ← WRONG
}
```

**Why dangerous:** Public buckets are indexed by internet scanners within minutes. Sensitive uploads (user documents, invoices, medical records) become public. AWS will email you about "publicly exposed data" and some regulations have mandatory breach reporting.

**Fix:** All four `block_public_*` settings should always be `true`. Use presigned URLs for controlled temporary access.

---

## 2. Forgetting CORS — Upload Fails in Browser but Works in cURL

**Symptom:** `Access-Control-Allow-Origin` header missing on S3 response. Upload works via Postman/cURL (which ignore CORS) but fails in the browser.

**Fix:**
```javascript
// CORS must be configured on the BUCKET, not your API
const command = new PutBucketCorsCommand({
  Bucket: bucket,
  CORSConfiguration: {
    CORSRules: [{
      AllowedHeaders: ['*'],
      AllowedMethods: ['GET', 'PUT', 'POST', 'DELETE', 'HEAD'],
      AllowedOrigins: ['https://myapp.com', 'http://localhost:3000'],
      ExposeHeaders: ['ETag'],
      MaxAgeSeconds: 3600,
    }],
  },
});
```

---

## 3. Using the Same Key for Every Upload — Files Overwrite Each Other

**Mistake:**
```javascript
// Key derived from filename only
const key = `uploads/${req.file.originalname}`;
// Two users upload "photo.jpg" → second upload overwrites first
```

**Fix:**
```javascript
const { v4: uuidv4 } = require('uuid');
const key = `uploads/${userId}/${uuidv4()}-${Date.now()}${path.extname(fileName)}`;
// Guaranteed unique, includes userId for access scoping
```

---

## 4. Not Validating File Type — Accepting Executables

**Mistake:** Only checking file extension, not MIME type.

```javascript
// Easy to bypass: rename malware.exe to malware.jpg
if (!fileName.endsWith('.jpg')) throw new Error('not allowed');
```

**Better — check content-type on presign request:**
```javascript
const ALLOWED_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'application/pdf'];
if (!ALLOWED_TYPES.includes(contentType)) {
  throw new Error(`File type not allowed: ${contentType}`);
}
```

**Best — also validate magic bytes server-side (if using server-side upload):**
```javascript
const { fileTypeFromBuffer } = require('file-type');
const type = await fileTypeFromBuffer(buffer);
if (!ALLOWED_TYPES.includes(type?.mime)) throw new Error('Invalid file');
```

---

## 5. Storing Files Through Your Server Instead of Presigned URLs

**Mistake:**
```javascript
// app.post('/upload', multer().single('file'), async (req, res) => {
//   await s3.putObject({ Body: req.file.buffer, ... });
// });
```

**Problems:**
- All file data passes through your EC2/ECS server
- 1000 simultaneous 10MB uploads = 10GB RAM required
- EC2 bandwidth is limited and costs $0.09/GB
- Server is bottleneck — upload speed capped at server's network

**Fix:** Use presigned URLs. The browser uploads directly to S3. Your server only handles a small JSON request.

---

## 6. Incomplete Multipart Uploads Silently Billing You

**Symptom:** S3 costs are higher than expected, no objects visible.

**Cause:** Failed multipart uploads leave uploaded parts that aren't visible in the console but still cost money.

**Fix:** Add an abort lifecycle rule:
```javascript
{
  ID: 'abort-incomplete-multipart',
  Status: 'Enabled',
  Filter: { Prefix: '' },  // All objects
  AbortIncompleteMultipartUpload: { DaysAfterInitiation: 7 }
}
```

**Check for existing incomplete uploads:**
```bash
aws s3api list-multipart-uploads --bucket my-bucket
```

---

## 7. Using us-east-1 for Everything Including ACM for CloudFront

**Mistake:** Creating ACM certificate in us-east-1a (wrong — there's no such thing) or in eu-west-1 and trying to attach to CloudFront.

**Symptom:** Terraform error: `The specified SSL certificate doesn't exist, isn't valid, or isn't supported.`

**Fix:** ACM certificates for CloudFront MUST be in `us-east-1` regardless of where your other resources are.

```hcl
provider "aws" {
  alias  = "us_east_1"
  region = "us-east-1"
}

resource "aws_acm_certificate" "cloudfront" {
  provider    = aws.us_east_1  # ← Critical
  domain_name = "*.myapp.com"
}
```

---

## 8. Not Setting Cache-Control on Static Assets

**Mistake:** Uploading React build to S3 without cache-control headers. CloudFront defaults to short TTL. Every page load hits the origin.

**Fix:**
```bash
# index.html — never cache (must always be fresh)
aws s3 cp build/index.html s3://my-bucket/ --cache-control "no-cache,no-store"

# Hashed assets — cache forever (hash changes with each build)
aws s3 sync build/static s3://my-bucket/static \
  --cache-control "public,max-age=31536000,immutable"
```

---

## 9. Serving Private Files via Public URL

**Mistake:**
```javascript
// Storing S3 URL directly in DB
const user = await User.create({
  avatar: `https://my-bucket.s3.amazonaws.com/avatars/${userId}.jpg`
});
// If bucket accidentally becomes public, all avatars exposed
// If bucket policy changes, URL breaks
```

**Fix:** Store the S3 key in the DB, generate presigned URLs at access time:
```javascript
// Store only the key
const user = await User.create({ avatarKey: `avatars/${userId}.jpg` });

// Generate URL on demand (1hr expiry)
const avatarUrl = await getSignedUrl(s3, new GetObjectCommand({
  Bucket: process.env.UPLOADS_BUCKET,
  Key: user.avatarKey,
}), { expiresIn: 3600 });
```

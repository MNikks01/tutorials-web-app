# Module 03: S3 & File Uploads — Production Best Practices

## Bucket Configuration Checklist

```bash
BUCKET="my-uploads-bucket"

# 1. Block all public access
aws s3api put-public-access-block --bucket $BUCKET \
  --public-access-block-configuration \
  BlockPublicAcls=true,IgnorePublicAcls=true,BlockPublicPolicy=true,RestrictPublicBuckets=true

# 2. Enable versioning
aws s3api put-bucket-versioning --bucket $BUCKET \
  --versioning-configuration Status=Enabled

# 3. Enable default encryption
aws s3api put-bucket-encryption --bucket $BUCKET \
  --server-side-encryption-configuration \
  '{"Rules":[{"ApplyServerSideEncryptionByDefault":{"SSEAlgorithm":"AES256"},"BucketKeyEnabled":true}]}'

# 4. Enable access logging to audit bucket (store in separate log bucket)
aws s3api put-bucket-logging --bucket $BUCKET --bucket-logging-status \
  '{"LoggingEnabled":{"TargetBucket":"my-access-logs-bucket","TargetPrefix":"s3/"}}'

# 5. Enforce HTTPS only
aws s3api put-bucket-policy --bucket $BUCKET --policy '{
  "Statement":[{
    "Effect":"Deny","Principal":"*","Action":"s3:*",
    "Resource":["arn:aws:s3:::'"$BUCKET"'","arn:aws:s3:::'"$BUCKET"'/*"],
    "Condition":{"Bool":{"aws:SecureTransport":"false"}}
  }]
}'
```

## File Validation — Defense in Depth

```javascript
// validation/fileValidator.js
const { fileTypeFromBuffer } = require('file-type');

// Layer 1: API validates declared content-type (from request body)
// Layer 2: S3 CORS + conditions validate at upload time
// Layer 3: Server-side magic byte check (if server-side upload path)

const ALLOWED = {
  'image/jpeg': { extensions: ['.jpg', '.jpeg'], maxBytes: 10 * 1024 * 1024 },
  'image/png':  { extensions: ['.png'],          maxBytes: 10 * 1024 * 1024 },
  'image/webp': { extensions: ['.webp'],         maxBytes: 5 * 1024 * 1024  },
  'application/pdf': { extensions: ['.pdf'],     maxBytes: 50 * 1024 * 1024 },
};

async function validateFileBuffer(buffer, declaredType) {
  const detected = await fileTypeFromBuffer(buffer);
  if (!detected) throw new Error('Cannot determine file type');
  if (detected.mime !== declaredType) {
    throw new Error(`File content (${detected.mime}) doesn't match declared type (${declaredType})`);
  }
  if (!ALLOWED[declaredType]) {
    throw new Error(`File type not permitted: ${declaredType}`);
  }
}

module.exports = { validateFileBuffer, ALLOWED };
```

## Presigned URL Security Settings

```javascript
// Generate presigned URL with restrictions
const command = new PutObjectCommand({
  Bucket: process.env.UPLOADS_BUCKET,
  Key: key,
  ContentType: contentType,
  ContentLength: fileSize,   // Prevent oversized uploads
  Metadata: {
    userId: userId,
    uploadedAt: new Date().toISOString(),
  },
  // Enforce server-side encryption even for presigned uploads
  ServerSideEncryption: 'AES256',
});

const uploadUrl = await getSignedUrl(s3Client, command, {
  expiresIn: 300,  // 5 minutes — enough for upload, not enough for sharing
});
```

## CDN Cache Strategy

```
File type       | Cache-Control                              | Reason
----------------|--------------------------------------------|---------
index.html      | no-cache, no-store, must-revalidate        | Always fresh
*.js, *.css     | public, max-age=31536000, immutable        | Hashed filenames
images (static) | public, max-age=86400                      | 1 day
user uploads    | private, max-age=3600                      | Via presigned URL
API responses   | no-store                                   | Dynamic data
```

## Cost Controls

```javascript
// Enforce maximum total storage per user (prevent abuse)
async function enforceUserStorageQuota(userId, newFileSize) {
  const QUOTA_BYTES = 1024 * 1024 * 1024; // 1GB per user

  const result = await Upload.aggregate([
    { $match: { userId: mongoose.Types.ObjectId(userId) } },
    { $group: { _id: null, totalBytes: { $sum: '$fileSize' } } },
  ]);

  const usedBytes = result[0]?.totalBytes || 0;

  if (usedBytes + newFileSize > QUOTA_BYTES) {
    throw Object.assign(new Error('Storage quota exceeded'), {
      statusCode: 413,
      used: usedBytes,
      quota: QUOTA_BYTES,
    });
  }
}
```

## Production Checklist

- [ ] Block Public Access enabled on all buckets (all 4 settings = true)
- [ ] HTTPS-only bucket policy in place
- [ ] Default AES-256 encryption enabled
- [ ] Versioning enabled on upload bucket
- [ ] Lifecycle rules configured (temp/ expiry, transition to IA, abort incomplete multipart)
- [ ] CORS configured to your specific origins (not `*`)
- [ ] Access logging enabled, logs stored in separate bucket
- [ ] IAM role has minimal S3 permissions (no `s3:*`, only specific actions on specific paths)
- [ ] File type and size validated before presigned URL issued
- [ ] Per-user storage quota enforced
- [ ] CloudWatch alarm for 4xx errors on S3 (bucket policy issues)
- [ ] CloudWatch alarm for unusual S3 data egress (data exfiltration detection)
- [ ] S3 keys in DB (never full URLs) — URLs generated on demand
- [ ] Incomplete multipart lifecycle rule in place

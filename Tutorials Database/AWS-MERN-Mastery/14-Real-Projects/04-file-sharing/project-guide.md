# Project 04: VaultDrive — Secure File Sharing Platform

Dropbox-like file sharing with expiring share links, folder structure, and virus scanning.

## What You'll Build

- Upload files up to 5GB (multipart S3 upload)
- Organize into folders
- Generate expiring share links (presigned URLs or DynamoDB-backed tokens)
- Optional: Lambda virus scanning on upload via S3 event trigger
- Usage quotas per user (plan-based)

## AWS Services

| Service | Purpose |
|---------|---------|
| S3 | File storage (user-isolated prefixes) |
| CloudFront | File download CDN |
| DynamoDB | File metadata, share links, quotas |
| Lambda | Post-upload processing (virus scan trigger, thumbnail generation) |
| Cognito | Auth |
| SQS | Async scan/process queue |
| Secrets Manager | ClamAV API key, other secrets |

## Key Pattern: User-Isolated S3 Storage

```javascript
// Files stored under user-specific prefix
// Prevents path traversal and cross-user access

const getS3Key = (userId, folderId, fileName) =>
  `users/${userId}/${folderId}/${Date.now()}-${fileName}`;

// Bucket policy + IAM: only allow the user's prefix
// (enforced at API layer since users go through your API, not S3 directly)

async function getUserFiles(userId, folderId) {
  const { Contents } = await s3.send(new ListObjectsV2Command({
    Bucket: process.env.FILES_BUCKET,
    Prefix: `users/${userId}/${folderId}/`,
  }));
  return Contents;
}
```

## Expiring Share Links

Two approaches:

**Approach 1: S3 Presigned URL** (simple, no DB)
```javascript
// Create a presigned download URL valid for N hours
const shareUrl = await getSignedUrl(s3Client, new GetObjectCommand({
  Bucket: process.env.FILES_BUCKET,
  Key: fileKey,
}), { expiresIn: 24 * 60 * 60 }); // 24 hours
```

**Approach 2: DynamoDB-backed token** (revocable, trackable)
```javascript
// Store share token in DynamoDB with TTL
await ddb.send(new PutCommand({
  TableName: 'vault-shares',
  Item: {
    shareToken: crypto.randomUUID(),
    fileKey,
    ownerId: req.user.id,
    permissions: ['download'],
    accessCount: 0,
    maxAccess: 10,  // Limit to 10 downloads
    expiresAt: Math.floor(Date.now()/1000) + 86400, // 24h TTL
    ttl: Math.floor(Date.now()/1000) + 86400,
  }
}));

// On share link access:
// 1. Look up token in DynamoDB
// 2. Check expiry and accessCount
// 3. Increment accessCount (conditional expression to prevent race)
// 4. Generate temporary S3 presigned URL (1 minute expiry)
// 5. Redirect to presigned URL
```

## Lambda: Post-Upload Virus Scanning

```javascript
// Triggered by S3 event on new object upload
// Uses ClamAV via a Lambda Layer

exports.handler = async (event) => {
  for (const record of event.Records) {
    const bucket = record.s3.bucket.name;
    const key = decodeURIComponent(record.s3.object.key);

    // Download file to /tmp (Lambda has 512MB-10GB ephemeral storage)
    const obj = await s3.send(new GetObjectCommand({ Bucket: bucket, Key: key }));
    const filePath = `/tmp/${path.basename(key)}`;
    await pipeline(obj.Body, fs.createWriteStream(filePath));

    // Scan with ClamAV
    const scanResult = await clamScan.scanFile(filePath);

    if (scanResult.isInfected) {
      // Delete file, mark as infected in DynamoDB, notify user
      await s3.send(new DeleteObjectCommand({ Bucket: bucket, Key: key }));
      await ddb.send(new UpdateCommand({
        TableName: 'vault-files',
        Key: { fileKey: key },
        UpdateExpression: 'SET #status = :infected',
        ExpressionAttributeNames: { '#status': 'status' },
        ExpressionAttributeValues: { ':infected': 'infected' },
      }));
    } else {
      // Mark as clean, allow downloads
      await ddb.send(new UpdateCommand({
        TableName: 'vault-files',
        Key: { fileKey: key },
        UpdateExpression: 'SET #status = :clean',
        ExpressionAttributeNames: { '#status': 'status' },
        ExpressionAttributeValues: { ':clean': 'available' },
      }));
    }
  }
};
```

## Storage Quota Enforcement

```javascript
// Before allowing upload, check user's quota
async function checkAndReserveQuota(userId, fileSize) {
  const PLAN_QUOTAS = { free: 1073741824, pro: 53687091200 }; // 1GB, 50GB

  // Get current usage from DynamoDB
  const { Item } = await ddb.send(new GetCommand({
    TableName: 'vault-quotas',
    Key: { userId },
  }));

  const usage = Item?.usedBytes || 0;
  const quota = PLAN_QUOTAS[Item?.plan || 'free'];

  if (usage + fileSize > quota) {
    throw new Error(`Storage quota exceeded. Used: ${formatBytes(usage)} / ${formatBytes(quota)}`);
  }

  // Atomic increment (prevents concurrent uploads from exceeding quota)
  await ddb.send(new UpdateCommand({
    TableName: 'vault-quotas',
    Key: { userId },
    UpdateExpression: 'ADD usedBytes :size',
    ConditionExpression: 'usedBytes + :size <= :quota',
    ExpressionAttributeValues: { ':size': fileSize, ':quota': quota },
  }));
}
```

## Production Checklist

- [ ] File type validation (check magic bytes, not just extension)
- [ ] Max file size enforced both in Node.js middleware and S3 bucket policy
- [ ] Virus scanning before files are accessible
- [ ] Share links are revocable (DynamoDB token approach)
- [ ] Storage quota enforced atomically (DynamoDB conditional write)
- [ ] Files deleted from S3 when user deletes account (cascade)
- [ ] Large file uploads use multipart (`@aws-sdk/lib-storage` Upload class)
- [ ] CloudFront in front of S3 for downloads (never expose S3 directly)

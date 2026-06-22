/**
 * S3 Service — All S3 operations for a MERN app
 * Module 03: S3 & File Uploads
 *
 * Uses AWS SDK v3 (modular — import only what you need)
 * IAM Role on EC2/Lambda provides credentials automatically
 */

const {
  S3Client,
  PutObjectCommand,
  GetObjectCommand,
  DeleteObjectCommand,
  DeleteObjectsCommand,
  ListObjectsV2Command,
  HeadObjectCommand,
  CopyObjectCommand,
  CreateMultipartUploadCommand,
  UploadPartCommand,
  CompleteMultipartUploadCommand,
  AbortMultipartUploadCommand,
} = require('@aws-sdk/client-s3');

const { getSignedUrl } = require('@aws-sdk/s3-request-presigner');
const { Upload } = require('@aws-sdk/lib-storage'); // For multipart uploads
const path = require('path');
const crypto = require('crypto');

// ============================================================
// Configuration
// ============================================================

const REGION = process.env.AWS_REGION || 'us-east-1';
const BUCKET_NAME = process.env.S3_BUCKET_NAME || 'my-mern-uploads';

// S3Client automatically uses IAM Role credentials when on EC2/Lambda
const s3Client = new S3Client({ region: REGION });

// Allowed file types per category
const ALLOWED_TYPES = {
  image: ['image/jpeg', 'image/png', 'image/gif', 'image/webp'],
  document: ['application/pdf', 'application/msword',
             'application/vnd.openxmlformats-officedocument.wordprocessingml.document'],
  video: ['video/mp4', 'video/quicktime', 'video/x-mavi'],
};

const MAX_FILE_SIZES = {
  image: 5 * 1024 * 1024,       // 5 MB
  document: 20 * 1024 * 1024,   // 20 MB
  video: 500 * 1024 * 1024,     // 500 MB
};

// ============================================================
// Helper: Generate unique file key
// ============================================================

function generateFileKey(userId, category, originalFilename) {
  const ext = path.extname(originalFilename).toLowerCase();
  const uniqueId = crypto.randomBytes(16).toString('hex');
  const date = new Date().toISOString().split('T')[0]; // 2025-01-15
  return `${category}/${userId}/${date}/${uniqueId}${ext}`;
}

// ============================================================
// 1. Generate Presigned Upload URL
// ============================================================

/**
 * Generate a presigned URL for direct client-side upload to S3.
 * The browser uploads directly to S3 — your server never touches the file.
 *
 * Flow:
 *   Client → POST /api/uploads/presign → Server → returns presigned URL
 *   Client → PUT presignedUrl (with file) → S3 directly
 */
async function getPresignedUploadUrl({
  userId,
  filename,
  contentType,
  category = 'uploads',
  expiresInSeconds = 3600, // 1 hour
}) {
  // Validate content type
  const allowed = ALLOWED_TYPES[category] || ALLOWED_TYPES.image;
  if (!allowed.includes(contentType)) {
    throw new Error(`File type ${contentType} not allowed for category ${category}`);
  }

  const key = generateFileKey(userId, category, filename);

  const command = new PutObjectCommand({
    Bucket: BUCKET_NAME,
    Key: key,
    ContentType: contentType,
    // Metadata stored with the object
    Metadata: {
      userId: String(userId),
      originalName: encodeURIComponent(filename),
      uploadedAt: new Date().toISOString(),
    },
  });

  const presignedUrl = await getSignedUrl(s3Client, command, {
    expiresIn: expiresInSeconds,
  });

  return {
    presignedUrl,
    key,
    bucket: BUCKET_NAME,
    expiresAt: new Date(Date.now() + expiresInSeconds * 1000).toISOString(),
    publicUrl: getPublicUrl(key), // Only works for public buckets or CloudFront
  };
}

// ============================================================
// 2. Generate Presigned Download URL
// ============================================================

/**
 * Generate a temporary URL to download a private S3 object.
 * Use this when bucket is private (recommended) and you need to
 * share a file with a specific user temporarily.
 */
async function getPresignedDownloadUrl(key, expiresInSeconds = 900) {
  const command = new GetObjectCommand({
    Bucket: BUCKET_NAME,
    Key: key,
  });

  return getSignedUrl(s3Client, command, { expiresIn: expiresInSeconds });
}

// ============================================================
// 3. Server-Side Upload (for small files)
// ============================================================

/**
 * Upload a file from your Node.js server to S3.
 * Use this when you need to process the file server-side first.
 */
async function uploadFile({
  userId,
  buffer,
  filename,
  contentType,
  category = 'uploads',
}) {
  const key = generateFileKey(userId, category, filename);

  const command = new PutObjectCommand({
    Bucket: BUCKET_NAME,
    Key: key,
    Body: buffer,
    ContentType: contentType,
    Metadata: {
      userId: String(userId),
      originalName: encodeURIComponent(filename),
      uploadedAt: new Date().toISOString(),
    },
    ServerSideEncryption: 'AES256', // Encrypt at rest
  });

  await s3Client.send(command);

  return {
    key,
    url: getPublicUrl(key),
    size: buffer.length,
  };
}

// ============================================================
// 4. Large File Upload (Multipart — for files > 100 MB)
// ============================================================

/**
 * Upload large files using S3 multipart upload.
 * Automatically handles chunking and parallel uploads.
 * @param {Readable} stream - Node.js readable stream
 */
async function uploadLargeFile({
  userId,
  stream,
  filename,
  contentType,
  category = 'videos',
  onProgress = null,
}) {
  const key = generateFileKey(userId, category, filename);

  // @aws-sdk/lib-storage handles multipart automatically
  const upload = new Upload({
    client: s3Client,
    params: {
      Bucket: BUCKET_NAME,
      Key: key,
      Body: stream,
      ContentType: contentType,
      ServerSideEncryption: 'AES256',
    },
    queueSize: 4,       // Upload 4 parts in parallel
    partSize: 10 * 1024 * 1024, // 10 MB per part
    leavePartsOnError: false,
  });

  if (onProgress) {
    upload.on('httpUploadProgress', (progress) => {
      const percent = Math.round((progress.loaded / progress.total) * 100);
      onProgress(percent, progress);
    });
  }

  const result = await upload.done();
  return { key, location: result.Location };
}

// ============================================================
// 5. Delete Object
// ============================================================

async function deleteFile(key) {
  const command = new DeleteObjectCommand({
    Bucket: BUCKET_NAME,
    Key: key,
  });
  await s3Client.send(command);
  return { deleted: key };
}

// ============================================================
// 6. Delete Multiple Objects (batch)
// ============================================================

async function deleteFiles(keys) {
  if (!keys.length) return;

  const command = new DeleteObjectsCommand({
    Bucket: BUCKET_NAME,
    Delete: {
      Objects: keys.map(key => ({ Key: key })),
      Quiet: false,
    },
  });

  const result = await s3Client.send(command);
  return {
    deleted: result.Deleted?.map(d => d.Key) || [],
    errors: result.Errors || [],
  };
}

// ============================================================
// 7. List Objects (with pagination)
// ============================================================

async function listUserFiles(userId, category = '', continuationToken = null) {
  const prefix = category
    ? `${category}/${userId}/`
    : `uploads/${userId}/`;

  const command = new ListObjectsV2Command({
    Bucket: BUCKET_NAME,
    Prefix: prefix,
    MaxKeys: 100,
    ContinuationToken: continuationToken,
  });

  const result = await s3Client.send(command);

  return {
    files: result.Contents?.map(obj => ({
      key: obj.Key,
      size: obj.Size,
      lastModified: obj.LastModified,
      url: getPublicUrl(obj.Key),
    })) || [],
    nextContinuationToken: result.NextContinuationToken,
    isTruncated: result.IsTruncated,
  };
}

// ============================================================
// 8. Check if Object Exists
// ============================================================

async function fileExists(key) {
  try {
    const command = new HeadObjectCommand({
      Bucket: BUCKET_NAME,
      Key: key,
    });
    const result = await s3Client.send(command);
    return {
      exists: true,
      size: result.ContentLength,
      contentType: result.ContentType,
      lastModified: result.LastModified,
    };
  } catch (err) {
    if (err.name === 'NotFound' || err.$metadata?.httpStatusCode === 404) {
      return { exists: false };
    }
    throw err;
  }
}

// ============================================================
// 9. Copy Object (e.g., move from temp to permanent location)
// ============================================================

async function copyFile(sourceKey, destinationKey) {
  const command = new CopyObjectCommand({
    Bucket: BUCKET_NAME,
    CopySource: `${BUCKET_NAME}/${sourceKey}`,
    Key: destinationKey,
    ServerSideEncryption: 'AES256',
  });

  await s3Client.send(command);
  return { source: sourceKey, destination: destinationKey };
}

// ============================================================
// Helper: Get URL for object
// ============================================================

function getPublicUrl(key) {
  // If using CloudFront (recommended — see Module 04):
  if (process.env.CLOUDFRONT_DOMAIN) {
    return `https://${process.env.CLOUDFRONT_DOMAIN}/${key}`;
  }
  // S3 URL (only works if bucket is public — not recommended):
  return `https://${BUCKET_NAME}.s3.${REGION}.amazonaws.com/${key}`;
}

// ============================================================
// Express Route Integration Example
// ============================================================

/**
 * Usage in your routes:
 *
 * const multer = require('multer');
 * const { uploadFile, getPresignedUploadUrl } = require('../services/s3Service');
 *
 * // Option 1: Presigned URL (recommended)
 * router.post('/presign', authenticate, async (req, res) => {
 *   const { filename, contentType, category } = req.body;
 *   const result = await getPresignedUploadUrl({
 *     userId: req.userId,
 *     filename,
 *     contentType,
 *     category,
 *   });
 *   res.json(result);
 * });
 *
 * // Option 2: Server-side upload with multer
 * const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 5 * 1024 * 1024 } });
 * router.post('/upload', authenticate, upload.single('file'), async (req, res) => {
 *   const result = await uploadFile({
 *     userId: req.userId,
 *     buffer: req.file.buffer,
 *     filename: req.file.originalname,
 *     contentType: req.file.mimetype,
 *   });
 *   res.json(result);
 * });
 */

module.exports = {
  getPresignedUploadUrl,
  getPresignedDownloadUrl,
  uploadFile,
  uploadLargeFile,
  deleteFile,
  deleteFiles,
  listUserFiles,
  fileExists,
  copyFile,
  getPublicUrl,
};

# Module 03: S3 & File Uploads — Node.js Examples

## 1. Complete Upload Routes

```javascript
// routes/uploads.js
const express = require('express');
const router = express.Router();
const uploadsController = require('../controllers/uploadsController');
const { authenticate } = require('../middleware/authenticate');

router.post('/presign',  authenticate, uploadsController.getPresignedUploadUrl);
router.post('/confirm',  authenticate, uploadsController.confirmUpload);
router.get('/my-files',  authenticate, uploadsController.listMyFiles);
router.delete('/:fileId', authenticate, uploadsController.deleteFile);

module.exports = router;
```

## 2. Uploads Controller

```javascript
// controllers/uploadsController.js
const s3Service = require('../services/s3Service');
const Upload = require('../models/Upload');
const path = require('path');
const { v4: uuidv4 } = require('uuid');

const ALLOWED_TYPES = {
  'image/jpeg': '.jpg',
  'image/png': '.png',
  'image/webp': '.webp',
  'image/gif': '.gif',
  'application/pdf': '.pdf',
  'video/mp4': '.mp4',
  'application/zip': '.zip',
};

const MAX_FILE_SIZES = {
  'image/jpeg': 10 * 1024 * 1024,   // 10MB
  'image/png':  10 * 1024 * 1024,
  'image/webp':  5 * 1024 * 1024,
  'application/pdf': 50 * 1024 * 1024, // 50MB
  'video/mp4': 500 * 1024 * 1024,    // 500MB
  'application/zip': 100 * 1024 * 1024,
};

exports.getPresignedUploadUrl = async (req, res, next) => {
  try {
    const { fileName, contentType, fileSize, folder = 'general' } = req.body;

    if (!fileName || !contentType || !fileSize) {
      return res.status(400).json({ error: 'fileName, contentType, and fileSize are required' });
    }

    if (!ALLOWED_TYPES[contentType]) {
      return res.status(400).json({
        error: `File type not allowed: ${contentType}`,
        allowed: Object.keys(ALLOWED_TYPES),
      });
    }

    const maxSize = MAX_FILE_SIZES[contentType];
    if (fileSize > maxSize) {
      return res.status(400).json({
        error: `File too large. Max size for ${contentType}: ${Math.round(maxSize / 1024 / 1024)}MB`,
      });
    }

    const ext = ALLOWED_TYPES[contentType];
    const key = `${folder}/${req.user.id}/${uuidv4()}${ext}`;

    const { uploadUrl, publicUrl } = await s3Service.getPresignedUploadUrl({
      key,
      contentType,
      fileSize,
      userId: req.user.id,
    });

    res.json({ uploadUrl, key, publicUrl });
  } catch (error) {
    next(error);
  }
};

exports.confirmUpload = async (req, res, next) => {
  try {
    const { key, fileName, fileSize } = req.body;

    // Verify the object was actually uploaded
    const exists = await s3Service.fileExists(key);
    if (!exists) {
      return res.status(400).json({ error: 'File not found in S3 — upload may have failed' });
    }

    const upload = await Upload.create({
      userId: req.user.id,
      s3Key: key,
      originalName: path.basename(fileName),
      fileSize,
      publicUrl: s3Service.getPublicUrl(key),
    });

    res.status(201).json({ file: upload });
  } catch (error) {
    next(error);
  }
};

exports.listMyFiles = async (req, res, next) => {
  try {
    const page = parseInt(req.query.page) || 1;
    const limit = Math.min(parseInt(req.query.limit) || 20, 100);

    const [files, total] = await Promise.all([
      Upload.find({ userId: req.user.id })
        .sort({ createdAt: -1 })
        .skip((page - 1) * limit)
        .limit(limit),
      Upload.countDocuments({ userId: req.user.id }),
    ]);

    // Generate fresh presigned download URLs
    const filesWithUrls = await Promise.all(
      files.map(async (file) => ({
        ...file.toJSON(),
        downloadUrl: await s3Service.getPresignedDownloadUrl(file.s3Key, 3600),
      }))
    );

    res.json({
      files: filesWithUrls,
      pagination: { page, limit, total, pages: Math.ceil(total / limit) },
    });
  } catch (error) {
    next(error);
  }
};

exports.deleteFile = async (req, res, next) => {
  try {
    const upload = await Upload.findOne({
      _id: req.params.fileId,
      userId: req.user.id,  // Users can only delete their own files
    });

    if (!upload) {
      return res.status(404).json({ error: 'File not found' });
    }

    // Delete from S3 and DB atomically
    await Promise.all([
      s3Service.deleteFile(upload.s3Key),
      Upload.deleteOne({ _id: upload._id }),
    ]);

    res.json({ message: 'File deleted' });
  } catch (error) {
    next(error);
  }
};
```

## 3. Upload Mongoose Model

```javascript
// models/Upload.js
const mongoose = require('mongoose');

const uploadSchema = new mongoose.Schema({
  userId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true,
    index: true,
  },
  s3Key: {
    type: String,
    required: true,
    unique: true,
  },
  originalName: {
    type: String,
    required: true,
    trim: true,
  },
  fileSize: {
    type: Number,
    required: true,
  },
  contentType: String,
  publicUrl: String,
  metadata: {
    type: Map,
    of: String,
    default: {},
  },
}, {
  timestamps: true,
});

uploadSchema.index({ userId: 1, createdAt: -1 });
uploadSchema.index({ s3Key: 1 });

const Upload = mongoose.model('Upload', uploadSchema);
module.exports = Upload;
```

## 4. Image Processing with Sharp Before Upload

```javascript
// services/imageProcessor.js
// npm install sharp
const sharp = require('sharp');

async function processImage(buffer, options = {}) {
  const {
    maxWidth = 1920,
    maxHeight = 1080,
    quality = 85,
    format = 'webp',  // Always convert to WebP for best compression
  } = options;

  const processed = await sharp(buffer)
    .resize(maxWidth, maxHeight, {
      fit: 'inside',        // Maintain aspect ratio
      withoutEnlargement: true, // Don't upscale small images
    })
    .webp({ quality })
    .toBuffer();

  const metadata = await sharp(buffer).metadata();

  return {
    buffer: processed,
    originalSize: buffer.length,
    processedSize: processed.length,
    savings: `${Math.round((1 - processed.length / buffer.length) * 100)}%`,
    dimensions: { width: metadata.width, height: metadata.height },
    contentType: 'image/webp',
  };
}

// Generate multiple sizes for responsive images
async function generateImageSizes(buffer, sizes = [320, 640, 1280]) {
  const results = await Promise.all(
    sizes.map(async (width) => ({
      width,
      buffer: await sharp(buffer)
        .resize(width, null, { fit: 'inside', withoutEnlargement: true })
        .webp({ quality: 80 })
        .toBuffer(),
    }))
  );
  return results;
}

module.exports = { processImage, generateImageSizes };
```

## 5. Avatar Upload with Processing

```javascript
// controllers/avatarController.js
// Server-side upload (small files like avatars)
const multer = require('multer');
const { processImage } = require('../services/imageProcessor');
const s3Service = require('../services/s3Service');
const User = require('../models/User');

// Multer: accept only images, max 5MB, memory storage
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter: (req, file, cb) => {
    if (file.mimetype.startsWith('image/')) {
      cb(null, true);
    } else {
      cb(new Error('Only image files are allowed'), false);
    }
  },
});

exports.uploadMiddleware = upload.single('avatar');

exports.uploadAvatar = async (req, res, next) => {
  try {
    if (!req.file) {
      return res.status(400).json({ error: 'No file uploaded' });
    }

    // Process: resize to 200x200 square, convert to WebP
    const { buffer, contentType } = await processImage(req.file.buffer, {
      maxWidth: 200,
      maxHeight: 200,
      quality: 90,
    });

    // Delete old avatar if exists
    if (req.user.avatar) {
      const oldKey = req.user.avatar.split('/').slice(-3).join('/');
      await s3Service.deleteFile(oldKey).catch(() => {}); // Non-fatal
    }

    // Upload to S3
    const key = `avatars/${req.user.id}/avatar.webp`;
    await s3Service.uploadFile(buffer, key, contentType);

    const publicUrl = s3Service.getPublicUrl(key);

    await User.findByIdAndUpdate(req.user.id, { avatar: publicUrl });

    res.json({ avatar: publicUrl });
  } catch (error) {
    next(error);
  }
};

// Route setup:
// router.post('/avatar', authenticate, avatarController.uploadMiddleware, avatarController.uploadAvatar);
```

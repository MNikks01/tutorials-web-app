// src/routes/upload.js
// Image upload to S3 with sharp resizing
import express from 'express';
import multer from 'multer';
import sharp from 'sharp';
import { S3Client, PutObjectCommand } from '@aws-sdk/client-s3';
import { requireAuth } from '../middleware/auth.js';
import { randomUUID } from 'crypto';

export const uploadRouter = express.Router();

const s3 = new S3Client({ region: process.env.AWS_REGION });
const BUCKET = process.env.S3_BUCKET;
const CDN = process.env.CDN_DOMAIN;

// Multer: store in memory (we'll process with sharp before S3)
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 10 * 1024 * 1024 },    // 10MB max
  fileFilter: (req, file, cb) => {
    const allowed = ['image/jpeg', 'image/png', 'image/webp'];
    cb(null, allowed.includes(file.mimetype));
  },
});

// POST /api/upload/image
uploadRouter.post('/image', requireAuth, upload.single('image'), async (req, res, next) => {
  try {
    if (!req.file) return res.status(400).json({ error: 'No image provided' });

    const key = `blog/images/${randomUUID()}.webp`;

    // Resize and convert to WebP
    const processed = await sharp(req.file.buffer)
      .resize(1200, 630, { fit: 'cover', withoutEnlargement: true })
      .webp({ quality: 85 })
      .toBuffer();

    await s3.send(new PutObjectCommand({
      Bucket:      BUCKET,
      Key:         key,
      Body:        processed,
      ContentType: 'image/webp',
      CacheControl: 'public, max-age=31536000',   // 1 year (images are immutable by key)
    }));

    res.json({
      key,
      url: `https://${CDN}/${key}`,
    });
  } catch (err) { next(err); }
});

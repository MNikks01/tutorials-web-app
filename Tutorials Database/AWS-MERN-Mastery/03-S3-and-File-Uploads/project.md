# Module 03 Project: File Management System

## Overview

Build a production-ready file management system with direct-to-S3 uploads via presigned URLs, image processing, drag-and-drop React UI, per-user quotas, and lifecycle-managed storage.

**Stack:** Express + Mongoose + React + S3 + CloudFront + Sharp

---

## Features to Build

### Backend
- `POST /api/uploads/presign` — validate file type/size, generate presigned PUT URL
- `POST /api/uploads/confirm` — HeadObject verify + save to DB
- `GET /api/uploads/my-files` — paginated list with fresh presigned download URLs
- `DELETE /api/uploads/:id` — delete from S3 + DB
- `POST /api/users/avatar` — multer + sharp (resize to 200×200 WebP) + S3 direct upload
- Per-user 1GB storage quota enforced before presign

### Frontend
- Drag-and-drop upload zone with image preview
- Upload progress bar (XHR onUploadProgress)
- File list with inline image thumbnails and download button
- Avatar upload widget (click-to-change on profile)
- Storage usage indicator (used / quota)

### Infrastructure (Terraform)
- S3 upload bucket (versioning, AES-256, block public access, lifecycle rules)
- S3 frontend bucket (for React build)
- S3 VPC endpoint (save NAT Gateway costs)
- CloudFront distribution with OAC pointing to both buckets

---

## Project Structure

```
file-manager/
├── backend/
│   ├── server.js
│   ├── routes/
│   │   ├── uploads.js
│   │   └── users.js
│   ├── controllers/
│   │   ├── uploadsController.js
│   │   └── avatarController.js
│   ├── models/
│   │   ├── User.js
│   │   └── Upload.js
│   ├── services/
│   │   └── s3Service.js
│   └── middleware/
│       └── authenticate.js
├── frontend/
│   └── src/
│       ├── hooks/useFileUpload.js
│       ├── components/
│       │   ├── FileUploadZone.jsx
│       │   ├── FileList.jsx
│       │   └── AvatarUpload.jsx
│       └── pages/FilesPage.jsx
└── terraform/
    ├── main.tf
    └── outputs.tf
```

---

## Implementation Steps

### Step 1: S3 Setup

```bash
# Create bucket
BUCKET="mern-file-manager-dev"
aws s3api create-bucket --bucket $BUCKET --region us-east-1

# Security config
aws s3api put-public-access-block --bucket $BUCKET \
  --public-access-block-configuration BlockPublicAcls=true,IgnorePublicAcls=true,BlockPublicPolicy=true,RestrictPublicBuckets=true

aws s3api put-bucket-encryption --bucket $BUCKET \
  --server-side-encryption-configuration \
  '{"Rules":[{"ApplyServerSideEncryptionByDefault":{"SSEAlgorithm":"AES256"},"BucketKeyEnabled":true}]}'

aws s3api put-bucket-cors --bucket $BUCKET --cors-configuration '{
  "CORSRules":[{
    "AllowedHeaders":["*"],
    "AllowedMethods":["GET","PUT","POST","DELETE","HEAD"],
    "AllowedOrigins":["http://localhost:3000"],
    "ExposeHeaders":["ETag"],
    "MaxAgeSeconds":3600
  }]
}'
```

### Step 2: Backend Configuration

```javascript
// .env
UPLOADS_BUCKET=mern-file-manager-dev
CLOUDFRONT_DOMAIN=d1234567890.cloudfront.net
AWS_REGION=us-east-1
MONGODB_URI=mongodb+srv://...
JWT_SECRET=your-secret
MAX_FILE_SIZE_MB=50
STORAGE_QUOTA_GB=1
```

### Step 3: Upload Model

```javascript
// models/Upload.js
const mongoose = require('mongoose');

const uploadSchema = new mongoose.Schema({
  userId:       { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  s3Key:        { type: String, required: true, unique: true },
  originalName: { type: String, required: true, trim: true },
  fileSize:     { type: Number, required: true },
  contentType:  { type: String },
  folder:       { type: String, default: 'general' },
}, { timestamps: true });

uploadSchema.index({ userId: 1, createdAt: -1 });

// Virtual: publicUrl via CloudFront
uploadSchema.virtual('cdnUrl').get(function() {
  return `https://${process.env.CLOUDFRONT_DOMAIN}/${this.s3Key}`;
});

module.exports = mongoose.model('Upload', uploadSchema);
```

### Step 4: Storage Quota Middleware

```javascript
// middleware/checkQuota.js
const Upload = require('../models/Upload');

const QUOTA_BYTES = parseInt(process.env.STORAGE_QUOTA_GB || 1) * 1024 * 1024 * 1024;

module.exports = async function checkQuota(req, res, next) {
  const { fileSize } = req.body;
  
  const result = await Upload.aggregate([
    { $match: { userId: req.user._id } },
    { $group: { _id: null, total: { $sum: '$fileSize' } } },
  ]);
  
  const used = result[0]?.total || 0;
  
  if (used + fileSize > QUOTA_BYTES) {
    return res.status(413).json({
      error: 'Storage quota exceeded',
      used,
      quota: QUOTA_BYTES,
      available: QUOTA_BYTES - used,
    });
  }
  
  next();
};
```

### Step 5: Files Page (React)

```jsx
// src/pages/FilesPage.jsx
import { useState } from 'react';
import FileUploadZone from '../components/FileUploadZone';
import FileList from '../components/FileList';

export default function FilesPage() {
  const [refreshKey, setRefreshKey] = useState(0);

  return (
    <div className="max-w-3xl mx-auto p-6 space-y-8">
      <h1 className="text-2xl font-bold text-gray-800">My Files</h1>
      
      <FileUploadZone
        folder="documents"
        onUploaded={() => setRefreshKey(k => k + 1)}
      />
      
      <div>
        <h2 className="text-lg font-semibold text-gray-700 mb-3">Uploaded Files</h2>
        <FileList refreshTrigger={refreshKey} />
      </div>
    </div>
  );
}
```

---

## Acceptance Criteria

- [ ] User can upload a JPEG/PNG/PDF up to 50MB via drag-and-drop
- [ ] Upload goes directly browser → S3 (not through your server)
- [ ] Upload progress is shown as a percentage
- [ ] File appears in "My Files" list immediately after confirmation
- [ ] Clicking "Download" generates a fresh presigned URL and triggers download
- [ ] Clicking "Delete" removes from both S3 and MongoDB
- [ ] User cannot upload if they are over 1GB quota
- [ ] Avatar upload resizes to 200×200 WebP and shows immediately
- [ ] Attempting to upload .exe or .js fails with a meaningful error
- [ ] S3 bucket passes the security checklist: no public access, HTTPS-only, encrypted

## Stretch Goals

- [ ] Show a storage usage bar (used / quota)
- [ ] Multiple file uploads in one drag-and-drop
- [ ] Image thumbnails in the file list
- [ ] Folder organization (dropdown to choose folder on upload)
- [ ] Multipart upload for files over 100MB

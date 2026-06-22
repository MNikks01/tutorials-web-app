# Module 04: CloudFront — React Integration

## 1. Environment Configuration

```bash
# .env.development
REACT_APP_API_URL=http://localhost:5000
REACT_APP_CDN_URL=http://localhost:5000/static

# .env.production
REACT_APP_API_URL=https://api.myapp.com
REACT_APP_CDN_URL=https://d1234abcd.cloudfront.net
```

## 2. CDN Asset URL Helper

```javascript
// src/utils/cdn.js

/**
 * Generate the correct URL for an S3-backed asset.
 * In development: returns the API URL for locally-served assets.
 * In production: returns the CloudFront CDN URL.
 *
 * Always use this instead of hardcoding URLs.
 */
export function getCdnUrl(s3Key) {
  if (!s3Key) return null;
  const base = process.env.REACT_APP_CDN_URL;
  return `${base}/${s3Key.replace(/^\//, '')}`;
}

/**
 * Get user avatar URL, falling back to a generated avatar if none set.
 */
export function getAvatarUrl(user) {
  if (user?.avatarKey) return getCdnUrl(user.avatarKey);
  const name = encodeURIComponent(user?.name || 'User');
  return `https://ui-avatars.com/api/?name=${name}&background=random&size=200`;
}
```

## 3. React Image Component with CDN

```jsx
// src/components/CdnImage.jsx
import { useState } from 'react';
import { getCdnUrl } from '../utils/cdn';

/**
 * Image component that:
 * - Constructs the CloudFront URL from an S3 key
 * - Shows a loading skeleton while the image loads
 * - Falls back to a placeholder on error
 */
export default function CdnImage({ s3Key, alt, className = '', fallback = null }) {
  const [loaded, setLoaded] = useState(false);
  const [errored, setErrored] = useState(false);

  const src = getCdnUrl(s3Key);

  if (!src || errored) {
    return fallback || (
      <div className={`bg-gray-100 flex items-center justify-center ${className}`}>
        <span className="text-gray-400 text-xs">No image</span>
      </div>
    );
  }

  return (
    <div className={`relative ${className}`}>
      {!loaded && (
        <div className="absolute inset-0 bg-gray-200 animate-pulse rounded" />
      )}
      <img
        src={src}
        alt={alt}
        className={`${className} ${loaded ? 'opacity-100' : 'opacity-0'} transition-opacity`}
        onLoad={() => setLoaded(true)}
        onError={() => setErrored(true)}
        loading="lazy"
      />
    </div>
  );
}
```

## 4. Responsive Images with srcSet

When you've generated multiple image sizes with Sharp (see Module 03), serve the right size with srcSet:

```jsx
// src/components/ResponsiveImage.jsx
import { getCdnUrl } from '../utils/cdn';

/**
 * Generates srcSet from multiple resized variants stored in S3.
 * Assumes images are stored as: uploads/userid/uuid-320.webp, -640.webp, -1280.webp
 */
export default function ResponsiveImage({ baseKey, alt, className }) {
  // baseKey: "uploads/user123/abc123" (without size suffix and extension)
  const sizes = [320, 640, 1280];

  const srcSet = sizes
    .map(w => `${getCdnUrl(`${baseKey}-${w}.webp`)} ${w}w`)
    .join(', ');

  const src = getCdnUrl(`${baseKey}-640.webp`); // Fallback for browsers without srcset

  return (
    <img
      src={src}
      srcSet={srcSet}
      sizes="(max-width: 320px) 320px, (max-width: 640px) 640px, 1280px"
      alt={alt}
      className={className}
      loading="lazy"
    />
  );
}
```

## 5. File List Component Showing CDN URLs

```jsx
// src/components/FileListItem.jsx
import { getCdnUrl } from '../utils/cdn';

export default function FileListItem({ file, onDelete }) {
  const isImage = file.contentType?.startsWith('image/');

  // Use CDN URL for public/image files, presigned URL for downloads
  const previewUrl = isImage && file.s3Key ? getCdnUrl(file.s3Key) : null;

  return (
    <div className="flex items-center gap-3 p-3 border rounded-lg">
      {previewUrl ? (
        <img
          src={previewUrl}
          alt={file.originalName}
          className="w-12 h-12 rounded object-cover flex-shrink-0"
          onError={(e) => { e.target.style.display = 'none'; }}
        />
      ) : (
        <div className="w-12 h-12 bg-gray-100 rounded flex items-center justify-center flex-shrink-0">
          <span className="text-gray-400 text-xs">{file.originalName?.split('.').pop()?.toUpperCase()}</span>
        </div>
      )}

      <div className="flex-1 min-w-0">
        <p className="font-medium text-gray-800 truncate">{file.originalName}</p>
        <p className="text-sm text-gray-500">{formatBytes(file.fileSize)}</p>
      </div>

      <div className="flex gap-2 flex-shrink-0">
        {/* Download uses presigned URL from API (for private files) */}
        {file.downloadUrl && (
          <a href={file.downloadUrl} download={file.originalName}
            className="text-sm text-blue-600 hover:underline">
            Download
          </a>
        )}
        <button onClick={() => onDelete(file._id)}
          className="text-sm text-red-500 hover:text-red-700">
          Delete
        </button>
      </div>
    </div>
  );
}

function formatBytes(bytes) {
  if (!bytes) return '';
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}
```

## 6. Deployment Script Integration

```javascript
// scripts/deploy.js
// Run after `npm run build` to sync to S3 and invalidate CloudFront
// Usage: node scripts/deploy.js
const { execSync } = require('child_process');

const BUCKET = process.env.DEPLOY_BUCKET;
const DIST_ID = process.env.CLOUDFRONT_DISTRIBUTION_ID;

if (!BUCKET || !DIST_ID) {
  console.error('Set DEPLOY_BUCKET and CLOUDFRONT_DISTRIBUTION_ID env vars');
  process.exit(1);
}

console.log('📦 Syncing build to S3...');

// index.html — never cache
execSync(`aws s3 cp build/index.html s3://${BUCKET}/ --cache-control "no-cache,no-store,must-revalidate"`);

// Hashed assets — cache forever
execSync(`aws s3 sync build/static s3://${BUCKET}/static --cache-control "public,max-age=31536000,immutable" --delete`);

// Remaining assets
execSync(`aws s3 sync build s3://${BUCKET} --exclude "index.html" --exclude "static/*" --cache-control "public,max-age=86400" --delete`);

console.log('🌐 Invalidating CloudFront cache...');
execSync(`aws cloudfront create-invalidation --distribution-id ${DIST_ID} --paths "/index.html"`);

console.log('✅ Deploy complete!');
```

Add to `package.json`:
```json
{
  "scripts": {
    "deploy": "npm run build && node scripts/deploy.js"
  }
}
```

# Module 04: CloudFront — Node.js Examples

## 1. CloudFront Client for Cache Invalidation

```javascript
// services/cloudFrontService.js
const { CloudFrontClient, CreateInvalidationCommand, GetDistributionCommand } = require('@aws-sdk/client-cloudfront');
const { v4: uuidv4 } = require('uuid');

const cfClient = new CloudFrontClient({ region: 'us-east-1' });

/**
 * Invalidate CloudFront paths after deploying or updating files.
 * Call this after updating files in S3 that should be refreshed at the CDN edge.
 *
 * @param {string[]} paths - e.g. ['/index.html', '/api-docs/*']
 */
async function invalidatePaths(paths) {
  const command = new CreateInvalidationCommand({
    DistributionId: process.env.CLOUDFRONT_DISTRIBUTION_ID,
    InvalidationBatch: {
      CallerReference: uuidv4(),
      Paths: {
        Quantity: paths.length,
        Items: paths,
      },
    },
  });

  const result = await cfClient.send(command);
  return {
    invalidationId: result.Invalidation.Id,
    status: result.Invalidation.Status,
    createdAt: result.Invalidation.CreateTime,
  };
}

/**
 * After uploading user content, invalidate only that specific file.
 * Prefer this over /* which clears all cached content unnecessarily.
 */
async function invalidateFile(s3Key) {
  return invalidatePaths([`/${s3Key}`]);
}

/**
 * Full site invalidation — use after a full frontend deploy.
 * Costs $0.005 per path after the first 1,000/month.
 * /* counts as one path, not all paths.
 */
async function invalidateAll() {
  return invalidatePaths(['/*']);
}

/**
 * Get the URL for an S3 object served via CloudFront.
 * Always use this helper — never construct CloudFront URLs manually.
 */
function getCloudFrontUrl(s3Key) {
  const domain = process.env.CLOUDFRONT_DOMAIN;
  if (!domain) throw new Error('CLOUDFRONT_DOMAIN env var not set');
  return `https://${domain}/${s3Key}`;
}

module.exports = { invalidatePaths, invalidateFile, invalidateAll, getCloudFrontUrl };
```

## 2. Sign URLs for Private CloudFront Distributions

For premium content that should only be accessed by authenticated users.

```javascript
// services/cloudFrontSigner.js
const { getSignedUrl, getSignedCookies } = require('@aws-sdk/cloudfront-signer');
const fs = require('fs');

// Your CloudFront key pair (created in CloudFront console under Security > Key Management)
const CF_KEY_PAIR_ID = process.env.CLOUDFRONT_KEY_PAIR_ID;
const CF_PRIVATE_KEY  = process.env.CLOUDFRONT_PRIVATE_KEY || 
  fs.readFileSync('/etc/secrets/cloudfront-private-key.pem', 'utf8');

/**
 * Generate a signed URL for a private CloudFront resource.
 * Use for per-file access: premium documents, private videos, etc.
 */
function signUrl(s3Key, expiresInSeconds = 3600) {
  const url = `https://${process.env.CLOUDFRONT_DOMAIN}/${s3Key}`;
  const expiresAt = Math.floor(Date.now() / 1000) + expiresInSeconds;

  return getSignedUrl({
    url,
    keyPairId: CF_KEY_PAIR_ID,
    privateKey: CF_PRIVATE_KEY,
    dateLessThan: new Date(expiresAt * 1000).toISOString(),
  });
}

/**
 * Generate signed cookies for a session — user gets access to all resources
 * under the given path prefix for the session duration.
 * Use for: SPA apps where users should access all /assets/* after login.
 */
function signCookies(pathPattern = '/*', expiresInSeconds = 86400) {
  const expiresAt = Math.floor(Date.now() / 1000) + expiresInSeconds;

  return getSignedCookies({
    url: `https://${process.env.CLOUDFRONT_DOMAIN}${pathPattern}`,
    keyPairId: CF_KEY_PAIR_ID,
    privateKey: CF_PRIVATE_KEY,
    dateLessThan: new Date(expiresAt * 1000).toISOString(),
  });
}

module.exports = { signUrl, signCookies };
```

## 3. Express Middleware to Set Signed Cookies After Login

```javascript
// middleware/setCloudFrontCookies.js
const { signCookies } = require('../services/cloudFrontSigner');

/**
 * After successful login, set CloudFront signed cookies so the user
 * can access private S3-backed assets directly from the CDN
 * without per-request signed URL generation.
 */
function setCloudFrontCookies(req, res, next) {
  try {
    const cookies = signCookies('/*', 86400); // 24-hour access

    const cookieOptions = {
      domain: process.env.COOKIE_DOMAIN,   // e.g. '.myapp.com' (note the leading dot)
      path: '/',
      httpOnly: true,
      secure: true,
      sameSite: 'strict',
    };

    // CloudFront requires exactly these three cookie names
    res.cookie('CloudFront-Policy', cookies['CloudFront-Policy'], cookieOptions);
    res.cookie('CloudFront-Signature', cookies['CloudFront-Signature'], cookieOptions);
    res.cookie('CloudFront-Key-Pair-Id', cookies['CloudFront-Key-Pair-Id'], cookieOptions);

    next();
  } catch (err) {
    // Don't fail login if cookie signing fails — just log it
    console.error('Failed to set CloudFront cookies:', err.message);
    next();
  }
}

module.exports = setCloudFrontCookies;

// Usage in auth route:
// router.post('/login', loginHandler, setCloudFrontCookies, sendTokens);
```

## 4. API Response Cache Headers

Control how CloudFront caches your API responses.

```javascript
// middleware/cacheControl.js

/**
 * Tell CloudFront (and browsers) NOT to cache API responses.
 * Apply to all routes under /api.
 */
function noCacheApi(req, res, next) {
  res.set({
    'Cache-Control': 'no-store, no-cache, must-revalidate, proxy-revalidate',
    'Pragma': 'no-cache',
    'Surrogate-Control': 'no-store',  // CloudFront-specific
  });
  next();
}

/**
 * Short-lived public cache for read-heavy, rarely-changing API data.
 * e.g. product catalog, public user profiles, news feed
 */
function shortCache(seconds = 60) {
  return (req, res, next) => {
    res.set('Cache-Control', `public, max-age=${seconds}, s-maxage=${seconds}`);
    next();
  };
}

/**
 * User-specific data: cache in browser only, not at CloudFront edge.
 */
function privateCache(seconds = 300) {
  return (req, res, next) => {
    res.set('Cache-Control', `private, max-age=${seconds}`);
    next();
  };
}

module.exports = { noCacheApi, shortCache, privateCache };

// Usage:
// app.use('/api', noCacheApi);
// router.get('/products', shortCache(300), productsController.list);
// router.get('/profile', privateCache(60), usersController.profile);
```

## 5. S3 Upload with CloudFront URL Resolution

```javascript
// After uploading to S3, return the CloudFront URL (not S3 URL)
const { getCloudFrontUrl } = require('./cloudFrontService');

exports.confirmUpload = async (req, res, next) => {
  try {
    const { key, fileName, fileSize } = req.body;

    const upload = await Upload.create({
      userId: req.user.id,
      s3Key: key,
      originalName: fileName,
      fileSize,
      // Store the CDN URL — but prefer storing just the key and generating URL on demand
      cdnUrl: getCloudFrontUrl(key),
    });

    res.status(201).json({
      file: {
        ...upload.toJSON(),
        url: getCloudFrontUrl(key),  // Use this URL in the React app
      }
    });
  } catch (err) {
    next(err);
  }
};
```

## 6. CloudFront Function (Viewer Request — SPA Routing)

This runs at the edge before CloudFront even looks up the cache. It rewrites paths like `/users/123` to `/index.html` so React Router works correctly.

```javascript
// src/cloudfront-function.js
// Deploy this as a CloudFront Function (not Lambda@Edge)
// Runtime: cloudfront-js-2.0

function handler(event) {
  const request = event.request;
  const uri = request.uri;

  // Pass through requests with file extensions (assets)
  if (uri.match(/\.[a-zA-Z0-9]+$/)) {
    return request;
  }

  // Rewrite directory paths to index.html for SPA
  if (uri.endsWith('/')) {
    request.uri = '/index.html';
    return request;
  }

  // Rewrite all other paths (React Router paths) to index.html
  request.uri = '/index.html';
  return request;
}
```

Deploy:
```bash
# Create the function
aws cloudfront create-function \
  --name SPARouting \
  --function-config '{"Comment":"SPA routing","Runtime":"cloudfront-js-2.0"}' \
  --function-code fileb://src/cloudfront-function.js

# Publish it (required before attaching)
aws cloudfront publish-function --name SPARouting \
  --if-match $(aws cloudfront describe-function --name SPARouting --query 'ETag' --output text)
```

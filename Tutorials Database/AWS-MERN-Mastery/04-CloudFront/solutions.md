# Module 04: CloudFront — Solutions

## Exercise 2 Solution: SPA Routing Fix (CloudFront Function)

```javascript
// cloudfront-function.js — Deploy as CloudFront Function (Runtime: cloudfront-js-2.0)
function handler(event) {
  var request = event.request;
  var uri = request.uri;

  // Pass through: root path
  if (uri === '/') {
    request.uri = '/index.html';
    return request;
  }

  // Pass through: URIs with file extensions (assets — .js, .css, .png, .webp, etc.)
  if (/\.[a-zA-Z0-9]{1,10}$/.test(uri)) {
    return request;
  }

  // Rewrite: all other paths to index.html (React Router routes)
  request.uri = '/index.html';
  return request;
}
```

Deploy and attach:
```bash
# Create function
aws cloudfront create-function \
  --name "SPARouting" \
  --function-config '{"Comment":"Rewrite SPA routes to index.html","Runtime":"cloudfront-js-2.0"}' \
  --function-code fileb://cloudfront-function.js

# Publish it
ETAG=$(aws cloudfront describe-function --name SPARouting --query ETag --output text)
aws cloudfront publish-function --name SPARouting --if-match $ETAG

# Get the function ARN
FUNC_ARN=$(aws cloudfront describe-function --name SPARouting \
  --query 'FunctionSummary.FunctionMetadata.FunctionARN' --output text)
```

Now in your distribution config, add to DefaultCacheBehavior.FunctionAssociations:
```json
{
  "Quantity": 1,
  "Items": [{
    "FunctionARN": "arn:aws:cloudfront::ACCOUNT:function/SPARouting",
    "EventType": "viewer-request"
  }]
}
```

---

## Exercise 3 Solution: Cache-Control Deploy Script

```bash
#!/bin/bash
# deploy-frontend.sh
set -e

BUCKET="${FRONTEND_BUCKET:?Set FRONTEND_BUCKET}"
DIST_ID="${CLOUDFRONT_DISTRIBUTION_ID:?Set CLOUDFRONT_DISTRIBUTION_ID}"
BUILD_DIR="build"

echo "→ Building..."
npm run build

echo "→ Uploading index.html (no-cache)..."
aws s3 cp $BUILD_DIR/index.html s3://$BUCKET/ \
  --cache-control "no-cache,no-store,must-revalidate" \
  --content-type "text/html"

echo "→ Uploading hashed assets (cache forever)..."
aws s3 sync $BUILD_DIR/static s3://$BUCKET/static \
  --cache-control "public,max-age=31536000,immutable" \
  --delete

echo "→ Uploading other assets (cache 24h)..."
aws s3 sync $BUILD_DIR s3://$BUCKET \
  --exclude "index.html" \
  --exclude "static/*" \
  --cache-control "public,max-age=86400" \
  --delete

echo "→ Invalidating CloudFront (index.html only)..."
aws cloudfront create-invalidation \
  --distribution-id $DIST_ID \
  --paths "/index.html"

echo "✓ Deploy complete"
```

**Answer to Exercise 4 question:** You don't need to invalidate `/static/js/main.HASH.js` because Webpack/Vite change the filename on every build (the `HASH` part changes when the file content changes). CloudFront has a different cache key for the new filename. Old cached files with old hashes become orphaned — users automatically get the new file. This is called "cache busting via content hashing" and is why you always want hashed filenames for JS/CSS.

---

## Exercise 6 Solution: GitHub Actions Deployment Step

```yaml
# .github/workflows/deploy-frontend.yml
name: Deploy Frontend

on:
  push:
    branches: [main]
    paths: ['frontend/**']

permissions:
  id-token: write
  contents: read

jobs:
  deploy:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4

      - uses: actions/setup-node@v4
        with:
          node-version: '20'
          cache: 'npm'
          cache-dependency-path: frontend/package-lock.json

      - name: Install and build
        working-directory: frontend
        run: |
          npm ci
          npm run build

      - name: Configure AWS credentials (OIDC)
        uses: aws-actions/configure-aws-credentials@v4
        with:
          role-to-assume: ${{ secrets.AWS_DEPLOY_ROLE_ARN }}
          aws-region: us-east-1

      - name: Deploy to S3
        env:
          BUCKET: ${{ secrets.FRONTEND_BUCKET }}
        run: |
          # index.html — no-cache
          aws s3 cp frontend/build/index.html s3://$BUCKET/ \
            --cache-control "no-cache,no-store,must-revalidate"

          # Hashed assets — cache forever
          aws s3 sync frontend/build/static s3://$BUCKET/static \
            --cache-control "public,max-age=31536000,immutable" \
            --delete

          # Other assets — cache 24h
          aws s3 sync frontend/build s3://$BUCKET \
            --exclude "index.html" --exclude "static/*" \
            --cache-control "public,max-age=86400" \
            --delete

      - name: Invalidate CloudFront
        env:
          DIST_ID: ${{ secrets.CLOUDFRONT_DISTRIBUTION_ID }}
        run: |
          aws cloudfront create-invalidation \
            --distribution-id $DIST_ID \
            --paths "/index.html"
```

---

## Common Troubleshooting

**Distribution stuck in "InProgress":**
Usually deploys in 5-15 minutes. If over 30 minutes, check for configuration errors. Run:
```bash
aws cloudfront get-distribution --id $DIST_ID --query 'Distribution.{Status:Status}'
```

**HTTPS certificate error ("SSL handshake failed"):**
- Certificate not yet issued (check ACM status)
- Certificate is in wrong region (must be us-east-1)
- Domain not added as CloudFront alternate domain name

**403 on S3 origin even with OAC:**
- Bucket policy might not have the correct Distribution ARN
- OAC might not be attached to the origin in the distribution config
- Check: `aws s3api get-bucket-policy --bucket $BUCKET`

**SPA routes return 403 after CloudFront Function:**
- CloudFront Function may not be published (must call `publish-function` after create/update)
- Function may have a JavaScript error — check CloudWatch Logs for `CloudFrontFunctions` log group

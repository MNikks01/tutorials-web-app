#!/bin/bash
# deploy.sh — Deploy React frontend to S3 + invalidate CloudFront
# Usage: FRONTEND_BUCKET=my-bucket CLOUDFRONT_DISTRIBUTION_ID=EDIST123 ./deploy.sh
set -euo pipefail

BUCKET="${FRONTEND_BUCKET:?FRONTEND_BUCKET env var required}"
DIST_ID="${CLOUDFRONT_DISTRIBUTION_ID:?CLOUDFRONT_DISTRIBUTION_ID env var required}"
BUILD_DIR="${BUILD_DIR:-build}"

echo "▶ Building React app..."
npm run build

echo "▶ Uploading index.html (no-cache)..."
aws s3 cp "$BUILD_DIR/index.html" "s3://$BUCKET/" \
  --cache-control "no-cache,no-store,must-revalidate" \
  --content-type "text/html; charset=utf-8"

echo "▶ Uploading hashed static assets (immutable cache)..."
aws s3 sync "$BUILD_DIR/static" "s3://$BUCKET/static" \
  --cache-control "public,max-age=31536000,immutable" \
  --delete

echo "▶ Uploading other public assets (24h cache)..."
aws s3 sync "$BUILD_DIR" "s3://$BUCKET" \
  --exclude "index.html" \
  --exclude "static/*" \
  --cache-control "public,max-age=86400" \
  --delete

echo "▶ Invalidating CloudFront (index.html only)..."
INVALIDATION=$(aws cloudfront create-invalidation \
  --distribution-id "$DIST_ID" \
  --paths "/index.html" \
  --query 'Invalidation.{Id:Id,Status:Status}' \
  --output json)

echo "Invalidation: $INVALIDATION"
echo "✓ Deploy complete. Changes will be visible within 30 seconds."

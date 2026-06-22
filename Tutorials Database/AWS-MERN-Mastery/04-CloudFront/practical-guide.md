# Module 04: Practical Guide — React Deployment with CloudFront

## Step 1: Build Your React App

```bash
# In your React project
npm run build

# This creates: dist/ (Vite) or build/ (CRA)
# Files get content hashes: main.a1b2c3.js, style.d4e5f6.css
```

---

## Step 2: Upload Build to S3

```bash
BUCKET="your-bucket-name"
DIST_DIR="./dist"

# Sync build files to S3
# index.html: no cache
aws s3 cp $DIST_DIR/index.html s3://$BUCKET/index.html \
  --cache-control "no-cache, no-store, must-revalidate" \
  --content-type "text/html"

# Static assets: 1 year cache (content-hashed, safe)
aws s3 sync $DIST_DIR/assets s3://$BUCKET/assets \
  --cache-control "public, max-age=31536000, immutable" \
  --delete

# Other files
aws s3 sync $DIST_DIR s3://$BUCKET \
  --exclude "index.html" \
  --cache-control "public, max-age=86400" \
  --delete

echo "✅ React app deployed to S3"
```

---

## Step 3: Create CloudFront Distribution (Console)

1. AWS Console → **CloudFront** → **Create Distribution**
2. **Origin domain:** Select your S3 bucket (use the regional domain, not website endpoint)
3. **Origin access:** Select **Origin access control settings (recommended)**
4. Click **Create new OAC** → Create
5. **Default cache behavior:**
   - Viewer protocol policy: **Redirect HTTP to HTTPS**
   - Compress objects automatically: ✅
6. **Cache key and origin requests:** Use cache policy: `CachingOptimized`
7. **Default root object:** `index.html`
8. **Custom SSL certificate:** If you have ACM cert, attach it
9. Click **Create Distribution**

**After creation:**
- Copy the displayed S3 bucket policy → Go to S3 bucket → Permissions → Bucket Policy → Paste it

---

## Step 4: Invalidate Cache After Deploy

```bash
DISTRIBUTION_ID="EDFDVBD6EXAMPLE"

# Invalidate HTML files after each deploy
aws cloudfront create-invalidation \
  --distribution-id $DISTRIBUTION_ID \
  --paths "/index.html" "/manifest.json"

# Check invalidation status
aws cloudfront list-invalidations \
  --distribution-id $DISTRIBUTION_ID \
  --query 'InvalidationList.Items[0].{Id:Id,Status:Status}'
```

---

## Step 5: Custom Domain + HTTPS

```bash
# 1. Request ACM Certificate (MUST be in us-east-1 for CloudFront!)
aws acm request-certificate \
  --region us-east-1 \
  --domain-name myapp.com \
  --subject-alternative-names "*.myapp.com" \
  --validation-method DNS

# 2. Get the DNS validation record
aws acm describe-certificate \
  --region us-east-1 \
  --certificate-arn arn:aws:acm:us-east-1:...:certificate/...

# 3. Add the CNAME record to Route 53
# (AWS Console auto-validates if domain is in Route 53)

# 4. Update CloudFront distribution:
# - Add alternate domain names: myapp.com, www.myapp.com
# - Attach the ACM certificate

# 5. Update Route 53 — create ALIAS records
aws route53 change-resource-record-sets \
  --hosted-zone-id YOUR_ZONE_ID \
  --change-batch '{
    "Changes": [{
      "Action": "UPSERT",
      "ResourceRecordSet": {
        "Name": "myapp.com",
        "Type": "A",
        "AliasTarget": {
          "HostedZoneId": "Z2FDTNDATAQYW2",
          "DNSName": "d123abc.cloudfront.net.",
          "EvaluateTargetHealth": false
        }
      }
    }]
  }'
```

---

## Step 6: Automated Deploy Script

```bash
#!/bin/bash
# deploy-frontend.sh

set -e

BUCKET="mern-app-frontend-production"
DISTRIBUTION_ID="EDFDVBD6EXAMPLE"
DIST_DIR="./dist"

echo "🏗️  Building React app..."
npm run build

echo "📦  Uploading to S3..."
# Upload index.html with no-cache
aws s3 cp $DIST_DIR/index.html s3://$BUCKET/index.html \
  --cache-control "no-cache, no-store, must-revalidate" \
  --content-type "text/html"

# Upload everything else
aws s3 sync $DIST_DIR s3://$BUCKET \
  --exclude "index.html" \
  --cache-control "public, max-age=31536000, immutable" \
  --delete

echo "🔄  Invalidating CloudFront cache..."
INVALIDATION_ID=$(aws cloudfront create-invalidation \
  --distribution-id $DISTRIBUTION_ID \
  --paths "/index.html" \
  --query 'Invalidation.Id' \
  --output text)

echo "⏳  Waiting for invalidation ($INVALIDATION_ID)..."
aws cloudfront wait invalidation-completed \
  --distribution-id $DISTRIBUTION_ID \
  --id $INVALIDATION_ID

echo "✅  Deployment complete!"
echo "🌐  URL: https://myapp.com"
```

---

## Verification

```bash
# Check CloudFront is serving your app
curl -I https://myapp.com
# Look for: X-Cache: Hit from cloudfront (after first request)

# Check compression
curl -I -H "Accept-Encoding: gzip" https://myapp.com/static/main.abc123.js
# Look for: Content-Encoding: gzip

# Check cache headers for index.html
curl -I https://myapp.com/index.html
# Look for: Cache-Control: no-cache

# Check cache headers for static assets
curl -I https://myapp.com/static/main.abc123.js
# Look for: Cache-Control: max-age=31536000
```

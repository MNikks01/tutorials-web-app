# Module 04: CloudFront — AWS CLI Examples

## Create a CloudFront Distribution (S3 Origin with OAC)

```bash
# Step 1: Get your S3 bucket's regional domain name
BUCKET="my-frontend-bucket"
REGION="us-east-1"
S3_DOMAIN="${BUCKET}.s3.${REGION}.amazonaws.com"

# Step 2: Create Origin Access Control (OAC) — replaces legacy OAI
OAC_ID=$(aws cloudfront create-origin-access-control \
  --origin-access-control-config '{
    "Name": "S3OAC",
    "Description": "OAC for S3 origin",
    "SigningProtocol": "sigv4",
    "SigningBehavior": "always",
    "OriginAccessControlOriginType": "s3"
  }' \
  --query 'OriginAccessControl.Id' --output text)
echo "OAC ID: $OAC_ID"

# Step 3: Create the distribution
DIST=$(aws cloudfront create-distribution --distribution-config "{
  \"CallerReference\": \"$(date +%s)\",
  \"Comment\": \"MERN app frontend\",
  \"DefaultRootObject\": \"index.html\",
  \"Origins\": {
    \"Quantity\": 1,
    \"Items\": [{
      \"Id\": \"S3Origin\",
      \"DomainName\": \"${S3_DOMAIN}\",
      \"S3OriginConfig\": {\"OriginAccessIdentity\": \"\"},
      \"OriginAccessControlId\": \"${OAC_ID}\"
    }]
  },
  \"DefaultCacheBehavior\": {
    \"TargetOriginId\": \"S3Origin\",
    \"ViewerProtocolPolicy\": \"redirect-to-https\",
    \"CachePolicyId\": \"658327ea-f89d-4fab-a63d-7e88639e58f6\",
    \"Compress\": true,
    \"AllowedMethods\": {\"Quantity\": 2, \"Items\": [\"GET\",\"HEAD\"],\"CachedMethods\":{\"Quantity\": 2, \"Items\": [\"GET\",\"HEAD\"]}}
  },
  \"CustomErrorResponses\": {
    \"Quantity\": 1,
    \"Items\": [{
      \"ErrorCode\": 403,
      \"ResponsePagePath\": \"/index.html\",
      \"ResponseCode\": \"200\",
      \"ErrorCachingMinTTL\": 0
    }]
  },
  \"Enabled\": true,
  \"HttpVersion\": \"http2and3\",
  \"PriceClass\": \"PriceClass_100\"
}")

DIST_ID=$(echo $DIST | jq -r '.Distribution.Id')
DIST_DOMAIN=$(echo $DIST | jq -r '.Distribution.DomainName')
echo "Distribution ID: $DIST_ID"
echo "Domain: $DIST_DOMAIN"
```

## Update S3 Bucket Policy to Allow OAC

```bash
aws s3api put-bucket-policy --bucket $BUCKET --policy "{
  \"Statement\": [{
    \"Effect\": \"Allow\",
    \"Principal\": {\"Service\": \"cloudfront.amazonaws.com\"},
    \"Action\": \"s3:GetObject\",
    \"Resource\": \"arn:aws:s3:::${BUCKET}/*\",
    \"Condition\": {
      \"StringEquals\": {
        \"AWS:SourceArn\": \"arn:aws:cloudfront::$(aws sts get-caller-identity --query Account --output text):distribution/${DIST_ID}\"
      }
    }
  }]
}"
```

## Check Distribution Status

```bash
# Wait for distribution to deploy (takes 5-15 minutes)
aws cloudfront get-distribution --id $DIST_ID --query 'Distribution.Status' --output text
# Returns: InProgress → Deployed

# Get full distribution config
aws cloudfront get-distribution --id $DIST_ID --query 'Distribution.{Status:Status,Domain:DomainName}'
```

## Invalidate Cache After Deploy

```bash
# Invalidate everything (full deploy)
aws cloudfront create-invalidation --distribution-id $DIST_ID --paths "/*"

# Invalidate only updated HTML (partial deploy — only changed hashed files don't need invalidation)
aws cloudfront create-invalidation --distribution-id $DIST_ID --paths "/index.html"

# Check invalidation status
aws cloudfront list-invalidations --distribution-id $DIST_ID \
  --query 'InvalidationList.Items[0].{Status:Status,CreateTime:CreateTime}'
```

## Add a Custom Domain and SSL Certificate

```bash
# Note: ACM certificate MUST be in us-east-1 for CloudFront
aws acm request-certificate \
  --domain-name "myapp.com" \
  --subject-alternative-names "*.myapp.com" \
  --validation-method DNS \
  --region us-east-1

# Get the certificate ARN after DNS validation completes
CERT_ARN=$(aws acm list-certificates --region us-east-1 \
  --query 'CertificateSummaryList[?DomainName==`myapp.com`].CertificateArn' \
  --output text)

# Update distribution to use custom domain and cert
ETAG=$(aws cloudfront get-distribution-config --id $DIST_ID --query 'ETag' --output text)
aws cloudfront get-distribution-config --id $DIST_ID --query 'DistributionConfig' > /tmp/dist-config.json

# Edit /tmp/dist-config.json: add Aliases and ViewerCertificate, then:
aws cloudfront update-distribution --id $DIST_ID \
  --distribution-config file:///tmp/dist-config.json \
  --if-match $ETAG
```

## Deploy React Build to S3 + Invalidate CloudFront

```bash
#!/bin/bash
# deploy-frontend.sh
set -e

BUCKET="my-frontend-bucket"
DIST_ID="E1ABCD2EFGHIJ3"

echo "Building React app..."
npm run build

echo "Syncing to S3..."
# HTML: no-cache (always fresh)
aws s3 cp build/index.html s3://$BUCKET/ --cache-control "no-cache,no-store,must-revalidate"

# Hashed JS/CSS: cache forever (filename changes with each build)
aws s3 sync build/static s3://$BUCKET/static \
  --cache-control "public,max-age=31536000,immutable" \
  --delete

# Other assets (images, fonts): cache 1 day
aws s3 sync build s3://$BUCKET \
  --exclude "index.html" \
  --exclude "static/*" \
  --cache-control "public,max-age=86400" \
  --delete

echo "Invalidating CloudFront..."
aws cloudfront create-invalidation --distribution-id $DIST_ID --paths "/index.html"

echo "Deploy complete: https://$DIST_ID.cloudfront.net"
```

## Inspect Cache Hit Rate

```bash
# Check CloudFront access logs in S3 or use CloudWatch
aws cloudwatch get-metric-statistics \
  --namespace AWS/CloudFront \
  --metric-name CacheHitRate \
  --dimensions Name=DistributionId,Value=$DIST_ID Name=Region,Value=Global \
  --start-time $(date -u -d '24 hours ago' +%Y-%m-%dT%H:%M:%SZ) \
  --end-time $(date -u +%Y-%m-%dT%H:%M:%SZ) \
  --period 3600 \
  --statistics Average \
  --query 'Datapoints[].{Time:Timestamp,HitRate:Average}' \
  --output table
```

## List All Distributions

```bash
aws cloudfront list-distributions \
  --query 'DistributionList.Items[].{Id:Id,Domain:DomainName,Status:Status,Origins:Origins.Items[0].DomainName}' \
  --output table
```

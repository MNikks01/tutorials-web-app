# Module 03: S3 & File Uploads — Practical Guide

## Step 1: Create an S3 Bucket

```bash
# Pick a globally unique name
BUCKET_NAME="myapp-uploads-$(aws sts get-caller-identity --query Account --output text)"
REGION="us-east-1"

aws s3api create-bucket \
  --bucket $BUCKET_NAME \
  --region $REGION

# Block ALL public access (most important setting)
aws s3api put-public-access-block \
  --bucket $BUCKET_NAME \
  --public-access-block-configuration \
    "BlockPublicAcls=true,IgnorePublicAcls=true,BlockPublicPolicy=true,RestrictPublicBuckets=true"
```

## Step 2: Enable Versioning and Encryption

```bash
# Versioning — protects against accidental deletes
aws s3api put-bucket-versioning \
  --bucket $BUCKET_NAME \
  --versioning-configuration Status=Enabled

# Server-side encryption (AES-256 is free)
aws s3api put-bucket-encryption \
  --bucket $BUCKET_NAME \
  --server-side-encryption-configuration '{
    "Rules": [{
      "ApplyServerSideEncryptionByDefault": {
        "SSEAlgorithm": "AES256"
      },
      "BucketKeyEnabled": true
    }]
  }'
```

## Step 3: Configure CORS for Frontend Uploads

```bash
aws s3api put-bucket-cors \
  --bucket $BUCKET_NAME \
  --cors-configuration '{
    "CORSRules": [{
      "AllowedHeaders": ["*"],
      "AllowedMethods": ["GET", "PUT", "POST", "DELETE", "HEAD"],
      "AllowedOrigins": ["https://myapp.com", "http://localhost:3000"],
      "ExposeHeaders": ["ETag", "x-amz-request-id"],
      "MaxAgeSeconds": 3600
    }]
  }'
```

## Step 4: Attach Bucket Policy for App Access

```bash
ACCOUNT_ID=$(aws sts get-caller-identity --query Account --output text)
APP_ROLE_ARN="arn:aws:iam::${ACCOUNT_ID}:role/mern-app-role"

aws s3api put-bucket-policy \
  --bucket $BUCKET_NAME \
  --policy "{
    \"Version\": \"2012-10-17\",
    \"Statement\": [
      {
        \"Sid\": \"AllowAppRoleAccess\",
        \"Effect\": \"Allow\",
        \"Principal\": {\"AWS\": \"${APP_ROLE_ARN}\"},
        \"Action\": [\"s3:GetObject\", \"s3:PutObject\", \"s3:DeleteObject\"],
        \"Resource\": \"arn:aws:s3:::${BUCKET_NAME}/*\"
      },
      {
        \"Sid\": \"DenyNonHTTPS\",
        \"Effect\": \"Deny\",
        \"Principal\": \"*\",
        \"Action\": \"s3:*\",
        \"Resource\": [
          \"arn:aws:s3:::${BUCKET_NAME}\",
          \"arn:aws:s3:::${BUCKET_NAME}/*\"
        ],
        \"Condition\": {\"Bool\": {\"aws:SecureTransport\": \"false\"}}
      }
    ]
  }"
```

## Step 5: Lifecycle Rules

```bash
aws s3api put-bucket-lifecycle-configuration \
  --bucket $BUCKET_NAME \
  --lifecycle-configuration '{
    "Rules": [
      {
        "ID": "expire-temp-uploads",
        "Status": "Enabled",
        "Filter": {"Prefix": "temp/"},
        "Expiration": {"Days": 1}
      },
      {
        "ID": "transition-old-uploads",
        "Status": "Enabled",
        "Filter": {"Prefix": "uploads/"},
        "Transitions": [
          {"Days": 30, "StorageClass": "STANDARD_IA"},
          {"Days": 90, "StorageClass": "GLACIER_IR"}
        ]
      },
      {
        "ID": "abort-incomplete-multipart",
        "Status": "Enabled",
        "Filter": {"Prefix": ""},
        "AbortIncompleteMultipartUpload": {"DaysAfterInitiation": 7}
      }
    ]
  }'
```

## Step 6: Test Upload with Presigned URL

```bash
# Test the presigned URL flow
# 1. Get presigned URL from your API
PRESIGNED_URL=$(curl -s -X POST https://api.myapp.com/api/uploads/presign \
  -H "Authorization: Bearer YOUR_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"fileName":"test.jpg","contentType":"image/jpeg","fileSize":12345}' \
  | python3 -c "import sys,json; print(json.load(sys.stdin)['uploadUrl'])")

# 2. Upload directly to S3
curl -X PUT "$PRESIGNED_URL" \
  -H "Content-Type: image/jpeg" \
  --data-binary @test.jpg \
  -w "HTTP Status: %{http_code}\n"
# Expected: HTTP Status: 200

# 3. Verify object exists
aws s3 ls s3://$BUCKET_NAME/uploads/
```

## Step 7: Monitor Bucket Usage

```bash
# Total bucket size and object count
aws s3api list-objects-v2 \
  --bucket $BUCKET_NAME \
  --query 'sum(Contents[].Size)' \
  --output text | awk '{printf "%.2f MB\n", $1/1024/1024}'

# CloudWatch storage metrics (updated daily)
aws cloudwatch get-metric-statistics \
  --namespace AWS/S3 \
  --metric-name BucketSizeBytes \
  --dimensions Name=BucketName,Value=$BUCKET_NAME Name=StorageType,Value=StandardStorage \
  --start-time $(date -u -d '2 days ago' +%Y-%m-%dT%H:%M:%SZ) \
  --end-time $(date -u +%Y-%m-%dT%H:%M:%SZ) \
  --period 86400 \
  --statistics Average \
  --query 'Datapoints[0].Average' \
  --output text | awk '{printf "%.2f MB\n", $1/1024/1024}'
```

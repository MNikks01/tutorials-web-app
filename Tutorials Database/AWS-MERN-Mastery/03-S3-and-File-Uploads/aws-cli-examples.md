# Module 03: S3 & File Uploads — AWS CLI Examples

## Bucket Operations

```bash
# List all buckets
aws s3 ls

# Create bucket (us-east-1 requires no LocationConstraint)
aws s3api create-bucket --bucket my-bucket-name --region us-east-1

# Create bucket in another region
aws s3api create-bucket \
  --bucket my-bucket-name \
  --region eu-west-1 \
  --create-bucket-configuration LocationConstraint=eu-west-1

# Delete bucket (must be empty first)
aws s3 rb s3://my-bucket-name
# Force delete with contents:
aws s3 rb s3://my-bucket-name --force

# Get bucket location
aws s3api get-bucket-location --bucket my-bucket-name

# Get all bucket settings
aws s3api get-bucket-versioning --bucket my-bucket-name
aws s3api get-bucket-encryption --bucket my-bucket-name
aws s3api get-public-access-block --bucket my-bucket-name
aws s3api get-bucket-cors --bucket my-bucket-name
aws s3api get-bucket-lifecycle-configuration --bucket my-bucket-name
```

## Object Operations

```bash
# Upload a file
aws s3 cp ./file.jpg s3://my-bucket/uploads/file.jpg

# Upload with metadata and content type
aws s3 cp ./file.jpg s3://my-bucket/uploads/file.jpg \
  --content-type image/jpeg \
  --metadata '{"userId":"usr_123","originalName":"photo.jpg"}'

# Upload with explicit storage class
aws s3 cp ./archive.zip s3://my-bucket/archives/ \
  --storage-class STANDARD_IA

# Download a file
aws s3 cp s3://my-bucket/uploads/file.jpg ./downloaded.jpg

# List objects in a prefix
aws s3 ls s3://my-bucket/uploads/ --recursive --human-readable

# List with JSON output (for scripting)
aws s3api list-objects-v2 \
  --bucket my-bucket \
  --prefix uploads/ \
  --query 'Contents[*].{Key:Key,Size:Size,Modified:LastModified}' \
  --max-items 10

# Delete single object
aws s3 rm s3://my-bucket/uploads/file.jpg

# Delete all objects with prefix
aws s3 rm s3://my-bucket/temp/ --recursive

# Copy object within S3 (server-side, free)
aws s3 cp s3://my-bucket/uploads/file.jpg s3://my-bucket/archive/file.jpg

# Move (copy + delete)
aws s3 mv s3://my-bucket/temp/file.jpg s3://my-bucket/uploads/file.jpg

# Check if object exists (HeadObject)
aws s3api head-object --bucket my-bucket --key uploads/file.jpg 2>/dev/null \
  && echo "EXISTS" || echo "NOT FOUND"
```

## Presigned URLs (CLI)

```bash
# Generate presigned download URL (1 hour expiry)
aws s3 presign s3://my-bucket/uploads/file.jpg --expires-in 3600

# Presigned upload URL requires SDK (CLI presign only supports GET)
# Use the Node.js SDK for PutObject presigned URLs
```

## Sync Operations

```bash
# Sync local directory to S3 (deploy React build)
aws s3 sync ./build s3://my-frontend-bucket \
  --delete \
  --cache-control "max-age=31536000,immutable" \
  --exclude "index.html"

# Upload index.html with no-cache separately
aws s3 cp ./build/index.html s3://my-frontend-bucket/index.html \
  --cache-control "no-cache,no-store,must-revalidate"

# Sync with content-type override
aws s3 sync ./build s3://my-frontend-bucket \
  --content-type "text/html" \
  --include "*.html"
```

## Versioning and Lifecycle

```bash
# List all versions of an object (including deleted)
aws s3api list-object-versions \
  --bucket my-bucket \
  --prefix uploads/file.jpg

# Restore a deleted object (delete the delete marker)
DELETE_MARKER_VERSION_ID="abc123"
aws s3api delete-object \
  --bucket my-bucket \
  --key uploads/file.jpg \
  --version-id $DELETE_MARKER_VERSION_ID

# List incomplete multipart uploads (these cost money!)
aws s3api list-multipart-uploads --bucket my-bucket

# Abort a specific multipart upload
aws s3api abort-multipart-upload \
  --bucket my-bucket \
  --key uploads/largefile.zip \
  --upload-id "YOUR_UPLOAD_ID"

# Get lifecycle rules
aws s3api get-bucket-lifecycle-configuration --bucket my-bucket
```

## Storage Class Management

```bash
# Check storage class of objects
aws s3api list-objects-v2 \
  --bucket my-bucket \
  --query 'Contents[*].{Key:Key,StorageClass:StorageClass}' \
  --output table

# Change storage class of existing object (re-upload it)
aws s3 cp s3://my-bucket/old-file.jpg s3://my-bucket/old-file.jpg \
  --storage-class GLACIER_IR \
  --metadata-directive COPY

# Restore a Glacier object temporarily (for access)
aws s3api restore-object \
  --bucket my-bucket \
  --key archives/old-file.jpg \
  --restore-request '{"Days":3,"GlacierJobParameters":{"Tier":"Standard"}}'

# Check restore status
aws s3api head-object \
  --bucket my-bucket \
  --key archives/old-file.jpg \
  --query 'Restore'
```

## CORS Testing

```bash
# Test CORS preflight from command line
curl -v \
  -H "Origin: https://myapp.com" \
  -H "Access-Control-Request-Method: PUT" \
  -H "Access-Control-Request-Headers: Content-Type" \
  -X OPTIONS \
  "https://my-bucket.s3.amazonaws.com/test"
# Should return 200 with Access-Control-Allow-Origin header
```

## Bucket Metrics and Inventory

```bash
# Get storage metrics (must enable in CloudWatch first)
aws cloudwatch get-metric-statistics \
  --namespace AWS/S3 \
  --metric-name NumberOfObjects \
  --dimensions \
    Name=BucketName,Value=my-bucket \
    Name=StorageType,Value=AllStorageTypes \
  --start-time $(date -u -d '2 days ago' +%Y-%m-%dT%H:%M:%SZ) \
  --end-time $(date -u +%Y-%m-%dT%H:%M:%SZ) \
  --period 86400 \
  --statistics Average

# Enable request metrics (for 4xx/5xx monitoring)
aws s3api put-bucket-metrics-configuration \
  --bucket my-bucket \
  --id AllObjects \
  --metrics-configuration '{"Id":"AllObjects","Filter":{}}'
```

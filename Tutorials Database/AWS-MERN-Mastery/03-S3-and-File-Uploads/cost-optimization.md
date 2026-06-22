# Module 03: S3 & File Uploads — Cost Optimization

## S3 Pricing Reference (us-east-1, 2024)

| Storage Class | Storage/GB/mo | Retrieval/GB | Min Duration | Use Case |
|--------------|--------------|--------------|-------------|----------|
| Standard | $0.023 | $0.00 | None | Active files |
| Standard-IA | $0.0125 | $0.01 | 30 days | Infrequent access |
| One Zone-IA | $0.01 | $0.01 | 30 days | Non-critical, rare |
| Glacier IR | $0.004 | $0.03 | 90 days | Archive, fast restore |
| Glacier Flexible | $0.0036 | $0.01 | 90 days | Archive, 3-5hr restore |
| Glacier Deep | $0.00099 | $0.02 | 180 days | Long-term, 12hr restore |

| Request type | Cost per 1,000 |
|-------------|---------------|
| PUT, COPY, POST | $0.005 |
| GET, SELECT | $0.0004 |
| DELETE | Free |

| Data transfer | Cost |
|--------------|------|
| Upload (in) | Free |
| CloudFront → internet | $0.085/GB |
| S3 → internet direct | $0.09/GB |
| S3 → EC2 (same region) | Free |

## Cost for 1,000 Daily Active Users

Scenario: Avatar uploads, document storage, profile images.

```
Monthly file operations:
  1,000 users × 2 uploads/day × 30 = 60,000 PUT requests
  1,000 users × 20 downloads/day × 30 = 600,000 GET requests
  Average file size: 500KB
  Total stored: 60,000 × 500KB = 30GB

S3 Standard:
  Storage: 30GB × $0.023 = $0.69
  PUTs: 60,000 / 1,000 × $0.005 = $0.30
  GETs: 600,000 / 1,000 × $0.0004 = $0.24
  Sub-total S3: $1.23/month

CloudFront (serving downloads):
  600,000 × 500KB = 300GB transferred
  300GB × $0.085 = $25.50

Total: ~$27/month
```

## Intelligent Tiering — Automatic Cost Savings

S3 Intelligent-Tiering automatically moves objects between Standard and Infrequent Access based on access patterns. No retrieval fees for IA tier.

```javascript
// Set on upload — S3 manages tiering automatically
const command = new PutObjectCommand({
  Bucket: bucket,
  Key: key,
  Body: buffer,
  StorageClass: 'INTELLIGENT_TIERING',
});
// Cost: $0.023 active, $0.0125 inactive + $0.0025/1000 objects monitoring fee
// Saves money automatically when files age
```

## Lifecycle Rules — Automatic Tier Transitions

```javascript
// Calculated savings for 1TB of uploads bucket over 12 months:
// Month 0-1:   Standard   1TB × $0.023 = $23.00
// Month 1-3:   IA         1TB × $0.0125 = $12.50 (after 30 days)
// Month 3-12:  Glacier IR 1TB × $0.004 = $4.00  (after 90 days)
// Annual saving vs keeping everything in Standard:
// Standard: $23 × 12 = $276
// With lifecycle: $23 + $12.50×2 + $4×9 = $84
// Savings: $192/year (70%) on that 1TB
```

## CloudFront vs Direct S3

```
Without CloudFront (S3 direct):
  S3 data transfer to internet: 300GB × $0.09 = $27.00
  + High latency for users outside us-east-1

With CloudFront:
  CloudFront data transfer: 300GB × $0.085 = $25.50
  + Free first 1TB/month (Free Tier)
  + Cached files don't hit S3 at all
  + 450+ edge locations = lower latency

Real saving: CloudFront is slightly cheaper AND much faster
After free tier expires: ~6% saving on transfer + cache hit ratio
```

## Pre-Signed URL Expiry Strategy

Short expiry = more API calls to refresh URLs. Long expiry = URLs valid if leaked.

```javascript
const EXPIRY = {
  upload: 300,        // 5 min — just enough to upload
  download_temp: 3600, // 1 hour — for in-app use
  download_share: 86400, // 24 hours — for shared links
  download_report: 604800, // 7 days — for report emails
};
```

## Delete Old Versions to Reduce Cost

With versioning on, deleted objects and old versions accumulate storage costs.

```bash
# How much storage do old versions consume?
aws s3api list-object-versions --bucket my-bucket \
  --query 'sum(Versions[?IsLatest==`false`].Size)' \
  --output text | awk '{printf "%.1f MB\n", $1/1024/1024}'

# Lifecycle rule: delete old versions after 30 days
aws s3api put-bucket-lifecycle-configuration --bucket my-bucket \
  --lifecycle-configuration '{
    "Rules":[{
      "ID":"delete-old-versions",
      "Status":"Enabled",
      "Filter":{"Prefix":""},
      "NoncurrentVersionExpiration":{"NoncurrentDays":30}
    }]
  }'
```

## Monthly Cost Audit Script

```bash
#!/bin/bash
echo "=== S3 Cost Audit ==="
for bucket in $(aws s3api list-buckets --query 'Buckets[].Name' --output text); do
  SIZE=$(aws cloudwatch get-metric-statistics \
    --namespace AWS/S3 \
    --metric-name BucketSizeBytes \
    --dimensions Name=BucketName,Value=$bucket Name=StorageType,Value=StandardStorage \
    --start-time $(date -u -d '2 days ago' +%Y-%m-%dT%H:%M:%SZ) \
    --end-time $(date -u +%Y-%m-%dT%H:%M:%SZ) \
    --period 86400 --statistics Average \
    --query 'Datapoints[0].Average' --output text 2>/dev/null || echo 0)
  GB=$(echo "$SIZE" | awk '{printf "%.2f", $1/1024/1024/1024}')
  COST=$(echo "$GB" | awk '{printf "%.2f", $1*0.023}')
  echo "$bucket: ${GB}GB (~\$$COST/month)"
done
```

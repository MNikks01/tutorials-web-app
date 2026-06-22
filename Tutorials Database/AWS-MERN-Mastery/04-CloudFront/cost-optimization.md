# Module 04: CloudFront — Cost Optimization

## CloudFront Pricing (us-east-1, 2024)

| Tier | Data Transfer Out | Price/GB |
|------|------------------|---------|
| First 10TB/month | All | $0.085 |
| Next 40TB | All | $0.080 |
| Next 100TB | All | $0.060 |

| Requests | Price per 10,000 |
|---------|-----------------|
| HTTP GET (non-HTTPS) | $0.0075 |
| HTTPS GET | $0.0100 |
| Invalidation paths | $0.005 per path (first 1,000/month free) |

**Free tier:** First 1TB data transfer + 10M HTTPS requests/month free (12 months).

## PriceClass: Limit Edge Locations to Save Cost

By default, CloudFront uses all 450+ edge locations worldwide. If your users are only in certain regions, restrict the price class.

```hcl
resource "aws_cloudfront_distribution" "main" {
  # PriceClass_100: US, Canada, Europe, Israel (~$0.085/GB)
  # PriceClass_200: + South America, Japan, Australia (~$0.085/GB avg)
  # PriceClass_All: All locations including India, South Korea (~$0.085/GB avg)
  price_class = "PriceClass_100"  # 40% fewer edge locations, same price for US/EU traffic
}
```

Choosing `PriceClass_100` when your users are only in North America and Europe saves nothing on price (same tier), but reduces the surface area of your CDN, which can slightly reduce your attack surface.

## Cost Comparison: CloudFront vs Direct S3 vs EC2

```
Scenario: 100GB/month of static asset traffic

S3 Direct:
  Data transfer: 100GB × $0.09 = $9.00
  GET requests:  1M × $0.0004 = $0.40
  Total: $9.40

CloudFront (80% cache hit):
  Data transfer: 100GB × $0.085 = $8.50
  HTTPS requests: 1M × $0.001 = $1.00
  S3 origin (20% miss): 20GB transfer = FREE (S3→CF same region)
  Total: $9.50

CloudFront (95% cache hit):
  Same $8.50 transfer (CloudFront to internet)
  5% of GETs cost = $0.05 S3 cost
  Total: $8.55

EC2 serving files:
  Instance (t3.small, 730hrs): $15.18
  Data transfer: 100GB × $0.09 = $9.00
  Total: $24.18
```

**Conclusion:** CloudFront is ~3x cheaper than EC2 for static content, and comparable to S3 direct for small volumes. At 1TB+, CloudFront's tiered pricing beats S3 direct significantly. The real win is latency reduction via edge caching, not pure cost.

## Cache Hit Rate Optimization

Every 1% improvement in cache hit rate reduces both costs and latency.

```bash
# Check your current cache hit rate via CloudWatch
aws cloudwatch get-metric-statistics \
  --namespace AWS/CloudFront \
  --metric-name CacheHitRate \
  --dimensions Name=DistributionId,Value=$DIST_ID Name=Region,Value=Global \
  --start-time $(date -u -d '7 days ago' +%Y-%m-%dT%H:%M:%SZ) \
  --end-time $(date -u +%Y-%m-%dT%H:%M:%SZ) \
  --period 86400 \
  --statistics Average \
  --output table
```

**Cache hit rate targets:**
- Static assets (JS/CSS/images): >99%
- HTML (no-cache): 0% (expected)
- API responses: 0% (expected)
- Overall: >85% is healthy

**Common causes of low cache hit rate:**
1. Cookies or query strings included in cache key unnecessarily
2. Many unique URLs (pagination, user-specific parameters)
3. Very short TTL (< 60 seconds)
4. High traffic but few repeated URLs

## Invalidation Cost Control

```
Free invalidations: 1,000 paths/month
Cost after free tier: $0.005 per path

/* = 1 path (wildcard counts as one)
/index.html = 1 path

Worst case: invalidating 100 specific files/deploy × 20 deploys/month = 2,000 paths
Cost: (2,000 - 1,000) × $0.005 / 1,000 = $0.005 ($5.00)

Best case: only /index.html per deploy × 20 deploys = 20 paths
Cost: $0.00
```

**Strategy:** Always use content-hashed filenames for JS/CSS/images. Then you only ever invalidate `/index.html`.

## Lambda@Edge vs CloudFront Functions Cost

If you're using Lambda@Edge for SPA routing (common mistake):

```
Lambda@Edge:
  Invocations: $0.60/million
  Duration: $0.00000625125/GB-second
  Minimum: 128MB × 1ms minimum charge

CloudFront Functions:
  Invocations: $0.10/million (6x cheaper)
  No duration charge

For 10M requests/month:
  Lambda@Edge: ~$6.00 + compute
  CF Functions: ~$1.00
```

Use CloudFront Functions for URL rewrites and header manipulation. Lambda@Edge is only needed for complex logic that requires network access or >2MB of memory.

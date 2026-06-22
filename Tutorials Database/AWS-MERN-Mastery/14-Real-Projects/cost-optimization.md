# Module 14 — Real Projects: Cost Optimization

## Project 01: Blog Platform

| Component | Default | Optimized | Saving |
|-----------|---------|-----------|--------|
| Image storage | S3 Standard | S3 Standard-IA after 30 days | ~40% on storage |
| Image format | JPEG (original) | WebP (30-50% smaller) | Reduces S3 + CloudFront transfer |
| CloudFront cache | Default TTL | 1 year (immutable assets) | Fewer origin requests to S3 |
| MongoDB Atlas | M10 (always on) | M10 + pause dev cluster | $0 when dev cluster paused |

**Key optimization:** Convert all images to WebP on upload (Sharp does this). A 500KB JPEG becomes ~150KB WebP — 70% reduction in S3 storage and CloudFront egress costs at scale.

```javascript
// Lifecycle rule — move older images to cheaper storage
{
  Rules: [{
    ID: "archive-old-images",
    Status: "Enabled",
    Filter: { Prefix: "processed/" },
    Transitions: [
      { Days: 30, StorageClass: "STANDARD_IA" },
      { Days: 365, StorageClass: "GLACIER_IR" }
    ]
  }]
}
```

---

## Project 02: E-Commerce API

| Component | Default | Optimized | Saving |
|-----------|---------|-----------|--------|
| DynamoDB | PROVISIONED | PAY_PER_REQUEST | Variable traffic → on-demand wins |
| RDS | db.t3.medium 24/7 | db.t3.micro dev + stop nights | 67% on dev RDS |
| Product images | S3 Standard | CloudFront cache 1yr + S3 IA | 60% on CDN + storage |
| Cart DynamoDB | TTL 30 days | TTL 7 days | Less storage for ephemeral data |

**On-demand vs Provisioned DynamoDB:**
- On-demand: $1.25/million writes, $0.25/million reads
- Provisioned: $0.00065/WCU-hour, $0.00013/RCU-hour (with auto-scaling)
- For steady, predictable traffic (>100K operations/day): provisioned saves ~50%
- For spiky/variable traffic: on-demand avoids over-provisioning

---

## Project 03: Real-Time Chat

| Component | Cost | Optimization |
|-----------|------|-------------|
| ElastiCache cache.t3.micro | $25/month | Minimum viable size for Redis adapter |
| DynamoDB message history | Variable | TTL 30 days prevents unbounded growth |
| ECS Fargate (2 tasks) | ~$40/month | FARGATE_SPOT for stateless tasks |
| NAT Gateway | $32+/month | Use ElastiCache in same VPC, no internet egress |

**FARGATE_SPOT for chat tasks:** Socket.io connections survive spot interruption if you handle SIGTERM:
```javascript
process.on('SIGTERM', () => {
  io.close();        // Clients auto-reconnect to another task
  server.close(() => process.exit(0));
});
```
Clients reconnect within 1–2 seconds — acceptable for chat. Spot discount: 40–70%.

---

## Project 04: File Sharing

| Optimization | Implementation | Saving |
|-------------|----------------|--------|
| Delete confirmed-inactive files | DynamoDB TTL + S3 lifecycle | Prevents unbounded S3 costs |
| Compress text files | Sharp for images, `zlib` for text | 30-80% size reduction |
| Multi-part for >100MB | `@aws-sdk/lib-storage` | No separate optimization; same price |
| Pre-generate thumbnails | S3 event → Lambda → thumbnail | Avoid re-processing on every view |

```javascript
// S3 lifecycle: delete files after 30 days
// Cost: 10,000 files × 1MB average × $0.023/GB/month = $0.23/month per 10K files
// After 30 days: files deleted automatically — cost doesn't compound
```

---

## Project 05: Multi-Tenant SaaS

Tenant isolation doesn't need to cost more — the RLS approach uses the same shared database infrastructure:

| Approach | Cost | Tenant Limit | Isolation |
|----------|------|-------------|-----------|
| Shared DB + RLS (this project) | $25-100/month | Unlimited | Row-level |
| Schema-per-tenant | $25-100/month | ~1000 tenants | Schema-level |
| DB-per-tenant | $25-100/month per tenant | Expensive at scale | Full isolation |

For most B2B SaaS products (< 500 tenants), shared DB + RLS is the right architecture. Schema-per-tenant is only needed when tenants have different schema requirements or compliance demands strict DB-level isolation.

**Per-tenant S3 usage tracking:**
```javascript
// Get per-tenant S3 storage (for billing dashboards)
const { Contents } = await s3.send(new ListObjectsV2Command({
  Bucket: BUCKET,
  Prefix: `tenants/${tenantId}/`,
}));
const totalBytes = Contents?.reduce((sum, obj) => sum + obj.Size, 0) || 0;
```

---

## Overall Cost Estimates (All 5 Projects Together)

Running all 5 projects on shared ECS cluster + minimal infrastructure:

| Component | Monthly Cost |
|-----------|-------------|
| ECS Fargate (5 services, 2 tasks each, SPOT mix) | ~$80 |
| RDS PostgreSQL db.t3.micro Multi-AZ | ~$50 |
| MongoDB Atlas M10 | ~$60 |
| ElastiCache cache.t3.micro (2 nodes) | ~$25 |
| S3 (100GB, all projects combined) | ~$5 |
| CloudFront (500GB egress) | ~$45 |
| NAT Gateway (2 AZs) | ~$65 |
| ALB | ~$20 |
| **Total estimate** | **~$350/month** |

To reduce for development/learning: use a single AZ (drop $33), share one Fargate cluster, use MongoDB Atlas free tier (M0), and stop non-production RDS when not in use.

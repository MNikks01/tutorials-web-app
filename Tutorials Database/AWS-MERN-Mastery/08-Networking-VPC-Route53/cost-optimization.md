# Module 08: VPC & Route 53 — Cost Optimization

## Cost Breakdown

| Resource | Cost | Notes |
|----------|------|-------|
| NAT Gateway | $0.045/hr + $0.045/GB | ~$33/month per NAT |
| VPC Endpoint (Gateway) | Free | S3, DynamoDB |
| VPC Endpoint (Interface) | ~$0.01/hr/AZ | Secrets Manager, ECR |
| Route 53 Hosted Zone | $0.50/month | Per zone |
| Route 53 DNS Queries | $0.40/million | First 1B queries |
| Route 53 Health Checks | $0.50/month | Basic; $1.00 HTTPS |
| VPC Flow Logs (to S3) | S3 storage rates | Cheaper than CloudWatch |
| VPC Flow Logs (to CW) | $0.50/GB ingested | Gets expensive fast |

## NAT Gateway Savings

**Single NAT (dev):** $33/month
**HA NAT (2 AZs, production):** $66/month

**Alternative:** NAT Instances — t3.nano costs ~$4/month. Not recommended for production (manual failover, no managed scaling) but fine for dev/staging.

**Biggest NAT cost driver: data processing.** Every GB through NAT costs $0.045.

Reduce NAT traffic:
1. Use S3 Gateway Endpoint (free) — eliminates S3 traffic through NAT
2. Use ECR Pull Through Cache + Interface Endpoint — Docker pulls stay in AWS network
3. Cache dependencies in Lambda layers rather than downloading on cold start
4. Use interface endpoints for high-volume Secrets Manager / SSM calls

## VPC Endpoint ROI

**Scenario:** 10 EC2 instances in private subnets, each making 100 Secrets Manager calls/day.

Without interface endpoint:
- Traffic goes through NAT Gateway
- 1,000 requests/day × 2KB avg = 2MB/day = 60MB/month
- NAT data processing: 60MB × $0.045/GB = $0.003/month (tiny)
- But: latency is ~2ms higher per call

With interface endpoint:
- Cost: $0.01/hr/AZ × 2 AZs = $14.40/month
- Benefit: traffic stays within AWS network, lower latency, no internet exposure

**Verdict:** Interface endpoints make sense for high-frequency internal calls and compliance requirements (private network), not purely for cost savings at small scale.

## Route 53 Cost Optimization

- Use **Alias records** for AWS resources — no per-query charge (vs regular A records)
- Health checks: evaluate which ones are truly needed. Each HTTPS check = $1/month
- **Avoid Route 53 Resolver** (DNS query logging) unless required for compliance — adds cost
- Consolidate multiple domains into minimal hosted zones

## VPC Flow Logs Cost Control

Send to S3 instead of CloudWatch:
```hcl
resource "aws_flow_log" "vpc" {
  vpc_id               = aws_vpc.main.id
  traffic_type         = "REJECT"  # Only rejected = 80% less volume than ALL
  log_destination_type = "s3"
  log_destination      = "arn:aws:s3:::your-flow-logs-bucket/vpc/"
}
```

Set S3 lifecycle to expire after 30 days:
```hcl
resource "aws_s3_bucket_lifecycle_configuration" "flow_logs" {
  bucket = aws_s3_bucket.flow_logs.id
  rule {
    id     = "expire-after-30-days"
    status = "Enabled"
    expiration { days = 30 }
  }
}
```

## Monthly Cost Estimate: Typical MERN App on AWS

| Environment | VPC Cost | Route 53 | Total/month |
|-------------|----------|----------|-------------|
| Dev (single NAT) | $33 | $0.50 | ~$34 |
| Staging (single NAT) | $33 | $0.50 | ~$34 |
| Production (HA, 2 NAT) | $66 | $2.50 | ~$69 |

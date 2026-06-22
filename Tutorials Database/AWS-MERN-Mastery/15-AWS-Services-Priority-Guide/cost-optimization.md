# Module 15 — AWS Services Priority Guide: Cost Optimization

## The Pareto Rule for AWS Costs

In a typical MERN stack, 80% of the bill comes from 4 services:

```
Service             Typical % of bill    Optimization impact
──────────────────────────────────────────────────────────────
EC2 / ECS Fargate   30–40%              High (Reserved, Spot)
RDS                 25–35%              High (right-size, Multi-AZ)
NAT Gateway         10–20%              High (VPC Endpoints, consolidate)
Data Transfer       5–15%               Medium (CloudFront, same-region)
Everything else     5–10%               Low
```

Optimize in this order. Fiddling with S3 storage class tiers won't move the needle if you're running oversized RDS instances.

---

## EC2 / ECS Fargate Optimization

### Reserved Instances (biggest lever)

On-demand pricing is the most expensive option. For stable, predictable workloads:

| Option | Commitment | Savings vs On-Demand |
|---|---|---|
| On-Demand | None | 0% |
| Reserved (1yr, no upfront) | 1 year | ~30–35% |
| Reserved (1yr, all upfront) | 1 year | ~40% |
| Reserved (3yr, all upfront) | 3 years | ~55–60% |
| Savings Plans | 1–3 year flexible | ~30–50% |

Use Savings Plans over Reserved Instances — they apply across instance families and sizes, so if you upgrade from t3.small to t3.medium, the savings plan still applies.

### Fargate Spot (60–70% savings for interruptible workloads)

```hcl
resource "aws_ecs_service" "workers" {
  capacity_provider_strategy {
    capacity_provider = "FARGATE_SPOT"
    weight            = 80   # 80% Spot
    base              = 0
  }
  capacity_provider_strategy {
    capacity_provider = "FARGATE"
    weight            = 20   # 20% On-demand (fallback)
    base              = 1    # Always at least 1 on-demand
  }
}
```

Use Fargate Spot for: background workers, image processors, batch jobs. Never for: the main HTTP API (Spot instances can be interrupted with 2min warning).

### Right-Sizing (often 40-50% waste)

```bash
# Check actual CPU/Memory utilization in CloudWatch
aws cloudwatch get-metric-statistics \
  --namespace AWS/ECS \
  --metric-name CPUUtilization \
  --dimensions Name=ClusterName,Value=my-cluster Name=ServiceName,Value=my-service \
  --start-time $(date -d '7 days ago' -u +%Y-%m-%dT%H:%M:%SZ) \
  --end-time $(date -u +%Y-%m-%dT%H:%M:%SZ) \
  --period 3600 \
  --statistics Average,Maximum
```

If average CPU < 20% and max < 50%, halve the CPU allocation. Most MERN apps are I/O bound (waiting on DB) and use very little CPU.

---

## RDS Optimization

### Right-Size the Instance Class

| Workload | Instance | vCPU | RAM | Cost |
|---|---|---|---|---|
| Dev/staging | db.t3.micro | 2 | 1 GB | ~$15/mo |
| Small prod | db.t3.small | 2 | 2 GB | ~$30/mo |
| Medium prod | db.t3.medium | 2 | 4 GB | ~$70/mo |
| High traffic | db.r6g.large | 2 | 16 GB | ~$185/mo |

Move to `r6g` (memory-optimized) only when PostgreSQL needs to cache the working set in RAM. For most MERN apps, `t3.medium` with Multi-AZ (`~$140/mo`) is the right production size.

### Aurora Serverless v2 (variable traffic)

For apps with unpredictable traffic, Aurora Serverless v2 scales between 0.5 and 128 ACUs (Aurora Capacity Units, ~2 GB RAM each):

```hcl
resource "aws_rds_cluster" "app" {
  engine         = "aurora-postgresql"
  engine_version = "15.4"
  serverlessv2_scaling_configuration {
    min_capacity = 0.5   # ~$0.06/hr when idle
    max_capacity = 4     # ~$0.48/hr at peak
  }
}
```

Cost: $0.12/ACU-hour. At 0.5 ACU continuous = ~$43/mo. Spikes to 4 ACU briefly cost very little. Compare to db.t3.medium Multi-AZ at ~$140/mo — Aurora Serverless wins for low/variable traffic.

---

## NAT Gateway Optimization

NAT Gateways are expensive: $0.045/GB processed + $0.045/hr per gateway.

### Replace S3 traffic with Gateway Endpoint (free)

```hcl
# S3 Gateway Endpoint — traffic to S3 bypasses NAT Gateway
resource "aws_vpc_endpoint" "s3" {
  vpc_id            = aws_vpc.main.id
  service_name      = "com.amazonaws.${var.aws_region}.s3"
  vpc_endpoint_type = "Gateway"
  route_table_ids   = [aws_route_table.private.id]
}
```

If your app uploads/downloads from S3 frequently (image processing, file uploads), this endpoint can eliminate most NAT Gateway data transfer costs. S3 Gateway Endpoints are free.

### Secrets Manager Interface Endpoint

```hcl
resource "aws_vpc_endpoint" "secretsmanager" {
  vpc_id              = aws_vpc.main.id
  service_name        = "com.amazonaws.${var.aws_region}.secretsmanager"
  vpc_endpoint_type   = "Interface"
  subnet_ids          = var.private_subnet_ids
  security_group_ids  = [aws_security_group.vpc_endpoints.id]
  private_dns_enabled = true
}
```

Interface endpoints cost $0.01/hr ($7.20/mo per AZ) but eliminate NAT Gateway costs for Secrets Manager calls. Break-even if you make > 160,000 Secrets Manager API calls/month through NAT.

---

## CloudFront and S3 Cost Optimization

### Cache Behavior Tuning

```
/api/*          → No caching (dynamic)           0% cache hit
/assets/*       → 1 year (hashed filenames)      95%+ cache hit
/*.html         → No-cache (always fresh)         0% cache hit
/images/*       → 1 week to 1 month              80%+ cache hit
```

Every cache hit is a request that doesn't reach your origin — saves EC2/ECS compute costs.

### S3 Lifecycle Rules (mandatory for any bucket that grows)

```hcl
resource "aws_s3_bucket_lifecycle_configuration" "uploads" {
  bucket = aws_s3_bucket.uploads.id

  rule {
    id     = "archive-old-uploads"
    status = "Enabled"

    transition {
      days          = 90
      storage_class = "STANDARD_IA"  # 30 days+ not accessed: 40% cheaper
    }
    transition {
      days          = 365
      storage_class = "GLACIER_IR"   # 1 year+ not accessed: 68% cheaper
    }
  }
}
```

---

## Cost Monitoring Setup

### AWS Cost Anomaly Detection (set up immediately)

```bash
aws ce create-anomaly-monitor \
  --anomaly-monitor '{"MonitorName":"MERN-App-Monitor","MonitorType":"DIMENSIONAL","MonitorDimension":"SERVICE"}'

aws ce create-anomaly-subscription \
  --anomaly-subscription '{
    "SubscriptionName": "DailyAlert",
    "MonitorArnList": ["<monitor-arn>"],
    "Subscribers": [{"Address": "your@email.com", "Type": "EMAIL"}],
    "Threshold": 20,
    "Frequency": "DAILY"
  }'
```

This alerts you when any service's daily spend deviates > 20% from normal. Catches runaway Lambda invocations, NAT Gateway egress spikes, or accidental large EC2 launches.

### Monthly Cost Breakdown Script

```bash
# See cost by service for current month
aws ce get-cost-and-usage \
  --time-period Start=$(date +%Y-%m-01),End=$(date +%Y-%m-%d) \
  --granularity MONTHLY \
  --metrics BlendedCost \
  --group-by Type=DIMENSION,Key=SERVICE \
  --query "ResultsByTime[0].Groups[?Metrics.BlendedCost.Amount>'0.50'].{Service:Keys[0],Cost:Metrics.BlendedCost.Amount}" \
  --output table
```

---

## Architecture Cost Summary

| Architecture | Monthly Cost | When to use |
|---|---|---|
| Startup (EC2 + RDS) | ~$35–60 | < 100 users/day, MVP |
| High-Availability | ~$180–250 | Business-critical, SLA needed |
| ECS Container | ~$250–350 | Team > 2 devs, frequent deploys |
| Multi-Region | ~$700–1,000+ | RTO < 5 min, global users |
| Multi-Tenant SaaS | ~$400–600 | B2B, data isolation required |

The biggest cost jump: single-AZ to Multi-AZ (+$70–130/mo for RDS alone). The second biggest: adding NAT Gateways in multiple AZs for HA ($65/mo per AZ pair). Budget for these before committing to HA architecture.

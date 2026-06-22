# Module 13 — Production Architectures: Cost Optimization

## Architecture Cost Benchmarks

| Architecture | Monthly Estimate | Primary Cost Drivers |
|---|---|---|
| Startup (Architecture 1) | $30–60 | EC2 t3.small + RDS t3.micro |
| High-Availability (Architecture 2) | $180–260 | Multi-AZ RDS + ALB + NAT Gateways ×2 |
| ECS Container (Architecture 3) | $250–350 | ECS Fargate + ECR + Container Insights |
| Multi-Region (Architecture 4) | $700–1,100 | Aurora Global + 2× NAT Gateways per region |
| Multi-Tenant SaaS (Architecture 5) | $400–600 | ECS + Aurora Serverless + Cognito MAUs |

The largest cost jump in each upgrade: Startup → HA is mostly the Multi-AZ RDS surcharge (~$70/mo) plus two NAT Gateways (~$65/mo). Every other service difference is secondary.

---

## Architecture 1: Startup Optimization

### Baseline cost breakdown (~$45/mo)

| Service | Spec | Cost |
|---|---|---|
| EC2 t3.small | 1 instance, on-demand | $16.57 |
| RDS db.t3.micro | Single-AZ, 20 GB gp3 | $14.82 |
| S3 | 50 GB + 5 GB egress | $1.30 |
| CloudFront | 10 GB transfer out | $0.85 |
| Route 53 | 1 hosted zone | $0.50 |
| Secrets Manager | 2 secrets | $0.80 |
| CloudWatch | Logs 5 GB/mo | $2.50 |
| **Total** | | **~$37/mo** |

### Optimizations

**1. Use EC2 t4g.small (ARM) — saves ~$4/mo**
ARM Graviton instances are 20% cheaper than x86 equivalents. Node.js runs natively on ARM.
```bash
# t3.small on-demand: $0.0208/hr = $15.18/mo
# t4g.small on-demand: $0.0168/hr = $12.26/mo (17% cheaper)
```

**2. 1-Year Reserved Instance — saves ~$5/mo**
If you're committed to keeping the server running for a year, buy a Reserved Instance.
```
t3.small on-demand:  $0.0208/hr = $15.18/mo
t3.small 1yr no-upfront: $0.013/hr = $9.49/mo  (37% savings)
```

**3. CloudWatch Log Retention — saves ~$1/mo**
Set 30-day retention (not "never expire") to avoid paying for logs indefinitely.

**4. RDS gp3 storage (already cheapest for < 1 TB)**
No action needed — gp3 is always cheaper than gp2. Confirm `storage_type = "gp3"` in Terraform.

---

## Architecture 2: High-Availability Optimization

### Baseline cost breakdown (~$220/mo)

| Service | Spec | Cost |
|---|---|---|
| EC2 t3.small ×2 | On-demand | $33 |
| ALB | + 10 GB LCU | $18 |
| RDS db.t3.medium | Multi-AZ, 20 GB gp3 | $97 |
| NAT Gateway ×2 | $0.045/hr each + 10 GB | $68 |
| S3 + CloudFront | Same as startup | $2 |
| Route 53 + health checks | 3 checks | $3 |
| **Total** | | **~$221/mo** |

### Optimizations

**1. Consolidate to 1 NAT Gateway in non-critical environments — saves $34/mo**

Two NAT Gateways provides AZ-level redundancy for outbound traffic. For most MERN apps, if one AZ's NAT goes down, your EC2/ECS instances in that AZ also can't serve traffic (they're also in that AZ). The dual-NAT benefit is marginal unless you have cross-AZ traffic.

```hcl
# Production: 1 NAT per AZ ($68/mo)
# Staging/non-critical: 1 NAT total ($34/mo)
resource "aws_nat_gateway" "main" {
  count         = var.environment == "production" ? length(var.azs) : 1
  subnet_id     = aws_subnet.public[count.index].id
  allocation_id = aws_eip.nat[count.index].id
}
```

**2. S3 Gateway Endpoint — eliminates S3 data transfer via NAT (free)**

```hcl
resource "aws_vpc_endpoint" "s3" {
  vpc_id            = aws_vpc.main.id
  service_name      = "com.amazonaws.${var.aws_region}.s3"
  vpc_endpoint_type = "Gateway"
  route_table_ids   = aws_route_table.private[*].id
}
```
If your app downloads images from S3 or uploads user files, all that traffic previously went through the NAT Gateway. The S3 endpoint routes it directly — free, faster.

**3. Reserved Instances for stable EC2 — saves ~$10/mo**

Two t3.small 1-year Reserved: saves ~37% vs on-demand.

**4. RDS Reserved — saves ~$35/mo**

Multi-AZ db.t3.medium 1-year reserved (no upfront): from $97 to ~$62/mo.

**Optimized total: ~$145/mo (35% savings)**

---

## Architecture 3: ECS Container Optimization

### Baseline cost breakdown (~$300/mo)

| Service | Spec | Cost |
|---|---|---|
| ECS Fargate | 2 tasks (0.5 vCPU, 1 GB each) | $29 |
| ECR | 5 images, 10 GB storage | $1 |
| ALB | Standard | $18 |
| RDS db.t3.medium Multi-AZ | | $97 |
| NAT Gateway ×2 | | $68 |
| ElastiCache t3.micro | Redis cache | $25 |
| Container Insights | Metrics + logs | $12 |
| **Total** | | **~$250/mo** |

### Optimizations

**1. Fargate Spot for background workers — saves 60–70%**

```hcl
# API tasks: FARGATE (on-demand, no interruption risk)
# Worker tasks: 80% FARGATE_SPOT + 20% FARGATE
resource "aws_ecs_service" "workers" {
  capacity_provider_strategy {
    capacity_provider = "FARGATE_SPOT"
    weight            = 4
    base              = 0
  }
  capacity_provider_strategy {
    capacity_provider = "FARGATE"
    weight            = 1
    base              = 1
  }
}
```

If 50% of your Fargate costs are worker tasks, Fargate Spot saves ~30% of total Fargate spend.

**2. Compute Savings Plans — saves ~20% on Fargate**

Fargate is not eligible for Reserved Instances, but is covered by Compute Savings Plans. A 1-year Compute Savings Plan covering your baseline Fargate spend saves ~20%.

**3. Auto Scaling to zero at night (dev/staging only)**

```hcl
resource "aws_appautoscaling_scheduled_action" "scale_down" {
  name               = "${var.app_name}-scale-down-night"
  service_namespace  = "ecs"
  resource_id        = "service/${var.cluster_name}/${var.service_name}"
  scalable_dimension = "ecs:service:DesiredCount"
  schedule           = "cron(0 22 * * ? *)"   # 10pm UTC
  scalable_target_action { min_capacity = 0; max_capacity = 0 }
}
resource "aws_appautoscaling_scheduled_action" "scale_up" {
  name               = "${var.app_name}-scale-up-morning"
  schedule           = "cron(0 7 * * ? *)"    # 7am UTC
  scalable_target_action { min_capacity = 1; max_capacity = 5 }
}
```

Cuts 8 hours/day = 33% of Fargate costs for dev/staging environments.

---

## Architecture 4: Multi-Region Optimization

### Baseline cost (~$900/mo)

The dominant costs are duplicated per region:

| Service | Primary | Secondary | Total |
|---|---|---|---|
| ECS Fargate | $30 | $15 (standby) | $45 |
| Aurora Global | $185 (writer) | $130 (reader) | $315 |
| NAT Gateways | $68 | $68 | $136 |
| ALB | $18 | $18 | $36 |
| CloudFront | $20 (global) | — | $20 |
| Route 53 | $10 (health checks) | — | $10 |
| **Total** | | | **~$562/mo** |

### Optimizations

**1. Standby region at minimum capacity**

Keep secondary region's ECS at 1 task (not scaled for traffic). It warms up during failover.

**2. Aurora Global — use 1 secondary cluster, not 2**

Each Aurora Global secondary region adds ~$130/mo. Start with 1 secondary unless RTO requires 2.

**3. Route 53 health check interval — use 30s instead of 10s**

```hcl
resource "aws_route53_health_check" "api" {
  request_interval = 30   # Default; 10s costs 3x more ($3/mo vs $1/mo per check)
}
```

**4. Reserved Instances for predictable baseline**

If primary region runs consistently, 1-year Reserved for the EC2/RDS baseline.

---

## Architecture 5: Multi-Tenant SaaS Optimization

### Cost levers specific to SaaS

**1. Aurora Serverless v2 for variable tenant load**

A SaaS with 50 tenants doesn't run 50 databases — all tenants share one Aurora cluster via RLS. Aurora Serverless v2 scales from 0.5 to 16 ACUs based on actual load:

```hcl
resource "aws_rds_cluster" "saas" {
  serverlessv2_scaling_configuration {
    min_capacity = 1.0   # ~$0.12/hr at rest
    max_capacity = 16.0  # Scales during peak
  }
}
```

At 1 ACU continuous: ~$87/mo. Compared to db.r6g.large: ~$250/mo. For most early-stage SaaS, Serverless v2 is 60% cheaper.

**2. Cognito MAU pricing awareness**

Cognito charges $0.0055/MAU after the first 50,000 free MAUs. At 10,000 users: free. At 100,000 users: $275/mo. Plan for this in your SaaS pricing.

**3. Shared infrastructure across tenants**

The core value of Architecture 5 is that one ECS cluster + one Aurora cluster serves all tenants. Per-tenant resource isolation via RLS and Cognito custom attributes — not separate databases or clusters. This is why SaaS at $500/mo can serve 50+ tenants, while per-tenant infrastructure would cost $50/tenant/mo.

---

## Cost Monitoring for All Architectures

### Set a budget alarm immediately

```bash
aws budgets create-budget \
  --account-id $(aws sts get-caller-identity --query Account --output text) \
  --budget '{
    "BudgetName": "Monthly-MERN-Budget",
    "BudgetLimit": { "Amount": "300", "Unit": "USD" },
    "TimeUnit": "MONTHLY",
    "BudgetType": "COST"
  }' \
  --notifications-with-subscribers '[{
    "Notification": {
      "NotificationType": "ACTUAL",
      "ComparisonOperator": "GREATER_THAN",
      "Threshold": 80
    },
    "Subscribers": [{ "SubscriptionType": "EMAIL", "Address": "you@example.com" }]
  }]'
```

This alerts at 80% of your monthly budget. Prevents bill shock before it happens.

### Weekly cost review query

```bash
# Show last 4 weeks cost trend by service
aws ce get-cost-and-usage \
  --time-period Start=$(date -d '28 days ago' +%Y-%m-%d),End=$(date +%Y-%m-%d) \
  --granularity WEEKLY \
  --metrics BlendedCost \
  --group-by Type=DIMENSION,Key=SERVICE \
  --query "ResultsByTime[].{Week:TimePeriod.Start, Groups:Groups[?Metrics.BlendedCost.Amount>'5.00']}" \
  --output json
```

# Module 13: Cost Calculator — MERN App on AWS

## Architecture Cost Comparison

| Architecture | Monthly Cost | Use Case |
|-------------|-------------|----------|
| 1. Startup MVP | $35-65 | < 1k DAU, idea validation |
| 2. Standard Production | $120-200 | 1k-10k DAU, small business |
| 3. High Traffic | $400-800 | 10k-100k DAU, growing product |
| 4. Enterprise | $1,500-4,000 | 100k+ DAU, SLA required |
| 5. Multi-Tenant SaaS | $600-2,000 | B2B, per-tenant isolation |

---

## Architecture 1: Startup MVP Cost Breakdown

| Service | Config | Monthly |
|---------|--------|---------|
| EC2 t3.small | 1 instance, 24/7 | $15.33 |
| Elastic IP | 1 EIP | $3.65 |
| S3 (frontend) | 1GB storage + 10GB transfer | $0.12 |
| CloudFront | 50GB transfer | $4.25 |
| Route 53 | 1 hosted zone | $0.50 |
| ACM | SSL certificate | Free |
| MongoDB Atlas M0 | Free tier | Free |
| CloudWatch | Basic monitoring | Free |
| **Total** | | **~$24/month** |

Upgrade to Atlas M2 ($9/month) or M5 ($57/month) when you outgrow M0.

---

## Architecture 2: Standard Production

| Service | Config | Monthly |
|---------|--------|---------|
| EC2 t3.medium × 2 | Behind ALB, 2 AZs | $67 |
| ALB | 1 ALB, 1GB processed | $18 |
| RDS PostgreSQL t3.small | Single-AZ | $28 |
| NAT Gateway | 1 NAT + 5GB data | $36 |
| S3 + CloudFront | 10GB storage, 100GB CDN | $10 |
| Route 53 + Secrets Manager | — | $2 |
| **Total** | | **~$161/month** |

---

## Architecture 3: High Traffic

| Service | Config | Monthly |
|---------|--------|---------|
| ECS Fargate | 2 tasks × 0.5 vCPU × 1GB | $36 |
| ECS Fargate (scaled avg 4 tasks) | Average load | $72 |
| ALB | 1 ALB, 10GB processed | $23 |
| RDS PostgreSQL db.t3.medium | Multi-AZ | $132 |
| ElastiCache t3.micro | 1 node Redis | $13 |
| NAT Gateway × 2 | HA, 20GB data | $75 |
| S3 + CloudFront | 50GB storage, 500GB CDN | $48 |
| ECR | 5GB image storage | $0.50 |
| CloudWatch | 5GB logs, 10 alarms | $5 |
| Route 53 + ACM + SSM | — | $3 |
| **Total** | | **~$372/month** |

---

## Per-Component Calculator

### EC2 Instances
```
t3.nano:   $3.80/month   (2 vCPU, 0.5 GB) — not for production
t3.micro:  $7.59/month   (2 vCPU, 1 GB)   — dev only
t3.small:  $15.18/month  (2 vCPU, 2 GB)   — MVP
t3.medium: $33.70/month  (2 vCPU, 4 GB)   — standard
t3.large:  $67.39/month  (2 vCPU, 8 GB)   — busy API
c7g.large: $57.74/month  (2 vCPU, 4 GB)   — CPU-optimized (Node.js)
```

### ECS Fargate (per task, 24/7)
```
Formula: (vCPU × $0.04048 + GB × $0.004445) × 720 hours

0.25 vCPU / 0.5 GB:  $8.90/month
0.5  vCPU / 1 GB:   $17.81/month
1    vCPU / 2 GB:   $35.61/month
2    vCPU / 4 GB:   $71.22/month

Fargate Spot (70% discount):
0.5 vCPU / 1 GB:    ~$5.34/month
```

### RDS PostgreSQL
```
db.t3.micro:  Single-AZ $14/month  | Multi-AZ $28/month
db.t3.small:  Single-AZ $28/month  | Multi-AZ $56/month
db.t3.medium: Single-AZ $66/month  | Multi-AZ $132/month
db.r6g.large: Single-AZ $175/month | Multi-AZ $350/month

Storage: $0.115/GB-month (gp2) or $0.115/GB-month (gp3, better performance)
Backups: 7 days free, $0.095/GB-month after retention window
```

### NAT Gateway
```
Fixed:      $0.045/hour × 720 = $32.40/month
Data:       $0.045/GB processed
1 NAT + 10GB data: ~$32.85/month
2 NAT (HA) + 10GB data: ~$66/month

Optimization: S3 Gateway Endpoint (free) removes S3 traffic from NAT
```

### CloudFront
```
First 10TB/month: $0.0085/GB (US/EU)
Requests: $0.0075/10,000 HTTPS requests

100GB/month: $0.85
1TB/month:   $8.50
10TB/month:  $85.00
```

### MongoDB Atlas (for comparison)
```
M0 (Free):  0 — limited to 512MB, shared cluster
M2:         $9/month
M5:         $57/month  — 2GB dedicated, good for most apps
M10:        $57/month  — 2GB dedicated, better performance
M20:        $105/month — 8GB dedicated
M30:        $185/month — 8GB dedicated, production-ready
```

---

## Cost Optimization Quick Wins

| Action | Monthly Savings | Effort |
|--------|----------------|--------|
| Reserved Instances (1yr, EC2) | 30-40% | Low |
| Fargate Spot for non-critical tasks | 70% of Spot tasks | Low |
| S3 Intelligent Tiering | 20-40% on storage | None |
| CloudFront PriceClass_100 (US/EU only) | ~40% | Low |
| Single NAT Gateway (dev) | $32/month | Low |
| Set log retention (30 days) | Varies | Low |
| RDS Single-AZ (non-prod) | 50% | Low |
| Compute Savings Plans (1yr) | 20-52% | Low |
| Right-size instances (use metrics) | 20-40% | Medium |
| Use Graviton (ARM) instances | 10-20% | Medium |

## AWS Cost Anomaly Detection (Set This Up Now)

```bash
# Create cost monitor (free)
aws ce create-anomaly-monitor \
  --anomaly-monitor '{
    "MonitorName": "mern-cost-monitor",
    "MonitorType": "DIMENSIONAL",
    "MonitorDimension": "SERVICE"
  }'

# Create alert: notify when anomaly > $10
aws ce create-anomaly-subscription \
  --anomaly-subscription '{
    "SubscriptionName": "mern-cost-alert",
    "Threshold": 10,
    "Frequency": "DAILY",
    "MonitorArnList": ["arn:aws:ce::ACCOUNT:anomalymonitor/XXX"],
    "Subscribers": [{
      "Address": "your-email@domain.com",
      "Type": "EMAIL"
    }]
  }'
```

This catches runaway costs before your bill arrives.

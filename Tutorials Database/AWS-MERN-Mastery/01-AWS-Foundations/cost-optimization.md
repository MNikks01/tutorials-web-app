# Module 01: Cost Optimization — AWS Foundations

## The Golden Rules of AWS Cost Management

```
Rule 1: You pay for what runs, not what you use
Rule 2: Data transfer costs money (often overlooked)
Rule 3: Tags are your cost tracking superpower
Rule 4: The Free Tier has limits — know them
Rule 5: Turn off development resources when not in use
```

---

## Free Tier — What's Actually Free

### Always Free (Never Expires)
| Service | Limit | MERN Use Case |
|---------|-------|---------------|
| Lambda | 1M requests + 400K GB-sec/month | Serverless functions |
| DynamoDB | 25 GB + 25 WCU + 25 RCU | NoSQL database |
| CloudFront | 1 TB transfer + 10M requests | React app delivery |
| Cognito | 50,000 MAUs | User authentication |
| SES | 62,000 emails/month (from EC2) | Transactional email |
| CloudWatch | 10 metrics, 10 alarms, 5 GB logs | Basic monitoring |
| SNS | 1M publishes + 100K notifications | Notifications |
| SQS | 1M requests | Message queues |
| API Gateway | 1M REST API calls/month | API management |

### 12 Months Free (From Account Creation)
| Service | Limit |
|---------|-------|
| EC2 t2.micro | 750 hours/month |
| S3 | 5 GB, 20K GET requests, 2K PUT requests |
| RDS db.t2.micro | 750 hours/month, 20 GB storage |
| ELB | 750 hours/month |
| ElastiCache cache.t2.micro | 750 hours/month |

### Free Tier Traps (Things That Are NOT Free)
```
⚠️  NAT Gateway: $0.045/hour + $0.045/GB data processed
    (A running NAT Gateway costs $32/month minimum!)

⚠️  Multi-AZ RDS: 2x the single-AZ price

⚠️  Data transfer between regions: $0.02/GB

⚠️  Data transfer OUT to internet: first 100 GB free, then $0.09/GB

⚠️  Elastic IP not attached to a running instance: $0.005/hour

⚠️  AWS Support plans: $29/month minimum (Developer plan)
    (Basic support is free — use it for learning)
```

---

## Cost Calculator: Small MERN App

### Scenario: Startup MVP with 1,000 daily users

```
┌──────────────────────────────────────────────────────────┐
│  COMPONENT         │  RESOURCE          │  MONTHLY COST  │
├──────────────────────────────────────────────────────────┤
│  Node.js API       │  EC2 t3.small      │  $15.18        │
│  (1 instance)      │  (720 hrs/mo)      │                │
├──────────────────────────────────────────────────────────┤
│  Database          │  MongoDB Atlas     │  $0 (free tier)│
│                    │  or RDS t3.micro   │  $25.92        │
├──────────────────────────────────────────────────────────┤
│  React Frontend    │  S3 (10 GB)        │  $0.23         │
│                    │  + CloudFront      │  $0 (free tier)│
├──────────────────────────────────────────────────────────┤
│  Domain            │  Route 53          │  $0.50         │
├──────────────────────────────────────────────────────────┤
│  Uploads           │  S3 (20 GB)        │  $0.46         │
├──────────────────────────────────────────────────────────┤
│  Auth              │  Cognito (<50K MAU)│  $0            │
├──────────────────────────────────────────────────────────┤
│  TOTAL (with RDS)  │                    │  ~$42/month    │
│  TOTAL (with Atlas)│                    │  ~$17/month    │
└──────────────────────────────────────────────────────────┘
```

### Scenario: Scaling to 10,000 daily users

```
┌──────────────────────────────────────────────────────────┐
│  Node.js API       │  2x EC2 t3.medium  │  $60.74        │
│                    │  + ALB             │  $16.20        │
├──────────────────────────────────────────────────────────┤
│  Database          │  RDS t3.medium     │  $60.74        │
│                    │  Multi-AZ          │  x2 = $121.48  │
├──────────────────────────────────────────────────────────┤
│  React Frontend    │  S3 + CloudFront   │  $5-15         │
├──────────────────────────────────────────────────────────┤
│  Networking        │  NAT Gateway       │  $35-50        │
├──────────────────────────────────────────────────────────┤
│  TOTAL             │                    │  ~$240-280/mo  │
└──────────────────────────────────────────────────────────┘
```

---

## Cost Optimization Strategies

### Strategy 1: Right-Size Your Instances

```
Most developers over-provision during development.

WRONG:  Use t3.large because "it might need resources"
RIGHT:  Start with t3.micro → monitor → upgrade only if needed

EC2 Pricing (us-east-1, on-demand):
- t3.micro:  $0.0104/hr = $7.59/month
- t3.small:  $0.0208/hr = $15.18/month
- t3.medium: $0.0416/hr = $30.37/month
- t3.large:  $0.0832/hr = $60.74/month

For a Node.js API serving 1,000 users/day: t3.small is usually fine.
```

### Strategy 2: Stop Dev Instances When Not Working

```bash
# Create a script to stop non-production instances
#!/bin/bash
# stop-dev-resources.sh

echo "Stopping development EC2 instances..."
aws ec2 stop-instances --instance-ids \
  $(aws ec2 describe-instances \
    --filters "Name=tag:Environment,Values=development" \
              "Name=instance-state-name,Values=running" \
    --query 'Reservations[*].Instances[*].InstanceId' \
    --output text)

echo "Dev instances stopped. Estimated savings: ~$15/day"
```

```bash
# Or use AWS Instance Scheduler (free service)
# It automatically stops instances on a schedule
# e.g., Stop dev at 8pm, start at 8am Mon-Fri
```

### Strategy 3: Use Reserved Instances for Stable Workloads

```
On-Demand vs Reserved Pricing (t3.small, us-east-1):

On-Demand:    $0.0208/hr = $15.18/month = $182/year
1-yr Reserved: $0.0138/hr = $10.07/month = $121/year  (34% savings)
3-yr Reserved: $0.0094/hr = $6.86/month  = $82/year   (55% savings)

When to use Reserved Instances:
✅ Production database (always running)
✅ Core API servers (stable traffic)
❌ Development servers (should stop when not needed)
❌ Variable workloads (use Auto Scaling instead)
```

### Strategy 4: Use Spot Instances for Batch Jobs

```
Spot Instances = spare AWS capacity at 60-90% discount
Caveat: AWS can terminate them with 2-minute warning

Perfect for MERN developers:
✅ Image processing jobs
✅ Nightly data imports
✅ Running tests in CI/CD
✅ Database migrations
❌ Web API servers (need to be always available)
❌ Production databases
```

### Strategy 5: S3 Lifecycle Rules

```bash
# Auto-archive or delete old files
aws s3api put-bucket-lifecycle-configuration \
  --bucket my-mern-uploads \
  --lifecycle-configuration '{
    "Rules": [
      {
        "ID": "ArchiveOldUploads",
        "Status": "Enabled",
        "Filter": {"Prefix": "temp-uploads/"},
        "Expiration": {"Days": 7},
        "Comment": "Delete temporary uploads after 7 days"
      },
      {
        "ID": "ArchiveOldImages",
        "Status": "Enabled",
        "Filter": {"Prefix": "archived/"},
        "Transitions": [
          {
            "Days": 30,
            "StorageClass": "STANDARD_IA"  
          },
          {
            "Days": 90,
            "StorageClass": "GLACIER"
          }
        ]
      }
    ]
  }'

# Cost comparison for S3 storage classes:
# Standard:         $0.023/GB/month
# Standard-IA:      $0.0125/GB/month (46% cheaper, infrequent access)
# Glacier Instant:  $0.004/GB/month  (83% cheaper, ms retrieval)
# Glacier:          $0.0036/GB/month (84% cheaper, hours retrieval)
```

### Strategy 6: CloudFront Caching (Reduce S3 Costs)

```
S3 GET request: $0.0004 per 1,000 requests
CloudFront GET request: $0.0075 per 10,000 requests (cache hits: FREE)

If 90% of requests are cache hits:
- 100,000 requests to S3: $0.04
- 100,000 requests via CloudFront (90% cached): $0.00075
  (10,000 origin requests at $0.0004/1,000 = $0.004)
  
CloudFront is cheaper AND faster. Use it always.
```

### Strategy 7: Use AWS Cost Anomaly Detection (Free)

```
1. AWS Console → Cost Management → Cost Anomaly Detection
2. Create a monitor → All AWS services
3. Alert threshold: 20% increase or $10 increase
4. Email alert

This catches:
- Runaway Lambda executions
- Forgotten running instances
- DDoS attacks causing bandwidth costs
- Misconfigured services
```

---

## Monthly Cost Audit Script

```bash
#!/bin/bash
# monthly-cost-audit.sh

echo "===== AWS Monthly Cost Audit ====="
echo ""

# Get current month's cost
MONTH_START=$(date -d "$(date +%Y-%m-01)" +%Y-%m-%d 2>/dev/null || date -v1d +%Y-%m-%d)
MONTH_END=$(date +%Y-%m-%d)

echo "📊 Cost by Service (Current Month):"
aws ce get-cost-and-usage \
  --time-period Start=$MONTH_START,End=$MONTH_END \
  --granularity MONTHLY \
  --metrics "BlendedCost" \
  --group-by Type=DIMENSION,Key=SERVICE \
  --query 'ResultsByTime[0].Groups[?Metrics.BlendedCost.Amount>`0.01`].[Keys[0],Metrics.BlendedCost.Amount]' \
  --output table

echo ""
echo "🖥️  Running EC2 Instances:"
aws ec2 describe-instances \
  --filters "Name=instance-state-name,Values=running" \
  --query 'Reservations[*].Instances[*].[InstanceId,InstanceType,LaunchTime,Tags[?Key==`Environment`].Value|[0]]' \
  --output table

echo ""
echo "🗄️  Running RDS Instances:"
aws rds describe-db-instances \
  --query 'DBInstances[*].[DBInstanceIdentifier,DBInstanceClass,DBInstanceStatus,MultiAZ]' \
  --output table

echo ""
echo "🌐 Unattached Elastic IPs (paying for these!):"
aws ec2 describe-addresses \
  --filters "Name=domain,Values=vpc" \
  --query 'Addresses[?!InstanceId].[PublicIp,AllocationId]' \
  --output table
```

---

## Cost Tags Strategy

```bash
# Required tags for every resource:
Environment = production | staging | development
Project     = my-app-name
Service     = api | frontend | database | cdn
Owner       = engineer-name@company.com

# Enable tag-based cost allocation:
# AWS Console → Billing → Cost Allocation Tags
# Activate your tags (takes 24 hrs to show in Cost Explorer)

# Then in Cost Explorer, filter by:
# - Project = my-app → See total spend per project
# - Environment = development → See dev spend to cut
# - Service = database → See DB costs specifically
```

---

## Free Tools to Monitor AWS Costs

| Tool | Cost | What It Does |
|------|------|--------------|
| AWS Cost Explorer | Free | Visualize and analyze costs |
| AWS Budgets | Free (2 budgets) | Alerts when budget exceeded |
| Cost Anomaly Detection | Free | AI detects unusual spend |
| AWS Trusted Advisor | Free (basic) | Cost optimization recommendations |
| CloudWatch Billing Alarm | Free | Alert on billing threshold |
| Infracost (open source) | Free | Shows Terraform cost changes |

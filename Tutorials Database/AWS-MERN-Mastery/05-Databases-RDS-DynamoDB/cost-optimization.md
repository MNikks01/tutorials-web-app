# Module 05: Databases — Cost Optimization

## RDS Pricing (us-east-1, 2024)

| Instance | vCPU | RAM | On-Demand/hr | Reserved 1yr | Reserved 3yr |
|---------|------|-----|-------------|-------------|-------------|
| db.t3.micro | 2 | 1GB | $0.017 | $0.011 | $0.007 |
| db.t3.small | 2 | 2GB | $0.034 | $0.021 | $0.014 |
| db.t3.medium | 2 | 4GB | $0.068 | $0.042 | $0.027 |
| db.r6g.large | 2 | 16GB | $0.240 | $0.145 | $0.095 |

| Storage | Cost |
|---------|------|
| gp3 | $0.115/GB/month |
| io1 | $0.125/GB + $0.10/IOPS |
| Snapshots | $0.095/GB/month |
| Multi-AZ I/O | Free (no longer charged) |

## DynamoDB Pricing

| Mode | Reads | Writes |
|------|-------|--------|
| On-demand | $0.25 per million RCUs | $1.25 per million WCUs |
| Provisioned | $0.00013/RCU/hr | $0.00065/WCU/hr |

| Storage | $0.25/GB/month |
|---------|---------------|

## Monthly Cost Estimate

```
Scenario: Small production app (500 DAU)

RDS db.t3.micro Single-AZ:
  Instance: $0.017 × 730hrs = $12.41
  Storage: 20GB × $0.115 = $2.30
  Backups: 7-day retention (free up to DB size)
  Total: ~$15/month

RDS db.t3.micro Multi-AZ (recommended for production):
  Instance: $0.034 × 730hrs = $24.82 (2× for standby)
  Storage: 20GB × $0.115 = $2.30
  Total: ~$27/month

DynamoDB (sessions + activity):
  On-demand: 1M reads × $0.25 + 500K writes × $1.25 = $0.875
  Storage: 1GB × $0.25 = $0.25
  Total: ~$1/month

MongoDB Atlas M0 (free):
  Dev: $0
  Prod M10: $57/month (shared) or $0.09/hr dedicated

Recommended stack for early stage:
  MongoDB Atlas M0 (free) + DynamoDB on-demand: ~$1/month total
  Add RDS only when you need relational features
```

## Stop Dev RDS Instances

RDS instances automatically restart after 7 days in stopped state, but stopping/starting is free.

```bash
#!/bin/bash
# stop-dev-databases.sh — run at end of workday

DEV_INSTANCES=$(aws rds describe-db-instances \
  --query 'DBInstances[?TagList[?Key==`Environment` && Value==`dev`]].DBInstanceIdentifier' \
  --output text)

for instance in $DEV_INSTANCES; do
  STATUS=$(aws rds describe-db-instances --db-instance-identifier $instance \
    --query 'DBInstances[0].DBInstanceStatus' --output text)
  if [ "$STATUS" = "available" ]; then
    echo "Stopping $instance..."
    aws rds stop-db-instance --db-instance-identifier $instance
  fi
done

echo "Dev RDS instances stopped. Saves $0.017/hr per db.t3.micro"
```

Add to crontab: `0 20 * * 1-5 /opt/scripts/stop-dev-databases.sh` (weekdays at 8pm)

## Reserved Instance Savings

```
db.t3.micro, Single-AZ, 1-year Reserved (no upfront):
  On-demand: $0.017/hr × 8760hrs = $148.92/year
  Reserved:  $0.011/hr × 8760hrs = $96.36/year
  Savings: $52.56/year (35%)

db.t3.small, Single-AZ, 3-year Reserved (partial upfront):
  On-demand: $0.034/hr × 26280hrs = $894/3 years
  Reserved:  $0.014/hr + $180 upfront = $548/3 years
  Savings: $346/3 years (39%)

Break-even: Purchase reserved if instance will run >6 months
```

## DynamoDB On-Demand vs Provisioned Capacity

```
When to use On-Demand:
  - Traffic is unpredictable or spiky
  - New apps with unknown load
  - Dev/test environments
  - Cost: pay per actual request

When to use Provisioned:
  - Traffic is predictable, steady
  - You can forecast RCU/WCU
  - Cost: pay for reserved capacity (cheaper per unit but always charged)

Example: 1M reads/day consistent traffic
  On-demand: 1M × $0.25/million = $0.25/day
  Provisioned: 12 RCU/s (1M/86400) → 12 × 730hrs × $0.00013 = $1.14/month

Break-even: if consistently using >40% of provisioned capacity, provisioned is cheaper
```

## Right-Size RDS

```bash
# Check average CPU and connection utilization over 2 weeks
aws cloudwatch get-metric-statistics \
  --namespace AWS/RDS \
  --metric-name CPUUtilization \
  --dimensions Name=DBInstanceIdentifier,Value=mern-postgres-prod \
  --start-time $(date -u -d '14 days ago' +%Y-%m-%dT%H:%M:%SZ) \
  --end-time $(date -u +%Y-%m-%dT%H:%M:%SZ) \
  --period 86400 \
  --statistics Average Maximum \
  --query 'sort_by(Datapoints, &Timestamp)[*].{Day:Timestamp,Avg:Average,Max:Maximum}' \
  --output table

# If max CPU < 20% over 2 weeks → consider downsizing instance class
# If CPU consistently >70% → upsize
```

# Module 02: EC2 & Backend Deployment — Cost Optimization

## EC2 Instance Type Selection

| Instance | vCPU | RAM | $/month (on-demand) | Best for |
|----------|------|-----|---------------------|----------|
| t3.micro | 2 | 1GB | $7.59 | Dev/test only |
| t3.small | 2 | 2GB | $15.18 | MVP, < 500 DAU |
| t3.medium | 2 | 4GB | $30.37 | 500–5K DAU |
| t3.large | 2 | 8GB | $60.74 | 5K–20K DAU |
| t3.xlarge | 4 | 16GB | $121.47 | Consider ECS instead |
| c6g.medium | 2 | 4GB | $24.82 | CPU-intensive (Graviton2, 20% cheaper) |

**Rule:** T-series (burstable) is almost always right for MERN APIs. Node.js is I/O-bound, not CPU-bound.

## Stop Development Instances Automatically

```bash
# scripts/stop-dev-instances.sh
# Run via cron: 0 20 * * 1-5 (8pm weekdays)

INSTANCE_IDS=$(aws ec2 describe-instances \
  --filters "Name=tag:Environment,Values=development" \
            "Name=instance-state-name,Values=running" \
  --query 'Reservations[].Instances[].InstanceId' \
  --output text)

if [ -n "$INSTANCE_IDS" ]; then
  echo "Stopping instances: $INSTANCE_IDS"
  aws ec2 stop-instances --instance-ids $INSTANCE_IDS
fi
```

**Savings:** A t3.small running 24/7 = $15.18/month. Running 8am–8pm weekdays only = ~$6.07/month. **60% saving.**

## Right-Size Before You Upsize

```bash
# Check actual CPU usage over 2 weeks before upgrading instance type
aws cloudwatch get-metric-statistics \
  --namespace AWS/EC2 \
  --metric-name CPUUtilization \
  --dimensions Name=InstanceId,Value=i-YOUR_INSTANCE_ID \
  --start-time $(date -u -d '14 days ago' +%Y-%m-%dT%H:%M:%SZ) \
  --end-time $(date -u +%Y-%m-%dT%H:%M:%SZ) \
  --period 86400 \
  --statistics Average,Maximum \
  --query 'sort_by(Datapoints, &Timestamp)[*].{date:Timestamp,avg:Average,max:Maximum}'
```

If max CPU over 2 weeks is < 40%, you're on an instance that's too large.

## Reserved Instances — Save 30-60%

| Commitment | t3.small saving | t3.medium saving |
|-----------|----------------|-----------------|
| On-demand | $15.18/mo | $30.37/mo |
| 1-year RI (no upfront) | $10.22/mo (-33%) | $20.44/mo (-33%) |
| 3-year RI (no upfront) | $6.64/mo (-56%) | $13.28/mo (-56%) |

**When to buy:** Once your app has been in production for 2+ weeks and you know the instance type is right.

## Cost of Common Operations

| Operation | Cost |
|-----------|------|
| EC2 t3.small (24/7, 1 month) | $15.18 |
| Elastic IP (attached) | $0.00 |
| Elastic IP (unattached) | $3.60/month |
| EBS gp3 20GB | $1.60/month |
| EBS snapshot 20GB | $0.10/month |
| Data transfer out (first 100GB) | $9.00 |
| Data transfer between AZs | $0.01/GB each way |

## Monthly Cost Estimates

### Scenario 1: MVP (< 1K DAU)
```
EC2 t3.small         $15.18
EBS gp3 20GB         $1.60
Elastic IP           $0.00
Data transfer 10GB   $0.90
Total                ~$18/month
(+ MongoDB Atlas M0 free, Route 53 $0.50, ACM free)
```

### Scenario 2: Growing App (1K–10K DAU)
```
EC2 t3.medium        $30.37
EBS gp3 30GB         $2.40
Elastic IP           $0.00
Data transfer 50GB   $4.50
CloudWatch           $3.00
Total                ~$40/month
```

### Scenario 3: When to Move to ECS
At ~$80+/month on EC2 (t3.large), compare:
- EC2 t3.large 24/7 = $60.74/month (single AZ, no auto-scale)
- ECS Fargate 2× tasks (0.5vCPU/1GB) = $28.80/month + NAT $32 = $60.80/month (multi-AZ, auto-scale)

ECS breaks even at t3.large. Above that, ECS wins on reliability even if cost is similar.

## EBS Volume Optimization

```bash
# Always use gp3 instead of gp2 — same performance, 20% cheaper
# Check if any volumes are still gp2:
aws ec2 describe-volumes \
  --filters "Name=volume-type,Values=gp2" \
  --query 'Volumes[*].{ID:VolumeId,Size:Size,State:State}'

# Modify to gp3 (online, no downtime):
aws ec2 modify-volume \
  --volume-id vol-YOUR_VOL_ID \
  --volume-type gp3
```

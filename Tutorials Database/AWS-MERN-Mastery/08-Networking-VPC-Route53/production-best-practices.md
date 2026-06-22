# Module 08: VPC & Route 53 — Production Best Practices

## VPC Design Checklist

- [ ] 3-tier subnet layout: public / private / database
- [ ] At least 2 AZs for all tiers (HA)
- [ ] /16 VPC CIDR (enough IPs to scale)
- [ ] NAT Gateway per AZ (production), single NAT (dev)
- [ ] S3 Gateway Endpoint (free, removes S3 traffic from NAT)
- [ ] Interface Endpoints for Secrets Manager, ECR, STS (if VPC-locked ECS/Lambda)
- [ ] Security groups follow least-privilege (no 0.0.0.0/0 except 80/443 on ALB)
- [ ] No RDS/DB instances in public subnets
- [ ] VPC Flow Logs enabled → S3 or CloudWatch (for incident investigation)

## Route 53 Best Practices

- [ ] Alias records for root domain → ALB/CloudFront (not CNAME)
- [ ] Health checks on critical endpoints
- [ ] TTL: 300 for A records (fast failover), 86400 for stable CNAMEs
- [ ] Use private hosted zone for internal service discovery within VPC
- [ ] Enable DNSSEC for the hosted zone (prevents DNS spoofing)
- [ ] Set up latency-based routing for multi-region deployments

## VPC Flow Logs (Security Audit)

```hcl
resource "aws_flow_log" "vpc" {
  vpc_id          = aws_vpc.main.id
  traffic_type    = "ALL"  # ACCEPT, REJECT, or ALL
  iam_role_arn    = aws_iam_role.flow_log.arn
  log_destination = aws_cloudwatch_log_group.vpc_flow.arn
}

resource "aws_cloudwatch_log_group" "vpc_flow" {
  name              = "/aws/vpc/flow-logs/${var.project}"
  retention_in_days = 30
}
```

Query rejected traffic to detect scan/attack attempts:
```
# CloudWatch Logs Insights query for rejected traffic
fields @timestamp, srcAddr, dstAddr, dstPort, action
| filter action = "REJECT"
| stats count(*) as rejectCount by srcAddr, dstPort
| sort rejectCount desc
| limit 20
```

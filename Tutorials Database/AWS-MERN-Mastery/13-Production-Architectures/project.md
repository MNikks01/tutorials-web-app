# Module 13 — Production Architectures: Capstone Project

## Project: Choose Your Architecture and Deploy

Select the architecture tier that matches your current project requirements and deploy a full MERN stack using Terraform. Then document your decisions.

---

## Deliverables

### Deliverable 1: Architecture Decision Record (ADR)

Write a one-page Architecture Decision Record documenting:

```markdown
# ADR-001: Production Architecture Selection

## Status: Accepted

## Context
[Describe your app, expected users, team size, budget, uptime requirements]

## Decision
We chose Architecture [N]: [Name]

## Rationale
[Why this tier? What requirements drove the decision?]
[What alternatives were considered and why rejected?]

## Consequences
[What do you gain? What do you give up?]
[What's the upgrade path when you outgrow this?]

## Cost Estimate
[Monthly cost breakdown from AWS calculator]
```

---

### Deliverable 2: Terraform Deployment

Using one of the provided Terraform configurations (`terraform/startup/`, `terraform/high-traffic/`, or `terraform/saas/`), deploy your architecture with real AWS resources.

Required Terraform outputs after successful apply:
```
alb_dns_name      = "mern-alb-XXXXX.us-east-1.elb.amazonaws.com"
ecr_repository    = "ACCOUNT.dkr.ecr.us-east-1.amazonaws.com/mern-app"
rds_endpoint      = "mern-db.XXXXX.us-east-1.rds.amazonaws.com"
cloudfront_domain = "XXXXX.cloudfront.net"
```

---

### Deliverable 3: Zero-Downtime Deployment Proof

Deploy a code change with zero downtime:

1. Start a continuous health check in one terminal:
```bash
while true; do
  STATUS=$(curl -s -o /dev/null -w "%{http_code}" https://api.example.com/api/health)
  echo "$(date +%H:%M:%S) HTTP $STATUS"
  sleep 2
done
```

2. In another terminal, trigger a deployment:
```bash
# Update IMAGE_TAG and run:
./scripts/deploy.sh
```

3. Capture the output showing continuous 200 responses throughout the deployment.

---

### Deliverable 4: Failover Test Report

Test one failure scenario and document the result:

**Option A: ECS Task Failure**
```bash
# Stop a running task — ECS should replace it within 60 seconds
TASK=$(aws ecs list-tasks --cluster mern-cluster --query "taskArns[0]" --output text)
aws ecs stop-task --cluster mern-cluster --task $TASK --reason "Failover test"
```
Document: how long until a replacement task was healthy, whether users saw any errors.

**Option B: RDS Multi-AZ Failover**
```bash
aws rds reboot-db-instance --db-instance-identifier mern-db --force-failover
```
Document: how long the failover took, what errors (if any) appeared in app logs, whether the app reconnected automatically.

---

### Deliverable 5: Cost Optimization Report

After deploying and running for at least 1 day:

1. Go to AWS Cost Explorer → Service breakdown
2. Identify your top 3 cost components
3. For each: research and document 1 optimization to reduce cost
4. Estimate monthly savings from each optimization

Common findings:
- NAT Gateway data transfer → Add S3 gateway endpoint
- CloudWatch Logs ingestion → Reduce log verbosity in non-error paths
- ECS tasks over-provisioned → Right-size CPU/memory using Container Insights metrics

---

## Bonus Challenge: Multi-Architecture Terraform Module

Refactor the three architecture Terraform configs into a single module with a `tier` variable:

```hcl
module "mern_app" {
  source = "./modules/mern-app"

  tier        = "ha"      # "startup" | "ha" | "container" | "saas"
  app_name    = "my-app"
  environment = "production"
  domain_name = "example.com"
}
```

The module internally selects:
- EC2 vs ASG vs ECS based on `tier`
- Single-AZ vs Multi-AZ RDS based on `tier`
- Whether to create Cognito + RLS scaffolding based on `tier == "saas"`

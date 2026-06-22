# Module 13 — Production Architectures: Solutions

## Exercise 1: Architecture Selection

**Scenario A (50 users, $0 budget, downtime OK):** Architecture 1 — EC2 single instance (t3.micro free tier if eligible, or t3.small at ~$15/month). MongoDB Atlas free tier (M0). No ALB needed, no Multi-AZ. Deploy with `pm2 reload` which restarts workers one at a time — not zero-downtime but minimizes interruption.

**Scenario B (10 enterprise customers, tenant isolation, 99.9% SLA):** Architecture 5 (Multi-Tenant SaaS) built on Architecture 3 (ECS Fargate). The 99.9% requirement demands Multi-AZ ALB + RDS Multi-AZ. Tenant isolation requires Cognito custom attributes + PostgreSQL RLS. ECS Fargate avoids server management which is appropriate for a small team.

**Scenario C (100–10,000 concurrent, flash sales, must not lose orders):** Architecture 3 (ECS Fargate) with SQS queue in front of the order processing. ECS auto-scales tasks for the web tier. Orders go to SQS → Lambda/ECS worker processes them asynchronously. This decouples the traffic spike from DB write capacity. RDS Multi-AZ with connection pooling (RDS Proxy recommended at high concurrency).

**Scenario D (HIPAA, EU data residency):** Architecture 4 (Multi-Region) with the EU region in `eu-west-1` (Ireland). Geolocation routing: EU users → eu-west-1 regardless of latency. EBS/RDS encryption with KMS. CloudTrail enabled. S3 Object Lock for audit log immutability. VPC Flow Logs. Separate AWS account for EU (account-level isolation for compliance).

---

## Exercise 3: Terraform HA Upgrade

```hcl
# Remove: aws_instance.app, aws_eip.app (replaced)

# Add second private subnet
resource "aws_subnet" "private_b" {
  vpc_id            = aws_vpc.main.id
  cidr_block        = "10.0.11.0/24"
  availability_zone = "us-east-1b"
  tags = { Name = "private-b" }
}

# Launch Template (replaces aws_instance)
resource "aws_launch_template" "app" {
  name_prefix   = "mern-"
  image_id      = var.ami_id
  instance_type = "t3.medium"
  iam_instance_profile { arn = aws_iam_instance_profile.app.arn }
  metadata_options {
    http_tokens                 = "required"
    http_put_response_hop_limit = 1
  }
  network_interfaces {
    associate_public_ip_address = false
    security_groups             = [aws_security_group.app.id]
  }
  user_data = base64encode(file("user_data.sh"))
  lifecycle { create_before_destroy = true }
}

# Auto Scaling Group
resource "aws_autoscaling_group" "app" {
  name                = "mern-asg"
  min_size            = 2
  max_size            = 6
  desired_capacity    = 2
  vpc_zone_identifier = [aws_subnet.private_a.id, aws_subnet.private_b.id]
  launch_template { id = aws_launch_template.app.id, version = "$Latest" }
  target_group_arns   = [aws_lb_target_group.app.arn]
  health_check_type   = "ELB"
  health_check_grace_period = 120
  instance_refresh {
    strategy = "Rolling"
    preferences { min_healthy_percentage = 90 }
  }
}

# ALB
resource "aws_lb" "main" {
  name               = "mern-alb"
  internal           = false
  load_balancer_type = "application"
  security_groups    = [aws_security_group.alb.id]
  subnets            = [aws_subnet.public_a.id, aws_subnet.public_b.id]
  drop_invalid_header_fields = true
}

resource "aws_lb_listener" "https" {
  load_balancer_arn = aws_lb.main.arn
  port              = 443
  protocol          = "HTTPS"
  ssl_policy        = "ELBSecurityPolicy-TLS13-1-2-2021-06"
  certificate_arn   = var.acm_cert_arn
  default_action { type = "forward", target_group_arn = aws_lb_target_group.app.arn }
}

resource "aws_lb_listener" "http" {
  load_balancer_arn = aws_lb.main.arn
  port              = 80
  protocol          = "HTTP"
  default_action {
    type = "redirect"
    redirect { port = "443", protocol = "HTTPS", status_code = "HTTP_301" }
  }
}

resource "aws_lb_target_group" "app" {
  name        = "mern-tg"
  port        = 5000
  protocol    = "HTTP"
  vpc_id      = aws_vpc.main.id
  target_type = "instance"
  health_check { path = "/api/health", matcher = "200" }
  deregistration_delay = 30
}

# Replace Route53 A record
resource "aws_route53_record" "api" {
  zone_id = data.aws_route53_zone.main.zone_id
  name    = "api.example.com"
  type    = "A"
  alias {
    name                   = aws_lb.main.dns_name
    zone_id                = aws_lb.main.zone_id
    evaluate_target_health = true
  }
}
```

---

## Exercise 4: Multi-Tenant RLS Implementation

```sql
-- PostgreSQL setup
CREATE TABLE projects (
  id        UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL,
  name      TEXT NOT NULL,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

ALTER TABLE projects ENABLE ROW LEVEL SECURITY;

CREATE POLICY tenant_isolation ON projects
  USING (tenant_id = current_setting('app.current_tenant_id', TRUE)::UUID);

-- Test: Tenant A can't see Tenant B's data
INSERT INTO projects (tenant_id, name) VALUES
  ('aaaa-...', 'Tenant A Project'),
  ('bbbb-...', 'Tenant B Project');

SET app.current_tenant_id = 'aaaa-...';
SELECT * FROM projects;   -- Returns only "Tenant A Project"
```

```javascript
// Node.js tenantQuery function
async function tenantQuery(client, sql, params, tenantId) {
  try {
    // Set RLS context for this transaction
    await client.query(`SET LOCAL app.current_tenant_id = '${tenantId}'`);
    const result = await client.query(sql, params);
    return result;
  } catch (err) {
    throw err;
  }
  // Note: SET LOCAL is transaction-scoped; reverts when transaction ends
  // Use within BEGIN/COMMIT block or with client.query wrapping
}

// Usage
const client = await pool.connect();
try {
  const result = await tenantQuery(
    client,
    'SELECT * FROM projects WHERE name ILIKE $1',
    ['%dashboard%'],
    req.tenantId
  );
  res.json(result.rows);
} finally {
  client.release();
}
```

---

## Exercise 5: ECS Deploy Script

```bash
#!/bin/bash
set -euo pipefail

CLUSTER="mern-cluster"
SERVICE="mern-backend"
FAMILY="mern-backend"
NEW_IMAGE="$ECR_REPO:$IMAGE_TAG"

echo "Starting deployment of $NEW_IMAGE..."

# 1. Get and update task definition
CURRENT_DEF=$(aws ecs describe-task-definition --task-definition $FAMILY --query taskDefinition --output json)

NEW_DEF=$(echo $CURRENT_DEF | python3 -c "
import sys, json
td = json.load(sys.stdin)
td['containerDefinitions'][0]['image'] = '$NEW_IMAGE'
for k in ['taskDefinitionArn','revision','status','requiresAttributes','registeredAt','registeredBy','compatibilities']:
    td.pop(k, None)
print(json.dumps(td))
")

NEW_REV=$(echo $NEW_DEF | aws ecs register-task-definition \
  --cli-input-json file:///dev/stdin \
  --query taskDefinition.revision --output text)

echo "Registered revision: $NEW_REV"

# 2. Update service
aws ecs update-service \
  --cluster $CLUSTER \
  --service $SERVICE \
  --task-definition "$FAMILY:$NEW_REV" \
  --force-new-deployment > /dev/null

# 3. Monitor deployment
echo "Monitoring deployment..."
TIMEOUT=300
ELAPSED=0

while [ $ELAPSED -lt $TIMEOUT ]; do
  STATUS=$(aws ecs describe-services --cluster $CLUSTER --services $SERVICE \
    --query "services[0].deployments" --output json)

  RUNNING=$(echo $STATUS | python3 -c "import sys,json; d=json.load(sys.stdin); print(next(x['runningCount'] for x in d if x['status']=='PRIMARY'))")
  DESIRED=$(echo $STATUS | python3 -c "import sys,json; d=json.load(sys.stdin); print(next(x['desiredCount'] for x in d if x['status']=='PRIMARY'))")
  DEPLOY_COUNT=$(echo $STATUS | python3 -c "import sys,json; print(len(json.load(sys.stdin)))")

  echo "  Tasks: $RUNNING/$DESIRED running | Deployments active: $DEPLOY_COUNT"

  # Check for circuit breaker failure
  FAILED=$(aws ecs describe-services --cluster $CLUSTER --services $SERVICE \
    --query "services[0].deployments[?status=='PRIMARY'].rolloutState" --output text)

  if [ "$FAILED" = "FAILED" ]; then
    echo "DEPLOYMENT FAILED — circuit breaker triggered"
    REASON=$(aws ecs describe-services --cluster $CLUSTER --services $SERVICE \
      --query "services[0].deployments[?status=='PRIMARY'].rolloutStateReason" --output text)
    echo "Reason: $REASON"
    exit 1
  fi

  if [ "$DEPLOY_COUNT" -eq 1 ] && [ "$RUNNING" -eq "$DESIRED" ]; then
    echo "Deployment complete!"
    exit 0
  fi

  sleep 10
  ELAPSED=$((ELAPSED + 10))
done

echo "Timeout waiting for deployment"
exit 1
```

---

## Exercise 7: Failover Testing

**Testing ASG Instance Replacement:**
```bash
# 1. Terminate one instance — ASG should replace it
INSTANCE_ID=$(aws autoscaling describe-auto-scaling-groups \
  --auto-scaling-group-names mern-asg \
  --query "AutoScalingGroups[0].Instances[0].InstanceId" --output text)

aws autoscaling terminate-instance-in-auto-scaling-group \
  --instance-id $INSTANCE_ID \
  --should-decrement-desired-capacity false  # Keep desired count same

# 2. Verify replacement
watch -n 5 'aws autoscaling describe-auto-scaling-groups --auto-scaling-group-names mern-asg --query "AutoScalingGroups[0].Instances[].{ID:InstanceId,State:LifecycleState}"'
```

**Testing RDS Multi-AZ Failover:**
```bash
# Trigger failover (takes 60–120 seconds)
aws rds reboot-db-instance --db-instance-identifier mern-db --force-failover

# Monitor connection failures in app logs during failover
aws logs tail /app/mern-backend --follow --filter-pattern "DB connection"

# Verify new primary AZ
aws rds describe-db-instances --db-instance-identifier mern-db \
  --query "DBInstances[0].{AZ:AvailabilityZone,Status:DBInstanceStatus}"
```

**Monitoring:** Set a CloudWatch alarm on `RDS:FailedSQLServerAgentJobsCount` or use RDS Events: `aws rds describe-events --source-identifier mern-db --duration 60` to see failover events.

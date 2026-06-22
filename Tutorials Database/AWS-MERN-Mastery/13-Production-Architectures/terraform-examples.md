# Module 13 — Production Architectures: Terraform Examples

## Architecture 1: EC2 Single Instance (Startup)

```hcl
# See terraform/startup/main.tf in this module for full implementation
# Key resources: EC2 + EIP + IAM role + S3 + CloudFront OAC + Route 53 A record
# Terraform apply creates everything; destroy tears down (no protection for dev)

# Variable set for startup tier
variable "instance_type" { default = "t3.small" }
variable "environment"   { default = "production" }

# Startup: No deletion_protection, no Multi-AZ
resource "aws_db_instance" "startup" {
  count                   = var.use_rds ? 1 : 0
  instance_class          = "db.t3.micro"
  multi_az                = false                 # Single AZ for cost
  deletion_protection     = false                 # Allow destroy
  skip_final_snapshot     = true
  backup_retention_period = 3
  # ... other config
}
```

---

## Architecture 2: High Availability EC2 + ALB + ASG

```hcl
# terraform/ha/main.tf

# Launch Template — replaces deprecated Launch Configurations
resource "aws_launch_template" "app" {
  name_prefix   = "${var.app_name}-"
  image_id      = var.ami_id
  instance_type = "t3.medium"

  iam_instance_profile {
    arn = aws_iam_instance_profile.app.arn
  }

  metadata_options {
    http_tokens                 = "required"   # IMDSv2 enforced
    http_put_response_hop_limit = 1
  }

  network_interfaces {
    associate_public_ip_address = false
    security_groups             = [aws_security_group.app.id]
  }

  user_data = base64encode(file("${path.module}/user_data.sh"))

  lifecycle { create_before_destroy = true }
}

# Auto Scaling Group across multiple AZs
resource "aws_autoscaling_group" "app" {
  name                = "${var.app_name}-asg"
  min_size            = 2
  max_size            = 10
  desired_capacity    = 2
  vpc_zone_identifier = var.private_subnet_ids   # Private subnets

  launch_template {
    id      = aws_launch_template.app.id
    version = "$Latest"
  }

  target_group_arns = [aws_lb_target_group.app.arn]

  health_check_type         = "ELB"    # Use ALB health checks, not EC2
  health_check_grace_period = 120

  instance_refresh {
    strategy = "Rolling"
    preferences {
      min_healthy_percentage = 90   # Keep 90% healthy during refresh
    }
  }

  tag {
    key                 = "Name"
    value               = "${var.app_name}-instance"
    propagate_at_launch = true
  }
}

# ALB
resource "aws_lb" "main" {
  name               = "${var.app_name}-alb"
  internal           = false
  load_balancer_type = "application"
  security_groups    = [aws_security_group.alb.id]
  subnets            = var.public_subnet_ids

  enable_deletion_protection = true
  drop_invalid_header_fields = true   # Security best practice

  access_logs {
    bucket  = aws_s3_bucket.alb_logs.bucket
    prefix  = "alb"
    enabled = true
  }
}

resource "aws_lb_listener" "https" {
  load_balancer_arn = aws_lb.main.arn
  port              = 443
  protocol          = "HTTPS"
  ssl_policy        = "ELBSecurityPolicy-TLS13-1-2-2021-06"
  certificate_arn   = var.acm_cert_arn

  default_action {
    type             = "forward"
    target_group_arn = aws_lb_target_group.app.arn
  }
}

resource "aws_lb_listener" "http_redirect" {
  load_balancer_arn = aws_lb.main.arn
  port              = 80
  protocol          = "HTTP"

  default_action {
    type = "redirect"
    redirect {
      port        = "443"
      protocol    = "HTTPS"
      status_code = "HTTP_301"
    }
  }
}

resource "aws_lb_target_group" "app" {
  name        = "${var.app_name}-tg"
  port        = 5000
  protocol    = "HTTP"
  vpc_id      = var.vpc_id
  target_type = "instance"

  health_check {
    path                = "/api/health"
    healthy_threshold   = 2
    unhealthy_threshold = 3
    interval            = 30
    timeout             = 5
    matcher             = "200"
  }

  deregistration_delay = 30
}

# CPU-based auto scaling
resource "aws_autoscaling_policy" "cpu" {
  name                   = "${var.app_name}-cpu-policy"
  autoscaling_group_name = aws_autoscaling_group.app.name
  policy_type            = "TargetTrackingScaling"

  target_tracking_configuration {
    predefined_metric_specification {
      predefined_metric_type = "ASGAverageCPUUtilization"
    }
    target_value = 70.0
  }
}
```

---

## Architecture 3: ECS Fargate (Container-based)

```hcl
# See terraform/high-traffic/main.tf for full implementation
# Key additions over Architecture 2:
# - aws_ecs_cluster with Container Insights
# - aws_ecs_task_definition with task/execution roles
# - aws_ecs_service with Fargate Spot capacity providers
# - aws_appautoscaling_policy for task count scaling
# - aws_ecr_repository with lifecycle policy + image scanning
```

---

## Architecture 4: RDS Global Database (Multi-Region DR)

```hcl
# terraform/multi-region/rds_global.tf
resource "aws_rds_global_cluster" "main" {
  global_cluster_identifier = "${var.app_name}-global"
  engine                    = "aurora-postgresql"
  engine_version            = "15.4"
  database_name             = var.db_name
}

# Primary cluster (us-east-1)
resource "aws_rds_cluster" "primary" {
  provider                  = aws.us_east_1
  cluster_identifier        = "${var.app_name}-primary"
  engine                    = "aurora-postgresql"
  engine_version            = "15.4"
  global_cluster_identifier = aws_rds_global_cluster.main.id

  master_username = "dbadmin"
  master_password = random_password.db.result

  db_subnet_group_name   = aws_db_subnet_group.us_east_1.name
  vpc_security_group_ids = [aws_security_group.db_us_east_1.id]

  backup_retention_period = 7
  deletion_protection     = true
  storage_encrypted       = true

  lifecycle { ignore_changes = [replication_source_identifier] }
}

resource "aws_rds_cluster_instance" "primary" {
  count              = 2   # Writer + 1 reader in primary region
  provider           = aws.us_east_1
  identifier         = "${var.app_name}-primary-${count.index}"
  cluster_identifier = aws_rds_cluster.primary.id
  instance_class     = "db.r6g.large"
  engine             = aws_rds_cluster.primary.engine
}

# Secondary cluster (us-west-2) — read replica, can be promoted in DR
resource "aws_rds_cluster" "secondary" {
  provider                  = aws.us_west_2
  cluster_identifier        = "${var.app_name}-secondary"
  engine                    = "aurora-postgresql"
  engine_version            = "15.4"
  global_cluster_identifier = aws_rds_global_cluster.main.id

  db_subnet_group_name   = aws_db_subnet_group.us_west_2.name
  vpc_security_group_ids = [aws_security_group.db_us_west_2.id]

  deletion_protection = true
  storage_encrypted   = true

  depends_on = [aws_rds_cluster_instance.primary]
}
```

---

## Architecture 5: Multi-Tenant SaaS Additions

```hcl
# See terraform/saas/main.tf for full implementation
# Key additions:
# - Cognito custom attributes (custom:tenant_id, custom:role)
# - Pre-token generation Lambda
# - Lifecycle ignore_changes on Secrets Manager for tenant rotation
# - S3 bucket with tenant-prefixed IAM policies

# Per-tenant S3 prefix enforcement via bucket policy
data "aws_iam_policy_document" "tenant_s3" {
  statement {
    sid    = "DenyWrongTenant"
    effect = "Deny"
    principals { type = "*", identifiers = ["*"] }
    actions   = ["s3:*"]
    resources = ["${aws_s3_bucket.files.arn}/*"]
    condition {
      test     = "StringNotLike"
      variable = "s3:prefix"
      # Only the token's tenant_id prefix is accessible
      # Enforced at app layer; this is a defense-in-depth backup
      values   = ["tenants/${var.allowed_tenant_id}/*"]
    }
  }
}
```

---

## Shared: Remote State Configuration

```hcl
# terraform/backend.tf — always use remote state in production
terraform {
  backend "s3" {
    bucket         = "mycompany-terraform-state"
    key            = "production/mern-app/terraform.tfstate"
    region         = "us-east-1"
    encrypt        = true
    dynamodb_table = "terraform-state-lock"
  }
}

# Create the state bucket and lock table (bootstrap — run once)
resource "aws_s3_bucket" "state" {
  bucket = "mycompany-terraform-state"
}

resource "aws_s3_bucket_versioning" "state" {
  bucket = aws_s3_bucket.state.id
  versioning_configuration { status = "Enabled" }
}

resource "aws_dynamodb_table" "state_lock" {
  name         = "terraform-state-lock"
  billing_mode = "PAY_PER_REQUEST"
  hash_key     = "LockID"
  attribute {
    name = "LockID"
    type = "S"
  }
}
```

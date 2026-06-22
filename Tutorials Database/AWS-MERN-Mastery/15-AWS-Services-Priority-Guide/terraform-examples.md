# Module 15 — AWS Services Priority Guide: Terraform Reference

## The Minimal Viable Terraform Setup

```hcl
# terraform/main.tf — smallest production-ready MERN deployment

terraform {
  required_providers {
    aws = { source = "hashicorp/aws", version = "~> 5.0" }
  }
  backend "s3" {
    bucket         = "myapp-terraform-state"
    key            = "production/terraform.tfstate"
    region         = "us-east-1"
    encrypt        = true
    dynamodb_table = "terraform-state-lock"
  }
}

provider "aws" {
  region = var.aws_region
  default_tags { tags = { Environment = var.environment, ManagedBy = "terraform", App = var.app_name } }
}

# Variables
variable "aws_region"   { default = "us-east-1" }
variable "environment"  { default = "production" }
variable "app_name"     {}
variable "domain_name"  {}
```

---

## Service-by-Service Terraform Snippets

### EC2 (most common, simplest)

```hcl
resource "aws_instance" "app" {
  ami                    = data.aws_ami.amazon_linux.id
  instance_type          = "t3.small"
  iam_instance_profile   = aws_iam_instance_profile.app.name
  subnet_id              = var.private_subnet_id
  vpc_security_group_ids = [aws_security_group.app.id]

  metadata_options {
    http_tokens                 = "required"   # IMDSv2 — required in all new deployments
    http_put_response_hop_limit = 1
    http_endpoint               = "enabled"
  }

  root_block_device {
    volume_type           = "gp3"
    volume_size           = 20
    encrypted             = true
    delete_on_termination = true
  }

  lifecycle { prevent_destroy = true }
}
```

### S3 (standard private bucket)

```hcl
resource "aws_s3_bucket" "app" { bucket = "${var.app_name}-${data.aws_caller_identity.current.account_id}" }

resource "aws_s3_bucket_public_access_block" "app" {
  bucket = aws_s3_bucket.app.id
  block_public_acls = true; block_public_policy = true
  ignore_public_acls = true; restrict_public_buckets = true
}

resource "aws_s3_bucket_server_side_encryption_configuration" "app" {
  bucket = aws_s3_bucket.app.id
  rule { apply_server_side_encryption_by_default { sse_algorithm = "AES256" } }
}
```

### RDS PostgreSQL (production config)

```hcl
resource "aws_db_instance" "app" {
  identifier        = "${var.app_name}-db"
  engine            = "postgres"
  engine_version    = "15.4"
  instance_class    = "db.t3.medium"
  allocated_storage = 20
  storage_encrypted = true
  storage_type      = "gp3"

  username = "dbadmin"
  password = random_password.db.result

  db_subnet_group_name   = aws_db_subnet_group.app.name
  vpc_security_group_ids = [aws_security_group.db.id]
  publicly_accessible    = false
  multi_az               = true
  deletion_protection    = true
  skip_final_snapshot    = false
  final_snapshot_identifier = "${var.app_name}-final"

  backup_retention_period  = 7
  performance_insights_enabled = true

  lifecycle { prevent_destroy = true }
}
```

### IAM Role (EC2/ECS least privilege pattern)

```hcl
resource "aws_iam_role" "app" {
  name = "${var.app_name}-role"
  assume_role_policy = jsonencode({
    Version = "2012-10-17"
    Statement = [{ Action = "sts:AssumeRole", Effect = "Allow",
      Principal = { Service = "ec2.amazonaws.com" } }]   # or ecs-tasks.amazonaws.com
  })
}

resource "aws_iam_role_policy" "app" {
  name = "${var.app_name}-policy"
  role = aws_iam_role.app.id
  policy = jsonencode({
    Version = "2012-10-17"
    Statement = [
      { Effect = "Allow", Action = ["secretsmanager:GetSecretValue"],
        Resource = [aws_secretsmanager_secret.app.arn] },
      { Effect = "Allow", Action = ["s3:GetObject","s3:PutObject"],
        Resource = ["${aws_s3_bucket.app.arn}/*"] },
      { Effect = "Allow", Action = ["logs:CreateLogStream","logs:PutLogEvents"],
        Resource = ["${aws_cloudwatch_log_group.app.arn}:*"] },
    ]
  })
}
```

### Secrets Manager (with ignore_changes)

```hcl
resource "aws_secretsmanager_secret" "app" {
  name                    = "${var.environment}/${var.app_name}/credentials"
  recovery_window_in_days = 7
}

resource "aws_secretsmanager_secret_version" "app" {
  secret_id     = aws_secretsmanager_secret.app.id
  secret_string = jsonencode({ placeholder = "REPLACE_ME" })
  lifecycle { ignore_changes = [secret_string] }   # Never overwrite manually set credentials
}
```

### CloudWatch Alarm (standard pattern)

```hcl
resource "aws_cloudwatch_metric_alarm" "cpu" {
  alarm_name          = "${var.app_name}-cpu-high"
  comparison_operator = "GreaterThanThreshold"
  evaluation_periods  = 3                  # 3 consecutive → reduces false positives
  metric_name         = "CPUUtilization"
  namespace           = "AWS/EC2"          # or AWS/ECS
  period              = 60
  statistic           = "Average"
  threshold           = 80
  treat_missing_data  = "notBreaching"     # Don't alarm on missing data
  alarm_actions       = [aws_sns_topic.alerts.arn]
  ok_actions          = [aws_sns_topic.alerts.arn]

  dimensions = { InstanceId = aws_instance.app.id }
}
```

---

## Common Terraform Patterns

### Count for conditional resources

```hcl
# Create Multi-AZ RDS only in production
resource "aws_db_instance" "app" {
  multi_az = var.environment == "production" ? true : false
  deletion_protection = var.environment == "production" ? true : false
  skip_final_snapshot = var.environment == "production" ? false : true
}
```

### For_each for multiple resources

```hcl
# Create log groups for multiple services
locals {
  services = ["api", "worker", "scheduler"]
}

resource "aws_cloudwatch_log_group" "services" {
  for_each          = toset(local.services)
  name              = "/ecs/${var.app_name}/${each.key}"
  retention_in_days = 30
}
```

### Data sources for existing resources

```hcl
# Reference existing Route 53 hosted zone
data "aws_route53_zone" "main" {
  name         = var.domain_name
  private_zone = false
}

# Reference latest Amazon Linux 2023 AMI
data "aws_ami" "amazon_linux" {
  most_recent = true
  owners      = ["amazon"]
  filter { name = "name",   values = ["al2023-ami-*-x86_64"] }
  filter { name = "state",  values = ["available"] }
}
```

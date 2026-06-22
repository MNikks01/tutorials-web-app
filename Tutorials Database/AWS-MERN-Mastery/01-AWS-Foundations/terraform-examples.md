# Module 01: Terraform Examples — IAM & Foundations

## Directory Structure for This Module

```
01-AWS-Foundations/
└── terraform/
    ├── main.tf          ← Provider config
    ├── iam.tf           ← All IAM resources
    ├── billing.tf       ← Budget alerts
    ├── variables.tf     ← Input variables
    ├── outputs.tf       ← Output values
    └── terraform.tfvars ← Your actual values (gitignored)
```

---

## main.tf — Provider Configuration

```hcl
# main.tf
terraform {
  required_version = ">= 1.5.0"

  required_providers {
    aws = {
      source  = "hashicorp/aws"
      version = "~> 5.0"
    }
  }

  # Optional: Store state remotely (use this for team projects)
  # backend "s3" {
  #   bucket = "my-terraform-state-bucket"
  #   key    = "foundations/terraform.tfstate"
  #   region = "us-east-1"
  # }
}

provider "aws" {
  region = var.aws_region

  default_tags {
    tags = {
      Project     = var.project_name
      Environment = var.environment
      ManagedBy   = "terraform"
      Owner       = var.owner_email
    }
  }
}
```

---

## variables.tf

```hcl
# variables.tf
variable "aws_region" {
  description = "AWS region to deploy resources"
  type        = string
  default     = "us-east-1"
}

variable "project_name" {
  description = "Project name used for tagging"
  type        = string
  default     = "mern-app"
}

variable "environment" {
  description = "Environment (development, staging, production)"
  type        = string
  default     = "development"

  validation {
    condition     = contains(["development", "staging", "production"], var.environment)
    error_message = "Environment must be development, staging, or production."
  }
}

variable "owner_email" {
  description = "Email of the resource owner"
  type        = string
}

variable "alert_email" {
  description = "Email to receive billing alerts"
  type        = string
}

variable "monthly_budget_limit" {
  description = "Monthly AWS spend limit in USD"
  type        = number
  default     = 20
}

variable "developer_users" {
  description = "List of IAM usernames for the developer group"
  type        = list(string)
  default     = []
}
```

---

## terraform.tfvars (gitignore this file!)

```hcl
# terraform.tfvars — DO NOT COMMIT TO GIT
aws_region           = "us-east-1"
project_name         = "mern-app"
environment          = "development"
owner_email          = "nikhil@example.com"
alert_email          = "nikhil@example.com"
monthly_budget_limit = 20
developer_users      = ["john", "sarah"]
```

---

## iam.tf — Complete IAM Setup

```hcl
# iam.tf

# ============================================================
# IAM Groups
# ============================================================

resource "aws_iam_group" "developers" {
  name = "${var.project_name}-developers"
  path = "/teams/"
}

resource "aws_iam_group" "devops" {
  name = "${var.project_name}-devops"
  path = "/teams/"
}

resource "aws_iam_group" "readonly" {
  name = "${var.project_name}-readonly"
  path = "/teams/"
}

# ============================================================
# Group Policy Attachments
# ============================================================

# Developers group: S3 read, CloudWatch read
resource "aws_iam_group_policy_attachment" "developers_cloudwatch" {
  group      = aws_iam_group.developers.name
  policy_arn = "arn:aws:iam::aws:policy/CloudWatchReadOnlyAccess"
}

resource "aws_iam_group_policy_attachment" "devops_admin" {
  group      = aws_iam_group.devops.name
  policy_arn = "arn:aws:iam::aws:policy/AdministratorAccess"
}

resource "aws_iam_group_policy_attachment" "readonly_view" {
  group      = aws_iam_group.readonly.name
  policy_arn = "arn:aws:iam::aws:policy/ReadOnlyAccess"
}

# ============================================================
# Custom IAM Policies
# ============================================================

# Policy: S3 uploads bucket access (least privilege)
resource "aws_iam_policy" "s3_uploads_readwrite" {
  name        = "${var.project_name}-s3-uploads-readwrite"
  description = "Read/write access to the app uploads S3 bucket"

  policy = jsonencode({
    Version = "2012-10-17"
    Statement = [
      {
        Sid    = "AllowBucketList"
        Effect = "Allow"
        Action = ["s3:ListBucket"]
        Resource = [
          "arn:aws:s3:::${var.project_name}-uploads-${var.environment}"
        ]
      },
      {
        Sid    = "AllowObjectOperations"
        Effect = "Allow"
        Action = [
          "s3:GetObject",
          "s3:PutObject",
          "s3:DeleteObject",
        ]
        Resource = [
          "arn:aws:s3:::${var.project_name}-uploads-${var.environment}/*"
        ]
      }
    ]
  })

  tags = {
    Name = "S3UploadsReadWrite"
  }
}

# Policy: Secrets Manager read (for app secrets)
resource "aws_iam_policy" "secrets_read" {
  name        = "${var.project_name}-secrets-read"
  description = "Read app secrets from Secrets Manager"

  policy = jsonencode({
    Version = "2012-10-17"
    Statement = [
      {
        Sid    = "AllowSecretsRead"
        Effect = "Allow"
        Action = [
          "secretsmanager:GetSecretValue",
          "secretsmanager:DescribeSecret"
        ]
        Resource = [
          "arn:aws:secretsmanager:${var.aws_region}:*:secret:${var.project_name}/*"
        ]
      }
    ]
  })
}

# Policy: CloudWatch logs write
resource "aws_iam_policy" "cloudwatch_logs_write" {
  name        = "${var.project_name}-cloudwatch-logs-write"
  description = "Write application logs to CloudWatch"

  policy = jsonencode({
    Version = "2012-10-17"
    Statement = [
      {
        Effect = "Allow"
        Action = [
          "logs:CreateLogGroup",
          "logs:CreateLogStream",
          "logs:PutLogEvents",
          "logs:DescribeLogStreams"
        ]
        Resource = "arn:aws:logs:${var.aws_region}:*:log-group:/apps/${var.project_name}/*"
      }
    ]
  })
}

# ============================================================
# IAM Role: EC2 for Node.js API
# ============================================================

data "aws_iam_policy_document" "ec2_trust" {
  statement {
    effect = "Allow"
    principals {
      type        = "Service"
      identifiers = ["ec2.amazonaws.com"]
    }
    actions = ["sts:AssumeRole"]
  }
}

resource "aws_iam_role" "ec2_node_api" {
  name               = "${var.project_name}-ec2-node-api-role"
  assume_role_policy = data.aws_iam_policy_document.ec2_trust.json
  description        = "Role for Node.js API running on EC2"

  tags = {
    Name = "EC2NodeAPIRole"
  }
}

resource "aws_iam_role_policy_attachment" "ec2_s3" {
  role       = aws_iam_role.ec2_node_api.name
  policy_arn = aws_iam_policy.s3_uploads_readwrite.arn
}

resource "aws_iam_role_policy_attachment" "ec2_secrets" {
  role       = aws_iam_role.ec2_node_api.name
  policy_arn = aws_iam_policy.secrets_read.arn
}

resource "aws_iam_role_policy_attachment" "ec2_cloudwatch" {
  role       = aws_iam_role.ec2_node_api.name
  policy_arn = aws_iam_policy.cloudwatch_logs_write.arn
}

# Instance profile (required to attach role to EC2)
resource "aws_iam_instance_profile" "ec2_node_api" {
  name = "${var.project_name}-ec2-node-api-profile"
  role = aws_iam_role.ec2_node_api.name
}

# ============================================================
# IAM Role: Lambda functions
# ============================================================

data "aws_iam_policy_document" "lambda_trust" {
  statement {
    effect = "Allow"
    principals {
      type        = "Service"
      identifiers = ["lambda.amazonaws.com"]
    }
    actions = ["sts:AssumeRole"]
  }
}

resource "aws_iam_role" "lambda_basic" {
  name               = "${var.project_name}-lambda-basic-role"
  assume_role_policy = data.aws_iam_policy_document.lambda_trust.json
  description        = "Basic role for Lambda functions"
}

resource "aws_iam_role_policy_attachment" "lambda_basic_execution" {
  role       = aws_iam_role.lambda_basic.name
  policy_arn = "arn:aws:iam::aws:policy/service-role/AWSLambdaBasicExecutionRole"
}

# ============================================================
# IAM Users (optional — use for team members)
# ============================================================

resource "aws_iam_user" "developers" {
  for_each = toset(var.developer_users)

  name = each.value
  path = "/developers/"

  tags = {
    Name = each.value
    Team = "developers"
  }
}

resource "aws_iam_user_group_membership" "developer_memberships" {
  for_each = toset(var.developer_users)

  user = aws_iam_user.developers[each.value].name
  groups = [
    aws_iam_group.developers.name
  ]
}
```

---

## billing.tf — Budget Alerts

```hcl
# billing.tf
data "aws_caller_identity" "current" {}

resource "aws_budgets_budget" "monthly" {
  name         = "${var.project_name}-monthly-budget"
  budget_type  = "COST"
  limit_amount = tostring(var.monthly_budget_limit)
  limit_unit   = "USD"
  time_unit    = "MONTHLY"

  notification {
    comparison_operator        = "GREATER_THAN"
    threshold                  = 80
    threshold_type             = "PERCENTAGE"
    notification_type          = "ACTUAL"
    subscriber_email_addresses = [var.alert_email]
  }

  notification {
    comparison_operator        = "GREATER_THAN"
    threshold                  = 100
    threshold_type             = "PERCENTAGE"
    notification_type          = "FORECASTED"
    subscriber_email_addresses = [var.alert_email]
  }
}

# CloudWatch alarm for billing (alternative to Budgets)
resource "aws_cloudwatch_metric_alarm" "billing_alarm" {
  alarm_name          = "${var.project_name}-billing-alarm"
  comparison_operator = "GreaterThanThreshold"
  evaluation_periods  = "1"
  metric_name         = "EstimatedCharges"
  namespace           = "AWS/Billing"
  period              = "86400"  # 24 hours
  statistic           = "Maximum"
  threshold           = var.monthly_budget_limit * 0.8
  alarm_description   = "Billing exceeds 80% of monthly budget"
  alarm_actions       = [aws_sns_topic.billing_alerts.arn]

  dimensions = {
    Currency = "USD"
  }
}

resource "aws_sns_topic" "billing_alerts" {
  name = "${var.project_name}-billing-alerts"
}

resource "aws_sns_topic_subscription" "billing_email" {
  topic_arn = aws_sns_topic.billing_alerts.arn
  protocol  = "email"
  endpoint  = var.alert_email
}
```

---

## outputs.tf

```hcl
# outputs.tf
output "account_id" {
  description = "AWS Account ID"
  value       = data.aws_caller_identity.current.account_id
}

output "ec2_role_arn" {
  description = "ARN of EC2 Node.js API role"
  value       = aws_iam_role.ec2_node_api.arn
}

output "ec2_instance_profile_name" {
  description = "EC2 instance profile name (use when launching EC2)"
  value       = aws_iam_instance_profile.ec2_node_api.name
}

output "lambda_role_arn" {
  description = "ARN of Lambda basic role"
  value       = aws_iam_role.lambda_basic.arn
}

output "s3_policy_arn" {
  description = "ARN of S3 uploads policy"
  value       = aws_iam_policy.s3_uploads_readwrite.arn
}

output "developer_group_name" {
  description = "Name of developer IAM group"
  value       = aws_iam_group.developers.name
}
```

---

## How to Apply

```bash
# Navigate to terraform directory
cd 01-AWS-Foundations/terraform

# Initialize (download providers)
terraform init

# Review what will be created
terraform plan

# Apply (creates resources)
terraform apply

# View outputs
terraform output

# Destroy all resources (when done learning)
terraform destroy
```

---

## Terraform Best Practices for IAM

```hcl
# 1. Use data sources to reference existing AWS managed policies
data "aws_iam_policy" "admin_access" {
  arn = "arn:aws:iam::aws:policy/AdministratorAccess"
}

# 2. Use locals to avoid repetition
locals {
  common_tags = {
    Project     = var.project_name
    Environment = var.environment
    ManagedBy   = "terraform"
  }
}

# 3. Use for_each for multiple similar resources
resource "aws_iam_user" "team" {
  for_each = toset(["alice", "bob", "charlie"])
  name     = each.value
}

# 4. Never hardcode account IDs — use data sources
data "aws_caller_identity" "current" {}

resource "aws_iam_policy" "example" {
  policy = jsonencode({
    Statement = [{
      Resource = "arn:aws:s3:::my-bucket-${data.aws_caller_identity.current.account_id}"
    }]
  })
}
```

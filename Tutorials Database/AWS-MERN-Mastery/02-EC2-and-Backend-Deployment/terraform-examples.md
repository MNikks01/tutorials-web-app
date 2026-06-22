# Module 02 — EC2 & Backend Deployment: Terraform Examples

## Overview

All resources below follow least-privilege IAM, IMDSv2-only metadata, and no hardcoded credentials. The EC2 instance authenticates to AWS services via its **instance profile** — never via access keys.

---

## 1. Provider & Variables

```hcl
# terraform/variables.tf
variable "aws_region"    { default = "us-east-1" }
variable "environment"   { default = "production" }
variable "app_name"      { default = "mern-backend" }
variable "instance_type" { default = "t3.small" }
variable "ami_id"        { description = "Amazon Linux 2023 AMI ID" }
variable "key_name"      { description = "EC2 key pair name for SSH" }
variable "vpc_id"        { description = "VPC to deploy into" }
variable "subnet_id"     { description = "Public subnet for EC2" }
variable "secret_name"   { description = "Secrets Manager secret name for DB creds" }

terraform {
  required_providers {
    aws = { source = "hashicorp/aws", version = "~> 5.0" }
  }
  # Remote state — never store state locally in production
  backend "s3" {
    bucket         = "my-terraform-state-bucket"
    key            = "mern-backend/ec2/terraform.tfstate"
    region         = "us-east-1"
    encrypt        = true
    dynamodb_table = "terraform-state-lock"
  }
}

provider "aws" {
  region = var.aws_region
  default_tags { tags = { Environment = var.environment, ManagedBy = "terraform" } }
}
```

---

## 2. Security Group

```hcl
# terraform/security_group.tf
resource "aws_security_group" "app" {
  name        = "${var.app_name}-sg"
  description = "MERN backend EC2 security group"
  vpc_id      = var.vpc_id

  # HTTPS from internet (ALB handles TLS termination)
  ingress {
    from_port   = 443
    to_port     = 443
    protocol    = "tcp"
    cidr_blocks = ["0.0.0.0/0"]
  }

  # App port — only from within VPC (ALB → EC2)
  ingress {
    from_port   = 5000
    to_port     = 5000
    protocol    = "tcp"
    cidr_blocks = ["10.0.0.0/8"]
  }

  # SSH — restrict to your IP in production
  ingress {
    from_port   = 22
    to_port     = 22
    protocol    = "tcp"
    cidr_blocks = ["YOUR_IP/32"]   # Replace with actual IP
  }

  egress {
    from_port   = 0
    to_port     = 0
    protocol    = "-1"
    cidr_blocks = ["0.0.0.0/0"]
  }

  tags = { Name = "${var.app_name}-sg" }
}
```

---

## 3. IAM Role (Instance Profile)

```hcl
# terraform/iam.tf

# Trust policy: EC2 can assume this role
data "aws_iam_policy_document" "ec2_assume_role" {
  statement {
    actions = ["sts:AssumeRole"]
    principals {
      type        = "Service"
      identifiers = ["ec2.amazonaws.com"]
    }
  }
}

resource "aws_iam_role" "app" {
  name               = "${var.app_name}-role"
  assume_role_policy = data.aws_iam_policy_document.ec2_assume_role.json
}

# Least-privilege policy — only what the app needs
data "aws_iam_policy_document" "app_permissions" {
  # Read the one secret the app needs
  statement {
    actions   = ["secretsmanager:GetSecretValue"]
    resources = ["arn:aws:secretsmanager:${var.aws_region}:*:secret:${var.secret_name}*"]
  }

  # S3 access for uploads bucket
  statement {
    actions   = ["s3:GetObject", "s3:PutObject", "s3:DeleteObject"]
    resources = ["arn:aws:s3:::${var.app_name}-uploads/*"]
  }

  statement {
    actions   = ["s3:ListBucket"]
    resources = ["arn:aws:s3:::${var.app_name}-uploads"]
  }

  # SSM Session Manager (replaces SSH in production)
  statement {
    actions   = ["ssm:UpdateInstanceInformation", "ssmmessages:*", "ec2messages:*"]
    resources = ["*"]
  }

  # CloudWatch Logs
  statement {
    actions   = ["logs:CreateLogGroup", "logs:CreateLogStream", "logs:PutLogEvents"]
    resources = ["arn:aws:logs:${var.aws_region}:*:log-group:/app/${var.app_name}*"]
  }
}

resource "aws_iam_role_policy" "app" {
  name   = "${var.app_name}-policy"
  role   = aws_iam_role.app.id
  policy = data.aws_iam_policy_document.app_permissions.json
}

resource "aws_iam_instance_profile" "app" {
  name = "${var.app_name}-profile"
  role = aws_iam_role.app.name
}
```

---

## 4. EC2 Instance

```hcl
# terraform/ec2.tf
resource "aws_instance" "app" {
  ami                    = var.ami_id
  instance_type          = var.instance_type
  subnet_id              = var.subnet_id
  vpc_security_group_ids = [aws_security_group.app.id]
  iam_instance_profile   = aws_iam_instance_profile.app.name
  key_name               = var.key_name

  # IMDSv2 — required; v1 disabled
  metadata_options {
    http_endpoint               = "enabled"
    http_tokens                 = "required"   # Enforces IMDSv2
    http_put_response_hop_limit = 1
  }

  # Encrypted root volume
  root_block_device {
    volume_type           = "gp3"
    volume_size           = 20
    encrypted             = true
    delete_on_termination = true
  }

  # User data: install Node, pull app, start with PM2
  user_data = base64encode(templatefile("${path.module}/user_data.sh", {
    secret_name = var.secret_name
    region      = var.aws_region
    app_name    = var.app_name
  }))

  tags = { Name = "${var.app_name}-server" }

  lifecycle {
    # Prevent accidental destroy in production
    prevent_destroy = true
  }
}

resource "aws_eip" "app" {
  instance = aws_instance.app.id
  domain   = "vpc"
  tags     = { Name = "${var.app_name}-eip" }
}
```

---

## 5. User Data Bootstrap Script

```bash
# terraform/user_data.sh
#!/bin/bash
set -euo pipefail

# Update and install dependencies
dnf update -y
dnf install -y nodejs npm git

# Install PM2 globally
npm install -g pm2

# Create app directory and user
useradd -m -s /bin/bash appuser
mkdir -p /app
chown appuser:appuser /app

# Clone app (or pull from S3 artifact)
cd /app
git clone https://github.com/YOUR_ORG/YOUR_REPO.git .
npm ci --omit=dev

# Write PM2 ecosystem config
cat > /app/ecosystem.config.cjs << 'EOF'
module.exports = {
  apps: [{
    name:         '${app_name}',
    script:       'src/server.js',
    instances:    'max',
    exec_mode:    'cluster',
    env: {
      NODE_ENV:    'production',
      AWS_REGION:  '${region}',
      SECRET_NAME: '${secret_name}',
      PORT:        5000,
    }
  }]
};
EOF

# Start app as appuser
su - appuser -c "cd /app && pm2 start /app/ecosystem.config.cjs"
su - appuser -c "pm2 save"

# PM2 startup on reboot
pm2 startup systemd -u appuser --hp /home/appuser
```

---

## 6. CloudWatch Log Group

```hcl
# terraform/cloudwatch.tf
resource "aws_cloudwatch_log_group" "app" {
  name              = "/app/${var.app_name}"
  retention_in_days = 30

  tags = { Name = "${var.app_name}-logs" }
}
```

---

## 7. Outputs

```hcl
# terraform/outputs.tf
output "instance_id"        { value = aws_instance.app.id }
output "public_ip"          { value = aws_eip.app.public_ip }
output "instance_profile"   { value = aws_iam_instance_profile.app.name }
output "security_group_id"  { value = aws_security_group.app.id }
```

---

## 8. Secrets Manager Secret (DB Credentials)

```hcl
# terraform/secrets.tf
resource "aws_secretsmanager_secret" "db" {
  name                    = var.secret_name
  description             = "MongoDB/DB connection credentials for ${var.app_name}"
  recovery_window_in_days = 7
}

resource "aws_secretsmanager_secret_version" "db" {
  secret_id = aws_secretsmanager_secret.db.id

  # Placeholder — real credentials set manually or via CI/CD, never in Terraform state
  secret_string = jsonencode({
    uri      = "REPLACE_ME"
    password = "REPLACE_ME"
  })

  lifecycle {
    # Prevent Terraform from overwriting credentials set outside Terraform
    ignore_changes = [secret_string]
  }
}
```

---

## Key Rules

| Rule | Why |
|------|-----|
| `http_tokens = "required"` | IMDSv2 only — blocks SSRF attacks |
| IAM instance profile | No hardcoded AWS keys anywhere |
| `ignore_changes = [secret_string]` | Secrets set manually won't be overwritten |
| Encrypted EBS | Data at rest protected |
| `prevent_destroy = true` | Guards against accidental `terraform destroy` |

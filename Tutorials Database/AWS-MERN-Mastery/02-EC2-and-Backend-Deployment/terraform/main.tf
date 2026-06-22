/**
 * Module 02: EC2 & Backend Deployment — Terraform
 * Deploys: VPC (default), Security Group, EC2 instance, Elastic IP
 */

terraform {
  required_version = ">= 1.5.0"
  required_providers {
    aws = {
      source  = "hashicorp/aws"
      version = "~> 5.0"
    }
  }
}

provider "aws" {
  region = var.aws_region

  default_tags {
    tags = {
      Project     = var.project_name
      Environment = var.environment
      ManagedBy   = "terraform"
    }
  }
}

# ============================================================
# Data Sources
# ============================================================

# Get the latest Ubuntu 22.04 AMI
data "aws_ami" "ubuntu" {
  most_recent = true
  owners      = ["099720109477"] # Canonical

  filter {
    name   = "name"
    values = ["ubuntu/images/hvm-ssd/ubuntu-jammy-22.04-amd64-server-*"]
  }

  filter {
    name   = "virtualization-type"
    values = ["hvm"]
  }

  filter {
    name   = "architecture"
    values = ["x86_64"]
  }
}

# Get default VPC
data "aws_vpc" "default" {
  default = true
}

# Get default subnets
data "aws_subnets" "default" {
  filter {
    name   = "vpc-id"
    values = [data.aws_vpc.default.id]
  }
}

# Get current caller identity
data "aws_caller_identity" "current" {}

# Get IAM instance profile (created in Module 01)
data "aws_iam_instance_profile" "ec2_node_api" {
  name = "${var.project_name}-ec2-node-api-profile"
}

# ============================================================
# Security Group
# ============================================================

resource "aws_security_group" "ec2_api" {
  name        = "${var.project_name}-api-sg"
  description = "Security group for MERN Node.js API"
  vpc_id      = data.aws_vpc.default.id

  # SSH — restrict to your IP in production!
  ingress {
    description = "SSH access"
    from_port   = 22
    to_port     = 22
    protocol    = "tcp"
    cidr_blocks = var.allowed_ssh_cidrs
  }

  # HTTP
  ingress {
    description = "HTTP"
    from_port   = 80
    to_port     = 80
    protocol    = "tcp"
    cidr_blocks = ["0.0.0.0/0"]
    ipv6_cidr_blocks = ["::/0"]
  }

  # HTTPS
  ingress {
    description = "HTTPS"
    from_port   = 443
    to_port     = 443
    protocol    = "tcp"
    cidr_blocks = ["0.0.0.0/0"]
    ipv6_cidr_blocks = ["::/0"]
  }

  # All outbound traffic
  egress {
    from_port        = 0
    to_port          = 0
    protocol         = "-1"
    cidr_blocks      = ["0.0.0.0/0"]
    ipv6_cidr_blocks = ["::/0"]
  }

  tags = {
    Name = "${var.project_name}-api-sg"
  }
}

# ============================================================
# Key Pair
# ============================================================

resource "aws_key_pair" "ec2_key" {
  key_name   = "${var.project_name}-key"
  public_key = var.ec2_public_key  # Content of your ~/.ssh/id_rsa.pub

  tags = {
    Name = "${var.project_name}-key"
  }
}

# ============================================================
# EC2 Instance
# ============================================================

resource "aws_instance" "api_server" {
  ami                    = data.aws_ami.ubuntu.id
  instance_type          = var.instance_type
  key_name               = aws_key_pair.ec2_key.key_name
  vpc_security_group_ids = [aws_security_group.ec2_api.id]
  subnet_id              = data.aws_subnets.default.ids[0]
  iam_instance_profile   = data.aws_iam_instance_profile.ec2_node_api.name

  # Prevent accidental termination in production
  disable_api_termination = var.environment == "production" ? true : false

  # EBS root volume — encrypted, gp3
  root_block_device {
    volume_type           = "gp3"
    volume_size           = var.root_volume_size_gb
    encrypted             = true
    delete_on_termination = true

    tags = {
      Name = "${var.project_name}-api-root"
    }
  }

  # Bootstrap script — runs on first launch
  user_data = base64encode(templatefile("${path.module}/userdata.sh.tpl", {
    repo_url     = var.github_repo_url
    project_name = var.project_name
    node_version = "20"
  }))

  # Ensure new instance is created before old one is destroyed
  lifecycle {
    create_before_destroy = true

    # Don't replace instance if only AMI changes
    # (manage AMI updates via new deployments, not Terraform replacements)
    ignore_changes = [ami, user_data]
  }

  tags = {
    Name = "${var.project_name}-api-server"
  }
}

# ============================================================
# Elastic IP
# ============================================================

resource "aws_eip" "api_server" {
  instance = aws_instance.api_server.id
  domain   = "vpc"

  # EIP depends on the instance
  depends_on = [aws_instance.api_server]

  tags = {
    Name = "${var.project_name}-api-eip"
  }
}

# ============================================================
# CloudWatch: Basic EC2 Monitoring
# ============================================================

resource "aws_cloudwatch_metric_alarm" "high_cpu" {
  alarm_name          = "${var.project_name}-high-cpu"
  comparison_operator = "GreaterThanThreshold"
  evaluation_periods  = "2"
  metric_name         = "CPUUtilization"
  namespace           = "AWS/EC2"
  period              = "300"
  statistic           = "Average"
  threshold           = "80"
  alarm_description   = "EC2 CPU exceeds 80%"
  alarm_actions       = var.alarm_sns_topic_arn != "" ? [var.alarm_sns_topic_arn] : []

  dimensions = {
    InstanceId = aws_instance.api_server.id
  }
}

resource "aws_cloudwatch_metric_alarm" "status_check_failed" {
  alarm_name          = "${var.project_name}-status-check"
  comparison_operator = "GreaterThanThreshold"
  evaluation_periods  = "2"
  metric_name         = "StatusCheckFailed"
  namespace           = "AWS/EC2"
  period              = "60"
  statistic           = "Maximum"
  threshold           = "0"
  alarm_description   = "EC2 status check failed — instance may be unhealthy"

  dimensions = {
    InstanceId = aws_instance.api_server.id
  }

  # Auto-recover the instance on failure
  alarm_actions = ["arn:aws:automate:${var.aws_region}:ec2:recover"]
}

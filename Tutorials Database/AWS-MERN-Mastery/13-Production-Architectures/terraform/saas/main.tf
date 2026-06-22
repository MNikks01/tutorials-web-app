# Module 13: Architecture 5 — Multi-Tenant SaaS Terraform
# Cost: ~$600-2000/month | Stack: ECS + RDS + Cognito + separate tenant isolation
# Use when: SaaS product with multiple customers, data isolation requirements

terraform {
  required_providers {
    aws    = { source = "hashicorp/aws", version = "~> 5.0" }
    random = { source = "hashicorp/random", version = "~> 3.0" }
  }
}

provider "aws" { region = var.region }
provider "aws" { alias = "us_east_1"; region = "us-east-1" }

variable "region"      { default = "us-east-1" }
variable "project"     { default = "mern-saas" }
variable "environment" { default = "production" }
variable "domain_name" {}

data "aws_caller_identity" "current" {}
data "aws_availability_zones" "available" { state = "available" }

locals {
  azs = slice(data.aws_availability_zones.available.names, 0, 2)
}

# =====================
# Cognito — Multi-tenant User Pools
# =====================
# One User Pool per tenant (strict isolation) OR
# One shared User Pool with tenant Groups (simpler)
# This uses shared pool with Groups (simpler, scales to 100s of tenants)

resource "aws_cognito_user_pool" "main" {
  name = "${var.project}-users"

  # Custom attribute for tenant ID
  schema {
    attribute_data_type      = "String"
    name                     = "tenant_id"
    developer_only_attribute = false
    mutable                  = false
    string_attribute_constraints { min_length = "1"; max_length = "128" }
  }

  schema {
    attribute_data_type      = "String"
    name                     = "role"
    developer_only_attribute = false
    mutable                  = true
    string_attribute_constraints { min_length = "1"; max_length = "64" }
  }

  password_policy {
    minimum_length    = 12
    require_uppercase = true
    require_lowercase = true
    require_numbers   = true
    require_symbols   = false
  }

  auto_verified_attributes = ["email"]
  username_attributes      = ["email"]

  lambda_config {
    pre_token_generation = aws_lambda_function.pre_token.arn
  }
}

resource "aws_cognito_user_pool_client" "spa" {
  name         = "${var.project}-spa-client"
  user_pool_id = aws_cognito_user_pool.main.id

  explicit_auth_flows = [
    "ALLOW_USER_PASSWORD_AUTH",
    "ALLOW_REFRESH_TOKEN_AUTH",
    "ALLOW_USER_SRP_AUTH"
  ]

  generate_secret                      = false
  prevent_user_existence_errors        = "ENABLED"
  allowed_oauth_flows_user_pool_client = false

  read_attributes  = ["email", "custom:tenant_id", "custom:role"]
  write_attributes = ["email"]
}

# Pre-token generation Lambda: inject tenant_id into JWT
resource "aws_iam_role" "pre_token_lambda" {
  name = "${var.project}-pre-token-role"
  assume_role_policy = jsonencode({
    Version = "2012-10-17"
    Statement = [{ Effect = "Allow", Principal = { Service = "lambda.amazonaws.com" }, Action = "sts:AssumeRole" }]
  })
}

resource "aws_iam_role_policy_attachment" "pre_token_basic" {
  role       = aws_iam_role.pre_token_lambda.name
  policy_arn = "arn:aws:iam::aws:policy/service-role/AWSLambdaBasicExecutionRole"
}

resource "aws_lambda_function" "pre_token" {
  function_name = "${var.project}-pre-token"
  runtime       = "nodejs20.x"
  role          = aws_iam_role.pre_token_lambda.arn
  handler       = "index.handler"
  filename      = data.archive_file.pre_token.output_path

  # The function adds custom claims to the JWT
}

data "archive_file" "pre_token" {
  type        = "zip"
  output_path = "/tmp/pre_token.zip"
  source {
    content  = <<EOF
exports.handler = async (event) => {
  // Add tenant_id to JWT token claims
  event.response = {
    claimsOverrideDetails: {
      claimsToAddOrOverride: {
        tenant_id: event.request.userAttributes['custom:tenant_id'] || '',
        role:      event.request.userAttributes['custom:role'] || 'member',
      }
    }
  };
  return event;
};
EOF
    filename = "index.js"
  }
}

resource "aws_lambda_permission" "cognito_pre_token" {
  statement_id  = "AllowCognitoInvoke"
  action        = "lambda:InvokeFunction"
  function_name = aws_lambda_function.pre_token.function_name
  principal     = "cognito-idp.amazonaws.com"
  source_arn    = aws_cognito_user_pool.main.arn
}

# =====================
# RDS with Row-Level Security (tenant isolation via DB)
# =====================
resource "aws_db_subnet_group" "main" {
  name       = "${var.project}-db-subnet"
  subnet_ids = [for s in aws_subnet.database : s.id]
}

resource "random_password" "rds" {
  length  = 32
  special = false
}

resource "aws_db_instance" "main" {
  identifier        = "${var.project}-postgres"
  engine            = "postgres"
  engine_version    = "16"
  instance_class    = "db.t3.medium"
  allocated_storage = 200
  storage_encrypted = true

  db_name  = "mernapp"
  username = "mernuser"
  password = random_password.rds.result

  db_subnet_group_name   = aws_db_subnet_group.main.name
  vpc_security_group_ids = [aws_security_group.rds.id]
  multi_az               = true

  backup_retention_period = 7
  deletion_protection     = true
  skip_final_snapshot     = false
  final_snapshot_identifier = "${var.project}-final"
}

# Store RDS credentials in Secrets Manager
resource "aws_secretsmanager_secret" "rds" {
  name = "${var.project}/${var.environment}/rds"
}

resource "aws_secretsmanager_secret_version" "rds" {
  secret_id = aws_secretsmanager_secret.rds.id
  secret_string = jsonencode({
    host     = aws_db_instance.main.address
    port     = 5432
    database = "mernapp"
    username = "mernuser"
    password = random_password.rds.result
  })

  lifecycle { ignore_changes = [secret_string] }
}

# =====================
# S3 — Per-tenant buckets or prefix-based isolation
# =====================
resource "aws_s3_bucket" "tenant_files" {
  bucket = "${var.project}-tenant-files-${data.aws_caller_identity.current.account_id}"
}

resource "aws_s3_bucket_public_access_block" "tenant_files" {
  bucket = aws_s3_bucket.tenant_files.id
  block_public_acls       = true
  block_public_policy     = true
  ignore_public_acls      = true
  restrict_public_buckets = true
}

# IAM policy: tasks can only access their tenant's prefix
# Enforced at application layer via presigned URLs scoped to tenant prefix

# =====================
# VPC (reuse pattern from high-traffic)
# =====================
resource "aws_vpc" "main" {
  cidr_block           = "10.0.0.0/16"
  enable_dns_support   = true
  enable_dns_hostnames = true
}

resource "aws_subnet" "public" {
  count                   = 2
  vpc_id                  = aws_vpc.main.id
  cidr_block              = "10.0.${count.index + 1}.0/24"
  availability_zone       = local.azs[count.index]
  map_public_ip_on_launch = true
}

resource "aws_subnet" "private" {
  count             = 2
  vpc_id            = aws_vpc.main.id
  cidr_block        = "10.0.${count.index + 10}.0/24"
  availability_zone = local.azs[count.index]
}

resource "aws_subnet" "database" {
  count             = 2
  vpc_id            = aws_vpc.main.id
  cidr_block        = "10.0.${count.index + 20}.0/24"
  availability_zone = local.azs[count.index]
}

# (IGW, NAT, route tables omitted for brevity — same as high-traffic/main.tf)

resource "aws_security_group" "rds" {
  name   = "${var.project}-rds-sg"
  vpc_id = aws_vpc.main.id
  ingress { from_port = 5432; to_port = 5432; protocol = "tcp"; cidr_blocks = [aws_vpc.main.cidr_block] }
}

# =====================
# Outputs
# =====================
output "cognito_user_pool_id"  { value = aws_cognito_user_pool.main.id }
output "cognito_client_id"     { value = aws_cognito_user_pool_client.spa.id }
output "rds_endpoint"          { value = aws_db_instance.main.endpoint }
output "tenant_bucket"         { value = aws_s3_bucket.tenant_files.id }
output "rds_secret_arn"        { value = aws_secretsmanager_secret.rds.arn }

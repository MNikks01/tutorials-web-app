terraform {
  required_providers {
    aws = { source = "hashicorp/aws", version = "~> 5.0" }
    random = { source = "hashicorp/random", version = "~> 3.0" }
  }
}

variable "project"     { default = "mern-app" }
variable "environment" { default = "dev" }

locals {
  prefix = "${var.project}/${var.environment}"
}

# ─── KMS Key for Secret Encryption ──────────────────────────────────────────

resource "aws_kms_key" "secrets" {
  description             = "${var.project} secrets encryption key"
  deletion_window_in_days = 10
  enable_key_rotation     = true

  tags = {
    Project     = var.project
    Environment = var.environment
  }
}

resource "aws_kms_alias" "secrets" {
  name          = "alias/${var.project}-${var.environment}-secrets"
  target_key_id = aws_kms_key.secrets.key_id
}

# ─── JWT Secrets ─────────────────────────────────────────────────────────────

resource "random_password" "jwt_access" {
  length  = 64
  special = false
}

resource "random_password" "jwt_refresh" {
  length  = 64
  special = false
}

resource "aws_secretsmanager_secret" "jwt" {
  name        = "${local.prefix}/jwt"
  description = "JWT signing secrets"
  kms_key_id  = aws_kms_key.secrets.arn

  tags = {
    Project     = var.project
    Environment = var.environment
  }
}

resource "aws_secretsmanager_secret_version" "jwt" {
  secret_id = aws_secretsmanager_secret.jwt.id
  secret_string = jsonencode({
    accessSecret  = random_password.jwt_access.result
    refreshSecret = random_password.jwt_refresh.result
  })
}

# ─── MongoDB URI Secret ───────────────────────────────────────────────────────

resource "aws_secretsmanager_secret" "mongodb" {
  name        = "${local.prefix}/mongodb"
  description = "MongoDB connection URI"
  kms_key_id  = aws_kms_key.secrets.arn

  tags = {
    Project     = var.project
    Environment = var.environment
  }
}

# NOTE: Set the actual URI manually after creation to avoid it appearing in Terraform state
# aws secretsmanager put-secret-value --secret-id "mern-app/dev/mongodb" \
#   --secret-string '{"uri":"mongodb+srv://..."}'

resource "aws_secretsmanager_secret_version" "mongodb_placeholder" {
  secret_id     = aws_secretsmanager_secret.mongodb.id
  secret_string = jsonencode({ uri = "REPLACE_ME_WITH_ACTUAL_URI" })

  lifecycle {
    ignore_changes = [secret_string]  # Don't overwrite manual updates
  }
}

# ─── RDS Secret with Rotation ────────────────────────────────────────────────

resource "random_password" "rds" {
  length           = 32
  special          = true
  override_special = "!#$%&*()-_=+[]{}<>:?"
}

resource "aws_secretsmanager_secret" "rds" {
  name        = "${local.prefix}/rds"
  description = "RDS PostgreSQL credentials"
  kms_key_id  = aws_kms_key.secrets.arn

  # Auto-delete after 7 days when destroyed (allows recovery)
  recovery_window_in_days = 7

  tags = {
    Project     = var.project
    Environment = var.environment
  }
}

resource "aws_secretsmanager_secret_version" "rds" {
  secret_id = aws_secretsmanager_secret.rds.id
  secret_string = jsonencode({
    username = "mernapp"
    password = random_password.rds.result
    engine   = "postgres"
    host     = "REPLACE_WITH_RDS_ENDPOINT"
    port     = 5432
    dbname   = "mernapp"
  })
}

# ─── IAM Policy for Application Access ───────────────────────────────────────

resource "aws_iam_policy" "secrets_read" {
  name        = "${var.project}-${var.environment}-secrets-read"
  description = "Allow reading app secrets from Secrets Manager"

  policy = jsonencode({
    Version = "2012-10-17"
    Statement = [
      {
        Effect = "Allow"
        Action = [
          "secretsmanager:GetSecretValue",
          "secretsmanager:DescribeSecret"
        ]
        Resource = [
          aws_secretsmanager_secret.jwt.arn,
          aws_secretsmanager_secret.mongodb.arn,
          aws_secretsmanager_secret.rds.arn,
        ]
      },
      {
        Effect   = "Allow"
        Action   = ["kms:Decrypt"]
        Resource = aws_kms_key.secrets.arn
      }
    ]
  })
}

# ─── Outputs ─────────────────────────────────────────────────────────────────

output "jwt_secret_arn"     { value = aws_secretsmanager_secret.jwt.arn }
output "mongodb_secret_arn" { value = aws_secretsmanager_secret.mongodb.arn }
output "rds_secret_arn"     { value = aws_secretsmanager_secret.rds.arn }
output "secrets_policy_arn" { value = aws_iam_policy.secrets_read.arn }

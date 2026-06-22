# Module 07 — Secrets Manager & SSM Parameter Store: Terraform Examples

## 1. Secrets Manager — Application Secrets

```hcl
# terraform/secrets.tf

# MongoDB connection string
resource "aws_secretsmanager_secret" "mongodb" {
  name                    = "/${var.environment}/${var.app_name}/mongodb"
  description             = "MongoDB Atlas connection credentials"
  recovery_window_in_days = 7

  tags = { Name = "${var.app_name}-mongodb-secret" }
}

resource "aws_secretsmanager_secret_version" "mongodb" {
  secret_id = aws_secretsmanager_secret.mongodb.id

  # Placeholder — set real value via CLI or console, never in Terraform
  secret_string = jsonencode({
    uri      = "REPLACE_WITH_ACTUAL_URI"
    database = var.db_name
  })

  lifecycle {
    # Prevent Terraform from overwriting credentials changed outside Terraform
    ignore_changes = [secret_string]
  }
}

# JWT signing secret
resource "aws_secretsmanager_secret" "jwt" {
  name                    = "/${var.environment}/${var.app_name}/jwt"
  description             = "JWT signing secret"
  recovery_window_in_days = 7
}

resource "aws_secretsmanager_secret_version" "jwt" {
  secret_id     = aws_secretsmanager_secret.jwt.id
  secret_string = random_password.jwt.result

  lifecycle {
    ignore_changes = [secret_string]
  }
}

resource "random_password" "jwt" {
  length  = 64
  special = false   # Base64-safe
}
```

---

## 2. Automatic Secret Rotation

```hcl
# terraform/rotation.tf

# Lambda for rotation (use AWS-managed rotation Lambda for RDS)
resource "aws_secretsmanager_secret_rotation" "mongodb" {
  secret_id           = aws_secretsmanager_secret.mongodb.id
  rotation_lambda_arn = var.rotation_lambda_arn

  rotation_rules {
    automatically_after_days = 30
  }
}

# Resource-based policy — allow specific IAM roles to read
resource "aws_secretsmanager_secret_policy" "mongodb" {
  secret_arn = aws_secretsmanager_secret.mongodb.arn

  policy = jsonencode({
    Version = "2012-10-17"
    Statement = [
      {
        Sid    = "AllowAppAccess"
        Effect = "Allow"
        Principal = {
          AWS = [
            aws_iam_role.app.arn,
            aws_iam_role.lambda_exec.arn,
          ]
        }
        Action   = "secretsmanager:GetSecretValue"
        Resource = "*"
      },
      {
        Sid    = "DenyAllOtherAccess"
        Effect = "Deny"
        Principal = { AWS = "*" }
        Action   = "secretsmanager:GetSecretValue"
        Resource = "*"
        Condition = {
          ArnNotLike = {
            "aws:PrincipalArn" = [
              aws_iam_role.app.arn,
              aws_iam_role.lambda_exec.arn,
            ]
          }
        }
      }
    ]
  })
}
```

---

## 3. SSM Parameter Store — Non-Sensitive Config

```hcl
# terraform/ssm.tf

# Free-tier String parameters (non-sensitive)
resource "aws_ssm_parameter" "app_url" {
  name  = "/${var.environment}/${var.app_name}/config/app-url"
  type  = "String"
  value = "https://${var.domain_name}"
}

resource "aws_ssm_parameter" "allowed_origins" {
  name  = "/${var.environment}/${var.app_name}/config/allowed-origins"
  type  = "String"
  value = "https://${var.domain_name},https://www.${var.domain_name}"
}

resource "aws_ssm_parameter" "max_upload_size" {
  name  = "/${var.environment}/${var.app_name}/config/max-upload-mb"
  type  = "String"
  value = "100"
}

# Feature flags (read by app on startup)
resource "aws_ssm_parameter" "feature_maintenance_mode" {
  name  = "/${var.environment}/${var.app_name}/features/maintenance-mode"
  type  = "String"
  value = "false"
}

resource "aws_ssm_parameter" "feature_new_ui" {
  name  = "/${var.environment}/${var.app_name}/features/new-ui"
  type  = "String"
  value = "false"
}

# SecureString for sensitive-but-not-secret values
resource "aws_ssm_parameter" "stripe_publishable_key" {
  name  = "/${var.environment}/${var.app_name}/stripe/publishable-key"
  type  = "SecureString"
  value = var.stripe_publishable_key   # Not truly secret but encrypted at rest
}
```

---

## 4. IAM Policy — Secrets Manager + SSM Access

```hcl
# terraform/iam_secrets.tf
data "aws_iam_policy_document" "secrets_access" {
  # Secrets Manager — specific secrets only
  statement {
    sid = "ReadAppSecrets"
    actions = [
      "secretsmanager:GetSecretValue",
      "secretsmanager:DescribeSecret",
    ]
    resources = [
      aws_secretsmanager_secret.mongodb.arn,
      aws_secretsmanager_secret.jwt.arn,
    ]
  }

  # SSM — read all params under /env/app/ prefix
  statement {
    sid     = "ReadSSMParameters"
    actions = ["ssm:GetParameter", "ssm:GetParameters", "ssm:GetParametersByPath"]
    resources = [
      "arn:aws:ssm:${var.aws_region}:${data.aws_caller_identity.current.account_id}:parameter/${var.environment}/${var.app_name}/*"
    ]
  }

  # KMS — decrypt SecureString parameters
  statement {
    sid     = "DecryptSSM"
    actions = ["kms:Decrypt"]
    resources = [var.kms_key_arn]
    condition {
      test     = "StringEquals"
      variable = "kms:ViaService"
      values   = ["ssm.${var.aws_region}.amazonaws.com"]
    }
  }
}

resource "aws_iam_role_policy" "secrets" {
  name   = "${var.app_name}-secrets-policy"
  role   = aws_iam_role.app.id
  policy = data.aws_iam_policy_document.secrets_access.json
}
```

---

## 5. KMS Key (Customer-Managed Encryption)

```hcl
# terraform/kms.tf
resource "aws_kms_key" "app" {
  description             = "CMK for ${var.app_name} secrets and parameters"
  deletion_window_in_days = 7
  enable_key_rotation     = true

  policy = jsonencode({
    Version = "2012-10-17"
    Statement = [
      {
        Sid    = "Enable IAM Root"
        Effect = "Allow"
        Principal = {
          AWS = "arn:aws:iam::${data.aws_caller_identity.current.account_id}:root"
        }
        Action   = "kms:*"
        Resource = "*"
      },
      {
        Sid    = "Allow App Role"
        Effect = "Allow"
        Principal = { AWS = aws_iam_role.app.arn }
        Action   = ["kms:Decrypt", "kms:DescribeKey"]
        Resource = "*"
      }
    ]
  })
}

resource "aws_kms_alias" "app" {
  name          = "alias/${var.app_name}"
  target_key_id = aws_kms_key.app.key_id
}
```

---

## 6. CloudWatch Alarm — Secret Access Anomaly

```hcl
# terraform/secrets_monitoring.tf

# Log metric filter for Secrets Manager access in CloudTrail
resource "aws_cloudwatch_log_metric_filter" "secret_access" {
  name           = "${var.app_name}-secret-access"
  log_group_name = var.cloudtrail_log_group
  pattern        = "{ ($.eventSource = secretsmanager.amazonaws.com) && ($.eventName = GetSecretValue) }"

  metric_transformation {
    name      = "SecretAccessCount"
    namespace = "${var.app_name}/Security"
    value     = "1"
  }
}

resource "aws_cloudwatch_metric_alarm" "secret_access_spike" {
  alarm_name          = "${var.app_name}-secret-access-spike"
  comparison_operator = "GreaterThanThreshold"
  evaluation_periods  = 1
  metric_name         = "SecretAccessCount"
  namespace           = "${var.app_name}/Security"
  period              = 300
  statistic           = "Sum"
  threshold           = 100   # Alert if > 100 accesses in 5 min (indicates missing cache)
  alarm_actions       = [var.sns_topic_arn]
}
```

---

## 7. Outputs

```hcl
output "mongodb_secret_arn"      { value = aws_secretsmanager_secret.mongodb.arn }
output "jwt_secret_arn"          { value = aws_secretsmanager_secret.jwt.arn }
output "kms_key_arn"             { value = aws_kms_key.app.arn }
output "ssm_config_prefix"       { value = "/${var.environment}/${var.app_name}/config/" }
```

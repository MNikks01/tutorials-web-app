terraform {
  required_providers {
    aws = { source = "hashicorp/aws", version = "~> 5.0" }
  }
}

variable "project"     { default = "mern-app" }
variable "environment" { default = "dev" }
variable "app_domain"  { default = "myapp.com" }

locals {
  pool_name = "${var.project}-${var.environment}-users"
}

# ─── Cognito User Pool ───────────────────────────────────────────────────────

resource "aws_cognito_user_pool" "main" {
  name = local.pool_name

  # Sign-in with email (not username)
  username_attributes      = ["email"]
  auto_verified_attributes = ["email"]

  # Email as alias (allows lookup by email)
  alias_attributes = []

  username_configuration {
    case_sensitive = false
  }

  # Password policy
  password_policy {
    minimum_length                   = 8
    require_uppercase                = true
    require_lowercase                = true
    require_numbers                  = true
    require_symbols                  = false
    temporary_password_validity_days = 7
  }

  # MFA (optional TOTP — users can enable per account)
  mfa_configuration = "OFF"

  # Email verification
  verification_message_template {
    default_email_option = "CONFIRM_WITH_CODE"
    email_subject        = "Your ${var.project} verification code"
    email_message        = "Your verification code is {####}"
  }

  # Account recovery
  account_recovery_setting {
    recovery_mechanism {
      name     = "verified_email"
      priority = 1
    }
  }

  # Schema (required + custom attributes)
  schema {
    name                     = "email"
    attribute_data_type      = "String"
    required                 = true
    mutable                  = false
    string_attribute_constraints {
      min_length = 5
      max_length = 255
    }
  }

  schema {
    name                     = "name"
    attribute_data_type      = "String"
    required                 = true
    mutable                  = true
    string_attribute_constraints {
      min_length = 1
      max_length = 255
    }
  }

  # Custom attribute: role
  schema {
    name                     = "role"
    attribute_data_type      = "String"
    required                 = false
    mutable                  = true
    string_attribute_constraints {
      min_length = 1
      max_length = 50
    }
  }

  # Prevent user existence errors (don't reveal if email is registered)
  user_pool_add_ons {
    advanced_security_mode = "AUDIT"  # Use ENFORCED for strict protection
  }

  # Email configuration (SES for production)
  email_configuration {
    email_sending_account = "COGNITO_DEFAULT"  # Use SES in production
  }

  # Admin-only creation disabled — users can self-register
  admin_create_user_config {
    allow_admin_create_user_only = false
  }

  tags = {
    Environment = var.environment
    Project     = var.project
  }
}

# ─── User Pool Groups ────────────────────────────────────────────────────────

resource "aws_cognito_user_group" "admins" {
  user_pool_id = aws_cognito_user_pool.main.id
  name         = "Admins"
  description  = "Administrator users"
  precedence   = 1
}

resource "aws_cognito_user_group" "users" {
  user_pool_id = aws_cognito_user_pool.main.id
  name         = "Users"
  description  = "Standard users"
  precedence   = 10
}

# ─── App Client (for SPA/React — no client secret) ──────────────────────────

resource "aws_cognito_user_pool_client" "spa" {
  name         = "${var.project}-${var.environment}-spa"
  user_pool_id = aws_cognito_user_pool.main.id

  # No client secret (required for browser-based apps)
  generate_secret = false

  # Allowed auth flows
  explicit_auth_flows = [
    "ALLOW_USER_PASSWORD_AUTH",
    "ALLOW_USER_SRP_AUTH",
    "ALLOW_REFRESH_TOKEN_AUTH",
  ]

  # Token validity
  access_token_validity  = 15    # 15 minutes
  id_token_validity      = 60    # 60 minutes
  refresh_token_validity = 7     # 7 days

  token_validity_units {
    access_token  = "minutes"
    id_token      = "minutes"
    refresh_token = "days"
  }

  # Prevent user existence errors
  prevent_user_existence_errors = "ENABLED"

  # OAuth (optional — for social sign-in)
  allowed_oauth_flows_user_pool_client = false
  supported_identity_providers         = ["COGNITO"]

  # Callback URLs (for hosted UI OAuth)
  callback_urls = [
    "https://${var.app_domain}/auth/callback",
    "http://localhost:3000/auth/callback",
  ]
  logout_urls = [
    "https://${var.app_domain}/",
    "http://localhost:3000/",
  ]

  read_attributes  = ["email", "name", "custom:role"]
  write_attributes = ["email", "name"]
}

# ─── App Client (for server-side / Lambda — with client secret) ──────────────

resource "aws_cognito_user_pool_client" "server" {
  name         = "${var.project}-${var.environment}-server"
  user_pool_id = aws_cognito_user_pool.main.id

  generate_secret = true  # Server can keep secret securely

  explicit_auth_flows = [
    "ALLOW_ADMIN_USER_PASSWORD_AUTH",
    "ALLOW_REFRESH_TOKEN_AUTH",
  ]

  access_token_validity  = 15
  id_token_validity      = 60
  refresh_token_validity = 30

  token_validity_units {
    access_token  = "minutes"
    id_token      = "minutes"
    refresh_token = "days"
  }

  prevent_user_existence_errors = "ENABLED"
}

# ─── User Pool Domain ────────────────────────────────────────────────────────

resource "aws_cognito_user_pool_domain" "main" {
  domain       = "${var.project}-${var.environment}-auth"
  user_pool_id = aws_cognito_user_pool.main.id
}

# ─── Identity Pool (for temporary AWS credentials) ──────────────────────────

resource "aws_cognito_identity_pool" "main" {
  identity_pool_name               = "${var.project} ${var.environment}"
  allow_unauthenticated_identities = false  # Require authentication

  cognito_identity_providers {
    client_id               = aws_cognito_user_pool_client.spa.id
    provider_name           = aws_cognito_user_pool.main.endpoint
    server_side_token_check = false
  }
}

# IAM role for authenticated Cognito Identity Pool users
resource "aws_iam_role" "cognito_authenticated" {
  name = "${var.project}-${var.environment}-cognito-auth"

  assume_role_policy = jsonencode({
    Version = "2012-10-17"
    Statement = [{
      Effect = "Allow"
      Principal = { Federated = "cognito-identity.amazonaws.com" }
      Action = "sts:AssumeRoleWithWebIdentity"
      Condition = {
        StringEquals = {
          "cognito-identity.amazonaws.com:aud" = aws_cognito_identity_pool.main.id
        }
        "ForAnyValue:StringLike" = {
          "cognito-identity.amazonaws.com:amr" = "authenticated"
        }
      }
    }]
  })
}

resource "aws_iam_role_policy" "cognito_authenticated_policy" {
  name = "cognito-authenticated-policy"
  role = aws_iam_role.cognito_authenticated.id

  policy = jsonencode({
    Version = "2012-10-17"
    Statement = [
      {
        Effect   = "Allow"
        Action   = ["s3:GetObject", "s3:PutObject"]
        Resource = "arn:aws:s3:::${var.project}-uploads-${var.environment}/private/$${cognito-identity.amazonaws.com:sub}/*"
      }
    ]
  })
}

resource "aws_cognito_identity_pool_roles_attachment" "main" {
  identity_pool_id = aws_cognito_identity_pool.main.id
  roles = {
    authenticated = aws_iam_role.cognito_authenticated.arn
  }
}

# ─── Outputs ─────────────────────────────────────────────────────────────────

output "user_pool_id"       { value = aws_cognito_user_pool.main.id }
output "user_pool_endpoint" { value = aws_cognito_user_pool.main.endpoint }
output "spa_client_id"      { value = aws_cognito_user_pool_client.spa.id }
output "server_client_id"   { value = aws_cognito_user_pool_client.server.id }
output "identity_pool_id"   { value = aws_cognito_identity_pool.main.id }
output "hosted_ui_url" {
  value = "https://${aws_cognito_user_pool_domain.main.domain}.auth.${data.aws_region.current.name}.amazoncognito.com"
}

data "aws_region" "current" {}

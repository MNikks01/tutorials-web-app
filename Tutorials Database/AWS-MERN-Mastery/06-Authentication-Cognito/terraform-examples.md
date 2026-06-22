# Module 06 — Authentication (Cognito): Terraform Examples

## 1. Cognito User Pool

```hcl
# terraform/cognito.tf
resource "aws_cognito_user_pool" "main" {
  name = "${var.app_name}-user-pool"

  # Username: email only
  username_attributes      = ["email"]
  auto_verified_attributes = ["email"]

  # Password policy
  password_policy {
    minimum_length                   = 12
    require_lowercase                = true
    require_uppercase                = true
    require_numbers                  = true
    require_symbols                  = true
    temporary_password_validity_days = 7
  }

  # MFA — optional for users; REQUIRED for admins via IAM
  mfa_configuration = "OPTIONAL"

  software_token_mfa_configuration {
    enabled = true
  }

  # Account recovery
  account_recovery_setting {
    recovery_mechanism {
      name     = "verified_email"
      priority = 1
    }
  }

  # Email via SES (production) vs Cognito default (dev)
  email_configuration {
    email_sending_account = var.environment == "production" ? "DEVELOPER" : "COGNITO_DEFAULT"
    source_arn            = var.environment == "production" ? var.ses_arn : null
    from_email_address    = var.environment == "production" ? "noreply@${var.domain_name}" : null
  }

  # Standard attributes
  schema {
    name                     = "email"
    attribute_data_type      = "String"
    required                 = true
    mutable                  = true
    string_attribute_constraints {
      min_length = 3
      max_length = 255
    }
  }

  schema {
    name                     = "name"
    attribute_data_type      = "String"
    required                 = false
    mutable                  = true
    string_attribute_constraints {
      min_length = 1
      max_length = 100
    }
  }

  # Custom attributes for RBAC/multi-tenant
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

  schema {
    name                     = "tenant_id"
    attribute_data_type      = "String"
    required                 = false
    mutable                  = true
    string_attribute_constraints {
      min_length = 1
      max_length = 36
    }
  }

  # Lambda triggers
  lambda_config {
    pre_token_generation_config {
      lambda_arn     = aws_lambda_function.pre_token.arn
      lambda_version = "V2_0"
    }
    post_confirmation = aws_lambda_function.post_confirmation.arn
  }

  # Token validity
  user_pool_add_ons {
    advanced_security_mode = "ENFORCED"
  }

  tags = { Name = "${var.app_name}-user-pool" }
}
```

---

## 2. Cognito App Client (SPA — no secret)

```hcl
# terraform/cognito_client.tf

# SPA client — no secret (public client)
resource "aws_cognito_user_pool_client" "spa" {
  name         = "${var.app_name}-spa-client"
  user_pool_id = aws_cognito_user_pool.main.id

  # No client secret — React app can't keep secrets
  generate_secret = false

  # Auth flows for SPA
  explicit_auth_flows = [
    "ALLOW_USER_SRP_AUTH",
    "ALLOW_REFRESH_TOKEN_AUTH",
    "ALLOW_USER_PASSWORD_AUTH",
  ]

  # OAuth 2.0
  allowed_oauth_flows                  = ["code"]
  allowed_oauth_scopes                 = ["email", "openid", "profile"]
  allowed_oauth_flows_user_pool_client = true

  callback_urls = compact([
    "https://${var.domain_name}/auth/callback",
    var.environment != "production" ? "http://localhost:5173/auth/callback" : "",
  ])

  logout_urls = compact([
    "https://${var.domain_name}/",
    var.environment != "production" ? "http://localhost:5173/" : "",
  ])

  supported_identity_providers = ["COGNITO"]

  # Token validity
  access_token_validity  = 1        # 1 hour
  id_token_validity      = 1        # 1 hour
  refresh_token_validity = 30       # 30 days

  token_validity_units {
    access_token  = "hours"
    id_token      = "hours"
    refresh_token = "days"
  }

  # Prevent token reuse
  enable_token_revocation = true

  # Prevent user enumeration
  prevent_user_existence_errors = "ENABLED"
}

# Server-side client (backend API calls to Cognito) — has secret
resource "aws_cognito_user_pool_client" "backend" {
  name            = "${var.app_name}-backend-client"
  user_pool_id    = aws_cognito_user_pool.main.id
  generate_secret = true

  explicit_auth_flows = [
    "ALLOW_ADMIN_USER_PASSWORD_AUTH",
    "ALLOW_REFRESH_TOKEN_AUTH",
  ]

  prevent_user_existence_errors = "ENABLED"
}
```

---

## 3. Cognito User Pool Domain (hosted UI)

```hcl
resource "aws_cognito_user_pool_domain" "main" {
  domain       = var.environment == "production" ? "auth.${var.domain_name}" : "${var.app_name}-${var.environment}"
  user_pool_id = aws_cognito_user_pool.main.id

  # Custom domain requires ACM cert in us-east-1
  certificate_arn = var.environment == "production" ? var.acm_cert_arn_us_east_1 : null
}
```

---

## 4. Cognito Groups for RBAC

```hcl
resource "aws_cognito_user_group" "admin" {
  name         = "Admins"
  user_pool_id = aws_cognito_user_pool.main.id
  description  = "Administrator users"
  precedence   = 1
  role_arn     = aws_iam_role.cognito_admin.arn
}

resource "aws_cognito_user_group" "member" {
  name         = "Members"
  user_pool_id = aws_cognito_user_pool.main.id
  description  = "Standard members"
  precedence   = 2
}
```

---

## 5. Pre-Token Generation Lambda (inject custom claims)

```hcl
# terraform/lambda_pre_token.tf
data "archive_file" "pre_token" {
  type        = "zip"
  source_dir  = "${path.module}/../lambda/pre-token-generation"
  output_path = "${path.module}/.terraform/tmp/pre-token.zip"
}

resource "aws_lambda_function" "pre_token" {
  filename         = data.archive_file.pre_token.output_path
  source_code_hash = data.archive_file.pre_token.output_base64sha256
  function_name    = "${var.app_name}-pre-token-generation"
  role             = aws_iam_role.pre_token_lambda.arn
  handler          = "index.handler"
  runtime          = "nodejs22.x"
  timeout          = 5

  environment {
    variables = {
      USER_POOL_ID = aws_cognito_user_pool.main.id
    }
  }
}

# Allow Cognito to invoke the Lambda
resource "aws_lambda_permission" "cognito_pre_token" {
  statement_id  = "AllowCognitoInvoke"
  action        = "lambda:InvokeFunction"
  function_name = aws_lambda_function.pre_token.arn
  principal     = "cognito-idp.amazonaws.com"
  source_arn    = aws_cognito_user_pool.main.arn
}

# Lambda IAM role — minimal permissions
resource "aws_iam_role" "pre_token_lambda" {
  name = "${var.app_name}-pre-token-role"

  assume_role_policy = jsonencode({
    Version = "2012-10-17"
    Statement = [{
      Action    = "sts:AssumeRole"
      Effect    = "Allow"
      Principal = { Service = "lambda.amazonaws.com" }
    }]
  })
}

resource "aws_iam_role_policy_attachment" "pre_token_logs" {
  role       = aws_iam_role.pre_token_lambda.name
  policy_arn = "arn:aws:iam::aws:policy/service-role/AWSLambdaBasicExecutionRole"
}
```

---

## 6. SSM — Store Cognito IDs for App

```hcl
# terraform/ssm.tf
resource "aws_ssm_parameter" "cognito_user_pool_id" {
  name  = "/${var.environment}/${var.app_name}/cognito/user-pool-id"
  type  = "String"
  value = aws_cognito_user_pool.main.id
}

resource "aws_ssm_parameter" "cognito_client_id" {
  name  = "/${var.environment}/${var.app_name}/cognito/client-id"
  type  = "String"
  value = aws_cognito_user_pool_client.spa.id
}
```

---

## 7. Outputs

```hcl
output "user_pool_id"           { value = aws_cognito_user_pool.main.id }
output "user_pool_arn"          { value = aws_cognito_user_pool.main.arn }
output "spa_client_id"          { value = aws_cognito_user_pool_client.spa.id }
output "backend_client_id"      { value = aws_cognito_user_pool_client.backend.id }
output "cognito_domain"         { value = aws_cognito_user_pool_domain.main.domain }
output "hosted_ui_url"          { value = "https://${aws_cognito_user_pool_domain.main.domain}.auth.${var.aws_region}.amazoncognito.com" }
```

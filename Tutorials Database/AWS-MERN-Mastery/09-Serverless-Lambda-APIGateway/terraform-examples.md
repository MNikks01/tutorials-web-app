# Module 09 — Serverless (Lambda & API Gateway): Terraform Examples

## 1. Lambda Deployment Package & Layer

```hcl
# terraform/lambda.tf

# Layer — shared dependencies (avoids 50MB limit per function)
resource "aws_s3_bucket" "lambda_artifacts" {
  bucket = "${var.app_name}-lambda-artifacts-${data.aws_caller_identity.current.account_id}"
}

resource "aws_lambda_layer_version" "deps" {
  layer_name          = "${var.app_name}-deps"
  s3_bucket           = aws_s3_bucket.lambda_artifacts.id
  s3_key              = "layers/deps.zip"    # Uploaded by CI/CD
  compatible_runtimes = ["nodejs22.x"]
  description         = "Shared node_modules for ${var.app_name} Lambda functions"
}

# Lambda function
data "archive_file" "handler" {
  type        = "zip"
  source_dir  = "${path.module}/../src"
  output_path = "${path.module}/.terraform/tmp/handler.zip"
  excludes    = ["node_modules", "*.test.js", "*.spec.js"]
}

resource "aws_lambda_function" "api" {
  function_name = "${var.app_name}-api"
  role          = aws_iam_role.lambda.arn
  handler       = "handler.handler"
  runtime       = "nodejs22.x"
  timeout       = 30
  memory_size   = 512    # Right-size: 128MB is rarely enough; 512MB good starting point

  filename         = data.archive_file.handler.output_path
  source_code_hash = data.archive_file.handler.output_base64sha256

  layers = [aws_lambda_layer_version.deps.arn]

  environment {
    variables = {
      NODE_ENV     = var.environment
      AWS_ACCOUNT  = data.aws_caller_identity.current.account_id
      SECRET_NAME  = var.secret_name
      AWS_NODEJS_CONNECTION_REUSE_ENABLED = "1"  # Reuse HTTPS connections
    }
  }

  # VPC config (only if Lambda needs DB/private resources)
  vpc_config {
    subnet_ids         = var.private_subnet_ids
    security_group_ids = [aws_security_group.lambda.id]
  }

  # X-Ray distributed tracing
  tracing_config {
    mode = "Active"
  }

  # Reserved concurrency — prevents Lambda from consuming all account capacity
  reserved_concurrent_executions = 100

  tags = { Name = "${var.app_name}-api" }
}

# Provisioned concurrency — eliminates cold starts for critical functions
resource "aws_lambda_provisioned_concurrency_config" "api" {
  count                             = var.environment == "production" ? 1 : 0
  function_name                     = aws_lambda_function.api.function_name
  qualifier                         = aws_lambda_alias.live.name
  provisioned_concurrent_executions = 5
}

resource "aws_lambda_alias" "live" {
  name             = "live"
  function_name    = aws_lambda_function.api.function_name
  function_version = aws_lambda_function.api.version
}
```

---

## 2. Lambda IAM Role (Least Privilege)

```hcl
# terraform/lambda_iam.tf
resource "aws_iam_role" "lambda" {
  name = "${var.app_name}-lambda-role"

  assume_role_policy = jsonencode({
    Version = "2012-10-17"
    Statement = [{
      Action    = "sts:AssumeRole"
      Effect    = "Allow"
      Principal = { Service = "lambda.amazonaws.com" }
    }]
  })
}

# VPC access — required for Lambda in VPC
resource "aws_iam_role_policy_attachment" "lambda_vpc" {
  role       = aws_iam_role.lambda.name
  policy_arn = "arn:aws:iam::aws:policy/service-role/AWSLambdaVPCAccessExecutionRole"
}

# X-Ray tracing
resource "aws_iam_role_policy_attachment" "lambda_xray" {
  role       = aws_iam_role.lambda.name
  policy_arn = "arn:aws:iam::aws:policy/AWSXRayDaemonWriteAccess"
}

# App-specific permissions
data "aws_iam_policy_document" "lambda_app" {
  statement {
    actions   = ["secretsmanager:GetSecretValue"]
    resources = ["arn:aws:secretsmanager:${var.aws_region}:*:secret:${var.secret_name}*"]
  }

  statement {
    actions   = ["dynamodb:GetItem", "dynamodb:PutItem", "dynamodb:Query", "dynamodb:UpdateItem", "dynamodb:DeleteItem"]
    resources = [var.dynamodb_table_arn, "${var.dynamodb_table_arn}/index/*"]
  }

  statement {
    actions   = ["s3:GetObject", "s3:PutObject"]
    resources = ["${var.s3_bucket_arn}/*"]
  }
}

resource "aws_iam_role_policy" "lambda_app" {
  name   = "${var.app_name}-lambda-app-policy"
  role   = aws_iam_role.lambda.id
  policy = data.aws_iam_policy_document.lambda_app.json
}
```

---

## 3. API Gateway HTTP API

```hcl
# terraform/api_gateway.tf
resource "aws_apigatewayv2_api" "main" {
  name          = "${var.app_name}-api"
  protocol_type = "HTTP"
  description   = "HTTP API for ${var.app_name}"

  cors_configuration {
    allow_headers = ["Authorization", "Content-Type"]
    allow_methods = ["GET", "POST", "PUT", "DELETE", "OPTIONS"]
    allow_origins = var.allowed_origins
    max_age       = 3600
  }
}

# Cognito JWT authorizer
resource "aws_apigatewayv2_authorizer" "cognito" {
  api_id           = aws_apigatewayv2_api.main.id
  authorizer_type  = "JWT"
  identity_sources = ["$request.header.Authorization"]
  name             = "cognito-authorizer"

  jwt_configuration {
    audience = [var.cognito_client_id]
    issuer   = "https://cognito-idp.${var.aws_region}.amazonaws.com/${var.cognito_user_pool_id}"
  }
}

# Lambda integration
resource "aws_apigatewayv2_integration" "lambda" {
  api_id                 = aws_apigatewayv2_api.main.id
  integration_type       = "AWS_PROXY"
  integration_uri        = aws_lambda_alias.live.invoke_arn
  payload_format_version = "2.0"    # Simpler event format for HTTP API
}

# Routes — public + protected
resource "aws_apigatewayv2_route" "health" {
  api_id    = aws_apigatewayv2_api.main.id
  route_key = "GET /health"
  target    = "integrations/${aws_apigatewayv2_integration.lambda.id}"
  # No authorizer — health check is public
}

resource "aws_apigatewayv2_route" "api" {
  api_id             = aws_apigatewayv2_api.main.id
  route_key          = "$default"
  target             = "integrations/${aws_apigatewayv2_integration.lambda.id}"
  authorizer_id      = aws_apigatewayv2_authorizer.cognito.id
  authorization_type = "JWT"
}

# Stage with access logging
resource "aws_cloudwatch_log_group" "api_logs" {
  name              = "/aws/apigateway/${var.app_name}"
  retention_in_days = 30
}

resource "aws_apigatewayv2_stage" "prod" {
  api_id      = aws_apigatewayv2_api.main.id
  name        = "$default"
  auto_deploy = true

  access_log_settings {
    destination_arn = aws_cloudwatch_log_group.api_logs.arn
    format = jsonencode({
      requestId      = "$context.requestId"
      ip             = "$context.identity.sourceIp"
      httpMethod     = "$context.httpMethod"
      path           = "$context.path"
      status         = "$context.status"
      responseLength = "$context.responseLength"
      integrationError = "$context.integrationErrorMessage"
    })
  }

  default_route_settings {
    throttling_burst_limit = 1000
    throttling_rate_limit  = 500
  }
}

# Allow API Gateway to invoke Lambda
resource "aws_lambda_permission" "apigw" {
  statement_id  = "AllowAPIGatewayInvoke"
  action        = "lambda:InvokeFunction"
  function_name = aws_lambda_alias.live.function_name
  qualifier     = aws_lambda_alias.live.name
  principal     = "apigateway.amazonaws.com"
  source_arn    = "${aws_apigatewayv2_api.main.execution_arn}/*"
}
```

---

## 4. EventBridge Warmup (Cold Start Mitigation)

```hcl
# terraform/warmup.tf
resource "aws_cloudwatch_event_rule" "warmup" {
  name                = "${var.app_name}-lambda-warmup"
  description         = "Keep Lambda warm — fires every 5 minutes"
  schedule_expression = "rate(5 minutes)"
  state               = var.environment == "production" ? "ENABLED" : "DISABLED"
}

resource "aws_cloudwatch_event_target" "warmup" {
  rule      = aws_cloudwatch_event_rule.warmup.name
  target_id = "LambdaWarmup"
  arn       = aws_lambda_alias.live.arn

  input = jsonencode({ source = "aws.events", "detail-type" = "Scheduled Event" })
}

resource "aws_lambda_permission" "warmup" {
  statement_id  = "AllowEventBridgeInvoke"
  action        = "lambda:InvokeFunction"
  function_name = aws_lambda_function.api.function_name
  qualifier     = aws_lambda_alias.live.name
  principal     = "events.amazonaws.com"
  source_arn    = aws_cloudwatch_event_rule.warmup.arn
}
```

---

## 5. Lambda CloudWatch Alarms

```hcl
# terraform/lambda_alarms.tf
resource "aws_cloudwatch_metric_alarm" "lambda_errors" {
  alarm_name          = "${var.app_name}-lambda-errors"
  comparison_operator = "GreaterThanThreshold"
  evaluation_periods  = 2
  metric_name         = "Errors"
  namespace           = "AWS/Lambda"
  period              = 60
  statistic           = "Sum"
  threshold           = 5
  treat_missing_data  = "notBreaching"
  alarm_actions       = [var.sns_topic_arn]

  dimensions = {
    FunctionName = aws_lambda_function.api.function_name
    Resource     = "${aws_lambda_function.api.function_name}:live"
  }
}

resource "aws_cloudwatch_metric_alarm" "lambda_throttles" {
  alarm_name          = "${var.app_name}-lambda-throttles"
  comparison_operator = "GreaterThanThreshold"
  evaluation_periods  = 1
  metric_name         = "Throttles"
  namespace           = "AWS/Lambda"
  period              = 60
  statistic           = "Sum"
  threshold           = 10
  treat_missing_data  = "notBreaching"
  alarm_actions       = [var.sns_topic_arn]

  dimensions = {
    FunctionName = aws_lambda_function.api.function_name
  }
}

resource "aws_cloudwatch_metric_alarm" "lambda_duration" {
  alarm_name          = "${var.app_name}-lambda-duration-high"
  comparison_operator = "GreaterThanThreshold"
  evaluation_periods  = 3
  metric_name         = "Duration"
  namespace           = "AWS/Lambda"
  period              = 60
  statistic           = "p95"
  threshold           = 25000    # Alert if p95 > 25s (near 30s timeout)
  treat_missing_data  = "notBreaching"
  alarm_actions       = [var.sns_topic_arn]

  dimensions = {
    FunctionName = aws_lambda_function.api.function_name
  }
}
```

---

## 6. Outputs

```hcl
output "api_gateway_url"    { value = aws_apigatewayv2_stage.prod.invoke_url }
output "lambda_function_arn" { value = aws_lambda_function.api.arn }
output "lambda_alias_arn"   { value = aws_lambda_alias.live.arn }
output "lambda_role_arn"    { value = aws_iam_role.lambda.arn }
```

# Module 09 Project: Serverless MERN API

## Goal

Deploy a production-ready serverless REST API for a MERN application using Lambda + API Gateway HTTP API, with Cognito authentication, MongoDB Atlas backend, structured logging, and CloudWatch alarms.

## Project Structure

```
09-project/
├── src/
│   ├── index.mjs              # Lambda handler (router)
│   ├── handlers/
│   │   ├── users.mjs
│   │   ├── files.mjs          # S3 presigned URLs
│   │   └── health.mjs
│   ├── middleware/
│   │   └── auth.mjs           # Cognito JWT verification
│   ├── services/
│   │   ├── database.mjs       # MongoDB connection
│   │   └── secrets.mjs        # SecretCache
│   └── utils/
│       └── logger.mjs         # Structured JSON logging
├── layers/
│   └── nodejs/
│       └── package.json       # Shared dependencies
├── terraform/
│   └── main.tf                # Complete infrastructure
└── package.json
```

## Complete Terraform

```hcl
# terraform/main.tf

terraform {
  required_providers {
    aws = { source = "hashicorp/aws", version = "~> 5.0" }
  }
}

provider "aws" { region = var.region }

variable "region"      { default = "us-east-1" }
variable "project"     { default = "mern-serverless" }
variable "environment" { default = "production" }

data "aws_caller_identity" "current" {}

# --- S3 bucket for deployment artifacts ---
resource "aws_s3_bucket" "deployments" {
  bucket = "${var.project}-deployments-${data.aws_caller_identity.current.account_id}"
}

resource "aws_s3_bucket_versioning" "deployments" {
  bucket = aws_s3_bucket.deployments.id
  versioning_configuration { status = "Enabled" }
}

# --- Lambda Layer ---
resource "aws_lambda_layer_version" "shared" {
  layer_name          = "${var.project}-shared-deps"
  filename            = "../layers/layer.zip"
  compatible_runtimes = ["nodejs20.x"]
  description         = "Shared Node.js dependencies"
}

# --- IAM Role ---
resource "aws_iam_role" "lambda" {
  name = "${var.project}-lambda-role"
  assume_role_policy = jsonencode({
    Version = "2012-10-17"
    Statement = [{
      Effect    = "Allow"
      Principal = { Service = "lambda.amazonaws.com" }
      Action    = "sts:AssumeRole"
    }]
  })
}

resource "aws_iam_role_policy_attachment" "basic_execution" {
  role       = aws_iam_role.lambda.name
  policy_arn = "arn:aws:iam::aws:policy/service-role/AWSLambdaBasicExecutionRole"
}

resource "aws_iam_role_policy" "lambda_custom" {
  name = "${var.project}-lambda-policy"
  role = aws_iam_role.lambda.id
  policy = jsonencode({
    Version = "2012-10-17"
    Statement = [
      {
        Effect   = "Allow"
        Action   = ["secretsmanager:GetSecretValue"]
        Resource = "arn:aws:secretsmanager:${var.region}:${data.aws_caller_identity.current.account_id}:secret:${var.project}/*"
      },
      {
        Effect   = "Allow"
        Action   = ["xray:PutTraceSegments", "xray:PutTelemetryRecords"]
        Resource = "*"
      }
    ]
  })
}

# --- CloudWatch Log Group ---
resource "aws_cloudwatch_log_group" "lambda" {
  name              = "/aws/lambda/${var.project}-api"
  retention_in_days = 30
}

# --- Lambda Function ---
resource "aws_lambda_function" "api" {
  function_name = "${var.project}-api"
  role          = aws_iam_role.lambda.arn
  runtime       = "nodejs20.x"
  handler       = "index.handler"
  timeout       = 30
  memory_size   = 512
  layers        = [aws_lambda_layer_version.shared.arn]

  # Upload from S3
  s3_bucket = aws_s3_bucket.deployments.id
  s3_key    = "function.zip"

  environment {
    variables = {
      NODE_ENV    = var.environment
      SECRET_NAME = "${var.project}/${var.environment}/mongodb"
      DB_NAME     = "mernapp"
      LOG_LEVEL   = "info"
    }
  }

  tracing_config { mode = "Active" }

  depends_on = [
    aws_cloudwatch_log_group.lambda,
    aws_iam_role_policy_attachment.basic_execution,
  ]
}

# --- Lambda Version + Alias ---
resource "aws_lambda_alias" "production" {
  name             = "production"
  function_name    = aws_lambda_function.api.function_name
  function_version = aws_lambda_function.api.version
}

# --- Warmup (EventBridge) ---
resource "aws_cloudwatch_event_rule" "warmup" {
  name                = "${var.project}-warmup"
  schedule_expression = "rate(5 minutes)"
}

resource "aws_cloudwatch_event_target" "warmup" {
  rule      = aws_cloudwatch_event_rule.warmup.name
  target_id = "LambdaWarmup"
  arn       = aws_lambda_function.api.arn
}

resource "aws_lambda_permission" "warmup" {
  statement_id  = "AllowEventBridgeWarmup"
  action        = "lambda:InvokeFunction"
  function_name = aws_lambda_function.api.function_name
  principal     = "events.amazonaws.com"
  source_arn    = aws_cloudwatch_event_rule.warmup.arn
}

# --- API Gateway HTTP API ---
resource "aws_apigatewayv2_api" "main" {
  name          = "${var.project}-api"
  protocol_type = "HTTP"

  cors_configuration {
    allow_origins = ["https://yourdomain.com"]
    allow_methods = ["GET", "POST", "PUT", "DELETE", "OPTIONS"]
    allow_headers = ["Content-Type", "Authorization"]
    max_age       = 300
  }
}

resource "aws_apigatewayv2_integration" "lambda" {
  api_id                 = aws_apigatewayv2_api.main.id
  integration_type       = "AWS_PROXY"
  integration_uri        = aws_lambda_function.api.invoke_arn
  payload_format_version = "2.0"
}

resource "aws_apigatewayv2_route" "catch_all" {
  api_id    = aws_apigatewayv2_api.main.id
  route_key = "ANY /{proxy+}"
  target    = "integrations/${aws_apigatewayv2_integration.lambda.id}"

  authorization_type = "JWT"
  authorizer_id      = aws_apigatewayv2_authorizer.cognito.id
}

resource "aws_apigatewayv2_route" "health" {
  api_id    = aws_apigatewayv2_api.main.id
  route_key = "GET /health"
  target    = "integrations/${aws_apigatewayv2_integration.lambda.id}"
  # No auth on health check
}

resource "aws_apigatewayv2_authorizer" "cognito" {
  api_id           = aws_apigatewayv2_api.main.id
  authorizer_type  = "JWT"
  name             = "cognito-jwt"
  identity_sources = ["$request.header.Authorization"]

  jwt_configuration {
    audience = [var.cognito_client_id]
    issuer   = "https://cognito-idp.${var.region}.amazonaws.com/${var.cognito_user_pool_id}"
  }
}

resource "aws_apigatewayv2_stage" "default" {
  api_id      = aws_apigatewayv2_api.main.id
  name        = "$default"
  auto_deploy = true

  access_log_settings {
    destination_arn = aws_cloudwatch_log_group.apigw.arn
    format = jsonencode({
      requestId      = "$context.requestId"
      sourceIp       = "$context.identity.sourceIp"
      routeKey       = "$context.routeKey"
      status         = "$context.status"
      responseLength = "$context.responseLength"
      duration       = "$context.responseLatency"
      userAgent      = "$context.identity.userAgent"
    })
  }
}

resource "aws_cloudwatch_log_group" "apigw" {
  name              = "/aws/apigateway/${var.project}"
  retention_in_days = 14
}

resource "aws_lambda_permission" "apigw" {
  statement_id  = "AllowAPIGatewayInvoke"
  action        = "lambda:InvokeFunction"
  function_name = aws_lambda_function.api.function_name
  principal     = "apigateway.amazonaws.com"
  source_arn    = "${aws_apigatewayv2_api.main.execution_arn}/*/*"
}

output "api_url" { value = aws_apigatewayv2_api.main.api_endpoint }
```

## Deployment Script

```bash
#!/bin/bash
set -e

echo "Building Lambda layer..."
cd layers && npm install && zip -r ../layer.zip nodejs/ && cd ..

echo "Building function..."
zip -r function.zip src/ package.json

echo "Uploading to S3..."
ACCOUNT_ID=$(aws sts get-caller-identity --query Account --output text)
BUCKET="mern-serverless-deployments-${ACCOUNT_ID}"

aws s3 cp layer.zip s3://$BUCKET/layer.zip
aws s3 cp function.zip s3://$BUCKET/function.zip

echo "Deploying with Terraform..."
cd terraform
terraform init
terraform apply -auto-approve

echo "Done! API URL:"
terraform output api_url
```

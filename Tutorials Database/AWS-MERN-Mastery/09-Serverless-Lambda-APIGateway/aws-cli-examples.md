# Module 09: Serverless Lambda & API Gateway — AWS CLI Examples

## Lambda Function Management

```bash
# Create execution role
aws iam create-role \
  --role-name mern-lambda-role \
  --assume-role-policy-document '{
    "Version": "2012-10-17",
    "Statement": [{
      "Effect": "Allow",
      "Principal": {"Service": "lambda.amazonaws.com"},
      "Action": "sts:AssumeRole"
    }]
  }'

# Attach basic execution policy
aws iam attach-role-policy \
  --role-name mern-lambda-role \
  --policy-arn arn:aws:iam::aws:policy/service-role/AWSLambdaBasicExecutionRole

# Attach VPC access policy (if Lambda runs in VPC)
aws iam attach-role-policy \
  --role-name mern-lambda-role \
  --policy-arn arn:aws:iam::aws:policy/service-role/AWSLambdaVPCAccessExecutionRole

# Get role ARN
ROLE_ARN=$(aws iam get-role --role-name mern-lambda-role --query 'Role.Arn' --output text)

# Package and create Lambda function
zip -r function.zip index.mjs node_modules/

aws lambda create-function \
  --function-name mern-api-users \
  --runtime nodejs20.x \
  --role $ROLE_ARN \
  --handler index.handler \
  --zip-file fileb://function.zip \
  --timeout 30 \
  --memory-size 512 \
  --environment Variables='{
    "NODE_ENV":"production",
    "SECRET_NAME":"mern-app/production/mongodb"
  }' \
  --region us-east-1

# Update function code (after changes)
zip -r function.zip index.mjs node_modules/
aws lambda update-function-code \
  --function-name mern-api-users \
  --zip-file fileb://function.zip

# Update configuration
aws lambda update-function-configuration \
  --function-name mern-api-users \
  --timeout 30 \
  --memory-size 1024

# Invoke function manually
aws lambda invoke \
  --function-name mern-api-users \
  --payload '{"rawPath": "/users", "requestContext": {"http": {"method": "GET"}}}' \
  --cli-binary-format raw-in-base64-out \
  output.json

cat output.json

# Publish a version (for aliases)
aws lambda publish-version \
  --function-name mern-api-users \
  --description "v1.0.0"

# Create alias (for blue/green deployments)
aws lambda create-alias \
  --function-name mern-api-users \
  --name production \
  --function-version 1

# Update alias to new version
aws lambda update-alias \
  --function-name mern-api-users \
  --name production \
  --function-version 2

# Canary deployment: 10% traffic to v2, 90% to v1
aws lambda update-alias \
  --function-name mern-api-users \
  --name production \
  --function-version 2 \
  --routing-config AdditionalVersionWeights={"1"=0.9}
```

## Lambda Layers

```bash
# Create a layer with shared dependencies
mkdir -p nodejs/node_modules
cd nodejs && npm install @aws-sdk/client-secrets-manager mongodb
cd ..

zip -r layer.zip nodejs/

aws lambda publish-layer-version \
  --layer-name mern-shared-deps \
  --description "Shared Node.js dependencies" \
  --zip-file fileb://layer.zip \
  --compatible-runtimes nodejs20.x

LAYER_ARN=$(aws lambda list-layer-versions \
  --layer-name mern-shared-deps \
  --query 'LayerVersions[0].LayerVersionArn' \
  --output text)

# Attach layer to function
aws lambda update-function-configuration \
  --function-name mern-api-users \
  --layers $LAYER_ARN
```

## API Gateway HTTP API

```bash
# Create HTTP API
API_ID=$(aws apigatewayv2 create-api \
  --name mern-serverless-api \
  --protocol-type HTTP \
  --cors-configuration \
    AllowOrigins='["https://yourdomain.com"]',\
    AllowMethods='["GET","POST","PUT","DELETE","OPTIONS"]',\
    AllowHeaders='["Content-Type","Authorization"]' \
  --query 'ApiId' --output text)

echo "API ID: $API_ID"

# Create Lambda integration
LAMBDA_ARN="arn:aws:lambda:us-east-1:ACCOUNT_ID:function:mern-api-users"

INTEGRATION_ID=$(aws apigatewayv2 create-integration \
  --api-id $API_ID \
  --integration-type AWS_PROXY \
  --integration-uri $LAMBDA_ARN \
  --payload-format-version 2.0 \
  --query 'IntegrationId' --output text)

# Create catch-all route
aws apigatewayv2 create-route \
  --api-id $API_ID \
  --route-key "ANY /{proxy+}" \
  --target "integrations/$INTEGRATION_ID"

# Create default stage with auto-deploy
aws apigatewayv2 create-stage \
  --api-id $API_ID \
  --stage-name '$default' \
  --auto-deploy

# Grant API Gateway permission to invoke Lambda
ACCOUNT_ID=$(aws sts get-caller-identity --query Account --output text)

aws lambda add-permission \
  --function-name mern-api-users \
  --statement-id apigateway-invoke \
  --action lambda:InvokeFunction \
  --principal apigateway.amazonaws.com \
  --source-arn "arn:aws:execute-api:us-east-1:${ACCOUNT_ID}:${API_ID}/*"

# Get API URL
aws apigatewayv2 get-api --api-id $API_ID --query 'ApiEndpoint' --output text
```

## Lambda Concurrency & Throttling

```bash
# Set reserved concurrency (limits max parallel invocations)
aws lambda put-function-concurrency \
  --function-name mern-api-users \
  --reserved-concurrent-executions 100

# Set provisioned concurrency (eliminates cold starts)
aws lambda put-provisioned-concurrency-config \
  --function-name mern-api-users \
  --qualifier production \
  --provisioned-concurrent-executions 5

# View concurrency settings
aws lambda get-function-concurrency --function-name mern-api-users
```

## Logs

```bash
# Tail Lambda logs
aws logs tail /aws/lambda/mern-api-users --follow --format short

# Search for errors in last hour
aws logs filter-log-events \
  --log-group-name /aws/lambda/mern-api-users \
  --start-time $(($(date +%s) - 3600))000 \
  --filter-pattern "ERROR"

# Get cold start events
aws logs filter-log-events \
  --log-group-name /aws/lambda/mern-api-users \
  --filter-pattern "Init Duration"
```

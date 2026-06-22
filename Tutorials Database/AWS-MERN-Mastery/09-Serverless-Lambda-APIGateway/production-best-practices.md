# Module 09: Serverless Lambda & API Gateway — Production Best Practices

## Lambda Configuration Checklist

- [ ] Timeout: 30s for API-facing, appropriate for async jobs
- [ ] Memory: start at 512MB, use CloudWatch metrics to right-size
- [ ] Reserved concurrency: set per-function limits to protect downstream DBs
- [ ] Dead Letter Queue: configure for async Lambda functions
- [ ] X-Ray tracing: enable for latency profiling
- [ ] `callbackWaitsForEmptyEventLoop = false` set in handler
- [ ] All secrets via Secrets Manager with SecretCache (not env vars)
- [ ] Lambda Layers for shared dependencies
- [ ] Versioning + aliases for blue/green deploys

## Right-Sizing Memory

More memory = more CPU = faster execution = lower duration cost. Find the sweet spot:

```bash
# Run these and compare cost (duration × memory):
# 128MB → duration 800ms → cost = 128/1024 × 0.8 × $0.0000166667 = $0.0000017
# 512MB → duration 250ms → cost = 512/1024 × 0.25 × $0.0000166667 = $0.0000021
# 1024MB → duration 120ms → cost = 1024/1024 × 0.12 × $0.0000166667 = $0.0000020

# AWS Lambda Power Tuning tool (automates this)
# https://github.com/alexcasalboni/aws-lambda-power-tuning
```

Practical: most MERN API handlers run best at 512MB–1024MB.

## Structured Logging

```javascript
// src/utils/logger.mjs
function log(level, message, meta = {}) {
  const entry = {
    level,
    message,
    timestamp: new Date().toISOString(),
    requestId: process.env._X_AMZN_TRACE_ID,
    ...meta,
  };
  console.log(JSON.stringify(entry));
}

export const logger = {
  info:  (msg, meta) => log('INFO',  msg, meta),
  warn:  (msg, meta) => log('WARN',  msg, meta),
  error: (msg, meta) => log('ERROR', msg, meta),
};

// Usage in handler:
logger.info('User created', { userId: result.insertedId, email: body.email });
logger.error('DB error', { error: err.message, stack: err.stack });
```

JSON logs are queryable in CloudWatch Logs Insights:
```
fields @timestamp, level, message, userId
| filter level = "ERROR"
| sort @timestamp desc
| limit 50
```

## X-Ray Tracing

```javascript
// Add to package.json dependencies:
// "@aws-lambda-powertools/tracer": "^1.0.0"

import { Tracer } from '@aws-lambda-powertools/tracer';
const tracer = new Tracer({ serviceName: 'mern-api' });

export const handler = tracer.captureLambdaHandler(async (event, context) => {
  const segment = tracer.getSegment();
  const subsegment = segment.addNewSubsegment('mongodb-query');

  try {
    const db = await getDb();
    const users = await db.collection('users').find().toArray();
    subsegment.close();
    return response(200, users);
  } catch (err) {
    subsegment.addError(err);
    subsegment.close();
    throw err;
  }
});
```

## CloudWatch Alarms (Terraform)

```hcl
resource "aws_cloudwatch_metric_alarm" "lambda_errors" {
  alarm_name          = "${var.function_name}-errors"
  comparison_operator = "GreaterThanThreshold"
  evaluation_periods  = 1
  metric_name         = "Errors"
  namespace           = "AWS/Lambda"
  period              = 60
  statistic           = "Sum"
  threshold           = 5
  alarm_description   = "Lambda errors > 5 in 1 minute"
  alarm_actions       = [aws_sns_topic.alerts.arn]

  dimensions = {
    FunctionName = var.function_name
  }
}

resource "aws_cloudwatch_metric_alarm" "lambda_throttles" {
  alarm_name          = "${var.function_name}-throttles"
  comparison_operator = "GreaterThanThreshold"
  evaluation_periods  = 1
  metric_name         = "Throttles"
  namespace           = "AWS/Lambda"
  period              = 60
  statistic           = "Sum"
  threshold           = 0
  alarm_description   = "Lambda is being throttled"
  alarm_actions       = [aws_sns_topic.alerts.arn]

  dimensions = {
    FunctionName = var.function_name
  }
}

resource "aws_cloudwatch_metric_alarm" "lambda_duration" {
  alarm_name          = "${var.function_name}-duration-p99"
  comparison_operator = "GreaterThanThreshold"
  evaluation_periods  = 3
  metric_name         = "Duration"
  namespace           = "AWS/Lambda"
  period              = 300
  extended_statistic  = "p99"
  threshold           = 10000  # 10 seconds
  alarm_actions       = [aws_sns_topic.alerts.arn]

  dimensions = {
    FunctionName = var.function_name
  }
}
```

## IAM Least Privilege (Terraform)

```hcl
resource "aws_iam_role_policy" "lambda_policy" {
  name = "${var.function_name}-policy"
  role = aws_iam_role.lambda.id

  policy = jsonencode({
    Version = "2012-10-17"
    Statement = [
      {
        # CloudWatch Logs
        Effect   = "Allow"
        Action   = ["logs:CreateLogGroup", "logs:CreateLogStream", "logs:PutLogEvents"]
        Resource = "arn:aws:logs:*:*:log-group:/aws/lambda/${var.function_name}:*"
      },
      {
        # Secrets Manager — only the specific secrets this function needs
        Effect   = "Allow"
        Action   = ["secretsmanager:GetSecretValue"]
        Resource = [
          "arn:aws:secretsmanager:${var.region}:${data.aws_caller_identity.current.account_id}:secret:mern/*"
        ]
      },
      {
        # X-Ray
        Effect   = "Allow"
        Action   = ["xray:PutTraceSegments", "xray:PutTelemetryRecords"]
        Resource = "*"
      }
    ]
  })
}
```

## Blue/Green Deployments with Lambda Aliases

```bash
# Deploy new version
zip -r function.zip .
aws lambda update-function-code --function-name mern-api --zip-file fileb://function.zip
VERSION=$(aws lambda publish-version --function-name mern-api --query 'Version' --output text)

# Shift 10% traffic to new version (canary)
aws lambda update-alias \
  --function-name mern-api \
  --name production \
  --function-version $VERSION \
  --routing-config AdditionalVersionWeights={"$(($VERSION - 1))"=0.9}

# Monitor CloudWatch for errors. If OK, shift 100%:
aws lambda update-alias \
  --function-name mern-api \
  --name production \
  --function-version $VERSION

# If errors spike, rollback immediately:
PREVIOUS=$((VERSION - 1))
aws lambda update-alias \
  --function-name mern-api \
  --name production \
  --function-version $PREVIOUS
```

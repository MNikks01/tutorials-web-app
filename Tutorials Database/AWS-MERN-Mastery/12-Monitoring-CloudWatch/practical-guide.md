# Module 12: Monitoring & CloudWatch — Practical Guide

## What You'll Set Up

Comprehensive observability for your MERN app: structured application logs, CloudWatch Insights queries, custom metrics, alarms with SNS notifications, and a dashboard.

## Step 1: Set Up Structured Logging in Express

```javascript
// src/utils/logger.js
function log(level, message, meta = {}) {
  console.log(JSON.stringify({
    level,
    message,
    timestamp: new Date().toISOString(),
    service: 'mern-api',
    ...meta,
  }));
}

export const logger = {
  info:  (msg, meta) => log('INFO',  msg, meta),
  warn:  (msg, meta) => log('WARN',  msg, meta),
  error: (msg, meta) => log('ERROR', msg, meta),
};
```

ECS automatically forwards `console.log` to CloudWatch if `awslogs` log driver is configured in the task definition.

## Step 2: Create CloudWatch Log Group

```bash
aws logs create-log-group \
  --log-group-name /ecs/mern-api \
  --region us-east-1

# Set retention (don't pay for logs forever)
aws logs put-retention-policy \
  --log-group-name /ecs/mern-api \
  --retention-in-days 30
```

## Step 3: Query Logs with CloudWatch Insights

Go to **CloudWatch** → **Logs Insights** → select `/ecs/mern-api` → run:

```
# Find all errors in last hour
fields @timestamp, level, message, errorCode
| filter level = "ERROR"
| sort @timestamp desc
| limit 50
```

```
# Request latency percentiles
fields @timestamp, duration
| filter ispresent(duration)
| stats avg(duration), pct(duration, 95), pct(duration, 99) by bin(5min)
```

## Step 4: Create SNS Topic for Alerts

```bash
SNS_ARN=$(aws sns create-topic --name mern-alerts --query TopicArn --output text)

# Subscribe your email
aws sns subscribe \
  --topic-arn $SNS_ARN \
  --protocol email \
  --notification-endpoint your-email@example.com
```

Confirm the subscription email that arrives.

## Step 5: Create a CloudWatch Alarm

```bash
aws cloudwatch put-metric-alarm \
  --alarm-name "mern-api-5xx-errors" \
  --alarm-description "HTTP 5xx errors > 5 in 1 minute" \
  --metric-name HTTPCode_Target_5XX_Count \
  --namespace AWS/ApplicationELB \
  --dimensions Name=LoadBalancer,Value="app/mern-alb/abc123" \
  --statistic Sum \
  --period 60 \
  --threshold 5 \
  --comparison-operator GreaterThanThreshold \
  --evaluation-periods 1 \
  --alarm-actions $SNS_ARN \
  --treat-missing-data notBreaching
```

## Step 6: Create a Dashboard

Go to **CloudWatch** → **Dashboards** → **Create dashboard** → add widgets:
- Line chart: `RequestCount` from ALB
- Line chart: `HTTPCode_Target_5XX_Count` from ALB
- Number: `ECS CPUUtilization` 
- Number: `ECS MemoryUtilization`
- Log widget: `/ecs/mern-api` errors

Or create via CLI — see `aws-cli-examples.md`.

## Step 7: Set Up Custom Metrics

Push business metrics from your Express app:

```javascript
import { CloudWatchClient, PutMetricDataCommand } from '@aws-sdk/client-cloudwatch';

const cw = new CloudWatchClient({ region: process.env.AWS_REGION });

export async function recordMetric(metricName, value, unit = 'Count') {
  await cw.send(new PutMetricDataCommand({
    Namespace: 'MERN/Application',
    MetricData: [{
      MetricName: metricName,
      Value: value,
      Unit: unit,
      Timestamp: new Date(),
      Dimensions: [{ Name: 'Environment', Value: process.env.NODE_ENV }],
    }],
  }));
}

// Usage:
await recordMetric('UserRegistrations', 1);
await recordMetric('FileUploads', 1);
await recordMetric('ApiLatency', responseTimeMs, 'Milliseconds');
```

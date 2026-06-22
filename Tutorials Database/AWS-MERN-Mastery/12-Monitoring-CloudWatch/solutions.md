# Module 12: Monitoring & CloudWatch — Solutions

## Exercise 3 Solution: Create All 3 Alarms

```bash
SNS_ARN=$(aws sns describe-topic \
  --topic-arn "arn:aws:sns:us-east-1:$(aws sts get-caller-identity --query Account --output text):mern-alerts" \
  2>/dev/null | jq -r '.TopicArn' || \
  aws sns create-topic --name mern-alerts --query TopicArn --output text)

# 1. ECS CPU alarm
aws cloudwatch put-metric-alarm \
  --alarm-name mern-ecs-cpu-high \
  --alarm-description "ECS CPU > 80%" \
  --metric-name CPUUtilization \
  --namespace AWS/ECS \
  --dimensions Name=ClusterName,Value=mern-production Name=ServiceName,Value=mern-api \
  --statistic Average \
  --period 60 \
  --threshold 80 \
  --comparison-operator GreaterThanThreshold \
  --evaluation-periods 3 \
  --alarm-actions $SNS_ARN \
  --ok-actions $SNS_ARN \
  --treat-missing-data missing

# 2. 5xx errors
ALB_SUFFIX=$(aws elbv2 describe-load-balancers \
  --query 'LoadBalancers[?contains(LoadBalancerName, `mern`)].LoadBalancerArn' \
  --output text | sed 's/.*loadbalancer\///')

aws cloudwatch put-metric-alarm \
  --alarm-name mern-alb-5xx \
  --metric-name HTTPCode_Target_5XX_Count \
  --namespace AWS/ApplicationELB \
  --dimensions Name=LoadBalancer,Value="$ALB_SUFFIX" \
  --statistic Sum \
  --period 60 \
  --threshold 5 \
  --comparison-operator GreaterThanThreshold \
  --evaluation-periods 1 \
  --alarm-actions $SNS_ARN \
  --treat-missing-data notBreaching

# 3. P99 response time
aws cloudwatch put-metric-alarm \
  --alarm-name mern-alb-latency-p99 \
  --metric-name TargetResponseTime \
  --namespace AWS/ApplicationELB \
  --dimensions Name=LoadBalancer,Value="$ALB_SUFFIX" \
  --extended-statistic p99 \
  --period 300 \
  --threshold 5 \
  --comparison-operator GreaterThanThreshold \
  --evaluation-periods 3 \
  --alarm-actions $SNS_ARN \
  --treat-missing-data notBreaching

echo "All alarms created"
aws cloudwatch describe-alarms \
  --alarm-name-prefix mern \
  --query 'MetricAlarms[*].{Name:AlarmName,State:StateValue}'
```

## Exercise 7 Solution: Log Metric Filter

```bash
# Create metric filter
aws logs put-metric-filter \
  --log-group-name /ecs/mern-api \
  --filter-name error-count \
  --filter-pattern '{ $.level = "ERROR" }' \
  --metric-transformations \
    metricName=ErrorCount,\
    metricNamespace=MERN/Logs,\
    metricValue=1,\
    defaultValue=0

# Create alarm on the derived metric
aws cloudwatch put-metric-alarm \
  --alarm-name mern-log-errors \
  --alarm-description "Too many application errors" \
  --metric-name ErrorCount \
  --namespace MERN/Logs \
  --statistic Sum \
  --period 60 \
  --threshold 10 \
  --comparison-operator GreaterThanThreshold \
  --evaluation-periods 1 \
  --alarm-actions $SNS_ARN \
  --treat-missing-data notBreaching

echo "Metric filter and alarm created"

# Test: generate an error log and verify metric appears
aws logs put-log-events \
  --log-group-name /ecs/mern-api \
  --log-stream-name test \
  --log-events '[{"timestamp": '"$(date +%s%3N)"', "message": "{\"level\":\"ERROR\",\"message\":\"test error\"}"}]' \
  2>/dev/null || echo "Note: Create log stream first if stream does not exist"
```

## Useful Log Queries for Production

```
# Top 10 slowest routes
fields path, method, duration
| filter ispresent(duration)
| stats avg(duration) as avgMs, count() as requests by path, method
| sort avgMs desc
| limit 10

# Error rate by hour
filter level = "ERROR"
| stats count() as errors by bin(1h)
| sort @timestamp desc

# Find a specific user's activity
filter userId = "cognito-sub-xxx"
| fields @timestamp, method, path, statusCode, duration
| sort @timestamp desc

# 5xx requests with context
filter statusCode >= 500
| fields @timestamp, method, path, statusCode, duration, requestId, userId
| sort @timestamp desc
```

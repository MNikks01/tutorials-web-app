# Module 12: Monitoring & CloudWatch — AWS CLI Examples

## Log Groups

```bash
# Create log group with retention
aws logs create-log-group --log-group-name /ecs/mern-api
aws logs put-retention-policy \
  --log-group-name /ecs/mern-api \
  --retention-in-days 30

# List log groups
aws logs describe-log-groups --log-group-name-prefix /ecs/mern

# Tail logs in real-time
aws logs tail /ecs/mern-api --follow --format short

# Tail since specific time
aws logs tail /ecs/mern-api \
  --since 1h \
  --format json

# Filter for errors
aws logs filter-log-events \
  --log-group-name /ecs/mern-api \
  --filter-pattern '"level":"ERROR"' \
  --start-time $(( ($(date +%s) - 3600) * 1000 ))
```

## CloudWatch Logs Insights

```bash
# Run a query
QUERY_ID=$(aws logs start-query \
  --log-group-name /ecs/mern-api \
  --start-time $(( $(date +%s) - 3600 )) \
  --end-time $(date +%s) \
  --query-string 'fields @timestamp, level, message | filter level = "ERROR" | sort @timestamp desc | limit 20' \
  --query 'queryId' --output text)

# Wait and get results
sleep 5
aws logs get-query-results --query-id $QUERY_ID
```

## Alarms

```bash
SNS_ARN="arn:aws:sns:us-east-1:ACCOUNT:mern-alerts"

# ECS CPU alarm
aws cloudwatch put-metric-alarm \
  --alarm-name mern-ecs-cpu-high \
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

# ALB 5xx errors
aws cloudwatch put-metric-alarm \
  --alarm-name mern-alb-5xx \
  --metric-name HTTPCode_Target_5XX_Count \
  --namespace AWS/ApplicationELB \
  --dimensions Name=LoadBalancer,Value="app/mern-alb/XXXX" \
  --statistic Sum \
  --period 60 \
  --threshold 5 \
  --comparison-operator GreaterThanThreshold \
  --evaluation-periods 1 \
  --alarm-actions $SNS_ARN \
  --treat-missing-data notBreaching

# List all alarms
aws cloudwatch describe-alarms \
  --alarm-name-prefix mern \
  --query 'MetricAlarms[*].{Name:AlarmName, State:StateValue}'

# Simulate alarm (for testing)
aws cloudwatch set-alarm-state \
  --alarm-name mern-alb-5xx \
  --state-value ALARM \
  --state-reason "Testing alarm"
```

## Custom Metrics

```bash
# Publish custom metric
aws cloudwatch put-metric-data \
  --namespace "MERN/Application" \
  --metric-name UserRegistrations \
  --value 1 \
  --unit Count \
  --dimensions Environment=production

# Get metric statistics
aws cloudwatch get-metric-statistics \
  --namespace MERN/Application \
  --metric-name UserRegistrations \
  --start-time $(date -u -v-1d +%Y-%m-%dT%H:%M:%SZ 2>/dev/null || date -u -d "1 day ago" +%Y-%m-%dT%H:%M:%SZ) \
  --end-time $(date -u +%Y-%m-%dT%H:%M:%SZ) \
  --period 3600 \
  --statistics Sum \
  --dimensions Name=Environment,Value=production
```

## Dashboard

```bash
# Create dashboard with JSON
aws cloudwatch put-dashboard \
  --dashboard-name mern-production \
  --dashboard-body '{
    "widgets": [
      {
        "type": "metric",
        "x": 0, "y": 0, "width": 12, "height": 6,
        "properties": {
          "title": "ECS CPU & Memory",
          "metrics": [
            ["AWS/ECS", "CPUUtilization", "ClusterName", "mern-production", "ServiceName", "mern-api"],
            ["AWS/ECS", "MemoryUtilization", "ClusterName", "mern-production", "ServiceName", "mern-api"]
          ],
          "period": 60,
          "stat": "Average"
        }
      },
      {
        "type": "metric",
        "x": 12, "y": 0, "width": 12, "height": 6,
        "properties": {
          "title": "ALB Requests & Errors",
          "metrics": [
            ["AWS/ApplicationELB", "RequestCount", "LoadBalancer", "app/mern-alb/XXXX", {"stat":"Sum"}],
            ["AWS/ApplicationELB", "HTTPCode_Target_5XX_Count", "LoadBalancer", "app/mern-alb/XXXX", {"stat":"Sum","color":"#d62728"}]
          ],
          "period": 60
        }
      }
    ]
  }'

# List dashboards
aws cloudwatch list-dashboards

# Delete dashboard
aws cloudwatch delete-dashboards --dashboard-names mern-production
```

## SNS

```bash
# Create topic
SNS_ARN=$(aws sns create-topic --name mern-alerts --query TopicArn --output text)

# Subscribe email
aws sns subscribe \
  --topic-arn $SNS_ARN \
  --protocol email \
  --notification-endpoint ops@yourdomain.com

# Subscribe Slack (via Lambda)
aws sns subscribe \
  --topic-arn $SNS_ARN \
  --protocol lambda \
  --notification-endpoint arn:aws:lambda:us-east-1:ACCOUNT:function:slack-notifier

# Publish test message
aws sns publish \
  --topic-arn $SNS_ARN \
  --subject "Test Alert" \
  --message "This is a test alert from MERN monitoring"
```

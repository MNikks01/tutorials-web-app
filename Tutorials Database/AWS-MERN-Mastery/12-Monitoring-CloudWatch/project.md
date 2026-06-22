# Module 12 Project: Complete Observability Stack for MERN App

## Goal

Set up production-grade observability: structured logs, custom metrics, alarms for all critical signals, a CloudWatch dashboard, and React error boundary reporting.

## Terraform: Complete Monitoring Infrastructure

```hcl
# terraform/monitoring.tf

variable "project"     { default = "mern-app" }
variable "environment" { default = "production" }
variable "alert_email" {}

# --- SNS Topic ---
resource "aws_sns_topic" "alerts" {
  name = "${var.project}-alerts"
}

resource "aws_sns_topic_subscription" "email" {
  topic_arn = aws_sns_topic.alerts.arn
  protocol  = "email"
  endpoint  = var.alert_email
}

# --- Log Groups ---
resource "aws_cloudwatch_log_group" "api" {
  name              = "/ecs/${var.project}-api"
  retention_in_days = 30
}

resource "aws_cloudwatch_log_group" "apigw" {
  name              = "/aws/apigateway/${var.project}"
  retention_in_days = 14
}

# --- Log Metric Filter: Errors ---
resource "aws_cloudwatch_log_metric_filter" "error_count" {
  name           = "${var.project}-error-count"
  log_group_name = aws_cloudwatch_log_group.api.name
  pattern        = "{ $.level = \"ERROR\" }"

  metric_transformation {
    name          = "ErrorCount"
    namespace     = "${var.project}/Logs"
    value         = "1"
    default_value = "0"
    unit          = "Count"
  }
}

# --- Alarms ---
locals {
  ecs_dimensions = {
    ClusterName = "${var.project}-production"
    ServiceName = "${var.project}-api"
  }
}

resource "aws_cloudwatch_metric_alarm" "ecs_cpu" {
  alarm_name          = "${var.project}-ecs-cpu-high"
  alarm_description   = "ECS CPU > 80% for 3 minutes"
  metric_name         = "CPUUtilization"
  namespace           = "AWS/ECS"
  statistic           = "Average"
  period              = 60
  threshold           = 80
  comparison_operator = "GreaterThanThreshold"
  evaluation_periods  = 3
  alarm_actions       = [aws_sns_topic.alerts.arn]
  ok_actions          = [aws_sns_topic.alerts.arn]
  treat_missing_data  = "missing"
  dimensions          = local.ecs_dimensions
}

resource "aws_cloudwatch_metric_alarm" "ecs_memory" {
  alarm_name          = "${var.project}-ecs-memory-high"
  alarm_description   = "ECS Memory > 85% for 3 minutes"
  metric_name         = "MemoryUtilization"
  namespace           = "AWS/ECS"
  statistic           = "Average"
  period              = 60
  threshold           = 85
  comparison_operator = "GreaterThanThreshold"
  evaluation_periods  = 3
  alarm_actions       = [aws_sns_topic.alerts.arn]
  treat_missing_data  = "missing"
  dimensions          = local.ecs_dimensions
}

resource "aws_cloudwatch_metric_alarm" "log_errors" {
  alarm_name          = "${var.project}-log-error-spike"
  alarm_description   = "Application error count > 10 in 1 minute"
  metric_name         = "ErrorCount"
  namespace           = "${var.project}/Logs"
  statistic           = "Sum"
  period              = 60
  threshold           = 10
  comparison_operator = "GreaterThanThreshold"
  evaluation_periods  = 1
  alarm_actions       = [aws_sns_topic.alerts.arn]
  treat_missing_data  = "notBreaching"
}

resource "aws_cloudwatch_metric_alarm" "alb_5xx" {
  alarm_name          = "${var.project}-alb-5xx"
  alarm_description   = "ALB 5xx errors > 5 in 1 minute"
  metric_name         = "HTTPCode_Target_5XX_Count"
  namespace           = "AWS/ApplicationELB"
  statistic           = "Sum"
  period              = 60
  threshold           = 5
  comparison_operator = "GreaterThanThreshold"
  evaluation_periods  = 1
  alarm_actions       = [aws_sns_topic.alerts.arn]
  treat_missing_data  = "notBreaching"

  dimensions = {
    LoadBalancer = var.alb_arn_suffix  # e.g. "app/mern-alb/abc123"
  }
}

# --- Dashboard ---
resource "aws_cloudwatch_dashboard" "main" {
  dashboard_name = "${var.project}-${var.environment}"

  dashboard_body = jsonencode({
    widgets = [
      {
        type = "metric", x = 0, y = 0, width = 12, height = 6
        properties = {
          title = "ECS CPU & Memory"
          metrics = [
            ["AWS/ECS", "CPUUtilization", "ClusterName", "${var.project}-production", "ServiceName", "${var.project}-api"],
            ["AWS/ECS", "MemoryUtilization", "ClusterName", "${var.project}-production", "ServiceName", "${var.project}-api"]
          ]
          period = 60
          stat   = "Average"
          view   = "timeSeries"
        }
      },
      {
        type = "metric", x = 12, y = 0, width = 12, height = 6
        properties = {
          title = "Application Errors"
          metrics = [
            ["${var.project}/Logs", "ErrorCount"],
          ]
          period = 60
          stat   = "Sum"
          view   = "timeSeries"
        }
      },
      {
        type = "log", x = 0, y = 6, width = 24, height = 6
        properties = {
          title   = "Recent Errors"
          query   = "SOURCE '/ecs/${var.project}-api' | fields @timestamp, message, userId | filter level = \"ERROR\" | sort @timestamp desc | limit 20"
          region  = "us-east-1"
          view    = "table"
        }
      }
    ]
  })
}

output "dashboard_url" {
  value = "https://console.aws.amazon.com/cloudwatch/home#dashboards:name=${aws_cloudwatch_dashboard.main.dashboard_name}"
}
```

## Verify Everything Works

```bash
# 1. Trigger a test error
curl -X POST https://api.yourdomain.com/api/debug/test-error  # Add this route in dev

# 2. Check it appears in CloudWatch Logs
aws logs tail /ecs/mern-api --since 5m | grep ERROR

# 3. Check alarm state
aws cloudwatch describe-alarms \
  --alarm-name-prefix mern \
  --query 'MetricAlarms[*].{Name:AlarmName,State:StateValue}'

# 4. Open dashboard URL from terraform output
terraform output dashboard_url
```

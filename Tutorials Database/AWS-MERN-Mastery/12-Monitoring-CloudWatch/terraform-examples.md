# Module 12 — Monitoring & CloudWatch: Terraform Examples

## 1. Log Groups with Retention

```hcl
# terraform/log_groups.tf

resource "aws_cloudwatch_log_group" "app" {
  name              = "/app/${var.app_name}"
  retention_in_days = 30    # Never use 0 (never expires) in production

  tags = { Name = "${var.app_name}-app-logs" }
}

resource "aws_cloudwatch_log_group" "ecs" {
  name              = "/ecs/${var.app_name}"
  retention_in_days = 30
}

resource "aws_cloudwatch_log_group" "alb_access" {
  name              = "/aws/alb/${var.app_name}"
  retention_in_days = 7   # High volume; shorter retention = lower cost
}

resource "aws_cloudwatch_log_group" "rds" {
  name              = "/aws/rds/instance/${var.app_name}-db/postgresql"
  retention_in_days = 30
}
```

---

## 2. Metric Filters (log-based metrics)

```hcl
# terraform/metric_filters.tf

# Count ERROR logs — trigger alarm on error spike
resource "aws_cloudwatch_log_metric_filter" "errors" {
  name           = "${var.app_name}-error-count"
  log_group_name = aws_cloudwatch_log_group.app.name
  pattern        = "{ $.level = \"ERROR\" }"

  metric_transformation {
    name          = "ErrorCount"
    namespace     = "${var.app_name}/Application"
    value         = "1"
    default_value = "0"
  }
}

# Count 5xx responses from structured access logs
resource "aws_cloudwatch_log_metric_filter" "http_5xx" {
  name           = "${var.app_name}-http-5xx"
  log_group_name = aws_cloudwatch_log_group.app.name
  pattern        = "{ $.statusCode >= 500 }"

  metric_transformation {
    name          = "Http5xxCount"
    namespace     = "${var.app_name}/Application"
    value         = "1"
    default_value = "0"
  }
}

# Track slow requests (> 2s)
resource "aws_cloudwatch_log_metric_filter" "slow_requests" {
  name           = "${var.app_name}-slow-requests"
  log_group_name = aws_cloudwatch_log_group.app.name
  pattern        = "{ $.duration > 2000 }"

  metric_transformation {
    name          = "SlowRequestCount"
    namespace     = "${var.app_name}/Application"
    value         = "1"
    default_value = "0"
  }
}
```

---

## 3. SNS Topic for Alerts

```hcl
# terraform/sns.tf
resource "aws_sns_topic" "alerts" {
  name = "${var.app_name}-alerts"

  tags = { Name = "${var.app_name}-alerts" }
}

resource "aws_sns_topic_subscription" "email" {
  topic_arn = aws_sns_topic.alerts.arn
  protocol  = "email"
  endpoint  = var.alert_email
}

# Optional: Slack via Lambda
# resource "aws_sns_topic_subscription" "slack" {
#   topic_arn = aws_sns_topic.alerts.arn
#   protocol  = "lambda"
#   endpoint  = aws_lambda_function.slack_notifier.arn
# }
```

---

## 4. CloudWatch Alarms

```hcl
# terraform/alarms.tf

locals {
  alarm_actions = [aws_sns_topic.alerts.arn]
}

# ECS CPU — alert before scaling kicks in
resource "aws_cloudwatch_metric_alarm" "ecs_cpu" {
  alarm_name          = "${var.app_name}-ecs-cpu-high"
  comparison_operator = "GreaterThanThreshold"
  evaluation_periods  = 3          # 3 consecutive periods avoids noise
  metric_name         = "CPUUtilization"
  namespace           = "AWS/ECS"
  period              = 60
  statistic           = "Average"
  threshold           = 80
  treat_missing_data  = "notBreaching"
  alarm_actions       = local.alarm_actions
  ok_actions          = local.alarm_actions

  dimensions = {
    ClusterName = var.ecs_cluster_name
    ServiceName = var.ecs_service_name
  }
}

# ECS Memory
resource "aws_cloudwatch_metric_alarm" "ecs_memory" {
  alarm_name          = "${var.app_name}-ecs-memory-high"
  comparison_operator = "GreaterThanThreshold"
  evaluation_periods  = 3
  metric_name         = "MemoryUtilization"
  namespace           = "AWS/ECS"
  period              = 60
  statistic           = "Average"
  threshold           = 85
  treat_missing_data  = "notBreaching"
  alarm_actions       = local.alarm_actions

  dimensions = {
    ClusterName = var.ecs_cluster_name
    ServiceName = var.ecs_service_name
  }
}

# Application error rate
resource "aws_cloudwatch_metric_alarm" "error_rate" {
  alarm_name          = "${var.app_name}-error-rate-high"
  comparison_operator = "GreaterThanThreshold"
  evaluation_periods  = 2
  metric_name         = "ErrorCount"
  namespace           = "${var.app_name}/Application"
  period              = 60
  statistic           = "Sum"
  threshold           = 10
  treat_missing_data  = "notBreaching"
  alarm_actions       = local.alarm_actions
}

# ALB 5xx errors
resource "aws_cloudwatch_metric_alarm" "alb_5xx" {
  alarm_name          = "${var.app_name}-alb-5xx-high"
  comparison_operator = "GreaterThanThreshold"
  evaluation_periods  = 2
  metric_name         = "HTTPCode_Target_5XX_Count"
  namespace           = "AWS/ApplicationELB"
  period              = 60
  statistic           = "Sum"
  threshold           = 20
  treat_missing_data  = "notBreaching"
  alarm_actions       = local.alarm_actions

  dimensions = {
    LoadBalancer = var.alb_arn_suffix
  }
}

# ALB response time (P99)
resource "aws_cloudwatch_metric_alarm" "alb_latency" {
  alarm_name          = "${var.app_name}-alb-latency-high"
  comparison_operator = "GreaterThanThreshold"
  evaluation_periods  = 3
  extended_statistic  = "p99"
  metric_name         = "TargetResponseTime"
  namespace           = "AWS/ApplicationELB"
  period              = 60
  threshold           = 3      # Alert if p99 > 3 seconds
  treat_missing_data  = "notBreaching"
  alarm_actions       = local.alarm_actions

  dimensions = {
    LoadBalancer = var.alb_arn_suffix
  }
}

# RDS CPU
resource "aws_cloudwatch_metric_alarm" "rds_cpu" {
  alarm_name          = "${var.app_name}-rds-cpu-high"
  comparison_operator = "GreaterThanThreshold"
  evaluation_periods  = 3
  metric_name         = "CPUUtilization"
  namespace           = "AWS/RDS"
  period              = 60
  statistic           = "Average"
  threshold           = 80
  treat_missing_data  = "notBreaching"
  alarm_actions       = local.alarm_actions

  dimensions = {
    DBInstanceIdentifier = var.rds_instance_id
  }
}
```

---

## 5. CloudWatch Dashboard

```hcl
# terraform/dashboard.tf
resource "aws_cloudwatch_dashboard" "main" {
  dashboard_name = "${var.app_name}-overview"

  dashboard_body = jsonencode({
    widgets = [
      {
        type   = "metric"
        x      = 0
        y      = 0
        width  = 12
        height = 6
        properties = {
          title  = "ECS CPU & Memory"
          period = 60
          metrics = [
            ["AWS/ECS", "CPUUtilization",    "ClusterName", var.ecs_cluster_name, "ServiceName", var.ecs_service_name],
            ["AWS/ECS", "MemoryUtilization", "ClusterName", var.ecs_cluster_name, "ServiceName", var.ecs_service_name],
          ]
        }
      },
      {
        type   = "metric"
        x      = 12
        y      = 0
        width  = 12
        height = 6
        properties = {
          title  = "ALB Request Count & 5xx"
          period = 60
          metrics = [
            ["AWS/ApplicationELB", "RequestCount",              "LoadBalancer", var.alb_arn_suffix],
            ["AWS/ApplicationELB", "HTTPCode_Target_5XX_Count", "LoadBalancer", var.alb_arn_suffix],
          ]
        }
      },
      {
        type   = "log"
        x      = 0
        y      = 6
        width  = 24
        height = 6
        properties = {
          title   = "Recent Application Errors"
          query   = "SOURCE '${aws_cloudwatch_log_group.app.name}' | fields @timestamp, message, requestId | filter level = 'ERROR' | sort @timestamp desc | limit 50"
          region  = var.aws_region
          view    = "table"
        }
      }
    ]
  })
}
```

---

## 6. X-Ray (Distributed Tracing)

```hcl
# terraform/xray.tf

# X-Ray sampling rule — trace 5% of production traffic
resource "aws_xray_sampling_rule" "main" {
  rule_name      = "${var.app_name}-sampling"
  priority       = 9999
  version        = 1
  reservoir_size = 5        # Always sample first 5 req/sec
  fixed_rate     = 0.05     # Then 5% of remaining
  url_path       = "*"
  host           = "*"
  http_method    = "*"
  service_type   = "*"
  service_name   = var.app_name
  resource_arn   = "*"
}

# IAM permission for ECS task role
resource "aws_iam_role_policy_attachment" "xray" {
  role       = aws_iam_role.task.name
  policy_arn = "arn:aws:iam::aws:policy/AWSXRayDaemonWriteAccess"
}
```

---

## 7. Outputs

```hcl
output "sns_topic_arn"        { value = aws_sns_topic.alerts.arn }
output "app_log_group"        { value = aws_cloudwatch_log_group.app.name }
output "dashboard_url"        { value = "https://console.aws.amazon.com/cloudwatch/home?region=${var.aws_region}#dashboards:name=${aws_cloudwatch_dashboard.main.dashboard_name}" }
```

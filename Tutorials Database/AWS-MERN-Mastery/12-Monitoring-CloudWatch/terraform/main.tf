/**
 * Module 12: Monitoring & CloudWatch — Terraform
 * Creates: Alarms, Dashboard, Log Groups, SNS alerts
 */

data "aws_caller_identity" "current" {}
data "aws_region" "current" {}

# ============================================================
# SNS Topic for Alerts
# ============================================================

resource "aws_sns_topic" "alerts" {
  name = "${var.project_name}-alerts"
  tags = { Name = "${var.project_name}-alerts" }
}

resource "aws_sns_topic_subscription" "email" {
  topic_arn = aws_sns_topic.alerts.arn
  protocol  = "email"
  endpoint  = var.alert_email
}

# ============================================================
# CloudWatch Log Groups
# ============================================================

resource "aws_cloudwatch_log_group" "app" {
  name              = "/app/${var.project_name}"
  retention_in_days = 30
  tags = { Name = "${var.project_name}-app-logs" }
}

resource "aws_cloudwatch_log_group" "ecs" {
  name              = "/ecs/${var.project_name}-api"
  retention_in_days = 14
}

resource "aws_cloudwatch_log_group" "rds" {
  name              = "/aws/rds/instance/${var.project_name}/postgresql"
  retention_in_days = 7
}

# ============================================================
# CloudWatch Metric Filters (parse JSON logs → metrics)
# ============================================================

# Extract error count from structured logs
resource "aws_cloudwatch_log_metric_filter" "error_count" {
  name           = "${var.project_name}-error-count"
  log_group_name = aws_cloudwatch_log_group.ecs.name
  pattern        = "{ $.level = \"error\" }"

  metric_transformation {
    name          = "ErrorCount"
    namespace     = "MERN/${var.project_name}"
    value         = "1"
    default_value = "0"
    unit          = "Count"
  }
}

# Extract slow requests
resource "aws_cloudwatch_log_metric_filter" "slow_requests" {
  name           = "${var.project_name}-slow-requests"
  log_group_name = aws_cloudwatch_log_group.ecs.name
  pattern        = "{ $.duration > 2000 }"

  metric_transformation {
    name          = "SlowRequests"
    namespace     = "MERN/${var.project_name}"
    value         = "1"
    default_value = "0"
    unit          = "Count"
  }
}

# ============================================================
# CloudWatch Alarms — Application Level
# ============================================================

resource "aws_cloudwatch_metric_alarm" "high_error_rate" {
  alarm_name          = "${var.project_name}-high-error-rate"
  alarm_description   = "Error rate above 5% for 5 minutes"
  comparison_operator = "GreaterThanThreshold"
  evaluation_periods  = 5
  metric_name         = "ErrorCount"
  namespace           = "MERN/${var.project_name}"
  period              = 60
  statistic           = "Sum"
  threshold           = 10
  treat_missing_data  = "notBreaching"

  alarm_actions = [aws_sns_topic.alerts.arn]
  ok_actions    = [aws_sns_topic.alerts.arn]

  tags = { Name = "${var.project_name}-error-alarm" }
}

# ============================================================
# CloudWatch Alarms — ECS
# ============================================================

resource "aws_cloudwatch_metric_alarm" "ecs_cpu_high" {
  alarm_name          = "${var.project_name}-ecs-cpu-high"
  alarm_description   = "ECS CPU above 80% — may need to scale"
  comparison_operator = "GreaterThanThreshold"
  evaluation_periods  = 3
  metric_name         = "CPUUtilization"
  namespace           = "AWS/ECS"
  period              = 300
  statistic           = "Average"
  threshold           = 80
  treat_missing_data  = "notBreaching"

  dimensions = {
    ClusterName = var.ecs_cluster_name
    ServiceName = var.ecs_service_name
  }

  alarm_actions = [aws_sns_topic.alerts.arn]
  tags = { Name = "${var.project_name}-ecs-cpu-alarm" }
}

resource "aws_cloudwatch_metric_alarm" "ecs_memory_high" {
  alarm_name          = "${var.project_name}-ecs-memory-high"
  alarm_description   = "ECS Memory above 85% — possible memory leak"
  comparison_operator = "GreaterThanThreshold"
  evaluation_periods  = 3
  metric_name         = "MemoryUtilization"
  namespace           = "AWS/ECS"
  period              = 300
  statistic           = "Average"
  threshold           = 85

  dimensions = {
    ClusterName = var.ecs_cluster_name
    ServiceName = var.ecs_service_name
  }

  alarm_actions = [aws_sns_topic.alerts.arn]
  tags = { Name = "${var.project_name}-ecs-memory-alarm" }
}

# ============================================================
# CloudWatch Alarms — ALB
# ============================================================

resource "aws_cloudwatch_metric_alarm" "alb_5xx" {
  alarm_name          = "${var.project_name}-alb-5xx"
  alarm_description   = "ALB returning 5xx errors"
  comparison_operator = "GreaterThanThreshold"
  evaluation_periods  = 2
  metric_name         = "HTTPCode_Target_5XX_Count"
  namespace           = "AWS/ApplicationELB"
  period              = 60
  statistic           = "Sum"
  threshold           = 10
  treat_missing_data  = "notBreaching"

  dimensions = {
    LoadBalancer = var.alb_arn_suffix
  }

  alarm_actions = [aws_sns_topic.alerts.arn]
  tags = { Name = "${var.project_name}-alb-5xx-alarm" }
}

resource "aws_cloudwatch_metric_alarm" "alb_latency_high" {
  alarm_name          = "${var.project_name}-alb-latency"
  alarm_description   = "P99 API latency above 3 seconds"
  comparison_operator = "GreaterThanThreshold"
  evaluation_periods  = 3
  extended_statistic  = "p99"
  metric_name         = "TargetResponseTime"
  namespace           = "AWS/ApplicationELB"
  period              = 60
  threshold           = 3

  dimensions = {
    LoadBalancer = var.alb_arn_suffix
  }

  alarm_actions = [aws_sns_topic.alerts.arn]
  tags = { Name = "${var.project_name}-latency-alarm" }
}

# ============================================================
# CloudWatch Alarms — RDS
# ============================================================

resource "aws_cloudwatch_metric_alarm" "rds_connections_high" {
  alarm_name          = "${var.project_name}-rds-connections"
  alarm_description   = "RDS connection count above 80 — pool exhaustion risk"
  comparison_operator = "GreaterThanThreshold"
  evaluation_periods  = 2
  metric_name         = "DatabaseConnections"
  namespace           = "AWS/RDS"
  period              = 60
  statistic           = "Maximum"
  threshold           = 80

  dimensions = {
    DBInstanceIdentifier = var.rds_instance_id
  }

  alarm_actions = [aws_sns_topic.alerts.arn]
  tags = { Name = "${var.project_name}-rds-connections-alarm" }
}

resource "aws_cloudwatch_metric_alarm" "rds_storage_low" {
  alarm_name          = "${var.project_name}-rds-storage-low"
  alarm_description   = "RDS free storage below 5GB"
  comparison_operator = "LessThanThreshold"
  evaluation_periods  = 1
  metric_name         = "FreeStorageSpace"
  namespace           = "AWS/RDS"
  period              = 300
  statistic           = "Average"
  threshold           = 5368709120  # 5 GB in bytes

  dimensions = {
    DBInstanceIdentifier = var.rds_instance_id
  }

  alarm_actions = [aws_sns_topic.alerts.arn]
  tags = { Name = "${var.project_name}-rds-storage-alarm" }
}

# ============================================================
# CloudWatch Dashboard
# ============================================================

resource "aws_cloudwatch_dashboard" "main" {
  dashboard_name = "${var.project_name}-production"

  dashboard_body = jsonencode({
    widgets = [
      # Row 1: KPI Numbers
      {
        type   = "metric"
        x = 0; y = 0; width = 6; height = 4
        properties = {
          title  = "Requests / min"
          view   = "singleValue"
          period = 60
          metrics = [["MERN/${var.project_name}", "RequestCount", { stat = "Sum", label = "Requests" }]]
          region = data.aws_region.current.name
        }
      },
      {
        type   = "metric"
        x = 6; y = 0; width = 6; height = 4
        properties = {
          title  = "Error Count (5 min)"
          view   = "singleValue"
          period = 300
          metrics = [["MERN/${var.project_name}", "ErrorCount", { stat = "Sum", label = "Errors", color = "#d62728" }]]
          region = data.aws_region.current.name
        }
      },
      {
        type   = "metric"
        x = 12; y = 0; width = 6; height = 4
        properties = {
          title  = "P95 Latency (ms)"
          view   = "singleValue"
          period = 300
          metrics = [["MERN/${var.project_name}", "RequestDuration", { stat = "p95", label = "P95" }]]
          region = data.aws_region.current.name
        }
      },
      {
        type   = "metric"
        x = 18; y = 0; width = 6; height = 4
        properties = {
          title  = "ECS Running Tasks"
          view   = "singleValue"
          period = 60
          metrics = [["ECS/ContainerInsights", "RunningTaskCount",
            "ClusterName", var.ecs_cluster_name,
            "ServiceName", var.ecs_service_name,
            { stat = "Average" }
          ]]
          region = data.aws_region.current.name
        }
      },
      # Row 2: Latency graph
      {
        type   = "metric"
        x = 0; y = 4; width = 12; height = 6
        properties = {
          title  = "API Latency (P50 / P95 / P99)"
          view   = "timeSeries"
          period = 60
          metrics = [
            ["MERN/${var.project_name}", "RequestDuration", { stat = "p50", label = "P50" }],
            ["MERN/${var.project_name}", "RequestDuration", { stat = "p95", label = "P95", color = "#ff7f0e" }],
            ["MERN/${var.project_name}", "RequestDuration", { stat = "p99", label = "P99", color = "#d62728" }],
          ]
          region = data.aws_region.current.name
        }
      },
      # Row 2: Error rate
      {
        type   = "metric"
        x = 12; y = 4; width = 12; height = 6
        properties = {
          title  = "Requests vs Errors"
          view   = "timeSeries"
          period = 60
          metrics = [
            ["MERN/${var.project_name}", "RequestCount", { stat = "Sum", label = "Requests", color = "#1f77b4" }],
            ["MERN/${var.project_name}", "ErrorCount", { stat = "Sum", label = "Errors", color = "#d62728" }],
          ]
          region = data.aws_region.current.name
        }
      },
      # Row 3: ECS metrics
      {
        type   = "metric"
        x = 0; y = 10; width = 12; height = 6
        properties = {
          title  = "ECS CPU & Memory %"
          view   = "timeSeries"
          period = 60
          metrics = [
            ["AWS/ECS", "CPUUtilization", "ClusterName", var.ecs_cluster_name, "ServiceName", var.ecs_service_name, { stat = "Average", label = "CPU %" }],
            ["AWS/ECS", "MemoryUtilization", "ClusterName", var.ecs_cluster_name, "ServiceName", var.ecs_service_name, { stat = "Average", label = "Memory %", color = "#2ca02c" }],
          ]
          region = data.aws_region.current.name
          yAxis = { left = { min = 0, max = 100 } }
        }
      },
      # Row 3: RDS metrics
      {
        type   = "metric"
        x = 12; y = 10; width = 12; height = 6
        properties = {
          title  = "RDS Connections & Latency"
          view   = "timeSeries"
          period = 60
          metrics = [
            ["AWS/RDS", "DatabaseConnections", "DBInstanceIdentifier", var.rds_instance_id, { stat = "Maximum", label = "Connections", yAxis = "left" }],
            ["AWS/RDS", "ReadLatency", "DBInstanceIdentifier", var.rds_instance_id, { stat = "Average", label = "Read Latency (s)", yAxis = "right" }],
          ]
          region = data.aws_region.current.name
        }
      },
      # Row 4: Recent error logs
      {
        type   = "log"
        x = 0; y = 16; width = 24; height = 6
        properties = {
          title   = "Recent Application Errors"
          view    = "table"
          region  = data.aws_region.current.name
          query   = "SOURCE '${aws_cloudwatch_log_group.ecs.name}' | fields @timestamp, message, statusCode, path, requestId | filter level = 'error' | sort @timestamp desc | limit 20"
          period  = 300
        }
      },
    ]
  })
}

# ============================================================
# Cost Anomaly Detection
# ============================================================

resource "aws_ce_anomaly_monitor" "main" {
  name              = "${var.project_name}-cost-monitor"
  monitor_type      = "DIMENSIONAL"
  monitor_dimension = "SERVICE"
}

resource "aws_ce_anomaly_subscription" "main" {
  name      = "${var.project_name}-cost-alerts"
  frequency = "DAILY"

  monitor_arn_list = [aws_ce_anomaly_monitor.main.arn]

  subscriber {
    address = var.alert_email
    type    = "EMAIL"
  }

  threshold_expression {
    dimension {
      key           = "ANOMALY_TOTAL_IMPACT_ABSOLUTE"
      match_options = ["GREATER_THAN_OR_EQUAL"]
      values        = ["20"]  # Alert if spend anomaly > $20
    }
  }
}

# ============================================================
# Outputs + Variables
# ============================================================

output "dashboard_url" {
  value = "https://${data.aws_region.current.name}.console.aws.amazon.com/cloudwatch/home?region=${data.aws_region.current.name}#dashboards:name=${aws_cloudwatch_dashboard.main.dashboard_name}"
}
output "alerts_topic_arn" { value = aws_sns_topic.alerts.arn }

variable "project_name"     { default = "mern-app" }
variable "alert_email"      { default = "ops@example.com" }
variable "ecs_cluster_name" { default = "mern-cluster" }
variable "ecs_service_name" { default = "mern-api" }
variable "alb_arn_suffix"   { default = "" }
variable "rds_instance_id"  { default = "" }

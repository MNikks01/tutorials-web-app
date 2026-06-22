# Module 10: Containers, Docker & ECS — Production Best Practices

## Container Security

- [ ] Run as non-root user (`adduser -S nodejs && USER nodejs`)
- [ ] Use `node:20-alpine` (minimal attack surface vs `node:20`)
- [ ] Enable ECR image scanning (`scanOnPush: true`)
- [ ] Pin base image with digest: `FROM node:20-alpine@sha256:abc123`
- [ ] No secrets in image layers (use Secrets Manager at runtime)
- [ ] Read-only root filesystem where possible

```dockerfile
# Deny writes to filesystem (except /tmp)
RUN chmod 755 /app
USER nodejs
# In task definition:
# "readonlyRootFilesystem": true
# + mount /tmp as tmpfs
```

## Task Definition Best Practices

```json
{
  "containerDefinitions": [{
    "name": "mern-api",
    "essential": true,
    "readonlyRootFilesystem": true,
    "mountPoints": [{ "sourceVolume": "tmp", "containerPath": "/tmp" }],
    "linuxParameters": {
      "initProcessEnabled": true,
      "capabilities": { "drop": ["ALL"] }
    },
    "logConfiguration": {
      "logDriver": "awslogs",
      "options": {
        "awslogs-group": "/ecs/mern-api",
        "awslogs-region": "us-east-1",
        "awslogs-stream-prefix": "ecs",
        "awslogs-datetime-format": "%Y-%m-%dT%H:%M:%S"
      }
    },
    "healthCheck": {
      "command": ["CMD-SHELL", "curl -f http://localhost:5000/api/health || exit 1"],
      "interval": 30,
      "timeout": 5,
      "retries": 3,
      "startPeriod": 60
    },
    "stopTimeout": 30,
    "ulimits": [{ "name": "nofile", "softLimit": 65536, "hardLimit": 65536 }]
  }]
}
```

## Deployment Strategy: Rolling vs Blue/Green

**Rolling (default):** ECS replaces old tasks one by one. Zero downtime if minHealthyPercent=100.

```hcl
resource "aws_ecs_service" "api" {
  deployment_minimum_healthy_percent = 100  # Never go below 100% capacity
  deployment_maximum_percent         = 200  # Allow 200% during deploy (2× tasks temporarily)

  deployment_circuit_breaker {
    enable   = true   # Auto-rollback if deployment fails
    rollback = true
  }
}
```

**Blue/Green (CodeDeploy):** Full second environment provisioned before traffic shifts. Requires CodeDeploy integration. Best for high-risk deploys.

## ECR Lifecycle Policy (Cost & Cleanup)

```json
{
  "rules": [
    {
      "rulePriority": 1,
      "description": "Keep last 10 tagged images",
      "selection": {
        "tagStatus": "tagged",
        "tagPatternList": ["v*"],
        "countType": "imageCountMoreThan",
        "countNumber": 10
      },
      "action": { "type": "expire" }
    },
    {
      "rulePriority": 2,
      "description": "Delete untagged images after 1 day",
      "selection": {
        "tagStatus": "untagged",
        "countType": "sinceImagePushed",
        "countUnit": "days",
        "countNumber": 1
      },
      "action": { "type": "expire" }
    }
  ]
}
```

## CloudWatch Alarms for ECS

```hcl
resource "aws_cloudwatch_metric_alarm" "ecs_cpu" {
  alarm_name          = "ecs-cpu-high"
  comparison_operator = "GreaterThanThreshold"
  evaluation_periods  = 2
  metric_name         = "CPUUtilization"
  namespace           = "AWS/ECS"
  period              = 60
  statistic           = "Average"
  threshold           = 80
  alarm_actions       = [aws_sns_topic.alerts.arn]

  dimensions = {
    ClusterName = aws_ecs_cluster.main.name
    ServiceName = aws_ecs_service.api.name
  }
}

resource "aws_cloudwatch_metric_alarm" "ecs_memory" {
  alarm_name          = "ecs-memory-high"
  comparison_operator = "GreaterThanThreshold"
  evaluation_periods  = 2
  metric_name         = "MemoryUtilization"
  namespace           = "AWS/ECS"
  period              = 60
  statistic           = "Average"
  threshold           = 85
  alarm_actions       = [aws_sns_topic.alerts.arn]

  dimensions = {
    ClusterName = aws_ecs_cluster.main.name
    ServiceName = aws_ecs_service.api.name
  }
}
```

## Health Check Grace Period

ECS will replace tasks that fail health checks. Set `healthCheckGracePeriodSeconds` to give your app time to start (MongoDB connect, secrets load) before health checks are evaluated.

- Node.js cold start + MongoDB connect: ~5-15s
- Grace period: 60s (generous — prevents premature task replacement)

## Fargate Spot for Cost Savings

```hcl
resource "aws_ecs_service" "api" {
  capacity_provider_strategy {
    capacity_provider = "FARGATE"      # On-demand for base capacity
    weight            = 1
    base              = 2              # Always keep 2 on-demand tasks
  }
  capacity_provider_strategy {
    capacity_provider = "FARGATE_SPOT" # Spot for additional tasks
    weight            = 3              # 75% of scale-out goes to Spot
  }
}
```

Fargate Spot is 70% cheaper than on-demand. Tasks can be interrupted — your app must handle SIGTERM gracefully (Module 10 graceful shutdown pattern).

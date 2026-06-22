# Module 10: Containers, Docker & ECS — AWS CLI Examples

## ECR Repository Management

```bash
REGION=us-east-1
ACCOUNT=$(aws sts get-caller-identity --query Account --output text)

# Create repository with image scanning
aws ecr create-repository \
  --repository-name mern-api \
  --image-scanning-configuration scanOnPush=true \
  --image-tag-mutability MUTABLE \
  --region $REGION

# List repositories
aws ecr describe-repositories --region $REGION

# Authenticate Docker to ECR
aws ecr get-login-password --region $REGION | \
  docker login --username AWS --password-stdin \
  "${ACCOUNT}.dkr.ecr.${REGION}.amazonaws.com"

# Build, tag, push
docker build -t mern-api .
docker tag mern-api:latest "${ACCOUNT}.dkr.ecr.${REGION}.amazonaws.com/mern-api:latest"
docker push "${ACCOUNT}.dkr.ecr.${REGION}.amazonaws.com/mern-api:latest"

# List images
aws ecr list-images --repository-name mern-api

# Describe image scan findings
aws ecr describe-image-scan-findings \
  --repository-name mern-api \
  --image-id imageTag=latest

# Set lifecycle policy (keep last 10 images)
aws ecr put-lifecycle-policy \
  --repository-name mern-api \
  --lifecycle-policy-text '{
    "rules": [{
      "rulePriority": 1,
      "description": "Keep last 10 images",
      "selection": {
        "tagStatus": "any",
        "countType": "imageCountMoreThan",
        "countNumber": 10
      },
      "action": {"type": "expire"}
    }]
  }'
```

## ECS Cluster Management

```bash
# Create Fargate cluster
aws ecs create-cluster \
  --cluster-name mern-production \
  --capacity-providers FARGATE FARGATE_SPOT \
  --default-capacity-provider-strategy \
    capacityProvider=FARGATE,weight=1 \
    capacityProvider=FARGATE_SPOT,weight=3

# List clusters
aws ecs list-clusters

# Describe cluster
aws ecs describe-clusters --clusters mern-production
```

## Task Definition

```bash
# Register task definition
aws ecs register-task-definition --cli-input-json '{
  "family": "mern-api",
  "networkMode": "awsvpc",
  "requiresCompatibilities": ["FARGATE"],
  "cpu": "512",
  "memory": "1024",
  "executionRoleArn": "arn:aws:iam::ACCOUNT:role/ecsTaskExecutionRole",
  "taskRoleArn": "arn:aws:iam::ACCOUNT:role/mern-task-role",
  "containerDefinitions": [{
    "name": "mern-api",
    "image": "ACCOUNT.dkr.ecr.us-east-1.amazonaws.com/mern-api:latest",
    "portMappings": [{"containerPort": 5000, "protocol": "tcp"}],
    "environment": [
      {"name": "NODE_ENV", "value": "production"},
      {"name": "SECRET_NAME", "value": "mern-app/production/mongodb"}
    ],
    "logConfiguration": {
      "logDriver": "awslogs",
      "options": {
        "awslogs-group": "/ecs/mern-api",
        "awslogs-region": "us-east-1",
        "awslogs-stream-prefix": "ecs"
      }
    },
    "healthCheck": {
      "command": ["CMD-SHELL", "curl -f http://localhost:5000/api/health || exit 1"],
      "interval": 30,
      "timeout": 5,
      "retries": 3,
      "startPeriod": 60
    }
  }]
}'

# List task definition revisions
aws ecs list-task-definitions --family-prefix mern-api
```

## ECS Service Management

```bash
CLUSTER=mern-production
SUBNET_IDS="subnet-xxx,subnet-yyy"
SG_ID="sg-xxxxxxxx"
ALB_TARGET_GROUP_ARN="arn:aws:elasticloadbalancing:..."

# Create service
aws ecs create-service \
  --cluster $CLUSTER \
  --service-name mern-api \
  --task-definition mern-api:1 \
  --desired-count 2 \
  --launch-type FARGATE \
  --network-configuration \
    "awsvpcConfiguration={subnets=[$SUBNET_IDS],securityGroups=[$SG_ID],assignPublicIp=DISABLED}" \
  --load-balancers \
    "targetGroupArn=$ALB_TARGET_GROUP_ARN,containerName=mern-api,containerPort=5000" \
  --health-check-grace-period-seconds 60

# Update service (deploy new image)
aws ecs update-service \
  --cluster $CLUSTER \
  --service mern-api \
  --task-definition mern-api:2 \
  --force-new-deployment

# Scale service
aws ecs update-service \
  --cluster $CLUSTER \
  --service mern-api \
  --desired-count 4

# Wait for deployment to stabilize
aws ecs wait services-stable --cluster $CLUSTER --services mern-api

# Describe service
aws ecs describe-services --cluster $CLUSTER --services mern-api

# List running tasks
aws ecs list-tasks --cluster $CLUSTER --service-name mern-api

# Stop a task (ECS will replace it)
TASK_ARN=$(aws ecs list-tasks --cluster $CLUSTER --service-name mern-api \
  --query 'taskArns[0]' --output text)
aws ecs stop-task --cluster $CLUSTER --task $TASK_ARN
```

## Exec into Running Container

```bash
# Enable ECS Exec on the service
aws ecs update-service \
  --cluster $CLUSTER \
  --service mern-api \
  --enable-execute-command

# Exec into running container (like SSH but for containers)
TASK_ARN=$(aws ecs list-tasks --cluster $CLUSTER --service-name mern-api \
  --query 'taskArns[0]' --output text)

aws ecs execute-command \
  --cluster $CLUSTER \
  --task $TASK_ARN \
  --container mern-api \
  --interactive \
  --command "/bin/sh"
```

## Auto Scaling

```bash
# Register scalable target
aws application-autoscaling register-scalable-target \
  --service-namespace ecs \
  --resource-id service/mern-production/mern-api \
  --scalable-dimension ecs:service:DesiredCount \
  --min-capacity 2 \
  --max-capacity 20

# Create CPU-based scaling policy
aws application-autoscaling put-scaling-policy \
  --service-namespace ecs \
  --resource-id service/mern-production/mern-api \
  --scalable-dimension ecs:service:DesiredCount \
  --policy-name cpu-scaling \
  --policy-type TargetTrackingScaling \
  --target-tracking-scaling-policy-configuration '{
    "TargetValue": 70.0,
    "PredefinedMetricSpecification": {
      "PredefinedMetricType": "ECSServiceAverageCPUUtilization"
    },
    "ScaleInCooldown": 300,
    "ScaleOutCooldown": 60
  }'
```

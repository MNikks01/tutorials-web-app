# AWS ECS / ECR / Secrets Manager Commands Cheatsheet

## ECR

```bash
aws ecr create-repository --repository-name myapp
aws ecr get-login-password --region us-east-1 | \
  docker login --username AWS --password-stdin <account-id>.dkr.ecr.us-east-1.amazonaws.com

docker tag myapp:latest <account-id>.dkr.ecr.us-east-1.amazonaws.com/myapp:1.0.0
docker push <account-id>.dkr.ecr.us-east-1.amazonaws.com/myapp:1.0.0

aws ecr list-images --repository-name myapp
aws ecr describe-images --repository-name myapp
```

## ECS cluster / task definitions

```bash
aws ecs create-cluster --cluster-name my-cluster

aws ecs register-task-definition --cli-input-json file://task-def.json

aws ecs list-task-definitions --family-prefix myapp

aws ecs describe-task-definition --task-definition myapp:5
```

## Running tasks

```bash
# One-off task (e.g., migration, debugging)
aws ecs run-task \
  --cluster my-cluster \
  --task-definition myapp:5 \
  --launch-type FARGATE \
  --network-configuration "awsvpcConfiguration={subnets=[subnet-abc],securityGroups=[sg-abc],assignPublicIp=ENABLED}" \
  --enable-execute-command

# Exec into a running task (requires --enable-execute-command)
aws ecs execute-command \
  --cluster my-cluster \
  --task <task-id> \
  --container api \
  --interactive \
  --command "/bin/sh"
```

## Services

```bash
aws ecs create-service \
  --cluster my-cluster \
  --service-name myapp-service \
  --task-definition myapp:5 \
  --desired-count 2 \
  --launch-type FARGATE \
  --network-configuration "awsvpcConfiguration={subnets=[subnet-abc,subnet-def],securityGroups=[sg-abc],assignPublicIp=DISABLED}" \
  --load-balancers "targetGroupArn=<tg-arn>,containerName=api,containerPort=3000"

# Rolling deploy to a new task definition revision
aws ecs update-service \
  --cluster my-cluster \
  --service myapp-service \
  --task-definition myapp:6

# Force redeploy (same task def, new image with same tag)
aws ecs update-service --cluster my-cluster --service myapp-service --force-new-deployment

# Rollback
aws ecs update-service --cluster my-cluster --service myapp-service --task-definition myapp:5

# Watch deployment status
aws ecs describe-services --cluster my-cluster --services myapp-service \
  --query "services[0].deployments"

# Scale
aws ecs update-service --cluster my-cluster --service myapp-service --desired-count 4
```

## Logs

```bash
aws logs tail /ecs/myapp --follow
aws logs filter-log-events --log-group-name /ecs/myapp --filter-pattern "ERROR"
```

## Secrets Manager

```bash
aws secretsmanager create-secret --name myapp/mongo-uri --secret-string "mongodb://..."
aws secretsmanager get-secret-value --secret-id myapp/mongo-uri
aws secretsmanager update-secret --secret-id myapp/mongo-uri --secret-string "mongodb://new..."
```

Reference in task definition:
```json
"secrets": [
  { "name": "MONGO_URI", "valueFrom": "arn:aws:secretsmanager:us-east-1:123456789:secret:myapp/mongo-uri" }
]
```

## IAM role quick reference

| Role | Used by | Needs |
|---|---|---|
| `executionRoleArn` | ECS agent | `ecr:GetAuthorizationToken`, `ecr:BatchGetImage`, `logs:CreateLogStream`/`PutLogEvents`, `secretsmanager:GetSecretValue` (for referenced secrets) |
| `taskRoleArn` | Application code | Whatever AWS APIs your app calls (S3, DynamoDB, etc.) |

## Cleanup (avoid surprise charges)

```bash
aws ecs update-service --cluster my-cluster --service myapp-service --desired-count 0
aws ecs delete-service --cluster my-cluster --service myapp-service --force
aws ecs deregister-task-definition --task-definition myapp:6
aws ecs delete-cluster --cluster my-cluster
aws ecr batch-delete-image --repository-name myapp --image-ids imageTag=1.0.0
aws ecr delete-repository --repository-name myapp --force
aws secretsmanager delete-secret --secret-id myapp/mongo-uri --force-delete-without-recovery
```

## Common mistakes

- Forgetting `--enable-execute-command` then being unable to `execute-command` into a task.
- Confusing `executionRoleArn` (agent) with `taskRoleArn` (app) permissions.
- Leaving `desired-count` > 0 / load balancers / NAT gateways running after testing — these cost money continuously.
- Not tagging resources, making cleanup/cost-tracking harder.

# Module 10 Project: Containerize and Deploy TaskFlow API on ECS Fargate

## Objective

Containerize the TaskFlow MERN API, push it to ECR, and deploy it on ECS Fargate with a load balancer, auto-scaling, and zero-downtime deployments.

## Requirements

1. **Dockerfile** — Multi-stage build, non-root user, health check
2. **ECR** — Private repository with vulnerability scanning enabled
3. **ECS Cluster** — Fargate with Container Insights enabled
4. **Task Definition** — 0.5 vCPU / 1GB, secrets from Secrets Manager
5. **ECS Service** — 2 tasks, rolling deployment, circuit breaker with rollback
6. **ALB** — HTTPS listener with redirect from HTTP, health check on `/health`
7. **Auto Scaling** — 2-10 tasks, scale at 70% CPU
8. **VPC** — Tasks in private subnets, ALB in public subnets
9. **IAM** — Separate Task Execution Role and Task Role, least privilege
10. **CI Pipeline** — GitHub Actions: test → build → push → deploy

## Deliverables

- [ ] `Dockerfile` passing `docker build` locally
- [ ] Image pushed to ECR (provide ECR URI)
- [ ] ECS service running with 2 healthy tasks
- [ ] ALB DNS name returning API responses
- [ ] Auto scaling configured and visible in Console
- [ ] Zero-downtime deployment demonstrated (update image tag → ECS rolls out)
- [ ] GitHub Actions workflow file (`.github/workflows/deploy.yml`)
- [ ] Terraform code (`terraform/`)

## GitHub Actions Workflow

```yaml
# .github/workflows/deploy.yml
name: Build and Deploy to ECS

on:
  push:
    branches: [main]

env:
  AWS_REGION: us-east-1
  ECR_REPOSITORY: mern-api
  ECS_SERVICE: taskflow-api
  ECS_CLUSTER: taskflow-cluster
  CONTAINER_NAME: taskflow-api

jobs:
  deploy:
    runs-on: ubuntu-latest
    permissions:
      id-token: write  # For OIDC
      contents: read

    steps:
      - uses: actions/checkout@v4

      - name: Configure AWS credentials (OIDC)
        uses: aws-actions/configure-aws-credentials@v4
        with:
          role-to-assume: arn:aws:iam::${{ secrets.AWS_ACCOUNT_ID }}:role/github-actions-role
          aws-region: ${{ env.AWS_REGION }}

      - name: Login to Amazon ECR
        id: login-ecr
        uses: aws-actions/amazon-ecr-login@v2

      - name: Build, tag, and push image to ECR
        id: build-image
        env:
          ECR_REGISTRY: ${{ steps.login-ecr.outputs.registry }}
          IMAGE_TAG: ${{ github.sha }}
        run: |
          docker build -t $ECR_REGISTRY/$ECR_REPOSITORY:$IMAGE_TAG .
          docker push $ECR_REGISTRY/$ECR_REPOSITORY:$IMAGE_TAG
          echo "image=$ECR_REGISTRY/$ECR_REPOSITORY:$IMAGE_TAG" >> $GITHUB_OUTPUT

      - name: Download task definition
        run: |
          aws ecs describe-task-definition \
            --task-definition ${{ env.ECS_SERVICE }} \
            --query taskDefinition > task-definition.json

      - name: Update ECS task definition with new image
        id: task-def
        uses: aws-actions/amazon-ecs-render-task-definition@v1
        with:
          task-definition: task-definition.json
          container-name: ${{ env.CONTAINER_NAME }}
          image: ${{ steps.build-image.outputs.image }}

      - name: Deploy to ECS
        uses: aws-actions/amazon-ecs-deploy-task-definition@v1
        with:
          task-definition: ${{ steps.task-def.outputs.task-definition }}
          service: ${{ env.ECS_SERVICE }}
          cluster: ${{ env.ECS_CLUSTER }}
          wait-for-service-stability: true
```

## Testing Your Deployment

```bash
ALB_DNS="taskflow-alb-123456.us-east-1.elb.amazonaws.com"

# Health check
curl https://$ALB_DNS/health
# Expected: {"status":"healthy","db":"connected"}

# Register user (tests full request flow through ALB → ECS → MongoDB)
curl -X POST https://$ALB_DNS/api/users/register \
  -H "Content-Type: application/json" \
  -d '{"name":"Test User","email":"test@example.com","password":"password123"}'

# Check ECS service (2 tasks running)
aws ecs describe-services \
  --cluster taskflow-cluster \
  --services taskflow-api \
  --query 'services[0].{running:runningCount,desired:desiredCount,pending:pendingCount}'

# Verify auto scaling target registered
aws application-autoscaling describe-scalable-targets \
  --service-namespace ecs \
  --query 'ScalableTargets[0].{min:MinCapacity,max:MaxCapacity}'

# Force new deployment (zero-downtime roll)
aws ecs update-service \
  --cluster taskflow-cluster \
  --service taskflow-api \
  --force-new-deployment
# Then watch tasks cycle without any 5xx errors
```

## Demonstrating Zero-Downtime Deployment

```bash
# Terminal 1: continuous health check
watch -n 1 "curl -s https://$ALB_DNS/health | jq .status"

# Terminal 2: trigger deployment
aws ecs update-service \
  --cluster taskflow-cluster \
  --service taskflow-api \
  --force-new-deployment

# Terminal 1 should show uninterrupted "healthy" responses
# while new tasks start and old ones drain
```

## Common Issues

**"CannotPullContainerError"** — ECR permissions. Verify Task Execution Role has `AmazonECSTaskExecutionRolePolicy` and the role's trust policy allows `ecs-tasks.amazonaws.com`.

**"ResourceInitializationError: unable to pull secrets"** — Secrets Manager ARN is wrong or Execution Role missing `secretsmanager:GetSecretValue`. Check exact secret ARN including the 6-char suffix.

**Tasks stuck in PENDING** — Not enough Fargate capacity (rare), or VPC/SG preventing task networking. Check that private subnets have NAT Gateway route and ECS SG allows outbound.

**Health check failing** — Container starts but `/health` returns non-200. Common: app fails to connect to DB on startup (MongoDB URI wrong), or app binds to `127.0.0.1` instead of `0.0.0.0`.

## Bonus Challenges

- [ ] Enable ECR Enhanced Scanning (AWS Inspector)
- [ ] Add a second container (Redis sidecar) to the task definition
- [ ] Implement CodeDeploy Blue/Green deployment
- [ ] Set up CloudWatch Container Insights dashboard
- [ ] Add AWS X-Ray tracing to the Node.js app
- [ ] Configure ECS Exec for live debugging into running tasks
  ```bash
  aws ecs execute-command \
    --cluster taskflow-cluster \
    --task TASK_ARN \
    --container taskflow-api \
    --interactive \
    --command "/bin/sh"
  ```

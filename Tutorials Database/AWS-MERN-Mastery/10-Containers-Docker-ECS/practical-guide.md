# Module 10: Containers, Docker & ECS — Practical Guide

## What You'll Build

Containerize your MERN backend with Docker, push to Amazon ECR, and deploy to ECS Fargate — a fully managed container service with no servers to manage.

## Step 1: Write the Dockerfile

```dockerfile
# Dockerfile
FROM node:20-alpine AS base
WORKDIR /app

# Install dependencies (separate layer for caching)
FROM base AS deps
COPY package*.json ./
RUN npm ci --only=production

# Production image
FROM base AS runner
ENV NODE_ENV=production

# Create non-root user (security best practice)
RUN addgroup -g 1001 -S nodejs && adduser -S nodejs -u 1001

COPY --from=deps /app/node_modules ./node_modules
COPY --chown=nodejs:nodejs src/ ./src/
COPY --chown=nodejs:nodejs package.json ./

USER nodejs

EXPOSE 5000
CMD ["node", "src/server.js"]
```

## Step 2: Build and Test Locally

```bash
# Build image
docker build -t mern-api:latest .

# Run locally
docker run -p 5000:5000 \
  -e NODE_ENV=production \
  -e MONGODB_URI="mongodb://localhost:27017/mernapp" \
  mern-api:latest

# Test
curl http://localhost:5000/api/health
```

## Step 3: Create ECR Repository

```bash
AWS_REGION=us-east-1
ACCOUNT_ID=$(aws sts get-caller-identity --query Account --output text)
REPO_NAME=mern-api

# Create repository
aws ecr create-repository \
  --repository-name $REPO_NAME \
  --image-scanning-configuration scanOnPush=true \
  --region $AWS_REGION

REPO_URI="${ACCOUNT_ID}.dkr.ecr.${AWS_REGION}.amazonaws.com/${REPO_NAME}"
```

## Step 4: Push to ECR

```bash
# Authenticate Docker to ECR
aws ecr get-login-password --region $AWS_REGION | \
  docker login --username AWS --password-stdin \
  "${ACCOUNT_ID}.dkr.ecr.${AWS_REGION}.amazonaws.com"

# Tag and push
docker tag mern-api:latest $REPO_URI:latest
docker tag mern-api:latest $REPO_URI:$(git rev-parse --short HEAD)

docker push $REPO_URI:latest
docker push $REPO_URI:$(git rev-parse --short HEAD)
```

## Step 5: Create ECS Cluster

1. Go to **ECS** → **Clusters** → **Create Cluster**
2. **Cluster name:** `mern-production`
3. **Infrastructure:** AWS Fargate (serverless — no EC2 to manage)
4. Click **Create**

## Step 6: Create Task Definition

1. Go to **ECS** → **Task definitions** → **Create new task definition**
2. **Family name:** `mern-api`
3. **Launch type:** AWS Fargate
4. **CPU:** 0.5 vCPU, **Memory:** 1 GB
5. **Task role:** Create or select IAM role with Secrets Manager access
6. Add container:
   - **Name:** `mern-api`
   - **Image:** your ECR URI
   - **Port mappings:** 5000
   - **Environment variables:** `NODE_ENV=production`, `SECRET_NAME=mern-app/mongodb`

## Step 7: Create ECS Service

1. In your cluster → **Create service**
2. **Launch type:** Fargate
3. **Task definition:** mern-api (latest)
4. **Desired tasks:** 2 (for HA)
5. **Networking:** Select your private subnets, app security group
6. **Load balancing:** Application Load Balancer → attach to target group
7. **Auto Scaling:** Enable with min 2, max 10

## Step 8: Verify

```bash
# Check service status
aws ecs describe-services \
  --cluster mern-production \
  --services mern-api \
  --query 'services[0].runningCount'

# Check task logs
TASK_ARN=$(aws ecs list-tasks --cluster mern-production --service-name mern-api \
  --query 'taskArns[0]' --output text)

aws logs tail /ecs/mern-api --follow
```

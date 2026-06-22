# Module 14 — Real Projects: Practical Guide

## How to Work Through These Projects

Each project is structured to be deployable independently. Work through them in order — each introduces a new pattern built on the previous ones. By Project 05, you'll be assembling most of what you've learned in the course.

---

## Setting Up a Project Locally

All five projects follow the same local setup:

```bash
# 1. Navigate to the project directory
cd 14-Real-Projects/01-blog-platform

# 2. Install dependencies
npm install

# 3. Create a .env file for local development (never commit this)
cat > .env << 'EOF'
NODE_ENV=development
PORT=5000
MONGODB_URI=mongodb://localhost:27017/blog
AWS_REGION=us-east-1
S3_BUCKET=my-local-test-bucket
COGNITO_USER_POOL_ID=us-east-1_XXXXX
COGNITO_CLIENT_ID=XXXXX
EOF

# 4. Start with hot reload
npm run dev
```

For local AWS services (avoiding AWS costs during development):
- S3: Use LocalStack (`docker run -p 4566:4566 localstack/localstack`) or an actual S3 bucket in a dev account
- MongoDB: `docker run -p 27017:27017 mongo:7`
- PostgreSQL: `docker run -p 5432:5432 -e POSTGRES_PASSWORD=dev postgres:15`
- Redis: `docker run -p 6379:6379 redis:7`

---

## Building and Running with Docker

```bash
# Build the image
docker build -t mern-blog-platform .

# Run locally (passing AWS credentials via env for local testing only)
# In production: use ECS task role instead — never pass keys
docker run -p 5000:5000 \
  -e NODE_ENV=development \
  -e MONGODB_URI=mongodb://host.docker.internal:27017/blog \
  -e AWS_REGION=us-east-1 \
  mern-blog-platform

# Test the container is healthy
curl http://localhost:5000/api/health
```

---

## Deploying to AWS (Project 01 as Example)

### Step 1: Push to ECR

```bash
# Authenticate
aws ecr get-login-password --region us-east-1 | \
  docker login --username AWS --password-stdin $AWS_ACCOUNT_ID.dkr.ecr.us-east-1.amazonaws.com

# Tag with git SHA
IMAGE_TAG=$(git rev-parse --short HEAD)
docker tag mern-blog-platform:latest $ECR_REPO:$IMAGE_TAG
docker push $ECR_REPO:$IMAGE_TAG
echo "Pushed: $ECR_REPO:$IMAGE_TAG"
```

### Step 2: Store secrets

```bash
# Store MongoDB URI in Secrets Manager
aws secretsmanager create-secret \
  --name "production/blog-platform/mongodb" \
  --description "MongoDB Atlas connection string" \
  --secret-string '{"uri":"mongodb+srv://user:pass@cluster.mongodb.net/blog"}'
```

### Step 3: Deploy ECS task definition

```bash
# Register task definition with new image
aws ecs register-task-definition \
  --family blog-platform \
  --requires-compatibilities FARGATE \
  --network-mode awsvpc \
  --cpu 512 --memory 1024 \
  --execution-role-arn $EXECUTION_ROLE_ARN \
  --task-role-arn $TASK_ROLE_ARN \
  --container-definitions "[{
    \"name\": \"blog-platform\",
    \"image\": \"$ECR_REPO:$IMAGE_TAG\",
    \"portMappings\": [{\"containerPort\": 5000}],
    \"secrets\": [{\"name\": \"SECRET_NAME\", \"valueFrom\": \"$SECRET_ARN\"}],
    \"logConfiguration\": {
      \"logDriver\": \"awslogs\",
      \"options\": {
        \"awslogs-group\": \"/ecs/blog-platform\",
        \"awslogs-region\": \"us-east-1\",
        \"awslogs-stream-prefix\": \"ecs\"
      }
    },
    \"healthCheck\": {
      \"command\": [\"CMD-SHELL\", \"curl -f http://localhost:5000/api/health || exit 1\"],
      \"interval\": 30, \"timeout\": 5, \"retries\": 3
    }
  }]"

# Update service
aws ecs update-service \
  --cluster mern-cluster \
  --service blog-platform \
  --task-definition blog-platform \
  --force-new-deployment

aws ecs wait services-stable --cluster mern-cluster --services blog-platform
echo "Deployed!"
```

---

## Testing Each Project

### Project 01 — Blog Platform

```bash
BASE=https://api.example.com

# Create a post (requires Cognito access token)
curl -X POST $BASE/api/posts \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"title":"My First Post","content":"Hello **world**","tags":["aws","node"]}'

# Get presigned upload URL for cover image
curl -X POST $BASE/api/upload \
  -H "Authorization: Bearer $TOKEN" \
  -F "image=@cover.jpg"
```

### Project 02 — E-Commerce

```bash
# Add item to cart (DynamoDB)
curl -X POST $BASE/api/cart \
  -H "Authorization: Bearer $TOKEN" \
  -d '{"productId":"prod-123","quantity":2}'

# Place order (PostgreSQL transaction with stock lock)
curl -X POST $BASE/api/orders \
  -H "Authorization: Bearer $TOKEN" \
  -d '{"items":[{"productId":"prod-123","quantity":2}]}'
```

### Project 03 — Real-Time Chat

```javascript
// Test Socket.io connection
import { io } from 'socket.io-client';
const socket = io('https://api.example.com', {
  auth: { token: ACCESS_TOKEN }
});
socket.emit('join:room', 'general');
socket.emit('message:send', { content: 'Hello!', roomId: 'general' });
socket.on('message:received', msg => console.log('Received:', msg));
```

### Project 04 — File Sharing

```bash
# Step 1: Get presigned URL
PRESIGN=$(curl -X POST $BASE/api/files/presign \
  -H "Authorization: Bearer $TOKEN" \
  -d '{"fileName":"doc.pdf","fileType":"application/pdf","fileSize":102400}')

UPLOAD_URL=$(echo $PRESIGN | jq -r .uploadUrl)
FILE_ID=$(echo $PRESIGN | jq -r .fileId)

# Step 2: Upload directly to S3
curl -X PUT "$UPLOAD_URL" \
  -H "Content-Type: application/pdf" \
  --data-binary @doc.pdf

# Step 3: Confirm
curl -X POST $BASE/api/files/$FILE_ID/confirm \
  -H "Authorization: Bearer $TOKEN"
```

---

## Debugging Common Issues

**ECS task exits immediately:**
```bash
# Check stopped task reason
aws ecs describe-tasks --cluster mern-cluster \
  --tasks $(aws ecs list-tasks --cluster mern-cluster --desired-status STOPPED --query "taskArns[0]" --output text) \
  --query "tasks[0].containers[0].reason"
```

**Can't connect to RDS from ECS:**
- Verify ECS task is in private subnet (not public)
- Verify RDS security group allows TCP 5432 from app security group (not from 0.0.0.0/0)
- Verify task role has `secretsmanager:GetSecretValue` for the DB secret

**Presigned URL upload returns 403:**
- Check CORS config on S3 bucket allows the request origin
- Verify the presigned URL hasn't expired (use within the expiry window)
- Confirm the Content-Type in the PUT request matches what was passed to `PutObjectCommand`

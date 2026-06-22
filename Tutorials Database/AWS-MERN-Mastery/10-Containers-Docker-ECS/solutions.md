# Module 10: Containers, Docker & ECS — Solutions

## Exercise 1 Solution: Optimized Dockerfile

```dockerfile
FROM node:20-alpine AS deps
WORKDIR /app
COPY package*.json ./
RUN npm ci --only=production && npm cache clean --force

FROM node:20-alpine AS runner
WORKDIR /app
ENV NODE_ENV=production

RUN addgroup -g 1001 -S nodejs && adduser -S nodejs -u 1001

COPY --from=deps --chown=nodejs:nodejs /app/node_modules ./node_modules
COPY --chown=nodejs:nodejs src/ ./src/
COPY --chown=nodejs:nodejs package.json ./

USER nodejs
EXPOSE 5000
CMD ["node", "src/server.js"]
```

```bash
# Build and measure
docker build -t mern-api .
docker images mern-api --format "{{.Size}}"
# Should be ~150-200MB (alpine base + node_modules)

# Run with health check
docker run -d -p 5000:5000 \
  -e NODE_ENV=development \
  -e MONGODB_URI=mongodb://host.docker.internal:27017/mernapp \
  --name mern-test mern-api

# Wait for health check
docker inspect --format='{{.State.Health.Status}}' mern-test
# → healthy
```

## Exercise 5 Solution: Graceful Shutdown

```javascript
// src/server.js
import express from 'express';
import mongoose from 'mongoose';

const app = express();

const server = app.listen(5000, '0.0.0.0', () => {
  console.log('Server listening on port 5000');
});

// Track active connections for draining
const connections = new Set();
server.on('connection', (conn) => {
  connections.add(conn);
  conn.on('close', () => connections.delete(conn));
});

async function shutdown(signal) {
  console.log(`${signal} received — starting graceful shutdown`);

  // Stop accepting new TCP connections
  server.close(async () => {
    try {
      await mongoose.disconnect();
      console.log('MongoDB disconnected — graceful shutdown complete');
      process.exit(0);
    } catch (err) {
      console.error('Error during shutdown:', err);
      process.exit(1);
    }
  });

  // Close keep-alive connections so server.close() can complete
  for (const conn of connections) {
    conn.end();
  }

  // Safety timeout — ECS gives 30s by default
  setTimeout(() => {
    console.error('Shutdown timeout exceeded — forcing exit');
    process.exit(1);
  }, 25_000);
}

process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('SIGINT',  () => shutdown('SIGINT'));
```

## Exercise 7 Solution: Deployment Script

```bash
#!/bin/bash
# deploy.sh — build, push, deploy
set -e

CLUSTER="mern-production"
SERVICE="mern-api"
REGION="us-east-1"
ACCOUNT=$(aws sts get-caller-identity --query Account --output text)
REPO="${ACCOUNT}.dkr.ecr.${REGION}.amazonaws.com/mern-api"
SHA=$(git rev-parse --short HEAD)

echo "Building image..."
docker build -t mern-api:$SHA -t mern-api:latest .

echo "Pushing to ECR..."
aws ecr get-login-password --region $REGION | \
  docker login --username AWS --password-stdin "${ACCOUNT}.dkr.ecr.${REGION}.amazonaws.com"

docker tag mern-api:$SHA $REPO:$SHA
docker tag mern-api:$SHA $REPO:latest
docker push $REPO:$SHA
docker push $REPO:latest

echo "Updating ECS task definition..."
FAMILY=$(aws ecs describe-services --cluster $CLUSTER --services $SERVICE \
  --query 'services[0].taskDefinition' --output text | cut -d'/' -f2 | cut -d':' -f1)

OLD_DEF=$(aws ecs describe-task-definition --task-definition $FAMILY --output json)
NEW_DEF=$(echo $OLD_DEF | jq --arg IMAGE "$REPO:$SHA" \
  '.taskDefinition | .containerDefinitions[0].image = $IMAGE |
   del(.taskDefinitionArn, .revision, .status, .requiresAttributes,
       .placementConstraints, .compatibilities, .registeredAt, .registeredBy)')

NEW_ARN=$(aws ecs register-task-definition \
  --cli-input-json "$NEW_DEF" \
  --query 'taskDefinition.taskDefinitionArn' --output text)

echo "Deploying $NEW_ARN..."
aws ecs update-service \
  --cluster $CLUSTER \
  --service $SERVICE \
  --task-definition $NEW_ARN

echo "Waiting for deployment to stabilize..."
aws ecs wait services-stable --cluster $CLUSTER --services $SERVICE

echo "Deployment complete — running: $SHA"
```

## Troubleshooting

**Task keeps stopping with exit code 1:**
```bash
# Get stopped task details
aws ecs describe-tasks --cluster mern-production --tasks $TASK_ARN \
  --query 'tasks[0].containers[0].{reason: reason, exitCode: exitCode}'

# Check CloudWatch Logs for the error
aws logs tail /ecs/mern-api --start-time 5m
```

**"CannotPullContainerError: ECR access denied":**
- Task execution role is missing `AmazonECRReadOnly` policy
- Check: `aws iam list-attached-role-policies --role-name ecsTaskExecutionRole`

**Container exits with OOM (code 137):**
- Increase memory in task definition (512 → 1024 or 2048)
- Check memory usage: CloudWatch → ECS → MemoryUtilization metric

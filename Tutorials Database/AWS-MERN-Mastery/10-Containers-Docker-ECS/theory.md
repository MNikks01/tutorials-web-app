# Module 10: Containers — Docker & ECS Fargate — Theory

## Why Containers for MERN?

**The problem containers solve:**
```
"Works on my machine" → your Node.js app works locally but fails on EC2 
because of different Node.js versions, missing system packages, OS differences.

With Docker: package the app + its entire runtime environment into one image.
The same image runs identically everywhere.
```

**Containers vs VMs:**
```
VM: Full OS + kernel + app (GBs, minutes to start)
Container: Shares host OS kernel + just app libraries (MBs, seconds to start)
```

---

## Docker Fundamentals

### Key Concepts

**Dockerfile** — Recipe to build an image
**Image** — Snapshot of the app + runtime (like an AMI)
**Container** — Running instance of an image (like an EC2 instance)
**Registry** — Stores images (ECR = AWS's Docker Hub equivalent)

### Multi-Stage Dockerfile for Node.js

```dockerfile
# Stage 1: Build
FROM node:20-alpine AS builder
WORKDIR /app
COPY package*.json ./
RUN npm ci --only=production     # Install only production deps

# Stage 2: Runtime (smaller final image)
FROM node:20-alpine AS runtime
RUN addgroup -g 1001 -S nodejs && adduser -S nodejs -u 1001
WORKDIR /app
COPY --from=builder --chown=nodejs:nodejs /app/node_modules ./node_modules
COPY --chown=nodejs:nodejs . .
USER nodejs                       # Never run as root!
EXPOSE 3000
CMD ["node", "server.js"]
```

**Why multi-stage:** Final image doesn't include `devDependencies` or build tools. Reduces image from ~800MB to ~150MB.

---

## EC2 vs ECS vs Lambda — Decision Framework

```
                    Traffic Pattern
                         │
            Predictable  │  Unpredictable/Spiky
                 │       │       │
                 ▼       │       ▼
         ┌──────────┐   │  ┌──────────┐
         │          │   │  │          │
Need     │   EC2    │   │  │  Lambda  │
full OS? │ (bare    │   │  │(if <15min│
         │ metal)   │   │  │ per task)│
         └────┬─────┘   │  └──────────┘
              │         │
              │ No      │
              ▼         │
         ┌──────────┐   │
         │  ECS     │   │
         │ Fargate  │◀──┘
         │(containers│
         └──────────┘

ECS Fargate is the sweet spot for MERN APIs:
- Containers (consistent environments)
- No server management
- Pay per task (CPU/memory used)
- Auto-scaling built in
```

---

## Amazon ECR (Elastic Container Registry)

ECR is AWS's private Docker registry. Store your images securely within AWS.

```bash
# Build and push to ECR
aws ecr get-login-password --region us-east-1 | \
  docker login --username AWS --password-stdin \
  ACCOUNT_ID.dkr.ecr.us-east-1.amazonaws.com

docker build -t mern-api .
docker tag mern-api:latest ACCOUNT_ID.dkr.ecr.us-east-1.amazonaws.com/mern-api:latest
docker push ACCOUNT_ID.dkr.ecr.us-east-1.amazonaws.com/mern-api:latest
```

---

## ECS Key Concepts

**Cluster** — Group of compute resources (Fargate or EC2 launch type)
**Task Definition** — Blueprint for a container (image, CPU, memory, env vars, IAM role)
**Task** — Running instance of a Task Definition (like a Pod in Kubernetes)
**Service** — Keeps a desired number of Tasks running. Manages rolling deployments. Integrates with ALB.

**Fargate** = Serverless containers. No EC2 to manage. AWS handles the underlying compute. You define CPU and memory.

```
ECS Service: mern-api
  Desired count: 3 tasks
  Task Definition: mern-api:v2
    Container: mern-api
      Image: 123456.ecr.../mern-api:latest
      CPU: 0.5 vCPU
      Memory: 1 GB
      Port: 3000
      Secrets: from Secrets Manager
      IAM Task Role: mern-api-task-role
  Load Balancer: ALB target group
  Auto Scaling: 2-10 tasks based on CPU
```

---

## Zero-Downtime Deployments with ECS

ECS handles rolling deployments automatically:

1. New Task Definition registered with new image tag
2. ECS starts new tasks with new version
3. Waits for tasks to pass health checks
4. Gradually stops old tasks
5. Zero dropped requests (if configured correctly)

**Key settings:**
- `minimumHealthyPercent: 100` — never reduce below 100% capacity
- `maximumPercent: 200` — allow double tasks during deployment
- ALB health check path: `/health`
- Deregistration delay: 30 seconds (drains connections from old tasks)

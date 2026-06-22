# Module 19 — Docker in AWS

## Folder Structure

```
module-19-docker-in-aws/
├── README.md
└── labs/
    ├── lab-01-beginner.md
    ├── lab-02-intermediate.md
    └── lab-03-advanced.md
```

---

## 1. Introduction

This module covers deploying Docker containers on AWS: ECR (recap), ECS with Fargate (serverless containers), ECS with EC2 (self-managed instances), and how these compare — preparing for Module 20's Kubernetes/EKS coverage.

---

## 2. Why This Topic Exists

You've built and pushed images (Module 10/18) — now what runs them in production? AWS offers multiple container compute options with different trade-offs in cost, control, and operational overhead.

---

## 3. Problem It Solves

- "I have an image in ECR — how do I run it reliably, with auto-restart, load balancing, and scaling?"
- "Do I manage EC2 instances myself, or let AWS handle it?"
- "How do I configure logging, secrets, and networking for containers running in AWS?"

---

## 4. AWS Container Compute Options — Architecture

```mermaid
graph TB
    subgraph "ECS with Fargate (serverless)"
        FargateTask[Task: your container]
        AWS_Infra[AWS-managed compute - no EC2 to manage]
        FargateTask --> AWS_Infra
    end

    subgraph "ECS with EC2"
        EC2[EC2 Instances - you manage]
        ECSAgent[ECS Agent on each instance]
        Task1[Task] --> ECSAgent
        Task2[Task] --> ECSAgent
        ECSAgent --> EC2
    end

    subgraph "EKS (Module 20)"
        K8s[Kubernetes control plane]
        Nodes[Worker nodes]
    end
```

| Option | You Manage | Best For |
|---|---|---|
| **ECS + Fargate** | Nothing below the container | Most teams; simplest; pay per task resource |
| **ECS + EC2** | EC2 instances (patching, scaling) | Cost optimization at scale, GPU workloads, more control |
| **EKS** | Kubernetes resources (Module 20) | Teams standardizing on Kubernetes, multi-cloud portability |

---

## 5. ECS Core Concepts

```mermaid
graph LR
    Cluster[ECS Cluster] --> Service[ECS Service]
    Service -->|maintains desired count| Task1[Task]
    Service --> Task2[Task]
    Task1 --> Container1[Container - from Task Definition]
    TaskDef[Task Definition - JSON: image, CPU/memory, env, ports] -.defines.-> Task1
    ALB[Application Load Balancer] --> Service
```

- **Task Definition**: JSON blueprint — image URI, CPU/memory, environment variables, port mappings, logging config (this is your "what to run")
- **Task**: a running instance of a task definition (like a `docker run`)
- **Service**: maintains a desired number of tasks, integrates with load balancers, handles rolling deployments
- **Cluster**: logical grouping of services/tasks (and EC2 instances, if not using Fargate)

---

## 6. Task Definition Example

```json
{
  "family": "mern-api",
  "networkMode": "awsvpc",
  "requiresCompatibilities": ["FARGATE"],
  "cpu": "256",
  "memory": "512",
  "executionRoleArn": "arn:aws:iam::123456789012:role/ecsTaskExecutionRole",
  "taskRoleArn": "arn:aws:iam::123456789012:role/mernApiTaskRole",
  "containerDefinitions": [
    {
      "name": "api",
      "image": "123456789012.dkr.ecr.us-east-1.amazonaws.com/mern-api:abc1234",
      "portMappings": [{ "containerPort": 3000, "protocol": "tcp" }],
      "environment": [
        { "name": "MONGO_HOST", "value": "mongo.internal" },
        { "name": "NODE_ENV", "value": "production" }
      ],
      "secrets": [
        {
          "name": "MONGO_ROOT_PASSWORD",
          "valueFrom": "arn:aws:secretsmanager:us-east-1:123456789012:secret:mongo-password"
        }
      ],
      "logConfiguration": {
        "logDriver": "awslogs",
        "options": {
          "awslogs-group": "/ecs/mern-api",
          "awslogs-region": "us-east-1",
          "awslogs-stream-prefix": "api"
        }
      },
      "healthCheck": {
        "command": ["CMD-SHELL", "wget -qO- http://localhost:3000/health || exit 1"],
        "interval": 30,
        "timeout": 5,
        "retries": 3
      }
    }
  ]
}
```

**Key mappings to concepts you know:**

| Compose concept | ECS Task Definition equivalent |
|---|---|
| `image:` | `containerDefinitions[].image` |
| `environment:` | `containerDefinitions[].environment` |
| `secrets:` (Module 09/13) | `containerDefinitions[].secrets` (from Secrets Manager / SSM Parameter Store) |
| `healthcheck:` | `containerDefinitions[].healthCheck` |
| `logging:` (Module 14) | `containerDefinitions[].logConfiguration` (`awslogs` driver) |
| `mem_limit`/`cpus` | task-level `cpu`/`memory` |

---

## 7. Networking — `awsvpc` Mode

With `awsvpc` network mode (required for Fargate), each task gets its own ENI (network interface) with its own private IP — similar conceptually to each task being on its own "container" with Docker's bridge networking, but at the VPC level.

```mermaid
graph TB
    ALB[Application Load Balancer<br/>public subnet] --> TG[Target Group]
    TG --> Task1["Task ENI<br/>10.0.1.5:3000"]
    TG --> Task2["Task ENI<br/>10.0.1.6:3000"]
    Task1 -.->|security group rules| RDS[(RDS / DocumentDB<br/>private subnet)]
```

- Public subnets: ALB
- Private subnets: ECS tasks, databases (RDS/DocumentDB) — same "no published DB ports" principle from Module 08/13, expressed via security groups

---

## 8. Deploying — CLI Walkthrough

```bash
# 1. Register a task definition
aws ecs register-task-definition --cli-input-json file://task-def.json

# 2. Create/update a service
aws ecs create-service \
  --cluster my-cluster \
  --service-name mern-api \
  --task-definition mern-api \
  --desired-count 2 \
  --launch-type FARGATE \
  --network-configuration "awsvpcConfiguration={subnets=[subnet-abc],securityGroups=[sg-xyz],assignPublicIp=DISABLED}" \
  --load-balancers "targetGroupArn=arn:...,containerName=api,containerPort=3000"

# 3. Update service with a new image (rolling deployment)
aws ecs update-service --cluster my-cluster --service mern-api --force-new-deployment
```

---

## 9. Real-World Use Cases

- A startup runs their entire MERN stack (Module 13) as 2-3 ECS Fargate services (client/api) behind an ALB, with DocumentDB (MongoDB-compatible) and ElastiCache (Redis) as managed services — zero EC2 management
- ECS rolling deployments (`update-service --force-new-deployment`) provide zero-downtime deploys when combined with health checks and `minimumHealthyPercent`/`maximumPercent` settings

---

## 10. Production Use Cases

- **Auto Scaling**: ECS Service Auto Scaling adjusts `desired-count` based on CloudWatch metrics (CPU, memory, request count)
- **Blue/green deployments**: AWS CodeDeploy + ECS for traffic-shifting deployments with automatic rollback on alarms
- **Secrets**: AWS Secrets Manager / SSM Parameter Store referenced directly in task definitions — never baked into images (Module 15)

---

## 11. Common Mistakes

1. Using `bridge` network mode on Fargate (not supported — Fargate requires `awsvpc`)
2. Forgetting `executionRoleArn` (needed to pull from ECR and write logs) vs `taskRoleArn` (the application's own AWS permissions) — these are different roles with different purposes
3. Not setting CPU/memory at the container level when needed for multi-container tasks (sidecars)
4. Hardcoding secrets in `environment` instead of using `secrets` (Secrets Manager/SSM)
5. Forgetting `awslogs-group` must exist (or `awslogs-create-group: true`) before tasks can start

---

## 12. Best Practices

- Use Fargate unless you have a specific reason for EC2 (cost at scale, GPU, specific kernel features)
- Reference the same Module 12-15 production Dockerfile patterns — ECS just runs the same images
- Use `awslogs` driver pointing to CloudWatch Logs (Module 14 concepts apply directly)
- Separate `executionRoleArn` (pull image, write logs) from `taskRoleArn` (app's AWS API permissions) — least privilege
- Private subnets for tasks/databases, public only for load balancers

---

## 13. Security Considerations

- Task role permissions should follow least privilege — an API task that only reads from S3 shouldn't have `s3:*`
- Security groups should mirror the Module 08/13 network isolation: ALB security group allows inbound 443 from internet; task security group allows inbound only from ALB security group; database security group allows inbound only from task security group
- Enable ECR image scanning (Module 10) and consider blocking deployment of images with unresolved CRITICAL findings via CI gates (Module 18)

---

## 14. Hands-On Labs

- [`labs/lab-01-beginner.md`](./labs/lab-01-beginner.md) — Push an image to ECR and run it as a single ECS Fargate task (no load balancer)
- [`labs/lab-02-intermediate.md`](./labs/lab-02-intermediate.md) — Create an ECS service with an ALB, deploy the Module 13 API
- [`labs/lab-03-advanced.md`](./labs/lab-03-advanced.md) — Rolling deployment, secrets via Secrets Manager, CloudWatch Logs verification

---

## Assignments

1. Write a task definition JSON for the Module 13 `api` service, mapping every Compose `environment`/`secrets`/`healthcheck` field to its ECS equivalent.
2. Diagram (Mermaid) the full AWS architecture for deploying the Module 13 MERN stack: ALB, ECS services for client/api, DocumentDB, ElastiCache, security groups, subnets.
3. Explain the difference between `executionRoleArn` and `taskRoleArn` with a concrete example of a permission that belongs to each.
4. Research and summarize ECS Service Auto Scaling: what metrics can trigger scaling, and what are reasonable thresholds for a typical API service?

---

## Interview Questions

**Q1: What's the difference between ECS with Fargate and ECS with EC2 launch type?**
> With EC2 launch type, you provision and manage EC2 instances that run the ECS agent; ECS schedules tasks onto these instances, and you're responsible for instance patching, scaling the instance fleet, and bin-packing efficiency. With Fargate, AWS manages the underlying compute entirely — you specify CPU/memory per task and AWS provisions exactly that, charging per task-second. Fargate trades some cost efficiency (at scale) and control (no SSH access to underlying hosts) for zero infrastructure management.

**Q2: How do Docker Compose's `environment`, `secrets`, and `healthcheck` map to an ECS task definition?**
> `environment` maps directly to `containerDefinitions[].environment` (key-value pairs, plaintext). `secrets` (Docker secrets, file-based) maps to `containerDefinitions[].secrets`, which references AWS Secrets Manager or SSM Parameter Store ARNs — ECS injects these as environment variables at container start, fetched securely rather than baked in. `healthcheck` maps to `containerDefinitions[].healthCheck` with the same `command`/`interval`/`timeout`/`retries` structure.

**Q3: Why does Fargate require `awsvpc` network mode, and what does that mean for security group configuration?**
> `awsvpc` mode gives each task its own elastic network interface (ENI) with its own private IP address in the VPC, rather than sharing the host's network namespace (as `bridge` mode would on EC2). This means security groups are applied per-task (via the ENI), not per-instance — you can have fine-grained, task-specific network rules, similar in spirit to per-container network policies, without needing a host-level Docker network configuration.

**Q4: A new image is pushed to ECR. How do you get an ECS service running it without downtime?**
> Register a new task definition revision referencing the new image (or the same task definition family with an updated image tag/digest), then call `aws ecs update-service --force-new-deployment` (or update the service to point at the new task definition revision). ECS performs a rolling deployment per the service's `deploymentConfiguration` (`minimumHealthyPercent`/`maximumPercent`), starting new tasks, waiting for them to pass health checks, then draining and stopping old tasks — analogous to Kubernetes rolling updates (Module 20).

**Q5: Why is the distinction between `executionRoleArn` and `taskRoleArn` important for security?**
> `executionRoleArn` is used by the ECS agent itself — to pull the container image from ECR and write logs to CloudWatch. `taskRoleArn` is assumed by the application code running INSIDE the container — e.g., permissions to read from a specific S3 bucket or DynamoDB table. Conflating them (e.g., giving the execution role broad app permissions) violates least privilege: anything that can manage the task's lifecycle would also have the application's data access permissions, expanding blast radius if either is compromised.

---

## Advanced Concepts

- **App Mesh / Service Connect**: service mesh capabilities for ECS, providing service discovery and traffic management similar to Kubernetes service mesh patterns
- **Capacity Providers**: mix Fargate, Fargate Spot, and EC2 within a single cluster, with ECS choosing placement based on cost/availability strategy
- **ECS Exec**: `aws ecs execute-command` — `docker exec`-equivalent for debugging running Fargate tasks (Module 17 concepts applied to ECS)

---

## Summary

- ECS Task Definitions are the AWS equivalent of a Compose service definition — same concepts (image, env, secrets, healthcheck, logging), different syntax
- Fargate removes server management entirely; EC2 launch type trades management overhead for cost control
- `awsvpc` networking gives each task its own ENI/IP, enabling per-task security groups
- Production patterns (private subnets for tasks/DBs, ALB in public subnets, Secrets Manager for secrets) directly extend Module 08/13/15 principles to AWS

**Next:** [Module 20 — Docker and Kubernetes](../module-20-docker-and-kubernetes/README.md) — why Kubernetes exists and how these concepts map to K8s resources.

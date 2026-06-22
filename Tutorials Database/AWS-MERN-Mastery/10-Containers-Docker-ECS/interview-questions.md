# Module 10: Containers — Interview Questions

## Beginner

**Q1: What's the difference between a Docker image and a container?**

Image = read-only template (like an AMI). Container = running instance of an image (like an EC2 instance). Many containers can run from the same image.

**Q2: What is ECS Fargate and why would you use it over EC2?**

Fargate is serverless containers — you define CPU/memory, AWS runs the underlying compute. Use it when you want containers without managing EC2 instances (patching, capacity planning). Trade-off: slightly higher cost per compute unit vs EC2, but zero ops overhead.

**Q3: What's the difference between Task Execution Role and Task Role in ECS?**

- **Task Execution Role** — used by the ECS *agent* (not your code). Needs: pull ECR images, write CloudWatch logs, read Secrets Manager for secret injection.
- **Task Role** — used by your *application code*. Needs: S3, DynamoDB, SES — whatever your app calls. This is like the EC2 Instance Profile.

Common mistake: giving app permissions to the Execution Role. They're separate concerns.

---

## Intermediate

**Q4: How does ECS achieve zero-downtime deployments?**

With rolling deployment + ALB:
1. New task definition registered (new Docker image tag)
2. ECS starts new tasks — ALB adds them to target group
3. ECS waits for health checks to pass (your `/health` endpoint must return 200)
4. ECS stops old tasks — ALB deregisters them first (waits `deregistration_delay` seconds)

Key settings:
- `minimumHealthyPercent: 100` — never below current capacity
- `maximumPercent: 200` — allows double tasks during rollout
- `deployment_circuit_breaker.rollback: true` — auto-rolls back if health checks fail

**Q5: Your ECS service keeps failing to start. How do you debug it?**

Systematic approach:
```bash
# 1. Check service events (most recent failures)
aws ecs describe-services --cluster mern-cluster --services mern-api \
  --query 'services[0].events[:5]'

# 2. Find the stopped task
aws ecs list-tasks --cluster mern-cluster --service-name mern-api \
  --desired-status STOPPED

# 3. Get stop reason
aws ecs describe-tasks --cluster mern-cluster \
  --tasks arn:aws:ecs:...:task/abc123 \
  --query 'tasks[0].{stopCode:stopCode,stoppedReason:stoppedReason,containers:containers[*].{name:name,reason:lastStatus,exitCode:exitCode}}'

# 4. Check CloudWatch logs
aws logs get-log-events \
  --log-group-name /ecs/mern-api \
  --log-stream-name ecs/mern-api/abc123 \
  --limit 50
```

Common culprits: container health check failing (wrong port/path), secret not found in Secrets Manager, ECR image tag doesn't exist, out-of-memory (increase task memory), missing env var causing app crash.

**Q6: Why use multi-stage Docker builds?**

Single stage: your final image includes ALL of npm install output including devDependencies, test files, TypeScript compiler — ~800MB.

Multi-stage:
- Stage 1 (deps): `npm ci --only=production` → only production node_modules
- Stage 2 (runtime): copy only node_modules + source → ~150MB

Smaller image = faster ECR pull = faster cold start in ECS = cheaper storage.

**Q7: How do you pass secrets to ECS containers securely?**

Don't use environment variables in the task definition directly (visible in AWS Console, logs). Instead:

```json
"secrets": [
  {
    "name": "MONGODB_URI",
    "valueFrom": "arn:aws:secretsmanager:us-east-1:123456:secret:myapp/prod/mongodb:uri::"
  }
]
```

ECS fetches from Secrets Manager at container start, injects as env var. The secret value is never stored in the task definition. The Task Execution Role needs `secretsmanager:GetSecretValue`.

---

## Advanced

**Q8: How does ECS auto-scaling work and what metrics do you scale on?**

ECS uses Application Auto Scaling:
- **Target tracking** (recommended): maintain CPU at 70% — ECS adds/removes tasks automatically
- **Step scaling**: scale +2 tasks when CPU > 80%, -1 task when CPU < 30%
- **Scheduled scaling**: scale up to 10 tasks at 9am, back to 2 at 6pm

For MERN APIs: CPU is usually the right metric (compute-bound). If your API is I/O-bound (lots of DB waits), CPU will stay low even under load — consider custom metrics like request count from ALB (`RequestCountPerTarget`).

```hcl
resource "aws_appautoscaling_policy" "request_count" {
  # Scale when more than 100 requests per task per minute
  target_tracking_scaling_policy_configuration {
    customized_metric_specification {
      metric_name = "RequestCountPerTarget"
      namespace   = "AWS/ApplicationELB"
      statistic   = "Sum"
    }
    target_value = 100
  }
}
```

**Q9: Explain the difference between ECR image vulnerability scanning and what to do when vulnerabilities are found**

ECR has two scanning modes:
- **Basic** (`scan_on_push = true`): Uses open-source Clair, scans on push only
- **Enhanced** (Inspector): Continuous scanning, Lambda-level scanning, OS + package-level

When you find critical vulnerabilities:
1. Check if it's in your code or a base image layer
2. If base image: `docker pull node:20-alpine` (get latest patch), rebuild, push new tag
3. If in your code's dependencies: `npm audit fix` → rebuild → push
4. Update the ECS service to pull the new image: `aws ecs update-service --force-new-deployment`

Don't ignore HIGH/CRITICAL findings — attackers specifically target container images.

**Q10: How would you do a blue/green deployment with ECS?**

Two patterns:

**1. CodeDeploy Blue/Green (production-grade):**
- ECS + CodeDeploy creates two target groups (blue = old, green = new)
- Deploys new version to green target group
- Shifts traffic gradually: 10% → 50% → 100%
- Old tasks kept alive during cutover for instant rollback
- Rollback in seconds by shifting traffic back to blue

**2. Manual Blue/Green with two ECS services:**
- `mern-api-blue` service (current production)
- Deploy new version to `mern-api-green` service
- Switch ALB listener to green target group
- Keep blue running for 30 min, then scale down

CodeDeploy approach is automated and production-standard. Overkill for most startups — rolling deployments with circuit breaker are usually sufficient.

---

## Common Trick Questions

**"Can ECS Fargate access the internet?"**
Yes, but only if: (a) `assign_public_ip = true` in a public subnet, OR (b) task is in a private subnet with a NAT Gateway. Tasks in private subnets with no NAT have no internet access (use VPC endpoints for AWS services).

**"My container works locally but fails in ECS. Why?"**
Top causes: (1) Missing env vars — ECS secrets/env config doesn't match local `.env`. (2) Port mismatch — app binds to `localhost` not `0.0.0.0`. (3) Architecture mismatch — built on M1 Mac (arm64), ECS expects x86 (add `--platform linux/amd64` to build). (4) Memory limit — ECS tasks have hard limits, local doesn't.

**"What does `target_type = 'ip'` mean in the ALB target group?"**
Fargate tasks don't run on fixed EC2 instances. Each task gets its own IP in the VPC. The ALB targets the task's IP directly (`ip` mode) instead of an EC2 instance (`instance` mode). This requires `awsvpc` network mode in the task definition.

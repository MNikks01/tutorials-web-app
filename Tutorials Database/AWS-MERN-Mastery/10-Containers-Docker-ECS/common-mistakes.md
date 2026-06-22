# Module 10: Containers, Docker & ECS — Common Mistakes

## 1. Running Container as Root

**Mistake:**
```dockerfile
FROM node:20
WORKDIR /app
COPY . .
CMD ["node", "src/server.js"]
# Runs as root by default
```

**Risk:** If there's a code execution vulnerability, the attacker has root inside the container. On misconfigured hosts, this can escalate to the host OS.

**Fix:**
```dockerfile
RUN addgroup -g 1001 -S nodejs && adduser -S nodejs -u 1001
COPY --chown=nodejs:nodejs . .
USER nodejs  # ✅ Non-root
```

---

## 2. Not Handling SIGTERM — Tasks Killed Mid-Request

**Mistake:** Express app ignores SIGTERM. When ECS stops a task (deploy, scale-in), it sends SIGTERM then waits 30s, then SIGKILL. If the app doesn't close gracefully, in-flight requests are dropped.

**Fix:** Add `process.on('SIGTERM', ...)` shutdown handler. Call `server.close()` to stop accepting new connections, then disconnect MongoDB, then `process.exit(0)`. See `nodejs-examples.md` for the full pattern.

---

## 3. Baking Secrets into the Docker Image

**Mistake:**
```dockerfile
ENV MONGODB_URI="mongodb+srv://user:password@cluster.mongodb.net/db"
```

**Problem:** The URI with credentials is visible in `docker history`, ECR image layers, and any system that can pull the image.

**Fix:** Use Secrets Manager. Pass `SECRET_NAME` as env var. App fetches the secret at runtime. Image contains no credentials.

---

## 4. Using `latest` Tag in Production

**Mistake:** Task definition uses `image: myapp:latest`. After a failed deploy, rolling back means pushing a new image and waiting for ECR to serve the right `latest`.

**Fix:** Tag images with the git commit SHA: `myapp:abc1234`. Task definition references the exact SHA. Rollback = update task definition to previous SHA.

---

## 5. Setting `healthCheckGracePeriod` Too Low

**Mistake:** Default grace period (0s) or a low value (5s). ECS starts health checking the container immediately. Node.js + MongoDB connect takes 10-15s. Health checks fail → ECS repeatedly kills the "unhealthy" container → service never starts.

**Fix:** Set `healthCheckGracePeriodSeconds = 60`. Also verify the health check endpoint (`/api/health`) doesn't require auth.

---

## 6. Not Configuring Deployment Circuit Breaker

**Mistake:** Bad image deployed. Tasks keep failing health checks. ECS keeps trying to deploy more tasks. Service is stuck in a bad state for minutes until a human intervenes.

**Fix:**
```hcl
deployment_circuit_breaker {
  enable   = true
  rollback = true  # Automatically rollback to previous task definition
}
```

---

## 7. Missing `context.callbackWaitsForEmptyEventLoop` (Lambda only, not ECS)

Not applicable for ECS — but often confused. ECS containers run continuously (like a normal server), not in the Lambda request/response model. Don't apply Lambda-specific patterns to ECS containers.

---

## 8. Task Role vs Execution Role Confusion

**Execution Role** (`ecsTaskExecutionRole`): Used by ECS control plane to:
- Pull the image from ECR
- Write logs to CloudWatch
- Fetch secrets from Secrets Manager for env var injection

**Task Role** (your custom role): Used by your application code to:
- Call AWS APIs (S3, DynamoDB, SES, etc.)
- IAM role assumed by the container at runtime

**Mistake:** Putting application permissions on the execution role, or forgetting the task role entirely (app can't call AWS APIs).

**Fix:** Separate roles. Execution role has `AmazonECRReadOnly + CloudWatchLogsFullAccess`. Task role has the minimum permissions your app actually needs.

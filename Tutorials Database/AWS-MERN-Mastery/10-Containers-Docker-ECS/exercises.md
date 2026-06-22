# Module 10: Containers, Docker & ECS — Exercises

## Exercise 1: Containerize Your Express API

1. Write a Dockerfile for your Express app using the multi-stage build pattern from `nodejs-examples.md`
2. Build the image locally: `docker build -t mern-api .`
3. Run it: `docker run -p 5000:5000 -e NODE_ENV=development mern-api`
4. Test: `curl http://localhost:5000/api/health`
5. Check the image size: `docker images mern-api`

Optimize: ensure the final image is under 250MB. Tips: use `node:20-alpine`, copy only `--only=production` deps, delete the npm cache.

---

## Exercise 2: Docker Compose Full Stack

Using `docker-compose.yml` from `nodejs-examples.md`:
1. Add a MongoDB service
2. Add environment variables for the API pointing to the Mongo service
3. Run `docker-compose up`
4. Verify the API can reach MongoDB: `docker-compose logs api | grep MongoDB`
5. Add mongo-express for a DB admin UI on port 8081

---

## Exercise 3: Push to ECR

1. Create an ECR repository named `mern-api`
2. Authenticate Docker to ECR using the CLI command from `aws-cli-examples.md`
3. Tag your image with the ECR URI
4. Push the image
5. Verify in the AWS console: ECR → Repositories → mern-api → Images
6. Check the image scan results

---

## Exercise 4: Deploy to ECS Fargate

Using the AWS Console:
1. Create an ECS cluster (Fargate)
2. Register a task definition for `mern-api` (512 CPU, 1024 memory)
3. Create a service (desired count: 1, your private subnet)
4. Connect to CloudWatch Logs and verify your container logs appear
5. Use `aws ecs execute-command` to exec into the running container

---

## Exercise 5: Implement Graceful Shutdown

Add graceful shutdown handling to your Express server:
1. Listen for `SIGTERM` (ECS sends this when stopping a task)
2. Stop accepting new requests
3. Drain in-flight requests
4. Disconnect MongoDB
5. Exit with code 0

Test by running `docker stop <container>` and observing the logs — it should log "Graceful shutdown complete" before exiting.

---

## Exercise 6: Configure Auto Scaling

1. Set up ECS Service Auto Scaling with target CPU at 70%
2. Simulate load using `ab` (Apache Bench) or `k6`
3. Watch ECS add tasks in response
4. Set minimum 2 tasks (for HA) and maximum 10

```bash
# Install Apache Bench
brew install httpd

# Send 1000 requests, 50 concurrent
ab -n 1000 -c 50 https://your-alb-url/api/health
```

---

## Exercise 7: Rolling Deployment

1. Make a visible change to your API (e.g., add `"version": "2.0"` to the health endpoint)
2. Build and push the new image with a git SHA tag
3. Update the ECS task definition with the new image
4. Run `aws ecs update-service --force-new-deployment`
5. Watch the rolling deployment: old tasks drain while new tasks come up
6. Verify the new version is live without downtime

# Module 11: DevOps & CI/CD — Interview Questions

## Beginner

**Q1: What's the difference between CI and CD?**

CI (Continuous Integration) — automatically test and build code on every push. Goal: catch bugs before merge.

CD (Continuous Delivery/Deployment) — automatically deploy to an environment after CI passes. Delivery = deploys to staging, humans approve prod. Deployment = fully automated including prod.

**Q2: Why use OIDC for AWS authentication in GitHub Actions instead of access keys?**

Access keys are long-lived credentials — if they leak (logs, PR diff, forked repo), the attacker has access until you manually rotate. OIDC issues temporary credentials (15 min–1 hour) based on GitHub's identity proof. Nothing to leak, nothing to rotate. AWS verifies the GitHub token cryptographically.

**Q3: What is a `buildspec.yml` used for?**

It's the build specification file for AWS CodeBuild — defines commands to run in each phase (install, pre_build, build, post_build) and what artifacts to produce. Similar to `Dockerfile` but for the build process itself, not the runtime container.

---

## Intermediate

**Q4: Your CI pipeline passes but the deployment fails. How do you debug?**

```bash
# 1. Check ECS service events
aws ecs describe-services --cluster mern-cluster --services mern-api \
  --query 'services[0].events[:5]'

# 2. Check if image was actually pushed
aws ecr describe-images --repository-name mern-api \
  --query 'imageDetails[?imageTags!=`null`]|[0:3].[imageTags,imagePushedAt]'

# 3. Check CodePipeline stage status
aws codepipeline get-pipeline-state --name mern-pipeline

# 4. Check task stopped reason
aws ecs list-tasks --cluster mern-cluster --desired-status STOPPED
aws ecs describe-tasks --cluster mern-cluster --tasks TASK_ARN \
  --query 'tasks[0].stoppedReason'
```

Most common: image tag mismatch (pipeline pushed `abc123` but task def still says `latest`), missing secret in Secrets Manager, health check failing on new container.

**Q5: How do you handle database migrations in a CI/CD pipeline?**

Three approaches, ordered by safety:

1. **Expand-contract pattern (safest):** Write migrations that are backward compatible. Deploy code first, migration second. Old and new code both work with either schema version.

2. **Migration as a one-off ECS task:**
```yaml
- name: Run migrations
  run: |
    aws ecs run-task \
      --cluster mern-cluster \
      --task-definition mern-migrate \
      --launch-type FARGATE \
      --network-configuration "awsvpcConfiguration={subnets=[$SUBNET_ID],securityGroups=[$SG_ID]}" \
      --overrides '{"containerOverrides":[{"name":"mern-api","command":["node","migrate.js"]}]}'
    # Wait for task to complete before deploying
```

3. **Build-time migration (risky):** Run migration in CodeBuild pre-deploy step. Risky — if deploy fails, migration already ran.

**Q6: What is the difference between `github.sha` and `github.ref_name` for Docker image tags?**

`github.sha` = commit hash (e.g., `a1b2c3d4`) — unique, immutable, reproducible. Best for image tags because you can always trace exactly which commit is running in production.

`github.ref_name` = branch/tag name (e.g., `main`, `v1.2.0`) — mutable. If you push twice to main, both use `main` tag. Second push overwrites first. Fine as an alias but not as a primary tag.

Best practice: tag with both: `mern-api:a1b2c3d4` (specific) and `mern-api:latest` (convenience).

---

## Advanced

**Q7: How would you implement a staging environment with separate deployment from production?**

```yaml
# deploy.yml — two separate deployment jobs

deploy-staging:
  needs: build
  if: github.ref == 'refs/heads/main'
  environment: staging
  steps:
    - uses: aws-actions/amazon-ecs-deploy-task-definition@v1
      with:
        cluster: mern-staging-cluster
        service: mern-api-staging

deploy-production:
  needs: deploy-staging  # Only after staging succeeds
  if: github.ref == 'refs/heads/main'
  environment: production  # Requires manual approval in GitHub repo settings
  steps:
    - uses: aws-actions/amazon-ecs-deploy-task-definition@v1
      with:
        cluster: mern-production-cluster
        service: mern-api-production
```

In GitHub repo settings → Environments → production → add "Required reviewers" — GitHub will pause the pipeline and wait for a human to approve before deploying to production.

**Q8: How do you roll back a bad deployment?**

Multiple options:

**ECS circuit breaker (automatic):**
If new tasks fail health checks, ECS auto-rolls back to previous task definition. Zero intervention needed. Best for crashes.

**Manual rollback via previous task definition:**
```bash
# List recent task definitions
aws ecs list-task-definitions --family-prefix mern-api --sort DESC --max-items 5

# Update service to previous version
aws ecs update-service \
  --cluster mern-cluster \
  --service mern-api \
  --task-definition mern-api:47  # Previous revision
```

**GitHub Actions rollback workflow:**
```yaml
on:
  workflow_dispatch:
    inputs:
      image_tag:
        description: 'Docker image tag to roll back to'
        required: true
```
Trigger manually with a specific image tag to deploy a known-good version.

**Q9: What is a monorepo CI/CD challenge and how do you solve it?**

In a monorepo with `/frontend` and `/backend`, you don't want to redeploy the backend when only frontend changes.

Solution — path filtering:
```yaml
on:
  push:
    branches: [main]
    paths:
      - 'backend/**'  # Only trigger when backend changes

jobs:
  build-backend:
    if: contains(github.event.commits[0].modified, 'backend/')
```

Or use tools like `dorny/paths-filter` Action:
```yaml
- uses: dorny/paths-filter@v3
  id: changes
  with:
    filters: |
      backend:
        - 'backend/**'
      frontend:
        - 'frontend/**'

- name: Deploy backend
  if: steps.changes.outputs.backend == 'true'
  run: # backend deploy
```

---

## Practical Trick

**"Add a nightly security scan to your pipeline"**

```yaml
# .github/workflows/security-scan.yml
on:
  schedule:
    - cron: '0 2 * * *'  # 2 AM UTC daily

jobs:
  scan:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - name: Dependency audit
        run: npm audit --audit-level=high
      - name: Container scan
        uses: aquasecurity/trivy-action@master
        with:
          image-ref: ${{ env.ECR_REPO }}:latest
          severity: CRITICAL
          exit-code: '1'  # Fail on critical
```

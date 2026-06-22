# Module 11: DevOps & CI/CD — Common Mistakes

## 1. Storing AWS Access Keys in GitHub Secrets

**Mistake:** Adding `AWS_ACCESS_KEY_ID` and `AWS_SECRET_ACCESS_KEY` as GitHub repository secrets.

**Problems:**
- Long-lived credentials — if GitHub is breached or the secret is logged, keys are exposed permanently
- No audit trail for which workflow assumed which role
- Requires manual rotation

**Fix:** Use OIDC (OpenID Connect). GitHub gets a short-lived JWT that AWS trusts. No keys stored anywhere. Credentials expire in 15 minutes.

---

## 2. Deploying on Every Commit (No Test Gate)

**Mistake:**
```yaml
on: [push]
jobs:
  deploy:
    steps:
      - docker build
      - aws ecs update-service  # No test step before this
```

**Problem:** Broken code goes straight to production.

**Fix:**
```yaml
jobs:
  test:
    steps:
      - npm ci && npm test    # Must pass
  deploy:
    needs: test               # Only runs if test passes
    if: github.ref == 'refs/heads/main'
```

---

## 3. Using `latest` Tag for Deployment

**Mistake:** Task definition uses `image: myrepo/mern-api:latest`.

**Problem:** Cannot reliably roll back. `latest` always points to the newest push. Rollback means re-deploying and waiting for a new push.

**Fix:** Tag with git SHA:
```yaml
IMAGE_TAG: ${{ github.sha }}
# Results in: myrepo/mern-api:abc1234f
```
ECS task definition references the exact SHA → rollback = point to old SHA.

---

## 4. Not Waiting for Deployment Stability

**Mistake:**
```yaml
- run: aws ecs update-service --cluster X --service Y --force-new-deployment
# Workflow ends immediately — deployment may still be in progress or failing
```

**Problem:** CI shows "success" but ECS may still be deploying or rolling back due to health check failures.

**Fix:** Use `wait-for-service-stability: true` in the ECS deploy action, or:
```bash
aws ecs wait services-stable --cluster X --services Y
```

---

## 5. Missing `permissions: id-token: write` for OIDC

**Mistake:** Workflow uses OIDC but doesn't declare the required permission.

```yaml
# Missing this:
permissions:
  id-token: write
  contents: read
```

**Error:** `Error: Not authorized to perform sts:AssumeRoleWithWebIdentity`

**Fix:** Add `permissions` at the workflow or job level.

---

## 6. Deploying Frontend and Backend with the Same Workflow

**Mistake:** One workflow that builds and deploys both frontend (React) and backend (Node.js/ECS). Every backend change triggers a frontend deploy and vice versa.

**Problem:** Slow builds (unnecessary work), risk of deploying unchanged artifacts, harder to understand what changed.

**Fix:** Separate workflows with `paths:` filtering:
```yaml
# deploy-backend.yml
on:
  push:
    paths: ['backend/**', '.github/workflows/deploy-backend.yml']

# deploy-frontend.yml
on:
  push:
    paths: ['frontend/**', '.github/workflows/deploy-frontend.yml']
```

---

## 7. Not Invalidating CloudFront After S3 Deploy

**Mistake:** Push new React build to S3, but CloudFront serves cached `index.html` for hours. Users see stale UI.

**Fix:**
```bash
aws cloudfront create-invalidation \
  --distribution-id $DISTRIBUTION_ID \
  --paths "/*"
```

Or be targeted (cheaper for large sites):
```bash
--paths "/index.html" "/manifest.json"
```

Only assets with hash in filenames (like `main.abc123.js`) don't need invalidation — their URLs change automatically.

# Module 11: DevOps & CI/CD — Node.js Examples

## GitHub Actions Workflow (Complete)

```yaml
# .github/workflows/deploy.yml
name: CI/CD Pipeline

on:
  push:
    branches: [main]
  pull_request:
    branches: [main]

env:
  AWS_REGION: us-east-1
  ECR_REPOSITORY: mern-api
  ECS_CLUSTER: mern-production
  ECS_SERVICE: mern-api
  CONTAINER_NAME: mern-api

permissions:
  id-token: write   # Required for OIDC
  contents: read

jobs:
  test:
    name: Run Tests
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4

      - uses: actions/setup-node@v4
        with:
          node-version: 20
          cache: npm

      - name: Install dependencies
        run: npm ci

      - name: Run tests
        run: npm test

      - name: Run linter
        run: npm run lint

  build-and-deploy:
    name: Build & Deploy
    runs-on: ubuntu-latest
    needs: test                         # Only deploy if tests pass
    if: github.ref == 'refs/heads/main' # Only deploy from main

    steps:
      - uses: actions/checkout@v4

      - name: Configure AWS credentials (OIDC)
        uses: aws-actions/configure-aws-credentials@v4
        with:
          role-to-assume: arn:aws:iam::${{ secrets.AWS_ACCOUNT_ID }}:role/github-actions-deploy
          aws-region: ${{ env.AWS_REGION }}

      - name: Login to Amazon ECR
        id: login-ecr
        uses: aws-actions/amazon-ecr-login@v2

      - name: Build, tag, and push image
        id: build-image
        env:
          ECR_REGISTRY: ${{ steps.login-ecr.outputs.registry }}
          IMAGE_TAG: ${{ github.sha }}
        run: |
          docker build -t $ECR_REGISTRY/$ECR_REPOSITORY:$IMAGE_TAG .
          docker tag $ECR_REGISTRY/$ECR_REPOSITORY:$IMAGE_TAG \
                     $ECR_REGISTRY/$ECR_REPOSITORY:latest
          docker push $ECR_REGISTRY/$ECR_REPOSITORY:$IMAGE_TAG
          docker push $ECR_REGISTRY/$ECR_REPOSITORY:latest
          echo "image=$ECR_REGISTRY/$ECR_REPOSITORY:$IMAGE_TAG" >> $GITHUB_OUTPUT

      - name: Download current task definition
        run: |
          aws ecs describe-task-definition \
            --task-definition ${{ env.ECS_SERVICE }} \
            --query taskDefinition > task-definition.json

      - name: Update task definition with new image
        id: task-def
        uses: aws-actions/amazon-ecs-render-task-definition@v1
        with:
          task-definition: task-definition.json
          container-name: ${{ env.CONTAINER_NAME }}
          image: ${{ steps.build-image.outputs.image }}

      - name: Deploy to ECS
        uses: aws-actions/amazon-ecs-deploy-task-definition@v1
        with:
          task-definition: ${{ steps.task-def.outputs.task-definition }}
          service: ${{ env.ECS_SERVICE }}
          cluster: ${{ env.ECS_CLUSTER }}
          wait-for-service-stability: true   # Blocks until deployment is stable

      - name: Verify deployment
        run: |
          echo "Deployment successful — image: ${{ steps.build-image.outputs.image }}"
          # Optional: run smoke test
          curl -f https://api.yourdomain.com/api/health
```

## Rollback Script

```bash
#!/bin/bash
# scripts/rollback.sh
# Usage: ./rollback.sh [revision_number]
# If no revision given, rolls back to previous revision.

set -e

CLUSTER="${CLUSTER:-mern-production}"
SERVICE="${SERVICE:-mern-api}"
FAMILY="${FAMILY:-mern-api}"

echo "Current deployment:"
CURRENT=$(aws ecs describe-services \
  --cluster $CLUSTER --services $SERVICE \
  --query 'services[0].taskDefinition' --output text)
echo "  $CURRENT"

if [ -n "$1" ]; then
  TARGET="arn:aws:ecs:${AWS_REGION}:$(aws sts get-caller-identity --query Account --output text):task-definition/${FAMILY}:$1"
else
  # Get second-most-recent revision (current - 1)
  REVISIONS=$(aws ecs list-task-definitions \
    --family-prefix $FAMILY --sort DESC \
    --query 'taskDefinitionArns[:2]' --output text)
  TARGET=$(echo $REVISIONS | awk '{print $2}')
fi

echo "Rolling back to: $TARGET"
read -p "Confirm? (y/N): " confirm
[[ $confirm == [yY] ]] || { echo "Cancelled"; exit 0; }

aws ecs update-service \
  --cluster $CLUSTER \
  --service $SERVICE \
  --task-definition $TARGET

echo "Waiting for rollback to stabilize..."
aws ecs wait services-stable --cluster $CLUSTER --services $SERVICE
echo "✓ Rollback complete"
```

## PR-Based Staging Deployment (Preview Environments)

```yaml
# .github/workflows/pr-deploy.yml
name: Deploy Preview

on:
  pull_request:
    types: [opened, synchronize]

permissions:
  id-token: write
  contents: read
  pull-requests: write

jobs:
  deploy-preview:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4

      - name: Configure AWS
        uses: aws-actions/configure-aws-credentials@v4
        with:
          role-to-assume: arn:aws:iam::${{ secrets.AWS_ACCOUNT_ID }}:role/github-actions-deploy
          aws-region: us-east-1

      - name: Deploy to staging
        env:
          PR_NUMBER: ${{ github.event.number }}
        run: |
          # Deploy PR branch to staging ECS service
          docker build -t mern-api:pr-$PR_NUMBER .
          # Push and update staging service...
          STAGING_URL="https://staging-pr-${PR_NUMBER}.yourdomain.com"
          echo "Preview URL: $STAGING_URL"

      - name: Comment PR with preview URL
        uses: actions/github-script@v7
        with:
          script: |
            github.rest.issues.createComment({
              issue_number: context.issue.number,
              owner: context.repo.owner,
              repo: context.repo.repo,
              body: `🚀 Preview deployed: https://staging-pr-${context.issue.number}.yourdomain.com`
            })
```

## Package.json Scripts

```json
{
  "scripts": {
    "start":       "node src/server.js",
    "dev":         "node --watch src/server.js",
    "test":        "node --test src/**/*.test.js",
    "test:ci":     "node --test --reporter=tap src/**/*.test.js",
    "lint":        "eslint src/",
    "lint:fix":    "eslint src/ --fix",
    "build":       "echo 'No build step for plain Node.js'",
    "docker:build":"docker build -t mern-api .",
    "docker:run":  "docker run -p 5000:5000 --env-file .env mern-api",
    "deploy":      "./scripts/deploy.sh",
    "rollback":    "./scripts/rollback.sh"
  }
}
```

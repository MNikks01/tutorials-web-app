# Module 11 Project: Full CI/CD Pipeline for MERN App

## Goal

Build a production CI/CD pipeline that:
- Runs tests on every PR
- Deploys backend to ECS and frontend to S3+CloudFront on merge to main
- Uses OIDC (no AWS keys)
- Tags images with git SHA
- Sends Slack notifications
- Includes a rollback script

## Repository Structure

```
my-mern-app/
├── backend/
│   ├── src/
│   ├── Dockerfile
│   └── package.json
├── frontend/
│   ├── src/
│   ├── Dockerfile.frontend
│   └── package.json
├── scripts/
│   ├── rollback.sh
│   └── smoke-test.sh
├── terraform/
│   └── main.tf
└── .github/
    └── workflows/
        ├── pr-checks.yml       # Tests on every PR
        ├── deploy-backend.yml  # Deploy backend on main push
        └── deploy-frontend.yml # Deploy frontend on main push
```

## PR Checks Workflow

```yaml
# .github/workflows/pr-checks.yml
name: PR Checks

on:
  pull_request:
    branches: [main]

jobs:
  backend-tests:
    name: Backend Tests
    runs-on: ubuntu-latest
    defaults:
      run:
        working-directory: backend
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with: { node-version: 20, cache: npm, cache-dependency-path: backend/package-lock.json }
      - run: npm ci
      - run: npm test
      - run: npm run lint

  frontend-tests:
    name: Frontend Tests
    runs-on: ubuntu-latest
    defaults:
      run:
        working-directory: frontend
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with: { node-version: 20, cache: npm, cache-dependency-path: frontend/package-lock.json }
      - run: npm ci
      - run: npm test -- --run
      - run: npm run build  # Verify build succeeds
        env:
          VITE_API_URL: https://api-staging.yourdomain.com
```

## Infrastructure (Terraform)

```hcl
# terraform/main.tf — OIDC provider + GitHub Actions role

resource "aws_iam_openid_connect_provider" "github" {
  url             = "https://token.actions.githubusercontent.com"
  client_id_list  = ["sts.amazonaws.com"]
  thumbprint_list = ["6938fd4d98bab03faadb97b34396831e3780aea1"]
}

resource "aws_iam_role" "github_actions" {
  name = "github-actions-deploy"

  assume_role_policy = jsonencode({
    Version = "2012-10-17"
    Statement = [{
      Effect = "Allow"
      Principal = {
        Federated = aws_iam_openid_connect_provider.github.arn
      }
      Action = "sts:AssumeRoleWithWebIdentity"
      Condition = {
        StringEquals = {
          "token.actions.githubusercontent.com:aud" = "sts.amazonaws.com"
        }
        StringLike = {
          "token.actions.githubusercontent.com:sub" = "repo:${var.github_org}/${var.github_repo}:*"
        }
      }
    }]
  })
}

resource "aws_iam_role_policy_attachment" "ecr" {
  role       = aws_iam_role.github_actions.name
  policy_arn = "arn:aws:iam::aws:policy/AmazonEC2ContainerRegistryPowerUser"
}

resource "aws_iam_role_policy" "deploy" {
  name = "ecs-s3-deploy"
  role = aws_iam_role.github_actions.id

  policy = jsonencode({
    Version = "2012-10-17"
    Statement = [
      {
        Effect   = "Allow"
        Action   = ["ecs:UpdateService", "ecs:RegisterTaskDefinition",
                   "ecs:DescribeServices", "ecs:DescribeTaskDefinition", "iam:PassRole"]
        Resource = "*"
      },
      {
        Effect   = "Allow"
        Action   = ["s3:PutObject", "s3:GetObject", "s3:DeleteObject", "s3:ListBucket"]
        Resource = ["arn:aws:s3:::${var.frontend_bucket}", "arn:aws:s3:::${var.frontend_bucket}/*"]
      },
      {
        Effect   = "Allow"
        Action   = ["cloudfront:CreateInvalidation"]
        Resource = "*"
      }
    ]
  })
}

output "github_actions_role_arn" {
  value = aws_iam_role.github_actions.arn
}
```

## Smoke Test Script

```bash
#!/bin/bash
# scripts/smoke-test.sh
API_URL="${1:-https://api.yourdomain.com}"
echo "Running smoke tests against $API_URL"

fail() { echo "FAIL: $1"; exit 1; }
pass() { echo "PASS: $1"; }

# Health check
STATUS=$(curl -sf -o /dev/null -w "%{http_code}" "$API_URL/api/health")
[ "$STATUS" = "200" ] && pass "Health check" || fail "Health check returned $STATUS"

# Unauthenticated request returns 401
STATUS=$(curl -sf -o /dev/null -w "%{http_code}" "$API_URL/api/users")
[ "$STATUS" = "401" ] && pass "Auth required" || fail "Expected 401, got $STATUS"

echo "All smoke tests passed ✓"
```

## Deployment Sequence

1. `git push origin main`
2. GitHub Actions triggers `deploy-backend.yml` and `deploy-frontend.yml` in parallel
3. Backend: test → build image → push to ECR → update ECS → wait stable → smoke test
4. Frontend: test → build → sync to S3 → invalidate CloudFront → verify 200
5. Slack notification: success or failure with run link
6. Total time: ~4-6 minutes

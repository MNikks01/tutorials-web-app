# Module 11: DevOps & CI/CD — Practical Guide

## What You'll Build

A full CI/CD pipeline that automatically tests, builds, and deploys your MERN application to ECS Fargate whenever you push to `main`. Two options: GitHub Actions (recommended for most teams) or AWS CodePipeline (if you prefer staying within AWS).

## Option A: GitHub Actions Pipeline (Recommended)

### Step 1: Create IAM Role for GitHub Actions (OIDC — No Keys)

Instead of creating long-lived AWS access keys, use GitHub's OIDC provider:

```bash
# Create OIDC provider for GitHub
aws iam create-open-id-connect-provider \
  --url https://token.actions.githubusercontent.com \
  --client-id-list sts.amazonaws.com \
  --thumbprint-list 6938fd4d98bab03faadb97b34396831e3780aea1

# Create IAM role that GitHub Actions can assume
ACCOUNT=$(aws sts get-caller-identity --query Account --output text)

aws iam create-role \
  --role-name github-actions-deploy \
  --assume-role-policy-document '{
    "Version": "2012-10-17",
    "Statement": [{
      "Effect": "Allow",
      "Principal": {
        "Federated": "arn:aws:iam::'$ACCOUNT':oidc-provider/token.actions.githubusercontent.com"
      },
      "Action": "sts:AssumeRoleWithWebIdentity",
      "Condition": {
        "StringEquals": {
          "token.actions.githubusercontent.com:aud": "sts.amazonaws.com"
        },
        "StringLike": {
          "token.actions.githubusercontent.com:sub": "repo:YOUR_GITHUB_ORG/YOUR_REPO:*"
        }
      }
    }]
  }'
```

### Step 2: Attach Deploy Permissions to the Role

```bash
aws iam attach-role-policy \
  --role-name github-actions-deploy \
  --policy-arn arn:aws:iam::aws:policy/AmazonEC2ContainerRegistryPowerUser

# Custom policy for ECS deploy
aws iam put-role-policy \
  --role-name github-actions-deploy \
  --policy-name ecs-deploy \
  --policy-document '{
    "Version": "2012-10-17",
    "Statement": [{
      "Effect": "Allow",
      "Action": [
        "ecs:UpdateService",
        "ecs:DescribeServices",
        "ecs:RegisterTaskDefinition",
        "ecs:DescribeTaskDefinition",
        "iam:PassRole"
      ],
      "Resource": "*"
    }]
  }'
```

### Step 3: Add Workflow File

Create `.github/workflows/deploy.yml` — see `source-code/github-actions/` for the full file.

### Step 4: Add Repository Secret

In GitHub → Settings → Secrets and variables → Actions:
- `AWS_ACCOUNT_ID` = your 12-digit account ID

That's all you need! No `AWS_ACCESS_KEY_ID` or `AWS_SECRET_ACCESS_KEY` — OIDC handles auth.

## Option B: AWS CodePipeline

### Step 1: Connect GitHub to CodePipeline

```bash
# Create CodeStar connection to GitHub
aws codestar-connections create-connection \
  --provider-type GitHub \
  --connection-name mern-github-connection

# The connection starts PENDING — complete it in the console:
# Developer Tools → Connections → mern-github-connection → Update pending connection
```

### Step 2: Create Pipeline

See `terraform/main.tf` for the complete CodePipeline Terraform definition. It creates:
- Source stage: GitHub → S3
- Build stage: CodeBuild (runs tests + docker build + push to ECR)
- Deploy stage: ECS update-service

## Verify the Pipeline

Push a change to main:
```bash
git add .
git commit -m "trigger deploy"
git push origin main
```

Watch the pipeline in GitHub Actions or the CodePipeline console. After ~3 minutes, your change should be live.

## Rollback

```bash
# List recent task definitions
aws ecs list-task-definitions --family-prefix mern-api --sort DESC | head

# Rollback to previous version
aws ecs update-service \
  --cluster mern-production \
  --service mern-api \
  --task-definition mern-api:N   # Replace N with previous revision number
```

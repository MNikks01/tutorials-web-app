# Module 11: DevOps & CI/CD — Theory

## Why CI/CD Matters for MERN

Manual deployment process (pre-CI/CD):
```
Developer → git push → SSH into server → git pull → npm install → pm2 restart
```

Problems: human error, no tests before deploy, downtime, no rollback, can't deploy from team.

CI/CD pipeline:
```
git push → automated tests → build Docker image → push to ECR → deploy to ECS → health check → done
```

Deploys happen in minutes, consistently, by anyone on the team.

---

## CI/CD Tool Options

| Tool | Best For | Pricing |
|------|----------|---------|
| **GitHub Actions** | GitHub repos, MERN projects | 2000 min/month free |
| **AWS CodePipeline** | AWS-native, enterprise | $1/pipeline/month |
| **AWS CodeBuild** | Build compute in AWS | $0.005/min (x86) |
| **GitLab CI** | GitLab repos | 400 min/month free |
| **CircleCI** | Complex workflows | 6000 min/month free |

**For MERN developers starting out:** GitHub Actions is the best choice. Free, YAML-based, huge ecosystem of actions, OIDC with AWS (no stored credentials).

---

## Pipeline Stages

A production-grade MERN CI/CD pipeline:

```
┌──────────────────────────────────────────────────────────────────┐
│                        Git Push to main                          │
└──────────────────────────────┬───────────────────────────────────┘
                               │
                    ┌──────────▼──────────┐
                    │   CI: Test & Lint    │
                    │  - npm test          │
                    │  - npm run lint      │
                    │  - security audit    │
                    └──────────┬──────────┘
                               │ Pass
                    ┌──────────▼──────────┐
                    │   CI: Build Image    │
                    │  - docker build      │
                    │  - docker scan       │
                    │  - push to ECR       │
                    └──────────┬──────────┘
                               │
                    ┌──────────▼──────────┐
                    │  CD: Deploy Staging  │
                    │  - ECS update        │
                    │  - smoke tests       │
                    └──────────┬──────────┘
                               │ Pass
                    ┌──────────▼──────────┐
                    │  CD: Deploy Prod     │
                    │  - manual approval   │  ← For important changes
                    │  - ECS update        │
                    │  - health check      │
                    └─────────────────────┘
```

---

## GitHub Actions Core Concepts

```yaml
name: Pipeline Name

on:                       # Triggers
  push:
    branches: [main]
  pull_request:           # Run tests on PRs too
    branches: [main]

env:                      # Shared environment variables
  AWS_REGION: us-east-1

jobs:
  test:                   # Job name
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4    # Checkout code
      - uses: actions/setup-node@v4  # Install Node.js
        with:
          node-version: '20'
          cache: 'npm'               # Cache node_modules
      - run: npm ci                  # Install dependencies
      - run: npm test                # Run tests
```

**Key concepts:**
- **Workflow** — A YAML file triggered by events
- **Job** — A set of steps that run on a runner VM
- **Step** — A single command or Action
- **Action** — Reusable step (`uses:`) — from marketplace or your repo
- **Runner** — The VM that executes jobs (`ubuntu-latest`)
- **Secret** — Encrypted variables in repo Settings → Secrets

---

## AWS Authentication: OIDC vs Access Keys

**Never store AWS access keys in GitHub Secrets.** If the key leaks (logs, PR, fork), it's compromised.

**OIDC (OpenID Connect)** — the right way:
- GitHub Actions gets a temporary JWT token from GitHub's OIDC provider
- AWS IAM verifies the token and issues temporary credentials
- No long-lived secrets stored anywhere

```
GitHub Actions → "I'm github.com/yourorg/repo, branch main" 
     ↓ (OIDC token)
AWS IAM → verifies identity → issues temporary STS credentials (1 hour)
     ↓
GitHub Actions uses creds → ECR push, ECS deploy
```

Setup once in AWS, then GitHub Actions can assume the role with zero stored secrets.

---

## AWS CodePipeline Architecture

For teams that prefer an AWS-native solution:

```
┌─────────┐    ┌─────────────┐    ┌─────────────┐    ┌─────────────┐
│ Source  │    │   Build     │    │    Test     │    │   Deploy    │
│         │    │             │    │             │    │             │
│ GitHub  │───▶│ CodeBuild   │───▶│ CodeBuild   │───▶│ CodeDeploy  │
│  repo   │    │ docker build│    │ npm test    │    │ ECS update  │
│         │    │ ecr push    │    │             │    │             │
└─────────┘    └─────────────┘    └─────────────┘    └─────────────┘
```

**CodeBuild** = managed build service. Each build runs in a fresh container. You define the build commands in `buildspec.yml`.

**Advantage over GitHub Actions:** Everything in your AWS account, VPC-accessible builds, tight IAM integration, no external dependencies.

**Disadvantage:** More setup, YAML is more verbose, $1/pipeline/month.

---

## Environment Strategy

```
Feature Branch → PR → main → staging auto-deploy → production manual-approval deploy

Environments:
  staging:    ECS service (1 task), RDS small, cheap
  production: ECS service (2+ tasks), RDS Multi-AZ, full monitoring
```

Use different AWS accounts or different parameter prefixes for environment isolation:
```
/myapp/staging/mongodb_uri
/myapp/production/mongodb_uri
```

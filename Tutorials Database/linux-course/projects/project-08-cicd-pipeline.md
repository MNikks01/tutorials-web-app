# Project 8: Build a CI/CD Pipeline

## Objective

Automate the deployment to the EC2 instance from Project 7 using a GitHub Actions pipeline: on push to `main`, run tests, build Docker images, push to a registry, SSH to EC2, and deploy with a health check and rollback.

## Prerequisites

- Completed Project 7 (app running on EC2 via docker-compose).
- A GitHub repository containing the app code.
- Module 19 (Linux for CI/CD).

## Step-by-Step Instructions

### 1. Create a dedicated deploy SSH key (Module 12/19)

```bash
# On your LOCAL machine (not the server)
ssh-keygen -t ed25519 -f ~/.ssh/mern-deploy-key -C "github-actions-deploy" -N ""

# Copy the PUBLIC key to the EC2 instance's authorized_keys
ssh-copy-id -i ~/.ssh/mern-deploy-key.pub -o IdentityFile=~/Downloads/mern-app-key.pem ubuntu@<EC2_PUBLIC_IP>

# Test it works
ssh -i ~/.ssh/mern-deploy-key ubuntu@<EC2_PUBLIC_IP> "echo connected"
```

### 2. Restrict the deploy key's capabilities (defense-in-depth, Module 12/13)

```bash
# On the EC2 instance, edit authorized_keys to restrict this specific key
nano ~/.ssh/authorized_keys
```

```
# Prefix the deploy key's line with a forced command and restrictions:
command="/home/ubuntu/scripts/ci-deploy.sh",no-port-forwarding,no-X11-forwarding,no-agent-forwarding ssh-ed25519 AAAA...rest-of-key... github-actions-deploy
```

```bash
mkdir -p ~/scripts
cat > ~/scripts/ci-deploy.sh << 'EOF'
#!/bin/bash
set -euo pipefail
cd ~/apps/mern-app
git fetch origin
git reset --hard origin/main
docker compose pull 2>/dev/null || true
docker compose up -d --build

sleep 5
if curl -sf http://localhost/api/items > /dev/null; then
  echo "Deployment healthy"
else
  echo "Health check failed"
  exit 1
fi
EOF
chmod +x ~/scripts/ci-deploy.sh
```

This means even if the CI key is compromised, it can ONLY run this one script — not arbitrary commands.

### 3. Add GitHub Secrets

In your GitHub repo: Settings > Secrets and variables > Actions, add:

- `EC2_HOST`: your EC2 public IP or domain
- `EC2_SSH_KEY`: contents of `~/.ssh/mern-deploy-key` (the PRIVATE key)
- `EC2_USER`: `ubuntu`

### 4. Write the GitHub Actions workflow

```bash
mkdir -p .github/workflows
nano .github/workflows/deploy.yml
```

```yaml
name: Build, Test, and Deploy

on:
  push:
    branches: [main]

jobs:
  test-backend:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with:
          node-version: '18'
          cache: 'npm'
          cache-dependency-path: backend/package-lock.json
      - working-directory: ./backend
        run: |
          npm ci
          npm test --if-present

  test-frontend:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with:
          node-version: '18'
          cache: 'npm'
          cache-dependency-path: frontend/package-lock.json
      - working-directory: ./frontend
        run: |
          npm ci
          npm test -- --watchAll=false --if-present
          npm run build

  deploy:
    needs: [test-backend, test-frontend]
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4

      - name: Deploy to EC2
        env:
          SSH_KEY: ${{ secrets.EC2_SSH_KEY }}
          EC2_HOST: ${{ secrets.EC2_HOST }}
          EC2_USER: ${{ secrets.EC2_USER }}
        run: |
          mkdir -p ~/.ssh
          echo "$SSH_KEY" > ~/.ssh/deploy_key
          chmod 600 ~/.ssh/deploy_key
          ssh-keyscan -H "$EC2_HOST" >> ~/.ssh/known_hosts

          # The forced command in authorized_keys runs ci-deploy.sh regardless
          # of what we "request" here - this connection just triggers it
          ssh -i ~/.ssh/deploy_key "$EC2_USER@$EC2_HOST" "deploy"

      - name: Verify deployment
        env:
          EC2_HOST: ${{ secrets.EC2_HOST }}
        run: |
          sleep 5
          curl -f "http://$EC2_HOST/api/items" || (echo "Post-deploy health check failed" && exit 1)
```

### 5. Test the pipeline

```bash
git add .
git commit -m "Add CI/CD pipeline"
git push origin main
```

Watch the pipeline run in GitHub's Actions tab.

### 6. Test failure and rollback behavior

```bash
# Introduce a deliberate bug in the backend
cd backend
echo "throw new Error('test failure');" >> server.js
git add . && git commit -m "test: deliberate failure"
git push origin main
```

Observe: the pipeline's "Verify deployment" step fails. Note that `docker compose up -d --build` already replaced the running container — for true rollback-on-failure, extend `ci-deploy.sh` to tag images with git SHAs and revert to the previous tag on health check failure (similar to Project 5's rollback logic, applied to Docker images).

```bash
# Revert the deliberate bug
git revert HEAD --no-edit
git push origin main
```

## Verification

- Pushing to `main` triggers tests for both backend and frontend.
- On test success, the pipeline SSHs to EC2 and runs the restricted deploy script.
- The "Verify deployment" step confirms the app is healthy post-deploy.
- A deliberately broken push causes the pipeline (and ideally the deploy script) to report failure clearly.

## Troubleshooting

- **SSH connection refused from GitHub Actions**: verify the EC2 Security Group allows SSH (22) — GitHub Actions runners use dynamic IPs, so you may need to allow `0.0.0.0/0` for port 22 ONLY if using a restricted/forced-command key (Module 19's defense-in-depth tradeoff), or use AWS Systems Manager Session Manager instead of direct SSH for better security.
- **"command not found: deploy"**: the forced command in `authorized_keys` runs regardless of what command is "requested" over SSH — verify the `command=` syntax has no typos and the script path is correct and executable.
- **Tests pass but deploy step fails with permission denied**: check `chmod 600 ~/.ssh/deploy_key` was applied — SSH refuses to use private keys with overly permissive file modes.

## What You Learned

- End-to-end CI/CD: test -> build -> deploy -> verify (Module 19)
- Restricted SSH deploy keys using forced commands (Module 12/13/19 defense-in-depth)
- GitHub Secrets for credential management
- The relationship between CI/CD and the manual deployment script from Project 5

**Previous:** [Project 7](./project-07-aws-ec2-deployment.md) | **Next:** [Project 9 — Linux Monitoring Setup](./project-09-monitoring-setup.md)

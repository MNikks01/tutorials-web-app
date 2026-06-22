# Project 5: Write an Automated Deployment Script

## Objective

Replace manual `git pull`, `npm install`, `npm run build`, `pm2 reload` steps with a single, robust deployment script that includes health checks and rollback capability — the foundation for Project 8's CI/CD pipeline.

## Prerequisites

- Completed Project 4 (full HTTPS-enabled MERN app on nginx).
- Modules 09 (shell scripting), 12 (SSH/git), 15 (PM2 reload).

## Step-by-Step Instructions

### 1. Set up git on the server

```bash
cd ~/apps/mern-app
git init
git add .
git commit -m "Initial commit"

# In practice, you'd clone from GitHub/GitLab instead:
# git clone git@github.com:youruser/mern-app.git ~/apps/mern-app
```

### 2. Create the deployment script

```bash
mkdir -p ~/scripts
nano ~/scripts/deploy.sh
```

```bash
#!/bin/bash
set -euo pipefail

# === Configuration ===
APP_DIR="$HOME/apps/mern-app"
BACKEND_DIR="$APP_DIR/backend"
FRONTEND_DIR="$APP_DIR/frontend"
PM2_APP_NAME="mern-api"
HEALTH_URL="http://127.0.0.1:5000/health"
LOG_FILE="$HOME/deploy.log"

log() {
  echo "[$(date '+%Y-%m-%d %H:%M:%S')] $1" | tee -a "$LOG_FILE"
}

# === Capture current commit for rollback ===
cd "$APP_DIR"
PREVIOUS_COMMIT=$(git rev-parse HEAD)
log "Current commit: $PREVIOUS_COMMIT"

# === Pull latest code ===
log "Pulling latest code..."
git fetch origin
git reset --hard origin/main
NEW_COMMIT=$(git rev-parse HEAD)
log "New commit: $NEW_COMMIT"

if [ "$PREVIOUS_COMMIT" == "$NEW_COMMIT" ]; then
  log "No changes detected. Exiting."
  exit 0
fi

# === Backend: install dependencies ===
log "Installing backend dependencies..."
cd "$BACKEND_DIR"
npm ci --production

# === Frontend: build ===
log "Building frontend..."
cd "$FRONTEND_DIR"
npm ci
npm run build

# === Reload backend (zero-downtime, Module 15) ===
log "Reloading backend with PM2..."
pm2 reload "$PM2_APP_NAME"

# === Health check ===
log "Waiting for health check..."
sleep 3
for i in {1..5}; do
  if curl -sf "$HEALTH_URL" > /dev/null; then
    log "Health check PASSED"
    log "Deployment successful: $PREVIOUS_COMMIT -> $NEW_COMMIT"
    exit 0
  fi
  log "Health check attempt $i failed, retrying..."
  sleep 2
done

# === Rollback if health check fails ===
log "Health check FAILED after 5 attempts. Rolling back..."
cd "$APP_DIR"
git reset --hard "$PREVIOUS_COMMIT"

cd "$BACKEND_DIR"
npm ci --production

cd "$FRONTEND_DIR"
npm ci
npm run build

pm2 reload "$PM2_APP_NAME"

log "Rolled back to $PREVIOUS_COMMIT"
log "DEPLOYMENT FAILED - rolled back. Investigate before retrying."
exit 1
```

```bash
chmod +x ~/scripts/deploy.sh
```

### 3. Test the script

```bash
# Make a small change locally, push to your repo, then:
~/scripts/deploy.sh

# Watch the log
tail -f ~/deploy.log
```

### 4. Test the rollback path

```bash
# Deliberately break the app to test rollback
cd ~/apps/mern-app/backend
echo "throw new Error('deliberate failure');" >> server.js
git add . && git commit -m "Break the app on purpose"

# Run deploy - it should detect the health check failure and roll back
~/scripts/deploy.sh
# Expect: "DEPLOYMENT FAILED - rolled back" in the log

# Verify the app is still healthy (running the PREVIOUS working version)
curl http://127.0.0.1:5000/health
```

```bash
# Clean up the deliberate break
git revert HEAD --no-edit
```

## Verification

- Running `~/scripts/deploy.sh` with a valid change updates the running app with zero downtime (`pm2 reload`).
- Running it with a broken change automatically rolls back, and `pm2 list` / `curl /health` show the app still healthy on the PREVIOUS version.
- `~/deploy.log` contains a clear audit trail of each deployment attempt.

## Troubleshooting

- **`git reset --hard` loses local changes**: this is INTENTIONAL for production servers — production should never have manually-edited files; all changes come through git. If you need to preserve server-specific config, use `.env` files (gitignored) rather than editing tracked files.
- **`npm ci` fails**: check that `package-lock.json` is committed and up to date (Module 19's lesson applies here too).
- **Health check always fails even when the app seems fine**: verify `HEALTH_URL` matches the actual `/health` endpoint and port; test manually with `curl -v $HEALTH_URL`.
- **Script needs `sudo` for some step**: avoid this if possible — design the deployment to run entirely as the `deploy` user without sudo (e.g., PM2 running as `deploy`, app files owned by `deploy`, Module 05 permissions). If sudo truly is needed (rare), configure passwordless sudo for ONLY that specific command via `/etc/sudoers.d/`.

## What You Learned

- Building a deployment script with `set -euo pipefail` (Module 09)
- Health-check-gated deployments with automatic rollback
- The exact pattern that CI/CD pipelines (Project 8, Module 19) automate
- Audit logging for deployments

**Previous:** [Project 4](./project-04-ssl-letsencrypt.md) | **Next:** [Project 6 — Deploy via Docker](./project-06-docker-deployment.md)

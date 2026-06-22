# Module 15: Linux for Node.js

> **Module focus:** Running Node.js applications on Linux production servers — process managers (PM2), environment variables, ports/binding, reverse proxying with nginx, logging, and graceful shutdowns. This module ties together Modules 06-14 specifically for Node.js/Express deployments.

---

## 1. Introduction

This module is a synthesis module: it applies everything learned so far (processes, networking, systemd, logging, SSH, storage) specifically to running a Node.js/Express API in production on a Linux server. You'll learn process management with PM2 (and how it compares to systemd), environment variable management, binding/networking considerations, nginx reverse proxying, and graceful shutdown patterns.

---

## 2. Why This Topic Matters

- As a Node.js developer, this module directly addresses **"how does my `npm start` app actually run reliably on a server, restart on crashes, and survive reboots?"**
- **Environment variable management** (`.env` files, `process.env`) intersects directly with Linux file permissions, systemd `EnvironmentFile`, and Docker `--env-file`.
- **Reverse proxying with nginx** is the standard production pattern — understanding WHY (and how) connects networking (Module 07), process binding, and SSL termination (Project 4).
- This module is the bridge between "I know Node.js" and "I can deploy and operate a Node.js service on Linux" — the core gap for backend developers moving into DevOps.

---

## 3. Theory

### 3.1 Why Not Just `node app.js` in Production?

```mermaid
flowchart TD
    A["node app.js in a terminal"] --> B{"Problems"}
    B --> C["Process dies if SSH session closes<br/>(unless nohup/disown)"]
    B --> D["No automatic restart on crash"]
    B --> E["No restart on server reboot"]
    B --> F["No log management<br/>(stdout lost when terminal closes)"]
    B --> G["Single process - doesn't use<br/>multiple CPU cores"]

    SOLUTION["Solution: Process manager<br/>(PM2) or systemd service<br/>(Module 10)"]
    C & D & E & F & G --> SOLUTION
```

### 3.2 PM2 vs systemd vs Docker

| Aspect | PM2 | systemd | Docker |
|---|---|---|---|
| Restart on crash | Yes (built-in) | Yes (`Restart=on-failure`) | Yes (`--restart=on-failure`) |
| Restart on boot | `pm2 startup` (generates systemd unit) | Native | Native (with `--restart` + Docker daemon enabled) |
| Multi-core (cluster mode) | Yes (`pm2 start app.js -i max`) | No (one process per unit; need multiple units or Node cluster module) | One process per container; scale via multiple containers |
| Log management | `pm2 logs`, log rotation module | `journalctl` | `docker logs`, logging drivers |
| Zero-downtime reload | `pm2 reload` | Requires custom setup | Rolling update (K8s) or blue-green |
| Best for | Quick Node.js-specific deployments, especially without Docker/K8s | Any service, language-agnostic, OS-native | Containerized environments (most common in modern stacks) |

In modern stacks, Docker/Kubernetes often supersede PM2 for orchestration, but PM2 remains common for simpler VM-based Node.js deployments, and understanding it clarifies what Docker/K8s automate.

### 3.3 Environment Variables — Layered Configuration

```mermaid
flowchart TD
    A["Application code:<br/>process.env.DATABASE_URL"] --> B{"Where does the value<br/>come from?"}
    B --> C["Shell environment<br/>(export VAR=value)"]
    B --> D[".env file<br/>(loaded via dotenv package)"]
    B --> E["systemd EnvironmentFile<br/>(Module 10)"]
    B --> F["Docker --env-file / -e<br/>(Module 16)"]
    B --> G["Kubernetes ConfigMap/Secret<br/>(Module 17)"]
    B --> H["AWS Secrets Manager /<br/>Parameter Store (Module 18)"]
```

The 12-factor app principle: configuration (especially secrets) should come from the ENVIRONMENT, not be hardcoded — this single principle scales from local `.env` files all the way to Kubernetes Secrets.

---

## 4. Internal Working

### 4.1 PM2 Cluster Mode and the Node.js Event Loop

```mermaid
flowchart TB
    subgraph Host["Single Server (4 CPU cores)"]
        PM2["PM2 Master Process"]
        W1["Worker 1<br/>(Node.js process,<br/>own event loop)"]
        W2["Worker 2"]
        W3["Worker 3"]
        W4["Worker 4"]
    end
    PM2 --> W1
    PM2 --> W2
    PM2 --> W3
    PM2 --> W4
    LB["Built-in load balancer<br/>(round-robin via shared socket)"]
    Requests["Incoming requests<br/>(port 3000)"] --> LB
    LB --> W1
    LB --> W2
    LB --> W3
    LB --> W4
```

A single Node.js process runs on ONE CPU core (single-threaded event loop, Module 06). PM2 cluster mode forks multiple worker processes (one per core, `-i max`), each with its own event loop, sharing the listening socket — utilizing all CPU cores.

### 4.2 Graceful Shutdown Sequence

```mermaid
sequenceDiagram
    participant OS
    participant PM2/systemd
    participant NodeApp as Node.js process
    participant DB as Database connections
    participant LB as Load Balancer/nginx

    OS->>PM2/systemd: Deployment triggers restart
    PM2/systemd->>NodeApp: SIGTERM
    NodeApp->>LB: Stop accepting new connections<br/>(server.close())
    Note over NodeApp: Existing requests<br/>continue processing
    NodeApp->>DB: Close DB connection pool<br/>(pool.end())
    NodeApp->>PM2/systemd: process.exit(0)
    Note over PM2/systemd: If process doesn't exit<br/>within timeout, SIGKILL
```

This builds directly on Module 06 (signals) — every production Node.js app should handle `SIGTERM` for graceful shutdown, especially critical in Kubernetes where pods receive SIGTERM during rolling updates/scaling.

### 4.3 nginx Reverse Proxy Architecture

```mermaid
flowchart LR
    Internet["Internet<br/>(port 443 HTTPS)"] --> Nginx["nginx<br/>(reverse proxy,<br/>SSL termination)"]
    Nginx -->|"proxy_pass<br/>http://127.0.0.1:3000"| Node["Node.js app<br/>(listening on 127.0.0.1:3000,<br/>NOT exposed externally)"]
    Nginx -.->|"static files served<br/>directly by nginx"| Static["/var/www/static"]
```

Why use nginx in front of Node.js?
- **SSL/TLS termination** (Let's Encrypt certs managed by nginx, not Node).
- **Static file serving** (nginx is far more efficient than Express's `express.static` for high-traffic static assets).
- **Load balancing** across multiple Node.js instances/ports.
- **Buffering/timeouts/rate limiting** at the proxy layer.
- **Security**: Node.js process binds only to `127.0.0.1` (localhost), never directly exposed to the internet (Module 07's binding lesson).

---

## 5. Visual Diagrams

### 5.1 Full Request Flow: Internet → nginx → Node.js → MongoDB

```mermaid
sequenceDiagram
    participant Client
    participant Nginx as nginx (port 443)
    participant Node as Node.js (PM2, port 3000, 127.0.0.1)
    participant Mongo as MongoDB (port 27017, localhost or separate host)

    Client->>Nginx: HTTPS GET /api/users
    Nginx->>Nginx: TLS termination
    Nginx->>Node: HTTP GET /api/users (proxy_pass)
    Node->>Mongo: find() query
    Mongo-->>Node: Results
    Node-->>Nginx: JSON response
    Nginx-->>Client: HTTPS response (re-encrypted)
```

### 5.2 Deployment Update Flow

```mermaid
flowchart TD
    A["git pull / rsync new code"] --> B["npm install --production"]
    B --> C["pm2 reload app<br/>(zero-downtime, sequential<br/>worker restart)"]
    C --> D{"Health check passes?"}
    D -->|Yes| E["Deployment complete"]
    D -->|No| F["pm2 logs - investigate<br/>Consider: pm2 reload<br/>previous version (rollback)"]
```

---

## 6. Detailed Explanations

### 6.1 PM2 Essentials

```bash
# Install PM2 globally
sudo npm install -g pm2

# Start an app
pm2 start app.js --name myapi

# Cluster mode - one worker per CPU core
pm2 start app.js --name myapi -i max

# View status
pm2 status
pm2 list

# Logs
pm2 logs myapi
pm2 logs myapi --lines 100

# Zero-downtime reload (cluster mode only)
pm2 reload myapi

# Restart (brief downtime)
pm2 restart myapi

# Stop / delete
pm2 stop myapi
pm2 delete myapi

# Persist process list and configure startup on boot
pm2 save
pm2 startup     # generates and prints a systemd command to run with sudo
```

### 6.2 Environment Variables for Node.js

```bash
# Option 1: .env file with dotenv package (development-friendly)
cat .env
# DATABASE_URL=mongodb://localhost:27017/myapp
# NODE_ENV=production
# PORT=3000

# In app.js: require('dotenv').config()

# IMPORTANT: secure the .env file
chmod 600 .env
# Add .env to .gitignore - NEVER commit secrets to git

# Option 2: systemd EnvironmentFile (Module 10) - more production-appropriate
# /etc/myapp/myapp.env (chmod 600, owned by app user)
# In myapp.service: EnvironmentFile=/etc/myapp/myapp.env

# Option 3: PM2 ecosystem file
cat ecosystem.config.js
```

```javascript
// ecosystem.config.js
module.exports = {
  apps: [{
    name: 'myapi',
    script: './app.js',
    instances: 'max',
    exec_mode: 'cluster',
    env: {
      NODE_ENV: 'production',
      PORT: 3000
    },
    env_file: '.env'
  }]
};
```

### 6.3 Graceful Shutdown in Express

```javascript
const express = require('express');
const app = express();

// ... routes ...

const server = app.listen(process.env.PORT || 3000, '127.0.0.1', () => {
  console.log(`Listening on port ${process.env.PORT || 3000}`);
});

// Graceful shutdown handler
function shutdown(signal) {
  console.log(`Received ${signal}, shutting down gracefully...`);
  server.close(() => {
    console.log('HTTP server closed');
    // Close database connections here
    // mongoose.connection.close(false, () => process.exit(0));
    process.exit(0);
  });

  // Force exit if not closed within 10 seconds
  setTimeout(() => {
    console.error('Forcing shutdown after timeout');
    process.exit(1);
  }, 10000);
}

process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('SIGINT', () => shutdown('SIGINT'));
```

### 6.4 nginx Reverse Proxy Configuration

```nginx
# /etc/nginx/sites-available/myapi
server {
    listen 80;
    server_name api.example.com;

    location / {
        proxy_pass http://127.0.0.1:3000;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection 'upgrade';
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_cache_bypass $http_upgrade;
    }

    location /static/ {
        alias /var/www/myapi/static/;
        expires 30d;
    }
}
```

```bash
sudo ln -s /etc/nginx/sites-available/myapi /etc/nginx/sites-enabled/
sudo nginx -t          # always test config before reloading
sudo systemctl reload nginx
```

---

## 7. Command Syntax

```bash
pm2 start SCRIPT [--name NAME] [-i INSTANCES]
pm2 [status|list|logs|reload|restart|stop|delete] [NAME]
pm2 save / pm2 startup
nginx -t
systemctl reload nginx
```

---

## 8. Command Breakdown

### `pm2 start`

| What it does | Starts and manages a Node.js application as a background process |
|---|---|
| **Syntax** | `pm2 start SCRIPT [--name NAME] [-i INSTANCES] [--watch]` |
| **Options** | `-i max` (cluster mode, one worker per CPU core); `--name` (process name for `pm2` commands); `--watch` (restart on file changes - dev only); `--env production` (use named env from ecosystem file) |
| **Examples** | `pm2 start app.js --name myapi -i max`; `pm2 start ecosystem.config.js --env production` |
| **Production use case** | Standard way to start a Node.js app with auto-restart and multi-core utilization on a VM-based (non-containerized) deployment |
| **Troubleshooting** | App crashes immediately after `pm2 start`? Check `pm2 logs NAME --lines 50` for the stack trace — common causes: missing environment variables, port already in use |

### `pm2 reload`

| What it does | Zero-downtime reload of a clustered app (sequentially restarts workers) |
|---|---|
| **Syntax** | `pm2 reload NAME` |
| **Production use case** | Deploying new code without dropping any incoming requests — PM2 starts new workers with new code, waits for them to be ready, THEN stops old workers, one at a time |
| **Troubleshooting** | `pm2 reload` only achieves zero-downtime in CLUSTER mode (`-i` > 1); in fork mode it behaves like `restart` (brief downtime) |

### `pm2 startup` / `pm2 save`

| What it does | Configure PM2 to restart your apps automatically on server reboot |
|---|---|
| **Syntax** | `pm2 startup` (run the printed command with sudo, generates a systemd service for PM2 itself); `pm2 save` (persist current process list to be restored on startup) |
| **Production use case** | Ensuring Node.js apps come back up automatically after a server reboot (e.g., after an AWS instance restart) — without this, `pm2 list` would be empty after reboot |

### `nginx -t`

| What it does | Test nginx configuration syntax without applying it |
|---|---|
| **Syntax** | `nginx -t` or `sudo nginx -t` |
| **Production use case** | ALWAYS run before `systemctl reload nginx` — catches syntax errors before they take down the running config |
| **Troubleshooting** | `nginx -t` fails with "duplicate location" or similar — check `sites-enabled/` for conflicting server blocks |

---

## 9. Real-World Examples

```bash
# Full deployment script for a Node.js app with PM2 + nginx
#!/bin/bash
set -euo pipefail

APP_DIR="/var/www/myapi"
cd "$APP_DIR"

echo "Pulling latest code..."
git pull origin main

echo "Installing dependencies..."
npm ci --production

echo "Reloading application (zero-downtime)..."
pm2 reload ecosystem.config.js --env production

echo "Verifying nginx config..."
sudo nginx -t

echo "Health check..."
sleep 2
curl -f http://127.0.0.1:3000/health || {
  echo "Health check failed! Rolling back..."
  git reset --hard HEAD~1
  npm ci --production
  pm2 reload ecosystem.config.js --env production
  exit 1
}

echo "Deployment successful."
```

---

## 10. Production Use Cases

1. **VM-based Node.js deployment** (no Docker/K8s): PM2 cluster mode + nginx reverse proxy + Let's Encrypt SSL — a complete, common production stack for small-to-medium applications.
2. **Environment-specific configuration**: separate `.env`/ecosystem configs for staging vs production, with secrets injected via systemd `EnvironmentFile` or AWS Secrets Manager.
3. **Zero-downtime deploys**: `pm2 reload` enables deploying new code during business hours without dropping requests.
4. **Health check endpoints**: `/health` routes (returning 200 OK with DB connectivity check) used by load balancers, monitoring, and deployment scripts to verify successful deploys.
5. **Log aggregation**: PM2 logs piped to centralized logging (Module 11) — `pm2-logrotate` module for log rotation, or redirecting to `journald`.

---

## 11. Common Mistakes

1. **Binding Node.js to `0.0.0.0`** when it should be `127.0.0.1` (with nginx in front) — directly exposes the Node process to the internet, bypassing nginx's SSL/security layer (Module 07).
2. **Not handling SIGTERM** — abrupt process termination during deploys/restarts drops in-flight requests and can leave database connections/transactions in inconsistent states.
3. **Committing `.env` files to git** — exposes database credentials, API keys, JWT secrets in version control history (even if later removed, history retains them).
4. **Running `pm2 start` without `pm2 save` and `pm2 startup`** — app doesn't survive a server reboot.
5. **Using `pm2 restart` instead of `pm2 reload`** for zero-downtime deploys in cluster mode — `restart` causes a brief outage as all workers restart simultaneously.
6. **Not setting `NODE_ENV=production`** — Express and many libraries enable expensive debug features/verbose logging in non-production mode, impacting performance.
7. **Serving static files via Express in production** instead of nginx — significantly less efficient for high-traffic static assets.

---

## 12. Best Practices

- Bind Node.js to `127.0.0.1`, use nginx for external-facing TLS and static files.
- Implement SIGTERM handlers for graceful shutdown — critical for zero-downtime deploys and Kubernetes compatibility.
- Use `pm2 reload` (not `restart`) for zero-downtime deploys in cluster mode.
- Always run `pm2 save` after changing the process list, and `pm2 startup` once per server.
- Keep secrets out of git — use `.env` (gitignored, `chmod 600`) for development, systemd `EnvironmentFile`/cloud secret managers for production.
- Implement a `/health` endpoint that checks DB connectivity — used by deploy scripts and monitoring.
- Set `NODE_ENV=production` always in production environments.
- Use `npm ci` (not `npm install`) in deployments — installs exact versions from `package-lock.json`, faster and reproducible.

---

## 13. Security Considerations

- **`.env` file permissions**: `chmod 600`, owned by the application user — prevents other users on the system from reading secrets.
- **Never log secrets**: ensure `console.log`/error handlers don't accidentally print `process.env` or database connection strings.
- **Dependency vulnerabilities**: run `npm audit` regularly; consider `npm audit fix` and dependency update automation (Dependabot/Renovate).
- **Rate limiting**: implement at the nginx layer (`limit_req`) or application layer (`express-rate-limit`) to mitigate abuse/DoS.
- **CORS configuration**: ensure `cors` middleware is configured restrictively (not `origin: '*'`) for APIs handling authenticated requests.
- **Run as non-root user**: the Node.js process (whether via PM2 or systemd) should run as a dedicated non-root user (`deploy` or `nodeapp`), per Module 05 principles.

---

## 14. Hands-on Labs

### Lab 1 (Beginner): PM2 Basics

**Objective:** Run a simple Express app with PM2, verify auto-restart on crash.

**Steps:**
```bash
mkdir -p ~/pm2-lab && cd ~/pm2-lab
npm init -y
npm install express

cat > app.js << 'EOF'
const express = require('express');
const app = express();
app.get('/', (req, res) => res.send('Hello from PM2!'));
app.get('/crash', (req, res) => {
  res.send('Crashing...');
  process.exit(1);
});
app.listen(3000, () => console.log('Listening on 3000'));
EOF

sudo npm install -g pm2
pm2 start app.js --name lab-app
pm2 status

curl http://localhost:3000/
curl http://localhost:3000/crash
sleep 1
pm2 status     # should show 'restarts' incremented, status 'online'
pm2 logs lab-app --lines 20
```

**Expected Output:** After hitting `/crash`, `pm2 status` shows the app status returns to `online` with an incremented restart count — PM2 automatically restarted it.

**Troubleshooting:** If `pm2: command not found`, ensure global npm bin directory is in your `PATH`, or use `npx pm2`.

---

### Lab 2 (Intermediate): Graceful Shutdown and Cluster Mode

**Objective:** Implement SIGTERM handling and run in cluster mode.

**Steps:**
```bash
cd ~/pm2-lab
cat > app.js << 'EOF'
const express = require('express');
const app = express();

app.get('/', (req, res) => res.send(`Hello from PID ${process.pid}`));
app.get('/slow', async (req, res) => {
  await new Promise(r => setTimeout(r, 5000));
  res.send('Slow response done');
});

const server = app.listen(3000, '127.0.0.1', () => console.log(`PID ${process.pid} listening`));

process.on('SIGTERM', () => {
  console.log(`PID ${process.pid} received SIGTERM, closing...`);
  server.close(() => {
    console.log(`PID ${process.pid} closed gracefully`);
    process.exit(0);
  });
});
EOF

pm2 delete lab-app 2>/dev/null || true
pm2 start app.js --name lab-cluster -i 2

# Test load balancing - run multiple times, note different PIDs
for i in {1..6}; do curl -s http://localhost:3000/; echo; done

# Test graceful shutdown: start a slow request, then reload
curl http://localhost:3000/slow &
sleep 1
pm2 reload lab-cluster
wait
pm2 logs lab-cluster --lines 20
```

**Expected Output:** The 6 curl requests show responses from 2 different PIDs (round-robin across cluster workers). The `/slow` request started before `pm2 reload` completes successfully (graceful), and logs show "received SIGTERM" / "closed gracefully" messages.

**Troubleshooting:** If both workers show the SAME PID, cluster mode isn't active — check `pm2 status` shows `mode: cluster` and `instances: 2`.

---

### Lab 3 (Advanced): Full Stack — nginx Reverse Proxy + PM2 + Environment Variables

**Objective:** Set up nginx as a reverse proxy in front of a PM2-managed Node.js app, with environment-based configuration.

**Steps:**
```bash
cd ~/pm2-lab

# Environment file
cat > .env << 'EOF'
NODE_ENV=production
PORT=3000
APP_MESSAGE="Hello from production config"
EOF
chmod 600 .env

npm install dotenv

cat > app.js << 'EOF'
require('dotenv').config();
const express = require('express');
const app = express();

app.get('/', (req, res) => res.json({
  message: process.env.APP_MESSAGE,
  env: process.env.NODE_ENV,
  pid: process.pid
}));
app.get('/health', (req, res) => res.status(200).send('OK'));

const port = process.env.PORT || 3000;
const server = app.listen(port, '127.0.0.1', () => console.log(`Listening on ${port}`));

process.on('SIGTERM', () => server.close(() => process.exit(0)));
EOF

pm2 delete lab-cluster 2>/dev/null || true
pm2 start app.js --name lab-final
pm2 save

# Install and configure nginx
sudo apt install -y nginx
sudo tee /etc/nginx/sites-available/lab-final > /dev/null << 'EOF'
server {
    listen 8080;
    server_name _;

    location / {
        proxy_pass http://127.0.0.1:3000;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
    }
}
EOF

sudo ln -sf /etc/nginx/sites-available/lab-final /etc/nginx/sites-enabled/
sudo nginx -t
sudo systemctl reload nginx

# Test: access via nginx (8080), confirm Node is NOT directly reachable externally
curl http://localhost:8080/
curl http://localhost:8080/health

# Confirm Node only listens on localhost
ss -tlnp | grep 3000
```

**Expected Output:** `curl http://localhost:8080/` returns the JSON with `"env": "production"` via nginx proxying to the Node app on port 3000. `ss -tlnp | grep 3000` shows the Node process bound to `127.0.0.1:3000` (not `0.0.0.0`), confirming it's not directly internet-accessible.

**Troubleshooting:** If `curl localhost:8080` returns "502 Bad Gateway," the Node app isn't running or isn't listening on the expected port — check `pm2 status` and `pm2 logs`.

---

## 15. Mini Assignments

1. Write an `ecosystem.config.js` for an Express app that runs in cluster mode with `NODE_ENV=production`, restarts on crash, and limits memory to 500MB per worker (`max_memory_restart`).
2. Explain why a Node.js app should bind to `127.0.0.1` instead of `0.0.0.0` when running behind nginx, referencing Module 07 concepts.
3. Write the SIGTERM handler code for a Node.js app that needs to close both an HTTP server AND a MongoDB connection (mongoose) before exiting.
4. Research: what is the `cluster` module built into Node.js, and how does PM2's cluster mode relate to it?

---

## 16. Quiz Questions

1. **Why does a single Node.js process only utilize one CPU core, and how does PM2 cluster mode address this?**
   <details><summary>Answer</summary>Node.js runs JavaScript on a single-threaded event loop (Module 06) — even on a multi-core machine, one Node process uses only one core. PM2 cluster mode forks multiple Node.js worker processes (typically one per core via `-i max`), each running its own event loop, with PM2's master process load-balancing incoming connections across them via a shared listening socket — utilizing all available cores.</details>

2. **What is the key difference between `pm2 restart` and `pm2 reload` in cluster mode?**
   <details><summary>Answer</summary>`pm2 restart` stops and restarts ALL workers roughly simultaneously, causing a brief period where no workers are available (downtime). `pm2 reload` performs a rolling restart: it starts new workers with the updated code, waits for them to be ready, then stops old workers ONE AT A TIME — achieving zero-downtime deployment.</details>

3. **Why should a Node.js app behind nginx bind to `127.0.0.1:3000` rather than `0.0.0.0:3000`?**
   <details><summary>Answer</summary>Binding to `127.0.0.1` means the Node.js process only accepts connections from the local machine (i.e., from nginx running on the same host). Binding to `0.0.0.0` would make the Node process directly reachable from the internet on port 3000, bypassing nginx entirely — circumventing nginx's SSL termination, security headers, rate limiting, and potentially exposing an unencrypted HTTP endpoint with none of the proxy's protections.</details>

4. **What problem does a SIGTERM handler with `server.close()` solve during a deployment?**
   <details><summary>Answer</summary>Without it, when PM2/systemd sends SIGTERM during a restart/reload, the process terminates immediately — any in-flight HTTP requests are abruptly dropped (clients see connection errors), and database connections may be left in an inconsistent state. `server.close()` stops the server from accepting NEW connections but allows EXISTING in-flight requests to complete before the process exits, enabling zero-downtime deploys.</details>

5. **Why is committing a `.env` file to git a security problem even if you delete it in a later commit?**
   <details><summary>Answer</summary>Git retains full history — even after a file is deleted in a later commit, its contents remain accessible in the git history (via `git log`, `git show`, or simply checking out an earlier commit) unless the history itself is rewritten (e.g., `git filter-repo`) and all clones/forks are updated. Any secrets in that `.env` file (database passwords, API keys) should be considered compromised and ROTATED, not just removed from the latest commit.</details>

---

## 17. Interview Questions

1. **Q: Describe the full request path for a production Node.js API: from a user's browser to your application code and back. What's the role of each component?**
   **A:** (1) The user's browser sends an HTTPS request to the domain (e.g., `api.example.com`), resolved via DNS (Module 07) to the server's IP. (2) nginx, listening on port 443, terminates TLS (decrypts the request) — this is where the Let's Encrypt certificate (Project 4) is used. (3) nginx's `proxy_pass` directive forwards the request as plain HTTP to the Node.js app listening on `127.0.0.1:3000` — adding headers like `X-Forwarded-For` and `X-Forwarded-Proto` so the app knows the original client IP and that the original request was HTTPS. (4) The Node.js app (managed by PM2, possibly in cluster mode with multiple workers) processes the request — Express routing, middleware, business logic, database queries (e.g., to MongoDB). (5) The response flows back through nginx, which re-encrypts it (TLS) before sending to the client. Each layer has a distinct responsibility: nginx handles TLS/static files/proxying, PM2 handles process lifecycle/multi-core, Node/Express handles application logic.

2. **Q: Your team's Node.js API has been crashing intermittently in production, and PM2 restarts it, but users experience brief errors during the restart. How would you diagnose and improve this?**
   **A:** First, diagnose the CRASH itself: `pm2 logs <app> --lines 200` to find the stack trace/error causing the crash — common causes include unhandled promise rejections, uncaught exceptions in async code, or memory leaks leading to OOM kills (check `pm2 status` for memory before crash, cross-reference with `dmesg`/`journalctl` for OOM killer messages, Module 11). Add `process.on('unhandledRejection', ...)` and `process.on('uncaughtException', ...)` handlers to log these errors properly (and ideally fix the root cause) rather than letting them crash the process. To IMPROVE the restart experience: ensure the app runs in PM2 CLUSTER mode (`-i max`) — if one worker crashes, OTHER workers continue serving requests while PM2 restarts the crashed one, so users hitting healthy workers see no impact. Also implement the SIGTERM graceful shutdown handler so that planned restarts (deploys) don't drop in-flight requests. Long-term: add a `/health` endpoint and external monitoring/alerting so crashes are detected and investigated proactively.

3. **Q: Explain the role of environment variables in a 12-factor Node.js app, and how this evolves as you move from a single VM to Docker to Kubernetes.**
   **A:** The 12-factor principle is that configuration that varies between environments (database URLs, API keys, feature flags, `NODE_ENV`) should be injected via environment variables, NOT hardcoded or committed to version control — this allows the same code/build artifact to run in dev/staging/production with different configs. On a single VM: typically a `.env` file (loaded via `dotenv`, `chmod 600`) for development, and systemd's `EnvironmentFile` (Module 10) for production services — keeping secrets in a root-readable-only file separate from the app code. In Docker (Module 16): environment variables are passed via `docker run -e KEY=value` or `--env-file`, or defined in `docker-compose.yml` — the Docker image itself contains no secrets, making it safe to push to a registry. In Kubernetes (Module 17): configuration becomes ConfigMaps (non-sensitive) and Secrets (sensitive, base64-encoded and optionally encrypted at rest), injected into pods as environment variables or mounted files — often integrated with cloud secret managers (AWS Secrets Manager via the Secrets Store CSI Driver) for centralized rotation and access control. The principle is constant; the mechanism becomes more sophisticated and centrally managed at each layer.

4. **Q: A junior developer asks why you need nginx at all if Node.js/Express can serve HTTP directly and even handle HTTPS with the right certificates. How do you respond?**
   **A:** Technically, Express CAN serve HTTPS directly (`https.createServer` with cert/key), but in practice nginx (or another reverse proxy/load balancer) is preferred for several reasons: (1) **Separation of concerns** — TLS certificate management/renewal (Let's Encrypt auto-renewal) is handled independently of application deployments; restarting the Node app for a code deploy doesn't risk disrupting TLS. (2) **Performance** — nginx is highly optimized C code for serving static files, handling many concurrent connections, and TLS termination — far more efficient than Node.js doing the same. (3) **Multiple apps on one server** — nginx can route different domains/paths to different Node.js apps/ports (or even different languages/frameworks) based on `server_name`/`location` blocks. (4) **Additional features** — rate limiting, request buffering, gzip compression, security headers, and basic DDoS mitigation are mature and battle-tested in nginx. (5) **Defense in depth** — the Node.js process never directly faces the internet (binds to `127.0.0.1`), reducing attack surface. This pattern (app server behind a reverse proxy) is so standard it's the default assumption in most production architectures, including being conceptually how Kubernetes Ingress controllers work.

5. **Q: How would you set up zero-downtime deployments for a Node.js app on a single VM (no Kubernetes)?**
   **A:** Use PM2 in cluster mode (`pm2 start ecosystem.config.js -i max`) so multiple worker processes serve traffic. Deployment script: (1) pull new code, (2) `npm ci --production` to install exact dependencies, (3) `pm2 reload ecosystem.config.js --env production` — PM2 performs a rolling restart, starting new workers with new code and stopping old workers one-by-one, only after new workers signal they're ready (`listen` event) — at no point are ALL workers down. (4) Run a health check (`curl /health`) after reload to verify the new version is functioning; if it fails, roll back by reverting the code and reloading again. For database migrations, ensure they're BACKWARD COMPATIBLE with the previous code version during the brief period both old and new workers might be running (or run migrations as a separate, careful step before code deploy). This is essentially a single-server approximation of what Kubernetes rolling updates do automatically across multiple nodes.

---

## 18. Advanced Topics

- **Node.js `cluster` module**: the built-in primitive PM2's cluster mode is built on top of.
- **Worker threads**: for CPU-intensive tasks that shouldn't block the event loop (different from cluster mode's process-based parallelism).
- **`pm2-logrotate`**: PM2 module for automatic log rotation (complements Module 11's `logrotate`).
- **Blue-green and canary deployments**: more advanced zero-downtime strategies beyond rolling reload, often implemented via load balancer configuration or Kubernetes.
- **APM tools**: New Relic, Datadog APM, or open-source alternatives for application performance monitoring beyond basic PM2/systemd metrics.
- **HTTP/2 and WebSockets through nginx**: configuration considerations for `proxy_set_header Upgrade`/`Connection` directives (as shown in the nginx config above).

---

## 19. Summary

- PM2 provides process management (auto-restart, cluster mode, startup scripts) for Node.js apps on VM-based deployments — conceptually similar to systemd but Node-specific.
- Node.js apps should bind to `127.0.0.1` and sit behind nginx, which handles TLS termination, static files, and proxying.
- Environment variables (12-factor principle) keep configuration and secrets out of code — `.env` for dev, `EnvironmentFile`/secret managers for production.
- SIGTERM handlers enable graceful shutdown — essential for zero-downtime deploys and a direct prerequisite for Kubernetes compatibility.
- This module is the conceptual bridge: everything here (process management, env vars, reverse proxying, graceful shutdown) is what Docker and Kubernetes automate and standardize at scale.

**Connects To:**
- **Docker** → containerizing this exact setup — Dockerfile `CMD`, `ENV`, `HEALTHCHECK` (Module 16).
- **Kubernetes** → readiness/liveness probes (the `/health` endpoint), `Deployment` rolling updates (replacing `pm2 reload`), ConfigMaps/Secrets (Module 17).
- **AWS** → deploying this stack on EC2, Secrets Manager for env vars (Module 18).
- **CI/CD** → automating the deployment script shown here (Module 19).

**Previous module:** [Module 14 — Storage and Disks](../module-14-storage-and-disks/README.md) | **Next module:** [Module 16 — Linux for Docker](../module-16-linux-for-docker/README.md)

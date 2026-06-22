# Docker for Automation Engineering

Docker transforms automation deployments from "works on my machine" into reproducible, portable, and scalable systems. For n8n specifically, Docker solves the dependency management problem, enables horizontal scaling, and provides the isolation needed for production.

## Why Docker for Automation?

Without Docker, deploying n8n means:
- Managing Node.js version conflicts across servers
- Manual dependency installation that drifts over time
- No isolation between n8n and other services
- Difficult rollbacks when updates break things
- Inconsistent environments between dev/staging/prod

With Docker:
- Identical environment from laptop to production
- One-command deployments and rollbacks
- Resource limits prevent one service starving others
- Health checks enable automatic restarts
- Compose files become your infrastructure documentation

---

## Core Concepts for Node Developers

If you know npm, think of Docker images like `node_modules` — they bundle everything needed. A container is a running instance of an image (like a running Node process from a module).

```
Image = Blueprint (like a class)
Container = Running instance (like an object)
Registry = npm registry but for images (Docker Hub, ECR, GCR)
Volume = Persistent storage that survives container restarts
Network = How containers talk to each other
```

---

## Architecture: Production n8n Stack

```
┌─────────────────────────────────────────────────────────────┐
│                     Docker Host / VM                        │
│                                                             │
│  ┌──────────────┐    ┌──────────────┐    ┌──────────────┐  │
│  │    Nginx     │    │     n8n      │    │  PostgreSQL  │  │
│  │  (reverse    │───▶│  (app + UI)  │───▶│  (database)  │  │
│  │   proxy)     │    │  port 5678   │    │  port 5432   │  │
│  │  port 80/443 │    └──────────────┘    └──────────────┘  │
│  └──────────────┘           │                              │
│                             ▼                              │
│                    ┌──────────────┐                        │
│                    │    Redis     │                        │
│                    │   (queue)    │                        │
│                    │  port 6379   │                        │
│                    └──────────────┘                        │
│                                                             │
│  Volumes:  n8n_data  postgres_data  redis_data             │
│  Networks: automation_net (internal)                       │
└─────────────────────────────────────────────────────────────┘
```

---

## Step 1: Basic n8n Docker Setup

Start here to understand the fundamentals before moving to production compose:

```bash
# Pull and run n8n (development only — no persistence)
docker run -it --rm \
  --name n8n \
  -p 5678:5678 \
  docker.n8n.io/n8nio/n8n

# Run with a named volume for persistence
docker run -d \
  --name n8n \
  -p 5678:5678 \
  -v n8n_data:/home/node/.n8n \
  -e N8N_BASIC_AUTH_ACTIVE=true \
  -e N8N_BASIC_AUTH_USER=admin \
  -e N8N_BASIC_AUTH_PASSWORD=changeme \
  docker.n8n.io/n8nio/n8n

# Check logs
docker logs n8n -f

# Stop and remove
docker stop n8n && docker rm n8n
```

---

## Step 2: Production docker-compose.yml

Save this as `docker-compose.yml` in your project root:

```yaml
version: '3.8'

services:
  # ─── Reverse Proxy ───────────────────────────────────────────
  nginx:
    image: nginx:1.25-alpine
    container_name: n8n_nginx
    restart: unless-stopped
    ports:
      - "80:80"
      - "443:443"
    volumes:
      - ./nginx/nginx.conf:/etc/nginx/nginx.conf:ro
      - ./nginx/ssl:/etc/nginx/ssl:ro
      - nginx_logs:/var/log/nginx
    depends_on:
      n8n:
        condition: service_healthy
    networks:
      - automation_net
    healthcheck:
      test: ["CMD", "nginx", "-t"]
      interval: 30s
      timeout: 10s
      retries: 3

  # ─── n8n Application ─────────────────────────────────────────
  n8n:
    image: docker.n8n.io/n8nio/n8n:latest
    container_name: n8n_app
    restart: unless-stopped
    environment:
      # Database
      - DB_TYPE=postgresdb
      - DB_POSTGRESDB_HOST=postgres
      - DB_POSTGRESDB_PORT=5432
      - DB_POSTGRESDB_DATABASE=${POSTGRES_DB:-n8n}
      - DB_POSTGRESDB_USER=${POSTGRES_USER:-n8n}
      - DB_POSTGRESDB_PASSWORD=${POSTGRES_PASSWORD}
      # Queue mode (enables Redis-backed job queue)
      - EXECUTIONS_MODE=queue
      - QUEUE_BULL_REDIS_HOST=redis
      - QUEUE_BULL_REDIS_PORT=6379
      - QUEUE_BULL_REDIS_PASSWORD=${REDIS_PASSWORD}
      # n8n config
      - N8N_HOST=${N8N_HOST:-localhost}
      - N8N_PORT=5678
      - N8N_PROTOCOL=${N8N_PROTOCOL:-https}
      - WEBHOOK_URL=${WEBHOOK_URL}
      - N8N_ENCRYPTION_KEY=${N8N_ENCRYPTION_KEY}
      # Auth
      - N8N_USER_MANAGEMENT_JWT_SECRET=${JWT_SECRET}
      # Logging
      - N8N_LOG_LEVEL=info
      - N8N_LOG_OUTPUT=console
      # Execution data pruning
      - EXECUTIONS_DATA_PRUNE=true
      - EXECUTIONS_DATA_MAX_AGE=720
      - EXECUTIONS_DATA_PRUNE_MAX_COUNT=50000
      # Timezone
      - GENERIC_TIMEZONE=${TIMEZONE:-UTC}
      - TZ=${TIMEZONE:-UTC}
    volumes:
      - n8n_data:/home/node/.n8n
      - n8n_files:/files
    depends_on:
      postgres:
        condition: service_healthy
      redis:
        condition: service_healthy
    networks:
      - automation_net
    healthcheck:
      test: ["CMD-SHELL", "wget -qO- http://localhost:5678/healthz || exit 1"]
      interval: 30s
      timeout: 10s
      retries: 5
      start_period: 60s

  # ─── n8n Worker (processes queued jobs) ──────────────────────
  n8n_worker:
    image: docker.n8n.io/n8nio/n8n:latest
    container_name: n8n_worker
    restart: unless-stopped
    command: worker
    environment:
      # Same DB and Redis config as n8n
      - DB_TYPE=postgresdb
      - DB_POSTGRESDB_HOST=postgres
      - DB_POSTGRESDB_PORT=5432
      - DB_POSTGRESDB_DATABASE=${POSTGRES_DB:-n8n}
      - DB_POSTGRESDB_USER=${POSTGRES_USER:-n8n}
      - DB_POSTGRESDB_PASSWORD=${POSTGRES_PASSWORD}
      - EXECUTIONS_MODE=queue
      - QUEUE_BULL_REDIS_HOST=redis
      - QUEUE_BULL_REDIS_PORT=6379
      - QUEUE_BULL_REDIS_PASSWORD=${REDIS_PASSWORD}
      - N8N_ENCRYPTION_KEY=${N8N_ENCRYPTION_KEY}
      - GENERIC_TIMEZONE=${TIMEZONE:-UTC}
      - TZ=${TIMEZONE:-UTC}
      # Worker-specific
      - QUEUE_WORKER_TIMEOUT=300
      - N8N_LOG_LEVEL=info
    volumes:
      - n8n_data:/home/node/.n8n
      - n8n_files:/files
    depends_on:
      postgres:
        condition: service_healthy
      redis:
        condition: service_healthy
      n8n:
        condition: service_healthy
    networks:
      - automation_net
    deploy:
      replicas: 2
      resources:
        limits:
          cpus: '1.0'
          memory: 1G
        reservations:
          cpus: '0.25'
          memory: 256M

  # ─── PostgreSQL ───────────────────────────────────────────────
  postgres:
    image: postgres:16-alpine
    container_name: n8n_postgres
    restart: unless-stopped
    environment:
      - POSTGRES_DB=${POSTGRES_DB:-n8n}
      - POSTGRES_USER=${POSTGRES_USER:-n8n}
      - POSTGRES_PASSWORD=${POSTGRES_PASSWORD}
      - POSTGRES_INITDB_ARGS=--auth-host=scram-sha-256
    volumes:
      - postgres_data:/var/lib/postgresql/data
      - ./postgres/init.sql:/docker-entrypoint-initdb.d/init.sql:ro
    networks:
      - automation_net
    healthcheck:
      test: ["CMD-SHELL", "pg_isready -U ${POSTGRES_USER:-n8n} -d ${POSTGRES_DB:-n8n}"]
      interval: 10s
      timeout: 5s
      retries: 5
      start_period: 30s
    # Don't expose externally — access via n8n only
    # ports:
    #   - "5432:5432"

  # ─── Redis ────────────────────────────────────────────────────
  redis:
    image: redis:7-alpine
    container_name: n8n_redis
    restart: unless-stopped
    command: >
      redis-server
      --requirepass ${REDIS_PASSWORD}
      --appendonly yes
      --appendfsync everysec
      --maxmemory 512mb
      --maxmemory-policy allkeys-lru
    volumes:
      - redis_data:/data
    networks:
      - automation_net
    healthcheck:
      test: ["CMD", "redis-cli", "-a", "${REDIS_PASSWORD}", "ping"]
      interval: 10s
      timeout: 5s
      retries: 5
    # Don't expose externally
    # ports:
    #   - "6379:6379"

# ─── Volumes ─────────────────────────────────────────────────────
volumes:
  n8n_data:
    driver: local
  n8n_files:
    driver: local
  postgres_data:
    driver: local
  redis_data:
    driver: local
  nginx_logs:
    driver: local

# ─── Networks ────────────────────────────────────────────────────
networks:
  automation_net:
    driver: bridge
    ipam:
      config:
        - subnet: 172.20.0.0/16
```

---

## Step 3: Environment File (.env)

Never commit credentials to source control. Create `.env` in the same directory:

```bash
# .env — add to .gitignore immediately
# Generate encryption key: openssl rand -hex 32
N8N_ENCRYPTION_KEY=your-32-char-hex-encryption-key-here

# Generate JWT secret: openssl rand -hex 32
JWT_SECRET=your-jwt-secret-here

# Database
POSTGRES_DB=n8n
POSTGRES_USER=n8n
POSTGRES_PASSWORD=strong-random-password-here

# Redis
REDIS_PASSWORD=strong-redis-password-here

# n8n public URL
N8N_HOST=automation.yourdomain.com
N8N_PROTOCOL=https
WEBHOOK_URL=https://automation.yourdomain.com/

# Timezone
TIMEZONE=America/New_York
```

```bash
# .gitignore
.env
*.env.local
ssl/
```

---

## Step 4: Nginx Configuration

Create `nginx/nginx.conf`:

```nginx
events {
    worker_connections 1024;
}

http {
    # Rate limiting
    limit_req_zone $binary_remote_addr zone=webhook:10m rate=30r/m;
    limit_req_zone $binary_remote_addr zone=ui:10m rate=10r/s;

    upstream n8n_backend {
        server n8n:5678;
        keepalive 32;
    }

    # HTTP → HTTPS redirect
    server {
        listen 80;
        server_name automation.yourdomain.com;
        return 301 https://$host$request_uri;
    }

    # HTTPS
    server {
        listen 443 ssl http2;
        server_name automation.yourdomain.com;

        ssl_certificate /etc/nginx/ssl/fullchain.pem;
        ssl_certificate_key /etc/nginx/ssl/privkey.pem;
        ssl_protocols TLSv1.2 TLSv1.3;
        ssl_ciphers HIGH:!aNULL:!MD5;
        ssl_session_cache shared:SSL:10m;

        # Security headers
        add_header X-Frame-Options SAMEORIGIN;
        add_header X-Content-Type-Options nosniff;
        add_header X-XSS-Protection "1; mode=block";
        add_header Strict-Transport-Security "max-age=31536000; includeSubDomains";

        # Webhook endpoints — higher rate limit
        location /webhook/ {
            limit_req zone=webhook burst=20 nodelay;
            proxy_pass http://n8n_backend;
            proxy_http_version 1.1;
            proxy_set_header Upgrade $http_upgrade;
            proxy_set_header Connection 'upgrade';
            proxy_set_header Host $host;
            proxy_set_header X-Real-IP $remote_addr;
            proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
            proxy_set_header X-Forwarded-Proto $scheme;
            proxy_read_timeout 300s;
            proxy_connect_timeout 75s;
        }

        # UI and API
        location / {
            limit_req zone=ui burst=50 nodelay;
            proxy_pass http://n8n_backend;
            proxy_http_version 1.1;
            proxy_set_header Upgrade $http_upgrade;
            proxy_set_header Connection 'upgrade';
            proxy_set_header Host $host;
            proxy_set_header X-Real-IP $remote_addr;
            proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
            proxy_set_header X-Forwarded-Proto $scheme;
            proxy_read_timeout 86400s;  # Long for SSE connections
        }
    }
}
```

---

## Step 5: Deploy Commands

```bash
# First-time setup
cp .env.example .env
# Edit .env with real values
nano .env

# Generate required secrets
echo "N8N_ENCRYPTION_KEY=$(openssl rand -hex 32)"
echo "JWT_SECRET=$(openssl rand -hex 32)"
echo "POSTGRES_PASSWORD=$(openssl rand -base64 24)"
echo "REDIS_PASSWORD=$(openssl rand -base64 24)"

# Start all services (detached)
docker compose up -d

# Watch startup logs
docker compose logs -f

# Check all services are healthy
docker compose ps

# Scale workers up
docker compose up -d --scale n8n_worker=4

# Update n8n to latest
docker compose pull n8n n8n_worker
docker compose up -d --no-deps n8n n8n_worker

# Rolling restart (zero downtime with multiple workers)
docker compose up -d --no-deps --scale n8n_worker=4 n8n_worker

# Stop everything (preserves volumes)
docker compose down

# Stop and wipe all data (DANGER — development only)
docker compose down -v
```

---

## Health Checks Explained

Health checks tell Docker when a container is truly ready (not just started):

```yaml
healthcheck:
  # Command to run inside the container
  test: ["CMD-SHELL", "wget -qO- http://localhost:5678/healthz || exit 1"]
  # How often to run the check
  interval: 30s
  # How long to wait for a response
  timeout: 10s
  # How many failures before marking unhealthy
  retries: 5
  # Grace period at startup before checks begin
  start_period: 60s
```

```bash
# Monitor health status
docker inspect --format='{{.State.Health.Status}}' n8n_app

# Get health check history
docker inspect --format='{{json .State.Health}}' n8n_app | jq

# Watch all container health
watch -n 5 'docker compose ps'
```

---

## Volume Management

```bash
# List volumes
docker volume ls | grep n8n

# Inspect a volume (find mount point)
docker volume inspect n8n_data

# Back up a volume to a tar file
docker run --rm \
  -v n8n_data:/source:ro \
  -v $(pwd)/backups:/backup \
  alpine tar czf /backup/n8n_data_$(date +%Y%m%d).tar.gz -C /source .

# Restore a volume from backup
docker run --rm \
  -v n8n_data:/target \
  -v $(pwd)/backups:/backup \
  alpine tar xzf /backup/n8n_data_20240115.tar.gz -C /target

# Copy file into running container
docker cp ./custom-config.json n8n_app:/home/node/.n8n/

# Copy file out of container
docker cp n8n_app:/home/node/.n8n/config ./config-backup.json
```

---

## CI/CD with Docker

### GitHub Actions deployment workflow

```yaml
# .github/workflows/deploy.yml
name: Deploy n8n

on:
  push:
    branches: [main]
  workflow_dispatch:

jobs:
  deploy:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4

      - name: Build custom n8n image (if using custom nodes)
        if: hashFiles('Dockerfile') != ''
        run: |
          docker build -t ghcr.io/${{ github.repository }}/n8n:${{ github.sha }} .
          docker push ghcr.io/${{ github.repository }}/n8n:${{ github.sha }}

      - name: Deploy to production
        uses: appleboy/ssh-action@v1
        with:
          host: ${{ secrets.PROD_HOST }}
          username: ${{ secrets.PROD_USER }}
          key: ${{ secrets.PROD_SSH_KEY }}
          script: |
            cd /opt/n8n
            docker compose pull
            docker compose up -d --remove-orphans
            docker compose ps
            # Verify health
            sleep 30
            docker inspect --format='{{.State.Health.Status}}' n8n_app
```

### Custom Dockerfile (when adding community nodes)

```dockerfile
# Dockerfile
FROM docker.n8n.io/n8nio/n8n:latest

# Switch to root to install packages
USER root

# Install custom nodes
RUN cd /usr/local/lib/node_modules/n8n && \
    npm install \
      n8n-nodes-base \
      @n8n-community/n8n-nodes-python \
      n8n-nodes-browserless

# Switch back to node user
USER node
```

---

## Image Update Strategy

```bash
# Check current image version
docker inspect n8n_app | jq '.[0].Config.Image'

# Pull only (don't restart yet)
docker compose pull n8n

# See what changed
docker compose pull --quiet n8n && echo "New image available"

# Blue-green update pattern
# 1. Start new worker alongside old
docker compose up -d --scale n8n_worker=4 n8n_worker
# 2. Old workers finish current jobs (draining)
# 3. Update image reference in compose
# 4. Restart main n8n
docker compose up -d --no-deps n8n
# 5. New workers pick up new image
docker compose up -d --no-deps --scale n8n_worker=2 n8n_worker

# Pin to specific version in production (don't use 'latest' in prod)
# docker-compose.yml:
# image: docker.n8n.io/n8nio/n8n:1.30.1
```

---

## Common Mistakes

**1. Using `latest` tag in production**
```yaml
# BAD — unpredictable updates
image: docker.n8n.io/n8nio/n8n:latest

# GOOD — pin version, update intentionally
image: docker.n8n.io/n8nio/n8n:1.30.1
```

**2. Storing secrets in compose file**
```yaml
# BAD
environment:
  - N8N_ENCRYPTION_KEY=hardcoded-secret

# GOOD — use .env file or Docker secrets
environment:
  - N8N_ENCRYPTION_KEY=${N8N_ENCRYPTION_KEY}
```

**3. No resource limits (allows runaway workflows to starve the host)**
```yaml
# Add to each service
deploy:
  resources:
    limits:
      cpus: '2.0'
      memory: 2G
```

**4. Exposing databases to the internet**
```yaml
# BAD — postgres accessible from outside Docker
ports:
  - "5432:5432"

# GOOD — only other containers can reach it
# (no ports mapping for postgres)
networks:
  - automation_net
```

**5. Not testing restore procedures**
Backups are only valuable if restores work. Test monthly.

---

## Best Practices

- Pin image versions in production; use `latest` only in dev
- Store all secrets in `.env` or a secrets manager (AWS Secrets Manager, Vault)
- Set resource limits on every container to prevent runaway processes
- Never expose Redis or PostgreSQL ports externally
- Use `restart: unless-stopped` (not `always`) so intentional stops are respected
- Health checks with `depends_on: condition: service_healthy` prevent startup race conditions
- Log to stdout/stderr and collect with a log aggregator — don't write log files inside containers
- Use named volumes, not bind mounts, for database data in production
- Keep `docker-compose.yml` in version control; keep `.env` out of it

---

## Further Reading

- [n8n Docker documentation](https://docs.n8n.io/hosting/installation/docker/)
- [Docker Compose specification](https://docs.docker.com/compose/compose-file/)
- [Docker security best practices](https://docs.docker.com/develop/security-best-practices/)
- [PostgreSQL Docker image docs](https://hub.docker.com/_/postgres)
- [Redis Docker image docs](https://hub.docker.com/_/redis)
- [Nginx Docker image docs](https://hub.docker.com/_/nginx)

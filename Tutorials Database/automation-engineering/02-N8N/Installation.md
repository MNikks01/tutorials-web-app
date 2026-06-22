# n8n — Installation

## Overview

n8n can be installed four ways: npx (quick test), npm global (local dev), Docker (recommended for production), and n8n Cloud (managed). This guide covers each method with production-ready configurations.

## Method 1: npx (Quickstart)

Runs n8n without installing it. Data is lost when you stop.

```bash
npx n8n
```

Opens at `http://localhost:5678`. Good for a 5-minute demo, nothing else.

## Method 2: npm Global Install

```bash
npm install n8n -g
n8n start
```

Data persists in `~/.n8n/`. Good for local development.

**Set a custom port:**
```bash
N8N_PORT=5679 n8n start
```

## Method 3: Docker (Recommended)

### Basic Docker Run
```bash
docker run -d \
  --name n8n \
  -p 5678:5678 \
  -v n8n_data:/home/node/.n8n \
  -e N8N_SECURE_COOKIE=false \
  docker.n8n.io/n8nio/n8n
```

### Production Docker Compose

```yaml
# docker-compose.yml
version: '3.8'

services:
  n8n:
    image: docker.n8n.io/n8nio/n8n
    restart: always
    ports:
      - "5678:5678"
    environment:
      # Database
      - DB_TYPE=postgresdb
      - DB_POSTGRESDB_HOST=postgres
      - DB_POSTGRESDB_PORT=5432
      - DB_POSTGRESDB_DATABASE=n8n
      - DB_POSTGRESDB_USER=n8n
      - DB_POSTGRESDB_PASSWORD=${POSTGRES_PASSWORD}
      
      # Security
      - N8N_ENCRYPTION_KEY=${ENCRYPTION_KEY}
      - N8N_BASIC_AUTH_ACTIVE=true
      - N8N_BASIC_AUTH_USER=${N8N_USER}
      - N8N_BASIC_AUTH_PASSWORD=${N8N_PASSWORD}
      
      # Webhook URL (critical for production)
      - WEBHOOK_URL=https://n8n.yourdomain.com/
      - N8N_HOST=n8n.yourdomain.com
      - N8N_PROTOCOL=https
      
      # Execution settings
      - EXECUTIONS_DATA_PRUNE=true
      - EXECUTIONS_DATA_MAX_AGE=168  # 7 days
      
      # Timezone
      - GENERIC_TIMEZONE=America/New_York
      - TZ=America/New_York
    volumes:
      - n8n_data:/home/node/.n8n
    depends_on:
      postgres:
        condition: service_healthy
    networks:
      - n8n-net

  postgres:
    image: postgres:16-alpine
    restart: always
    environment:
      - POSTGRES_USER=n8n
      - POSTGRES_PASSWORD=${POSTGRES_PASSWORD}
      - POSTGRES_DB=n8n
    volumes:
      - postgres_data:/var/lib/postgresql/data
    healthcheck:
      test: ["CMD-SHELL", "pg_isready -U n8n"]
      interval: 10s
      timeout: 5s
      retries: 5
    networks:
      - n8n-net

volumes:
  n8n_data:
  postgres_data:

networks:
  n8n-net:
```

**Environment file (.env):**
```bash
POSTGRES_PASSWORD=your_secure_password_here
ENCRYPTION_KEY=$(openssl rand -hex 32)
N8N_USER=admin
N8N_PASSWORD=your_admin_password
```

**Start:**
```bash
docker compose up -d
```

### Queue Mode (Scaling with Workers)

```yaml
# docker-compose-queue.yml
version: '3.8'

services:
  n8n-main:
    image: docker.n8n.io/n8nio/n8n
    restart: always
    ports:
      - "5678:5678"
    environment:
      - EXECUTIONS_MODE=queue
      - QUEUE_BULL_REDIS_HOST=redis
      - DB_TYPE=postgresdb
      - DB_POSTGRESDB_HOST=postgres
      - DB_POSTGRESDB_DATABASE=n8n
      - DB_POSTGRESDB_USER=n8n
      - DB_POSTGRESDB_PASSWORD=${POSTGRES_PASSWORD}
      - N8N_ENCRYPTION_KEY=${ENCRYPTION_KEY}
    depends_on:
      - postgres
      - redis

  n8n-worker:
    image: docker.n8n.io/n8nio/n8n
    restart: always
    command: worker
    environment:
      - EXECUTIONS_MODE=queue
      - QUEUE_BULL_REDIS_HOST=redis
      - DB_TYPE=postgresdb
      - DB_POSTGRESDB_HOST=postgres
      - DB_POSTGRESDB_DATABASE=n8n
      - DB_POSTGRESDB_USER=n8n
      - DB_POSTGRESDB_PASSWORD=${POSTGRES_PASSWORD}
      - N8N_ENCRYPTION_KEY=${ENCRYPTION_KEY}
    depends_on:
      - postgres
      - redis
    deploy:
      replicas: 2  # Scale workers as needed

  postgres:
    image: postgres:16-alpine
    restart: always
    environment:
      - POSTGRES_USER=n8n
      - POSTGRES_PASSWORD=${POSTGRES_PASSWORD}
      - POSTGRES_DB=n8n
    volumes:
      - postgres_data:/var/lib/postgresql/data

  redis:
    image: redis:7-alpine
    restart: always
    volumes:
      - redis_data:/data

volumes:
  postgres_data:
  redis_data:
```

## Method 4: n8n Cloud

1. Go to [app.n8n.cloud](https://app.n8n.cloud)
2. Sign up for a free trial
3. Your instance is ready immediately

No infrastructure to manage. Automatic updates, backups, and SSL.

## Essential Environment Variables

| Variable | Purpose | Default |
|----------|---------|---------|
| `N8N_ENCRYPTION_KEY` | Encrypts credentials at rest | Auto-generated |
| `WEBHOOK_URL` | Base URL for webhook triggers | `http://localhost:5678` |
| `DB_TYPE` | Database engine | `sqlite` |
| `EXECUTIONS_MODE` | `regular` or `queue` | `regular` |
| `N8N_LOG_LEVEL` | `info`, `warn`, `error`, `debug` | `info` |
| `N8N_METRICS` | Enable Prometheus metrics | `false` |
| `N8N_DIAGNOSTICS_ENABLED` | Telemetry | `true` |

## Post-Installation Checklist

1. Set `N8N_ENCRYPTION_KEY` and **back it up** — losing this means losing all credential data
2. Configure `WEBHOOK_URL` to your public domain
3. Set up SSL (use Traefik, Caddy, or nginx as reverse proxy)
4. Enable execution pruning to prevent database bloat
5. Create your first user account
6. Test a simple webhook workflow to verify external connectivity

## Common Mistakes

1. **Not setting WEBHOOK_URL** — webhooks use localhost URLs and fail in production
2. **Losing the encryption key** — credentials become unrecoverable
3. **Using SQLite in production** — switch to PostgreSQL for any serious use
4. **Not pruning executions** — database grows indefinitely and slows down
5. **Running as root in Docker** — n8n runs as user `node` (UID 1000); volume permissions must match

## Practice Exercises

1. Install n8n locally with `npx n8n` and explore the UI
2. Set up the production Docker Compose from this guide
3. Configure a reverse proxy (Caddy is simplest) with automatic SSL
4. Test webhook connectivity from an external service

## Further Reading

- [n8n Docker Installation Guide](https://docs.n8n.io/hosting/installation/docker/)
- [n8n Environment Variables Reference](https://docs.n8n.io/hosting/configuration/environment-variables/)
- [n8n Queue Mode Setup](https://docs.n8n.io/hosting/scaling/queue-mode/)

# Module 53: Databases with Docker

## Introduction

Docker provides consistent, reproducible database environments. In development, it eliminates "works on my machine." In production, it simplifies deployment but adds complexity around persistence, networking, and resource management.

## Core Concepts

### Docker Compose for Development

```yaml
# docker-compose.yml — Full MERN stack with multiple databases
version: '3.8'

services:
  postgres:
    image: postgres:16-alpine
    restart: unless-stopped
    environment:
      POSTGRES_DB: myapp
      POSTGRES_USER: myapp
      POSTGRES_PASSWORD: ${POSTGRES_PASSWORD}
    ports:
      - "5432:5432"
    volumes:
      - postgres_data:/var/lib/postgresql/data
      - ./init-scripts/postgres:/docker-entrypoint-initdb.d
    healthcheck:
      test: ["CMD-SHELL", "pg_isready -U myapp"]
      interval: 10s
      timeout: 5s
      retries: 5

  mongo1:
    image: mongo:7
    command: mongod --replSet rs0 --bind_ip_all
    ports:
      - "27017:27017"
    volumes:
      - mongo1_data:/data/db
    healthcheck:
      test: echo "try { rs.status() } catch (err) { rs.initiate({_id:'rs0',members:[{_id:0,host:'mongo1:27017'}]}) }" | mongosh --quiet
      interval: 10s
      timeout: 10s
      retries: 5

  redis:
    image: redis:7-alpine
    command: redis-server --appendonly yes --requirepass ${REDIS_PASSWORD}
    ports:
      - "6379:6379"
    volumes:
      - redis_data:/data
    healthcheck:
      test: ["CMD", "redis-cli", "-a", "${REDIS_PASSWORD}", "ping"]
      interval: 10s
      timeout: 5s
      retries: 5

  elasticsearch:
    image: elasticsearch:8.12.0
    environment:
      - discovery.type=single-node
      - xpack.security.enabled=false
      - "ES_JAVA_OPTS=-Xms512m -Xmx512m"
    ports:
      - "9200:9200"
    volumes:
      - es_data:/usr/share/elasticsearch/data

  app:
    build: .
    ports:
      - "3000:3000"
    environment:
      DATABASE_URL: postgresql://myapp:${POSTGRES_PASSWORD}@postgres:5432/myapp
      MONGODB_URI: mongodb://mongo1:27017/myapp?replicaSet=rs0
      REDIS_URL: redis://:${REDIS_PASSWORD}@redis:6379
      ELASTICSEARCH_URL: http://elasticsearch:9200
    depends_on:
      postgres:
        condition: service_healthy
      mongo1:
        condition: service_healthy
      redis:
        condition: service_healthy

volumes:
  postgres_data:
  mongo1_data:
  redis_data:
  es_data:
```

### Dockerfile for Node.js App

```dockerfile
FROM node:20-alpine AS builder
WORKDIR /app
COPY package*.json ./
RUN npm ci --only=production

FROM node:20-alpine
WORKDIR /app
COPY --from=builder /app/node_modules ./node_modules
COPY . .
EXPOSE 3000
USER node
CMD ["node", "server.js"]
```

### Database Initialization Scripts

```sql
-- init-scripts/postgres/01-schema.sql
-- Automatically run on first container start
CREATE TABLE IF NOT EXISTS users (
    id SERIAL PRIMARY KEY,
    email VARCHAR(255) UNIQUE NOT NULL,
    name VARCHAR(255) NOT NULL,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS orders (
    id SERIAL PRIMARY KEY,
    user_id INTEGER REFERENCES users(id),
    total DECIMAL(10,2) NOT NULL,
    status VARCHAR(50) DEFAULT 'pending',
    created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_orders_user_id ON orders(user_id);
```

### Volume Management

```bash
# List volumes
docker volume ls

# Backup database from container
docker exec myapp-postgres-1 pg_dump -U myapp myapp > backup.sql

# Restore
cat backup.sql | docker exec -i myapp-postgres-1 psql -U myapp myapp

# ⚠️ Remove volumes (DESTROYS DATA)
docker compose down -v
```

### Resource Limits

```yaml
services:
  postgres:
    image: postgres:16
    deploy:
      resources:
        limits:
          cpus: '2.0'
          memory: 4G
        reservations:
          cpus: '1.0'
          memory: 2G
    command: >
      postgres
        -c shared_buffers=1GB
        -c effective_cache_size=3GB
        -c work_mem=32MB
        -c max_connections=100
```

## Common Mistakes

1. **No volumes** — container restart loses all data
2. **Using `latest` tag** — unpredictable version changes
3. **Not setting resource limits** — database consumes all host memory
4. **Exposing database ports in production** — use internal Docker networks
5. **Running migrations in Dockerfile** — migrations should be separate

## Best Practices

1. Always use named volumes for database data
2. Pin specific image versions (`postgres:16.2-alpine`, not `latest`)
3. Use health checks for dependency ordering
4. Use `.env` files for credentials (not committed to git)
5. Set resource limits matching your database configuration
6. Use multi-stage builds for application images

## Interview Questions

1. **Q: How would you set up a local development environment with multiple databases?**
   A: Docker Compose with services for each database (PostgreSQL, MongoDB, Redis, Elasticsearch). Named volumes for persistence. Health checks so the app waits for databases. `.env` file for credentials. Init scripts for schema. Single `docker compose up` starts everything.

2. **Q: What are the challenges of running databases in Docker in production?**
   A: Data persistence (volumes must survive container lifecycle), resource management (memory/CPU limits matching DB config), networking (don't expose ports publicly), backups (must backup from within container or mount to host), and orchestration (use K8s StatefulSets or managed services instead of plain Docker in production).

## Summary

Docker makes local database setup trivial: `docker compose up` gives you PostgreSQL, MongoDB, Redis, and Elasticsearch with proper volumes, health checks, and networking. Use named volumes for persistence, pin versions, set resource limits, and keep credentials in `.env` files. For production, use Kubernetes or managed services.

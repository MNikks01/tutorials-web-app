# Lab 02 (Intermediate) — Multi-Network Stack with Healthchecks and `depends_on`

## Objectives

- Build a 3-tier Compose stack (web/api/mongo/redis) with separate frontend/backend networks
- Use `healthcheck` + `depends_on: condition: service_healthy` for correct startup ordering
- Verify network isolation matches the design

## Steps

### Step 1: Project structure

```bash
mkdir compose-lab2 && cd compose-lab2
mkdir api
```

### Step 2: API with a `/health` endpoint and Redis + Mongo checks

```bash
cat > api/package.json << 'EOF'
{ "name": "api", "version": "1.0.0", "main": "server.js",
  "dependencies": { "express": "^4.19.2", "mongoose": "^8.0.0", "redis": "^4.6.13" } }
EOF
cat > api/server.js << 'EOF'
const express = require('express');
const mongoose = require('mongoose');
const redis = require('redis');
const app = express();

mongoose.connect(process.env.MONGO_URL).catch(e => console.error('mongo:', e.message));
const redisClient = redis.createClient({ url: process.env.REDIS_URL });
redisClient.connect().catch(e => console.error('redis:', e.message));

app.get('/health', (req, res) => {
  res.json({
    mongo: mongoose.connection.readyState === 1,
    redis: redisClient.isReady
  });
});

app.listen(3000, () => console.log('API on 3000'));
EOF
cat > api/Dockerfile << 'EOF'
FROM node:18-alpine
WORKDIR /app
COPY package*.json ./
RUN npm install
COPY . .
HEALTHCHECK --interval=5s --timeout=3s --retries=5 \
  CMD wget -qO- http://localhost:3000/health | grep -q '"mongo":true' || exit 1
CMD ["node", "server.js"]
EOF
```

### Step 3: `compose.yaml` with two networks and healthchecks

```yaml
name: compose-lab2

services:
  api:
    build: ./api
    ports:
      - "3000:3000"
    environment:
      MONGO_URL: mongodb://mongo:27017/app
      REDIS_URL: redis://redis:6379
    depends_on:
      mongo:
        condition: service_healthy
      redis:
        condition: service_healthy
    networks:
      - frontend-net
      - backend-net

  mongo:
    image: mongo:6
    volumes:
      - mongo-data:/data/db
    healthcheck:
      test: ["CMD", "mongosh", "--eval", "db.runCommand('ping').ok"]
      interval: 5s
      timeout: 3s
      retries: 5
    networks:
      - backend-net

  redis:
    image: redis:7-alpine
    healthcheck:
      test: ["CMD", "redis-cli", "ping"]
      interval: 5s
      timeout: 3s
      retries: 5
    networks:
      - backend-net

networks:
  frontend-net:
  backend-net:

volumes:
  mongo-data:
```

### Step 4: Bring up and observe startup order

```bash
docker compose up -d --build
watch -n1 docker compose ps   # Ctrl+C once all show healthy
```

(`watch` not available on macOS by default — alternatively, run `docker compose ps` repeatedly.)

### Step 5: Verify network isolation

```bash
docker network inspect compose-lab2_frontend-net --format '{{json .Containers}}' | python3 -m json.tool
docker network inspect compose-lab2_backend-net --format '{{json .Containers}}' | python3 -m json.tool
```

### Step 6: Confirm health

```bash
curl localhost:3000/health
```

## Expected Output

- Step 4: `mongo` and `redis` reach `(healthy)` before `api` starts (visible in `docker compose ps` STATUS column transitions)
- Step 5: `frontend-net` shows only `api`; `backend-net` shows `api`, `mongo`, `redis`
- Step 6: `{"mongo":true,"redis":true}`

## Verification Checklist

- [ ] `mongo` and `redis` show `healthy` status before `api` container starts
- [ ] `frontend-net` contains only `api` (no direct mongo/redis exposure)
- [ ] `/health` returns both `true`
- [ ] Stopping `redis` (`docker compose stop redis`) causes `/health` to show `redis: false` without crashing the API

## Troubleshooting

| Problem | Cause | Fix |
|---|---|---|
| `api` container restarts in a loop | Healthcheck command fails because `/health` not yet returning `mongo:true` | Increase `retries`/`interval`, or confirm `MONGO_URL` env var is correct |
| `depends_on condition` ignored | Old Compose version (v1) doesn't support `condition:` | Upgrade to Compose V2 (`docker compose version`) |

## Cleanup

```bash
docker compose down -v
cd .. && rm -rf compose-lab2
```

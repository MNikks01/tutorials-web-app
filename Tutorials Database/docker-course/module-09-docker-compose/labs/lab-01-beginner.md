# Lab 01 (Beginner) — From `docker run` to `compose.yaml`

## Objectives

- Take a manual multi-container setup and convert it into a `compose.yaml`
- Verify identical behavior with `docker compose up`

## Steps

### Step 1: The manual version (recap)

```bash
docker network create app-net
docker volume create mongo-data

docker run -d --name mongo --network app-net -v mongo-data:/data/db mongo:6

docker run -d --name api --network app-net -p 3000:3000 \
  -e MONGO_URL=mongodb://mongo:27017/app \
  node:18-alpine sh -c "npm install -g http-server-not-real || true; sleep 3600"

docker rm -f mongo api
docker network rm app-net
docker volume rm mongo-data
```

(We tear it down immediately — the point is to convert this into Compose, not run it manually.)

### Step 2: Create the project

```bash
mkdir compose-lab && cd compose-lab
mkdir api
cat > api/package.json << 'EOF'
{ "name": "compose-lab-api", "version": "1.0.0", "main": "server.js",
  "dependencies": { "express": "^4.19.2", "mongoose": "^8.0.0" } }
EOF
cat > api/server.js << 'EOF'
const express = require('express');
const mongoose = require('mongoose');
const app = express();

mongoose.connect(process.env.MONGO_URL)
  .then(() => console.log('MongoDB connected'))
  .catch(e => console.error('Mongo error:', e.message));

app.get('/health', (req, res) => {
  res.json({ mongoConnected: mongoose.connection.readyState === 1 });
});

app.listen(3000, () => console.log('API on 3000'));
EOF
cat > api/Dockerfile << 'EOF'
FROM node:18-alpine
WORKDIR /app
COPY package*.json ./
RUN npm install
COPY . .
EXPOSE 3000
CMD ["node", "server.js"]
EOF
```

### Step 3: Write `compose.yaml`

```yaml
name: compose-lab

services:
  api:
    build: ./api
    ports:
      - "3000:3000"
    environment:
      MONGO_URL: mongodb://mongo:27017/app
    depends_on:
      - mongo
    networks:
      - app-net

  mongo:
    image: mongo:6
    volumes:
      - mongo-data:/data/db
    networks:
      - app-net

networks:
  app-net:

volumes:
  mongo-data:
```

### Step 4: Bring it up

```bash
docker compose up -d --build
docker compose ps
sleep 3
curl localhost:3000/health
```

### Step 5: Inspect what Compose created

```bash
docker network ls | grep compose-lab
docker volume ls | grep compose-lab
docker compose logs api
```

## Expected Output

- Step 4: `curl` returns `{"mongoConnected":true}`
- Step 5: shows `compose-lab_app-net` (or `compose-lab_default` depending on naming) network and `compose-lab_mongo-data` volume — Compose prefixes resource names with the project name

## Verification Checklist

- [ ] `docker compose up -d --build` succeeds
- [ ] API reports `mongoConnected: true`
- [ ] Compose-created network and volume visible with project-prefixed names
- [ ] `docker compose down` then `docker compose up -d` again — data persists (volume retained)

## Troubleshooting

| Problem | Cause | Fix |
|---|---|---|
| `mongoConnected: false` immediately after `up` | Mongo still starting, API connected too early | `sleep` longer, or move ahead to lab-02's `depends_on: condition: service_healthy` |
| `port is already allocated` | Port 3000 already in use from a previous lab | `docker ps` and stop the conflicting container, or change the host port mapping |

## Cleanup

```bash
docker compose down -v
cd .. && rm -rf compose-lab
```

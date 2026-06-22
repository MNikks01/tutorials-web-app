# Lab 02 (Intermediate) — Debug a Broken Multi-Container Compose Networking Scenario

## Objectives

- Diagnose why an API can't connect to its database in a Compose stack
- Diagnose why a healthcheck never passes
- Fix both issues using systematic diagnostics

## Prerequisites

- Docker Compose installed

## Steps

### Step 1: Create a deliberately broken stack

```bash
mkdir lab17-compose-debug && cd lab17-compose-debug

cat > server.js << 'EOF'
const http = require('http');
const mongoose = require('mongoose');

const mongoUrl = `mongodb://${process.env.MONGO_HOST}:27017/testdb`;

mongoose.connect(mongoUrl)
  .then(() => console.log('MongoDB connected'))
  .catch(e => console.error('MongoDB connection error:', e.message));

http.createServer((req, res) => {
  res.end(JSON.stringify({ mongoState: mongoose.connection.readyState }));
}).listen(3000);

console.log('API listening on 3000, MONGO_HOST=', process.env.MONGO_HOST);
EOF

cat > package.json << 'EOF'
{ "name": "debug-app", "version": "1.0.0", "dependencies": { "mongoose": "^8.0.0" } }
EOF

cat > Dockerfile << 'EOF'
FROM node:18-alpine
WORKDIR /app
COPY package.json .
RUN npm install
COPY server.js .
EXPOSE 3000
HEALTHCHECK --interval=5s --timeout=3s --retries=3 \
  CMD wget -qO- http://localhost:3000/ || exit 1
CMD ["node", "server.js"]
EOF

# BROKEN compose: api on default network, mongo on a custom network, wrong MONGO_HOST
cat > compose.yaml << 'EOF'
name: lab17debug

services:
  api:
    build: .
    ports:
      - "3000:3000"
    environment:
      MONGO_HOST: database    # WRONG - service is named "mongo" not "database"

  mongo:
    image: mongo:6
    networks:
      - db-net

networks:
  db-net:
EOF
```

### Step 2: Bring it up and observe the failure

```bash
docker compose up -d --build
sleep 5
docker compose ps
curl localhost:3000
docker compose logs api | tail -10
```

### Step 3: Diagnose — DNS resolution

```bash
docker compose exec api getent hosts database || echo "FAIL: database not resolvable"
docker compose exec api getent hosts mongo || echo "FAIL: mongo not resolvable"
```

### Step 4: Diagnose — network membership

```bash
docker network ls | grep lab17debug
docker inspect lab17debug-api-1 --format '{{json .NetworkSettings.Networks}}' | python3 -m json.tool
docker inspect lab17debug-mongo-1 --format '{{json .NetworkSettings.Networks}}' | python3 -m json.tool
```

You should see `api` is on the default `lab17debug_default` network, while `mongo` is on `db-net` — they're not on the same network AND the hostname is wrong.

### Step 5: Fix — correct network and hostname

```bash
cat > compose.yaml << 'EOF'
name: lab17debug

services:
  api:
    build: .
    ports:
      - "3000:3000"
    environment:
      MONGO_HOST: mongo
    networks:
      - db-net
    depends_on:
      - mongo

  mongo:
    image: mongo:6
    networks:
      - db-net

networks:
  db-net:
EOF

docker compose up -d --build
sleep 8
curl localhost:3000
docker compose logs api | tail -5
```

### Step 6: Verify healthcheck now passes

```bash
docker compose ps
docker inspect lab17debug-api-1 --format '{{json .State.Health}}' | python3 -m json.tool
```

### Step 7: Bonus — break the healthcheck and diagnose via health log

```bash
# Stop the app process inside without stopping the container (simulate hang)
docker compose exec -d api sh -c 'pkill node'
sleep 15
docker inspect lab17debug-api-1 --format '{{json .State.Health}}' | python3 -m json.tool
```

## Expected Output

- Step 2: `curl localhost:3000` fails or returns `{"mongoState":0}` (disconnected); logs show MongoDB connection error
- Step 3: `getent hosts database` fails, `getent hosts mongo` may also fail (api isn't even on `db-net` yet)
- Step 4: confirms `api` and `mongo` are on different networks
- Step 5/6: after fix, `curl localhost:3000` returns `{"mongoState":1}`, healthcheck becomes `healthy`
- Step 7: `.State.Health.Status` becomes `unhealthy` after a few failed retries, `.Log` shows each failed attempt's output

## Verification Checklist

- [ ] Identified the wrong `MONGO_HOST` value via logs
- [ ] Identified the network mismatch via `docker inspect ... .NetworkSettings.Networks`
- [ ] Fixed both issues; `mongoState: 1` confirms successful connection
- [ ] Observed healthcheck transition to `unhealthy` and inspected `.State.Health.Log` for diagnostics

## Troubleshooting

| Problem | Cause | Fix |
|---|---|---|
| Still `mongoState: 0` after fix | Mongo takes a few seconds to start; api may have failed its first connection attempt before Mongo was ready | `docker compose restart api`, or add a healthcheck-based `depends_on: condition: service_healthy` |
| Step 7 doesn't show `unhealthy` within 15s | Healthcheck `interval`/`retries` timing — needs `interval * retries` seconds minimum | Increase `sleep` to 20-30s |

## Cleanup

```bash
docker compose down -v
cd .. && rm -rf lab17-compose-debug
```

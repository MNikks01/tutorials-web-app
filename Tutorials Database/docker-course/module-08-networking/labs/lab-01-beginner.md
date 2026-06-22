# Lab 01 (Beginner) — User-Defined Bridge: Express + MongoDB by Name

## Objectives

- Create a user-defined bridge network
- Connect an Express container and a MongoDB container by name
- Confirm the default bridge does NOT support name resolution

## Steps

### Step 1: Try the default bridge (no custom network)

```bash
docker run -d --name mongo-default mongo:6
docker run --rm --name api-default node:18-alpine ping -c 2 mongo-default
```

**Expected:** `ping: bad address 'mongo-default'` — name resolution fails on the default bridge.

```bash
docker rm -f mongo-default
```

### Step 2: Create a user-defined bridge

```bash
docker network create app-net
docker network ls
docker network inspect app-net
```

### Step 3: Run MongoDB on the network

```bash
docker run -d --name mongo --network app-net mongo:6
```

### Step 4: Build a tiny Express app that connects to `mongo`

```bash
mkdir net-lab && cd net-lab
cat > package.json << 'EOF'
{ "name": "net-lab", "version": "1.0.0", "main": "server.js",
  "dependencies": { "express": "^4.19.2", "mongoose": "^8.0.0" } }
EOF
cat > server.js << 'EOF'
const express = require('express');
const mongoose = require('mongoose');
const app = express();

mongoose.connect('mongodb://mongo:27017/testdb')
  .then(() => console.log('Connected to MongoDB'))
  .catch(err => console.error('Connection error:', err.message));

app.get('/', (req, res) => {
  res.json({ mongoState: mongoose.connection.readyState }); // 1 = connected
});

app.listen(3000, () => console.log('Listening on 3000'));
EOF
docker run --rm -v "$(pwd)":/app -w /app node:18-alpine npm install
```

### Step 5: Run the Express container on the same network

```bash
docker run -d --name api --network app-net -p 3000:3000 \
  -v "$(pwd)":/app -w /app node:18-alpine node server.js

sleep 2
docker logs api
curl localhost:3000
```

## Expected Output

- Step 1: ping by name fails on default bridge
- Step 5: `docker logs api` shows `Connected to MongoDB`; `curl localhost:3000` returns `{"mongoState":1}`

## Verification Checklist

- [ ] Confirmed default bridge does not resolve container names
- [ ] Created `app-net` user-defined bridge
- [ ] `api` container resolves and connects to `mongo` by name
- [ ] `curl localhost:3000` returns `mongoState: 1`

## Troubleshooting

| Problem | Cause | Fix |
|---|---|---|
| `mongoState: 0` (connecting) forever | Mongo not ready yet, or wrong network | `docker network inspect app-net` — confirm both containers listed; `sleep` longer |
| `getaddrinfo ENOTFOUND mongo` | `api` container not on `app-net` | Re-run with `--network app-net` |

## Cleanup

```bash
docker rm -f mongo api
docker network rm app-net
cd .. && rm -rf net-lab
```

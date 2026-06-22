# Lab 03 (Advanced) — Secrets, `.env`, and Dev/Prod Overlay Files

## Objectives

- Use Docker secrets for MongoDB credentials
- Use `.env` for variable substitution
- Build a base `compose.yaml` plus `compose.override.yaml` (dev) and `compose.prod.yaml`

## Steps

### Step 1: Project setup

```bash
mkdir compose-lab3 && cd compose-lab3
mkdir -p api secrets
echo -n "supersecretpassword" > secrets/mongo_root_password.txt
```

### Step 2: API

```bash
cat > api/package.json << 'EOF'
{ "name": "api", "version": "1.0.0", "main": "server.js",
  "dependencies": { "express": "^4.19.2", "mongoose": "^8.0.0" } }
EOF
cat > api/server.js << 'EOF'
const express = require('express');
const mongoose = require('mongoose');
const app = express();

mongoose.connect(process.env.MONGO_URL)
  .then(() => console.log('Mongo connected'))
  .catch(e => console.error('Mongo error:', e.message));

app.get('/health', (req, res) => res.json({ mongo: mongoose.connection.readyState === 1 }));
app.listen(3000, () => console.log('API on 3000'));
EOF
cat > api/Dockerfile << 'EOF'
FROM node:18-alpine
WORKDIR /app
COPY package*.json ./
RUN npm install
COPY . .
CMD ["node", "server.js"]
EOF
```

### Step 3: `.env` file

```bash
cat > .env << 'EOF'
MONGO_VERSION=6
API_PORT=3000
EOF
```

### Step 4: Base `compose.yaml`

```yaml
name: compose-lab3

services:
  api:
    build: ./api
    environment:
      MONGO_URL: mongodb://root:${MONGO_ROOT_PASSWORD:-changeme}@mongo:27017/app?authSource=admin
    networks:
      - backend-net

  mongo:
    image: "mongo:${MONGO_VERSION}"
    environment:
      MONGO_INITDB_ROOT_USERNAME: root
      MONGO_INITDB_ROOT_PASSWORD_FILE: /run/secrets/mongo_root_password
    secrets:
      - mongo_root_password
    volumes:
      - mongo-data:/data/db
    networks:
      - backend-net

networks:
  backend-net:

volumes:
  mongo-data:

secrets:
  mongo_root_password:
    file: ./secrets/mongo_root_password.txt
```

> Note: `MONGO_URL` references `${MONGO_ROOT_PASSWORD}` for the app's connection string, but Mongo itself reads its password from the **secret file**. In a real setup you'd align these — e.g., have the API also read `/run/secrets/mongo_root_password` at startup instead of an env var. This lab keeps it simple to illustrate both mechanisms; an assignment below asks you to fix this properly.

### Step 5: `compose.override.yaml` (dev — auto-loaded)

```yaml
services:
  api:
    build:
      target: deps   # if using a multi-stage Dockerfile with a 'deps' stage for dev deps
    ports:
      - "${API_PORT}:3000"
    volumes:
      - ./api:/app
      - /app/node_modules
    command: ["node", "--watch", "server.js"]

  mongo:
    ports:
      - "27017:27017"   # expose for local GUI tools (Compass) — DEV ONLY
```

(For this lab's simple single-stage Dockerfile, remove the `build.target` line if it errors — it's illustrative of multi-stage patterns from Module 11.)

### Step 6: `compose.prod.yaml`

```yaml
services:
  api:
    restart: unless-stopped
    ports:
      - "3000:3000"
  mongo:
    restart: unless-stopped
    # no ports published in prod - internal only
```

### Step 7: Run dev (override auto-applied)

```bash
docker compose up -d --build
docker compose ps
curl localhost:3000/health
docker exec -it compose-lab3-mongo-1 mongosh -u root -p supersecretpassword --authenticationDatabase admin --eval "db.runCommand('ping')"
```

### Step 8: Run "prod" (explicit files, override excluded)

```bash
docker compose down
docker compose -f compose.yaml -f compose.prod.yaml up -d --build
docker compose -f compose.yaml -f compose.prod.yaml config | grep -A2 ports
```

## Expected Output

- Step 7: `/health` returns `{"mongo":true}` (assuming the connection string and secret align — see note above); `mongosh` ping succeeds with the secret-file password
- Step 8: `compose config` for prod shows `mongo` with no `ports:` published, `api` with `restart: unless-stopped`

## Verification Checklist

- [ ] `secrets/mongo_root_password.txt` is mounted at `/run/secrets/mongo_root_password` inside `mongo` (`docker exec ... cat /run/secrets/mongo_root_password`)
- [ ] `.env` values (`MONGO_VERSION`, `API_PORT`) correctly substituted — verify with `docker compose config`
- [ ] Dev mode (default) publishes `mongo` port 27017; prod mode does not
- [ ] Understand why the password should not also live in plaintext `environment:` in a real setup

## Troubleshooting

| Problem | Cause | Fix |
|---|---|---|
| `MONGO_URL` auth fails | Password in `MONGO_URL` (`${MONGO_ROOT_PASSWORD}`) doesn't match the secret file content | For this lab, set `MONGO_ROOT_PASSWORD=supersecretpassword` in `.env`, OR (better, for the assignment) modify `server.js` to read `/run/secrets/mongo_root_password` directly |
| `compose.override.yaml` not applied | Using `-f` explicitly excludes the override by default | Don't pass `-f` for dev — Compose auto-loads `compose.yaml` + `compose.override.yaml` |
| `secret ... not found` | `secrets/` path wrong relative to `compose.yaml` | Confirm `file: ./secrets/mongo_root_password.txt` path is correct |

## Cleanup

```bash
docker compose -f compose.yaml -f compose.prod.yaml down -v
cd .. && rm -rf compose-lab3
```

## Assignment (carries into Module 12)

Modify `api/server.js` to read the MongoDB password from `/run/secrets/mongo_root_password` (via `fs.readFileSync`) instead of an environment variable, and construct `MONGO_URL` at runtime. This is the production-correct pattern.

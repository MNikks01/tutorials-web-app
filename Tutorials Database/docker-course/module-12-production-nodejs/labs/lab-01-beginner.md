# Lab 01 (Beginner) — Build and Run the Express API Project

## Objectives

- Build Project A (Express API) from the module
- Run it, verify healthcheck behaves correctly
- Practice `docker logs`, `docker inspect` for healthcheck status

## Steps

### Step 1: Create the project

```bash
mkdir express-api-lab && cd express-api-lab
mkdir -p src/routes src/middleware

cat > package.json << 'EOF'
{ "name": "express-api-lab", "version": "1.0.0", "main": "src/server.js",
  "dependencies": { "express": "^4.19.2" } }
EOF

cat > src/middleware/errorHandler.js << 'EOF'
module.exports = (err, req, res, next) => {
  console.error(err.stack);
  res.status(500).json({ error: 'Internal Server Error' });
};
EOF

cat > src/routes/users.js << 'EOF'
const router = require('express').Router();
const users = [{ id: 1, name: 'Nikhil' }];
router.get('/', (req, res) => res.json(users));
module.exports = router;
EOF

cat > src/server.js << 'EOF'
const express = require('express');
const usersRouter = require('./routes/users');
const errorHandler = require('./middleware/errorHandler');

const app = express();
app.use(express.json());
app.get('/health', (req, res) => res.json({ status: 'ok' }));
app.use('/api/users', usersRouter);
app.use(errorHandler);

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => console.log(`Express API listening on ${PORT}`));
EOF

echo "node_modules" > .dockerignore
```

### Step 2: Dockerfile

```bash
cat > Dockerfile << 'EOF'
FROM node:18-alpine AS deps
WORKDIR /app
COPY package*.json ./
RUN npm ci --omit=dev

FROM node:18-alpine
WORKDIR /app
ENV NODE_ENV=production
COPY --from=deps /app/node_modules ./node_modules
COPY src ./src
COPY package.json ./
USER node
EXPOSE 3000
HEALTHCHECK --interval=10s --timeout=3s --start-period=5s --retries=3 \
  CMD wget -qO- http://localhost:3000/health || exit 1
CMD ["node", "src/server.js"]
EOF
```

### Step 3: Build and run

```bash
docker build -t express-api-lab:1.0 .
docker run -d --name express-api -p 3000:3000 express-api-lab:1.0
```

### Step 4: Test endpoints

```bash
curl localhost:3000/health
curl localhost:3000/api/users
```

### Step 5: Watch healthcheck status

```bash
sleep 12
docker inspect express-api --format '{{json .State.Health}}' | python3 -m json.tool
docker ps   # STATUS column should show "healthy"
```

### Step 6: Check logs

```bash
docker logs express-api
```

## Expected Output

- Step 4: `/health` returns `{"status":"ok"}`; `/api/users` returns `[{"id":1,"name":"Nikhil"}]`
- Step 5: `docker ps` shows `Up X seconds (healthy)`
- Step 6: shows `Express API listening on 3000`

## Verification Checklist

- [ ] Image builds successfully (multi-stage)
- [ ] Both endpoints return correct JSON
- [ ] Container reaches `healthy` status within ~15 seconds
- [ ] `docker exec express-api whoami` returns `node` (non-root)

## Troubleshooting

| Problem | Cause | Fix |
|---|---|---|
| Healthcheck stuck on `starting` | `--start-period` not yet elapsed, or `wget` missing | `node:18-alpine` includes `wget` (busybox); confirm with `docker exec express-api which wget` |
| `/api/users` 404 | Router path mismatch | Confirm `app.use('/api/users', usersRouter)` and route defined as `/` (combines to `/api/users`) |

## Cleanup

```bash
docker rm -f express-api
cd .. && rm -rf express-api-lab
```

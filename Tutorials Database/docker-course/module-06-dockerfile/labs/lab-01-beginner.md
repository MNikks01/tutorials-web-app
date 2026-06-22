# Lab 01 (Beginner) — Write a Dockerfile for an Express App, Instruction by Instruction

## Objectives

- Build a working Dockerfile incrementally, understanding each instruction's effect
- Practice `FROM`, `WORKDIR`, `COPY`, `RUN`, `ENV`, `EXPOSE`, `USER`, `CMD`

## Steps

### Step 1: Create the app

```bash
mkdir dockerfile-lab && cd dockerfile-lab
cat > package.json << 'EOF'
{
  "name": "dockerfile-lab",
  "version": "1.0.0",
  "main": "server.js",
  "scripts": { "start": "node server.js" },
  "dependencies": { "express": "^4.19.2" }
}
EOF
cat > server.js << 'EOF'
const express = require('express');
const app = express();
const PORT = process.env.PORT || 3000;
app.get('/', (req, res) => res.json({ message: 'Hello Docker', user: process.env.USER || 'unknown' }));
app.get('/health', (req, res) => res.status(200).send('OK'));
app.listen(PORT, () => console.log(`Listening on ${PORT}`));
EOF
echo "node_modules" > .dockerignore
```

### Step 2: Minimal Dockerfile (v1)

```dockerfile
FROM node:18-alpine
COPY . /app
WORKDIR /app
RUN npm install
CMD ["node", "server.js"]
```

```bash
docker build -t express-lab:v1 .
docker run -d --name lab-v1 -p 3000:3000 express-lab:v1
curl localhost:3000
docker rm -f lab-v1
```

### Step 3: Improve caching (v2)

```dockerfile
FROM node:18-alpine
WORKDIR /app
COPY package*.json ./
RUN npm install --omit=dev
COPY . .
ENV PORT=3000
EXPOSE 3000
CMD ["node", "server.js"]
```

```bash
docker build -t express-lab:v2 .
# Now change server.js (e.g., edit the JSON message) and rebuild:
docker build -t express-lab:v2 .
```

Notice the `npm install` step shows `CACHED` on the second build (since `package.json` didn't change).

### Step 4: Add non-root user (v3)

```dockerfile
FROM node:18-alpine
WORKDIR /app
COPY package*.json ./
RUN npm install --omit=dev
COPY --chown=node:node . .
ENV PORT=3000
EXPOSE 3000
USER node
HEALTHCHECK --interval=10s --timeout=3s --retries=3 \
  CMD wget -qO- http://localhost:3000/health || exit 1
CMD ["node", "server.js"]
```

```bash
docker build -t express-lab:v3 .
docker run -d --name lab-v3 -p 3000:3000 express-lab:v3
curl localhost:3000
docker exec lab-v3 whoami
sleep 12
docker ps   # check health status
```

## Expected Output

- v1 works but rebuilds `npm install` every time source changes
- v2 shows `CACHED` for `npm install` when only `server.js` changes
- v3: `docker exec lab-v3 whoami` returns `node` (non-root); `docker ps` shows `(healthy)` after ~12s

## Verification Checklist

- [ ] All three versions build and run successfully
- [ ] v2 demonstrates layer caching for `npm install`
- [ ] v3 runs as `node` user, not root
- [ ] v3 shows `(healthy)` status in `docker ps`

## Troubleshooting

| Problem | Cause | Fix |
|---|---|---|
| `EACCES` permission errors in v3 | Files copied before `USER node` owned by root | Use `COPY --chown=node:node` as shown |
| Healthcheck never becomes healthy | `wget` not available, or `/health` route missing | Alpine includes `wget` (busybox); verify route exists in `server.js` |

## Cleanup

```bash
docker rm -f lab-v3
```

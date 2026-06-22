# Lab 01 (Beginner) — Single-Stage vs Multi-Stage Size Comparison

## Objectives

- Build a naive single-stage Node.js Dockerfile
- Build an equivalent multi-stage version
- Compare image sizes and layer composition

## Steps

### Step 1: Project setup

```bash
mkdir multistage-lab && cd multistage-lab
cat > package.json << 'EOF'
{
  "name": "multistage-lab",
  "version": "1.0.0",
  "main": "server.js",
  "scripts": { "test": "echo 'tests would run here' && exit 0" },
  "dependencies": { "express": "^4.19.2" },
  "devDependencies": { "nodemon": "^3.1.0", "eslint": "^8.57.0" }
}
EOF
cat > server.js << 'EOF'
const express = require('express');
const app = express();
app.get('/', (req, res) => res.send('Hello from multistage lab'));
app.listen(3000, () => console.log('Listening on 3000'));
EOF
echo "node_modules" > .dockerignore
```

### Step 2: Naive single-stage Dockerfile

```bash
cat > Dockerfile.naive << 'EOF'
FROM node:18
WORKDIR /app
COPY . .
RUN npm install
CMD ["node", "server.js"]
EOF
docker build -t multistage-lab:naive -f Dockerfile.naive .
```

### Step 3: Multi-stage Dockerfile

```bash
cat > Dockerfile.multistage << 'EOF'
FROM node:18-alpine AS deps
WORKDIR /app
COPY package*.json ./
RUN npm ci --omit=dev

FROM node:18-alpine
WORKDIR /app
ENV NODE_ENV=production
COPY --from=deps /app/node_modules ./node_modules
COPY package.json server.js ./
USER node
EXPOSE 3000
CMD ["node", "server.js"]
EOF
docker build -t multistage-lab:multistage -f Dockerfile.multistage .
```

### Step 4: Compare sizes

```bash
docker images | grep multistage-lab
```

### Step 5: Compare layer/history detail

```bash
docker history multistage-lab:naive
docker history multistage-lab:multistage
```

### Step 6: Verify both run identically

```bash
docker run -d --name naive -p 3001:3000 multistage-lab:naive
docker run -d --name multi -p 3002:3000 multistage-lab:multistage
sleep 1
curl localhost:3001
curl localhost:3002
```

## Expected Output

- Step 4: `naive` significantly larger (often 1GB+) vs `multistage` (~150-180MB)
- Step 6: both return `Hello from multistage lab`

## Verification Checklist

- [ ] Both images build successfully
- [ ] Multi-stage image is at least 5x smaller
- [ ] Both containers serve identical responses
- [ ] `docker history multistage-lab:multistage` shows no `eslint`/`nodemon`-related layers

## Troubleshooting

| Problem | Cause | Fix |
|---|---|---|
| `npm ci` fails — "lock file not found" | No `package-lock.json` generated | Run `docker run --rm -v "$(pwd)":/app -w /app node:18-alpine npm install` once to generate it, then rebuild |
| Multi-stage image still large | `node:18` (not `-alpine`) used somewhere, or `.dockerignore` missing | Confirm both `FROM` lines use `-alpine`; confirm `.dockerignore` excludes `node_modules` |

## Cleanup

```bash
docker rm -f naive multi
cd .. && rm -rf multistage-lab
```

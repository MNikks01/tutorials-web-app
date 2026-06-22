# Lab 01 (Beginner) — Build and Run the Full MERN Stack

## Objectives

- Scaffold the full `mern-production` project from the module
- Bring up all 4 services with Compose
- Verify end-to-end request flow: browser → nginx → API → MongoDB

## Steps

### Step 1: Scaffold the project

```bash
mkdir mern-production && cd mern-production
mkdir -p client/src api/src/models api/src/routes secrets
echo -n "MyS3curePassword!" > secrets/mongo_root_password.txt
```

### Step 2: API files

```bash
cat > api/package.json << 'EOF'
{
  "name": "mern-api", "version": "1.0.0", "main": "dist/server.js",
  "scripts": { "build": "tsc" },
  "dependencies": { "express": "^4.19.2", "mongoose": "^8.0.0", "redis": "^4.6.13" },
  "devDependencies": { "typescript": "^5.4.0", "@types/express": "^4.17.21", "@types/node": "^20.11.0" }
}
EOF
cat > api/tsconfig.json << 'EOF'
{ "compilerOptions": { "target": "ES2020", "module": "commonjs", "outDir": "./dist", "rootDir": "./src", "strict": true, "esModuleInterop": true } }
EOF

cat > api/src/config.ts << 'EOF'
import fs from 'fs';

function readSecret(envVar: string, fileEnvVar: string, fallback?: string): string {
  const filePath = process.env[fileEnvVar];
  if (filePath && fs.existsSync(filePath)) return fs.readFileSync(filePath, 'utf-8').trim();
  if (process.env[envVar]) return process.env[envVar] as string;
  if (fallback !== undefined) return fallback;
  throw new Error(`Missing required config: ${envVar} or ${fileEnvVar}`);
}

export const config = {
  port: process.env.PORT || '3000',
  mongoHost: process.env.MONGO_HOST || 'mongo',
  mongoPassword: readSecret('MONGO_ROOT_PASSWORD', 'MONGO_ROOT_PASSWORD_FILE'),
  redisUrl: process.env.REDIS_URL || 'redis://redis:6379',
};

export const mongoUrl = `mongodb://root:${config.mongoPassword}@${config.mongoHost}:27017/mernapp?authSource=admin`;
EOF

cat > api/src/models/Product.ts << 'EOF'
import mongoose from 'mongoose';
const productSchema = new mongoose.Schema({
  name: { type: String, required: true },
  price: { type: Number, required: true },
}, { timestamps: true });
export default mongoose.model('Product', productSchema);
EOF

cat > api/src/routes/products.ts << 'EOF'
import { Router, Request, Response, NextFunction } from 'express';
import Product from '../models/Product';

const router = Router();

router.get('/', async (req: Request, res: Response, next: NextFunction) => {
  try { res.json(await Product.find()); } catch (e) { next(e); }
});
router.post('/', async (req: Request, res: Response, next: NextFunction) => {
  try { res.status(201).json(await Product.create(req.body)); } catch (e) { next(e); }
});

export default router;
EOF

cat > api/src/server.ts << 'EOF'
import express, { Request, Response, NextFunction } from 'express';
import mongoose from 'mongoose';
import productsRouter from './routes/products';
import { config, mongoUrl } from './config';

const app = express();
app.use(express.json());

mongoose.connect(mongoUrl)
  .then(() => console.log('MongoDB connected'))
  .catch(e => console.error('MongoDB error:', e.message));

app.get('/health', (req: Request, res: Response) => {
  res.json({ status: 'ok', mongo: mongoose.connection.readyState === 1 });
});
app.use('/api/products', productsRouter);

app.use((err: Error, req: Request, res: Response, next: NextFunction) => {
  console.error(err.message);
  res.status(500).json({ error: 'Internal Server Error' });
});

app.listen(Number(config.port), () => console.log(`API listening on ${config.port}`));
EOF

cat > api/Dockerfile << 'EOF'
FROM node:18-alpine AS builder
WORKDIR /app
COPY package*.json tsconfig.json ./
RUN npm install
COPY src ./src
RUN npm run build

FROM node:18-alpine AS deps
WORKDIR /app
COPY package*.json ./
RUN npm ci --omit=dev

FROM node:18-alpine
WORKDIR /app
ENV NODE_ENV=production
COPY --from=deps /app/node_modules ./node_modules
COPY --from=builder /app/dist ./dist
COPY package.json ./
USER node
EXPOSE 3000
HEALTHCHECK --interval=10s --timeout=3s --start-period=10s --retries=3 \
  CMD wget -qO- http://localhost:3000/health || exit 1
CMD ["node", "dist/server.js"]
EOF
```

### Step 3: Client files (minimal static React-like build for the lab)

```bash
cat > client/package.json << 'EOF'
{ "name": "mern-client", "version": "1.0.0",
  "scripts": { "build": "mkdir -p dist && cp -r public/* dist/" } }
EOF
mkdir -p client/public
cat > client/public/index.html << 'EOF'
<!DOCTYPE html>
<html>
<head><title>MERN Production Lab</title></head>
<body>
  <h1>MERN Stack</h1>
  <button onclick="loadProducts()">Load Products</button>
  <pre id="output"></pre>
  <script>
    async function loadProducts() {
      const res = await fetch('/api/products');
      document.getElementById('output').textContent = JSON.stringify(await res.json(), null, 2);
    }
  </script>
</body>
</html>
EOF

cat > client/nginx.conf << 'EOF'
server {
    listen 80;
    location / {
        root /usr/share/nginx/html;
        try_files $uri /index.html;
    }
    location /api/ {
        proxy_pass http://api:3000/api/;
        proxy_set_header Host $host;
    }
    location /health {
        proxy_pass http://api:3000/health;
    }
}
EOF

cat > client/Dockerfile << 'EOF'
FROM node:18-alpine AS builder
WORKDIR /app
COPY package.json ./
COPY public ./public
RUN npm run build

FROM nginx:alpine
COPY --from=builder /app/dist /usr/share/nginx/html
COPY nginx.conf /etc/nginx/conf.d/default.conf
EXPOSE 80
CMD ["nginx", "-g", "daemon off;"]
EOF
```

### Step 4: Compose file (simplified — no Redis yet, that's Lab 02)

```bash
cat > compose.yaml << 'EOF'
name: mern-production

services:
  client:
    build: ./client
    ports:
      - "80:80"
    depends_on:
      - api
    networks:
      - frontend-net
      - backend-net

  api:
    build: ./api
    environment:
      MONGO_HOST: mongo
      MONGO_ROOT_PASSWORD_FILE: /run/secrets/mongo_root_password
    secrets:
      - mongo_root_password
    depends_on:
      mongo:
        condition: service_healthy
    networks:
      - backend-net

  mongo:
    image: mongo:6
    environment:
      MONGO_INITDB_ROOT_USERNAME: root
      MONGO_INITDB_ROOT_PASSWORD_FILE: /run/secrets/mongo_root_password
    secrets:
      - mongo_root_password
    volumes:
      - mongo-data:/data/db
    healthcheck:
      test: ["CMD-SHELL", "mongosh -u root -p $$(cat /run/secrets/mongo_root_password) --authenticationDatabase admin --eval 'db.runCommand(\"ping\").ok'"]
      interval: 10s
      timeout: 5s
      retries: 5
    networks:
      - backend-net

networks:
  frontend-net:
  backend-net:

volumes:
  mongo-data:

secrets:
  mongo_root_password:
    file: ./secrets/mongo_root_password.txt
EOF
```

### Step 5: Bring it up

```bash
docker compose up -d --build
docker compose ps
```

### Step 6: Verify end-to-end

```bash
curl localhost/health
curl localhost/api/products

curl -s -X POST localhost/api/products -H 'Content-Type: application/json' \
  -d '{"name":"Keyboard","price":75}'
curl localhost/api/products
```

## Expected Output

- Step 5: all 3 services `Up`/`healthy`
- Step 6: `/health` returns `{"status":"ok","mongo":true}`; products list grows after POST

## Verification Checklist

- [ ] All services healthy
- [ ] `curl localhost/api/products` works through nginx proxy (NOT directly hitting `api`)
- [ ] Open `http://localhost` in a browser, click "Load Products" — see JSON rendered
- [ ] `docker exec mern-production-mongo-1 cat /run/secrets/mongo_root_password` shows the secret (mounted, not baked into image)

## Troubleshooting

| Problem | Cause | Fix |
|---|---|---|
| `502 Bad Gateway` from nginx | `api` not yet healthy when nginx tries to proxy | `client` has no `condition: service_healthy` on `api` in this simplified compose — add it, or just retry after a few seconds |
| Mongo healthcheck never passes | `$$` escaping issue in `CMD-SHELL` (Compose requires `$$` to produce literal `$`) | Confirm exact syntax `$$(cat /run/secrets/mongo_root_password)` as shown |

## Cleanup

```bash
docker compose down -v
cd .. && rm -rf mern-production
```

# Module 13 — Production MERN

## Folder Structure

```
module-13-production-mern/
├── README.md
└── labs/
    ├── lab-01-beginner.md
    ├── lab-02-intermediate.md
    └── lab-03-advanced.md
```

---

## 1. Introduction

This module assembles everything into a complete, production-grade MERN (MongoDB, Express, React, Node.js) application: a multi-stage React build served by nginx, a multi-stage Express/TypeScript API, MongoDB with persistence, Redis for caching/sessions, and a Compose file that wires it all together with correct networking, healthchecks, secrets, and environment configuration.

---

## 2. Why This Topic Exists

You're a MERN developer. This is the module where every previous module's lessons converge into the exact stack you already know — Dockerized to production standards. This is also the most directly portfolio-relevant module: a working, well-architected MERN Compose setup is a strong project to showcase.

---

## 3. Problem It Solves

- "I have a MERN app on my laptop — how do I package the whole thing for any environment?"
- "How do the frontend, backend, database, and cache all fit together in containers?"
- "What does a *real* production MERN docker setup look like, not a toy example?"

---

## 4. Architecture Overview

```mermaid
graph TB
    Client[Browser] -->|":80"| Nginx["client container<br/>(nginx serving React build)"]
    Nginx -->|"/api/* proxy_pass"| API["api container<br/>(Express + TS, port 3000)"]
    API -->|"mongodb://mongo:27017"| Mongo["mongo container<br/>(named volume)"]
    API -->|"redis://redis:6379"| Redis["redis container"]

    subgraph "frontend-net"
        Nginx
    end
    subgraph "backend-net"
        API
        Mongo
        Redis
    end
    Nginx -.->|"also on backend-net<br/>to reach api"| API
```

Only `client` (nginx) is reachable from outside (port 80). `api`, `mongo`, `redis` are internal-only — exactly the secure topology from Module 08, expressed in Compose (Module 09).

---

## 5. Project Structure

```
mern-production/
├── compose.yaml
├── compose.prod.yaml
├── .env
├── client/
│   ├── Dockerfile
│   ├── nginx.conf
│   ├── package.json
│   └── src/ (React app)
├── api/
│   ├── Dockerfile
│   ├── package.json
│   ├── tsconfig.json
│   └── src/
│       ├── server.ts
│       ├── config.ts
│       ├── models/Product.ts
│       └── routes/products.ts
└── secrets/
    └── mongo_root_password.txt
```

---

## 6. The API (Express + TypeScript + MongoDB + Redis)

**`api/src/config.ts`:**
```typescript
import fs from 'fs';

function readSecret(envVar: string, fileEnvVar: string, fallback?: string): string {
  const filePath = process.env[fileEnvVar];
  if (filePath && fs.existsSync(filePath)) {
    return fs.readFileSync(filePath, 'utf-8').trim();
  }
  if (process.env[envVar]) return process.env[envVar] as string;
  if (fallback !== undefined) return fallback;
  throw new Error(`Missing required config: ${envVar} or ${fileEnvVar}`);
}

export const config = {
  port: process.env.PORT || '3000',
  mongoHost: process.env.MONGO_HOST || 'mongo',
  mongoPassword: readSecret('MONGO_ROOT_PASSWORD', 'MONGO_ROOT_PASSWORD_FILE'),
  redisUrl: process.env.REDIS_URL || 'redis://redis:6379',
  nodeEnv: process.env.NODE_ENV || 'development',
};

export const mongoUrl =
  `mongodb://root:${config.mongoPassword}@${config.mongoHost}:27017/mernapp?authSource=admin`;
```

**`api/src/models/Product.ts`:**
```typescript
import mongoose from 'mongoose';

const productSchema = new mongoose.Schema({
  name: { type: String, required: true },
  price: { type: Number, required: true },
}, { timestamps: true });

export default mongoose.model('Product', productSchema);
```

**`api/src/routes/products.ts`:**
```typescript
import { Router, Request, Response, NextFunction } from 'express';
import Product from '../models/Product';
import { createClient } from 'redis';
import { config } from '../config';

const router = Router();
const redisClient = createClient({ url: config.redisUrl });
redisClient.connect().catch(e => console.error('Redis error:', e.message));

router.get('/', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const cached = await redisClient.get('products');
    if (cached) {
      res.set('X-Cache', 'HIT');
      return res.json(JSON.parse(cached));
    }
    const products = await Product.find();
    await redisClient.setEx('products', 30, JSON.stringify(products));
    res.set('X-Cache', 'MISS');
    res.json(products);
  } catch (e) { next(e); }
});

router.post('/', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const product = await Product.create(req.body);
    await redisClient.del('products'); // invalidate cache
    res.status(201).json(product);
  } catch (e) { next(e); }
});

export default router;
```

**`api/src/server.ts`:**
```typescript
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
  console.error(JSON.stringify({ level: 'error', msg: err.message, stack: err.stack }));
  res.status(500).json({ error: 'Internal Server Error' });
});

app.listen(Number(config.port), () => console.log(`API listening on ${config.port}`));
```

**`api/Dockerfile`:**
```dockerfile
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
```

---

## 7. The Client (React, served by nginx, proxying to API)

**`client/nginx.conf`:**
```nginx
server {
    listen 80;

    location / {
        root /usr/share/nginx/html;
        try_files $uri /index.html;  # SPA fallback for React Router
    }

    location /api/ {
        proxy_pass http://api:3000/api/;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
    }

    location /health {
        proxy_pass http://api:3000/health;
    }
}
```

**`client/Dockerfile`:**
```dockerfile
FROM node:18-alpine AS builder
WORKDIR /app
COPY package*.json ./
RUN npm ci
COPY . .
RUN npm run build

FROM nginx:alpine
COPY --from=builder /app/dist /usr/share/nginx/html
COPY nginx.conf /etc/nginx/conf.d/default.conf
EXPOSE 80
HEALTHCHECK --interval=10s --timeout=3s CMD wget -qO- http://localhost/health || exit 1
CMD ["nginx", "-g", "daemon off;"]
```

**Key pattern:** the React app calls `fetch('/api/products')` (relative URL) — nginx proxies `/api/*` to the `api` service by Docker DNS name. The browser never talks to `api` directly; only `client` (nginx) is published.

---

## 8. The Full `compose.yaml`

```yaml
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
    restart: unless-stopped

  api:
    build: ./api
    environment:
      MONGO_HOST: mongo
      MONGO_ROOT_PASSWORD_FILE: /run/secrets/mongo_root_password
      REDIS_URL: redis://redis:6379
    secrets:
      - mongo_root_password
    depends_on:
      mongo:
        condition: service_healthy
      redis:
        condition: service_healthy
    networks:
      - backend-net
    restart: unless-stopped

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
      test: ["CMD", "mongosh", "-u", "root", "-p", "$(cat /run/secrets/mongo_root_password)", "--authenticationDatabase", "admin", "--eval", "db.runCommand('ping').ok"]
      interval: 10s
      timeout: 5s
      retries: 5
    networks:
      - backend-net
    restart: unless-stopped

  redis:
    image: redis:7-alpine
    healthcheck:
      test: ["CMD", "redis-cli", "ping"]
      interval: 10s
      timeout: 3s
      retries: 5
    networks:
      - backend-net
    restart: unless-stopped

networks:
  frontend-net:
  backend-net:

volumes:
  mongo-data:

secrets:
  mongo_root_password:
    file: ./secrets/mongo_root_password.txt
```

> Note on the `mongo` healthcheck: `$(cat ...)` inside a Compose `test:` array isn't shell-expanded by Docker directly — in practice this requires `test: ["CMD-SHELL", "mongosh -u root -p $(cat /run/secrets/mongo_root_password) --authenticationDatabase admin --eval 'db.runCommand(\"ping\").ok'"]` (CMD-SHELL invokes `/bin/sh -c`, which performs the substitution). This is called out explicitly in Lab 01.

---

## 9. Bringing It All Up

```bash
echo -n "MyS3curePassword!" > secrets/mongo_root_password.txt
docker compose up -d --build
docker compose ps
curl localhost/health
curl localhost/api/products
```

---

## 10. Real-World Use Cases

- This exact architecture (nginx + API + DB + cache, Compose-orchestrated) is how many startups run their entire production stack on a single EC2 instance before moving to Kubernetes
- The nginx reverse-proxy pattern (`/api/` → backend) avoids CORS entirely — browser only ever talks to one origin

---

## 11. Production Use Cases

- This Compose file maps almost directly to a Kubernetes setup: `client` → Deployment + Service + Ingress, `api` → Deployment + Service, `mongo`/`redis` → StatefulSet/Deployment + PVC (Module 20 makes this mapping explicit)
- Add `compose.prod.yaml` overlay: remove any dev-only port publishing, add resource limits (`deploy.resources.limits` — relevant for Swarm; for plain Compose, use `mem_limit`/`cpus`)

---

## 12. Common Mistakes

1. Publishing `mongo`'s port (`27017:27017`) "just to check it from Compass" and forgetting to remove it before deploying
2. Hardcoding `http://localhost:3000/api/products` in React code instead of relative `/api/products` — breaks as soon as it's not running on the developer's exact machine
3. Not setting `restart: unless-stopped` — a transient crash takes down the whole stack until manually restarted
4. CORS misconfiguration from trying to call `api` directly from the browser instead of proxying through nginx
5. Forgetting `depends_on` ordering doesn't guarantee the React build inside `client` waits for anything — it's a static build, only the *runtime* nginx container has dependencies (and even then, nginx doesn't strictly need `api` to be up to start serving static files)

---

## 13. Best Practices

- Reverse proxy pattern (nginx → API) for same-origin requests, no CORS needed
- Secrets via Docker secrets, read by the API at startup (Section 6's `config.ts` pattern)
- Cache-aside pattern with Redis (Section 6) with explicit invalidation on writes
- Separate `frontend-net`/`backend-net` — only `client` spans both
- `restart: unless-stopped` on all services for resilience

---

## 14. Security Considerations

- No database or cache ports published to the host
- MongoDB requires authentication (`MONGO_INITDB_ROOT_USERNAME`/`PASSWORD_FILE`), not run with default open access
- React build contains no secrets (build-time env vars baked into a frontend bundle are PUBLIC — never put API keys/secrets in `client/.env` files used at build time)
- nginx `try_files $uri /index.html` enables client-side routing without exposing the filesystem

---

## 15. Hands-On Labs

- [`labs/lab-01-beginner.md`](./labs/lab-01-beginner.md) — Build and run the full MERN stack, verify end-to-end request flow
- [`labs/lab-02-intermediate.md`](./labs/lab-02-intermediate.md) — Add Redis caching, verify cache hit/miss behavior, test failure scenarios
- [`labs/lab-03-advanced.md`](./labs/lab-03-advanced.md) — Production hardening: secrets, resource limits, prod overlay file, full teardown/rebuild cycle

---

## Assignments

1. Build the full stack and use browser dev tools to confirm the React app only ever calls relative `/api/...` URLs (no CORS preflight requests).
2. Add a second API route (e.g., `/api/orders`) and a corresponding React page; verify it works through the nginx proxy without any nginx config changes (since `/api/` already proxies everything).
3. Write `compose.prod.yaml` that adds `mem_limit`/`cpus` constraints to each service and removes any debug port publishing.
4. Simulate a Redis outage (`docker compose stop redis`) and verify the API still serves `/api/products` (cache-aside should fall back to MongoDB) — if it doesn't, fix the code in `routes/products.ts`.

---

## Interview Questions

**Q1: Why does the React app call `/api/products` instead of `http://api:3000/api/products`?**
> The browser runs on the user's machine and cannot resolve Docker's internal DNS names (`api` only exists inside the Docker network). The browser only talks to `client` (nginx) on the published port; nginx, running inside the Docker network, proxies `/api/*` to `http://api:3000/api/*` using Docker's internal DNS. This also avoids CORS since everything appears same-origin to the browser.

**Q2: How do secrets flow from `compose.yaml` to the running API code?**
> `secrets:` mounts `mongo_root_password.txt` at `/run/secrets/mongo_root_password` inside the container (tmpfs). The API's `config.ts` reads `process.env.MONGO_ROOT_PASSWORD_FILE` (set to that path) and reads the file contents at startup — the password never appears in `docker inspect` env output or image layers.

**Q3: What's the cache-aside pattern shown in `routes/products.ts`, and what happens if Redis goes down?**
> On GET, check Redis first (cache); on miss, query MongoDB and populate the cache with a TTL. On POST, invalidate the cache. If Redis goes down, `redisClient.get()`/`setEx()` calls would throw — production code should catch these and fall back to MongoDB directly (graceful degradation), which is the bug Lab 02/Assignment 4 asks you to fix and verify.

**Q4: How would this Compose setup map to Kubernetes resources?**
> `client` → Deployment + Service (ClusterIP) + Ingress (for external access, replacing nginx's host port publish); `api` → Deployment + Service (ClusterIP); `mongo` → StatefulSet + PersistentVolumeClaim + Service; `redis` → Deployment + Service; `secrets:` → Kubernetes Secret objects mounted as volumes; `networks:` → Kubernetes NetworkPolicies for equivalent isolation.

**Q5: Why is it dangerous to put API keys in a React app's build-time environment variables?**
> Frontend build tools (Vite, CRA) inline `VITE_*`/`REACT_APP_*` env vars directly into the static JS bundle at build time. Anything in that bundle is downloadable and readable by anyone visiting the site — it is NOT a secret. Secrets must live server-side (the `api` container) and never be exposed to `client`'s build process.

---

## Advanced Concepts

- **BFF (Backend-for-Frontend) pattern**: nginx (or a dedicated BFF service) as the single entry point aggregating multiple backend services — extends naturally from this 2-service setup to microservices
- **Blue/green deployments with Compose**: run `mern-production-blue` and `mern-production-green` projects, switch nginx upstream — a manual precursor to Kubernetes rolling updates (Module 20)
- **Service mesh** (Istio, Linkerd): in Kubernetes, replaces the need for application-level reverse proxying for service-to-service communication, adding mTLS, retries, observability

---

## Summary

- Full MERN stack: nginx (React) → Express/TS API → MongoDB + Redis, two networks for isolation
- Reverse proxy pattern eliminates CORS and hides internal architecture from the browser
- Secrets read from files mounted by Docker secrets, never baked into images or exposed to the frontend
- This architecture is a direct conceptual stepping stone to Kubernetes (Module 20)

**Next:** [Module 14 — Monitoring and Logs](../module-14-monitoring-and-logs/README.md) — observability for this stack.

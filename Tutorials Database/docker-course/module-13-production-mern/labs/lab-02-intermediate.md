# Lab 02 (Intermediate) — Add Redis Caching, Test Cache Behavior and Failure Handling

## Objectives

- Add Redis to the Lab 01 stack with a cache-aside pattern
- Verify cache hit/miss behavior via response headers
- Simulate a Redis outage and observe (then fix) the failure mode

## Prerequisites

- Completed Lab 01 (or recreate the project structure from it)

## Steps

### Step 1: Update `api/package.json` (already includes `redis` if copied from Lab 01 — confirm)

```bash
cd mern-production   # from Lab 01, or recreate it
grep redis api/package.json || echo '"redis": "^4.6.13" missing - add it'
```

### Step 2: Update `api/src/routes/products.ts` with cache-aside logic

```bash
cat > api/src/routes/products.ts << 'EOF'
import { Router, Request, Response, NextFunction } from 'express';
import Product from '../models/Product';
import { createClient } from 'redis';
import { config } from '../config';

const router = Router();
const redisClient = createClient({ url: config.redisUrl });
let redisAvailable = false;

redisClient.on('error', (e) => { redisAvailable = false; });
redisClient.connect()
  .then(() => { redisAvailable = true; console.log('Redis connected'); })
  .catch(e => console.error('Redis connect error:', e.message));

router.get('/', async (req: Request, res: Response, next: NextFunction) => {
  try {
    if (redisAvailable) {
      try {
        const cached = await redisClient.get('products');
        if (cached) {
          res.set('X-Cache', 'HIT');
          return res.json(JSON.parse(cached));
        }
      } catch (e) {
        redisAvailable = false; // degrade gracefully
      }
    }
    const products = await Product.find();
    if (redisAvailable) {
      redisClient.setEx('products', 30, JSON.stringify(products)).catch(() => { redisAvailable = false; });
    }
    res.set('X-Cache', 'MISS');
    res.json(products);
  } catch (e) { next(e); }
});

router.post('/', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const product = await Product.create(req.body);
    if (redisAvailable) {
      redisClient.del('products').catch(() => {});
    }
    res.status(201).json(product);
  } catch (e) { next(e); }
});

export default router;
EOF
```

### Step 3: Add Redis to `compose.yaml`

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

  redis:
    image: redis:7-alpine
    healthcheck:
      test: ["CMD", "redis-cli", "ping"]
      interval: 10s
      timeout: 3s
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

### Step 4: Bring up and seed data

```bash
docker compose up -d --build
sleep 5
curl -s -X POST localhost/api/products -H 'Content-Type: application/json' -d '{"name":"Monitor","price":300}' -o /dev/null
```

### Step 5: Test cache hit/miss

```bash
echo "Request 1 (expect MISS):"
curl -s -D - localhost/api/products -o /dev/null | grep -i x-cache

echo "Request 2 (expect HIT):"
curl -s -D - localhost/api/products -o /dev/null | grep -i x-cache
```

### Step 6: Test cache invalidation

```bash
curl -s -X POST localhost/api/products -H 'Content-Type: application/json' -d '{"name":"Webcam","price":80}' -o /dev/null
echo "After POST (expect MISS again):"
curl -s -D - localhost/api/products -o /dev/null | grep -i x-cache
```

### Step 7: Simulate Redis outage

```bash
docker compose stop redis
echo "Redis stopped - request should still succeed (degraded):"
curl -s -D - localhost/api/products | grep -i x-cache
curl -s localhost/api/products | python3 -m json.tool
```

### Step 8: Restart Redis, confirm recovery

```bash
docker compose start redis
sleep 3
curl -s -D - localhost/api/products -o /dev/null | grep -i x-cache
```

## Expected Output

- Step 5: first request `MISS`, second `HIT`
- Step 6: after POST, next GET is `MISS` (cache invalidated)
- Step 7: with Redis stopped, requests still return `200` with product data (`X-Cache: MISS` every time, since `redisAvailable` becomes false) — **not** a 500 error
- Step 8: after Redis restarts, caching resumes (note: `redisAvailable` flag in this simple implementation won't auto-recover until next successful `connect` event — discuss this limitation)

## Verification Checklist

- [ ] Cache HIT/MISS behavior correct
- [ ] POST invalidates cache
- [ ] API remains available (200s) when Redis is down — no 500 errors
- [ ] Identified the limitation: `redisAvailable` doesn't automatically flip back to `true` after Redis recovers in this minimal implementation (a `reconnecting`/`ready` event handler would fix this — left as an extension)

## Troubleshooting

| Problem | Cause | Fix |
|---|---|---|
| 500 error when Redis down | `redisClient.get()` error not caught | Confirm the `try/catch` around `redisClient.get('products')` as shown in Step 2 |
| Always `MISS` even on second request | TTL too short, or `setEx` failing silently | Check `docker compose logs api` for Redis errors; confirm `redisAvailable` is `true` after startup |

## Cleanup

```bash
docker compose down -v
cd .. && rm -rf mern-production
```

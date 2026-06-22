# Lab 02 (Intermediate) — REST API + MongoDB Compose Stack

## Objectives

- Build Project B (REST API + MongoDB) with Compose
- Perform full CRUD operations via curl
- Verify data persistence across container restarts

## Steps

### Step 1: Project setup

```bash
mkdir rest-api-lab && cd rest-api-lab
mkdir -p src/routes src/models

cat > package.json << 'EOF'
{ "name": "rest-api-lab", "version": "1.0.0", "main": "src/server.js",
  "dependencies": { "express": "^4.19.2", "mongoose": "^8.0.0" } }
EOF

cat > src/models/Product.js << 'EOF'
const mongoose = require('mongoose');
const productSchema = new mongoose.Schema({
  name: { type: String, required: true },
  price: { type: Number, required: true },
}, { timestamps: true });
module.exports = mongoose.model('Product', productSchema);
EOF

cat > src/routes/products.js << 'EOF'
const router = require('express').Router();
const Product = require('../models/Product');

router.get('/', async (req, res, next) => {
  try { res.json(await Product.find()); } catch (e) { next(e); }
});
router.post('/', async (req, res, next) => {
  try { res.status(201).json(await Product.create(req.body)); } catch (e) { next(e); }
});
router.get('/:id', async (req, res, next) => {
  try {
    const p = await Product.findById(req.params.id);
    if (!p) return res.status(404).json({ error: 'Not found' });
    res.json(p);
  } catch (e) { next(e); }
});
router.delete('/:id', async (req, res, next) => {
  try { await Product.findByIdAndDelete(req.params.id); res.status(204).send(); } catch (e) { next(e); }
});

module.exports = router;
EOF

cat > src/server.js << 'EOF'
const express = require('express');
const mongoose = require('mongoose');
const productsRouter = require('./routes/products');

const app = express();
app.use(express.json());

mongoose.connect(process.env.MONGO_URL)
  .then(() => console.log('MongoDB connected'))
  .catch(e => console.error('MongoDB connection error:', e.message));

app.get('/health', (req, res) => res.json({
  status: 'ok',
  mongo: mongoose.connection.readyState === 1
}));
app.use('/api/products', productsRouter);

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => console.log(`REST API listening on ${PORT}`));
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
HEALTHCHECK --interval=10s --timeout=3s --start-period=10s --retries=3 \
  CMD wget -qO- http://localhost:3000/health || exit 1
CMD ["node", "src/server.js"]
EOF
```

### Step 3: Compose file

```bash
cat > compose.yaml << 'EOF'
name: rest-api-lab

services:
  api:
    build: .
    ports:
      - "3000:3000"
    environment:
      MONGO_URL: mongodb://mongo:27017/products
    depends_on:
      mongo:
        condition: service_healthy
    networks:
      - backend-net

  mongo:
    image: mongo:6
    volumes:
      - mongo-data:/data/db
    healthcheck:
      test: ["CMD", "mongosh", "--eval", "db.runCommand('ping').ok"]
      interval: 5s
      timeout: 3s
      retries: 5
    networks:
      - backend-net

networks:
  backend-net:

volumes:
  mongo-data:
EOF
```

### Step 4: Bring up and test CRUD

```bash
docker compose up -d --build
sleep 5
curl localhost:3000/health

# Create
curl -s -X POST localhost:3000/api/products -H 'Content-Type: application/json' \
  -d '{"name":"Laptop","price":999}'
curl -s -X POST localhost:3000/api/products -H 'Content-Type: application/json' \
  -d '{"name":"Mouse","price":25}'

# Read all
curl -s localhost:3000/api/products | python3 -m json.tool
```

### Step 5: Test persistence

```bash
docker compose restart api
sleep 5
curl -s localhost:3000/api/products | python3 -m json.tool
```

### Step 6: Delete and confirm

```bash
ID=$(curl -s localhost:3000/api/products | python3 -c "import sys,json; print(json.load(sys.stdin)[0]['_id'])")
curl -s -X DELETE localhost:3000/api/products/$ID -o /dev/null -w "%{http_code}\n"
curl -s localhost:3000/api/products | python3 -m json.tool
```

## Expected Output

- Step 4: `/health` shows `mongo: true`; two products created successfully
- Step 5: products still present after API container restart (Mongo data in named volume)
- Step 6: DELETE returns `204`; product list shows one fewer item

## Verification Checklist

- [ ] `docker compose ps` shows both services healthy
- [ ] Full CRUD cycle (Create, Read, Delete) works via curl
- [ ] Data persists across `docker compose restart api`
- [ ] `docker compose down -v` followed by `up` starts with empty product list (volume removed)

## Troubleshooting

| Problem | Cause | Fix |
|---|---|---|
| `mongo: false` in `/health` | API started before Mongo healthy, or wrong `MONGO_URL` | Confirm `depends_on.mongo.condition: service_healthy`; check `MONGO_URL` matches service name `mongo` |
| `ECONNREFUSED` on POST | API container not yet ready | `sleep` longer after `up -d --build` |

## Cleanup

```bash
docker compose down -v
cd .. && rm -rf rest-api-lab
```

# Module 12 — Production Node.js

## Folder Structure

```
module-12-production-nodejs/
├── README.md
└── labs/
    ├── lab-01-beginner.md
    ├── lab-02-intermediate.md
    └── lab-03-advanced.md
```

---

## 1. Introduction

This module is the synthesis point: every concept from Modules 01-11 (layers, namespaces, Dockerfile instructions, volumes, networking, Compose, registries, multi-stage builds) gets applied to four real Node.js application types — Express API, REST API with a database, GraphQL API, and a TypeScript backend — built to production standards.

---

## 2. Why This Topic Exists

Knowing individual Docker concepts isn't the same as knowing how to Dockerize *your* stack correctly. This module exists to close that gap with complete, production-grade Dockerfiles and configurations for the Node.js application shapes you'll actually encounter.

---

## 3. Problem It Solves

- "I know `FROM`, `COPY`, `RUN` individually — how do I combine them correctly for MY Express app?"
- "My GraphQL server needs a different startup/health pattern than REST — how does that change the Dockerfile?"
- "How do I structure a production-ready Node.js image checklist I can reuse for every project?"

---

## 4. The Production Node.js Dockerfile Checklist

```mermaid
graph TD
    A[FROM node:18-alpine] --> B[Multi-stage: builder + final]
    B --> C[COPY package*.json first - cache deps]
    C --> D["RUN npm ci --omit=dev (final stage deps)"]
    D --> E[COPY source / compiled dist]
    E --> F[USER node - non-root]
    F --> G[EXPOSE correct port]
    G --> H[ENV NODE_ENV=production]
    H --> I[HEALTHCHECK]
    I --> J["CMD - exec form, correct entrypoint"]
```

This checklist is the "production Node.js Dockerfile template" applied below to four project types.

---

## 5. Project A — Dockerizing an Express API

**App: simple Express app with middleware, routes, error handling.**

```
express-api/
├── src/
│   ├── server.js
│   ├── routes/
│   │   └── users.js
│   └── middleware/
│       └── errorHandler.js
├── package.json
├── Dockerfile
└── .dockerignore
```

**`src/server.js`:**
```javascript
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

module.exports = app;
```

**`Dockerfile`:**
```dockerfile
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
HEALTHCHECK --interval=30s --timeout=3s --start-period=5s --retries=3 \
  CMD wget -qO- http://localhost:3000/health || exit 1
CMD ["node", "src/server.js"]
```

---

## 6. Project B — Dockerizing a REST API (with MongoDB)

**App: full CRUD REST API backed by MongoDB (Mongoose), demonstrating the full stack pattern from Modules 07-09.**

```
rest-api/
├── src/
│   ├── server.js
│   ├── models/Product.js
│   └── routes/products.js
├── package.json
├── Dockerfile
├── compose.yaml
└── .dockerignore
```

**`src/models/Product.js`:**
```javascript
const mongoose = require('mongoose');
const productSchema = new mongoose.Schema({
  name: { type: String, required: true },
  price: { type: Number, required: true },
}, { timestamps: true });
module.exports = mongoose.model('Product', productSchema);
```

**`src/routes/products.js`:**
```javascript
const router = require('express').Router();
const Product = require('../models/Product');

router.get('/', async (req, res, next) => {
  try { res.json(await Product.find()); } catch (e) { next(e); }
});
router.post('/', async (req, res, next) => {
  try { res.status(201).json(await Product.create(req.body)); } catch (e) { next(e); }
});

module.exports = router;
```

**`src/server.js`:**
```javascript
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
```

**`Dockerfile`:** (same pattern as Project A)
```dockerfile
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
HEALTHCHECK --interval=30s --timeout=3s --start-period=5s --retries=3 \
  CMD wget -qO- http://localhost:3000/health || exit 1
CMD ["node", "src/server.js"]
```

**`compose.yaml`:**
```yaml
name: rest-api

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
```

---

## 7. Project C — Dockerizing a GraphQL API

**App: Apollo Server-based GraphQL API. Key difference from REST: a single `/graphql` endpoint, schema/resolver structure, and the healthcheck must hit POST `/graphql` (or a separate health endpoint).**

```
graphql-api/
├── src/
│   ├── server.js
│   ├── schema.js
│   └── resolvers.js
├── package.json
├── Dockerfile
└── .dockerignore
```

**`src/schema.js`:**
```javascript
const { gql } = require('apollo-server-express');
module.exports = gql`
  type Product { id: ID!, name: String!, price: Float! }
  type Query { products: [Product!]! }
  type Mutation { addProduct(name: String!, price: Float!): Product! }
`;
```

**`src/resolvers.js`:**
```javascript
let products = [{ id: '1', name: 'Laptop', price: 999 }];
module.exports = {
  Query: { products: () => products },
  Mutation: {
    addProduct: (_, { name, price }) => {
      const p = { id: String(products.length + 1), name, price };
      products.push(p);
      return p;
    }
  }
};
```

**`src/server.js`:**
```javascript
const express = require('express');
const { ApolloServer } = require('apollo-server-express');
const typeDefs = require('./schema');
const resolvers = require('./resolvers');

async function start() {
  const app = express();
  app.get('/health', (req, res) => res.json({ status: 'ok' }));

  const server = new ApolloServer({ typeDefs, resolvers });
  await server.start();
  server.applyMiddleware({ app, path: '/graphql' });

  const PORT = process.env.PORT || 4000;
  app.listen(PORT, () => console.log(`GraphQL API at http://localhost:${PORT}/graphql`));
}
start();
```

**`Dockerfile`:** (identical pattern, different port + healthcheck path)
```dockerfile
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
EXPOSE 4000
HEALTHCHECK --interval=30s --timeout=3s --start-period=5s --retries=3 \
  CMD wget -qO- http://localhost:4000/health || exit 1
CMD ["node", "src/server.js"]
```

**Note on GraphQL-specific production concerns:**
- Disable GraphQL Playground/introspection in production (`ApolloServer({ introspection: false })` or env-gated) — security consideration
- Query complexity limits / depth limiting to prevent DoS via deeply nested queries
- Separate `/health` REST endpoint (as shown) is simpler for container healthchecks than crafting a GraphQL query

---

## 8. Project D — Dockerizing a TypeScript Backend

This combines Module 11's TypeScript multi-stage pattern with the production checklist:

```
ts-backend/
├── src/
│   ├── server.ts
│   ├── routes/products.ts
│   └── types/index.ts
├── package.json
├── tsconfig.json
├── Dockerfile
└── .dockerignore
```

**`Dockerfile`:**
```dockerfile
# ---- builder ----
FROM node:18-alpine AS builder
WORKDIR /app
COPY package*.json tsconfig.json ./
RUN npm install
COPY src ./src
RUN npm run build

# ---- deps ----
FROM node:18-alpine AS deps
WORKDIR /app
COPY package*.json ./
RUN npm ci --omit=dev

# ---- final ----
FROM node:18-alpine
WORKDIR /app
ENV NODE_ENV=production
COPY --from=deps /app/node_modules ./node_modules
COPY --from=builder /app/dist ./dist
COPY package.json ./
USER node
EXPOSE 3000
HEALTHCHECK --interval=30s --timeout=3s --start-period=5s --retries=3 \
  CMD wget -qO- http://localhost:3000/health || exit 1
CMD ["node", "dist/server.js"]
```

---

## 9. Logging in Production Containers

**Principle: containers should log to `stdout`/`stderr`, not files.** Docker's logging drivers capture stdout/stderr and forward to the configured destination (json-file, syslog, awslogs, etc. — Module 14).

```javascript
// Good: structured logging to stdout
console.log(JSON.stringify({ level: 'info', msg: 'Request received', path: req.path, time: new Date().toISOString() }));

// Or use a library like pino (writes JSON to stdout by default)
const pino = require('pino')();
pino.info({ path: req.path }, 'Request received');
```

```bash
docker logs api
docker logs --tail 100 -f api
```

**Avoid:** `winston` configured with file transports writing to `/app/logs/app.log` inside the container — these logs are lost when the container is removed (Module 07's ephemeral-filesystem lesson) and bypass Docker's log management entirely.

---

## 10. Environment Variables and Configuration

```javascript
// config.js - centralize and validate env vars at startup
const required = ['MONGO_URL', 'PORT'];
for (const key of required) {
  if (!process.env[key]) {
    console.error(`Missing required env var: ${key}`);
    process.exit(1);
  }
}
module.exports = {
  port: process.env.PORT,
  mongoUrl: process.env.MONGO_URL,
  nodeEnv: process.env.NODE_ENV || 'development',
};
```

Fail fast on missing config — better to crash at startup (and let the orchestrator restart with correct config) than run with `undefined` values that cause confusing runtime errors.

---

## 11. Real-World Use Cases

- A typical company has multiple Node.js services (auth-api, products-api, notifications-service), each with a near-identical Dockerfile following this checklist — often factored into a shared base image or Dockerfile template
- GraphQL gateways (Apollo Federation) compose multiple subgraph services, each independently Dockerized following Project C's pattern

---

## 12. Production Use Cases

- All four project types deploy identically to ECS/Fargate/Kubernetes once containerized — the orchestrator doesn't care if it's REST or GraphQL, only the port and healthcheck matter
- `NODE_ENV=production` affects Express behavior (view caching, error verbosity) and many libraries (e.g., disables verbose logging) — always set it

---

## 13. Common Mistakes

1. Forgetting `app.listen('0.0.0.0', PORT)` vs default — Express defaults to listening on all interfaces already, but explicitly verify, especially for non-Express frameworks where binding to `127.0.0.1` makes the app unreachable from outside the container
2. GraphQL: leaving introspection/playground enabled in production — information disclosure risk
3. Not validating required env vars at startup — app starts "successfully" then fails on first request
4. Writing logs to files inside the container instead of stdout/stderr
5. Different healthcheck logic between REST and GraphQL apps without considering what "healthy" actually means (DB connection? cache connection? both?)

---

## 14. Best Practices

- One consistent Dockerfile template (the Section 4 checklist) across all services for maintainability
- `/health` endpoint that checks actual dependencies (DB, cache), not just "process is running"
- Centralized, validated configuration loaded from env vars at startup
- Structured JSON logging to stdout

---

## 15. Security Considerations

- `USER node` in every final stage (non-root)
- GraphQL: disable introspection (`NODE_ENV === 'production' ? false : true`), add query depth/complexity limits (e.g., `graphql-depth-limit`)
- Never log secrets (DB passwords, JWTs) — sanitize logging middleware
- Validate and sanitize all external input regardless of REST/GraphQL (injection risks apply to both — NoSQL injection via Mongoose queries built from raw `req.body`)

---

## 16. Hands-On Labs

- [`labs/lab-01-beginner.md`](./labs/lab-01-beginner.md) — Build and run the Express API project end-to-end
- [`labs/lab-02-intermediate.md`](./labs/lab-02-intermediate.md) — Build the REST API + MongoDB Compose stack, test CRUD operations
- [`labs/lab-03-advanced.md`](./labs/lab-03-advanced.md) — Build the GraphQL API and TypeScript backend, compare Dockerfiles

---

## Assignments

1. Take your own existing Express/Node project (or one from a previous job/portfolio) and apply the Section 4 checklist to Dockerize it.
2. Add a `/health` endpoint to the GraphQL project that checks a (mocked) database connection, and wire up `HEALTHCHECK` to use it.
3. Convert the REST API project (Project B) to TypeScript using Module 11's multi-stage pattern.
4. Write a shared "base Dockerfile" (using `FROM` your own pre-built deps image) that 3 different services could extend — discuss the trade-offs of this approach (build time savings vs. coupling).

---

## Interview Questions

**Q1: Walk through your production Dockerfile for a Node.js Express app, line by line.**
> (Use Section 4/5 as the model answer — multi-stage, cache-friendly ordering, non-root user, healthcheck, exec-form CMD, NODE_ENV=production.)

**Q2: How does your container logging strategy change between development and production?**
> Both should log to stdout/stderr — Docker's logging driver handles the rest. In production, the driver is typically configured to ship logs to a centralized system (CloudWatch Logs via `awslogs` driver, or a Fluentd/Fluent Bit sidecar — Module 14), and log format should be structured JSON for easier querying.

**Q3: What's different about Dockerizing a GraphQL API vs a REST API from a security standpoint?**
> GraphQL exposes a single endpoint with a flexible query language — introspection (which exposes the full schema) must be disabled in production, and query depth/complexity limiting is needed to prevent resource-exhaustion attacks via deeply nested or expensive queries. REST APIs have per-endpoint surface area that's easier to reason about individually.

**Q4: Why validate environment variables at application startup rather than letting the app run with `undefined` values?**
> Failing fast at startup with a clear error makes misconfiguration immediately visible (container exits, orchestrator reports unhealthy/crashlooping) rather than allowing the app to run in a broken state where requests fail unpredictably or silently use wrong defaults — much harder to diagnose in production.

**Q5: How would you structure Dockerfiles across multiple microservices to avoid duplication while keeping them independently deployable?**
> Options: (1) a shared internal base image (`FROM company/node-base:18`) with common setup (non-root user, common tooling) that each service's Dockerfile extends; (2) a shared Dockerfile template/generator used by each service's CI; (3) accept some duplication for independence — each team owns its Dockerfile fully. Trade-off: shared base images create a coupling/versioning dependency across teams.

---

## Advanced Concepts

- **Apollo Federation**: splitting a GraphQL schema across multiple Dockerized subgraph services with a gateway
- **Init systems in containers** (`tini`, `dumb-init`): handle PID 1 signal forwarding correctly for Node.js — relevant when `CMD` is the only process (Node generally handles SIGTERM fine, but `tini` helps with zombie process reaping for apps that spawn children)
- **Readiness vs liveness** (preview of Kubernetes, Module 20): a "healthy" container (liveness) might still not be "ready" to receive traffic (readiness) — e.g., still warming a cache

---

## Summary

- All Node.js app types (Express, REST+DB, GraphQL, TypeScript) follow the same production Dockerfile checklist: multi-stage, non-root, cache-friendly layering, healthcheck, stdout logging, validated env config
- GraphQL has unique production concerns: introspection, query complexity
- TypeScript backends combine this checklist with Module 11's compile-then-copy pattern
- This module's four Dockerfiles are templates you'll reuse for the rest of your career

**Next:** [Module 13 — Production MERN](../module-13-production-mern/README.md) — putting it all together: full MERN stack with Compose.

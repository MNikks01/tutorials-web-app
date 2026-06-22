# Lab 03 (Advanced) — GraphQL API and TypeScript Backend

## Objectives

- Build and run Project C (GraphQL API)
- Build and run Project D (TypeScript backend)
- Compare both Dockerfiles against the Express/REST versions

## Part 1: GraphQL API

### Step 1: Project setup

```bash
mkdir graphql-api-lab && cd graphql-api-lab
mkdir src

cat > package.json << 'EOF'
{ "name": "graphql-api-lab", "version": "1.0.0", "main": "src/server.js",
  "dependencies": { "express": "^4.19.2", "apollo-server-express": "^3.13.0", "graphql": "^16.8.1" } }
EOF

cat > src/schema.js << 'EOF'
const { gql } = require('apollo-server-express');
module.exports = gql`
  type Product { id: ID!, name: String!, price: Float! }
  type Query { products: [Product!]! }
  type Mutation { addProduct(name: String!, price: Float!): Product! }
`;
EOF

cat > src/resolvers.js << 'EOF'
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
EOF

cat > src/server.js << 'EOF'
const express = require('express');
const { ApolloServer } = require('apollo-server-express');
const typeDefs = require('./schema');
const resolvers = require('./resolvers');

async function start() {
  const app = express();
  app.get('/health', (req, res) => res.json({ status: 'ok' }));

  const server = new ApolloServer({
    typeDefs,
    resolvers,
    introspection: process.env.NODE_ENV !== 'production',
  });
  await server.start();
  server.applyMiddleware({ app, path: '/graphql' });

  const PORT = process.env.PORT || 4000;
  app.listen(PORT, () => console.log(`GraphQL API at http://localhost:${PORT}/graphql`));
}
start();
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
EXPOSE 4000
HEALTHCHECK --interval=10s --timeout=3s --start-period=5s --retries=3 \
  CMD wget -qO- http://localhost:4000/health || exit 1
CMD ["node", "src/server.js"]
EOF
```

### Step 3: Build, run, and query

```bash
docker build -t graphql-api-lab:1.0 .
docker run -d --name graphql-api -p 4000:4000 graphql-api-lab:1.0
sleep 2
curl localhost:4000/health

# Query products
curl -s -X POST localhost:4000/graphql -H 'Content-Type: application/json' \
  -d '{"query":"{ products { id name price } }"}' | python3 -m json.tool

# Confirm introspection disabled in production
curl -s -X POST localhost:4000/graphql -H 'Content-Type: application/json' \
  -d '{"query":"{ __schema { types { name } } }"}' | python3 -m json.tool
```

## Expected Output (Part 1)

- `/health` returns `{"status":"ok"}`
- products query returns `{"data":{"products":[{"id":"1","name":"Laptop","price":999}]}}`
- introspection query returns a GraphQL error (`"GraphQL introspection is not allowed"`) — confirms `NODE_ENV=production` correctly disabled it

```bash
docker rm -f graphql-api
cd .. && rm -rf graphql-api-lab
```

---

## Part 2: TypeScript Backend

### Step 1: Project setup

```bash
mkdir ts-backend-lab && cd ts-backend-lab
mkdir src

cat > package.json << 'EOF'
{
  "name": "ts-backend-lab", "version": "1.0.0", "main": "dist/server.js",
  "scripts": { "build": "tsc" },
  "dependencies": { "express": "^4.19.2" },
  "devDependencies": { "typescript": "^5.4.0", "@types/express": "^4.17.21", "@types/node": "^20.11.0" }
}
EOF

cat > tsconfig.json << 'EOF'
{ "compilerOptions": { "target": "ES2020", "module": "commonjs", "outDir": "./dist", "rootDir": "./src", "strict": true, "esModuleInterop": true } }
EOF

cat > src/server.ts << 'EOF'
import express, { Request, Response } from 'express';
const app = express();

app.get('/health', (req: Request, res: Response) => res.json({ status: 'ok' }));
app.get('/api/products', (req: Request, res: Response) => {
  res.json([{ id: 1, name: 'Laptop', price: 999 }]);
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => console.log(`TS backend listening on ${PORT}`));
EOF

echo -e "node_modules\ndist" > .dockerignore
```

### Step 2: Dockerfile

```bash
cat > Dockerfile << 'EOF'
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
HEALTHCHECK --interval=10s --timeout=3s --start-period=5s --retries=3 \
  CMD wget -qO- http://localhost:3000/health || exit 1
CMD ["node", "dist/server.js"]
EOF
```

### Step 3: Build and run

```bash
docker build -t ts-backend-lab:1.0 .
docker run -d --name ts-backend -p 3001:3000 ts-backend-lab:1.0
sleep 1
curl localhost:3001/health
curl localhost:3001/api/products
```

## Expected Output (Part 2)

- Both endpoints return correct JSON, served from compiled `dist/server.js`

## Verification Checklist

- [ ] GraphQL: introspection disabled in production (confirmed via failed `__schema` query)
- [ ] GraphQL: `/health` separate from `/graphql` for container healthchecks
- [ ] TypeScript: 3-stage Dockerfile (builder/deps/final) produces working compiled output
- [ ] All four project Dockerfiles (Express, REST, GraphQL, TS) follow the same final-stage shape (alpine, non-root, healthcheck, exec CMD)

## Troubleshooting

| Problem | Cause | Fix |
|---|---|---|
| GraphQL introspection still works | `NODE_ENV` not set to `production` in the running container | Confirm Dockerfile has `ENV NODE_ENV=production` in the final stage |
| TS: `Cannot find module 'express'` at runtime | `deps` stage `npm ci --omit=dev` ran before `package-lock.json` existed/updated | Regenerate lockfile with `npm install` locally first, or run builder stage first to confirm deps resolve |

## Cleanup

```bash
docker rm -f ts-backend
cd .. && rm -rf ts-backend-lab
```

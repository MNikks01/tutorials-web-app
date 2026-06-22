# Module 10: Containers, Docker & ECS — Node.js Examples

## Production Dockerfile (Multi-Stage Build)

```dockerfile
# Dockerfile
FROM node:20-alpine AS base
WORKDIR /app

# Install dependencies layer (cached unless package.json changes)
FROM base AS deps
COPY package*.json ./
RUN npm ci --only=production && npm cache clean --force

# Build stage (if you use TypeScript or a build step)
FROM base AS builder
COPY package*.json ./
RUN npm ci
COPY src/ ./src/
# RUN npm run build   # uncomment if using TypeScript

# Production runner
FROM base AS runner
ENV NODE_ENV=production

# Security: non-root user
RUN addgroup -g 1001 -S nodejs && \
    adduser -S nodejs -u 1001

# Copy only production artifacts
COPY --from=deps --chown=nodejs:nodejs /app/node_modules ./node_modules
COPY --chown=nodejs:nodejs src/ ./src/
COPY --chown=nodejs:nodejs package.json ./

USER nodejs

# Health check baked into image (ECS also checks via ALB)
HEALTHCHECK --interval=30s --timeout=5s --start-period=60s --retries=3 \
  CMD node -e "require('http').get('http://localhost:5000/api/health', r => process.exit(r.statusCode === 200 ? 0 : 1))"

EXPOSE 5000
CMD ["node", "src/server.js"]
```

## Express Server for Containers

```javascript
// src/server.js
import express from 'express';
import mongoose from 'mongoose';
import { getSecret } from './services/secrets.js';

const app = express();

// Trust ALB proxy headers
app.set('trust proxy', 1);

app.use(express.json({ limit: '10mb' }));

// Health check (no auth — used by ALB and ECS)
app.get('/api/health', async (req, res) => {
  const mongoState = mongoose.connection.readyState;
  const healthy = mongoState === 1;

  res.status(healthy ? 200 : 503).json({
    status: healthy ? 'healthy' : 'degraded',
    mongodb: mongoState === 1 ? 'connected' : 'disconnected',
    uptime: Math.floor(process.uptime()),
    memory: {
      heapUsed: Math.round(process.memoryUsage().heapUsed / 1024 / 1024) + 'MB',
    },
    version: process.env.APP_VERSION || 'unknown',
  });
});

// Routes
import { userRouter } from './routes/users.js';
app.use('/api/users', userRouter);

// Graceful shutdown — critical for ECS task draining
async function shutdown(signal) {
  console.log(`Received ${signal}. Starting graceful shutdown...`);

  // Stop accepting new connections
  server.close(async () => {
    console.log('HTTP server closed');
    await mongoose.disconnect();
    console.log('MongoDB disconnected');
    process.exit(0);
  });

  // Force shutdown after 30s (ECS default stop timeout)
  setTimeout(() => {
    console.error('Forced shutdown after timeout');
    process.exit(1);
  }, 30_000);
}

process.on('SIGTERM', () => shutdown('SIGTERM'));  // ECS sends SIGTERM before stopping
process.on('SIGINT',  () => shutdown('SIGINT'));

async function start() {
  // Get secrets first
  const secret = await getSecret(process.env.SECRET_NAME);

  await mongoose.connect(secret.mongodbUri, {
    maxPoolSize: parseInt(process.env.DB_POOL_SIZE || '10'),
    minPoolSize: 2,
    serverSelectionTimeoutMS: 5000,
  });
  console.log('MongoDB connected');

  const server = app.listen(5000, '0.0.0.0', () => {
    console.log(`Server running on port 5000`);
  });

  // Make server available for graceful shutdown
  global.server = server;
}

start().catch((err) => {
  console.error('Startup failed:', err);
  process.exit(1);
});
```

## docker-compose.yml (Local Development)

```yaml
# docker-compose.yml
version: '3.9'

services:
  api:
    build:
      context: .
      target: runner  # Use production image
    ports:
      - "5000:5000"
    environment:
      NODE_ENV: development
      MONGODB_URI: mongodb://mongo:27017/mernapp
      SECRET_NAME: ""  # Empty = use MONGODB_URI directly
    volumes:
      - ./src:/app/src  # Hot reload in dev
    depends_on:
      mongo:
        condition: service_healthy
    command: ["node", "--watch", "src/server.js"]  # Node 20 --watch flag

  mongo:
    image: mongo:7
    ports:
      - "27017:27017"
    volumes:
      - mongo_data:/data/db
    healthcheck:
      test: ["CMD", "mongosh", "--eval", "db.adminCommand('ping')"]
      interval: 10s
      timeout: 5s
      retries: 5

  mongo-express:
    image: mongo-express
    ports:
      - "8081:8081"
    environment:
      ME_CONFIG_MONGODB_URL: mongodb://mongo:27017/
    depends_on:
      - mongo

volumes:
  mongo_data:
```

```bash
# Start local stack
docker-compose up

# Run in background
docker-compose up -d

# View logs
docker-compose logs -f api

# Rebuild after Dockerfile change
docker-compose up --build

# Stop and remove volumes
docker-compose down -v
```

## Container-Aware Secrets Loading

```javascript
// src/services/secrets.js
import { SecretsManagerClient, GetSecretValueCommand } from '@aws-sdk/client-secrets-manager';

const client = new SecretsManagerClient({ region: process.env.AWS_REGION || 'us-east-1' });
const cache = new Map();
const CACHE_TTL = 3_600_000; // 1 hour

export async function getSecret(secretName) {
  // Local dev: use environment variables directly
  if (!secretName || process.env.NODE_ENV === 'development') {
    return {
      mongodbUri: process.env.MONGODB_URI,
      jwtSecret: process.env.JWT_SECRET || 'dev-secret',
    };
  }

  const cached = cache.get(secretName);
  if (cached && cached.expiresAt > Date.now()) return cached.value;

  const res = await client.send(new GetSecretValueCommand({ SecretId: secretName }));
  const value = JSON.parse(res.SecretString);

  cache.set(secretName, { value, expiresAt: Date.now() + CACHE_TTL });
  return value;
}
```

## ECS Task Metadata (Get Container Info)

```javascript
// src/utils/metadata.js
// ECS provides task metadata via the metadata endpoint
export async function getTaskMetadata() {
  const metadataUri = process.env.ECS_CONTAINER_METADATA_URI_V4;
  if (!metadataUri) return null;

  const res = await fetch(`${metadataUri}/task`);
  const data = await res.json();

  return {
    cluster:   data.Cluster,
    taskArn:   data.TaskARN,
    family:    data.Family,
    revision:  data.Revision,
    region:    data.TaskARN.split(':')[3],
  };
}
```

Use in health check endpoint for operational visibility:
```javascript
const meta = await getTaskMetadata();
res.json({ status: 'healthy', ...meta });
```

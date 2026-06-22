# Module 13 — Production Architectures: Node.js Examples

## Multi-Architecture Health Check Endpoint

```javascript
// src/routes/health.js
// Robust health endpoint that checks all backing services
import { Router } from 'express';
import os from 'os';

export const healthRouter = Router();

// Shallow health check — for ALB/Route 53 (fast, no DB)
healthRouter.get('/', (req, res) => {
  res.json({ status: 'healthy', timestamp: new Date().toISOString() });
});

// Deep health check — for monitoring dashboards
healthRouter.get('/deep', async (req, res) => {
  const checks = await Promise.allSettled([
    checkDatabase(),
    checkRedis(),
    checkSecretsManager(),
  ]);

  const results = {
    status:    'healthy',
    timestamp: new Date().toISOString(),
    uptime:    Math.floor(process.uptime()),
    memory:    {
      used:  Math.round(process.memoryUsage().heapUsed / 1024 / 1024),
      total: Math.round(process.memoryUsage().heapTotal / 1024 / 1024),
      unit:  'MB',
    },
    checks: {
      database:       checks[0].status === 'fulfilled' ? checks[0].value : { status: 'unhealthy', error: checks[0].reason?.message },
      redis:          checks[1].status === 'fulfilled' ? checks[1].value : { status: 'unhealthy', error: checks[1].reason?.message },
      secretsManager: checks[2].status === 'fulfilled' ? checks[2].value : { status: 'unhealthy', error: checks[2].reason?.message },
    },
  };

  const isHealthy = Object.values(results.checks).every(c => c.status === 'healthy');
  results.status  = isHealthy ? 'healthy' : 'degraded';

  res.status(isHealthy ? 200 : 503).json(results);
});

async function checkDatabase() {
  const { db } = await import('../server.js');
  const start  = Date.now();
  await db.query('SELECT 1');
  return { status: 'healthy', latencyMs: Date.now() - start };
}

async function checkRedis() {
  const { redis } = await import('../services/cache.js');
  const start    = Date.now();
  await redis.ping();
  return { status: 'healthy', latencyMs: Date.now() - start };
}

async function checkSecretsManager() {
  // Just check our cached secret is loaded (don't make API call)
  const { isCacheLoaded } = await import('../services/secrets.js');
  return { status: isCacheLoaded() ? 'healthy' : 'degraded' };
}
```

---

## Graceful Shutdown (Critical for ECS Rolling Deployments)

```javascript
// src/shutdown.js
// Must handle SIGTERM for zero-downtime ECS deployments

export function registerShutdownHandlers(server, db, redis) {
  let isShuttingDown = false;

  // Express middleware: reject new requests during shutdown
  // (add this as first middleware in app.js)
  server.app.use((req, res, next) => {
    if (isShuttingDown) {
      res.set('Connection', 'close');
      return res.status(503).json({ error: 'Service shutting down — try again' });
    }
    next();
  });

  async function shutdown(signal) {
    if (isShuttingDown) return;
    isShuttingDown = true;

    console.log(JSON.stringify({ level: 'INFO', message: `Received ${signal} — starting graceful shutdown` }));

    // Step 1: Stop accepting new HTTP connections
    server.close(async () => {
      console.log(JSON.stringify({ level: 'INFO', message: 'HTTP server closed' }));

      try {
        // Step 2: Close DB pool (waits for in-flight queries)
        await db.end();
        console.log(JSON.stringify({ level: 'INFO', message: 'DB pool closed' }));

        // Step 3: Close Redis (in-flight commands complete)
        await redis.quit();
        console.log(JSON.stringify({ level: 'INFO', message: 'Redis connection closed' }));

        process.exit(0);
      } catch (err) {
        console.error(JSON.stringify({ level: 'ERROR', message: 'Shutdown error', error: err.message }));
        process.exit(1);
      }
    });

    // Force exit if graceful shutdown takes too long
    // ECS sends SIGTERM, waits 30s, then sends SIGKILL
    setTimeout(() => {
      console.error(JSON.stringify({ level: 'ERROR', message: 'Forced shutdown — graceful period exceeded' }));
      process.exit(1);
    }, 25000);  // 25s (5s before ECS's 30s SIGKILL)
  }

  process.on('SIGTERM', () => shutdown('SIGTERM'));
  process.on('SIGINT',  () => shutdown('SIGINT'));
}
```

---

## Multi-Tenant Middleware (Architecture 5)

```javascript
// src/middleware/tenant.js
// Extracts tenant_id from Cognito JWT and attaches to req
import { CognitoJwtVerifier } from 'aws-jwt-verify';

const verifier = CognitoJwtVerifier.create({
  userPoolId: process.env.COGNITO_USER_POOL_ID,
  tokenUse:   'access',
  clientId:   process.env.COGNITO_CLIENT_ID,
});

export async function tenantAuth(req, res, next) {
  const auth = req.headers.authorization;
  if (!auth?.startsWith('Bearer ')) return res.status(401).json({ error: 'Unauthorized' });

  try {
    const payload = await verifier.verify(auth.slice(7));
    req.user     = payload;
    req.tenantId = payload.tenant_id;   // Injected by pre-token Lambda

    if (!req.tenantId) {
      return res.status(403).json({ error: 'No tenant association — contact support' });
    }

    next();
  } catch (err) {
    res.status(401).json({ error: 'Token invalid or expired' });
  }
}

// Scoped PostgreSQL query — sets RLS session variable
export function withTenant(req, res, next) {
  req.tenantQuery = async (sql, params) => {
    const { db } = await import('../server.js');
    const client = await db.connect();
    try {
      await client.query(`SET LOCAL app.current_tenant_id = '${req.tenantId}'`);
      return await client.query(sql, params);
    } finally {
      client.release();
    }
  };
  next();
}
```

---

## Architecture-Aware Configuration Loader

```javascript
// src/config/index.js
// Loads config appropriately for each deployment architecture
import { getSecret } from '../services/secrets.js';
import { SSMClient, GetParametersByPathCommand } from '@aws-sdk/client-ssm';

let _config = null;

export async function loadConfig() {
  if (_config) return _config;

  const isLocal = process.env.NODE_ENV !== 'production';

  if (isLocal) {
    // Local dev: use .env file values directly
    _config = {
      db:    {
        uri:      process.env.MONGODB_URI || 'mongodb://localhost:27017/mydb',
        host:     process.env.DB_HOST,
        database: process.env.DB_NAME,
        username: process.env.DB_USER,
        password: process.env.DB_PASSWORD,
      },
      port:        parseInt(process.env.PORT) || 5000,
      environment: 'development',
    };
    return _config;
  }

  // Production: load from Secrets Manager + SSM
  const [secret, ssmParams] = await Promise.all([
    getSecret(process.env.SECRET_NAME),
    loadSSMParameters(`/${process.env.ENVIRONMENT}/${process.env.APP_NAME}/config`),
  ]);

  _config = {
    db: secret,
    port: 5000,
    environment: process.env.ENVIRONMENT,
    ...ssmParams,
  };

  return _config;
}

async function loadSSMParameters(prefix) {
  const client = new SSMClient({ region: process.env.AWS_REGION });
  const params = {};

  let nextToken;
  do {
    const response = await client.send(new GetParametersByPathCommand({
      Path:           prefix,
      WithDecryption: true,
      Recursive:      true,
      NextToken:      nextToken,
    }));

    for (const p of response.Parameters || []) {
      // Convert /env/app/config/max-upload-mb → maxUploadMb
      const key = p.Name.replace(prefix + '/', '')
        .replace(/-([a-z])/g, (_, c) => c.toUpperCase());
      params[key] = p.Value;
    }

    nextToken = response.NextToken;
  } while (nextToken);

  return params;
}
```

---

## Connection Pool Sizing (Critical for Production)

```javascript
// src/db/pool.js
// Pool size formula: (CPU_COUNT * 2) + effective_spindle_count
// For RDS db.t3.medium (2 vCPU): max 5 connections per app instance
// For ECS service with 4 tasks: total 20 connections (under RDS limit)
import pg from 'pg';
const { Pool } = pg;

export function createPool(config) {
  const cpuCount = parseInt(process.env.POOL_MAX) || (os.cpus().length * 2 + 1);

  const pool = new Pool({
    host:     config.host,
    port:     config.port || 5432,
    database: config.database,
    user:     config.username,
    password: config.password,
    ssl:      { rejectUnauthorized: false },
    max:      cpuCount,         // Tune based on RDS instance + ECS task count
    min:      2,                // Keep 2 connections warm
    idleTimeoutMillis:  30000,
    connectionTimeoutMillis: 3000,
  });

  pool.on('error', (err) => {
    console.error(JSON.stringify({ level: 'ERROR', message: 'Unexpected pool error', error: err.message }));
  });

  pool.on('connect', () => {
    console.log(JSON.stringify({ level: 'DEBUG', message: 'New DB connection', total: pool.totalCount }));
  });

  return pool;
}
```

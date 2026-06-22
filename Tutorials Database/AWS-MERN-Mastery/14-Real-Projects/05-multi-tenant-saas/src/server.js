// Project 5: Multi-Tenant SaaS API
// Stack: ECS + RDS (row-level security) + Cognito (tenant in JWT) + S3 (per-tenant prefix)
// Key pattern: tenantId injected into every DB query, S3 paths scoped per tenant
import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import { Pool } from 'pg';
import { CognitoJwtVerifier } from 'aws-jwt-verify';
import { getSecret } from './services/secrets.js';
import { tenantsRouter } from './routes/tenants.js';
import { membersRouter } from './routes/members.js';
import { resourcesRouter } from './routes/resources.js';

export let db;

const app = express();
app.set('trust proxy', 1);
app.use(helmet());
app.use(cors({ origin: process.env.ALLOWED_ORIGINS?.split(',') }));
app.use(express.json());

// Cognito verifier — extracts tenant_id from custom JWT claim
const verifier = CognitoJwtVerifier.create({
  userPoolId: process.env.COGNITO_USER_POOL_ID,
  tokenUse:   'access',
  clientId:   process.env.COGNITO_CLIENT_ID,
});

// Auth middleware: verify JWT, extract tenantId (added by pre-token Lambda trigger)
export async function requireAuth(req, res, next) {
  const auth = req.headers.authorization;
  if (!auth?.startsWith('Bearer ')) return res.status(401).json({ error: 'Unauthorized' });

  try {
    const payload = await verifier.verify(auth.slice(7));
    req.user = payload;
    req.tenantId = payload.tenant_id;   // Injected by Cognito Lambda trigger (Module 13/saas)

    if (!req.tenantId) return res.status(403).json({ error: 'No tenant association' });

    next();
  } catch {
    res.status(401).json({ error: 'Token invalid' });
  }
}

// Tenant scope middleware: sets PostgreSQL session variable for RLS
export function withTenantScope(req, res, next) {
  req.scopedQuery = async (text, params) => {
    const client = await db.connect();
    try {
      // Set session variable used by RLS policy
      await client.query(`SET LOCAL app.current_tenant_id = '${req.tenantId}'`);
      const result = await client.query(text, params);
      return result;
    } finally {
      client.release();
    }
  };
  next();
}

app.use('/api/tenants',   requireAuth, withTenantScope, tenantsRouter);
app.use('/api/members',   requireAuth, withTenantScope, membersRouter);
app.use('/api/resources', requireAuth, withTenantScope, resourcesRouter);

app.get('/api/health', async (req, res) => {
  try {
    await db.query('SELECT 1');
    res.json({ status: 'healthy', db: 'connected' });
  } catch {
    res.status(503).json({ status: 'degraded' });
  }
});

app.use((err, req, res, next) => {
  console.error(JSON.stringify({ level: 'ERROR', message: err.message, tenantId: req.tenantId }));
  res.status(err.status || 500).json({ error: err.message || 'Internal server error' });
});

async function start() {
  const secret = await getSecret(process.env.SECRET_NAME);

  db = new Pool({
    host:     secret.host,
    port:     secret.port || 5432,
    database: secret.database,
    user:     secret.username,
    password: secret.password,
    ssl:      { rejectUnauthorized: false },
    max:      20,
  });

  await db.query('SELECT NOW()');
  console.log('PostgreSQL connected');

  // Initialize RLS policies if not exists
  await initRLS();

  app.listen(5000, '0.0.0.0', () => console.log('Multi-tenant SaaS API started'));
  process.on('SIGTERM', async () => { await db.end(); process.exit(0); });
}

async function initRLS() {
  // Enable RLS on all tenant-scoped tables
  const tables = ['members', 'resources', 'workspaces'];
  for (const table of tables) {
    await db.query(`
      DO $$ BEGIN
        -- Enable RLS (idempotent)
        ALTER TABLE IF EXISTS ${table} ENABLE ROW LEVEL SECURITY;
        -- Create policy if not exists
        IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename = '${table}' AND policyname = 'tenant_isolation') THEN
          CREATE POLICY tenant_isolation ON ${table}
            USING (tenant_id = current_setting('app.current_tenant_id', TRUE)::UUID);
        END IF;
      END $$;
    `).catch(() => {});  // Ignore if table doesn't exist yet
  }
}

start().catch(err => { console.error(err); process.exit(1); });

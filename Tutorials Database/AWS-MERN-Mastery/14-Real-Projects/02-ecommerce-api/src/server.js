// Project 2: E-Commerce API
// Stack: ECS Fargate + RDS PostgreSQL + DynamoDB (cart/sessions) + S3 (product images)
import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import { Pool } from 'pg';
import { DynamoDBClient } from '@aws-sdk/client-dynamodb';
import { DynamoDBDocumentClient } from '@aws-sdk/lib-dynamodb';
import { getSecret } from './services/secrets.js';
import { productsRouter } from './routes/products.js';
import { ordersRouter } from './routes/orders.js';
import { cartRouter } from './routes/cart.js';
import { logger, requestLogger } from './utils/logger.js';

export let db;          // PostgreSQL pool (shared)
export let dynamo;      // DynamoDB DocumentClient (shared)

const app = express();
app.set('trust proxy', 1);

app.use(helmet());
app.use(cors({ origin: process.env.ALLOWED_ORIGINS?.split(',') }));
app.use(express.json());
app.use(requestLogger);

app.use('/api/products', productsRouter);
app.use('/api/orders',   ordersRouter);
app.use('/api/cart',     cartRouter);

app.get('/api/health', async (req, res) => {
  try {
    await db.query('SELECT 1');
    res.json({ status: 'healthy', db: 'connected' });
  } catch {
    res.status(503).json({ status: 'degraded', db: 'error' });
  }
});

app.use((err, req, res, next) => {
  logger.error('Unhandled', { error: err.message, path: req.path });
  res.status(err.status || 500).json({ error: err.message || 'Internal server error' });
});

async function start() {
  const secret = await getSecret(process.env.SECRET_NAME);

  // PostgreSQL connection pool
  db = new Pool({
    host:     secret.host,
    port:     secret.port || 5432,
    database: secret.database,
    user:     secret.username,
    password: secret.password,
    ssl:      { rejectUnauthorized: false },  // RDS requires SSL
    max:      10,
    idleTimeoutMillis: 30000,
  });

  // Verify DB connection
  await db.query('SELECT NOW()');
  logger.info('PostgreSQL connected');

  // DynamoDB for cart (high-speed, schema-less)
  dynamo = DynamoDBDocumentClient.from(
    new DynamoDBClient({ region: process.env.AWS_REGION }),
    { marshallOptions: { removeUndefinedValues: true } }
  );

  const server = app.listen(5000, '0.0.0.0', () => logger.info('E-commerce API started'));

  process.on('SIGTERM', async () => {
    server.close(async () => {
      await db.end();
      process.exit(0);
    });
    setTimeout(() => process.exit(1), 25_000);
  });
}

start().catch(err => { console.error(err); process.exit(1); });

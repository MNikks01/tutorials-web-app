# Module 05: Databases — Node.js Examples

## 1. RDS PostgreSQL Connection Pool

```javascript
// services/rdsService.js
const { Pool } = require('pg');
const { SecretsManagerClient, GetSecretValueCommand } = require('@aws-sdk/client-secrets-manager');

let pool;

async function getDbCredentials() {
  // In production, fetch from Secrets Manager; in dev, use env vars
  if (process.env.NODE_ENV !== 'production') {
    return {
      host: process.env.DB_HOST,
      port: parseInt(process.env.DB_PORT || '5432'),
      database: process.env.DB_NAME,
      user: process.env.DB_USER,
      password: process.env.DB_PASSWORD,
    };
  }

  const client = new SecretsManagerClient({ region: process.env.AWS_REGION });
  const secret = await client.send(new GetSecretValueCommand({
    SecretId: process.env.DB_SECRET_ARN,
  }));
  return JSON.parse(secret.SecretString);
}

async function getPool() {
  if (pool) return pool;

  const creds = await getDbCredentials();

  pool = new Pool({
    host: creds.host,
    port: creds.port,
    database: creds.dbname || creds.database,
    user: creds.username || creds.user,
    password: creds.password,
    ssl: process.env.NODE_ENV === 'production' ? { rejectUnauthorized: true } : false,
    // Pool configuration: calculate based on Lambda/EC2 concurrency
    max: parseInt(process.env.DB_POOL_MAX || '10'),
    min: 2,
    idleTimeoutMillis: 30000,
    connectionTimeoutMillis: 5000,
  });

  pool.on('error', (err) => {
    console.error('Unexpected DB pool error', err);
  });

  return pool;
}

async function query(text, params) {
  const db = await getPool();
  const start = Date.now();
  try {
    const result = await db.query(text, params);
    const duration = Date.now() - start;
    if (duration > 1000) {
      console.warn('Slow query detected', { text: text.substring(0, 100), duration, rows: result.rowCount });
    }
    return result;
  } catch (err) {
    console.error('Query error', { text: text.substring(0, 100), error: err.message });
    throw err;
  }
}

// Transaction helper
async function transaction(callback) {
  const db = await getPool();
  const client = await db.connect();
  try {
    await client.query('BEGIN');
    const result = await callback(client);
    await client.query('COMMIT');
    return result;
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
}

module.exports = { query, transaction, getPool };
```

## 2. DynamoDB Client and Service

```javascript
// services/dynamoService.js
const { DynamoDBClient } = require('@aws-sdk/client-dynamodb');
const {
  DynamoDBDocumentClient,
  GetCommand,
  PutCommand,
  UpdateCommand,
  DeleteCommand,
  QueryCommand,
  TransactWriteCommand,
} = require('@aws-sdk/lib-dynamodb');

const ddbClient = new DynamoDBClient({ region: process.env.AWS_REGION });
const docClient = DynamoDBDocumentClient.from(ddbClient, {
  marshallOptions: {
    convertEmptyValues: false,
    removeUndefinedValues: true,
    convertClassInstanceToMap: false,
  },
});

const TABLE = process.env.DYNAMO_TABLE || 'mern-content';

// Get a single item by primary key
async function getItem(pk, sk) {
  const result = await docClient.send(new GetCommand({
    TableName: TABLE,
    Key: { PK: pk, SK: sk },
    ConsistentRead: false, // Eventually consistent (default) is cheaper
  }));
  return result.Item || null;
}

// Put (create or overwrite) an item
async function putItem(item) {
  await docClient.send(new PutCommand({
    TableName: TABLE,
    Item: {
      ...item,
      createdAt: item.createdAt || Date.now(),
      updatedAt: Date.now(),
    },
  }));
  return item;
}

// Update specific attributes (partial update)
async function updateItem(pk, sk, updates) {
  const expressions = Object.keys(updates).map((k, i) => `#k${i} = :v${i}`);
  const names = Object.fromEntries(Object.keys(updates).map((k, i) => [`#k${i}`, k]));
  const values = Object.fromEntries(Object.keys(updates).map((k, i) => [`:v${i}`, updates[k]]));

  const result = await docClient.send(new UpdateCommand({
    TableName: TABLE,
    Key: { PK: pk, SK: sk },
    UpdateExpression: `SET ${expressions.join(', ')}, updatedAt = :now`,
    ExpressionAttributeNames: names,
    ExpressionAttributeValues: { ...values, ':now': Date.now() },
    ReturnValues: 'ALL_NEW',
  }));
  return result.Attributes;
}

// Delete an item
async function deleteItem(pk, sk) {
  await docClient.send(new DeleteCommand({
    TableName: TABLE,
    Key: { PK: pk, SK: sk },
  }));
}

// Query items by partition key (+ optional sort key filter)
async function queryItems({ pk, skPrefix, skBetween, indexName, limit = 20, lastKey }) {
  let keyCondition = 'PK = :pk';
  const values = { ':pk': pk };

  if (skPrefix) {
    keyCondition += ' AND begins_with(SK, :sk)';
    values[':sk'] = skPrefix;
  } else if (skBetween) {
    keyCondition += ' AND SK BETWEEN :skStart AND :skEnd';
    values[':skStart'] = skBetween.start;
    values[':skEnd'] = skBetween.end;
  }

  const result = await docClient.send(new QueryCommand({
    TableName: TABLE,
    IndexName: indexName,
    KeyConditionExpression: keyCondition,
    ExpressionAttributeValues: values,
    Limit: limit,
    ScanIndexForward: false, // Newest first (descending SK order)
    ExclusiveStartKey: lastKey,
  }));

  return {
    items: result.Items || [],
    lastKey: result.LastEvaluatedKey,
    count: result.Count,
  };
}

// Atomic transaction (all succeed or all fail)
async function writeTransaction(operations) {
  await docClient.send(new TransactWriteCommand({
    TransactItems: operations,
  }));
}

module.exports = { getItem, putItem, updateItem, deleteItem, queryItems, writeTransaction, docClient, TABLE };
```

## 3. MongoDB Service (for comparison — Atlas or EC2-hosted)

```javascript
// services/mongoService.js
const mongoose = require('mongoose');

let isConnected = false;

async function connectMongo() {
  if (isConnected) return;

  const uri = process.env.MONGODB_URI;
  if (!uri) throw new Error('MONGODB_URI not set');

  await mongoose.connect(uri, {
    maxPoolSize: parseInt(process.env.MONGO_POOL_MAX || '10'),
    serverSelectionTimeoutMS: 5000,
    socketTimeoutMS: 45000,
    // Writes go to primary, reads distributed to secondaries
    readPreference: 'primaryPreferred',
  });

  isConnected = true;

  mongoose.connection.on('disconnected', () => {
    isConnected = false;
    console.warn('MongoDB disconnected');
  });

  mongoose.connection.on('error', (err) => {
    console.error('MongoDB error:', err.message);
  });

  console.log('MongoDB connected');
}

async function disconnectMongo() {
  if (!isConnected) return;
  await mongoose.connection.close();
  isConnected = false;
}

module.exports = { connectMongo, disconnectMongo };
```

## 4. DynamoDB Single-Table Design — Sessions Pattern

```javascript
// services/sessionService.js
const { getItem, putItem, deleteItem } = require('./dynamoService');

const SESSIONS_TABLE = process.env.SESSIONS_TABLE || 'mern-sessions';

/**
 * Create or refresh a session.
 * TTL (expiresAt) is a Unix timestamp — DynamoDB auto-deletes expired items.
 */
async function createSession(userId, sessionData = {}) {
  const sessionId = require('crypto').randomBytes(32).toString('hex');
  const expiresAt = Math.floor(Date.now() / 1000) + (7 * 24 * 60 * 60); // 7 days

  const item = {
    PK: `SESSION#${sessionId}`,
    SK: 'SESSION',
    sessionId,
    userId,
    data: sessionData,
    expiresAt,
    createdAt: Date.now(),
  };

  const { DynamoDBDocumentClient, PutCommand } = require('@aws-sdk/lib-dynamodb');
  const { DynamoDBClient } = require('@aws-sdk/client-dynamodb');
  const client = DynamoDBDocumentClient.from(new DynamoDBClient({ region: process.env.AWS_REGION }));

  await client.send(new PutCommand({ TableName: SESSIONS_TABLE, Item: item }));
  return sessionId;
}

async function getSession(sessionId) {
  const { GetCommand } = require('@aws-sdk/lib-dynamodb');
  const { DynamoDBClient } = require('@aws-sdk/client-dynamodb');
  const { DynamoDBDocumentClient } = require('@aws-sdk/lib-dynamodb');
  const client = DynamoDBDocumentClient.from(new DynamoDBClient({ region: process.env.AWS_REGION }));

  const result = await client.send(new GetCommand({
    TableName: SESSIONS_TABLE,
    Key: { PK: `SESSION#${sessionId}`, SK: 'SESSION' },
  }));

  if (!result.Item) return null;

  // Check if expired (DynamoDB TTL deletion can be up to 48h delayed)
  if (result.Item.expiresAt < Math.floor(Date.now() / 1000)) {
    return null;
  }

  return result.Item;
}

async function deleteSession(sessionId) {
  const { DeleteCommand } = require('@aws-sdk/lib-dynamodb');
  const { DynamoDBClient } = require('@aws-sdk/client-dynamodb');
  const { DynamoDBDocumentClient } = require('@aws-sdk/lib-dynamodb');
  const client = DynamoDBDocumentClient.from(new DynamoDBClient({ region: process.env.AWS_REGION }));

  await client.send(new DeleteCommand({
    TableName: SESSIONS_TABLE,
    Key: { PK: `SESSION#${sessionId}`, SK: 'SESSION' },
  }));
}

module.exports = { createSession, getSession, deleteSession };
```

## 5. RDS Migration Script

```javascript
// scripts/migrate.js — Simple migration runner
const { query } = require('../services/rdsService');
const fs = require('fs').promises;
const path = require('path');

const MIGRATIONS_DIR = path.join(__dirname, '../migrations');

async function runMigrations() {
  // Create migrations tracking table if it doesn't exist
  await query(`
    CREATE TABLE IF NOT EXISTS schema_migrations (
      version VARCHAR(255) PRIMARY KEY,
      applied_at TIMESTAMP DEFAULT NOW()
    )
  `);

  // Get applied migrations
  const applied = await query('SELECT version FROM schema_migrations ORDER BY version');
  const appliedVersions = new Set(applied.rows.map(r => r.version));

  // Get migration files
  const files = (await fs.readdir(MIGRATIONS_DIR))
    .filter(f => f.endsWith('.sql'))
    .sort();

  let count = 0;
  for (const file of files) {
    const version = file.replace('.sql', '');
    if (appliedVersions.has(version)) continue;

    console.log(`Applying migration: ${version}`);
    const sql = await fs.readFile(path.join(MIGRATIONS_DIR, file), 'utf8');

    await query(sql);
    await query('INSERT INTO schema_migrations (version) VALUES ($1)', [version]);
    count++;
  }

  console.log(`Applied ${count} migrations`);
}

runMigrations().catch(err => {
  console.error('Migration failed:', err);
  process.exit(1);
});
```

# Module 15 — AWS Services Priority Guide: Node.js Patterns Reference

## The 5 Patterns Used in Every Production MERN App

### Pattern 1: AWS SDK v3 Client Initialization

```javascript
// ALWAYS: modular imports, no aws.config.update, no hardcoded credentials
import { S3Client }              from '@aws-sdk/client-s3';
import { SecretsManagerClient } from '@aws-sdk/client-secrets-manager';
import { DynamoDBClient }       from '@aws-sdk/client-dynamodb';
import { DynamoDBDocumentClient } from '@aws-sdk/lib-dynamodb';

// Credentials come from environment automatically:
// - EC2 instance profile (metadata service)
// - ECS task role (metadata service)
// - Lambda execution role (environment variable)
// Never pass accessKeyId/secretAccessKey to client constructors in production

const s3      = new S3Client({ region: process.env.AWS_REGION });
const smClient = new SecretsManagerClient({ region: process.env.AWS_REGION });
const dynamo  = DynamoDBDocumentClient.from(new DynamoDBClient({ region: process.env.AWS_REGION }));
```

---

### Pattern 2: SecretCache (1-hour TTL)

```javascript
// services/secrets.js — copy this into every project
const cache = new Map();
const TTL   = 60 * 60 * 1000;  // 1 hour

export async function getSecret(name) {
  const cached = cache.get(name);
  if (cached && cached.expiresAt > Date.now()) return cached.value;

  const { SecretString } = await smClient.send(new GetSecretValueCommand({ SecretId: name }));
  const value = JSON.parse(SecretString);
  cache.set(name, { value, expiresAt: Date.now() + TTL });
  return value;
}
```

---

### Pattern 3: Connection Pool Outside Handler

```javascript
// Works for Express (module-level), Lambda (outside handler), ECS (module-level)
// WRONG: create connection inside request handler / Lambda handler
// CORRECT: create once at module level, reuse across requests

import pg from 'pg';
const { Pool } = pg;

// Module-level — created once per process lifetime
let _pool = null;

export async function getPool() {
  if (_pool) return _pool;

  const secret = await getSecret(process.env.SECRET_NAME);
  _pool = new Pool({
    host:     secret.host,
    port:     secret.port || 5432,
    database: secret.database,
    user:     secret.username,
    password: secret.password,
    ssl:      { rejectUnauthorized: false },
    max:      10,
  });

  return _pool;
}

// Lambda: also set callbackWaitsForEmptyEventLoop = false
export const handler = async (event, context) => {
  context.callbackWaitsForEmptyEventLoop = false;  // Required for Lambda + connection pool
  const pool = await getPool();
  // ...
};
```

---

### Pattern 4: Cognito JWT Verification

```javascript
// middleware/auth.js — one pattern for all MERN projects
import { CognitoJwtVerifier } from 'aws-jwt-verify';

// Initialize ONCE at module level (caches JWKS)
const verifier = CognitoJwtVerifier.create({
  userPoolId: process.env.COGNITO_USER_POOL_ID,
  tokenUse:   'access',
  clientId:   process.env.COGNITO_CLIENT_ID,
});

export const requireAuth = async (req, res, next) => {
  const auth = req.headers.authorization;
  if (!auth?.startsWith('Bearer ')) return res.status(401).json({ error: 'Unauthorized' });
  try {
    req.user = await verifier.verify(auth.slice(7));
    next();
  } catch {
    res.status(401).json({ error: 'Token invalid' });
  }
};
```

---

### Pattern 5: Graceful Shutdown

```javascript
// Must be in every production app for zero-downtime ECS rolling deploys
function registerShutdown(server, ...closeables) {
  async function shutdown() {
    server.close(async () => {
      for (const c of closeables) {
        await c?.end?.() || c?.quit?.() || c?.close?.();
      }
      process.exit(0);
    });
    setTimeout(() => process.exit(1), 25000);  // Force exit in 25s
  }
  process.on('SIGTERM', shutdown);
  process.on('SIGINT',  shutdown);
}

// Usage: registerShutdown(httpServer, pgPool, redisClient, mongooseConnection)
```

---

## Service-Specific Node.js Patterns

### S3 Presigned URL (3-step upload)

```javascript
// Step 1: Presign
import { getSignedUrl }    from '@aws-sdk/s3-request-presigner';
import { PutObjectCommand } from '@aws-sdk/client-s3';

const uploadUrl = await getSignedUrl(s3, new PutObjectCommand({
  Bucket:      BUCKET,
  Key:         `uploads/${userId}/${randomUUID()}-${filename}`,
  ContentType: fileType,
}), { expiresIn: 3600 });

// Step 2: Client uploads directly to S3 (browser/mobile, no backend)
// Step 3: Confirm (HeadObject to verify upload succeeded)
```

### DynamoDB Single-Table Pattern

```javascript
import { DynamoDBDocumentClient, PutCommand, QueryCommand } from '@aws-sdk/lib-dynamodb';

// PK / SK with entity prefix
const item = {
  PK:  `USER#${userId}`,
  SK:  `CART#${productId}`,
  quantity,
  TTL: Math.floor(Date.now() / 1000) + 7 * 24 * 3600,  // 7 days, in SECONDS
};

await dynamo.send(new PutCommand({ TableName: TABLE, Item: item }));

// Query all cart items for a user
const { Items } = await dynamo.send(new QueryCommand({
  TableName:                 TABLE,
  KeyConditionExpression:    'PK = :pk AND begins_with(SK, :sk)',
  ExpressionAttributeValues: { ':pk': `USER#${userId}`, ':sk': 'CART#' },
}));
```

### Structured Logging

```javascript
// Every log line must be valid JSON — CloudWatch Logs Insights can query it
console.log(JSON.stringify({
  level:     'INFO',
  message:   'Order created',
  orderId:   order.id,
  userId:    req.user.sub,
  requestId: req.id,
  duration:  Date.now() - start,
  timestamp: new Date().toISOString(),
}));

// Error logging
console.error(JSON.stringify({
  level:     'ERROR',
  message:   err.message,
  stack:     process.env.NODE_ENV !== 'production' ? err.stack : undefined,
  requestId: req.id,
}));
```

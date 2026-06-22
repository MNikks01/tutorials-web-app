# Module 09: Serverless Lambda & API Gateway — Node.js Examples

## Project Structure

```
src/
├── handlers/
│   ├── users.mjs          # Route handlers
│   └── health.mjs
├── middleware/
│   ├── auth.mjs           # JWT verification
│   └── validate.mjs       # Request validation
├── services/
│   ├── database.mjs       # MongoDB connection (reused across invocations)
│   └── secrets.mjs        # SecretCache
├── utils/
│   └── response.mjs       # HTTP response helpers
└── index.mjs              # Lambda handler (router)
```

## Main Lambda Handler (Router Pattern)

```javascript
// src/index.mjs
import { usersHandler } from './handlers/users.mjs';
import { healthHandler } from './handlers/health.mjs';
import { verifyToken } from './middleware/auth.mjs';

// Route table — pattern match on method + path
const routes = [
  { method: 'GET',    pattern: /^\/health$/,            handler: healthHandler,         auth: false },
  { method: 'GET',    pattern: /^\/users$/,              handler: usersHandler.list,     auth: true  },
  { method: 'POST',   pattern: /^\/users$/,              handler: usersHandler.create,   auth: true  },
  { method: 'GET',    pattern: /^\/users\/([^/]+)$/,     handler: usersHandler.getById,  auth: true  },
  { method: 'PUT',    pattern: /^\/users\/([^/]+)$/,     handler: usersHandler.update,   auth: true  },
  { method: 'DELETE', pattern: /^\/users\/([^/]+)$/,     handler: usersHandler.remove,   auth: true  },
];

export const handler = async (event, context) => {
  // Lambda: don't wait for event loop to drain (allows connection reuse)
  context.callbackWaitsForEmptyEventLoop = false;

  const method = event.requestContext.http.method;
  const path   = event.rawPath;

  // CORS preflight
  if (method === 'OPTIONS') {
    return {
      statusCode: 204,
      headers: corsHeaders(),
      body: '',
    };
  }

  // Find matching route
  for (const route of routes) {
    if (route.method !== method) continue;
    const match = path.match(route.pattern);
    if (!match) continue;

    // Extract path params (e.g. /users/123 → pathParams = ['123'])
    const pathParams = match.slice(1);

    // Auth check
    if (route.auth) {
      const authResult = await verifyToken(event.headers?.authorization);
      if (!authResult.valid) {
        return response(401, { error: 'Unauthorized' });
      }
      event.user = authResult.user;
    }

    try {
      return await route.handler(event, pathParams);
    } catch (err) {
      console.error('Handler error:', err);
      return response(500, { error: 'Internal server error' });
    }
  }

  return response(404, { error: 'Route not found' });
};

function corsHeaders() {
  return {
    'Access-Control-Allow-Origin':  process.env.ALLOWED_ORIGIN || '*',
    'Access-Control-Allow-Methods': 'GET,POST,PUT,DELETE,OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type,Authorization',
  };
}

function response(statusCode, body) {
  return {
    statusCode,
    headers: { 'Content-Type': 'application/json', ...corsHeaders() },
    body: JSON.stringify(body),
  };
}
```

## Database Connection (Reuse Across Invocations)

```javascript
// src/services/database.mjs
import { MongoClient } from 'mongodb';
import { getSecret } from './secrets.mjs';

let cachedClient = null;
let cachedUri = null;

export async function getDb() {
  if (cachedClient?.topology?.isConnected()) {
    return cachedClient.db(process.env.DB_NAME || 'mernapp');
  }

  // Fetch from Secrets Manager (cached — not per-request)
  const secret = await getSecret(process.env.SECRET_NAME);
  const uri = secret.mongodbUri;

  if (cachedUri !== uri || !cachedClient) {
    cachedClient = new MongoClient(uri, {
      maxPoolSize: 10,              // Lambda: keep pool small
      minPoolSize: 1,
      connectTimeoutMS: 5000,
      socketTimeoutMS: 45000,
      serverSelectionTimeoutMS: 5000,
    });
    await cachedClient.connect();
    cachedUri = uri;
    console.log('MongoDB: new connection established');
  }

  return cachedClient.db(process.env.DB_NAME || 'mernapp');
}
```

## Secrets Service (SecretCache Pattern)

```javascript
// src/services/secrets.mjs
import { SecretsManagerClient, GetSecretValueCommand } from '@aws-sdk/client-secrets-manager';

const client = new SecretsManagerClient({ region: process.env.AWS_REGION });

// In-memory cache: { secretName: { value, expiresAt } }
const cache = new Map();
const CACHE_TTL_MS = 60 * 60 * 1000; // 1 hour

export async function getSecret(secretName) {
  const cached = cache.get(secretName);
  if (cached && cached.expiresAt > Date.now()) {
    return cached.value;
  }

  const command = new GetSecretValueCommand({ SecretId: secretName });
  const response = await client.send(command);
  const value = JSON.parse(response.SecretString);

  cache.set(secretName, {
    value,
    expiresAt: Date.now() + CACHE_TTL_MS,
  });

  return value;
}
```

## Users Handler

```javascript
// src/handlers/users.mjs
import { getDb } from '../services/database.mjs';
import { ObjectId } from 'mongodb';

function response(statusCode, body) {
  return {
    statusCode,
    headers: {
      'Content-Type': 'application/json',
      'Access-Control-Allow-Origin': process.env.ALLOWED_ORIGIN || '*',
    },
    body: JSON.stringify(body),
  };
}

export const usersHandler = {
  async list(event) {
    const db = await getDb();
    const { page = '1', limit = '20' } = event.queryStringParameters || {};
    const skip = (parseInt(page) - 1) * parseInt(limit);

    const [users, total] = await Promise.all([
      db.collection('users')
        .find({}, { projection: { password: 0 } })
        .skip(skip)
        .limit(parseInt(limit))
        .toArray(),
      db.collection('users').countDocuments(),
    ]);

    return response(200, {
      users,
      pagination: { page: parseInt(page), limit: parseInt(limit), total },
    });
  },

  async create(event) {
    const db = await getDb();
    const body = JSON.parse(event.body || '{}');

    if (!body.email || !body.name) {
      return response(400, { error: 'name and email are required' });
    }

    const existing = await db.collection('users').findOne({ email: body.email });
    if (existing) {
      return response(409, { error: 'Email already exists' });
    }

    const result = await db.collection('users').insertOne({
      name: body.name,
      email: body.email,
      createdAt: new Date(),
      createdBy: event.user?.sub,
    });

    return response(201, { id: result.insertedId, ...body });
  },

  async getById(event, [id]) {
    const db = await getDb();

    if (!ObjectId.isValid(id)) {
      return response(400, { error: 'Invalid ID format' });
    }

    const user = await db.collection('users').findOne(
      { _id: new ObjectId(id) },
      { projection: { password: 0 } }
    );

    if (!user) return response(404, { error: 'User not found' });

    return response(200, user);
  },

  async update(event, [id]) {
    const db = await getDb();
    const body = JSON.parse(event.body || '{}');

    if (!ObjectId.isValid(id)) return response(400, { error: 'Invalid ID' });

    const result = await db.collection('users').findOneAndUpdate(
      { _id: new ObjectId(id) },
      { $set: { ...body, updatedAt: new Date() } },
      { returnDocument: 'after', projection: { password: 0 } }
    );

    if (!result) return response(404, { error: 'User not found' });

    return response(200, result);
  },

  async remove(event, [id]) {
    const db = await getDb();

    if (!ObjectId.isValid(id)) return response(400, { error: 'Invalid ID' });

    const result = await db.collection('users').deleteOne({ _id: new ObjectId(id) });

    if (result.deletedCount === 0) return response(404, { error: 'User not found' });

    return response(204, null);
  },
};
```

## Auth Middleware (Cognito JWT)

```javascript
// src/middleware/auth.mjs
import { CognitoJwtVerifier } from 'aws-jwt-verify';

// Verifier is created once (not per-request) — JWKS downloaded and cached
const verifier = CognitoJwtVerifier.create({
  userPoolId: process.env.COGNITO_USER_POOL_ID,
  tokenUse: 'access',
  clientId: process.env.COGNITO_CLIENT_ID,
});

export async function verifyToken(authHeader) {
  if (!authHeader?.startsWith('Bearer ')) {
    return { valid: false };
  }

  const token = authHeader.split(' ')[1];

  try {
    const payload = await verifier.verify(token);
    return { valid: true, user: payload };
  } catch (err) {
    console.warn('JWT verification failed:', err.message);
    return { valid: false };
  }
}
```

## Warmup Handler (Prevent Cold Starts)

```javascript
// src/handlers/warmup.mjs
// This handler is invoked by EventBridge on a schedule to keep Lambda warm.
// It does NOT open a DB connection — just returns quickly.

export const warmupHandler = async (event) => {
  if (event.source === 'serverless-plugin-warmup' || event['detail-type'] === 'Scheduled Event') {
    console.log('Warmup invocation — skipping business logic');
    return { statusCode: 200, body: 'warm' };
  }
  return null; // Not a warmup event — continue to main handler
};
```

In `index.mjs`, add at the top of the handler:
```javascript
import { warmupHandler } from './handlers/warmup.mjs';

export const handler = async (event, context) => {
  const warmupResult = await warmupHandler(event);
  if (warmupResult) return warmupResult;
  // ... rest of handler
};
```

## Lambda Layer Setup (Shared Dependencies)

```javascript
// Create layer structure
// layers/nodejs/package.json
{
  "name": "mern-shared-deps",
  "dependencies": {
    "@aws-sdk/client-secrets-manager": "^3.0.0",
    "aws-jwt-verify": "^4.0.0",
    "mongodb": "^6.0.0"
  }
}
```

```bash
# Build the layer
cd layers
npm install
zip -r ../shared-layer.zip nodejs/
```

When layer is attached to Lambda, `node_modules` in the layer is available as if it were in the function's own `node_modules`. Keep your function's deployment package small (< 1MB unzipped ideally).

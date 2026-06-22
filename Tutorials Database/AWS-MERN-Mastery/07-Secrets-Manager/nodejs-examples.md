# Module 07: Secrets Manager — Node.js Examples

## 1. SecretCache (Efficient Secret Loading)

```javascript
// services/secretsService.js
const { SecretsManagerClient, GetSecretValueCommand } = require('@aws-sdk/client-secrets-manager');

const client = new SecretsManagerClient({ region: process.env.AWS_REGION || 'us-east-1' });

// In-memory cache: secretId → { value, expiresAt }
const cache = new Map();
const CACHE_TTL_MS = 60 * 60 * 1000; // 1 hour

/**
 * Get a secret with in-memory caching.
 * Reduces Secrets Manager API calls (billed at $0.05/10K calls).
 */
async function getSecret(secretId) {
  const cached = cache.get(secretId);
  if (cached && Date.now() < cached.expiresAt) {
    return cached.value;
  }

  const command = new GetSecretValueCommand({ SecretId: secretId });
  const result = await client.send(command);

  const value = result.SecretString
    ? JSON.parse(result.SecretString)
    : Buffer.from(result.SecretBinary, 'base64').toString();

  cache.set(secretId, {
    value,
    expiresAt: Date.now() + CACHE_TTL_MS,
  });

  return value;
}

/**
 * Invalidate a cached secret (force reload on next access).
 * Call this after triggering secret rotation.
 */
function invalidateSecret(secretId) {
  cache.delete(secretId);
}

/**
 * Load all app secrets at startup.
 * Fail fast if any required secret is missing.
 */
async function loadSecrets() {
  const secretIds = {
    mongodb:  process.env.MONGODB_SECRET_ARN,
    jwt:      process.env.JWT_SECRET_ARN,
    stripe:   process.env.STRIPE_SECRET_ARN,
  };

  const secrets = {};
  for (const [name, arn] of Object.entries(secretIds)) {
    if (!arn) continue; // Skip optional secrets
    try {
      secrets[name] = await getSecret(arn);
    } catch (err) {
      console.error(`Failed to load secret ${name} (${arn}):`, err.message);
      throw new Error(`Required secret ${name} could not be loaded`);
    }
  }

  return secrets;
}

module.exports = { getSecret, invalidateSecret, loadSecrets };
```

## 2. App Startup with Secrets

```javascript
// server.js
const express = require('express');
const mongoose = require('mongoose');
const { loadSecrets } = require('./services/secretsService');

const app = express();

async function startServer() {
  try {
    // Load all secrets before starting
    const secrets = await loadSecrets();

    // Connect MongoDB using secret
    const mongoUri = process.env.NODE_ENV === 'production'
      ? secrets.mongodb?.uri
      : process.env.MONGODB_URI;

    await mongoose.connect(mongoUri);
    console.log('MongoDB connected');

    // Make JWT secrets available to auth middleware
    process.env._JWT_ACCESS_SECRET  = secrets.jwt?.accessSecret;
    process.env._JWT_REFRESH_SECRET = secrets.jwt?.refreshSecret;

    // Start server
    const PORT = process.env.PORT || 5000;
    app.listen(PORT, () => console.log(`Server running on port ${PORT}`));
  } catch (err) {
    console.error('Failed to start server:', err.message);
    process.exit(1);
  }
}

startServer();
```

## 3. JWT Service Using Secrets Manager

```javascript
// services/jwtService.js
const jwt = require('jsonwebtoken');
const { getSecret } = require('./secretsService');

async function getJwtSecrets() {
  return getSecret(process.env.JWT_SECRET_ARN);
}

async function generateTokens(payload) {
  const secrets = await getJwtSecrets();
  const accessToken = jwt.sign(payload, secrets.accessSecret, { expiresIn: '15m' });
  const refreshToken = jwt.sign({ sub: payload.sub }, secrets.refreshSecret, { expiresIn: '7d' });
  return { accessToken, refreshToken };
}

async function verifyAccessToken(token) {
  const secrets = await getJwtSecrets();
  return jwt.verify(token, secrets.accessSecret);
}

async function verifyRefreshToken(token) {
  const secrets = await getJwtSecrets();
  return jwt.verify(token, secrets.refreshSecret);
}

module.exports = { generateTokens, verifyAccessToken, verifyRefreshToken };
```

## 4. Environment-Aware Config Loader

```javascript
// config/index.js
const { getSecret } = require('../services/secretsService');

let config = null;

async function getConfig() {
  if (config) return config;

  if (process.env.NODE_ENV !== 'production') {
    // Development: use local .env
    config = {
      mongoUri: process.env.MONGODB_URI,
      jwtAccessSecret: process.env.JWT_ACCESS_SECRET,
      jwtRefreshSecret: process.env.JWT_REFRESH_SECRET,
      stripeSecretKey: process.env.STRIPE_SECRET_KEY,
    };
    return config;
  }

  // Production: load from Secrets Manager
  const [mongo, jwt, stripe] = await Promise.all([
    getSecret(process.env.MONGODB_SECRET_ARN),
    getSecret(process.env.JWT_SECRET_ARN),
    getSecret(process.env.STRIPE_SECRET_ARN),
  ]);

  config = {
    mongoUri: mongo.uri,
    jwtAccessSecret: jwt.accessSecret,
    jwtRefreshSecret: jwt.refreshSecret,
    stripeSecretKey: stripe.secretKey,
  };

  return config;
}

module.exports = { getConfig };
```

## 5. SSM Parameter Store for Non-Sensitive Config

```javascript
// services/ssmService.js
const { SSMClient, GetParametersByPathCommand } = require('@aws-sdk/client-ssm');

const ssmClient = new SSMClient({ region: process.env.AWS_REGION });

/**
 * Load all config parameters for an environment path.
 * Returns: { featureFlags: { darkMode: "true" }, limits: { maxUploadMB: "50" } }
 */
async function loadConfig(path = `/mern-app/${process.env.NODE_ENV}/`) {
  const result = await ssmClient.send(new GetParametersByPathCommand({
    Path: path,
    Recursive: true,
    WithDecryption: true,
  }));

  const config = {};
  for (const param of result.Parameters) {
    // Convert /mern-app/prod/feature-flags/dark-mode → config.featureFlags.darkMode
    const parts = param.Name.replace(path, '').split('/');
    let obj = config;
    for (let i = 0; i < parts.length - 1; i++) {
      const key = parts[i].replace(/-([a-z])/g, (_, c) => c.toUpperCase());
      obj[key] = obj[key] || {};
      obj = obj[key];
    }
    const lastKey = parts[parts.length - 1].replace(/-([a-z])/g, (_, c) => c.toUpperCase());
    obj[lastKey] = param.Value;
  }

  return config;
}

module.exports = { loadConfig };
```

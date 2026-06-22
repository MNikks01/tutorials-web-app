/**
 * Secrets Manager Service
 * Module 07: AWS Secrets Manager
 *
 * Production-ready secret management with caching and rotation support
 */

const {
  SecretsManagerClient,
  GetSecretValueCommand,
  CreateSecretCommand,
  UpdateSecretCommand,
  DeleteSecretCommand,
  RotateSecretCommand,
  ListSecretsCommand,
} = require('@aws-sdk/client-secrets-manager');

const REGION = process.env.AWS_REGION || 'us-east-1';
const client = new SecretsManagerClient({ region: REGION });

// ============================================================
// Secret Cache — prevents calling Secrets Manager on every request
// ============================================================

class SecretCache {
  constructor(ttlMs = 60 * 60 * 1000) { // 1 hour default TTL
    this.cache = new Map();
    this.ttlMs = ttlMs;
  }

  set(key, value) {
    this.cache.set(key, {
      value,
      expiresAt: Date.now() + this.ttlMs,
    });
  }

  get(key) {
    const entry = this.cache.get(key);
    if (!entry) return null;
    if (Date.now() > entry.expiresAt) {
      this.cache.delete(key);
      return null;
    }
    return entry.value;
  }

  invalidate(key) {
    this.cache.delete(key);
  }

  invalidateAll() {
    this.cache.clear();
  }
}

const secretCache = new SecretCache();

// ============================================================
// Get a secret (with caching)
// ============================================================

async function getSecret(secretName, options = {}) {
  const { force = false, versionId = null } = options;

  const cacheKey = `${secretName}:${versionId || 'latest'}`;

  if (!force) {
    const cached = secretCache.get(cacheKey);
    if (cached) return cached;
  }

  try {
    const command = new GetSecretValueCommand({
      SecretId: secretName,
      ...(versionId && { VersionId: versionId }),
    });

    const response = await client.send(command);
    const secretValue = response.SecretString
      ? JSON.parse(response.SecretString)
      : JSON.parse(Buffer.from(response.SecretBinary, 'base64').toString());

    secretCache.set(cacheKey, secretValue);
    return secretValue;
  } catch (err) {
    if (err.name === 'ResourceNotFoundException') {
      throw new Error(`Secret '${secretName}' not found`);
    }
    if (err.name === 'AccessDeniedException') {
      throw new Error(`No permission to access secret '${secretName}'`);
    }
    throw err;
  }
}

// ============================================================
// Get a single value from a secret
// ============================================================

async function getSecretValue(secretName, key) {
  const secret = await getSecret(secretName);
  if (!(key in secret)) {
    throw new Error(`Key '${key}' not found in secret '${secretName}'`);
  }
  return secret[key];
}

// ============================================================
// App Configuration Bootstrap
// ============================================================

/**
 * Call this ONCE at app startup to load all secrets into config.
 * This prevents calling Secrets Manager on every request.
 */
async function loadSecretsToEnv(secretMappings) {
  /**
   * secretMappings format:
   * {
   *   'myapp/production/mongodb': {
   *     'uri': 'MONGODB_URI',
   *   },
   *   'myapp/production/jwt': {
   *     'secret': 'JWT_SECRET',
   *     'expiresIn': 'JWT_EXPIRES_IN',
   *   },
   *   'myapp/production/stripe': {
   *     'secretKey': 'STRIPE_SECRET_KEY',
   *   },
   * }
   */

  const results = {};

  for (const [secretName, keyMap] of Object.entries(secretMappings)) {
    try {
      const secret = await getSecret(secretName);

      for (const [secretKey, envVar] of Object.entries(keyMap)) {
        if (secretKey in secret) {
          process.env[envVar] = secret[secretKey];
          results[envVar] = '***loaded***';
        } else {
          console.warn(`Key '${secretKey}' not found in secret '${secretName}'`);
        }
      }
    } catch (err) {
      console.error(`Failed to load secret '${secretName}':`, err.message);
      throw err; // Don't start app with missing secrets
    }
  }

  console.log('✅ Secrets loaded:', Object.keys(results).join(', '));
  return results;
}

// ============================================================
// Example: Full App Config Loader
// ============================================================

async function loadAppConfig() {
  if (process.env.NODE_ENV !== 'production') {
    console.log('Using .env file (development mode)');
    return; // Use .env in development
  }

  console.log('Loading secrets from AWS Secrets Manager...');

  await loadSecretsToEnv({
    'myapp/production/mongodb': {
      'uri': 'MONGODB_URI',
    },
    'myapp/production/rds': {
      'host': 'RDS_HOST',
      'username': 'RDS_USERNAME',
      'password': 'RDS_PASSWORD',
      'database': 'RDS_DATABASE',
    },
    'myapp/production/jwt': {
      'secret': 'JWT_SECRET',
      'expiresIn': 'JWT_EXPIRES_IN',
    },
    'myapp/production/stripe': {
      'secretKey': 'STRIPE_SECRET_KEY',
      'webhookSecret': 'STRIPE_WEBHOOK_SECRET',
    },
    'myapp/production/sendgrid': {
      'apiKey': 'SENDGRID_API_KEY',
    },
  });
}

// ============================================================
// Admin Operations (use only from admin scripts, not in API)
// ============================================================

async function createSecret(name, value, description = '') {
  const { ARN } = await client.send(new CreateSecretCommand({
    Name: name,
    SecretString: typeof value === 'string' ? value : JSON.stringify(value),
    Description: description,
    Tags: [
      { Key: 'Project', Value: process.env.PROJECT_NAME || 'mern-app' },
      { Key: 'Environment', Value: process.env.NODE_ENV || 'production' },
    ],
  }));
  return { arn: ARN, name };
}

async function updateSecret(name, newValue) {
  await client.send(new UpdateSecretCommand({
    SecretId: name,
    SecretString: typeof newValue === 'string' ? newValue : JSON.stringify(newValue),
  }));
  secretCache.invalidate(name); // Clear cache after update
  return { updated: name };
}

async function deleteSecret(name, recoveryWindowDays = 30) {
  await client.send(new DeleteSecretCommand({
    SecretId: name,
    RecoveryWindowInDays: recoveryWindowDays,
  }));
  secretCache.invalidate(name);
  return { scheduled_deletion: name };
}

async function listSecrets(prefix = '') {
  const { SecretList } = await client.send(new ListSecretsCommand({
    Filters: prefix ? [{ Key: 'name', Values: [prefix] }] : [],
  }));
  return SecretList.map(s => ({
    name: s.Name,
    arn: s.ARN,
    description: s.Description,
    lastRotated: s.LastRotatedDate,
    lastAccessed: s.LastAccessedDate,
  }));
}

module.exports = {
  getSecret,
  getSecretValue,
  loadSecretsToEnv,
  loadAppConfig,
  createSecret,
  updateSecret,
  deleteSecret,
  listSecrets,
  secretCache,
};

// ============================================================
// Usage in server.js:
// ============================================================
// const { loadAppConfig } = require('./services/secretsService');
//
// async function startServer() {
//   await loadAppConfig();     // Load ALL secrets first
//   await connectDatabase();   // Now process.env.MONGODB_URI is set
//   app.listen(PORT);
// }

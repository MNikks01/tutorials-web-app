// SecretCache pattern — 1hr TTL, avoids per-request Secrets Manager API calls
import { SecretsManagerClient, GetSecretValueCommand } from '@aws-sdk/client-secrets-manager';

const client = new SecretsManagerClient({ region: process.env.AWS_REGION });
const cache  = new Map();          // secretName → { value, expiresAt }
const TTL_MS = 60 * 60 * 1000;    // 1 hour

export async function getSecret(secretName) {
  // Local dev: use environment variables directly
  if (process.env.NODE_ENV !== 'production' && process.env.DB_HOST) {
    return {
      host:     process.env.DB_HOST,
      port:     process.env.DB_PORT || 5432,
      database: process.env.DB_NAME,
      username: process.env.DB_USER,
      password: process.env.DB_PASSWORD,
    };
  }

  const cached = cache.get(secretName);
  if (cached && cached.expiresAt > Date.now()) {
    return cached.value;
  }

  const response = await client.send(new GetSecretValueCommand({ SecretId: secretName }));
  const value    = JSON.parse(response.SecretString);

  cache.set(secretName, { value, expiresAt: Date.now() + TTL_MS });
  return value;
}

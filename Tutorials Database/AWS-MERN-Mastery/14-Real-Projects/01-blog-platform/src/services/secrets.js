// src/services/secrets.js — SecretCache pattern (1hr TTL)
import { SecretsManagerClient, GetSecretValueCommand } from '@aws-sdk/client-secrets-manager';

const client = new SecretsManagerClient({ region: process.env.AWS_REGION || 'us-east-1' });
const cache = new Map();
const TTL = 3_600_000; // 1 hour

export async function getSecret(secretName) {
  if (!secretName) {
    // Local dev: use env vars directly
    return {
      mongodbUri: process.env.MONGODB_URI,
      jwtSecret:  process.env.JWT_SECRET || 'dev-secret',
    };
  }

  const cached = cache.get(secretName);
  if (cached?.expiresAt > Date.now()) return cached.value;

  const res = await client.send(new GetSecretValueCommand({ SecretId: secretName }));
  const value = JSON.parse(res.SecretString);
  cache.set(secretName, { value, expiresAt: Date.now() + TTL });
  return value;
}

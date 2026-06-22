import { SecretsManagerClient, GetSecretValueCommand } from '@aws-sdk/client-secrets-manager';
const client = new SecretsManagerClient({ region: process.env.AWS_REGION || 'us-east-1' });
const cache = new Map();

export async function getSecret(secretName) {
  if (!secretName) return { host: 'localhost', port: 5432, database: 'ecommerce', username: 'postgres', password: process.env.DB_PASSWORD || '' };
  const cached = cache.get(secretName);
  if (cached?.expiresAt > Date.now()) return cached.value;
  const res = await client.send(new GetSecretValueCommand({ SecretId: secretName }));
  const value = JSON.parse(res.SecretString);
  cache.set(secretName, { value, expiresAt: Date.now() + 3_600_000 });
  return value;
}

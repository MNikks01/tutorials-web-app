# Module 07: AWS Secrets Manager — Theory

## What is Secrets Manager?

**AWS Secrets Manager** is a service to store, rotate, and retrieve secrets (API keys, database passwords, JWT secrets, third-party credentials) securely.

**Why not .env files in production?**
- `.env` files on servers are readable by any process with filesystem access
- Secrets end up in deployment logs or commit history
- Manual rotation → stale credentials
- No audit trail of who accessed what secret

**Secrets Manager solves:**
- Encrypted storage (KMS encryption)
- Automatic rotation (for RDS, Redshift, DocumentDB — built-in; others via Lambda)
- IAM-based access control (only your EC2/Lambda role can read the secret)
- Full audit trail via CloudTrail
- Versioning and staged secrets

---

## Secrets Manager vs. SSM Parameter Store

| Feature | Secrets Manager | SSM Parameter Store |
|---------|----------------|---------------------|
| Cost | $0.40/secret/month | Free (standard), $0.05/advanced |
| Rotation | Automatic (built-in) | Manual (via Lambda) |
| Encryption | Always (KMS) | Optional (SecureString) |
| Cross-account | Yes | Yes |
| Best for | DB passwords, API keys, sensitive credentials | Non-sensitive config, feature flags |

**Rule:** Use Secrets Manager for **secrets**. Use Parameter Store for **configuration** (non-sensitive).

---

## Common Secrets for MERN Apps

| Secret Name | Contents |
|-------------|----------|
| `myapp/production/mongodb` | `{ "uri": "mongodb+srv://..." }` |
| `myapp/production/rds` | `{ "host": "...", "username": "...", "password": "..." }` |
| `myapp/production/jwt` | `{ "secret": "random-256-bit-string" }` |
| `myapp/production/stripe` | `{ "secretKey": "sk_live_...", "webhookSecret": "whsec_..." }` |
| `myapp/production/sendgrid` | `{ "apiKey": "SG...." }` |
| `myapp/production/redis` | `{ "url": "redis://..." }` |

---

## Integration with Node.js

The recommended pattern for production:

```
App starts → fetchSecrets() → cache in memory → use throughout lifetime
```

Don't call Secrets Manager on every request — that's slow and expensive. Fetch once at startup, cache, refresh periodically.

```javascript
const { SecretsManagerClient, GetSecretValueCommand } = require('@aws-sdk/client-secrets-manager');

const client = new SecretsManagerClient({ region: process.env.AWS_REGION });
const secretCache = new Map();

async function getSecret(secretName) {
  if (secretCache.has(secretName)) return secretCache.get(secretName);

  const { SecretString } = await client.send(new GetSecretValueCommand({
    SecretId: secretName,
  }));

  const parsed = JSON.parse(SecretString);
  secretCache.set(secretName, parsed);

  // Refresh cache every hour
  setTimeout(() => secretCache.delete(secretName), 60 * 60 * 1000);

  return parsed;
}

// Usage at server startup:
async function initConfig() {
  const secrets = await getSecret('myapp/production/mongodb');
  process.env.MONGODB_URI = secrets.uri;

  const jwtSecrets = await getSecret('myapp/production/jwt');
  process.env.JWT_SECRET = jwtSecrets.secret;
}
```

---

## Automatic Rotation

Secrets Manager can automatically rotate your RDS password every N days:

1. Lambda function creates a new password in RDS
2. Secrets Manager stores the new password
3. Your apps retrieve the new password via the Secret ARN (not hardcoded)
4. Old password is deprecated

**Your app must NOT hardcode secrets** — it must always call Secrets Manager to get the current value.

**Cost:** $0.40/secret/month + $0.05 per 10,000 API calls. For 10 secrets, that's $4/month — very cheap insurance.

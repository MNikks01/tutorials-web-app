# Module 07 Project: Secure Secrets Management

## Overview

Migrate all hardcoded secrets and .env values in your MERN app to Secrets Manager, implement SecretCache, and verify no credentials exist in code or environment variables.

## Tasks

### 1. Audit Existing Secrets
Identify all secrets in your app:
- MongoDB connection string
- JWT signing secrets
- Third-party API keys (Stripe, SendGrid, etc.)
- Any other passwords or keys

### 2. Create Secrets in AWS
```bash
for secret in mongodb jwt stripe; do
  aws secretsmanager create-secret \
    --name "mern-app/dev/$secret" \
    --description "$secret credentials for dev" \
    --secret-string '{"placeholder":"REPLACE_ME"}'
done
```

### 3. Implement SecretCache
Create `services/secretsService.js` with 1-hour TTL caching.

### 4. Update server.js
```javascript
async function startServer() {
  const secrets = await loadSecrets();
  await mongoose.connect(secrets.mongodb.uri);
  // ... rest of startup
}
```

### 5. Remove All .env Secret Values
```bash
# .env.example (safe to commit)
MONGODB_SECRET_ARN=arn:aws:secretsmanager:...
JWT_SECRET_ARN=arn:aws:secretsmanager:...

# .env (not committed — only non-secret local dev values)
PORT=5000
NODE_ENV=development
```

### 6. Update IAM Role
Attach the secrets read policy to your EC2/Lambda IAM role.

## Acceptance Criteria

- [ ] No hardcoded credentials anywhere in codebase
- [ ] No secrets in `.env` files (only ARNs and non-sensitive config)
- [ ] SecretCache implemented — verify single API call per hour in CloudTrail
- [ ] App fails fast at startup if a required secret is missing
- [ ] Dev environment uses local `.env` values, production uses Secrets Manager
- [ ] All secrets tagged with Project and Environment tags

## Stretch Goals

- [ ] Enable automatic rotation for RDS secret
- [ ] Set up CloudWatch alarm when rotation fails
- [ ] Cross-region replication for prod secrets
- [ ] Terraform manages secret resources (not values)

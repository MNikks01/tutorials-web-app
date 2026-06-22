# Module 07: Secrets Manager — Common Mistakes

## 1. Calling GetSecretValue on Every Request

**Mistake:** No caching — every API request triggers a Secrets Manager API call.

**Cost:** At 100 req/s: $1,296/month in API call fees alone.

**Fix:** Implement SecretCache with 1-hour TTL. See `nodejs-examples.md`.

---

## 2. Putting Secrets in .env and Deploying to EC2

**Mistake:**
```bash
# .env — committed to Git or stored on EC2 disk
MONGODB_URI=mongodb+srv://user:password@cluster...
JWT_SECRET=mysupersecret
```

**Problems:** `.env` files on disk are readable by anyone with shell access. Accidentally committed to Git exposes secrets to all developers and public repos.

**Fix:** No secrets on disk. Use Secrets Manager with IAM role access.

---

## 3. Using the Same Secret ARN Across Environments

**Mistake:**
```javascript
// Same secret for dev, staging, prod
const secret = await getSecret('arn:aws:secretsmanager:...:mern-app-db');
```

**Problem:** Dev code accidentally uses production DB. Rotation in prod affects dev. No environment isolation.

**Fix:** Name secrets with environment prefix: `mern-app/dev/db`, `mern-app/prod/db`. IAM policies grant each environment's role access only to its own prefix.

---

## 4. Secrets Appearing in Terraform State

**Mistake:** Setting `secret_string` to the actual value in Terraform:
```hcl
resource "aws_secretsmanager_secret_version" "db" {
  secret_string = '{"password": "actual-production-password"}' # ← In state file
}
```

**Problem:** `terraform.tfstate` contains the plaintext secret. Anyone with S3 read access to the state bucket can read all secrets.

**Fix:** Set placeholder value in Terraform, update manually, use `lifecycle { ignore_changes = [secret_string] }`.

---

## 5. Not Handling Rotation Transition Period

**Mistake:** App doesn't retry when DB auth fails during rotation.

**Problem:** During the brief rotation window, old credentials may still be cached but the DB has already updated to the new password. All DB queries fail for up to 1 hour (cache TTL).

**Fix:**
```javascript
// On DB connection failure: invalidate cache, reload secret, retry once
pool.on('error', async (err) => {
  if (err.message.includes('authentication')) {
    invalidateSecret(process.env.DB_SECRET_ARN);
    await reconnectPool(); // Rebuild pool with fresh credentials
  }
});
```

---

## 6. Storing Secrets in React Environment Variables

**Mistake:**
```bash
REACT_APP_DB_PASSWORD=realpassword   # Visible in browser bundle
REACT_APP_STRIPE_SECRET_KEY=sk_live_ # Embedded in JavaScript
```

**Problem:** Webpack bundles all `REACT_APP_*` vars into the JavaScript bundle, which is publicly downloadable.

**Fix:** Only public values in React env vars. Server-side code fetches secrets from Secrets Manager and never exposes them to the client.

# Module 07: Secrets Manager — Interview Questions & Answers

## Q1: What is the difference between Secrets Manager and SSM Parameter Store?

Both store sensitive config, but they serve different purposes.

**Secrets Manager:** Purpose-built for credentials. Supports automatic rotation via Lambda (built-in rotation for RDS, Redshift, DocumentDB). Stores structured JSON natively. Better audit trail. Supports cross-account access via resource policies. Costs $0.40/secret/month + API call charges.

**SSM Parameter Store:** General-purpose config storage. Free tier for standard parameters. SecureString (KMS-encrypted) at $0.05/param/month. No automatic rotation. Better for feature flags, app config, non-rotating values.

Rule of thumb: database passwords → Secrets Manager (automatic rotation). Feature flags, connection strings that don't rotate → SSM Parameter Store.

---

## Q2: How do you prevent making a Secrets Manager API call on every request?

Implement in-memory caching with TTL. Fetch the secret once, store in a `Map` with an expiry timestamp. On subsequent calls, return from cache if not expired.

```javascript
const cache = new Map();
const TTL = 60 * 60 * 1000; // 1 hour

async function getSecret(id) {
  const hit = cache.get(id);
  if (hit && Date.now() < hit.expiresAt) return hit.value;

  const result = await smClient.send(new GetSecretValueCommand({ SecretId: id }));
  const value = JSON.parse(result.SecretString);
  cache.set(id, { value, expiresAt: Date.now() + TTL });
  return value;
}
```

During rotation: the Lambda rotation function updates the secret, and your app picks up the new value after cache expiry. During the TTL window, some instances may use the old secret. To handle this: when a DB connection fails with auth error, invalidate the cache and retry once.

---

## Q3: How do you prevent secrets from appearing in Terraform state?

Terraform state stores all resource attributes in plaintext in `terraform.tfstate`. For secrets, use one of these approaches:

**Option 1:** Create the secret resource in Terraform but set the value manually and use `ignore_changes`:
```hcl
resource "aws_secretsmanager_secret_version" "db" {
  secret_id     = aws_secretsmanager_secret.db.id
  secret_string = "PLACEHOLDER"
  lifecycle { ignore_changes = [secret_string] }
}
```

**Option 2:** Use `random_password` resource — values ARE in state, but state is encrypted at rest with AWS S3 server-side encryption and access-controlled with IAM.

**Option 3:** Store state in S3 with encryption + DynamoDB locking, restrict state access to CI/CD role only.

---

## Q4: How does secret rotation work with RDS?

AWS provides a managed rotation Lambda for RDS. When triggered (on schedule or manually):
1. Lambda creates a new password and sets it on the RDS instance
2. Lambda updates the secret in Secrets Manager with the new password
3. Old password remains valid briefly (overlap period)
4. After overlap, old password is deactivated

Application impact: if your app caches the secret for 1 hour, it may use the old password for up to 1 hour after rotation. Mitigate with: short TTL (5-15 min) or a connection error retry that invalidates the cache.

---

## Q5: How do you audit who accessed a secret?

Every `GetSecretValue` call is logged in CloudTrail. Query with:
```bash
aws cloudtrail lookup-events \
  --lookup-attributes AttributeKey=EventName,AttributeValue=GetSecretValue
```

The event includes: IAM identity (who), secret ARN (what), timestamp, source IP, user agent. This is useful for compliance (SOC2, HIPAA) and security incident investigation.

---

## Q6: Why should you never put secrets in EC2 user data or environment variables?

**User data:** Visible in the EC2 console to anyone with `ec2:DescribeInstanceAttribute`. Stored in instance metadata unencrypted. Logged in instance launch records.

**Environment variables:** Visible to all processes running as the same user. Can be read from `/proc/{pid}/environ` on Linux. Logged by some process managers. Exposed in crash dumps and error reporting tools (Sentry, Datadog) if not filtered.

**Correct approach:** Use IAM roles. The EC2 instance role is granted `secretsmanager:GetSecretValue`. The SDK fetches temporary credentials from the instance metadata service (IMDS). No secrets in code, config, or environment variables.

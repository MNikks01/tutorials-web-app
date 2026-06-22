# Module 07: Secrets Manager — AWS CLI Examples

```bash
# Create secret (JSON structure)
aws secretsmanager create-secret \
  --name "mern-app/prod/db" \
  --secret-string '{"host":"db.example.com","user":"app","password":"S3cur3!Pass"}'

# Get full secret value
aws secretsmanager get-secret-value --secret-id "mern-app/prod/db"

# Get only the secret string (pipe-friendly)
aws secretsmanager get-secret-value \
  --secret-id "mern-app/prod/db" \
  --query 'SecretString' --output text

# Update secret (creates new version AWSCURRENT)
aws secretsmanager put-secret-value \
  --secret-id "mern-app/prod/db" \
  --secret-string '{"host":"db.example.com","user":"app","password":"NewS3cur3!Pass"}'

# List all secrets (filtered by tag)
aws secretsmanager list-secrets \
  --filters Key=tag-key,Values=Environment Key=tag-value,Values=prod \
  --query 'SecretList[*].{Name:Name,ARN:ARN,LastChanged:LastChangedDate}' \
  --output table

# Describe a secret (no value, just metadata)
aws secretsmanager describe-secret --secret-id "mern-app/prod/db"

# List versions
aws secretsmanager list-secret-version-ids --secret-id "mern-app/prod/db"

# Get a specific version
aws secretsmanager get-secret-value \
  --secret-id "mern-app/prod/db" \
  --version-stage AWSPREVIOUS  # Get previous version during rotation

# Rotate secret immediately (requires rotation Lambda configured)
aws secretsmanager rotate-secret \
  --secret-id "mern-app/prod/rds-password" \
  --rotate-immediately

# Tag a secret
aws secretsmanager tag-resource \
  --secret-id "mern-app/prod/db" \
  --tags Key=Environment,Value=prod Key=Project,Value=mern-app

# Delete secret (with 7-day recovery window)
aws secretsmanager delete-secret \
  --secret-id "mern-app/dev/test-secret" \
  --recovery-window-in-days 7

# Force delete immediately (no recovery)
aws secretsmanager delete-secret \
  --secret-id "mern-app/dev/test-secret" \
  --force-delete-without-recovery

# Restore a deleted secret (within recovery window)
aws secretsmanager restore-secret --secret-id "mern-app/dev/test-secret"

# Replicate secret to another region (for multi-region deployments)
aws secretsmanager replicate-secret-to-regions \
  --secret-id "mern-app/prod/db" \
  --add-replica-regions Region=ap-south-1

# Check replica status
aws secretsmanager describe-secret --secret-id "mern-app/prod/db" \
  --query 'ReplicationStatus'
```

## Comparing SSM vs Secrets Manager

```bash
# SSM Parameter Store — better for config flags
aws ssm put-parameter --name "/mern/dev/feature-flags/dark-mode" \
  --value "true" --type String --overwrite

aws ssm get-parameter --name "/mern/dev/feature-flags/dark-mode" \
  --query 'Parameter.Value' --output text

# Get multiple parameters at once
aws ssm get-parameters-by-path \
  --path "/mern/dev/" \
  --recursive \
  --with-decryption \
  --query 'Parameters[*].{Name:Name,Value:Value}' \
  --output table

# SSM SecureString — encrypted but no JSON parsing support
aws ssm put-parameter --name "/mern/dev/stripe-key" \
  --value "sk_test_xxxx" --type SecureString --overwrite

# Cost comparison
echo "SSM Standard: FREE | SSM SecureString: $0.05/param/month"
echo "Secrets Manager: $0.40/secret/month + $0.05/10K API calls"
echo ""
echo "Rule: Use Secrets Manager for DB passwords (rotation support)"
echo "      Use SSM for feature flags, app config, non-sensitive strings"
```

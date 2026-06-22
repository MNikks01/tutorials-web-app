# Module 07: Secrets Manager — Solutions

## Exercise 3 Solution: Cost Calculation

```
API calls per day:    100 req/s × 86,400 s = 8,640,000 calls/day
API calls per month:  8,640,000 × 30 = 259,200,000 calls/month
Cost without cache:   259,200,000 / 10,000 × $0.05 = $1,296/month

With 1-hour cache (720 refreshes/day):
  API calls per month: 720 × 30 = 21,600 calls
  Cost: 21,600 / 10,000 × $0.05 = $0.11/month

Savings: $1,295.89/month (99.99% reduction)

This is why the SecretCache pattern is critical.
Even a 5-minute cache would save 99.9%.
```

## Exercise 4 Solution: Terraform with ignore_changes

```hcl
resource "aws_secretsmanager_secret_version" "mongodb" {
  secret_id     = aws_secretsmanager_secret.mongodb.id
  secret_string = jsonencode({ uri = "PLACEHOLDER" })

  lifecycle {
    ignore_changes = [secret_string]
    # ^ After first apply, Terraform won't overwrite manual updates
  }
}
```

After `terraform apply`, update manually:
```bash
aws secretsmanager put-secret-value \
  --secret-id "mern-app/dev/mongodb" \
  --secret-string '{"uri":"mongodb+srv://realuser:realpass@cluster.mongodb.net/merndb"}'
```

Run `terraform apply` again — no change to the secret value.

## Common Issues

**`AccessDeniedException` when calling GetSecretValue:**
- EC2/Lambda IAM role doesn't have `secretsmanager:GetSecretValue` permission
- IAM policy references wrong secret ARN (check region + account ID)
- KMS policy doesn't allow `kms:Decrypt` for the role

```bash
# Check what IAM role the EC2 is using
curl -s http://169.254.169.254/latest/meta-data/iam/security-credentials/

# Simulate permission (before testing on EC2)
aws iam simulate-principal-policy \
  --policy-source-arn arn:aws:iam::ACCOUNT:role/ROLE_NAME \
  --action-names secretsmanager:GetSecretValue \
  --resource-arns arn:aws:secretsmanager:us-east-1:ACCOUNT:secret:mern-app/dev/mongodb-xxxxxx
```

**Secret not found in Node.js:**
- Check `process.env.AWS_REGION` matches where secret was created
- Secret ARN vs secret name: pass the full ARN for cross-region/cross-account
- Secret was recently deleted (in recovery window) — restore it first

**JSON parse error:**
```javascript
// SecretString may not always be JSON
const value = result.SecretString;
try {
  return JSON.parse(value);
} catch {
  return value; // Return as plain string if not JSON
}
```

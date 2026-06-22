# Module 07: Secrets Manager — Practical Guide

## Step 1: Create Secrets

```bash
# Create a database secret
aws secretsmanager create-secret \
  --name "mern-app/dev/mongodb" \
  --description "MongoDB Atlas connection string for dev" \
  --secret-string '{"uri":"mongodb+srv://user:pass@cluster.mongodb.net/mernapp"}'

# Create an API key secret
aws secretsmanager create-secret \
  --name "mern-app/dev/stripe" \
  --description "Stripe API keys" \
  --secret-string '{
    "publishableKey": "pk_test_xxxxxx",
    "secretKey": "sk_test_xxxxxx",
    "webhookSecret": "whsec_xxxxxx"
  }'

# Create a JWT secret
aws secretsmanager create-secret \
  --name "mern-app/dev/jwt" \
  --description "JWT signing secrets" \
  --secret-string '{
    "accessSecret": "super-random-64-char-secret-for-access-tokens-abc123",
    "refreshSecret": "different-random-64-char-secret-for-refresh-tokens-xyz789"
  }'
```

## Step 2: Retrieve Secrets

```bash
# Get secret value
aws secretsmanager get-secret-value \
  --secret-id "mern-app/dev/mongodb" \
  --query 'SecretString' --output text | jq .

# Get just the URI
aws secretsmanager get-secret-value \
  --secret-id "mern-app/dev/mongodb" \
  --query 'SecretString' --output text | jq -r '.uri'

# List all secrets with a prefix
aws secretsmanager list-secrets \
  --filter Key=name,Values=mern-app/ \
  --query 'SecretList[*].{Name:Name,LastChanged:LastChangedDate}'
```

## Step 3: Update Secrets

```bash
# Update the secret value (creates a new version)
aws secretsmanager put-secret-value \
  --secret-id "mern-app/dev/mongodb" \
  --secret-string '{"uri":"mongodb+srv://user:newpass@cluster.mongodb.net/mernapp"}'

# List versions of a secret
aws secretsmanager list-secret-version-ids \
  --secret-id "mern-app/dev/mongodb"
```

## Step 4: Configure IAM Permissions

```bash
# Only allow your EC2/Lambda IAM role to read specific secrets
# Attach this policy to your EC2 instance role:
cat << 'EOF'
{
  "Version": "2012-10-17",
  "Statement": [
    {
      "Effect": "Allow",
      "Action": [
        "secretsmanager:GetSecretValue",
        "secretsmanager:DescribeSecret"
      ],
      "Resource": [
        "arn:aws:secretsmanager:us-east-1:ACCOUNT_ID:secret:mern-app/dev/*"
      ]
    }
  ]
}
EOF
```

## Step 5: Test Access from EC2

```bash
# SSH to EC2, test Secrets Manager access (no credentials needed — uses IAM role)
aws secretsmanager get-secret-value \
  --secret-id "mern-app/dev/mongodb" \
  --region us-east-1 \
  --query 'SecretString' --output text
```

## Step 6: Enable Automatic Rotation (for RDS)

```bash
# Enable rotation for an RDS password secret
aws secretsmanager rotate-secret \
  --secret-id "mern-app/dev/rds-password" \
  --rotation-rules AutomaticallyAfterDays=30

# Check rotation status
aws secretsmanager describe-secret \
  --secret-id "mern-app/dev/rds-password" \
  --query 'RotationEnabled'
```

## Step 7: Compare SSM Parameter Store vs Secrets Manager

```bash
# SSM Parameter Store — free tier for standard parameters
aws ssm put-parameter \
  --name "/mern-app/dev/feature-flag" \
  --value "true" \
  --type String

# SSM SecureString — encrypted, $0.05/month per parameter
aws ssm put-parameter \
  --name "/mern-app/dev/api-key" \
  --value "sk_test_xxxx" \
  --type SecureString

# Secrets Manager — $0.40/month per secret + $0.05/10K API calls
# Better for: structured JSON secrets, automatic rotation, cross-account access
```

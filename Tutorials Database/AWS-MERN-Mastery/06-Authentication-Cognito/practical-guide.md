# Module 06: Cognito Authentication — Practical Guide

## Step 1: Create User Pool

```bash
# Create User Pool with email sign-in and strong password policy
USER_POOL_ID=$(aws cognito-idp create-user-pool \
  --pool-name mern-app-users \
  --auto-verified-attributes email \
  --username-attributes email \
  --policies '{
    "PasswordPolicy": {
      "MinimumLength": 8,
      "RequireUppercase": true,
      "RequireLowercase": true,
      "RequireNumbers": true,
      "RequireSymbols": false
    }
  }' \
  --account-recovery-setting '{
    "RecoveryMechanisms": [{"Priority":1,"Name":"verified_email"}]
  }' \
  --mfa-configuration OFF \
  --schema '[
    {"Name":"email","Required":true,"Mutable":false},
    {"Name":"name","Required":true,"Mutable":true}
  ]' \
  --query 'UserPool.Id' --output text)

echo "User Pool ID: $USER_POOL_ID"
```

## Step 2: Create App Client

```bash
# Create app client (no client secret — for SPA/mobile)
CLIENT_ID=$(aws cognito-idp create-user-pool-client \
  --user-pool-id $USER_POOL_ID \
  --client-name mern-app-client \
  --no-generate-secret \
  --explicit-auth-flows \
    ALLOW_USER_PASSWORD_AUTH \
    ALLOW_REFRESH_TOKEN_AUTH \
    ALLOW_USER_SRP_AUTH \
  --access-token-validity 15 \
  --id-token-validity 60 \
  --refresh-token-validity 7 \
  --token-validity-units '{
    "AccessToken":"minutes",
    "IdToken":"minutes",
    "RefreshToken":"days"
  }' \
  --prevent-user-existence-errors ENABLED \
  --query 'UserPoolClient.ClientId' --output text)

echo "Client ID: $CLIENT_ID"
```

## Step 3: Configure Domain (for Hosted UI)

```bash
# Add a custom domain prefix for Cognito hosted UI (optional)
aws cognito-idp create-user-pool-domain \
  --domain "mern-app-auth" \
  --user-pool-id $USER_POOL_ID
```

## Step 4: Test Registration Flow

```bash
# Sign up a test user
aws cognito-idp sign-up \
  --client-id $CLIENT_ID \
  --username "test@example.com" \
  --password "Test1234!" \
  --user-attributes \
    Name=email,Value=test@example.com \
    Name=name,Value="Test User"

# Admin confirm (skip email verification for dev)
aws cognito-idp admin-confirm-sign-up \
  --user-pool-id $USER_POOL_ID \
  --username "test@example.com"

# Sign in and get tokens
TOKENS=$(aws cognito-idp initiate-auth \
  --client-id $CLIENT_ID \
  --auth-flow USER_PASSWORD_AUTH \
  --auth-parameters USERNAME=test@example.com,PASSWORD=Test1234!)

echo $TOKENS | jq '.AuthenticationResult.{AccessToken, IdToken, RefreshToken}'
```

## Step 5: Verify JWT in Express

```bash
# Install the JWT verifier
npm install aws-jwt-verify

# Set environment variables
COGNITO_USER_POOL_ID=us-east-1_xxxxxx
COGNITO_CLIENT_ID=xxxxxxxxxxxxxxxxxxxxxxxx
```

## Step 6: Test Token Verification

```bash
# Decode the access token (base64)
ACCESS_TOKEN=$(echo $TOKENS | jq -r '.AuthenticationResult.AccessToken')
echo $ACCESS_TOKEN | cut -d'.' -f2 | base64 -d 2>/dev/null | jq .

# Test your protected API endpoint
curl -H "Authorization: Bearer $ACCESS_TOKEN" http://localhost:5000/api/users/me
```

## Step 7: List and Manage Users

```bash
# List all users in the pool
aws cognito-idp list-users \
  --user-pool-id $USER_POOL_ID \
  --query 'Users[*].{Username:Username,Status:UserStatus,Email:Attributes[?Name==`email`].Value|[0]}'

# Disable a user (account suspension)
aws cognito-idp admin-disable-user \
  --user-pool-id $USER_POOL_ID \
  --username "test@example.com"

# Force password reset
aws cognito-idp admin-reset-user-password \
  --user-pool-id $USER_POOL_ID \
  --username "test@example.com"

# Delete user
aws cognito-idp admin-delete-user \
  --user-pool-id $USER_POOL_ID \
  --username "test@example.com"
```

## Step 8: Add Custom Attributes

```bash
# Add a 'role' attribute to the User Pool
aws cognito-idp add-custom-attributes \
  --user-pool-id $USER_POOL_ID \
  --custom-attributes '[
    {"Name":"role","AttributeDataType":"String","Mutable":true},
    {"Name":"tenantId","AttributeDataType":"String","Mutable":false}
  ]'

# Set custom attribute for a user
aws cognito-idp admin-update-user-attributes \
  --user-pool-id $USER_POOL_ID \
  --username "test@example.com" \
  --user-attributes Name=custom:role,Value=admin
```

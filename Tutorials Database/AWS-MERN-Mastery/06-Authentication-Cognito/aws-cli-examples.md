# Module 06: Cognito — AWS CLI Examples

## User Pool Management

```bash
# List all user pools
aws cognito-idp list-user-pools --max-results 20

# Describe a user pool
aws cognito-idp describe-user-pool --user-pool-id $USER_POOL_ID

# Get app client details
aws cognito-idp describe-user-pool-client \
  --user-pool-id $USER_POOL_ID \
  --client-id $CLIENT_ID

# Update password policy
aws cognito-idp update-user-pool \
  --user-pool-id $USER_POOL_ID \
  --policies '{
    "PasswordPolicy": {
      "MinimumLength": 12,
      "RequireUppercase": true,
      "RequireLowercase": true,
      "RequireNumbers": true,
      "RequireSymbols": true,
      "TemporaryPasswordValidityDays": 7
    }
  }'

# Enable MFA (optional, TOTP)
aws cognito-idp set-user-pool-mfa-config \
  --user-pool-id $USER_POOL_ID \
  --software-token-mfa-configuration Enabled=true \
  --mfa-configuration OPTIONAL
```

## Auth Flows

```bash
# Register (sign up)
aws cognito-idp sign-up \
  --client-id $CLIENT_ID \
  --username user@example.com \
  --password 'Str0ng!Pass' \
  --user-attributes \
    Name=email,Value=user@example.com \
    Name=name,Value="Jane Doe"

# Confirm email with verification code
aws cognito-idp confirm-sign-up \
  --client-id $CLIENT_ID \
  --username user@example.com \
  --confirmation-code 123456

# Resend confirmation code
aws cognito-idp resend-confirmation-code \
  --client-id $CLIENT_ID \
  --username user@example.com

# Sign in (USER_PASSWORD_AUTH)
aws cognito-idp initiate-auth \
  --client-id $CLIENT_ID \
  --auth-flow USER_PASSWORD_AUTH \
  --auth-parameters USERNAME=user@example.com,PASSWORD='Str0ng!Pass'

# Refresh tokens
REFRESH_TOKEN="eyJ..."
aws cognito-idp initiate-auth \
  --client-id $CLIENT_ID \
  --auth-flow REFRESH_TOKEN_AUTH \
  --auth-parameters REFRESH_TOKEN=$REFRESH_TOKEN

# Sign out (global — invalidates all refresh tokens)
aws cognito-idp global-sign-out \
  --access-token $ACCESS_TOKEN

# Forgot password (sends reset email)
aws cognito-idp forgot-password \
  --client-id $CLIENT_ID \
  --username user@example.com

# Confirm new password
aws cognito-idp confirm-forgot-password \
  --client-id $CLIENT_ID \
  --username user@example.com \
  --confirmation-code 654321 \
  --password 'NewStr0ng!Pass'

# Change password (while logged in)
aws cognito-idp change-password \
  --access-token $ACCESS_TOKEN \
  --previous-password 'OldPass1!' \
  --proposed-password 'NewPass2!'
```

## Admin Operations

```bash
# Admin create user (bypasses registration flow)
aws cognito-idp admin-create-user \
  --user-pool-id $USER_POOL_ID \
  --username admin@example.com \
  --user-attributes \
    Name=email,Value=admin@example.com \
    Name=name,Value="Admin User" \
    Name=email_verified,Value=true \
  --temporary-password 'Temp1234!' \
  --message-action SUPPRESS  # Don't send welcome email

# Set permanent password
aws cognito-idp admin-set-user-password \
  --user-pool-id $USER_POOL_ID \
  --username admin@example.com \
  --password 'Perm1234!' \
  --permanent

# Add user to group
aws cognito-idp admin-add-user-to-group \
  --user-pool-id $USER_POOL_ID \
  --username admin@example.com \
  --group-name Admins

# Remove from group
aws cognito-idp admin-remove-user-from-group \
  --user-pool-id $USER_POOL_ID \
  --username admin@example.com \
  --group-name Admins

# List users in a group
aws cognito-idp list-users-in-group \
  --user-pool-id $USER_POOL_ID \
  --group-name Admins

# Get user details (admin)
aws cognito-idp admin-get-user \
  --user-pool-id $USER_POOL_ID \
  --username user@example.com

# Search users
aws cognito-idp list-users \
  --user-pool-id $USER_POOL_ID \
  --filter 'email = "user@example.com"'

# List all users (paginated)
aws cognito-idp list-users \
  --user-pool-id $USER_POOL_ID \
  --limit 60 \
  --query 'Users[*].{Email:Attributes[?Name==`email`].Value|[0],Status:UserStatus,Created:UserCreateDate}'
```

## Groups

```bash
# Create groups
aws cognito-idp create-group \
  --user-pool-id $USER_POOL_ID \
  --group-name Admins \
  --description "Administrator users" \
  --precedence 1

aws cognito-idp create-group \
  --user-pool-id $USER_POOL_ID \
  --group-name Users \
  --description "Standard users" \
  --precedence 10

# List groups
aws cognito-idp list-groups --user-pool-id $USER_POOL_ID
```

## Token Inspection

```bash
# Decode JWT payload (base64 decode middle section)
TOKEN="eyJraWQi..."
echo $TOKEN | cut -d'.' -f2 | base64 -d 2>/dev/null | python3 -m json.tool

# Get Cognito JWKS (public keys for verification)
REGION="us-east-1"
curl "https://cognito-idp.$REGION.amazonaws.com/$USER_POOL_ID/.well-known/jwks.json" | jq .
```

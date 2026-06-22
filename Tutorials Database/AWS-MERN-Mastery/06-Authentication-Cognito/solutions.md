# Module 06: Cognito — Solutions

## Exercise 1 Solution: Create User Pool

```bash
# Full setup script
USER_POOL_ID=$(aws cognito-idp create-user-pool \
  --pool-name mern-exercise-pool \
  --username-attributes email \
  --auto-verified-attributes email \
  --policies '{
    "PasswordPolicy": {
      "MinimumLength": 8,
      "RequireUppercase": true,
      "RequireLowercase": true,
      "RequireNumbers": true,
      "RequireSymbols": false,
      "TemporaryPasswordValidityDays": 7
    }
  }' \
  --account-recovery-setting '{"RecoveryMechanisms":[{"Priority":1,"Name":"verified_email"}]}' \
  --schema '[{"Name":"email","Required":true,"Mutable":false},{"Name":"name","Required":true,"Mutable":true}]' \
  --query 'UserPool.Id' --output text)

CLIENT_ID=$(aws cognito-idp create-user-pool-client \
  --user-pool-id $USER_POOL_ID \
  --client-name exercise-client \
  --no-generate-secret \
  --explicit-auth-flows ALLOW_USER_PASSWORD_AUTH ALLOW_REFRESH_TOKEN_AUTH \
  --access-token-validity 15 \
  --id-token-validity 60 \
  --refresh-token-validity 7 \
  --token-validity-units '{"AccessToken":"minutes","IdToken":"minutes","RefreshToken":"days"}' \
  --prevent-user-existence-errors ENABLED \
  --query 'UserPoolClient.ClientId' --output text)

echo "Pool: $USER_POOL_ID | Client: $CLIENT_ID"

# Register test user
aws cognito-idp sign-up \
  --client-id $CLIENT_ID \
  --username exercise@example.com \
  --password 'Exercise1!' \
  --user-attributes Name=email,Value=exercise@example.com Name=name,Value="Exercise User"

# Skip email confirmation in dev
aws cognito-idp admin-confirm-sign-up \
  --user-pool-id $USER_POOL_ID \
  --username exercise@example.com

# Sign in
TOKENS=$(aws cognito-idp initiate-auth \
  --client-id $CLIENT_ID \
  --auth-flow USER_PASSWORD_AUTH \
  --auth-parameters USERNAME=exercise@example.com,PASSWORD='Exercise1!')

ACCESS_TOKEN=$(echo $TOKENS | jq -r '.AuthenticationResult.AccessToken')

# Decode token payload
echo $ACCESS_TOKEN | cut -d'.' -f2 | base64 -d 2>/dev/null | jq '{sub, exp, username: ."cognito:username", groups: ."cognito:groups"}'
```

---

## Exercise 5 Solution: Groups and Role-Based Access

```bash
# Create groups
aws cognito-idp create-group \
  --user-pool-id $USER_POOL_ID --group-name Admins \
  --description "Administrators" --precedence 1

aws cognito-idp create-group \
  --user-pool-id $USER_POOL_ID --group-name Users \
  --description "Standard users" --precedence 10

# Add test user to Admins
aws cognito-idp admin-add-user-to-group \
  --user-pool-id $USER_POOL_ID \
  --username exercise@example.com \
  --group-name Admins

# Sign in again to get a token with the group claim
TOKENS=$(aws cognito-idp initiate-auth \
  --client-id $CLIENT_ID \
  --auth-flow USER_PASSWORD_AUTH \
  --auth-parameters USERNAME=exercise@example.com,PASSWORD='Exercise1!')

ACCESS_TOKEN=$(echo $TOKENS | jq -r '.AuthenticationResult.AccessToken')

# Verify group is in token
echo $ACCESS_TOKEN | cut -d'.' -f2 | base64 -d 2>/dev/null | jq '."cognito:groups"'
# Should output: ["Admins"]
```

Express admin route:
```javascript
const { cognitoAuth, requireGroup } = require('./middleware/cognitoAuth');

// Only Admins can access
router.get('/admin/users', cognitoAuth, requireGroup('Admins'), async (req, res) => {
  const users = await User.find({}).select('-password').limit(50);
  res.json({ users });
});
```

React Admin-only route:
```jsx
// ProtectedRoute with admin check
<Route path="/admin" element={
  <ProtectedRoute requireAdmin>
    <AdminPanel />
  </ProtectedRoute>
} />
```

---

## Common Errors and Fixes

**`NotAuthorizedException: Incorrect username or password.`**
- Correct email and password being sent? Check request body
- User not confirmed? Run `admin-confirm-sign-up` in dev

**`UserNotFoundException` returned to client**
- `PreventUserExistenceErrors` not enabled on the app client
- Enable it: user existence errors return `NotAuthorizedException` instead

**JWT verification fails: `Cannot read JWKS`**
- The `COGNITO_USER_POOL_ID` env var is wrong (wrong region prefix or pool ID)
- Verify: `aws cognito-idp describe-user-pool --user-pool-id $USER_POOL_ID`
- JWKS URL must be: `https://cognito-idp.REGION.amazonaws.com/POOL_ID/.well-known/jwks.json`

**`InvalidParameterException: USER_PASSWORD_AUTH flow not enabled`**
- Add `ALLOW_USER_PASSWORD_AUTH` to the app client's explicit auth flows
- Cannot add it after creation via console in some regions — recreate the client

**Token has no `cognito:groups` claim**
- User is not in any group (expected if groups are empty)
- After adding to a group, the user must sign in again — the claim is only added at token issuance, not retroactively

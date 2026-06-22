# Module 06: Cognito — Interview Questions & Answers

## Q1: How does Cognito JWT verification work in Express?

Cognito signs JWTs with RSA private keys and publishes the corresponding public keys at a JWKS (JSON Web Key Set) endpoint: `https://cognito-idp.{region}.amazonaws.com/{userPoolId}/.well-known/jwks.json`.

The `aws-jwt-verify` library fetches these public keys (caches them) and verifies the signature, expiry, issuer, and audience on every request. No network call to Cognito is required per request — it's a pure cryptographic check using the cached public keys.

```javascript
const verifier = CognitoJwtVerifier.create({
  userPoolId: process.env.COGNITO_USER_POOL_ID,
  tokenUse: 'access',
  clientId: process.env.COGNITO_CLIENT_ID,
});

const payload = await verifier.verify(token);
// payload.sub = user ID, payload['cognito:groups'] = groups
```

---

## Q2: What is the difference between Access Token, ID Token, and Refresh Token?

**Access Token:** Used to call your API. Contains `sub`, `username`, `cognito:groups`, custom attributes. Should be validated in Express. Short-lived (15 minutes recommended).

**ID Token:** Contains user profile data (email, name, custom attributes). Intended to be consumed by the client. Used to populate `req.user` in Express if you need profile data without a DB lookup. Also a JWT, same expiry as Access Token.

**Refresh Token:** Opaque token (not a JWT) used to get new Access/ID tokens when they expire. Long-lived (7+ days). Must be stored securely. Cannot be decoded. Invalidated by `GlobalSignOut`.

---

## Q3: How do you implement token refresh in React without logging out the user?

When a request returns 401, an axios interceptor queues all subsequent requests, requests a new access token using the refresh token, then retries all queued requests with the new token.

The key challenge is preventing multiple simultaneous refresh calls when many requests fail at once. Solved with a `isRefreshing` flag and a promise queue:

```javascript
if (isRefreshing) {
  // Queue this request
  return new Promise((resolve, reject) => {
    refreshQueue.push({ resolve, reject });
  }).then(newToken => retry original request with newToken);
}
// Only one refresh in-flight at a time
```

---

## Q4: How do you handle role-based access with Cognito?

Two approaches:

**Cognito Groups (recommended):** Add users to groups (Admins, Users, etc.). Groups appear as `cognito:groups` in the JWT. Express middleware checks group membership.

**Custom Attributes:** Add `custom:role` attribute to the User Pool schema. Set via `AdminUpdateUserAttributes`. Appears in the JWT but requires careful validation — custom attributes can be set by users unless the write attribute is excluded from the client.

Best practice: use Groups for coarse-grained access (admin/user/moderator) and custom attributes for fine-grained data (tenant ID, subscription tier).

---

## Q5: What is `preventUserExistenceErrors` and why should it be enabled?

Without this setting, Cognito returns different errors for "wrong password" vs "user doesn't exist": `NotAuthorizedException` vs `UserNotFoundException`. This lets attackers enumerate valid emails by trying registrations or logins.

With `preventUserExistenceErrors: ENABLED`, all authentication failures return `NotAuthorizedException` regardless of whether the user exists, making email enumeration impossible.

---

## Q6: What is the difference between User Pool and Identity Pool?

**User Pool:** Authentication service. Manages users, passwords, MFA, email verification. Issues JWTs. Used to authenticate users and call your API.

**Identity Pool:** Authorization service for AWS resources. Maps Cognito users (or social login providers) to IAM roles. Issues temporary AWS credentials (`STS:AssumeRoleWithWebIdentity`). Used when your React app needs to call AWS services directly (S3 upload, DynamoDB).

Most MERN apps only need a User Pool. Add Identity Pool only when the browser needs direct AWS SDK access (e.g., uploading to S3 without going through your API).

---

## Q7: How do you add Lambda triggers to Cognito for custom logic?

Common triggers: Pre-signup (block disposable email domains), Post-confirmation (create user in MongoDB), Pre-token-generation (add custom claims), Custom message (branded emails).

```javascript
// Lambda: Post-confirmation trigger — create user in MongoDB
exports.handler = async (event) => {
  if (event.triggerSource === 'PostConfirmation_ConfirmSignUp') {
    await User.create({
      cognitoSub: event.request.userAttributes.sub,
      email: event.request.userAttributes.email,
      name: event.request.userAttributes.name,
    });
  }
  return event;  // Must return event object
};
```

```hcl
resource "aws_cognito_user_pool" "main" {
  lambda_config {
    post_confirmation = aws_lambda_function.post_confirmation.arn
  }
}
```

Triggers must complete within 5 seconds or Cognito times out and the operation fails for the user.

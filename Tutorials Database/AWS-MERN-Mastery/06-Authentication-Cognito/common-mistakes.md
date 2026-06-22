# Module 06: Cognito — Common Mistakes

## 1. Using a Client Secret in a React/Browser App

**Mistake:** Creating a Cognito app client with `GenerateSecret = true` and using it in the React app.

**Problem:** The client secret must be included in every auth request. Browser apps cannot hide secrets — it's visible in DevTools. Anyone who extracts it can make auth requests on behalf of your app.

**Fix:** For browser/mobile apps, always create the client with `GenerateSecret = false` (the "No client secret" option). Secrets are only for server-side applications.

---

## 2. Not Setting preventUserExistenceErrors

**Mistake:** Default setting allows Cognito to return `UserNotFoundException` on login.

**Problem:** Attackers can brute-force email enumeration: try to log in with `test@gmail.com` — if they get `NotAuthorizedException` the email exists; if `UserNotFoundException` it doesn't.

**Fix:** Enable on the app client:
```bash
aws cognito-idp update-user-pool-client \
  --user-pool-id $USER_POOL_ID \
  --client-id $CLIENT_ID \
  --prevent-user-existence-errors ENABLED
```

---

## 3. Storing Refresh Tokens in localStorage

**Mistake:** Storing the refresh token in `localStorage` or `sessionStorage`.

**Problem:** XSS attacks can read `localStorage`. If any script on your page is compromised (including a third-party library), the refresh token can be stolen and used to generate infinite access tokens.

**Better practice:** Store refresh tokens in an HttpOnly, Secure, SameSite=Strict cookie. If you must use localStorage, implement XSS protections (CSP headers, sanitized inputs) and keep refresh token TTL short (1-3 days).

---

## 4. Not Handling Token Expiry in React

**Mistake:** Storing tokens and never refreshing them. 15 minutes later, all API calls fail with 401, and the user is confused.

**Fix:** Add an axios response interceptor that catches 401, refreshes the token, and retries. See `react-integration.md` for the complete implementation with a request queue to handle concurrent 401s.

---

## 5. Verifying Tokens Manually Instead of Using aws-jwt-verify

**Mistake:**
```javascript
// Don't do this
const jwt = require('jsonwebtoken');
const payload = jwt.verify(token, 'some-secret'); // Wrong — Cognito uses RSA, not a shared secret
```

**Problem:** Cognito tokens are signed with RSA private keys. There's no single shared secret. You must fetch the public keys from the JWKS endpoint and verify using RSA.

**Fix:**
```javascript
const { CognitoJwtVerifier } = require('aws-jwt-verify');
const verifier = CognitoJwtVerifier.create({
  userPoolId: process.env.COGNITO_USER_POOL_ID,
  tokenUse: 'access',
  clientId: process.env.COGNITO_CLIENT_ID,
});
const payload = await verifier.verify(token);
```

---

## 6. Not Using Groups for Role-Based Access

**Mistake:** Checking `custom:role` attribute for admin access.

**Problem:** Custom attributes can be updated by the user via the `UpdateUserAttributes` API (if the attribute is in the client's `WriteAttributes`). An attacker could set `custom:role = admin`.

**Fix:** Use Cognito Groups for access control. Groups can only be modified via admin APIs (require AWS credentials, not just a user token).

---

## 7. Creating One User Pool for All Environments

**Mistake:** Using the same User Pool ID in dev, staging, and production.

**Problems:**
- Dev test users visible in production
- Testing password policy changes affects production users
- A bad Lambda trigger in dev can break prod auth

**Fix:** Create separate User Pools per environment via Terraform with workspace-specific variables.

---

## 8. Lambda Trigger Not Returning Event Object

**Mistake:**
```javascript
// Pre-token-generation Lambda
exports.handler = async (event) => {
  event.response.claimsToAddOrOverride = { role: 'admin' };
  // Missing: return event
};
```

**Problem:** If the Lambda doesn't return the event object, Cognito treats it as an error and the token is not issued. The user gets a cryptic auth error.

**Fix:** Always return the event at the end of every Cognito Lambda trigger:
```javascript
exports.handler = async (event) => {
  event.response.claimsToAddOrOverride = { role: 'admin' };
  return event;  // Required
};
```

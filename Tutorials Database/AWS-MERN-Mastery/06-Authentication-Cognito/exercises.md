# Module 06: Cognito — Exercises

## Exercise 1: Create User Pool and App Client

**Tasks:**
1. Create a Cognito User Pool with email sign-in via CLI
2. Configure: 8-char min password, uppercase + lowercase + number required
3. Create a no-secret app client with `USER_PASSWORD_AUTH` flow enabled
4. Register a test user, confirm via `admin-confirm-sign-up`, sign in
5. Decode the returned access token and identify: `sub`, `exp`, `cognito:groups`

---

## Exercise 2: JWT Verification in Express

**Tasks:**
1. Install `aws-jwt-verify`
2. Create `middleware/cognitoAuth.js` with the verifier
3. Add a protected route `GET /api/auth/me` that returns `req.user`
4. Test with a valid token — should return user data
5. Test with an expired/invalid token — should return 401

```bash
# Test with valid token
curl -H "Authorization: Bearer $ACCESS_TOKEN" http://localhost:5000/api/auth/me

# Test with fake token
curl -H "Authorization: Bearer faketoken" http://localhost:5000/api/auth/me
# Expected: 401 "Invalid token"
```

---

## Exercise 3: Full Auth Flow (Register → Verify → Login → Refresh → Logout)

Implement all 6 routes in Express:
- `POST /api/auth/register`
- `POST /api/auth/verify`
- `POST /api/auth/login`
- `POST /api/auth/refresh`
- `POST /api/auth/logout`
- `POST /api/auth/forgot-password`
- `POST /api/auth/reset-password`

Test the full lifecycle:
```bash
# 1. Register
curl -X POST http://localhost:5000/api/auth/register \
  -H "Content-Type: application/json" \
  -d '{"email":"test@example.com","password":"Test1234!","name":"Test User"}'

# 2. Admin confirm (dev only — skip email verification)
aws cognito-idp admin-confirm-sign-up \
  --user-pool-id $USER_POOL_ID --username test@example.com

# 3. Login
curl -X POST http://localhost:5000/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email":"test@example.com","password":"Test1234!"}'

# 4. Refresh
curl -X POST http://localhost:5000/api/auth/refresh \
  -H "Content-Type: application/json" \
  -d '{"refreshToken":"YOUR_REFRESH_TOKEN"}'

# 5. Logout
curl -X POST http://localhost:5000/api/auth/logout \
  -H "Authorization: Bearer YOUR_ACCESS_TOKEN"
```

---

## Exercise 4: React Login Page

**Tasks:**
1. Create `LoginPage.jsx` with email + password form
2. On success: store tokens in localStorage, redirect to `/dashboard`
3. On `EMAIL_NOT_VERIFIED` error: redirect to `/verify`
4. On `NotAuthorizedException`: show "Invalid email or password" (don't specify which)
5. Add loading state, disable form during submission

---

## Exercise 5: Role-Based Access

**Tasks:**
1. Create two Cognito groups: `Admins` (precedence: 1) and `Users` (precedence: 10)
2. Add a test user to the `Admins` group
3. Add `requireGroup('Admins')` middleware to an admin-only Express route
4. Create a React `AdminRoute` component that redirects non-admins to `/dashboard`
5. Test: log in as regular user and try accessing the admin route

---

## Exercise 6: Implement Token Refresh in React

**Tasks:**
1. Set access token expiry to 1 minute (for testing) in the Cognito app client
2. Log in, wait 1 minute
3. Make an API call — it should fail with 401
4. Add the axios interceptor from the react-integration guide
5. Verify the interceptor automatically refreshes the token and retries the original request

---

## Exercise 7: Terraform User Pool

**Tasks:**
1. Create `terraform/main.tf` with a full User Pool definition
2. Include: email sign-in, password policy, no-secret app client, 15min access token validity
3. Add outputs: `user_pool_id`, `client_id`
4. Apply and verify with: `aws cognito-idp describe-user-pool --user-pool-id $(terraform output -raw user_pool_id)`

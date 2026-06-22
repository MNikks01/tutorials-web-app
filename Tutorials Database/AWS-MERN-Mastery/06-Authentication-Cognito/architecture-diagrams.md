# Module 06: Cognito — Architecture Diagrams

## 1. Full Authentication Flow

```
React App                Express API              Cognito            MongoDB
   │                          │                      │                  │
   │── POST /api/auth/login ──▶                      │                  │
   │    {email, password}      │                      │                  │
   │                           │── InitiateAuth ──────▶                  │
   │                           │   USER_PASSWORD_AUTH  │                  │
   │                           │                      │                  │
   │                           │◀── AuthResult ────────│                  │
   │                           │   {AccessToken,       │                  │
   │                           │    IdToken,           │                  │
   │                           │    RefreshToken}      │                  │
   │                           │                      │                  │
   │◀── {tokens} ──────────────│                      │                  │
   │                           │                      │                  │
   │   [Store tokens           │                      │                  │
   │    in localStorage]       │                      │                  │
   │                           │                      │                  │
   │── GET /api/users/me ──────▶                      │                  │
   │   Authorization: Bearer   │                      │                  │
   │   AccessToken             │                      │                  │
   │                           │── verifyJWT ─────────▶                  │
   │                           │   (JWKS endpoint)     │                  │
   │                           │◀── {sub, email,       │                  │
   │                           │    groups, claims}    │                  │
   │                           │                      │                  │
   │                           │────────────────────────────── findUser ──▶
   │                           │◀──────────────────────────── {user} ─────│
   │◀── {user data} ───────────│                      │                  │
```

## 2. Token Refresh Flow

```
React (token expired)                    Express API               Cognito

   │── POST /api/users ──────────────────▶                              │
   │   Authorization: Bearer EXPIRED_TOKEN │                              │
   │                                       │── verifyJWT ────────────────▶
   │                                       │◀── JwtExpiredError ──────────│
   │◀── 401 { code: 'TOKEN_EXPIRED' } ────│                              │
   │                                       │                              │
   │   [Axios interceptor catches 401]     │                              │
   │                                       │                              │
   │── POST /api/auth/refresh ─────────────▶                              │
   │   { refreshToken }                    │── REFRESH_TOKEN_AUTH ────────▶
   │                                       │◀── { new AccessToken } ──────│
   │◀── { accessToken } ──────────────────│                              │
   │                                       │                              │
   │   [localStorage updated]             │                              │
   │                                       │                              │
   │── POST /api/users (retry) ────────────▶                              │
   │   Authorization: Bearer NEW_TOKEN    │                              │
   │◀── 200 {data} ────────────────────────│                              │
```

## 3. JWT Token Structure

```
Cognito Access Token (JWT):
┌─────────────────────────────────────────────────────────────────┐
│ Header: { alg: "RS256", kid: "key-id" }                        │
├─────────────────────────────────────────────────────────────────┤
│ Payload:                                                         │
│   sub: "uuid"           ← Cognito User ID (immutable)          │
│   email: "user@..."     ← User's email                         │
│   cognito:username: "user@..."                                   │
│   cognito:groups: ["Admins", "Users"]  ← Group membership       │
│   custom:role: "admin"  ← Custom attribute                      │
│   iss: "https://cognito-idp.us-east-1.amazonaws.com/us-east-1_xxx" │
│   aud: "client-id"                                               │
│   exp: 1704067200       ← Expiry (access: 15min, id: 60min)    │
│   iat: 1704066300       ← Issued at                             │
│   token_use: "access"                                            │
├─────────────────────────────────────────────────────────────────┤
│ Signature: RSA256 signed by Cognito (verify via JWKS endpoint)  │
└─────────────────────────────────────────────────────────────────┘

Token expiry strategy:
  Access Token:  15 minutes  → short window limits damage if leaked
  ID Token:      60 minutes  → contains user attributes for React
  Refresh Token: 7 days      → stored securely, used to get new access tokens
```

## 4. Cognito User Pool vs Identity Pool

```
User Pool                                Identity Pool
──────────────────────────────────────   ─────────────────────────────────────
Purpose: Authentication                  Purpose: AWS Credentials
Manages: Users, passwords, MFA           Maps: Auth identities → IAM roles
Issues:  JWT tokens                      Issues: Temporary AWS credentials
Used for: Login/logout flows             Used for: Direct S3, DynamoDB access
                                                   from browser

Example: User logs in with email/pass    Example: After login, user gets
         Gets JWT from Cognito User Pool           temporary credentials to
         JWT used to call your API                 upload directly to S3

                    Both connected:
User Pool App Client → Identity Pool → IAM Role → AWS Resources

Most MERN apps only need User Pool.
Add Identity Pool only if React needs direct AWS SDK calls.
```

## 5. Multi-Environment Setup

```
                    Single User Pool per Environment
                    
dev:
  User Pool:     us-east-1_devXXXXX
  Client ID:     devClientId
  Domain:        mern-app-dev.auth.us-east-1.amazoncognito.com

staging:
  User Pool:     us-east-1_stgXXXXX
  Client ID:     stgClientId
  Domain:        mern-app-stg.auth.us-east-1.amazoncognito.com

prod:
  User Pool:     us-east-1_prdXXXXX
  Client ID:     prdClientId
  Domain:        mern-app-prod.auth.us-east-1.amazoncognito.com

Why separate pools per env:
  - Dev users/test data don't leak to production
  - Can test password policies, Lambda triggers without risking prod
  - Independent scaling and backup
  - Different MFA settings (off in dev, optional in staging, enforced in prod)
```

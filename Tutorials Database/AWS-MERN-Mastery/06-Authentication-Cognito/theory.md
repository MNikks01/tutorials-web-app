# Module 06: Authentication with AWS Cognito — Theory

## What is Cognito?

**AWS Cognito** is a fully managed user identity service. It handles: user registration, login, password reset, MFA, social login (Google, Facebook), token management, and JWT issuance.

**Why use Cognito instead of rolling your own auth?**
- Zero code for: password hashing, account verification, forgot password flows, MFA
- Free up to 50,000 MAUs (Monthly Active Users)
- Battle-tested security (handles OWASP Top 10 auth vulnerabilities)
- Integrates natively with API Gateway, ALB, Lambda
- Compliance-ready (HIPAA, SOC, ISO, PCI DSS)

---

## Cognito vs. Alternatives

| | Cognito | Auth0 | Custom JWT |
|--|---------|-------|------------|
| **Price** | Free ≤50K MAU, $0.0055/MAU after | Free ≤7.5K MAU, ~$0.023/MAU after | Free (your server cost) |
| **Setup** | Moderate | Easy | Complex |
| **Customization** | Limited UI, good via API | High | Total control |
| **Features** | MFA, social, SAML, OIDC | Same + advanced | Whatever you build |
| **Lock-in** | AWS only | None | None |
| **Maintenance** | Zero | Zero | High |
| **At 100K MAU** | ~$275/mo | ~$1,300/mo | ~$0 + dev time |

**When to use Cognito:** B2B SaaS, enterprise apps, when you need MFA/SAML, compliance requirements, large user bases.
**When to use custom JWT:** Small apps, full control needed, Cognito's UI customization is too limited.
**When to use Auth0:** Quick MVP, great DX, budget allows it.

---

## Core Concepts

### User Pool
A **User Pool** is a user directory. It stores users, handles registration/login, and issues JWT tokens. Think of it as your user database.

**User Pool provides:**
- Sign-up and sign-in flows
- Built-in UI (Hosted UI) or custom UI via API
- JWT tokens (ID token, Access token, Refresh token)
- Customizable password policy
- MFA (TOTP, SMS)
- Lambda triggers for custom logic

### Identity Pool
An **Identity Pool** (Federated Identities) exchanges Cognito tokens for temporary AWS credentials. This lets frontend apps directly access AWS services (S3, DynamoDB) without going through your backend.

**MERN use case for Identity Pool:**
- Authenticated users get temporary credentials to upload directly to their S3 folder
- User can only access `s3://bucket/uploads/{cognitoUserId}/*`

### Tokens

When a user logs in, Cognito issues three JWTs:

| Token | Use | Expiry |
|-------|-----|--------|
| **ID Token** | Contains user attributes (email, name, sub) | 1 hour |
| **Access Token** | Authorizes API calls (scopes) | 1 hour |
| **Refresh Token** | Get new ID/Access tokens | 30 days |

**Verify tokens in Node.js:** Use `aws-jwt-verify` or `jsonwebtoken` + Cognito JWKS endpoint.

---

## Authentication Flow

```
COGNITO AUTH FLOW (Standard)
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

React                    Node.js API              Cognito

1. POST /auth/login
   {email, password}  ──────────────────────▶
                                              InitiateAuth API call
                                         ◀── {IdToken, AccessToken,
                                              RefreshToken}
                       ◀─────────────────────
                        {tokens}

2. GET /api/users/me
   Authorization: Bearer <AccessToken>  ────▶
                         Verify JWT signature
                         against Cognito JWKS
                       ◀──── {user data}

3. Token expires — use refresh token
   POST /auth/refresh
   {refreshToken}  ──────────────────────────▶
                                              InitiateAuth (REFRESH)
                                         ◀── {new IdToken, AccessToken}
                       ◀─────────────────────
                        {newTokens}
```

---

## Lambda Triggers

Cognito supports custom logic via Lambda triggers:

| Trigger | When it fires | Common use |
|---------|---------------|------------|
| Pre Sign-up | Before user is created | Custom validation, auto-confirm |
| Post Confirmation | After user confirms email | Create user in your DB |
| Pre Token Generation | Before JWT issued | Add custom claims |
| Custom Message | Before email/SMS sent | Customize verification email |
| Post Authentication | After each login | Audit log, update last login |

**Critical for MERN:** Use **Post Confirmation** trigger to create a user record in MongoDB/RDS when someone registers via Cognito.

---

## MERN Integration Pattern

```javascript
// Backend: Verify Cognito JWT
const { CognitoJwtVerifier } = require('aws-jwt-verify');

const verifier = CognitoJwtVerifier.create({
  userPoolId: process.env.COGNITO_USER_POOL_ID,
  clientId: process.env.COGNITO_CLIENT_ID,
  tokenUse: 'access', // or 'id'
});

app.use('/api', async (req, res, next) => {
  const token = req.headers.authorization?.split(' ')[1];
  try {
    const payload = await verifier.verify(token);
    req.userId = payload.sub;  // Cognito user's unique ID
    req.email = payload.email;
    next();
  } catch {
    res.status(401).json({ error: 'Invalid or expired token' });
  }
});
```

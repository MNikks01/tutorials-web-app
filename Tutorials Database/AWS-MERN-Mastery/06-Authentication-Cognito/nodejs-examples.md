# Module 06: Cognito — Node.js Examples

## 1. JWT Verifier Middleware

```javascript
// middleware/cognitoAuth.js
const { CognitoJwtVerifier } = require('aws-jwt-verify');

// Create verifier once at startup (caches JWKS)
const verifier = CognitoJwtVerifier.create({
  userPoolId: process.env.COGNITO_USER_POOL_ID,
  tokenUse: 'access',
  clientId: process.env.COGNITO_CLIENT_ID,
});

/**
 * Middleware: verify Cognito access token from Authorization header.
 * Attaches decoded payload to req.user.
 */
async function cognitoAuth(req, res, next) {
  const authHeader = req.headers.authorization;
  if (!authHeader?.startsWith('Bearer ')) {
    return res.status(401).json({ error: 'Authorization header required' });
  }

  const token = authHeader.slice(7);
  try {
    const payload = await verifier.verify(token);
    req.user = {
      sub: payload.sub,
      email: payload.email,
      username: payload.username,
      groups: payload['cognito:groups'] || [],
      role: payload['custom:role'] || 'user',
    };
    next();
  } catch (err) {
    if (err.name === 'JwtExpiredError') {
      return res.status(401).json({ error: 'Token expired', code: 'TOKEN_EXPIRED' });
    }
    return res.status(401).json({ error: 'Invalid token' });
  }
}

/**
 * Role-based access control guard.
 * Usage: router.get('/admin', cognitoAuth, requireGroup('Admins'), handler)
 */
function requireGroup(...groups) {
  return (req, res, next) => {
    const userGroups = req.user?.groups || [];
    const hasGroup = groups.some(g => userGroups.includes(g));
    if (!hasGroup) {
      return res.status(403).json({
        error: `Access denied. Required: ${groups.join(' or ')}`
      });
    }
    next();
  };
}

module.exports = { cognitoAuth, requireGroup };
```

## 2. Cognito Service (Admin SDK Operations)

```javascript
// services/cognitoService.js
const {
  CognitoIdentityProviderClient,
  SignUpCommand,
  ConfirmSignUpCommand,
  InitiateAuthCommand,
  AdminGetUserCommand,
  AdminUpdateUserAttributesCommand,
  AdminAddUserToGroupCommand,
  AdminDeleteUserCommand,
  ForgotPasswordCommand,
  ConfirmForgotPasswordCommand,
  GlobalSignOutCommand,
} = require('@aws-sdk/client-cognito-identity-provider');

const cognitoClient = new CognitoIdentityProviderClient({
  region: process.env.AWS_REGION,
});

const USER_POOL_ID = process.env.COGNITO_USER_POOL_ID;
const CLIENT_ID    = process.env.COGNITO_CLIENT_ID;

async function signUp({ email, password, name }) {
  await cognitoClient.send(new SignUpCommand({
    ClientId: CLIENT_ID,
    Username: email,
    Password: password,
    UserAttributes: [
      { Name: 'email', Value: email },
      { Name: 'name', Value: name },
    ],
  }));
}

async function confirmSignUp(email, code) {
  await cognitoClient.send(new ConfirmSignUpCommand({
    ClientId: CLIENT_ID,
    Username: email,
    ConfirmationCode: code,
  }));
}

async function signIn(email, password) {
  const result = await cognitoClient.send(new InitiateAuthCommand({
    ClientId: CLIENT_ID,
    AuthFlow: 'USER_PASSWORD_AUTH',
    AuthParameters: { USERNAME: email, PASSWORD: password },
  }));
  return result.AuthenticationResult;
}

async function refreshTokens(refreshToken) {
  const result = await cognitoClient.send(new InitiateAuthCommand({
    ClientId: CLIENT_ID,
    AuthFlow: 'REFRESH_TOKEN_AUTH',
    AuthParameters: { REFRESH_TOKEN: refreshToken },
  }));
  return result.AuthenticationResult;
}

async function signOut(accessToken) {
  await cognitoClient.send(new GlobalSignOutCommand({ AccessToken: accessToken }));
}

async function getUser(email) {
  const result = await cognitoClient.send(new AdminGetUserCommand({
    UserPoolId: USER_POOL_ID,
    Username: email,
  }));
  return result;
}

async function updateUserRole(email, role) {
  await cognitoClient.send(new AdminUpdateUserAttributesCommand({
    UserPoolId: USER_POOL_ID,
    Username: email,
    UserAttributes: [{ Name: 'custom:role', Value: role }],
  }));
}

async function addToGroup(email, group) {
  await cognitoClient.send(new AdminAddUserToGroupCommand({
    UserPoolId: USER_POOL_ID,
    Username: email,
    GroupName: group,
  }));
}

async function forgotPassword(email) {
  await cognitoClient.send(new ForgotPasswordCommand({
    ClientId: CLIENT_ID,
    Username: email,
  }));
}

async function confirmForgotPassword(email, code, newPassword) {
  await cognitoClient.send(new ConfirmForgotPasswordCommand({
    ClientId: CLIENT_ID,
    Username: email,
    ConfirmationCode: code,
    Password: newPassword,
  }));
}

module.exports = {
  signUp, confirmSignUp, signIn, refreshTokens, signOut,
  getUser, updateUserRole, addToGroup,
  forgotPassword, confirmForgotPassword,
};
```

## 3. Auth Routes (Express)

```javascript
// routes/auth.js
const express = require('express');
const router = express.Router();
const cognitoService = require('../services/cognitoService');
const { cognitoAuth } = require('../middleware/cognitoAuth');

// POST /api/auth/register
router.post('/register', async (req, res, next) => {
  try {
    const { email, password, name } = req.body;
    if (!email || !password || !name) {
      return res.status(400).json({ error: 'email, password, and name are required' });
    }
    await cognitoService.signUp({ email, password, name });
    res.status(201).json({ message: 'Registration successful. Check your email for verification code.' });
  } catch (err) {
    if (err.name === 'UsernameExistsException') {
      return res.status(409).json({ error: 'Email already registered' });
    }
    if (err.name === 'InvalidPasswordException') {
      return res.status(400).json({ error: err.message });
    }
    next(err);
  }
});

// POST /api/auth/verify
router.post('/verify', async (req, res, next) => {
  try {
    const { email, code } = req.body;
    await cognitoService.confirmSignUp(email, code);
    res.json({ message: 'Email verified. You can now log in.' });
  } catch (err) {
    if (err.name === 'CodeMismatchException') {
      return res.status(400).json({ error: 'Invalid verification code' });
    }
    if (err.name === 'ExpiredCodeException') {
      return res.status(400).json({ error: 'Verification code expired. Request a new one.' });
    }
    next(err);
  }
});

// POST /api/auth/login
router.post('/login', async (req, res, next) => {
  try {
    const { email, password } = req.body;
    const tokens = await cognitoService.signIn(email, password);
    res.json({
      accessToken: tokens.AccessToken,
      idToken: tokens.IdToken,
      refreshToken: tokens.RefreshToken,
      expiresIn: tokens.ExpiresIn,
    });
  } catch (err) {
    if (err.name === 'NotAuthorizedException') {
      return res.status(401).json({ error: 'Invalid credentials' });
    }
    if (err.name === 'UserNotConfirmedException') {
      return res.status(403).json({ error: 'Email not verified', code: 'EMAIL_NOT_VERIFIED' });
    }
    next(err);
  }
});

// POST /api/auth/refresh
router.post('/refresh', async (req, res, next) => {
  try {
    const { refreshToken } = req.body;
    if (!refreshToken) return res.status(400).json({ error: 'Refresh token required' });
    const tokens = await cognitoService.refreshTokens(refreshToken);
    res.json({
      accessToken: tokens.AccessToken,
      idToken: tokens.IdToken,
      expiresIn: tokens.ExpiresIn,
    });
  } catch (err) {
    if (err.name === 'NotAuthorizedException') {
      return res.status(401).json({ error: 'Invalid or expired refresh token' });
    }
    next(err);
  }
});

// POST /api/auth/logout
router.post('/logout', cognitoAuth, async (req, res, next) => {
  try {
    const token = req.headers.authorization.slice(7);
    await cognitoService.signOut(token);
    res.json({ message: 'Logged out successfully' });
  } catch (err) {
    next(err);
  }
});

// POST /api/auth/forgot-password
router.post('/forgot-password', async (req, res, next) => {
  try {
    const { email } = req.body;
    await cognitoService.forgotPassword(email);
    // Always return success (don't reveal if email exists)
    res.json({ message: 'If that email exists, a reset code has been sent.' });
  } catch (err) {
    next(err);
  }
});

// POST /api/auth/reset-password
router.post('/reset-password', async (req, res, next) => {
  try {
    const { email, code, newPassword } = req.body;
    await cognitoService.confirmForgotPassword(email, code, newPassword);
    res.json({ message: 'Password reset successfully' });
  } catch (err) {
    if (err.name === 'CodeMismatchException') {
      return res.status(400).json({ error: 'Invalid reset code' });
    }
    next(err);
  }
});

// GET /api/auth/me (protected)
router.get('/me', cognitoAuth, (req, res) => {
  res.json({ user: req.user });
});

module.exports = router;
```

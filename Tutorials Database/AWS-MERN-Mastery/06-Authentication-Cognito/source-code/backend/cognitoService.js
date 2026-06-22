/**
 * Cognito Service — Full authentication implementation
 * Module 06: Authentication with Cognito
 *
 * Handles: register, login, logout, refresh, forgot password,
 *          confirm password, change password, get user
 */

const {
  CognitoIdentityProviderClient,
  InitiateAuthCommand,
  SignUpCommand,
  ConfirmSignUpCommand,
  ForgotPasswordCommand,
  ConfirmForgotPasswordCommand,
  ChangePasswordCommand,
  GetUserCommand,
  GlobalSignOutCommand,
  ResendConfirmationCodeCommand,
  AdminGetUserCommand,
  AdminCreateUserCommand,
  AdminSetUserPasswordCommand,
  AdminDeleteUserCommand,
  AdminDisableUserCommand,
  AdminEnableUserCommand,
  ListUsersCommand,
} = require('@aws-sdk/client-cognito-identity-provider');

const { CognitoJwtVerifier } = require('aws-jwt-verify');
const crypto = require('crypto');

// ============================================================
// Configuration
// ============================================================

const REGION = process.env.AWS_REGION || 'us-east-1';
const USER_POOL_ID = process.env.COGNITO_USER_POOL_ID;
const CLIENT_ID = process.env.COGNITO_CLIENT_ID;
const CLIENT_SECRET = process.env.COGNITO_CLIENT_SECRET; // Optional

const cognitoClient = new CognitoIdentityProviderClient({ region: REGION });

// JWT Verifier — validates tokens offline (uses JWKS cache)
const accessTokenVerifier = CognitoJwtVerifier.create({
  userPoolId: USER_POOL_ID,
  clientId: CLIENT_ID,
  tokenUse: 'access',
});

const idTokenVerifier = CognitoJwtVerifier.create({
  userPoolId: USER_POOL_ID,
  clientId: CLIENT_ID,
  tokenUse: 'id',
});

// ============================================================
// Helper: Compute SECRET_HASH (required if client has secret)
// ============================================================

function computeSecretHash(username) {
  if (!CLIENT_SECRET) return undefined;
  return crypto
    .createHmac('sha256', CLIENT_SECRET)
    .update(username + CLIENT_ID)
    .digest('base64');
}

// ============================================================
// 1. Register a new user
// ============================================================

async function register({ email, password, name }) {
  const params = {
    ClientId: CLIENT_ID,
    Username: email,
    Password: password,
    SecretHash: computeSecretHash(email),
    UserAttributes: [
      { Name: 'email', Value: email },
      { Name: 'name', Value: name },
    ],
  };

  const result = await cognitoClient.send(new SignUpCommand(params));

  return {
    userId: result.UserSub,       // Cognito user's UUID (sub)
    email,
    confirmed: result.UserConfirmed,  // false — needs email verification
    codeDelivery: result.CodeDeliveryDetails,
  };
}

// ============================================================
// 2. Confirm email verification
// ============================================================

async function confirmSignUp({ email, code }) {
  await cognitoClient.send(new ConfirmSignUpCommand({
    ClientId: CLIENT_ID,
    Username: email,
    ConfirmationCode: code,
    SecretHash: computeSecretHash(email),
  }));

  return { confirmed: true };
}

// ============================================================
// 3. Resend confirmation code
// ============================================================

async function resendConfirmationCode(email) {
  await cognitoClient.send(new ResendConfirmationCodeCommand({
    ClientId: CLIENT_ID,
    Username: email,
    SecretHash: computeSecretHash(email),
  }));
  return { sent: true };
}

// ============================================================
// 4. Login
// ============================================================

async function login({ email, password }) {
  const result = await cognitoClient.send(new InitiateAuthCommand({
    AuthFlow: 'USER_PASSWORD_AUTH',
    ClientId: CLIENT_ID,
    AuthParameters: {
      USERNAME: email,
      PASSWORD: password,
      SECRET_HASH: computeSecretHash(email),
    },
  }));

  if (result.ChallengeName) {
    // Handle MFA or NEW_PASSWORD_REQUIRED challenges
    return {
      challenge: result.ChallengeName,
      session: result.Session,
    };
  }

  const { AuthenticationResult } = result;

  return {
    accessToken: AuthenticationResult.AccessToken,
    idToken: AuthenticationResult.IdToken,
    refreshToken: AuthenticationResult.RefreshToken,
    expiresIn: AuthenticationResult.ExpiresIn, // seconds (usually 3600)
    tokenType: AuthenticationResult.TokenType,
  };
}

// ============================================================
// 5. Refresh tokens
// ============================================================

async function refreshTokens({ refreshToken, email }) {
  const result = await cognitoClient.send(new InitiateAuthCommand({
    AuthFlow: 'REFRESH_TOKEN_AUTH',
    ClientId: CLIENT_ID,
    AuthParameters: {
      REFRESH_TOKEN: refreshToken,
      SECRET_HASH: computeSecretHash(email),
    },
  }));

  const { AuthenticationResult } = result;
  return {
    accessToken: AuthenticationResult.AccessToken,
    idToken: AuthenticationResult.IdToken,
    expiresIn: AuthenticationResult.ExpiresIn,
  };
}

// ============================================================
// 6. Forgot Password
// ============================================================

async function forgotPassword(email) {
  await cognitoClient.send(new ForgotPasswordCommand({
    ClientId: CLIENT_ID,
    Username: email,
    SecretHash: computeSecretHash(email),
  }));
  return { sent: true, message: 'Reset code sent to email' };
}

// ============================================================
// 7. Confirm Forgot Password (reset with code)
// ============================================================

async function confirmForgotPassword({ email, code, newPassword }) {
  await cognitoClient.send(new ConfirmForgotPasswordCommand({
    ClientId: CLIENT_ID,
    Username: email,
    ConfirmationCode: code,
    Password: newPassword,
    SecretHash: computeSecretHash(email),
  }));
  return { reset: true };
}

// ============================================================
// 8. Change Password (authenticated user)
// ============================================================

async function changePassword({ accessToken, oldPassword, newPassword }) {
  await cognitoClient.send(new ChangePasswordCommand({
    AccessToken: accessToken,
    PreviousPassword: oldPassword,
    ProposedPassword: newPassword,
  }));
  return { changed: true };
}

// ============================================================
// 9. Sign Out (invalidate all tokens)
// ============================================================

async function logout(accessToken) {
  await cognitoClient.send(new GlobalSignOutCommand({ AccessToken: accessToken }));
  return { loggedOut: true };
}

// ============================================================
// 10. Get Current User
// ============================================================

async function getCurrentUser(accessToken) {
  const result = await cognitoClient.send(new GetUserCommand({ AccessToken: accessToken }));
  const attributes = Object.fromEntries(
    result.UserAttributes.map(({ Name, Value }) => [Name, Value])
  );
  return {
    userId: attributes.sub,
    email: attributes.email,
    name: attributes.name,
    emailVerified: attributes.email_verified === 'true',
    username: result.Username,
  };
}

// ============================================================
// 11. Verify JWT Token (Express Middleware)
// ============================================================

async function verifyAccessToken(token) {
  return accessTokenVerifier.verify(token);
}

async function verifyIdToken(token) {
  return idTokenVerifier.verify(token);
}

/**
 * Express middleware — use on protected routes
 */
function authenticate(tokenUse = 'access') {
  return async (req, res, next) => {
    const authHeader = req.headers.authorization;
    if (!authHeader?.startsWith('Bearer ')) {
      return res.status(401).json({ error: 'Authorization header required' });
    }

    const token = authHeader.split(' ')[1];

    try {
      const payload = tokenUse === 'access'
        ? await accessTokenVerifier.verify(token)
        : await idTokenVerifier.verify(token);

      req.userId = payload.sub;
      req.email = payload.email;
      req.cognitoGroups = payload['cognito:groups'] || [];
      next();
    } catch (err) {
      if (err.name === 'JwtExpiredError') {
        return res.status(401).json({ error: 'Token expired', code: 'TOKEN_EXPIRED' });
      }
      return res.status(401).json({ error: 'Invalid token' });
    }
  };
}

/**
 * Middleware: Require user to be in a Cognito group
 */
function requireGroup(groupName) {
  return (req, res, next) => {
    if (!req.cognitoGroups?.includes(groupName)) {
      return res.status(403).json({ error: 'Insufficient permissions' });
    }
    next();
  };
}

// ============================================================
// Admin Operations (uses Admin API — server-side only)
// ============================================================

const adminCognito = {
  async getUser(email) {
    const result = await cognitoClient.send(new AdminGetUserCommand({
      UserPoolId: USER_POOL_ID,
      Username: email,
    }));
    return result;
  },

  async disableUser(email) {
    await cognitoClient.send(new AdminDisableUserCommand({
      UserPoolId: USER_POOL_ID,
      Username: email,
    }));
  },

  async enableUser(email) {
    await cognitoClient.send(new AdminEnableUserCommand({
      UserPoolId: USER_POOL_ID,
      Username: email,
    }));
  },

  async deleteUser(email) {
    await cognitoClient.send(new AdminDeleteUserCommand({
      UserPoolId: USER_POOL_ID,
      Username: email,
    }));
  },

  async listUsers({ limit = 60, filter = null, paginationToken = null } = {}) {
    const result = await cognitoClient.send(new ListUsersCommand({
      UserPoolId: USER_POOL_ID,
      Limit: limit,
      Filter: filter,  // e.g., 'email = "user@example.com"'
      PaginationToken: paginationToken,
    }));
    return {
      users: result.Users,
      nextToken: result.PaginationToken,
    };
  },
};

module.exports = {
  register,
  confirmSignUp,
  resendConfirmationCode,
  login,
  refreshTokens,
  forgotPassword,
  confirmForgotPassword,
  changePassword,
  logout,
  getCurrentUser,
  verifyAccessToken,
  verifyIdToken,
  authenticate,
  requireGroup,
  adminCognito,
};

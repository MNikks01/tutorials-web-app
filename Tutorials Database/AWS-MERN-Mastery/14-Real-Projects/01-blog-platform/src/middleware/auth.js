// src/middleware/auth.js
import { CognitoJwtVerifier } from 'aws-jwt-verify';

// Verifier created once — JWKS cached across requests
const verifier = CognitoJwtVerifier.create({
  userPoolId: process.env.COGNITO_USER_POOL_ID,
  tokenUse:   'access',
  clientId:   process.env.COGNITO_CLIENT_ID,
});

export async function requireAuth(req, res, next) {
  const auth = req.headers.authorization;
  if (!auth?.startsWith('Bearer ')) {
    return res.status(401).json({ error: 'Missing or invalid Authorization header' });
  }

  try {
    const payload = await verifier.verify(auth.slice(7));
    req.user = payload;
    next();
  } catch (err) {
    res.status(401).json({ error: 'Token invalid or expired' });
  }
}

export async function optionalAuth(req, res, next) {
  const auth = req.headers.authorization;
  if (auth?.startsWith('Bearer ')) {
    try {
      req.user = await verifier.verify(auth.slice(7));
    } catch {
      // Ignore — unauthenticated access allowed
    }
  }
  next();
}

// src/routes/auth.js
// Thin wrapper — actual auth handled by Cognito.
// This route just provides a /me endpoint to get current user info.
import express from 'express';
import { requireAuth } from '../middleware/auth.js';

export const authRouter = express.Router();

// GET /api/auth/me — returns current user's Cognito claims
authRouter.get('/me', requireAuth, (req, res) => {
  res.json({
    id:    req.user.sub,
    email: req.user.email,
    name:  req.user.name,
    groups: req.user['cognito:groups'] || [],
  });
});

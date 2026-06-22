# Module 06: Cognito — Production Best Practices

## Security Configuration

```hcl
resource "aws_cognito_user_pool" "main" {
  # Advanced Security Mode — monitors for suspicious activity
  user_pool_add_ons {
    advanced_security_mode = "ENFORCED"  # Blocks suspicious logins
  }

  # MFA for production
  mfa_configuration = "OPTIONAL"  # Users can opt in; use REQUIRED for high-security

  software_token_mfa_configuration {
    enabled = true  # TOTP (Google Authenticator, Authy)
  }

  # Device tracking
  device_configuration {
    challenge_required_on_new_device      = true
    device_only_remembered_on_user_prompt = true
  }

  # Email via SES (not Cognito default — required for production volumes)
  email_configuration {
    email_sending_account = "DEVELOPER"
    source_arn            = aws_ses_email_identity.noreply.arn
    from_email_address    = "noreply@myapp.com"
  }
}
```

## Secure Token Storage

```javascript
// Recommended: HttpOnly cookie approach (server sets cookie)
// Express handler after successful login:
exports.login = async (req, res, next) => {
  try {
    const { email, password } = req.body;
    const tokens = await cognitoService.signIn(email, password);

    // Access token in memory (React state), refresh token in HttpOnly cookie
    res.cookie('refreshToken', tokens.RefreshToken, {
      httpOnly: true,
      secure: true,
      sameSite: 'strict',
      maxAge: 7 * 24 * 60 * 60 * 1000, // 7 days
      path: '/api/auth/refresh',         // Cookie only sent to refresh endpoint
    });

    res.json({
      accessToken: tokens.AccessToken,
      user: decodeIdToken(tokens.IdToken),
    });
  } catch (err) {
    next(err);
  }
};

// Refresh using cookie (client never sees refresh token)
exports.refresh = async (req, res, next) => {
  try {
    const refreshToken = req.cookies.refreshToken;
    if (!refreshToken) return res.status(401).json({ error: 'Not authenticated' });

    const tokens = await cognitoService.refreshTokens(refreshToken);
    res.json({ accessToken: tokens.AccessToken });
  } catch (err) {
    res.clearCookie('refreshToken');
    res.status(401).json({ error: 'Session expired' });
  }
};
```

## Rate Limiting Auth Endpoints

```javascript
// Apply strict rate limiting to auth routes (prevent brute force)
const rateLimit = require('express-rate-limit');

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 10, // 10 attempts per IP
  message: { error: 'Too many login attempts. Try again in 15 minutes.' },
  standardHeaders: true,
  legacyHeaders: false,
  // Store: use Redis in production for multi-instance consistency
});

app.use('/api/auth/login', authLimiter);
app.use('/api/auth/register', authLimiter);
app.use('/api/auth/forgot-password', authLimiter);
```

## Production Checklist

- [ ] `preventUserExistenceErrors` = ENABLED on app client
- [ ] No client secret in browser/mobile app
- [ ] Advanced Security Mode = ENFORCED (production)
- [ ] MFA enabled (at least OPTIONAL for sensitive apps)
- [ ] Refresh tokens in HttpOnly cookies (not localStorage)
- [ ] Access tokens in memory or sessionStorage (not localStorage)
- [ ] Token expiry: Access 15min, Refresh 7 days max
- [ ] Rate limiting on `/api/auth/login` and `/api/auth/register`
- [ ] Email via SES (not Cognito default — limited to 50 emails/day)
- [ ] Separate User Pools per environment (dev/staging/prod)
- [ ] JWT verifier middleware on all protected routes
- [ ] `cognitoAuth` applied before any sensitive Express handler
- [ ] Role checks via Groups (not custom attributes)
- [ ] CloudWatch alarms: failed auth rate, sign-up rate anomalies
- [ ] Deletion protection (can't delete User Pool with active users)
- [ ] User Pool backup strategy (Cognito has no native backup — export to S3 via Lambda)

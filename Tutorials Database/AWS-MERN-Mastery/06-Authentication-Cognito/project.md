# Module 06 Project: Full Authentication System

## Overview

Build a complete auth system using Cognito: registration with email verification, login with token refresh, role-based access (Admin/User), password reset, and a React frontend with protected routes.

---

## Features

### Backend (Express)
- `POST /api/auth/register` — sign up via Cognito
- `POST /api/auth/verify` — email verification code
- `POST /api/auth/login` — returns access + refresh tokens
- `POST /api/auth/refresh` — issues new access token
- `POST /api/auth/logout` — GlobalSignOut
- `POST /api/auth/forgot-password` — sends reset email
- `POST /api/auth/reset-password` — confirm with code
- `GET /api/auth/me` — returns current user (protected)
- `GET /api/admin/users` — list all users (Admins only)
- `PATCH /api/admin/users/:id/role` — change user role

### Frontend (React)
- Login page with error handling
- Registration with 2-step flow (register → verify email)
- Forgot password + reset password
- Dashboard (protected)
- Admin panel (admin-only protected)
- Token auto-refresh via axios interceptor

---

## Terraform Infrastructure

```hcl
# Minimal terraform to run this project
module "cognito" {
  source      = "./terraform"
  project     = "auth-project"
  environment = "dev"
  app_domain  = "localhost"
}
```

Run:
```bash
cd terraform
terraform init && terraform apply -auto-approve
terraform output  # Copy user_pool_id and spa_client_id to .env
```

---

## Environment Variables

```bash
# backend/.env
COGNITO_USER_POOL_ID=us-east-1_xxxxxxx
COGNITO_CLIENT_ID=xxxxxxxxxxxxxxxxxxx
AWS_REGION=us-east-1
MONGODB_URI=mongodb://localhost:27017/auth-project
PORT=5000

# frontend/.env.development
REACT_APP_API_URL=http://localhost:5000
```

---

## Acceptance Criteria

- [ ] Register a new user, receive verification email, verify with code
- [ ] Login returns access + refresh tokens
- [ ] Accessing `/dashboard` without login redirects to `/login`
- [ ] Access token expires in 15 min; axios interceptor auto-refreshes without user seeing error
- [ ] Logout invalidates refresh token (verify by trying to refresh after logout — should fail)
- [ ] Forgot password sends email; reset password with code works
- [ ] Admin user can access `GET /api/admin/users`; regular user gets 403
- [ ] Creating a second admin user via CLI and verifying admin access

## Test Script

```bash
BASE=http://localhost:5000/api

# Register
curl -s -X POST $BASE/auth/register \
  -H "Content-Type: application/json" \
  -d '{"email":"demo@test.com","password":"Demo1234!","name":"Demo User"}' | jq .

# Admin-confirm (dev only)
aws cognito-idp admin-confirm-sign-up \
  --user-pool-id $COGNITO_USER_POOL_ID --username demo@test.com

# Login
TOKENS=$(curl -s -X POST $BASE/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email":"demo@test.com","password":"Demo1234!"}')
ACCESS=$(echo $TOKENS | jq -r .accessToken)
REFRESH=$(echo $TOKENS | jq -r .refreshToken)

# Protected route
curl -s -H "Authorization: Bearer $ACCESS" $BASE/auth/me | jq .

# Refresh
NEW_ACCESS=$(curl -s -X POST $BASE/auth/refresh \
  -H "Content-Type: application/json" \
  -d "{\"refreshToken\":\"$REFRESH\"}" | jq -r .accessToken)

# Logout
curl -s -X POST $BASE/auth/logout -H "Authorization: Bearer $NEW_ACCESS"

# Verify logout (refresh should fail)
curl -s -X POST $BASE/auth/refresh \
  -H "Content-Type: application/json" \
  -d "{\"refreshToken\":\"$REFRESH\"}" | jq .
```

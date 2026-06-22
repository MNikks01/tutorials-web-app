# Module 05 Project: Multi-Database User Platform

## Overview

Build a user activity tracking platform that uses MongoDB (user profiles), DynamoDB (sessions + activity logs), and RDS PostgreSQL (billing records) — demonstrating the right tool for each use case.

---

## Architecture

```
React → Express API
         ├── MongoDB: users, posts (Mongoose)
         ├── DynamoDB: sessions, activity logs (TTL auto-expiry)
         └── RDS PostgreSQL: billing records (ACID transactions)
```

---

## Features to Build

### Session Management (DynamoDB)
- `POST /api/auth/login` — creates DynamoDB session, returns `sessionId`
- `GET /api/auth/session` — validates session from DynamoDB, attaches to `req`
- `DELETE /api/auth/logout` — deletes session from DynamoDB
- Sessions auto-expire via TTL (7 days)

### User Activity Log (DynamoDB)
- Log every login, file upload, profile update to DynamoDB
- `GET /api/me/activity` — query user's activity (last 30 events)
- Use GSI for "all activity by type" admin query

### User Profiles (MongoDB)
- Full CRUD via Mongoose
- `GET /api/users?page=1&limit=20` — paginated list
- `GET /api/users/:id` — single user
- `PATCH /api/users/:id` — update profile

### Billing Records (RDS PostgreSQL)
- `POST /api/billing/charge` — atomic debit + credit transaction
- `GET /api/billing/history` — paginated billing history
- All money operations wrapped in `transaction()`

---

## Schema Design

### DynamoDB: mern-project-sessions

```
Table: mern-project-sessions
PK: sessionId (String)
SK: none (simple primary key)
TTL: expiresAt

Item structure:
{
  sessionId: "sess_abc123",
  userId: "user_456",
  data: { userAgent: "...", ip: "..." },
  createdAt: 1704067200,
  expiresAt: 1704672000
}
```

### DynamoDB: mern-project-activity

```
Table: mern-project-activity
PK: userId (String)
SK: timestamp (String, ISO-8601)
GSI: type-index (PK: type, SK: timestamp)
TTL: expiresAt

Item structure:
{
  userId: "user_456",
  timestamp: "2024-01-15T10:30:00Z",
  type: "login",
  metadata: { ip: "...", device: "..." },
  expiresAt: 1706745000  # 30 days
}
```

### PostgreSQL: billing

```sql
CREATE TABLE billing_accounts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id VARCHAR(255) NOT NULL UNIQUE,
  balance NUMERIC(12, 2) NOT NULL DEFAULT 0.00,
  currency VARCHAR(3) NOT NULL DEFAULT 'USD',
  created_at TIMESTAMP DEFAULT NOW()
);

CREATE TABLE billing_transactions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  account_id UUID REFERENCES billing_accounts(id),
  type VARCHAR(50) NOT NULL,
  amount NUMERIC(12, 2) NOT NULL,
  description TEXT,
  created_at TIMESTAMP DEFAULT NOW()
);

CREATE INDEX idx_billing_tx_account ON billing_transactions(account_id, created_at DESC);
```

---

## Implementation

### Session Middleware

```javascript
// middleware/session.js
const { getSession } = require('../services/sessionService');

module.exports = async function sessionMiddleware(req, res, next) {
  const sessionId = req.cookies['sessionId'] || req.headers['x-session-id'];
  if (!sessionId) return next();

  const session = await getSession(sessionId).catch(() => null);
  if (session) {
    req.session = session;
    req.userId = session.userId;
  }

  next();
};
```

### Billing Transaction (PostgreSQL)

```javascript
// controllers/billingController.js
const { transaction } = require('../services/rdsService');

exports.charge = async (req, res, next) => {
  const { fromUserId, toUserId, amount, description } = req.body;

  try {
    const result = await transaction(async (client) => {
      // Lock both rows (prevent double-spend)
      const { rows: [from] } = await client.query(
        'SELECT * FROM billing_accounts WHERE user_id = $1 FOR UPDATE',
        [fromUserId]
      );

      if (!from || parseFloat(from.balance) < amount) {
        throw Object.assign(new Error('Insufficient balance'), { statusCode: 400 });
      }

      await client.query(
        'UPDATE billing_accounts SET balance = balance - $1 WHERE user_id = $2',
        [amount, fromUserId]
      );
      await client.query(
        'UPDATE billing_accounts SET balance = balance + $1 WHERE user_id = $2',
        [amount, toUserId]
      );

      const { rows: [tx] } = await client.query(
        'INSERT INTO billing_transactions (account_id, type, amount, description) VALUES ($1, $2, $3, $4) RETURNING *',
        [from.id, 'transfer', amount, description]
      );

      return tx;
    });

    res.status(201).json({ transaction: result });
  } catch (err) {
    next(err);
  }
};
```

---

## Acceptance Criteria

- [ ] Login creates a DynamoDB session with 7-day TTL
- [ ] Session is validated on every authenticated request (from DynamoDB, not JWT)
- [ ] Activity is logged to DynamoDB on login, profile update, logout
- [ ] Activity has 30-day TTL (auto-deleted by DynamoDB)
- [ ] Billing transfer is atomic — one account cannot be debited without the other being credited
- [ ] Transfer fails if balance is insufficient
- [ ] User profiles are paginated (20/page, search by name)
- [ ] All database passwords are in Secrets Manager (not .env)

## Stretch Goals

- [ ] Add Redis (ElastiCache) for caching hot DynamoDB queries
- [ ] Activity stream real-time updates via DynamoDB Streams → Lambda → WebSocket
- [ ] RDS Read Replica for billing reports endpoint
- [ ] Billing history with running balance (PostgreSQL window function)

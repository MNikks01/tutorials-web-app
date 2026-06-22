# Module 05: Databases — Exercises

## Exercise 1: Create RDS PostgreSQL Instance

**Tasks:**
1. Create an RDS PostgreSQL 15 instance (`db.t3.micro`) in a private subnet
2. Store the master password in Secrets Manager
3. Configure security group to allow connections only from your EC2 SG
4. Connect via psql from EC2 and create a `users` table
5. Insert 3 test users and query them

**Verify:**
```bash
# From EC2 — should succeed
psql -h YOUR-RDS-HOST -U mernapp -d mernapp -c "SELECT NOW();"

# From your laptop — should fail (not public)
psql -h YOUR-RDS-HOST -U mernapp -d mernapp -c "SELECT NOW();"
```

---

## Exercise 2: Create a DynamoDB Table with GSI

**Tasks:**
1. Create a `users-activity` table:
   - Partition key: `userId` (String)
   - Sort key: `timestamp` (String, ISO-8601)
   - GSI: `type-timestamp-index` (GSI PK: `type`, GSI SK: `timestamp`)
2. Enable TTL on the `expiresAt` attribute
3. Enable Point-In-Time Recovery
4. Write 5 sample items with `userId`, `timestamp`, `type` (login/logout/upload), and `expiresAt` (7 days from now)
5. Query: get all `login` events across all users (via GSI), sorted newest first

---

## Exercise 3: Implement RDS Connection Pooling in Node.js

**Tasks:**
1. Create `services/rdsService.js` with a `pg.Pool`
2. Add query logging for slow queries (>500ms)
3. Implement a `transaction()` helper
4. Write the following queries:
   - Get paginated users (with total count)
   - Create a user (returns the new user)
   - Update a user's role
   - Delete a user (soft delete: set `deletedAt`)
5. Test each function with unit tests using `jest`

---

## Exercise 4: Implement DynamoDB Sessions

**Tasks:**
1. Create a `sessions` table (PK: `sessionId`, no SK, billing: on-demand, TTL: `expiresAt`)
2. Implement `sessionService.js`:
   - `createSession(userId, data)` → returns `sessionId`
   - `getSession(sessionId)` → returns session or null
   - `updateSession(sessionId, updates)` → refreshes TTL + updates data
   - `deleteSession(sessionId)` → explicit logout
3. Create Express middleware that reads `X-Session-Id` header, validates it via DynamoDB, and attaches `req.session`

---

## Exercise 5: Design a DynamoDB Single-Table Schema

**Scenario:** A blog platform needs to store:
- Users (profile, email, settings)
- Posts (title, content, authorId, category, publishedAt)
- Comments on posts (authorId, body, createdAt)
- Likes on posts (userId, createdAt)

**Access patterns required:**
1. Get user profile by ID
2. Get all posts by a user (sorted newest first)
3. Get a post by ID with its metadata
4. Get comments for a post (sorted newest first, limit 20)
5. Check if a user has liked a post (single item get)
6. Get all posts in a category (sorted newest first)

**Tasks:**
1. Design PK/SK values for each entity
2. Identify which access patterns need a GSI
3. Define the GSI(s) needed
4. Write the `aws dynamodb create-table` CLI command for this schema

---

## Exercise 6: Benchmark Connection Pool Sizes

**Tasks:**
1. Deploy your Express API to EC2 with PM2 (2 cluster instances)
2. Set `DB_POOL_MAX=5` (so total = 2 processes × 5 = 10 connections)
3. Run a load test: `npx autocannon -c 50 -d 10 http://your-ec2/api/users`
4. Observe RDS `DatabaseConnections` metric in CloudWatch
5. Increase pool to 20, re-run, compare connection count and latency
6. Find the sweet spot (max connections ≤ RDS instance connection limit)

**RDS db.t3.micro max connections:** `LEAST({DBInstanceClassMemory/9531392}, 5000)` ≈ 34 connections

---

## Exercise 7: Set Up RDS Automated Backups and Test Restore

**Tasks:**
1. Verify automated backups are enabled with 7-day retention
2. Take a manual snapshot: `mern-postgres-test-$(date +%Y%m%d)`
3. Insert a test record: `INSERT INTO users (name, email) VALUES ('test_backup_user', 'backup@test.com');`
4. Restore the snapshot to a new instance: `mern-postgres-restored`
5. Connect to the restored instance and verify the test user exists
6. Clean up: delete the restored instance

# Module 05: Databases — Common Mistakes

## 1. Storing DB Credentials in Environment Variables Without Rotation

**Mistake:**
```bash
DB_PASSWORD=MyHardcodedPassword123
```

**Problem:** Credentials are static, often committed to `.env` files in Git, and never rotated. One leaked `.env` = full database access.

**Fix:** Use Secrets Manager with automatic rotation:
```javascript
const client = new SecretsManagerClient({ region: process.env.AWS_REGION });
const secret = await client.send(new GetSecretValueCommand({
  SecretId: process.env.DB_SECRET_ARN,
}));
const { username, password, host, port } = JSON.parse(secret.SecretString);
```

---

## 2. Making RDS Publicly Accessible

**Mistake:** Checking "Public accessibility: Yes" in the RDS console.

**Problem:** The RDS instance is reachable from the internet. Only a security group stands between it and attackers. Brute-force attacks against port 5432 begin within minutes.

**Fix:**
```hcl
# Terraform
resource "aws_db_instance" "main" {
  publicly_accessible = false  # Always false
  db_subnet_group_name = aws_db_subnet_group.private.name
}
```

Access via SSH tunnel through a bastion host or Systems Manager Session Manager for administrative tasks.

---

## 3. Pool Size Not Accounting for PM2 Workers

**Mistake:**
```javascript
// server.js
const pool = new Pool({ max: 30 });
// PM2 starts 4 workers → 4 × 30 = 120 connections
// RDS db.t3.micro max: 34 → CONNECTION REFUSED
```

**Fix:**
```javascript
// Divide by number of worker processes
const workerCount = parseInt(process.env.PM2_WORKERS || '1');
const maxPoolPerWorker = Math.floor(parseInt(process.env.DB_POOL_TOTAL || '20') / workerCount);
const pool = new Pool({ max: maxPoolPerWorker });
```

---

## 4. Scanning DynamoDB Instead of Querying

**Mistake:**
```javascript
// Full table scan — reads every item, O(n) cost
const result = await docClient.send(new ScanCommand({
  TableName: 'users-activity',
  FilterExpression: 'userId = :uid',
  ExpressionAttributeValues: { ':uid': { S: userId } },
}));
```

**Problem:** Scan reads the entire table and filters in memory. A 1M item table → 1M RCUs per scan. Expensive and slow.

**Fix:** Design your table so userId is part of the PK or GSI, then Query:
```javascript
const result = await docClient.send(new QueryCommand({
  TableName: 'users-activity',
  KeyConditionExpression: 'userId = :uid',
  ExpressionAttributeValues: { ':uid': userId },
}));
```

---

## 5. Not Using Transactions for Related RDS Updates

**Mistake:**
```javascript
// Non-atomic: if second query fails, data is inconsistent
await query('UPDATE accounts SET balance = balance - $1 WHERE id = $2', [amount, fromId]);
await query('UPDATE accounts SET balance = balance + $1 WHERE id = $2', [amount, toId]);
```

**Fix:**
```javascript
await transaction(async (client) => {
  await client.query('UPDATE accounts SET balance = balance - $1 WHERE id = $2', [amount, fromId]);
  await client.query('UPDATE accounts SET balance = balance + $1 WHERE id = $2', [amount, toId]);
  // If anything throws, ROLLBACK is called automatically
});
```

---

## 6. Not Adding Indexes to Frequently Queried RDS Columns

**Mistake:** Running `SELECT * FROM users WHERE email = $1` without an index on `email`.

**Impact:** PostgreSQL performs a sequential scan: O(n) where n = row count. With 1M users, this takes seconds per query.

**Fix:**
```sql
CREATE UNIQUE INDEX idx_users_email ON users(email);

-- Verify index is used
EXPLAIN ANALYZE SELECT * FROM users WHERE email = 'test@example.com';
-- Look for "Index Scan" not "Seq Scan"
```

---

## 7. Using DynamoDB N+1 Pattern

**Mistake:**
```javascript
const posts = await queryItems({ pk: 'CATEGORY#tech' });

// N additional queries — one per post — to get user profiles
const postsWithUsers = await Promise.all(
  posts.items.map(post => getItem(`USER#${post.userId}`, 'PROFILE'))
);
```

**Fix with batch get:**
```javascript
const userIds = [...new Set(posts.items.map(p => p.userId))];
const keys = userIds.map(id => ({ PK: `USER#${id}`, SK: 'PROFILE' }));

const result = await docClient.send(new BatchGetCommand({
  RequestItems: {
    [TABLE]: { Keys: keys }
  }
}));
// One request for all users instead of N
```

**Better fix with single-table design:** Store denormalized user data (name, avatar) on the Post item itself.

---

## 8. Not Handling DynamoDB Conditional Writes

**Mistake:** Blindly overwriting items without checking for conflicts.

```javascript
// Last writer wins — concurrent writes corrupt data
await putItem({ PK: 'COUNTER#views', value: currentValue + 1 });
```

**Fix:** Use conditional expressions for atomic operations:
```javascript
await docClient.send(new UpdateCommand({
  TableName: TABLE,
  Key: { PK: 'COUNTER#views', SK: 'META' },
  UpdateExpression: 'ADD #count :inc',  // Atomic increment
  ExpressionAttributeNames: { '#count': 'count' },
  ExpressionAttributeValues: { ':inc': 1 },
}));
```

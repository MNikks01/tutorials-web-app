# Module 14 — Real Projects: Interview Questions

## Q1: Why upload files directly to S3 instead of through your backend server?

A: When you proxy file uploads through your backend:
- Every uploaded byte passes through your ECS task, consuming memory and CPU
- For a 100MB video: 100MB occupies the task's memory for the entire upload duration
- Limits the file size to your task's available memory
- Creates a chokepoint — all upload bandwidth goes through your tasks

With presigned URLs, the client uploads directly to S3:
- The backend only issues a signed URL (a tiny JSON response)
- S3 handles the bandwidth (essentially unlimited)
- No memory pressure on ECS tasks during upload
- AWS charges you for S3 bandwidth, not NAT Gateway/ALB bandwidth

The 3-step flow (presign → S3 PUT → confirm) is the correct pattern for all file uploads in production.

---

## Q2: Why does the chat app need a Redis adapter, and what would happen without it?

A: Socket.io maintains an in-memory mapping of room memberships — it knows which socket connections are in which room. When you call `io.to('general').emit(...)`, it broadcasts to all sockets in that room **in memory on the current process**.

With multiple ECS tasks, User A might be connected to Task 1 and User B to Task 2. Without Redis adapter:
- Task 1's `io.to('general').emit()` only broadcasts to connections in Task 1's memory
- User B on Task 2 never receives the message

With Redis adapter:
- Task 1 publishes the event to a Redis pub/sub channel
- All tasks subscribe to this channel
- Task 2 receives the event and broadcasts to its connections
- User B receives the message

The Redis adapter is also why you need two Redis clients (pubClient and subClient) — Redis's pub/sub model requires dedicated connections for publishing and subscribing.

---

## Q3: The e-commerce project uses `SELECT ... FOR UPDATE`. What is this and why is it critical for orders?

A: `FOR UPDATE` is a row-level lock in PostgreSQL. It prevents other transactions from updating the locked row until the current transaction commits or rolls back.

Without it:
1. User A and User B simultaneously request the last item in stock (stock = 1)
2. Both read `stock = 1` → both see sufficient stock
3. Both decrement: `UPDATE SET stock = stock - 1` → stock becomes -1
4. Two orders are created for one item (oversell)

With `FOR UPDATE`:
1. User A's transaction gets the lock
2. User B's `SELECT FOR UPDATE` blocks — waits for A's lock to release
3. A's transaction commits: stock = 0
4. B's transaction unblocks, reads `stock = 0` → returns "Insufficient stock"
5. Exactly one order created (correct)

The tradeoff: `FOR UPDATE` can cause contention on high-traffic items. For flash sales, consider a Redis atomic counter (`DECR` is atomic) as the "gate" before hitting the DB.

---

## Q4: What's the difference between the task role and the task execution role in ECS?

A: Two different IAM roles, two different purposes:

**Task Execution Role** — used by ECS **before** your container starts:
- Pull the Docker image from ECR
- Fetch secrets from Secrets Manager / SSM to inject as environment variables
- Write startup logs to CloudWatch
- Managed by AWS ECS infrastructure

**Task Role** — used by your **application** at runtime:
- S3 GetObject / PutObject during request handling
- DynamoDB queries
- Publishing to SNS/SQS
- Any AWS SDK call your app makes
- Inherited by your app via IMDSv2 credential chain

Common mistake: putting app permissions on the execution role (works, but violates least privilege — the container shouldn't need ECR access at runtime). Putting execution role permissions on the task role (your app can't pull images — but ECS infrastructure doesn't use the task role).

---

## Q5: In the multi-tenant SaaS, why do you use `SET LOCAL` (transaction-scoped) instead of `SET` (session-scoped) for the tenant_id?

A: PostgreSQL connection pools reuse connections across requests. If you use `SET app.current_tenant_id = 'tenant-A'` (session-scoped), that setting persists for the lifetime of the connection. The next request from tenant B that reuses this connection would start with `current_setting('app.current_tenant_id')` = 'tenant-A' — a **tenant data leak**.

`SET LOCAL` scopes the setting to the current transaction. When the transaction ends (COMMIT or ROLLBACK), the setting reverts. Even if the transaction is omitted (auto-commit mode), `SET LOCAL` reverts at statement end.

Pattern for connection pool safety:
```javascript
const client = await pool.connect();
try {
  await client.query(`SET LOCAL app.current_tenant_id = '${tenantId}'`);
  // All queries here scoped to tenant
  const result = await client.query('SELECT * FROM resources');
  // Setting reverts after this transaction ends
} finally {
  client.release();  // Returns connection to pool — no tenant_id leaks
}
```

---

## Q6: How would you handle a file upload that fails midway through the S3 PUT?

A: In the current implementation:
1. The presign step creates a DynamoDB record with `status: 'pending'` and `TTL: +1 day`
2. If the upload fails, the client never calls `/confirm`
3. The DynamoDB record with TTL expires after 1 day — automatic cleanup
4. The S3 object may have partially uploaded bytes — S3 will clean these up automatically if S3 lifecycle rules for incomplete multipart uploads are configured

For resilience on the client side: implement retry with exponential backoff for the S3 PUT (network blip) and show the user an error with a "Retry upload" button that uses the same `fileId` and calls presign again (generating a new signed URL for the same key).

For large files (>100MB): use S3 multipart upload instead of single PUT — this allows resuming from the last successful part rather than restarting the entire upload.

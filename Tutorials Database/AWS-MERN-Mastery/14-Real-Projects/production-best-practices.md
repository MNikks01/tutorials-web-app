# Module 14 — Real Projects: Production Best Practices

## 1. Never Proxy File Bytes Through Your Backend

Every project that involves file uploads uses the 3-step presigned URL pattern. Proxying files through Express means: 100MB file = 100MB in RAM per concurrent upload. At 50 concurrent uploads, that's 5GB memory pressure on your tasks. Presigned URLs route file bytes directly between the client and S3 — your server is never in the data path.

```javascript
// Wrong — server proxies file bytes
app.post('/upload', upload.single('file'), async (req, res) => {
  await s3.send(new PutObjectCommand({ Body: req.file.buffer }));
  // req.file.buffer holds the entire file in RAM
});

// Correct — server only issues URL
app.post('/upload/presign', async (req, res) => {
  const url = await getSignedUrl(s3, new PutObjectCommand({ ... }), { expiresIn: 3600 });
  res.json({ uploadUrl: url });  // Client uploads directly to S3
});
```

---

## 2. DynamoDB Single-Table Design Key Rules

For Project 02 (cart) and Project 04 (file sharing):
- `PK` is always a partition key with an entity prefix: `USER#uuid`, `ROOM#name`, `FILE#uuid`
- `SK` is always a sort key with an entity prefix: `CART#productId`, `MSG#timestamp`, `FILE#uuid`
- GSI follows the same convention: `GSI1PK`, `GSI1SK`
- TTL attribute is always named `TTL` (Unix timestamp in seconds, not milliseconds)
- Never store large strings in DynamoDB — S3 key reference + separate S3 fetch

```javascript
// Correct TTL: seconds
TTL: Math.floor(Date.now() / 1000) + (7 * 24 * 3600)  // 7 days

// Wrong TTL: milliseconds (item never expires)
TTL: Date.now() + (7 * 24 * 3600 * 1000)
```

---

## 3. Socket.io Authentication Before Join

Never trust the `userId` from a socket event payload — a malicious client can send any userId:

```javascript
// Wrong — user controls their userId
socket.on('message:send', ({ content, userId, roomId }) => {
  // userId could be anyone's!
});

// Correct — userId from verified JWT
io.use(async (socket, next) => {
  const payload = await verifier.verify(socket.handshake.auth.token);
  socket.userId   = payload.sub;   // From verified Cognito token
  socket.userName = payload.name;
  next();
});

socket.on('message:send', ({ content, roomId }) => {
  // socket.userId is trusted — set in middleware from verified JWT
});
```

---

## 4. Multi-Tenant: Validate Tenant on Every Operation

Don't assume `req.tenantId` is always set — defense in depth means checking it explicitly on sensitive operations:

```javascript
// In routes that modify data, verify the resource belongs to the tenant
async function deleteResource(req, res, next) {
  const { rows } = await req.scopedQuery(
    'DELETE FROM resources WHERE id = $1 AND tenant_id = $2 RETURNING id',
    [req.params.id, req.tenantId]
  );
  // If 0 rows deleted: either resource doesn't exist OR belongs to another tenant
  // Both should return 404 — never reveal the distinction
  if (!rows.length) return res.status(404).json({ error: 'Resource not found' });
  res.status(204).end();
}
```

---

## 5. Error Messages Must Not Leak Information

```javascript
// Wrong — tells attacker the email exists
try {
  await cognito.send(new AdminCreateUserCommand({ Username: email }));
} catch (err) {
  if (err.name === 'UsernameExistsException') {
    return res.status(409).json({ error: 'Email already registered' });
  }
}

// Better — same response whether email exists or not
// (Use Cognito's built-in "prevent user existence errors" setting)
// Or return generic 400 for any registration error
```

For the multi-tenant project: `DELETE FROM resources WHERE id = $1 AND tenant_id = $2` returning 0 rows should always return 404, not 403. Returning 403 confirms the resource exists (just not yours) — information you shouldn't give an attacker.

---

## 6. Graceful Shutdown Must Come First in server.js

```javascript
// Wrong — shutdown handler added after start()
async function start() {
  app.listen(5000);
  process.on('SIGTERM', shutdown);   // Too late — signal might arrive before this
}

// Correct — register handlers before any async work
process.on('SIGTERM', shutdown);
process.on('SIGINT',  shutdown);

async function start() {
  // ... rest of startup
}
start();
```

---

## 7. React Query Stale Time for Read-Heavy Data

Not all data needs to be refetched on every tab focus:

```javascript
// Products rarely change — cache for 5 minutes
useQuery({ queryKey: ['products'], staleTime: 5 * 60 * 1000 })

// Cart changes frequently — always fresh
useQuery({ queryKey: ['cart'], staleTime: 0 })

// Chat messages — no polling, use Socket.io events instead
useQuery({ queryKey: ['messages', roomId], staleTime: Infinity, refetchInterval: false })
```

Setting `staleTime: Infinity` on data driven by WebSocket events prevents unnecessary HTTP refetches that compete with real-time updates.

---

## 8. PostgreSQL Transaction Isolation for Orders

The default PostgreSQL isolation level (READ COMMITTED) is insufficient for inventory management. Use `SERIALIZABLE` or row-level locks (`FOR UPDATE`) to prevent phantom reads:

```javascript
// Minimum: use SELECT FOR UPDATE in the same transaction as the UPDATE
// This prevents the classic "two users buy last item" race condition

// For extremely high-volume flash sales, pre-decrement a Redis counter:
const remaining = await redis.decr(`stock:${productId}`);
if (remaining < 0) {
  await redis.incr(`stock:${productId}`);  // Restore
  throw new Error('Out of stock');
}
// Then process the DB transaction (Redis was the gate)
```

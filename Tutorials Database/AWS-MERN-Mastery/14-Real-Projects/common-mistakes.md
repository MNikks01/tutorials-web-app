# Module 14 — Real Projects: Common Mistakes

## Mistake 1: Not Initializing the Cognito Verifier at Module Level

```javascript
// WRONG — creates a new verifier (and fetches JWKS) on every request
app.use(async (req, res, next) => {
  const verifier = CognitoJwtVerifier.create({ ... });  // 100-200ms JWKS fetch each time
  const payload = await verifier.verify(token);
  ...
});

// CORRECT — verifier created once, JWKS cached in memory
const verifier = CognitoJwtVerifier.create({ ... });  // At module level

app.use(async (req, res, next) => {
  const payload = await verifier.verify(token);  // Uses cached JWKS — <1ms
  ...
});
```

The `CognitoJwtVerifier` maintains an in-memory JWKS cache. Creating a new instance per request throws away the cache, adds 100–200ms latency, and hammers the Cognito JWKS endpoint.

---

## Mistake 2: DynamoDB TTL in Milliseconds

```javascript
// WRONG — DynamoDB TTL is Unix seconds; this value is in the year 2554
TTL: Date.now() + (7 * 24 * 3600 * 1000)

// CORRECT — Unix seconds
TTL: Math.floor(Date.now() / 1000) + (7 * 24 * 3600)
```

Items with TTL set in milliseconds will **never expire** (the expiry date is far in the future). Your cart table fills up with stale data, costs increase, and scans get slower.

---

## Mistake 3: Socket.io Without Redis Adapter on Multi-Task ECS

This is the most common real-time chat bug. Everything works perfectly in local development (one process), staging (one ECS task), and breaks mysteriously in production (multiple ECS tasks). Users get intermittent message delivery — they receive some messages but miss others depending on which task handles their connection.

The fix is in Project 03's `server.js` — the Redis adapter connects all tasks to the same pub/sub channel. The tell-tale sign of this bug: messages work fine until you scale to 2+ tasks.

---

## Mistake 4: Confirming the File Before Verifying S3

```javascript
// WRONG — updates DynamoDB without checking if S3 upload succeeded
app.post('/files/:id/confirm', async (req, res) => {
  await dynamo.send(new UpdateCommand({ /* set status=active */ }));
  res.json({ shareUrl: '...' });
});

// CORRECT — HeadObject first
app.post('/files/:id/confirm', async (req, res) => {
  await s3.send(new HeadObjectCommand({ Bucket: BUCKET, Key: item.s3Key }));
  // Only update DynamoDB if S3 confirms the file exists
  await dynamo.send(new UpdateCommand({ /* set status=active */ }));
  res.json({ shareUrl: '...' });
});
```

Without the HeadObject check, a malicious client can call `/confirm` without ever uploading anything — they get a share URL for a non-existent file.

---

## Mistake 5: Using `app.current_tenant_id` in Session Scope (Not Transaction Scope)

```javascript
// WRONG — session-scoped: persists across requests in the same pooled connection
await client.query(`SET app.current_tenant_id = '${tenantId}'`);

// CORRECT — transaction-scoped: reverts when transaction ends
await client.query(`SET LOCAL app.current_tenant_id = '${tenantId}'`);
```

With connection pooling, a session-scoped SET leaks the tenant ID to the next request that reuses the same connection. This is a critical data isolation bug. The symptom: Tenant A occasionally sees Tenant B's data when under load (when connections are actively being reused).

---

## Mistake 6: Mongoose Connection Inside Lambda Handler

```javascript
// WRONG — creates new connection on every Lambda invocation
export const handler = async (event) => {
  await mongoose.connect(uri);   // 300-500ms cold connection
  // ... process event
};

// CORRECT — connection outside handler, reused across warm invocations
let isConnected = false;

async function connectDB() {
  if (isConnected) return;
  await mongoose.connect(uri);
  isConnected = true;
}

export const handler = async (event) => {
  await connectDB();   // No-op on warm invocations
  // ... process event
};
```

---

## Mistake 7: Race Condition in Blog Post Slug Uniqueness

```javascript
// WRONG — check-then-insert is a race condition
const existing = await Post.findOne({ slug });
if (existing) slug = slug + '-2';   // Two concurrent creates can both pass this check
await Post.create({ slug });         // Second create fails with duplicate key error

// CORRECT — use the retry loop in the model's pre-save hook
PostSchema.pre('save', async function() {
  let slug    = slugify(this.title, { lower: true });
  let counter = 0;
  while (await Post.exists({ slug, _id: { $ne: this._id } })) {
    counter++;
    slug = `${slugify(this.title, { lower: true })}-${counter}`;
  }
  this.slug = slug;
});
// AND add a unique index on slug to catch any race that slips through:
// PostSchema.index({ slug: 1 }, { unique: true })
```

---

## Mistake 8: PostgreSQL Transaction Without Rollback on Error

```javascript
// WRONG — partial transaction committed on error
const client = await pool.connect();
await client.query('BEGIN');
await client.query('UPDATE products SET stock = stock - 1 WHERE id = $1', [id]);
await client.query('INSERT INTO orders ...'); // If this throws, stock is already decremented
// No ROLLBACK — data is corrupted

// CORRECT — always rollback in catch
const client = await pool.connect();
try {
  await client.query('BEGIN');
  await client.query('UPDATE products SET stock = stock - 1 WHERE id = $1', [id]);
  await client.query('INSERT INTO orders ...');
  await client.query('COMMIT');
} catch (err) {
  await client.query('ROLLBACK');
  throw err;
} finally {
  client.release();   // Always release, even on error
}
```

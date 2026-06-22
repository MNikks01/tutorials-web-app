# Module 14 — Real Projects: Node.js Examples

## Shared Patterns (Used Across All 5 Projects)

### Secrets Service (SecretCache Pattern)

```javascript
// shared/services/secrets.js
import { SecretsManagerClient, GetSecretValueCommand } from '@aws-sdk/client-secrets-manager';

const client = new SecretsManagerClient({ region: process.env.AWS_REGION });
const cache  = new Map();
const TTL    = 60 * 60 * 1000;  // 1 hour

export async function getSecret(name) {
  if (process.env.NODE_ENV !== 'production') {
    // Local dev: use env vars (no Secrets Manager call)
    return {
      uri:      process.env.MONGODB_URI,
      host:     process.env.DB_HOST,
      database: process.env.DB_NAME,
      username: process.env.DB_USER,
      password: process.env.DB_PASSWORD,
      redisUrl: process.env.REDIS_URL,
    };
  }

  const cached = cache.get(name);
  if (cached && cached.expiresAt > Date.now()) return cached.value;

  const { SecretString } = await client.send(new GetSecretValueCommand({ SecretId: name }));
  const value = JSON.parse(SecretString);
  cache.set(name, { value, expiresAt: Date.now() + TTL });
  return value;
}

export const isCacheLoaded = () => cache.size > 0;
```

### Auth Middleware (Cognito JWT)

```javascript
// shared/middleware/auth.js
import { CognitoJwtVerifier } from 'aws-jwt-verify';

// Create once at module level — reuses JWKS cache
const verifier = CognitoJwtVerifier.create({
  userPoolId: process.env.COGNITO_USER_POOL_ID,
  tokenUse:   'access',
  clientId:   process.env.COGNITO_CLIENT_ID,
});

export async function requireAuth(req, res, next) {
  const auth = req.headers.authorization;
  if (!auth?.startsWith('Bearer ')) return res.status(401).json({ error: 'Unauthorized' });

  try {
    req.user = await verifier.verify(auth.slice(7));
    next();
  } catch {
    res.status(401).json({ error: 'Token invalid or expired' });
  }
}

export async function optionalAuth(req, res, next) {
  const auth = req.headers.authorization;
  if (!auth?.startsWith('Bearer ')) return next();  // Not authenticated, but that's OK

  try {
    req.user = await verifier.verify(auth.slice(7));
  } catch {}  // Token invalid — proceed as unauthenticated
  next();
}
```

### Logger Middleware

```javascript
// shared/utils/logger.js
import { randomUUID } from 'crypto';

export function log(level, message, meta = {}) {
  console[level === 'ERROR' ? 'error' : 'log'](JSON.stringify({
    level,
    message,
    timestamp: new Date().toISOString(),
    ...meta,
  }));
}

export function requestLogger(req, res, next) {
  req.id    = req.headers['x-request-id'] || randomUUID();
  const start = Date.now();

  res.on('finish', () => {
    log('INFO', 'HTTP request', {
      requestId:  req.id,
      method:     req.method,
      path:       req.path,
      statusCode: res.statusCode,
      duration:   Date.now() - start,
      userAgent:  req.get('user-agent'),
    });
  });

  next();
}
```

---

## Project-Specific Patterns

### Project 01: Image Processing Pipeline

```javascript
// 01-blog-platform/src/routes/upload.js — key section
import sharp from 'sharp';
import { S3Client, PutObjectCommand } from '@aws-sdk/client-s3';
import { randomUUID } from 'crypto';

const s3 = new S3Client({ region: process.env.AWS_REGION });

// Process + upload in one step — never write temp files
async function processAndUpload(buffer, filename) {
  const key = `processed/${randomUUID()}-${Date.now()}.webp`;

  // Resize to 1200×630 (blog cover), convert to WebP (30-50% smaller)
  const webpBuffer = await sharp(buffer)
    .resize(1200, 630, { fit: 'cover', position: 'attention' })
    .webp({ quality: 85 })
    .toBuffer();

  await s3.send(new PutObjectCommand({
    Bucket:       process.env.S3_BUCKET,
    Key:          key,
    Body:         webpBuffer,
    ContentType:  'image/webp',
    CacheControl: 'public, max-age=31536000, immutable',  // 1-year cache
  }));

  return {
    key,
    url:  `${process.env.CDN_URL}/${key}`,
    size: webpBuffer.length,
  };
}
```

### Project 02: PostgreSQL Transaction with Row Lock

```javascript
// 02-ecommerce-api/src/routes/orders.js — key section
async function placeOrder(userId, items, db) {
  const client = await db.connect();
  try {
    await client.query('BEGIN');

    let total = 0;

    for (const item of items) {
      // FOR UPDATE locks the row — prevents concurrent overselling
      const { rows } = await client.query(
        'SELECT id, price, stock FROM products WHERE id = $1 FOR UPDATE',
        [item.productId]
      );

      const product = rows[0];
      if (!product) throw Object.assign(new Error(`Product ${item.productId} not found`), { status: 404 });
      if (product.stock < item.quantity) throw Object.assign(new Error(`Insufficient stock for ${item.productId}`), { status: 409 });

      await client.query(
        'UPDATE products SET stock = stock - $1 WHERE id = $2',
        [item.quantity, item.productId]
      );

      total += product.price * item.quantity;
    }

    const { rows: [order] } = await client.query(
      'INSERT INTO orders (user_id, total, status) VALUES ($1, $2, $3) RETURNING id',
      [userId, total, 'pending']
    );

    await client.query('COMMIT');
    return { orderId: order.id, total };
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
}
```

### Project 03: Socket.io with Redis Adapter

```javascript
// 03-realtime-chat/src/server.js — key section
import { createAdapter } from '@socket.io/redis-adapter';
import { createClient }  from 'ioredis';
import { Server }        from 'socket.io';

// Two Redis clients: pub and sub (Redis adapter requirement)
const pubClient = new createClient({ host: redisHost, port: 6380, tls: {} });
const subClient = pubClient.duplicate();

await Promise.all([pubClient.connect(), subClient.connect()]);

io.adapter(createAdapter(pubClient, subClient));

// Now any message emitted on any ECS task is broadcast to all tasks
io.on('connection', (socket) => {
  socket.on('message:send', async ({ content, roomId }) => {
    const msg = {
      id:        randomUUID(),
      content,
      roomId,
      userId:    socket.userId,
      userName:  socket.userName,
      timestamp: new Date().toISOString(),
    };

    // io.to broadcasts to ALL tasks via Redis pub/sub
    io.to(roomId).emit('message:received', msg);

    // Persist asynchronously (don't await — don't block the response)
    persistMessage(msg).catch(err => console.error('Persist failed:', err));
  });
});
```

### Project 05: Tenant-Scoped S3 URL

```javascript
// 05-multi-tenant-saas/src/routes/resources.js — key section
import { getSignedUrl }   from '@aws-sdk/s3-request-presigner';
import { PutObjectCommand } from '@aws-sdk/client-s3';
import { randomUUID }     from 'crypto';

// ALWAYS scope S3 keys to tenant prefix
// Cross-tenant access is structurally impossible — wrong tenant_id = wrong S3 path
function tenantKey(tenantId, resourceId, fileName) {
  return `tenants/${tenantId}/resources/${resourceId}/${randomUUID()}-${fileName}`;
}

async function getUploadUrl(req, resourceId, fileName, fileType) {
  const key = tenantKey(req.tenantId, resourceId, fileName);

  const url = await getSignedUrl(s3, new PutObjectCommand({
    Bucket:      process.env.S3_BUCKET,
    Key:         key,
    ContentType: fileType,
  }), { expiresIn: 3600 });

  // The tenant cannot modify the key — it's embedded in the signed URL
  return { uploadUrl: url, key };
}
```

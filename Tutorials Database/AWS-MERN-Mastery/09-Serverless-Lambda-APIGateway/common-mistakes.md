# Module 09: Serverless Lambda & API Gateway — Common Mistakes

## 1. Opening a New DB Connection on Every Invocation

**Mistake:**
```javascript
export const handler = async (event) => {
  // ❌ New connection on EVERY invocation
  const client = new MongoClient(uri);
  await client.connect();
  const db = client.db('mernapp');
  // ... do work ...
  await client.close();  // ❌ Closes it, preventing reuse
};
```

**Problem:** Each invocation opens and closes a MongoDB connection. At 100 req/s, that's 100 new TCP connections per second. MongoDB Atlas free tier maxes at 500 connections — exhausted instantly.

**Fix:** Store client in module scope. Check if connected before opening. Never call `client.close()` in the handler — let Lambda reuse it.

```javascript
let cachedClient = null; // ✅ Module scope

export const handler = async (event, context) => {
  context.callbackWaitsForEmptyEventLoop = false; // ✅ Required
  if (!cachedClient?.topology?.isConnected()) {
    cachedClient = new MongoClient(uri);
    await cachedClient.connect();
  }
  const db = cachedClient.db('mernapp');
  // ...
};
```

---

## 2. Calling Secrets Manager on Every Invocation

**Mistake:**
```javascript
export const handler = async (event) => {
  // ❌ API call on every Lambda invocation
  const secret = await smClient.send(new GetSecretValueCommand({ SecretId: 'mern/mongodb' }));
};
```

**Cost at 1,000 req/day:** 1,000 × $0.05/10,000 calls = $0.005/day = $1.83/year. Acceptable? Maybe. But at 100,000 req/day: $183/year. Plus latency: each API call adds ~50ms.

**Fix:** Cache in module scope with 1-hour TTL:
```javascript
let cache = null, cacheExpiry = 0;
async function getSecret(name) {
  if (cache && Date.now() < cacheExpiry) return cache;
  const res = await smClient.send(new GetSecretValueCommand({ SecretId: name }));
  cache = JSON.parse(res.SecretString);
  cacheExpiry = Date.now() + 3_600_000;
  return cache;
}
```

---

## 3. Not Setting `callbackWaitsForEmptyEventLoop = false`

**Mistake:** Lambda hangs for 30 seconds (until timeout) after first warm invocation because the MongoDB connection's keep-alive timer keeps the event loop running.

**Fix:**
```javascript
export const handler = async (event, context) => {
  context.callbackWaitsForEmptyEventLoop = false; // ✅ Add this line
  // ...
};
```

---

## 4. Using Default 3-Second Timeout

**Mistake:** Lambda's default timeout is 3 seconds. MongoDB connection establishment alone can take 200-500ms. On a cold start with a Secrets Manager call + DB connect, you easily exceed 3 seconds.

**Fix:** Set timeout to 30 seconds for API-facing Lambda. For async jobs, set to appropriate value (up to 15 minutes).

```hcl
resource "aws_lambda_function" "api" {
  timeout = 30  # ✅ Not the default 3
  # ...
}
```

---

## 5. Deploying Without a Lambda Layer (Giant Package)

**Mistake:** Packaging `node_modules/` into every deployment zip creates a 40MB+ file. Lambda must download it fully before executing. Console editor shows "code too large to display."

**Fix:** Put shared dependencies (`mongodb`, `@aws-sdk/*`, `aws-jwt-verify`) in a Lambda Layer. Your function zip becomes < 1MB (just source code). Layers are shared across versions — upload once.

---

## 6. Hardcoding AWS Region

**Mistake:**
```javascript
const client = new SecretsManagerClient({ region: 'us-east-1' }); // ❌
```

Lambda automatically sets `AWS_REGION`. Use it:
```javascript
const client = new SecretsManagerClient({ region: process.env.AWS_REGION }); // ✅
```

---

## 7. Not Handling CORS Preflight Correctly

**Mistake:** React app fetches your API Gateway URL. Browser sends a CORS preflight `OPTIONS` request first. Lambda handler doesn't handle OPTIONS → 500 or 403. API Gateway HTTP API CORS config not set.

**Fix Option A:** Configure CORS in API Gateway HTTP API settings (handles OPTIONS automatically).

**Fix Option B:** Handle OPTIONS in Lambda:
```javascript
if (event.requestContext.http.method === 'OPTIONS') {
  return { statusCode: 204, headers: corsHeaders(), body: '' };
}
```

---

## 8. Missing `"type": "module"` in package.json for ESM

**Mistake:** Using `.mjs` extension but Lambda can't resolve imports, OR using `import` syntax in `.js` file without `"type": "module"` in `package.json`.

**Fix:** Either:
- Name files `.mjs` (ES modules)
- Or add `"type": "module"` to `package.json` and use `.js` extension

Don't mix CommonJS `require()` with ES module `import` in the same file.

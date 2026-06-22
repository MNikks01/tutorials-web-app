# Module 09: Serverless — Lambda & API Gateway — Theory

## What is Lambda?

**AWS Lambda** is compute that runs your code without servers. You write a function, upload it, and AWS runs it on demand. You pay only for execution time (milliseconds).

**Why it exists:** Servers waste money when idle. Lambda charges only when code runs — perfect for spiky, unpredictable workloads.

**When to use Lambda for MERN:**
- Image processing after S3 upload
- Scheduled jobs (cron: send emails, cleanup jobs)
- Webhooks (Stripe, GitHub, etc.)
- Event-driven processing (DynamoDB streams, S3 events)
- REST APIs with variable traffic (via API Gateway)
- Cognito Lambda triggers (Module 06)

**When NOT to use Lambda:**
- Long-running processes (15 min max execution time)
- Apps with persistent state (in-memory cache, sockets)
- High baseline traffic (EC2/ECS is cheaper at constant load)
- Apps requiring cold start < 100ms consistently (Lambda has cold starts)

---

## Lambda Key Concepts

### Cold Starts
When Lambda hasn't been invoked recently, it must initialize a new container. This "cold start" adds 100-500ms latency. Warm containers reuse the same instance (milliseconds).

**Mitigation strategies:**
- Keep Lambda warm with scheduled EventBridge rule (ping every 5 min)
- Use Provisioned Concurrency (pre-warmed — costs money)
- Minimize deployment package size (smaller = faster cold start)
- Use `arm64` architecture (Graviton2 — 20% faster, 20% cheaper)

### Execution Context
Lambda reuses the container between invocations (when warm). Code OUTSIDE the handler function runs once and is reused:

```javascript
// This runs ONCE (cached for warm invocations)
const db = new MongoClient(process.env.MONGODB_URI);
await db.connect();

// This runs on EVERY invocation
exports.handler = async (event) => {
  const users = await db.db('myapp').collection('users').find().toArray();
  return users;
};
```

### Layers
Lambda Layers are shared code packages (like `node_modules`) attached to multiple functions. Reduces deployment size, speeds up deployment.

### Event Sources

| Trigger | Use Case |
|---------|----------|
| API Gateway / ALB | REST API endpoints |
| S3 | Process uploaded files (image resize, virus scan) |
| DynamoDB Streams | React to database changes |
| EventBridge (cron) | Scheduled jobs |
| SQS | Process queued messages |
| SNS | Event fan-out |
| Cognito | Authentication hooks |
| CloudFront | Edge functions (Lambda@Edge) |

---

## API Gateway

**API Gateway** is a fully managed API front door. It routes HTTP requests to Lambda functions, manages auth, rate limiting, and CORS.

**Types:**
- **REST API** — Full-featured, more control, supports caching, request/response transformation
- **HTTP API** — Simpler, cheaper (~70% less), faster. Use for most Lambda APIs.
- **WebSocket API** — Real-time bidirectional (chat apps)

**For MERN developers:** Use HTTP API for most cases (lower cost, simpler).

---

## Express.js on Lambda (Full REST API)

Instead of migrating endpoint by endpoint, you can run your entire Express app on Lambda using `@vendia/serverless-express`:

```javascript
// lambda.js
const serverlessExpress = require('@vendia/serverless-express');
const app = require('./app'); // Your existing Express app

// handler is called on every Lambda invocation
exports.handler = serverlessExpress({ app });
```

This is excellent for: migrating existing Express APIs to serverless, low-traffic APIs (pay per use), development environments.

---

## Cost Comparison: EC2 vs Lambda

| Metric | EC2 t3.small | Lambda |
|--------|-------------|--------|
| Cost | $15.18/month (always) | Pay per invocation |
| 100K requests/month | $15.18 | ~$0.20 |
| 1M requests/month | $15.18 | ~$2.00 |
| 10M requests/month | $15.18 | ~$20.00 |
| 100M requests/month | Multiple EC2 needed | ~$200 |
| Break-even | ~10M requests/month |

**Conclusion:** Lambda is cheaper for < 10M requests/month. EC2 is better for constant high traffic or when you need <50ms response times consistently.

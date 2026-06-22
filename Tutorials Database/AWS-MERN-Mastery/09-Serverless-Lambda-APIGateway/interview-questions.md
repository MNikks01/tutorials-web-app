# Module 09: Serverless Lambda & API Gateway — Interview Questions

## Q1: What is a Lambda cold start and how do you mitigate it?

A cold start occurs when AWS must provision a new execution environment for a Lambda function — download the code, initialize the runtime, and run initialization code outside the handler. This adds 200ms–2000ms to the first invocation after an idle period.

**Mitigation strategies:**
- **Provisioned Concurrency:** Pre-warms N execution environments. Eliminates cold starts entirely for those N slots. Costs ~$0.015/GB-hour.
- **EventBridge warmup:** Schedule a ping every 5 minutes. Free, but doesn't guarantee zero cold starts under burst traffic.
- **Reduce package size:** Smaller zip = faster code download. Use Lambda Layers for shared deps. Target < 10MB unzipped for fastest init.
- **Avoid VPC (when possible):** VPC Lambda has higher cold start (~100-200ms extra) due to ENI attachment.
- **Initialize outside handler:** Move DB clients, SDK clients, and JWT verifiers to module scope — they persist across warm invocations.

## Q2: Why set `context.callbackWaitsForEmptyEventLoop = false`?

By default, Lambda waits for the Node.js event loop to be empty before freezing the execution environment. If your code has a persistent connection (e.g., MongoDB connection with keep-alive), the event loop never empties, and Lambda delays the response or times out.

Setting `context.callbackWaitsForEmptyEventLoop = false` tells Lambda to return the response immediately after the handler resolves, leaving the event loop (and the DB connection) open. On the next warm invocation, that same connection is reused.

## Q3: What's the difference between API Gateway REST API and HTTP API?

**HTTP API (v2):**
- Cheaper: $1/million requests (vs $3.50)
- Lower latency: ~10ms less overhead
- Built-in JWT authorizer (no Lambda authorizer needed)
- Simpler to configure
- Payload format 2.0 (cleaner event structure)
- No request/response transforms, no WAF integration

**REST API (v1):**
- Request/response transformation with mapping templates
- Usage plans and API keys for rate limiting per client
- AWS WAF integration
- Mock integrations for testing
- More configuration options

For MERN backends: HTTP API is almost always the right choice — cheaper, faster, simpler.

## Q4: How does Lambda scaling work? What are concurrency limits?

Lambda scales horizontally — each concurrent request gets its own execution environment. AWS provisions new environments on demand up to your concurrency limit.

- **Account soft limit:** 1,000 concurrent executions per region (requestable increase)
- **Reserved concurrency:** Guarantees N executions for a specific function (and caps it at N)
- **Provisioned concurrency:** Pre-initialized environments that never cold-start

**Burst limit:** Lambda can scale at 3,000 new executions per minute (varies by region). If traffic spikes faster than this, Lambda throttles (returns 429).

For MERN apps with DB connections: 1000 concurrent Lambdas = 1000 DB connections. Use RDS Proxy (for RDS) or Atlas's built-in connection pooling to prevent connection exhaustion.

## Q5: How do you pass configuration to Lambda securely?

**Environment variables:** OK for non-sensitive config (NODE_ENV, AWS_REGION, log level). Visible in plain text in the Lambda console. Encrypted at rest by default with AWS-managed KMS key.

**Secrets Manager (preferred for secrets):** Store DB URIs, API keys, JWT secrets. Retrieve in Lambda with SecretCache (1-hour TTL) — not per-request. AWS charges $0.05/10,000 API calls, so caching is critical.

**SSM Parameter Store:** Free tier for standard parameters. Good for feature flags and non-sensitive config shared across services.

**Never:** Hardcode secrets in Lambda code, environment variables visible to all IAM users, or unencrypted S3 files.

## Q6: What is the Lambda execution model for Node.js?

Lambda runs your handler function inside a managed container. Key facts:
1. **One request at a time per container** — Lambda is not multi-threaded. Concurrent requests get separate containers.
2. **Module scope persists** — Variables declared outside the handler survive for the lifetime of the container (typically minutes to hours).
3. **No guaranteed persistence** — Lambda can terminate a container at any time. Don't store critical state in module scope; use DynamoDB/S3/Redis.
4. **15-minute max timeout** — Lambda is not suitable for long-running jobs. Use ECS/Fargate for those.
5. **512MB /tmp storage** — Available for temporary file processing (e.g., image resize). Cleared between cold starts but may persist across warm invocations.

## Q7: How do you handle errors and retries in Lambda?

**Synchronous invocations (API Gateway):** No automatic retry. Client gets the error response. Use try/catch, return meaningful HTTP status codes.

**Asynchronous invocations (EventBridge, S3 events):** Lambda retries up to 2 times on failure, then sends to Dead Letter Queue (DLQ) — an SQS queue or SNS topic. Configure DLQ to avoid silently dropping failed events.

**SQS triggers:** Lambda retries until message is successfully processed or hits the `maxReceiveCount` and goes to DLQ. Implement idempotency (use message ID as dedup key) because retries will re-invoke your handler.

Best practice: always return proper HTTP status codes from API Gateway Lambda, log errors with context (request ID, user ID), and set up CloudWatch alarms on Lambda errors and throttles.

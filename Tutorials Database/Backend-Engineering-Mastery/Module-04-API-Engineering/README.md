# Module 04 — API Engineering

> Prerequisite context: Module 03 (HTTP & Web). This module assumes you understand HTTP methods, status codes, headers, and statelessness.

---

## 1. Theory

### 1.1 Definition

An **API (Application Programming Interface)** is a contract that lets two pieces of software communicate without either needing to know the other's internal implementation. **API Engineering** is the discipline of designing, building, versioning, securing, documenting, and operating these contracts so they remain stable, predictable, and scalable as both the API and its consumers evolve.

### 1.2 History

- **Pre-web RPC (1980s–90s):** CORBA, DCOM, Java RMI — tightly coupled, language/platform-specific.
- **SOAP/XML-RPC (late 1990s–2000s):** XML-based, verbose, heavy tooling — interoperable but cumbersome.
- **REST (2000, Roy Fielding's dissertation):** Reframed APIs around HTTP's existing semantics (methods, status codes, URIs as resources). Became the dominant style because it reused infrastructure the web already had (caching, proxies, browsers).
- **JSON over REST (2010s):** JSON replaced XML as the dominant payload format — lighter, native to JavaScript.
- **GraphQL (2015, Facebook):** Addressed REST's over-fetching/under-fetching for complex, nested data needs of mobile/SPA clients.
- **gRPC (2016, Google, open-sourced):** Brought high-performance, strongly-typed RPC (via Protocol Buffers + HTTP/2) to internal service-to-service communication, especially in microservices.
- **2020s–2026:** REST remains the default for public APIs; GraphQL for client-flexible data layers (especially BFFs); gRPC for internal microservice meshes; WebSockets/SSE for real-time. API Gateways and OpenAPI-driven tooling (codegen, contract testing) are now standard.

### 1.3 Purpose — Why APIs Exist as a Discipline (not just "endpoints")

- **Decoupling:** Frontend and backend teams (or different services) can evolve independently as long as the contract holds.
- **Reusability:** One backend can serve web, mobile, and third-party integrations.
- **Abstraction:** Consumers don't need to know if data comes from Postgres, Mongo, a cache, or three microservices stitched together.
- **Governance:** A well-designed API is also a *boundary* — it's where you enforce validation, auth, rate limits, and versioning policy.

### 1.4 Internal Architecture — What Happens Inside "an API"

A production API is rarely "a function that returns JSON." It's a pipeline:

```
Client → API Gateway → [Auth] → [Rate Limit] → [Validation] → [Routing]
       → Controller → Service Layer → Repository/Data Layer → DB/Cache/Other Services
       → Response Shaping → [Serialization] → Client
```

Each stage exists to solve a specific problem (see Visual Explanations below for the full request lifecycle).

### 1.5 Real-World Usage

- **Stripe's API** is the industry gold standard for REST API design: consistent resource naming, idempotency keys, detailed error objects, exhaustive docs, versioned via date-based headers.
- **GitHub's API** offers both REST and GraphQL versions of the same data, letting consumers choose.
- **Netflix** uses GraphQL-like BFFs (via Falcor/GraphQL) to let each device (TV, mobile, web) request exactly the shape of data it needs.
- **Internal microservice meshes** (Uber, Google) use gRPC for low-latency service-to-service calls, REST/GraphQL only at the edge.

---

## 2. Visual Explanations

### 2.1 Request Lifecycle (REST API, production setup)

```
┌─────────┐      ┌───────────────┐      ┌─────────────────────────────────────┐
│ Client  │ ───▶ │  CDN / Edge   │ ───▶ │              API Gateway              │
│(browser,│      │ (static, edge │      │  - TLS termination                    │
│ mobile) │      │  cache)       │      │  - Authentication (JWT/OAuth)         │
└─────────┘      └───────────────┘      │  - Rate limiting                      │
                                          │  - Request routing                    │
                                          └───────────────┬────────────────────────┘
                                                          │
                                          ┌───────────────▼────────────────────────┐
                                          │           Application Server            │
                                          │  Middleware chain:                      │
                                          │   1. Logging / Correlation ID           │
                                          │   2. Body parsing                       │
                                          │   3. Authorization (RBAC check)         │
                                          │   4. Input validation (schema)          │
                                          │   5. Controller -> Service -> Repo      │
                                          └───────────────┬────────────────────────┘
                                                          │
                              ┌───────────────────────────┼───────────────────────────┐
                              ▼                           ▼                           ▼
                       ┌─────────────┐            ┌─────────────┐            ┌─────────────┐
                       │   Cache     │            │  Database   │            │ Other APIs/ │
                       │  (Redis)    │            │ (Postgres/  │            │ Microservices│
                       │             │            │  Mongo)     │            │             │
                       └─────────────┘            └─────────────┘            └─────────────┘
                                                          │
                                          ┌───────────────▼────────────────────────┐
                                          │   Response shaping + serialization      │
                                          │   (status code, headers, JSON body)     │
                                          └───────────────┬────────────────────────┘
                                                          ▼
                                                      Client
```

### 2.2 Sequence Diagram — Idempotent POST with Idempotency Key

```
Client                  API                     DB
  |  POST /payments        |                       |
  |  Idempotency-Key: K1    |                       |
  |------------------------>|                       |
  |                          | check K1 in idempotency table
  |                          |---------------------->|
  |                          |  not found            |
  |                          |<----------------------|
  |                          | run payment logic     |
  |                          | store result under K1 |
  |                          |---------------------->|
  |  201 Created (result)    |                       |
  |<-------------------------|                       |
  |                          |                       |
  |  (network blip, client retries same request)     |
  |  POST /payments          |                       |
  |  Idempotency-Key: K1     |                       |
  |------------------------->|                       |
  |                           | check K1 in DB        |
  |                           |----------------------->|
  |                           |  found -> return same result (no double charge)
  |                           |<-----------------------|
  |  201 Created (same result)|                       |
  |<--------------------------|                       |
```

### 2.3 Pagination Data Flow

```
Offset-based:                          Cursor-based:
GET /items?page=2&limit=20             GET /items?after=eyJpZCI6MTIzfQ&limit=20

  page 1: rows 1-20                       cursor points to last seen row's sort key
  page 2: rows 21-40  <- breaks if rows   next page starts strictly after that key
          inserted/deleted between calls  -> stable even with concurrent writes
```

---

## 3. Code Examples

All examples use **Node.js (22/24 LTS) + TypeScript + Express 5**. Validation via **Zod**. DB examples use **PostgreSQL (pg)** and **MongoDB (Mongoose)** where relevant, and **Redis** for idempotency/rate limiting. (Express 5, stable since Jan 2025, changes a few things vs Express 4: `req.query` is read-only, path-route matching is stricter, and rejected promises in async handlers propagate to the error middleware — relevant to the centralized error handler below.)

### 3.1 Beginner — A Basic REST Endpoint

```typescript
// app.ts
import express, { Request, Response } from "express";

const app = express();
app.use(express.json()); // parse JSON request bodies

// In-memory "database" for illustration only — never do this in production
const users: { id: number; name: string; email: string }[] = [];
let nextId = 1;

// GET /users - list all users
app.get("/users", (req: Request, res: Response) => {
  res.status(200).json({ data: users });
});

// POST /users - create a user
app.post("/users", (req: Request, res: Response) => {
  const { name, email } = req.body;

  // Naive validation - Module 3 covers why this is insufficient
  if (!name || !email) {
    return res.status(400).json({ error: "name and email are required" });
  }

  const user = { id: nextId++, name, email };
  users.push(user);

  // 201 Created is the correct status for successful resource creation
  res.status(201).json({ data: user });
});

app.listen(3000, () => console.log("Listening on port 3000"));
```

**Line-by-line explanation:**
- `express.json()` is middleware that parses `Content-Type: application/json` bodies into `req.body`. Without it, `req.body` is `undefined`.
- `GET /users` returns `200 OK` with a `data` envelope — wrapping responses in `{ data: ... }` (or `{ data, meta, errors }`) is a convention that lets you add metadata (pagination, etc.) later without breaking clients.
- `POST /users` returns `201 Created`, not `200`, signaling a new resource was created — many clients and API linters check for this.
- This example is "beginner" because: no real validation, no DB, no auth, no error handling for malformed JSON, no pagination.

### 3.2 Intermediate — Validation, Error Handling, Pagination, PostgreSQL

```typescript
// schemas/user.schema.ts
import { z } from "zod";

export const createUserSchema = z.object({
  name: z.string().min(1).max(100),
  email: z.string().email(),
});

export const listUsersQuerySchema = z.object({
  limit: z.coerce.number().int().min(1).max(100).default(20),
  cursor: z.string().optional(), // base64-encoded last-seen id
});
```

```typescript
// middleware/validate.ts
import { Request, Response, NextFunction } from "express";
import { ZodSchema } from "zod";

// Generic validation middleware factory - reusable across all routes
export const validateBody = (schema: ZodSchema) =>
  (req: Request, res: Response, next: NextFunction) => {
    const result = schema.safeParse(req.body);
    if (!result.success) {
      // 422 Unprocessable Entity: syntactically valid JSON, semantically invalid
      return res.status(422).json({
        error: "VALIDATION_ERROR",
        details: result.error.flatten(),
      });
    }
    req.body = result.data; // replace with parsed/coerced data
    next();
  };
```

```typescript
// routes/users.routes.ts
import { Router } from "express";
import { Pool } from "pg";
import { createUserSchema, listUsersQuerySchema } from "../schemas/user.schema";
import { validateBody } from "../middleware/validate";

const router = Router();
const pool = new Pool({ connectionString: process.env.DATABASE_URL });

// POST /users
router.post("/users", validateBody(createUserSchema), async (req, res, next) => {
  try {
    const { name, email } = req.body;
    const result = await pool.query(
      `INSERT INTO users (name, email) VALUES ($1, $2) RETURNING id, name, email, created_at`,
      [name, email] // parameterized query - prevents SQL injection (Module 11)
    );
    res.status(201).json({ data: result.rows[0] });
  } catch (err: any) {
    // Postgres unique_violation error code
    if (err.code === "23505") {
      return res.status(409).json({ error: "EMAIL_ALREADY_EXISTS" });
    }
    next(err); // delegate to centralized error handler
  }
});

// GET /users?limit=20&cursor=<base64 id>
router.get("/users", async (req, res, next) => {
  try {
    const parsed = listUsersQuerySchema.safeParse(req.query);
    if (!parsed.success) {
      return res.status(422).json({ error: "VALIDATION_ERROR", details: parsed.error.flatten() });
    }
    const { limit, cursor } = parsed.data;

    // Decode cursor (the last seen id) - cursor pagination is stable under concurrent writes
    const lastId = cursor ? Number(Buffer.from(cursor, "base64").toString("utf-8")) : 0;

    const result = await pool.query(
      `SELECT id, name, email, created_at FROM users
       WHERE id > $1
       ORDER BY id ASC
       LIMIT $2`,
      [lastId, limit]
    );

    const nextCursor = result.rows.length === limit
      ? Buffer.from(String(result.rows[result.rows.length - 1].id)).toString("base64")
      : null;

    res.status(200).json({
      data: result.rows,
      meta: { nextCursor, count: result.rows.length },
    });
  } catch (err) {
    next(err);
  }
});

export default router;
```

```typescript
// middleware/errorHandler.ts
import { Request, Response, NextFunction } from "express";

// Centralized error handler - must be registered LAST with app.use()
export function errorHandler(err: any, req: Request, res: Response, next: NextFunction) {
  console.error({ message: err.message, stack: err.stack, path: req.path });

  // Never leak stack traces or internal details to clients in production
  const status = err.status || 500;
  const message = status === 500 ? "Internal Server Error" : err.message;

  res.status(status).json({ error: message });
}
```

**Why this is "intermediate":**
- Validation is schema-driven (Zod) and reusable — not scattered `if` checks.
- Parameterized SQL queries prevent SQL injection.
- Cursor-based pagination avoids the "page 2 skips/duplicates rows" problem of offset pagination under writes.
- A centralized error handler avoids leaking stack traces and standardizes error shape.
- Proper status codes: `409 Conflict` for duplicate email, `422` for validation errors.

### 3.3 Advanced — Idempotency Keys, Rate Limiting, OpenAPI

```typescript
// middleware/idempotency.ts
import { Request, Response, NextFunction } from "express";
import { createHash } from "crypto";
import Redis from "ioredis";

const redis = new Redis(process.env.REDIS_URL!);

const PROCESSING_TTL = 60;       // short lock: a crashed/throwing handler self-heals in 60s
const RESULT_TTL = 86400;        // completed results are replayable for 24h

// Ensures POST/PATCH requests with the same Idempotency-Key return the same result
// instead of re-executing side effects (critical for payments, order creation, etc.)
//
// CORRECTNESS NOTES (this is the production-safe shape; a naive version has two bugs):
//   1. The "processing" lock MUST have a short TTL. If you lock for 24h and the handler
//      then throws, every retry is rejected for a full day. We use 60s + explicit cleanup.
//   2. The result must be captured on 'finish' (fires for ALL responses, incl. errors and
//      non-JSON), not only by patching res.json (which misses thrown errors).
export async function idempotency(req: Request, res: Response, next: NextFunction) {
  const key = req.header("Idempotency-Key");
  if (!key) return next(); // optional header - only enforced if client sends it

  const redisKey = `idem:${req.method}:${req.path}:${key}`;
  // Fingerprint the request so reusing a key with a DIFFERENT body is rejected (Stripe does this)
  const fingerprint = createHash("sha256").update(JSON.stringify(req.body ?? {})).digest("hex");

  // Atomically acquire a short-lived processing lock that also stores the fingerprint.
  const acquired = await redis.set(
    redisKey,
    JSON.stringify({ state: "processing", fingerprint }),
    "EX", PROCESSING_TTL, "NX"
  );

  if (!acquired) {
    const existing = JSON.parse((await redis.get(redisKey)) || "{}");

    if (existing.fingerprint && existing.fingerprint !== fingerprint) {
      // Same key, different payload = client bug. 422 prevents a silent wrong replay.
      return res.status(422).json({ error: "IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_BODY" });
    }
    if (existing.state === "done") {
      return res.status(existing.status).json(existing.body);
    }
    // Still processing concurrently - tell client to retry shortly.
    return res.status(409).json({ error: "REQUEST_IN_PROGRESS" });
  }

  // Capture the final response for replay. 'finish' fires for success, errors, and non-JSON.
  let capturedBody: any;
  const originalJson = res.json.bind(res);
  res.json = (body: any) => { capturedBody = body; return originalJson(body); };

  res.on("finish", async () => {
    if (res.statusCode >= 200 && res.statusCode < 500) {
      // Persist a replayable result (client errors are deterministic too; 5xx are NOT cached).
      await redis.set(
        redisKey,
        JSON.stringify({ state: "done", status: res.statusCode, body: capturedBody, fingerprint }),
        "EX", RESULT_TTL
      );
    } else {
      // Transient server failure: release the lock so the client can genuinely retry.
      await redis.del(redisKey);
    }
  });

  next();
}
```

```typescript
// middleware/rateLimiter.ts
import { Request, Response, NextFunction } from "express";
import Redis from "ioredis";

const redis = new Redis(process.env.REDIS_URL!);

// TOKEN-BUCKET rate limiter, evaluated atomically in a single Lua script.
//
// Why not a "fixed window" (INCR on a time-bucketed key)? A fixed window allows up to
// 2x the limit across a boundary: a client can send `max` requests at 0:59 and `max`
// more at 1:00. A token bucket smooths this: tokens refill continuously at a fixed rate
// and bursts are bounded by the bucket capacity. (See Module 09 for the algorithm family:
// fixed window, sliding-window log, sliding-window counter, token bucket, leaky bucket.)
const TOKEN_BUCKET_LUA = `
local key       = KEYS[1]
local capacity  = tonumber(ARGV[1])   -- max burst
local refill    = tonumber(ARGV[2])   -- tokens added per second
local now       = tonumber(ARGV[3])   -- current time (seconds, fractional)
local requested = tonumber(ARGV[4])   -- tokens this request costs (usually 1)

local bucket = redis.call("HMGET", key, "tokens", "ts")
local tokens = tonumber(bucket[1])
local ts     = tonumber(bucket[2])
if tokens == nil then tokens = capacity; ts = now end

-- Refill based on elapsed time, capped at capacity.
local elapsed = math.max(0, now - ts)
tokens = math.min(capacity, tokens + elapsed * refill)

local allowed = 0
if tokens >= requested then
  allowed = 1
  tokens = tokens - requested
end

redis.call("HMSET", key, "tokens", tokens, "ts", now)
-- Expire idle buckets so they don't accumulate forever.
redis.call("EXPIRE", key, math.ceil(capacity / refill) + 1)
return { allowed, math.floor(tokens) }
`;

export function rateLimit(capacity: number, refillPerSecond: number) {
  return async (req: Request, res: Response, next: NextFunction) => {
    // Rate limit by API key (fair across tenants), falling back to IP for anonymous traffic.
    const id = req.header("X-API-Key") || req.ip;
    const redisKey = `ratelimit:${id}`;
    const now = Date.now() / 1000;

    const [allowed, remaining] = (await redis.eval(
      TOKEN_BUCKET_LUA, 1, redisKey, capacity, refillPerSecond, now, 1
    )) as [number, number];

    res.setHeader("X-RateLimit-Limit", capacity);
    res.setHeader("X-RateLimit-Remaining", Math.max(0, remaining));

    if (!allowed) {
      res.setHeader("Retry-After", Math.ceil(1 / refillPerSecond));
      // 429 Too Many Requests is the correct status code
      return res.status(429).json({ error: "RATE_LIMIT_EXCEEDED" });
    }
    next();
  };
}
```

```yaml
# openapi.yaml (excerpt) - the contract clients and codegen tools rely on
openapi: 3.0.3
info:
  title: Users API
  version: "1.2.0"
paths:
  /users:
    get:
      summary: List users (cursor-paginated)
      parameters:
        - name: limit
          in: query
          schema: { type: integer, minimum: 1, maximum: 100, default: 20 }
        - name: cursor
          in: query
          schema: { type: string }
      responses:
        "200":
          description: A page of users
          content:
            application/json:
              schema:
                type: object
                properties:
                  data:
                    type: array
                    items: { $ref: "#/components/schemas/User" }
                  meta:
                    type: object
                    properties:
                      nextCursor: { type: string, nullable: true }
    post:
      summary: Create a user
      requestBody:
        required: true
        content:
          application/json:
            schema: { $ref: "#/components/schemas/CreateUserInput" }
      responses:
        "201": { description: Created }
        "409": { description: Email already exists }
        "422": { description: Validation error }
components:
  schemas:
    User:
      type: object
      properties:
        id: { type: integer }
        name: { type: string }
        email: { type: string, format: email }
    CreateUserInput:
      type: object
      required: [name, email]
      properties:
        name: { type: string }
        email: { type: string, format: email }
```

### 3.4 Production — Versioning, Layered Architecture, GraphQL Resolver, gRPC Sketch

```typescript
// v1 and v2 coexisting - additive versioning strategy
// routes/index.ts
import { Router } from "express";
import usersV1 from "./v1/users.routes";
import usersV2 from "./v2/users.routes"; // v2 adds "phone" field, deprecates "name" split

const router = Router();
router.use("/v1/users", usersV1);
router.use("/v2/users", usersV2);

// Deprecation header convention (RFC 8594 style)
router.use("/v1", (req, res, next) => {
  res.setHeader("Deprecation", "true");
  res.setHeader("Sunset", "Wed, 31 Dec 2026 23:59:59 GMT");
  res.setHeader("Link", '</v2/users>; rel="successor-version"');
  next();
});

export default router;
```

```typescript
// services/user.service.ts - layered architecture: controller never touches DB directly
import { UserRepository } from "../repositories/user.repository";

export class UserService {
  constructor(private repo: UserRepository) {}

  async createUser(input: { name: string; email: string }) {
    // business rules live here - e.g., enforce normalization, emit domain events
    const normalizedEmail = input.email.trim().toLowerCase();
    const user = await this.repo.create({ ...input, email: normalizedEmail });

    // In a production system: publish "user.created" event to Kafka/SQS (Module 14)
    return user;
  }
}
```

```graphql
# schema.graphql - GraphQL alternative to the same resource
type User {
  id: ID!
  name: String!
  email: String!
}

type Query {
  users(limit: Int = 20, after: String): UserConnection!
}

type UserConnection {
  edges: [UserEdge!]!
  pageInfo: PageInfo!
}

type UserEdge {
  cursor: String!
  node: User!
}

type PageInfo {
  endCursor: String
  hasNextPage: Boolean!
}
```

```typescript
// resolvers/user.resolver.ts - avoiding the N+1 problem with DataLoader
import DataLoader from "dataloader";
import { UserRepository } from "../repositories/user.repository";

const repo = new UserRepository();

// Batches many individual "get order's user" calls into one SQL query
export const userLoader = new DataLoader<number, any>(async (userIds) => {
  const users = await repo.findByIds(userIds as number[]);
  const byId = new Map(users.map((u) => [u.id, u]));
  return userIds.map((id) => byId.get(id) ?? null);
});

export const resolvers = {
  Query: {
    users: async (_: unknown, args: { limit: number; after?: string }) => {
      return repo.findPageCursor(args.limit, args.after);
    },
  },
  Order: {
    // Without DataLoader: N orders -> N queries for users. With it: 1 batched query.
    user: (order: { userId: number }) => userLoader.load(order.userId),
  },
};
```

```protobuf
// user.proto - gRPC contract for internal service-to-service calls
syntax = "proto3";

service UserService {
  rpc GetUser (GetUserRequest) returns (User);
  rpc ListUsers (ListUsersRequest) returns (ListUsersResponse);
}

message GetUserRequest { int64 id = 1; }
message User {
  int64 id = 1;
  string name = 2;
  string email = 3;
}
message ListUsersRequest { int32 limit = 1; string cursor = 2; }
message ListUsersResponse { repeated User users = 1; string next_cursor = 2; }
```

```dockerfile
# Dockerfile - production container for the API
# Use a supported LTS: Node 22 (Maintenance) or 24 (Active). Node 20 reached EOL on 2026-04-30.
FROM node:22-alpine AS builder
WORKDIR /app
COPY package*.json ./
RUN npm ci
COPY . .
RUN npm run build

FROM node:22-alpine
WORKDIR /app
ENV NODE_ENV=production
COPY --from=builder /app/dist ./dist
COPY --from=builder /app/node_modules ./node_modules
COPY package*.json ./
EXPOSE 3000
# Run as non-root user - security best practice (Module 11)
USER node
CMD ["node", "dist/server.js"]
```

---

## 4. Production Notes

### Performance
- **N+1 queries** are the most common API performance bug — use DataLoader (GraphQL) or explicit joins/`IN` queries (REST) to batch.
- **Response compression** (`gzip`/`brotli`) for large JSON payloads — but be aware of CPU cost vs. bandwidth savings tradeoff.
- **Connection pooling** to databases (Module 19) — never create a new DB connection per request.
- Cursor-based pagination scales; offset-based pagination degrades (`OFFSET 1000000` still scans 1M rows in many DBs).

### Reliability
- **Idempotency keys** for all non-idempotent mutating endpoints that might be retried (payments, order creation).
- **Timeouts** on every downstream call (DB, other services) — an API with no timeouts will eventually hang all its worker threads/connections on one slow dependency.
- **Circuit breakers** (Module 17) for calls to other services so one failing dependency doesn't cascade.

### Security
- Validate **all** input (body, query, params, headers) — never trust client data.
- Centralize authentication/authorization in middleware, not scattered per-route checks.
- Rate limit by API key/user, not just IP (IPs are shared behind NAT/corporate proxies).
- Never expose stack traces, DB errors, or internal IDs that leak implementation details in error responses.

### Cost
- API Gateway request-based pricing (AWS API Gateway, etc.) means chatty APIs (many small requests) cost more — GraphQL/BFF aggregation can reduce request count for mobile clients on metered connections.
- Pagination limits prevent a single request from generating enormous DB/compute cost.

### Monitoring
- Track **p50/p95/p99 latency per endpoint**, not just averages — averages hide tail latency that affects real users.
- Track error rates by status code class (4xx vs 5xx) — a spike in 4xx often means a client bug or breaking change; 5xx means your system.
- Log every request with a **correlation ID** for tracing across services (Module 18).

---

## 5. Interview Questions

**Junior**
1. What's the difference between `PUT` and `PATCH`?
2. What status code should you return when a resource is created? When it's not found? When validation fails?
3. Why do we use `express.json()` middleware?

**Mid-Level**
4. Explain the difference between authentication and authorization in an API context.
5. Design the request/response shape for a paginated list endpoint. Why cursor over offset?
6. How would you prevent a duplicate "create order" request from creating two orders?

**Senior**
7. How would you version a public API used by thousands of third-party integrations, knowing you can never force everyone to upgrade at once?
8. Compare REST, GraphQL, and gRPC — when would you choose each for a given system?
9. Walk through everything that happens between a client sending a request and your Express handler receiving `req.body`, including failure points.
10. How do you design rate limiting that's fair across tenants of very different sizes (a startup vs. an enterprise customer on the same API)?

**Staff**
11. You're introducing a breaking change to a core API used by 50 internal services and 200 external partners. Design the migration strategy, including timelines, tooling, and how you'd detect who's still on the old version.
12. Design an API gateway layer for a company moving from a monolith to microservices — what cross-cutting concerns move into the gateway vs. stay in services?
13. How would you design an API platform (not just an API) — contract testing, SDK generation, deprecation policy, and developer experience — for an org with 100+ internal API producers?

---

## 6. Common Mistakes

| Mistake | Why it happens | Impact | Prevention |
|---|---|---|---|
| Using `200 OK` for everything (including errors) | Easiest path; client just checks a `success` field | Breaks HTTP semantics, caching, monitoring (5xx alerts never fire), client libraries that rely on status codes | Use correct status codes; reserve body-level error fields for *details*, not the primary signal |
| No input validation beyond "is it present" | Validation feels like boilerplate | Bad data reaches the DB, crashes, or security holes (injection, oversized payloads) | Schema validation (Zod/Joi) at the API boundary, applied via middleware |
| Offset pagination on large, frequently-written tables | Simplest to implement, works fine in dev with small data | Skipped/duplicated rows in production, `OFFSET` performance degrades linearly | Cursor-based pagination using indexed sort keys |
| No API versioning strategy until the first breaking change is needed | "We'll figure it out later" | Forced to either break all clients or maintain duplicated logic ad hoc under time pressure | Decide versioning strategy (URI vs header) before the first external consumer; design with additive changes preferred |
| Synchronous calls to slow external services with no timeout | Works fine when the dependency is healthy | One slow dependency exhausts the connection pool / worker threads, taking down the whole API | Always set timeouts; use circuit breakers for repeated failures |
| Leaking internal errors (stack traces, DB messages) to clients | Default error handler behavior in dev mode left enabled | Information disclosure — attackers learn your stack, schema, file paths | Centralized error handler that maps internal errors to safe, generic client-facing messages |

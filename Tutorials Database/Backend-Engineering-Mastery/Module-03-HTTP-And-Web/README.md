# Module 03 — HTTP and Web Fundamentals

> The protocol your APIs speak. A MERN developer uses HTTP daily but often hazily — this module makes the semantics precise: methods and their guarantees, the full status-code map, headers, cookies vs sessions vs JWT, caching headers, and the browser security model (CORS/CSRF). It is the direct prerequisite for Module 04 (API Engineering).

---

## 1. Theory

### 1.1 Request/Response Anatomy

An HTTP message is a start line + headers + optional body. Request: `METHOD path HTTP/1.1`, headers, body. Response: `HTTP/1.1 status reason`, headers, body. Statelessness is the defining property — each request is independent; any "memory" (sessions) is layered on top via cookies/tokens.

### 1.2 Methods, Safety, Idempotency

- **Safe** = no side effects (GET, HEAD, OPTIONS). **Idempotent** = repeating yields the same effect (GET, PUT, DELETE, HEAD — and POST only with an idempotency key).
- `GET` read · `POST` create/non-idempotent action · `PUT` full replace (idempotent) · `PATCH` partial update · `DELETE` remove · `HEAD` headers only · `OPTIONS` capabilities/preflight.
- A `GET` with side effects is a bug (breaks caching, prefetching, and crawler safety).

### 1.3 Status Codes (the map that drives clients, caches, and alerts)

- **2xx:** 200 OK, 201 Created (with `Location`), 202 Accepted (async), 204 No Content.
- **3xx:** 301 permanent (cacheable), 302/307 temporary, 304 Not Modified (conditional GET).
- **4xx (client):** 400 malformed, 401 unauthenticated, 403 unauthorized, 404 not found, 405 method, 409 conflict, 422 validation, 429 rate-limited.
- **5xx (server):** 500 generic, 502 bad gateway, 503 unavailable, 504 gateway timeout.
- Why it matters: monitoring alerts fire on 5xx, caches key off 2xx/3xx, and client libraries branch on the class. "200 for everything" breaks all three (Module 04).

### 1.4 State: Cookies, Sessions, JWT

- **Cookie:** small data the browser stores and resends. Critical flags: `HttpOnly` (no JS access → XSS-resistant), `Secure` (HTTPS only), `SameSite` (CSRF defense), `Max-Age`.
- **Session:** server-side state keyed by a cookie session ID (stored in Redis/DB). Easy to revoke; requires a lookup per request.
- **JWT:** signed, self-contained token carrying claims (`sub`, `exp`, `iss`, `aud`). Stateless (no server lookup) but harder to revoke — handled via short expiry + refresh rotation (Module 11). **Store JWTs in `HttpOnly` cookies, not `localStorage`** (XSS exposure).

### 1.5 Caching Headers

`Cache-Control` (`max-age`, `no-cache`, `no-store`, `private`/`public`), `ETag` + `If-None-Match`, `Last-Modified` + `If-Modified-Since`. A conditional GET returns **304** (no body) when the client's copy is current — saving bandwidth and origin load (Module 09).

### 1.6 Browser Security Model

- **CORS:** the browser blocks cross-origin reads unless the server opts in via `Access-Control-Allow-*`. "Simple" requests go directly; others trigger a **preflight** `OPTIONS`. Note: `Access-Control-Allow-Origin: *` with credentials is rejected by browsers — a common confusing misconfig.
- **CSRF:** an attacker tricks a logged-in browser into making an authenticated request. Defenses: `SameSite` cookies (primary) + CSRF tokens for state-changing requests.

---

## 2. Visual Explanations

### 2.1 Status Code Decision Tree

```
Did the request succeed?
 ├─ yes → created a resource? → 201 (+Location)  | nothing to return? → 204 | else 200
 └─ no  → client's fault?
          ├─ not authenticated? → 401   not allowed? → 403   not found? → 404
          ├─ malformed JSON? → 400      valid JSON, bad data? → 422
          ├─ conflict (dup)? → 409      too many requests? → 429
          └─ server's fault? → 500 (your bug) | 502/503/504 (upstream/overload/timeout)
```

### 2.2 Cookie/Session vs Conditional GET

```
Login:   POST /login → Set-Cookie: sid=...; HttpOnly; Secure; SameSite=Lax
Next req: Cookie: sid=... → server looks up session → authorized

Conditional GET:  GET /img  → 200 + ETag: "abc"
                  GET /img  If-None-Match: "abc" → 304 Not Modified (no body resent)
```

---

## 3. Code Examples

### 3.1 Beginner — Correct Status Codes per Scenario

```typescript
app.post("/users", (req, res) => {
  if (!req.body?.email) return res.status(400).json({ error: "malformed" });
  if (exists(req.body.email)) return res.status(409).json({ error: "EMAIL_TAKEN" });
  const user = create(req.body);
  res.status(201).location(`/users/${user.id}`).json({ data: user }); // 201 + Location
});
app.get("/users/:id", (req, res) => {
  const u = find(req.params.id);
  return u ? res.json({ data: u }) : res.status(404).json({ error: "NOT_FOUND" });
});
```

### 3.2 Intermediate — Session Auth With Redis Store

```typescript
import session from "express-session";
import { RedisStore } from "connect-redis";
import Redis from "ioredis";

app.use(session({
  store: new RedisStore({ client: new Redis(process.env.REDIS_URL!) }),
  secret: process.env.SESSION_SECRET!,
  resave: false, saveUninitialized: false,
  cookie: { httpOnly: true, secure: true, sameSite: "lax", maxAge: 86_400_000 }, // hardened flags
}));
// Sessions are trivially revocable: delete the key in Redis → user is logged out everywhere.
```

### 3.3 Advanced — JWT Access + Refresh Rotation Middleware

```typescript
import jwt from "jsonwebtoken";
// Short-lived access token verified statelessly on every request (no DB hit).
export function requireAuth(req, res, next) {
  const token = req.cookies?.access_token; // HttpOnly cookie, NOT localStorage
  if (!token) return res.status(401).json({ error: "NO_TOKEN" });
  try {
    req.user = jwt.verify(token, process.env.JWT_PUBLIC_KEY!, {
      algorithms: ["RS256"], issuer: "auth.example.com", audience: "api", // pin all (Module 11)
    });
    next();
  } catch {
    return res.status(401).json({ error: "INVALID_TOKEN" }); // client uses refresh token to renew
  }
}
```

### 3.4 Production — Full Hardened Middleware Stack (CORS, helmet, ETag, rate limit)

```typescript
import express from "express";
import helmet from "helmet";
import cors from "cors";
import rateLimit from "express-rate-limit";
import crypto from "crypto";

const app = express();
app.use(helmet());                                  // security headers (CSP, HSTS, ...)
app.use(cors({
  origin: ["https://app.example.com"],              // explicit allow-list, NOT "*"
  credentials: true,                                // cookies allowed only with explicit origins
}));
app.use(rateLimit({ windowMs: 60_000, limit: 100, standardHeaders: true })); // 429 on abuse
app.use(express.json({ limit: "100kb" }));

// Conditional GET with ETag: clients revalidate cheaply, getting 304 when unchanged.
app.get("/config", (req, res) => {
  const body = JSON.stringify(getConfig());
  const etag = `"${crypto.createHash("sha1").update(body).digest("base64")}"`;
  res.setHeader("ETag", etag);
  res.setHeader("Cache-Control", "private, max-age=60");
  if (req.headers["if-none-match"] === etag) return res.status(304).end(); // no body resent
  res.type("json").send(body);
});
```

---

## 4. Production Notes

### Performance
- Proper `Cache-Control` + ETags cut origin load and bandwidth dramatically for read-heavy endpoints; compression (gzip/brotli) for large JSON (mind CPU cost — Module 04).

### Reliability
- If sessions live in Redis, Redis is now a hard dependency — define behavior when it's down (fail closed for auth; Module 09 graceful degradation).

### Security
- Cookie flags (`HttpOnly`, `Secure`, `SameSite`) and a strict CORS allow-list are the cheapest, highest-impact web defenses. Never `Allow-Origin: *` with credentials. JWTs in `HttpOnly` cookies, never `localStorage` (Module 11).

### Cost
- Bandwidth from missing cache headers is a silent cost; 304s and CDN caching are free wins.

### Monitoring
- Dashboard 4xx vs 5xx rates separately (a 4xx spike = client/breaking-change; 5xx = your system) and cache hit ratio via `X-Cache` (Module 18).

---

## 5. Interview Questions

**Junior** — Difference between 401 and 403? · What does idempotent mean; is POST idempotent? · `PUT` vs `PATCH`?

**Mid-Level** — Explain JWT auth end to end, including refresh tokens and revocation. · How does a conditional GET / ETag save bandwidth?

**Senior** — Design an HTTP caching strategy for a public content API. · Explain CORS preflight and a common misconfiguration you've debugged.

**Staff** — Roll out `SameSite=Strict` cookies across a multi-subdomain product without breaking cross-subdomain flows. · Choose session vs JWT for a new multi-client platform and justify revocation strategy.

---

## 6. Common Mistakes

| Mistake | Why it happens | Impact | Prevention |
|---|---|---|---|
| 200 for everything (incl. errors) | Client just checks a body flag | Breaks caching, monitoring (no 5xx alerts), client libs | Use correct status codes |
| JWT in `localStorage` | Easy to access from JS | XSS can steal the token | `HttpOnly` cookies |
| `Allow-Origin: *` with credentials | Copy-pasted CORS config | Browser rejects it; confusing failures (or, if forced, a security hole) | Explicit origin allow-list |
| No `Cache-Control` at all | Not considered | Inconsistent caching, wasted bandwidth | Set explicit cache policy + ETags |
| Missing `SameSite`/CSRF defense | Defaults vary | CSRF on state-changing endpoints | `SameSite=Lax/Strict` + CSRF tokens |
| Session store as silent hard dep | Works in dev | Redis down → auth fails opaquely | Define fail-closed behavior + monitor |

# Module 10 — Authentication & Authorization

> Builds on Module 03 (JWT/cookies/sessions) and feeds Module 11 (Security). AuthN answers *who are you*; AuthZ answers *what may you do*. Rolling your own here is the research report's #5 recurring production mistake — this module shows the correct, modern primitives: sessions vs JWT, OAuth2/OIDC, RBAC/ABAC, MFA, API keys, and service-to-service auth, with code.

---

## 1. Theory

### 1.1 AuthN vs AuthZ

- **Authentication (AuthN):** verify identity (password + MFA, OAuth/OIDC, passkeys).
- **Authorization (AuthZ):** verify permissions for *this* action on *this* resource. The most common bug is checking AuthN but not per-object AuthZ → **IDOR** (Module 11).

### 1.2 Sessions vs JWT (the core tradeoff)

- **Server-side sessions:** a random session ID in an `HttpOnly` cookie; state in Redis/DB. **Trivially revocable** (delete the key); requires a lookup per request. Best default for first-party web apps.
- **JWT (stateless):** signed token carrying claims; no per-request lookup, scales across services. **Hard to revoke** → keep access tokens short-lived (5–15 min) + refresh-token rotation with reuse detection (Module 11). Best for APIs / service-to-service / multi-service auth.
- Rule of thumb: sessions for a single web app; JWT/opaque-access-tokens when many services must validate identity without a shared session store.

### 1.3 OAuth2 & OIDC

- **OAuth2** is *delegated authorization* — let an app act on a resource on your behalf without your password ("Login with Google" gives the app a token, not your credentials).
- **OIDC** adds an *identity* layer on top (an `id_token` saying who the user is).
- The 2026 default flow for first-party clients (SPA/mobile/CLI) is **Authorization Code + PKCE** (Module 11). `client_credentials` is for service-to-service.

### 1.4 Authorization Models

- **RBAC (Role-Based):** permissions → roles → users. Simple, scales operationally; coarse-grained.
- **ABAC (Attribute-Based):** decisions from attributes (user dept, resource owner, time, IP) evaluated by a policy engine (OPA/Cedar). Fine-grained; more complex.
- **ReBAC (Relationship-Based, e.g., Google Zanzibar):** "user X can edit doc Y because they're in group Z that owns it" — powering modern sharing/permissions systems.

### 1.5 MFA & Passkeys

MFA (TOTP/WebAuthn) for privileged accounts/actions. **Passkeys (WebAuthn/FIDO2)** are the rising phishing-resistant, passwordless standard in 2026 — prefer them where you can.

---

## 2. Visual Explanations

### 2.1 Session vs JWT Request Path

```
SESSION:  Cookie sid=abc → server looks up Redis[abc] → user      (revoke = DEL Redis[abc])
JWT:      Bearer eyJ...  → verify signature locally (no lookup)   (revoke = wait for short exp
                                                                    + refresh-rotation)
```

### 2.2 RBAC vs ABAC

```
RBAC:  user → [admin, editor] ; route requires role "editor"           (coarse)
ABAC:  allow if user.id == resource.owner_id AND time ∈ business_hours   (fine, policy-driven)
```

---

## 3. Code Examples

### 3.1 Beginner — Login Issuing a Secure Session

```typescript
import { verifyPassword } from "./hashing"; // argon2 (Module 11)
app.post("/login", async (req, res) => {
  const user = await users.findByEmail(req.body.email);
  // Constant-ish behavior: verify even on missing user to reduce user-enumeration timing leaks.
  if (!user || !(await verifyPassword(user.passwordHash, req.body.password))) {
    return res.status(401).json({ error: "INVALID_CREDENTIALS" }); // same message either way
  }
  req.session.userId = user.id;  // HttpOnly+Secure+SameSite cookie (Module 03)
  res.json({ ok: true });
});
```

### 3.2 Intermediate — RBAC Middleware (centralized, deny-by-default)

```typescript
type Role = "admin" | "editor" | "viewer";
const can: Record<Role, string[]> = {
  admin: ["post:read", "post:write", "post:delete"],
  editor: ["post:read", "post:write"],
  viewer: ["post:read"],
};
// Centralized enforcement — every protected route uses this; nothing rolls its own check.
export const require = (permission: string) => (req, res, next) => {
  const roles: Role[] = req.user?.roles ?? [];
  const allowed = roles.some((r) => can[r]?.includes(permission));
  return allowed ? next() : res.status(403).json({ error: "FORBIDDEN" }); // deny by default
};
// app.delete("/posts/:id", require("post:delete"), handler)
```

### 3.3 Advanced — Per-Object AuthZ (defeating IDOR) + ABAC

```typescript
// RBAC says "editors can edit posts" — but WHICH posts? Per-object check defeats IDOR.
app.patch("/posts/:id", require("post:write"), async (req, res, next) => {
  const post = await posts.findById(req.params.id);
  if (!post) return res.status(404).json({ error: "NOT_FOUND" });

  // ABAC-style object-level rule: must own it OR be an admin.
  const u = req.user;
  const allowed = post.authorId === u.id || u.roles.includes("admin");
  if (!allowed) return res.status(403).json({ error: "FORBIDDEN" }); // not just authenticated — authorized for THIS post
  // ... apply update
});
```

### 3.4 Production — OAuth2 Code+PKCE Callback + Service-to-Service Tokens

```typescript
// OAuth2 Authorization Code + PKCE callback (Module 11 has the flow diagram).
app.get("/auth/callback", async (req, res) => {
  const { code } = req.query;
  const tokens = await oidc.exchange({
    code,
    code_verifier: req.session.pkceVerifier, // proves same client started the flow
    redirect_uri: REDIRECT_URI,
  });
  const claims = await oidc.verifyIdToken(tokens.id_token); // OIDC: who is the user
  await upsertUser(claims.sub, claims.email);
  req.session.userId = claims.sub;
  res.redirect("/");
});
```

```typescript
// Service-to-service auth: client_credentials → short-lived token, cached until near expiry.
// Inside a mesh, prefer mTLS (Module 11) so identity is the certificate, not a bearer token.
let cached: { token: string; exp: number } | null = null;
async function serviceToken(): Promise<string> {
  if (cached && Date.now() < cached.exp - 30_000) return cached.token;
  const t = await oidc.clientCredentials({ scope: "orders:read" });
  cached = { token: t.access_token, exp: Date.now() + t.expires_in * 1000 };
  return cached.token;
}
```

---

## 4. Production Notes

### Performance
- JWT verification is local (no network) — cheap; session lookups add a Redis round trip (still sub-ms). Cache ABAC/policy decisions with short TTLs (Module 09), but **fail closed** on cache miss/error.

### Reliability
- If sessions live in Redis, Redis is a hard auth dependency — define fail-closed behavior. Refresh-token rotation must survive races (one valid token at a time; Module 11).

### Security
- Never roll your own crypto/auth — use vetted libs/IdPs (Keycloak/Auth0/Cognito). Pin JWT algorithms; verify `iss/aud/exp`. MFA on privileged actions. Rate-limit login (credential stuffing). Centralize AuthZ; deny by default; per-object checks everywhere (Module 11).

### Cost
- Managed IdPs price per MAU — model it; self-hosting (Keycloak) trades license cost for ops cost.

### Monitoring
- Alert on: login failure spikes, refresh-token reuse, privilege grants, impossible-travel logins, AuthZ-denial spikes (Module 18).

---

## 5. Interview Questions

**Junior** — AuthN vs AuthZ? · Why store the session cookie `HttpOnly`?

**Mid-Level** — Sessions vs JWT — revocation tradeoffs? · Explain RBAC and where it falls short.

**Senior** — Design auth for a REST API: token type, expiry, refresh, revocation. · How do you prevent IDOR across an entire API?

**Staff** — Design auth for a multi-tenant SaaS: users, roles, tenant isolation, API keys, service-to-service. · Choose RBAC vs ABAC vs ReBAC for a document-sharing product and justify.

---

## 6. Common Mistakes

| Mistake | Why it happens | Impact | Prevention |
|---|---|---|---|
| Rolling your own auth | "It's just login" | Subtle catastrophic vulns | Vetted libs / IdPs |
| AuthN without per-object AuthZ | Forgot the object check | IDOR — users access others' data | Per-object checks; deny by default |
| Long-lived JWTs, no revocation plan | Stateless convenience | Stolen token valid for hours | Short exp + refresh rotation + reuse detection |
| Scattered authz checks | No central enforcement | One missed check = breach | Centralized policy middleware |
| JWT in localStorage | Easy JS access | XSS token theft | HttpOnly cookies (Module 03) |
| No MFA on privileged actions | Friction | Account takeover impact | MFA/passkeys for sensitive ops |

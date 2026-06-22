# Module 11 — Security

> Builds on Module 10 (AuthN/AuthZ) and Module 03 (CORS/CSRF). Security is not a module you "finish" — it's the lens applied to every other module's Production Notes. This module makes that lens concrete: the OWASP Top 10 with backend mitigations, OAuth2/JWT pitfalls, secrets management, threat modeling, and software-supply-chain security, all with code.

---

## 1. Theory

### 1.1 Definition

**Application security** is the practice of designing, building, and operating systems so that confidentiality, integrity, and availability (the "CIA triad") hold even in the presence of an adversary who actively tries to break them. Backend security specifically is about defending the **trust boundary**: the moment untrusted input (from clients, other services, or third parties) crosses into code that has privileges (DB access, file system, secrets, money movement).

### 1.2 The Core Mental Model — Trust Boundaries and Defense in Depth

Every security bug is ultimately *trusting something you shouldn't*. The disciplines:

- **Never trust input.** Validate, and prefer *allow-lists* (define what's valid) over *deny-lists* (enumerate what's bad — always incomplete).
- **Least privilege.** Every component (DB user, service token, container, IAM role) gets the minimum permission it needs and nothing more. The blast radius of a compromise equals the privileges of what was compromised.
- **Defense in depth.** No single control is trusted to be perfect. Parameterized queries *and* input validation *and* least-privilege DB users *and* a WAF — so one failure doesn't mean a breach.
- **Fail closed.** When an authz check errors or a token can't be verified, deny — never default to allow.
- **Secure by default.** The easy path must be the safe path (e.g., an ORM that parameterizes by default; a framework that escapes output by default).

### 1.3 Why It's a Hiring Signal in 2026

"Security-first development" is now an explicit hiring criterion at the Senior+ level. The research report's #1 recurring production mistake is *secrets in code*; #5 is *rolling your own auth*. Interviewers probe whether you reach for security *during* design (a Senior behavior) or bolt it on after (a Junior behavior).

---

## 2. Visual Explanations

### 2.1 The Trust Boundary

```
   UNTRUSTED                         │  TRUST BOUNDARY  │            TRUSTED
                                     │                  │
  Browser / Mobile / 3rd-party  ───▶ │  Validate + AuthN│ ───▶  Business logic
  (attacker-controlled input)        │  + AuthZ + Rate  │       DB / secrets / money
                                     │  limit + WAF     │
                                     │                  │
   Everything left of the line is hostile until proven otherwise.
   Every control on the line is "defense in depth" — assume any one can fail.
```

### 2.2 OWASP Top 10 (2021, current baseline) → Backend Mitigation

```
A01 Broken Access Control ........ Centralized authz; deny by default; IDOR checks
A02 Cryptographic Failures ....... TLS everywhere; bcrypt/argon2 for passwords; KMS
A03 Injection (SQL/NoSQL/cmd) .... Parameterized queries; allow-list validation
A04 Insecure Design .............. Threat modeling; abuse cases; secure design patterns
A05 Security Misconfiguration .... Hardened defaults; no debug in prod; security headers
A06 Vulnerable Components ........ Dependency scanning; SBOM; patch SLAs
A07 Auth Failures ................ MFA; rate-limit login; secure session/JWT handling
A08 Software/Data Integrity ...... Signed artifacts; verify CI/CD supply chain; SRI
A09 Logging/Monitoring Failures .. Structured security logs; alert on auth anomalies (Module 18)
A10 SSRF ......................... Allow-list egress; block link-local/metadata IPs
```

### 2.3 OAuth2 Authorization Code + PKCE (the 2026 default for first-party apps)

```
User        App (public client)       Authorization Server        Resource API
 │   click login    │                          │                        │
 │─────────────────▶│ generate code_verifier   │                        │
 │                  │ code_challenge=S256(v)    │                        │
 │                  │─ /authorize?challenge ───▶│                        │
 │◀──────── login + consent ───────────────────│                        │
 │                  │◀──── auth code ───────────│                        │
 │                  │─ /token (code + verifier)▶│ verifies challenge==S256(verifier)
 │                  │◀──── access + refresh ────│                        │
 │                  │────────── Bearer access_token ──────────────────▶ │ 200
```

PKCE binds the token exchange to the same client that started the flow, defeating
authorization-code interception. **Use it for all public clients (SPA, mobile, CLI).**

---

## 3. Code Examples

### 3.1 Beginner — Password Hashing Done Right

```typescript
import argon2 from "argon2";

// Argon2id is the 2026 default (OWASP-recommended); bcrypt is acceptable but older.
// NEVER store plaintext, NEVER use fast hashes (MD5/SHA-256) for passwords —
// they're built for speed, which is exactly what an attacker wants for brute force.
export async function hashPassword(plain: string): Promise<string> {
  return argon2.hash(plain, {
    type: argon2.argon2id,
    memoryCost: 19456, // ~19 MB — tune to your hardware; higher = slower for attackers
    timeCost: 2,
    parallelism: 1,
  });
}

export async function verifyPassword(hash: string, plain: string): Promise<boolean> {
  // argon2.verify is constant-time; never compare hashes with === (timing attacks)
  return argon2.verify(hash, plain);
}
```

### 3.2 Intermediate — Preventing Injection (SQL, NoSQL, and command)

```typescript
// SQL injection: NEVER build queries by string concatenation.
// BAD:  `SELECT * FROM users WHERE email = '${email}'`  ← attacker sends  ' OR '1'='1
// GOOD: parameterized — the driver sends query and data separately.
const result = await pool.query(
  `SELECT id, email FROM users WHERE email = $1`, // $1 is bound, never interpolated
  [email]
);

// NoSQL injection (MongoDB): reject objects where you expect a string.
// BAD:  User.findOne({ email: req.body.email })  ← attacker sends { "$ne": null }
import { z } from "zod";
const loginSchema = z.object({
  email: z.string().email(),       // forces a string; { $ne: null } fails validation
  password: z.string().min(1),
});
const { email, password } = loginSchema.parse(req.body);

// Command injection: never pass user input to a shell. Use execFile with an arg array,
// not exec with an interpolated string.
import { execFile } from "child_process";
execFile("convert", [userFilename, "-resize", "100x100", outName]); // no shell parsing
```

### 3.3 Advanced — JWT Verification With the Pitfalls Closed

```typescript
import jwt from "jsonwebtoken";

// JWT PITFALLS this code defends against:
//  1. `alg: none` — an attacker strips the signature. Fix: pin allowed algorithms.
//  2. Algorithm confusion (RS256→HS256) — attacker signs with the PUBLIC key as an
//     HMAC secret. Fix: pin `algorithms` to the asymmetric one only.
//  3. Missing claim checks — always verify `exp`, `iss`, `aud`.
const PUBLIC_KEY = process.env.JWT_PUBLIC_KEY!; // RS256 public key

export function verifyAccessToken(token: string) {
  return jwt.verify(token, PUBLIC_KEY, {
    algorithms: ["RS256"],          // (1)(2) — reject `none` and HS256 forgery
    issuer: "https://auth.example.com",
    audience: "api://default",
    clockTolerance: 5,              // small skew allowance (Module 15: clock drift)
  });
}

// Access tokens are SHORT-LIVED (5–15 min) and stateless. Revocation is handled by
// refresh-token rotation with reuse detection (below), NOT by checking a blocklist
// on every request (that re-introduces the statefulness JWTs were meant to avoid).
```

```typescript
// Refresh-token rotation with reuse detection — the modern session-revocation strategy.
import { randomBytes, createHash } from "crypto";
import Redis from "ioredis";
const redis = new Redis(process.env.REDIS_URL!);

function newRefreshToken() { return randomBytes(32).toString("base64url"); }
const hash = (t: string) => createHash("sha256").update(t).digest("hex"); // store only hashes

export async function rotateRefreshToken(userId: string, presented: string) {
  const familyKey = `rt:${userId}`;
  const current = await redis.get(familyKey);

  // Reuse detection: a valid-looking but already-rotated token means theft.
  if (current && current !== hash(presented)) {
    await redis.del(familyKey); // nuke the whole family → force re-login on all devices
    throw new Error("REFRESH_TOKEN_REUSE_DETECTED"); // alert on this (Module 18)
  }

  const next = newRefreshToken();
  await redis.set(familyKey, hash(next), "EX", 60 * 60 * 24 * 30); // 30d sliding
  return next; // issue alongside a fresh short-lived access token
}
```

### 3.4 Production — Secure Middleware Stack, Secrets, and SSRF Defense

```typescript
import express from "express";
import helmet from "helmet";
import rateLimit from "express-rate-limit";

const app = express();

// Security headers: CSP, HSTS, X-Content-Type-Options, etc. — defense vs XSS/clickjacking.
app.use(helmet({
  contentSecurityPolicy: { directives: { defaultSrc: ["'self'"], objectSrc: ["'none'"] } },
  hsts: { maxAge: 31536000, includeSubDomains: true, preload: true },
}));

// Stricter rate limit specifically on abuse-prone auth endpoints (credential stuffing).
app.use("/auth/login", rateLimit({ windowMs: 15 * 60_000, limit: 10, standardHeaders: true }));

app.use(express.json({ limit: "100kb" })); // bound body size — oversized-payload DoS defense
```

```typescript
// SSRF defense: validate and resolve outbound URLs; block private / metadata ranges.
// Without this, an attacker who controls a "fetch this URL" feature can read cloud
// credentials from 169.254.169.254 (the instance metadata endpoint).
import { lookup } from "dns/promises";
import ipaddr from "ipaddr.js";

const BLOCKED = ["10.0.0.0/8", "172.16.0.0/12", "192.168.0.0/16", "127.0.0.0/8",
                 "169.254.0.0/16", "::1/128", "fc00::/7"];

export async function assertSafeOutboundUrl(raw: string) {
  const url = new URL(raw);
  if (!["http:", "https:"].includes(url.protocol)) throw new Error("SSRF: bad scheme");
  const { address } = await lookup(url.hostname);   // resolve to catch DNS-rebinding tricks
  const addr = ipaddr.parse(address);
  for (const cidr of BLOCKED) {
    const [net, bits] = cidr.split("/");
    if (addr.kind() === ipaddr.parse(net).kind() && addr.match(ipaddr.parse(net), Number(bits)))
      throw new Error("SSRF: blocked private/metadata address");
  }
  return url;
}
```

```typescript
// Secrets: load from a secret manager at boot, NEVER from committed files or images.
// AWS Secrets Manager / GCP Secret Manager / HashiCorp Vault all follow this shape.
// Envelope encryption: the secret manager holds data keys encrypted by a KMS master key.
import { SecretsManagerClient, GetSecretValueCommand } from "@aws-sdk/client-secrets-manager";

const sm = new SecretsManagerClient({});
export async function loadSecret(id: string): Promise<string> {
  const res = await sm.send(new GetSecretValueCommand({ SecretId: id }));
  if (!res.SecretString) throw new Error(`Secret ${id} missing`);
  return res.SecretString; // rotate on a schedule; app re-reads on rotation event
}
```

---

## 4. Production Notes (the five angles)

### Performance
- Argon2/bcrypt are *intentionally* slow — size the work factor so login is ~100–250ms, and put login behind rate limiting so the cost is paid by attackers, not your CPU under a credential-stuffing flood.
- TLS termination at the edge/LB offloads crypto from app servers; use TLS 1.3.

### Reliability
- **Fail closed:** an authz service timeout must deny, not allow. Cache authz decisions with short TTLs + explicit invalidation (Module 09), never with stale "allow."
- Secret rotation must be zero-downtime: support two valid secrets during the rotation window.

### Security (the practices themselves)
- **Threat modeling (STRIDE):** for each new feature, enumerate Spoofing, Tampering, Repudiation, Information disclosure, Denial of service, Elevation of privilege. Do it on a whiteboard before coding — it's the cheapest security control that exists.
- **IDOR (A01):** every endpoint taking a resource ID must verify the caller is authorized for *that specific object*, not merely authenticated. `GET /invoices/123` must check `invoice.owner_id === currentUser.id` (or an RBAC/ABAC policy), or any user can enumerate everyone's invoices.
- **Zero Trust / mTLS:** inside a microservice mesh, services authenticate each other with mutual TLS or signed service tokens — "inside the network" is not a trust signal in 2026.
- **Encryption:** TLS in transit (always); AES-256 at rest via KMS-managed keys; hashing (one-way, salted) for passwords — never confuse hashing with encryption.

### Supply Chain (A06/A08 — the fastest-growing attack surface)
- **Dependency scanning** (Dependabot/Snyk/`npm audit`) in CI with a patch SLA for criticals.
- **SBOM** (Software Bill of Materials, CycloneDX/SPDX) generated per build so you can answer "are we affected by CVE-X?" in minutes, not days.
- **SAST** (static analysis, e.g., CodeQL/Semgrep) + **DAST** (dynamic scanning) as CI gates.
- **Dependency confusion:** pin a private registry scope so an attacker can't publish a public package with your internal name and a higher version.
- **Pin and verify CI/CD artifacts** (signed images, provenance/SLSA) — A08.

### Cost
- A breach is the most expensive "feature" you'll ever ship. Security spend (scanning, secret management, a WAF) is cheap relative to incident response, regulatory fines, and lost trust.

### Monitoring (ties to Module 18)
- Log and alert on: repeated auth failures (credential stuffing), refresh-token reuse, authz denials spiking, new admin grants, secret access from unusual principals.

---

## 5. Interview Questions

**Junior**
1. What's the difference between authentication and authorization?
2. Why hash passwords with bcrypt/argon2 instead of SHA-256?
3. What is SQL injection and how do parameterized queries prevent it?

**Mid-Level**
4. Explain JWT vs server-side sessions, including how you'd revoke access for each.
5. What is IDOR and how do you prevent it across an entire API surface?
6. Walk through OAuth2 Authorization Code + PKCE. Why is PKCE needed?

**Senior**
7. Design the auth system for a multi-tenant SaaS: tenants, roles, API keys, and service-to-service auth. Where does each token type live and expire?
8. You found `alg: none` accepted by a JWT verifier in code review. Explain the attack and every place this class of bug hides.
9. How do you defend a "fetch this URL" / webhook-registration feature against SSRF?

**Staff**
10. Design a secrets-management and rotation strategy for 100+ services across 3 regions, including break-glass access and audit.
11. Stand up a software-supply-chain security program (SBOM, SAST/DAST, dependency policy, signed builds) for a 200-engineer org — what are the CI gates and the exception process?
12. Threat-model a payments flow end-to-end and identify the top 5 risks with mitigations.

---

## 6. Common Mistakes

| Mistake | Why it happens | Impact | Prevention |
|---|---|---|---|
| Rolling your own auth/crypto | "It's just a login" | Subtle, catastrophic vulns (timing, weak hashing, broken token handling) | Use vetted libraries/IdPs (Auth0/Cognito/Keycloak); never invent crypto |
| Secrets in code/env files in git | Convenience during dev | Credential leak on every clone/fork; #1 real-world incident cause | Secret manager + KMS; scan git history; rotate anything ever committed |
| Authz checks scattered per-route (some missed) | No central enforcement | One forgotten check = full IDOR/broken access control | Centralized policy middleware; deny by default; test for it |
| `alg:none` / unpinned JWT algorithms | Copy-pasted verify code | Token forgery, full account takeover | Pin `algorithms`; verify `iss`/`aud`/`exp` |
| Deny-list input validation | Feels thorough | Always incomplete; attackers find the gap | Allow-list (schema validation); reject by default |
| Trusting "internal network" | Perimeter mindset | Lateral movement after one breach | Zero trust: mTLS/service tokens between services |
| Verbose errors / stack traces to clients | Debug mode left on | Information disclosure (stack, schema, paths) | Generic client errors; details only in internal logs |
| No dependency scanning | "We'll update later" | Known-CVE components shipped to prod (A06) | Automated scanning + patch SLA + SBOM |

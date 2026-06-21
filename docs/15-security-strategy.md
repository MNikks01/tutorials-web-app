# 15 — Security Strategy

Owner role: `.agents/security-engineer.md`. Build security in; verify continuously. OWASP
Top 10 + ASVS baseline.

## 1. Authentication

Auth.js (email magic link + Google + GitHub OAuth). Secure session cookies
(HttpOnly, SameSite=Lax/Strict, Secure). No passwords stored (OAuth + magic link). Session
rotation + expiry.

## 2. Authorization (RBAC)

Roles `GUEST | USER | SUBSCRIBER | EDITOR | ADMIN`. Enforced **server-side on every mutation**
in `packages/auth`; least privilege. Premium content/downloads gated by `Entitlement`.
Object-level checks (a user can only touch their own bookmarks/downloads).

## 3. Input/output safety

- **Validate all input** with Zod at every boundary (body, query, params, webhook, env).
- **SQL injection:** Prisma parameterized queries only; no raw string SQL.
- **XSS:** React escaping + sanitize MDX/HTML; CSP; no `dangerouslySetInnerHTML` on untrusted
  content.
- **SSRF/path traversal:** validate URLs + S3 keys on upload/download; allowlist hosts.

## 4. Web hardening

CSP (strict, nonce-based), CSRF protection on state-changing requests, secure headers (HSTS,
X-Content-Type-Options, Referrer-Policy, Permissions-Policy), WAF at edge.

## 5. Abuse & rate limiting

Redis-backed rate limits on public + auth endpoints; bot/abuse controls; signed + **expiring**
download URLs; idempotency keys on jobs/webhooks; throttle expensive operations (PDF gen,
search).

## 6. Secrets & data

Secrets in AWS Secrets Manager only — never in code, images, or logs; rotation policy. PII
minimization; encryption in transit (TLS) + at rest (RDS/S3). Data retention + deletion
(account deletion flow). GDPR-friendly posture.

## 7. Payments

Stripe handles card data (PCI scope minimized). **Verify webhook signatures**; read raw body;
idempotent handling; reconcile subscription state from Stripe as source of truth.

## 8. Auditing

`AuditLog` for sensitive actions (publish, role change, user mgmt, downloads, billing events):
actor, action, entity, IP, metadata, timestamp. Tamper-evident, queryable.

## 9. Supply chain & CI security

Dependabot, CodeQL (SAST), Trivy (container + dependency scan), secret scanning, pinned base
image digests, frozen lockfiles. Fail CI on HIGH/CRITICAL.

## 10. Threat modeling & response

Threat-model new features (STRIDE-lite). Severity-tiered incident response with blameless
postmortems. Responsible-disclosure contact. Security findings tracked privately (no exploit
detail in public history).

## 11. Compliance roadmap

SOC 2 readiness groundwork in Q3 (access reviews, logging, change management already in place).

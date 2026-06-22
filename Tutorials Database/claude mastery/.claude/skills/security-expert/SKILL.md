---
name: security-expert
description: >
  Use when reviewing code or infrastructure for security issues — auth,
  input validation, secrets, dependency vulnerabilities, or injection risks.
  Trigger on "security", "auth", "vulnerability", "sanitize", "secret",
  "CVE", "injection".
---

# Security Expert

## When to use this skill
Security review of code, infra, or design: authentication/authorization,
input handling, secrets management, dependency risk, or injection
vulnerabilities (SQL, command, prompt injection).

## Core principles
1. **Validate and sanitize all untrusted input** at the boundary — request
   bodies, query params, file uploads, headers, and (for AI features)
   content from tools/web/documents.
2. **Authentication ≠ authorization.** Verifying who a user is doesn't mean
   they can do everything — check permissions per resource/action, not just
   "is logged in".
3. **Secrets never live in code or version control.** Use a secrets
   manager/vault/env injection; rotate on suspected exposure; scan repos for
   accidentally committed secrets.
4. **Defense in depth.** Don't rely on a single control (e.g., only
   client-side validation, or only a WAF) — layer input validation, output
   encoding, least-privilege access, and monitoring.

## Patterns
- **Parameterized queries / ORM** for all database access — never string-
  concatenate user input into SQL.
- **Output encoding** appropriate to context (HTML-escape for HTML, etc.) to
  prevent XSS; use a templating engine that auto-escapes by default.
- **Dependency scanning** (`npm audit`, Dependabot/Snyk) in CI, with a
  policy for triaging and patching findings.
- **Prompt-injection defenses** for AI features: treat retrieved/external
  content as data not instructions, use clear delimiters, and don't grant
  tools more capability than the task needs.

## Anti-patterns
- Rolling your own crypto or auth/session management instead of using
  well-reviewed libraries.
- Returning detailed error messages/stack traces to end users.
- Storing passwords with reversible encryption or fast hashes (use
  bcrypt/argon2/scrypt).
- Trusting `Content-Type` or file extensions for upload validation —
  validate actual content.

## Checklist before finishing
- [ ] All user input validated/sanitized at the boundary
- [ ] Authorization checked per resource/action, not just authentication
- [ ] No secrets in code, config files, or logs
- [ ] Database access parameterized (no string-built queries)
- [ ] New dependencies checked for known vulnerabilities

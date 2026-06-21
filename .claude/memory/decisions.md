# Architecture Decision Records (ADRs)

Append-only log of significant decisions. Format: Status · Context · Decision · Consequences.

---

## ADR-0001 — Product stack vs. reference skills

**Status:** Accepted · 2026-06-21
**Context:** The brief lists PostgreSQL + Prisma as the stack, but also requests
`skills/{mongodb,firebase,express,nodejs}.md`.
**Decision:** Product runtime is **Next.js + PostgreSQL + Prisma + Auth.js** (see
`project/tech-stack.md`, which is authoritative). MongoDB, Firebase, and Express are kept in
`skills/` as **reference-only** capability docs, clearly marked "not the product runtime."
**Consequences:** No ambiguity for implementers. Any future adoption of those needs a new ADR.

---

## ADR-0002 — Monorepo with Turborepo + pnpm

**Status:** Accepted · 2026-06-21
**Context:** Two apps (`web`, `admin`) sharing UI, types, DB, auth.
**Decision:** Turborepo monorepo, pnpm workspaces, shared `packages/*`. Apps depend on
packages, never on each other.
**Consequences:** Shared design system + types; remote caching speeds CI. Discipline needed
to keep package boundaries clean.

---

## ADR-0003 — Server-first rendering (RSC + Server Actions)

**Status:** Accepted · 2026-06-21
**Context:** Reading-first, SEO-critical, AI-discoverable site.
**Decision:** Default to React Server Components; mutations via Server Actions; client
components only for interactivity. DB never reachable from the client.
**Consequences:** Better TTFB/SEO, smaller JS, simpler data flow. Requires care with the
server/client boundary.

---

## ADR-0004 — Search via Typesense (not Postgres FTS)

**Status:** Accepted · 2026-06-21
**Decision:** Typesense for typo-tolerant instant search; keep a Postgres `tsvector` fallback.
**Consequences:** Extra service to run; superior search UX. Index updated on publish via jobs.

---

## ADR-0005 — Downloads as async jobs to S3 with signed URLs

**Status:** Accepted · 2026-06-21
**Decision:** Generate PDFs/offline bundles in background jobs, store in S3, serve
short-lived signed URLs; entitlement-checked + audit-logged + rate-limited.
**Consequences:** No request-time blocking on heavy generation; needs a job queue (BullMQ).

---

## ADR-0006 — Auth.js v5 with database sessions; auth state read client-side

**Status:** Accepted · 2026-06-21
**Context:** Need email + Google + GitHub auth with a `role` on the session, while keeping
SEO-critical marketing/docs pages statically rendered.
**Decision:** NextAuth v5 + Prisma adapter with **database** session strategy (role read from
the DB user in the `session` callback — no JWT needed). Providers are conditionally enabled by
env so dev works without all secrets. The header reads auth state **client-side**
(`SessionProvider` + `useSession`) instead of calling `auth()` in the root layout, so public
pages stay static (`○`); only user-specific pages (`/account`) are dynamic.
**Consequences:** No cookie read in the global layout → static marketing/docs preserved. Auth
checks for protected pages happen in server components via `auth()` + redirect (no edge
middleware, avoiding edge+DB friction). Set `declaration:false` in the Next tsconfig preset to
resolve a next-auth v5 + pnpm `TS2742` portability error.

---

<!-- Template:
## ADR-XXXX — Title
**Status:** Proposed|Accepted|Superseded · DATE
**Context:** …
**Decision:** …
**Consequences:** …
-->

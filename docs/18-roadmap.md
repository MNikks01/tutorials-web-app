# 18 — Roadmap (12 Months)

Aligned with `.claude/project/roadmap.md`. Adds milestones, risks, and future enhancements.

> **Status: all 10 phases shipped + merged to `main`** (plus the documented refinements and
> follow-ups). Phase → code traceability: [19 — Implementation Status](./19-implementation-status.md).

## 1. Build phases (execution order)

| #   | Phase                 | Status | Outcome                                                             |
| --- | --------------------- | ------ | ------------------------------------------------------------------- |
| 1   | Landing Page          | ✅     | Marketing shell, design system + tokens, theming, SEO base          |
| 2   | Documentation Engine  | ✅     | Content model, MDX pipeline, reading UI, nav, search                |
| 3   | Authentication        | ✅     | Auth.js (email/Google/GitHub), profile, RBAC                        |
| 4   | Subscriptions         | ✅     | Stripe checkout/portal/webhooks, entitlements, ad gating            |
| 5   | Downloads             | ✅     | Single-page (free) + doc/category zip + PDF (paid), S3, signed URLs |
| 6   | AI Tools Directory    | ✅     | Schema, listing/filtering, detail pages                             |
| 7   | Blog Engine           | ✅     | Posts, categories, tags, comments, reactions, newsletter            |
| 8   | Admin Dashboard       | ✅     | Authoring CRUD, publish workflow, media, user mgmt                  |
| 9   | Analytics             | ✅     | PostHog events + admin content insights                             |
| 10  | Production Deployment | ✅     | Docker, k8s/Helm, CI/CD, Sentry, deploy workflow                    |

**Post-roadmap (also shipped):** real Typesense search, durable BullMQ email worker, newsletter
double opt-in, category/PDF bundles, S3 media uploads, and i18n locale routing (en/es).

## 2. Quarterly plan

- **Q1** — Phases 1–3. Public docs readable, accounts live. Private beta with seed content.
- **Q2** — Phases 4–6. Monetization + downloads + AI-tools directory. **Public launch.**
- **Q3** — Phases 7–9. Blog + newsletter growth loop; admin maturity; analytics-driven content;
  SOC 2 groundwork.
- **Q4** — Phase 10 hardening + scale: performance, i18n groundwork, partner API, AI-discovery
  polish (llms-full/MCP), versioned docs, team/enterprise plans.

## 3. Milestones

- **M1** Design system + landing live — Q1 M1
- **M2** Docs engine GA with search — end Q1
- **M3** Paid plans + downloads GA — mid Q2
- **M4** Public launch — end Q2
- **M5** Blog + newsletter + admin GA — Q3
- **M6** Scale/enterprise + partner API — Q4

## 4. Success metrics

Reading depth + return rate · search success · newsletter signups · organic + AI-referral
traffic · free→paid conversion · MRR/churn · content velocity · Core Web Vitals · error rate.

## 5. Risks & mitigations

| Risk                              | Impact          | Mitigation                                                                      |
| --------------------------------- | --------------- | ------------------------------------------------------------------------------- |
| Content cold-start (thin catalog) | Low traffic/SEO | Seed top categories + guides pre-launch; editorial cadence                      |
| Low free→paid conversion          | Revenue         | Clear premium value (downloads/offline/ad-free); paywall preview; pricing tests |
| Scope creep                       | Delays          | PRD-gated phases; one-concern PRs; cut non-goals                                |
| Search/infra complexity           | Reliability     | Typesense + Postgres fallback; staged rollout                                   |
| AI tools data goes stale          | Trust           | Latest-model/release-date fields + review cadence                               |
| Stripe/webhook edge cases         | Billing errors  | Idempotent + signature-verified webhooks; reconcile from Stripe                 |
| Performance regressions           | SEO + UX        | CWV + bundle budgets gated in CI                                                |
| Security incident                 | Trust/legal     | OWASP baseline, scans, audit log, IR runbook                                    |
| Single-region outage              | Availability    | Multi-AZ; backups + restore drills; rollback                                    |

## 6. Future enhancements (post-v1)

Interactive code playgrounds · versioned docs · multi-language (i18n) · community contributions
/ Q&A · public partner API + SDK · native/PWA offline reader · AI "ask the docs" assistant
(RAG over content) · team/enterprise (SSO, seats, private spaces) · advanced personalization +
recommendations · gamified reading streaks · marketplace for community docs.

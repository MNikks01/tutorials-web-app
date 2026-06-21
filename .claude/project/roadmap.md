# Roadmap

> **Status: all 10 phases shipped + merged to `main`**, plus refinements (real Typesense
> search, BullMQ email worker, newsletter double opt-in, category/PDF bundles, S3 media uploads,
> i18n en/es). Phase → code map: `docs/19-implementation-status.md`; per-phase detail in
> `memory/changelog.md`.

## Build phases (execution order — all ✅)

1. ✅ **Landing Page** — marketing shell, design system, tokens, theming, SEO base.
2. ✅ **Documentation Engine** — content model, MDX pipeline, reading UI, navigation, search.
3. ✅ **Authentication** — Auth.js (email + Google + GitHub), profile, RBAC.
4. ✅ **Subscriptions** — Stripe checkout/portal/webhooks, entitlements, ads gating.
5. ✅ **Downloads** — single-page (free) + doc/category zip + PDF (paid), S3, signed URLs.
6. ✅ **AI Tools Directory** — schema, listing/filtering, detail pages.
7. ✅ **Blog Engine** — posts, categories, tags, comments, reactions, newsletter.
8. ✅ **Admin Dashboard** — authoring CRUD, publish workflow, media, user mgmt.
9. ✅ **Analytics** — PostHog events + admin content insights.
10. ✅ **Production Deployment** — Docker, k8s/Helm, CI/CD, Sentry, deploy workflow.

## 12-month plan (quarters)

- **Q1** — Phases 1–3. Public docs readable, accounts live. Beta with seed content.
- **Q2** — Phases 4–6. Monetization on; downloads + AI tools directory. Public launch.
- **Q3** — Phases 7–9. Blog + newsletter growth loop; admin maturity; analytics-driven
  content. SOC2-readiness groundwork.
- **Q4** — Phase 10 hardening + scale: performance, i18n groundwork, API for partners,
  AI-discovery polish (llms-full, MCP), versioned docs, team/enterprise plans.

## Milestones

- M1 Design system + landing live (end Q1 month 1).
- M2 Docs engine GA with search (end Q1).
- M3 Paid plans + downloads GA (mid Q2).
- M4 Public launch (end Q2).
- M5 Blog + newsletter + admin GA (Q3).
- M6 Scale/enterprise + partner API (Q4).

## Success metrics

- Reading: pages/session, return rate, search success rate.
- Growth: newsletter signups, organic + AI-referral traffic.
- Revenue: free→paid conversion, MRR, churn.
- Quality: Core Web Vitals (LCP < 2.5s), error rate, a11y score.

See full PRD/launch plan in `/docs`. Detailed per-phase tasks generated at phase start.

# 17 — Launch Plan

## 1. Launch stages

1. **Internal alpha** — team only; seed content; core reading + auth working.
2. **Private beta** — invited users; subscriptions in Stripe test → live; gather feedback.
3. **Public launch** — open signups, billing live, marketing push.
4. **Post-launch** — iterate on analytics; blog/newsletter growth loop.

## 2. Readiness gates (must pass before public launch)

- [ ] Core journeys green in E2E (read, search, signup, subscribe, download).
- [ ] Quality gate green; coverage ≥ 80%; no open P0/P1.
- [ ] WCAG AA verified on key screens; both themes.
- [ ] Core Web Vitals within budget on top pages.
- [ ] Security: OWASP review done, scans clean, secrets managed, audit logging on.
- [ ] Stripe live mode tested (checkout, webhook, portal, entitlement sync).
- [ ] SEO: sitemap, robots, structured data, canonical, OG validated.
- [ ] AI discovery: llms.txt, llms-full.txt, mcp.json, RSS live + correct.
- [ ] Observability: Sentry + PostHog + alerts + dashboards live; on-call set.
- [ ] Backups + restore drill passed; rollback tested.
- [ ] Seed content: top categories + 10–15 guides + initial AI-tools directory + launch blog.
- [ ] Legal: ToS, Privacy, cookie/consent, refund policy.

## 3. Go-to-market

- **SEO/AI-first:** publish pillar docs + guides indexed pre-launch; llms.txt live so AI
  assistants can cite DocsHub from day one.
- **Content marketing:** launch blog posts + newsletter; share in relevant dev communities.
- **Conversion:** free tier value + clear premium benefits (downloads/offline/ad-free);
  pricing page + paywall preview.
- **Referral/partner** loops considered post-launch.

## 4. Launch-day runbook

Freeze risky merges → final smoke on prod → flip signups open → enable billing live → announce
→ monitor Sentry/PostHog/dashboards for 24–48h with on-call → daily triage.

## 5. Rollback / contingency

Helm `--atomic` + `helm rollback`; feature flags to disable risky features; Stripe in test
fallback if billing issue; status page + comms plan for incidents.

## 6. Success criteria (first 30/90 days)

Indexed pages + organic/AI traffic growth · newsletter signups · free→paid conversion baseline
· CWV in budget · error rate < 0.5% · no P0 incidents. Review against
[18 — Roadmap](./18-roadmap.md) metrics.

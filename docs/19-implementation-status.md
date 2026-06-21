# 19 — Implementation Status

Traceability from the [roadmap](./18-roadmap.md) to the shipped code. **All 10 phases + the
documented refinements and follow-ups are merged to `main`.** Per-phase detail lives in
`.claude/memory/changelog.md`.

## Phases

| #   | Phase                 | Status | Key code                                                                                                                   |
| --- | --------------------- | ------ | -------------------------------------------------------------------------------------------------------------------------- |
| 1   | Landing page          | ✅     | `apps/web/app/[locale]/page.tsx`, design tokens (`packages/ui`), theming, `robots`/`sitemap`/`llms.txt`                    |
| 2   | Documentation engine  | ✅     | `app/[locale]/docs/**`, `lib/docs-nav.ts`, `components/{markdown,doc-sidebar,doc-toc,reading-progress}`, search foundation |
| 3   | Authentication        | ✅     | `@docshub/auth/config`, `apps/web/auth.ts`, `lib/current-user.ts`, `/sign-in`, `/account`                                  |
| 4   | Subscriptions         | ✅     | `lib/{stripe,billing,billing-actions}.ts`, `/api/webhooks/stripe`, `/pricing`, ads gating                                  |
| 5   | Downloads             | ✅     | `lib/{storage,downloads,downloads-actions,pdf}.ts`, `/api/downloads/{page,doc-pdf}`, category/doc zip + PDF                |
| 6   | AI tools directory    | ✅     | `app/[locale]/tools/**`, `lib/queries/tools.ts`, `lib/tools-format.ts`, JSON-LD                                            |
| 7   | Blog engine           | ✅     | `app/[locale]/blog/**`, `lib/{comments,reactions,blog-actions,newsletter-actions}.ts`, `/rss.xml`                          |
| 8   | Admin dashboard       | ✅     | `apps/admin/app/(dashboard)/**`, `lib/{actions,auth-guard,reindex,media-actions}.ts`, RBAC + publish workflow              |
| 9   | Analytics             | ✅     | `lib/analytics.ts`, `components/analytics.tsx`, admin `/analytics`, PostHog events                                         |
| 10  | Production deployment | ✅     | `infra/{docker,helm,k8s,nginx}`, `.github/workflows/deploy.yml`, Sentry instrumentation                                    |

## Refinements & follow-ups (all merged)

| Area                                                | Status | Key code                                                                               |
| --------------------------------------------------- | ------ | -------------------------------------------------------------------------------------- |
| Typesense search (real indexer + Postgres fallback) | ✅     | `packages/content/src/search.ts`, `apps/web/lib/search.ts`, admin `reindex` + backfill |
| Newsletter double opt-in email                      | ✅     | `lib/{email,newsletter-token}.ts`, `/api/newsletter/confirm`                           |
| S3 media uploads (admin)                            | ✅     | `apps/admin/lib/{storage,media-actions}.ts`, `/media`                                  |
| Category + PDF bundles                              | ✅     | `lib/pdf.ts`, `requestCategoryBundle`, `/api/downloads/doc-pdf`                        |
| Durable email/job worker                            | ✅     | `packages/jobs` (BullMQ), `infra/docker/Dockerfile.worker`, Helm worker deployment     |
| i18n locale routing (en/es)                         | ✅     | `apps/web/i18n/**`, `middleware.ts`, `app/[locale]/**`, `LocaleSwitcher`               |

## Engineering posture

- **Quality gate green on `main`:** lint · typecheck · test · build (49 unit tests + E2E specs).
- **Fail-soft integrations:** Stripe, S3, Typesense, Resend, Redis, PostHog, Sentry are all
  lazy — the app builds/runs with only `DATABASE_URL` + `AUTH_SECRET`.
- **Static where it matters:** marketing/docs pages stay `○`/`●` (SSG) for SEO; only
  user-specific routes are dynamic (`ƒ`).

## Remaining (non-phase) follow-ups

- Convert remaining deep content `next/link` → `@/i18n/navigation` + translate page copy as
  more locales/`es` content land.
- Typesense initial backfill is a manual admin action; consider a scheduled reindex.
- Versioned docs, partner API, team/enterprise plans (see roadmap Q4 / Future Enhancements).

# Changelog

Human-readable history of notable changes. Newest first. Follows Keep a Changelog +
Semantic Versioning once releases begin.

## [Unreleased]

### UI/UX redesign — plum/mauve design system (2026-06-23)

Complete visual overhaul of the reading experience around the brand palette
(`#1A1A1D · #3B1C32 · #6A1E55 · #A64D79`), WCAG-AA tuned, dark default.

- **Tokens** (`packages/ui/src/styles/tokens.css`) rebuilt: full semantic set per theme
  (surface levels, fg/muted/subtle, border/strong, accent + hover/active/subtle, secondary,
  status + tints, code-\*, ring, shadows, selection); mapped to utilities in the Tailwind preset
  with a documentation type scale, shadows, radii, ring.
- **Fonts:** Inter (sans/body) + JetBrains Mono (code) via `next/font` (web + admin).
- **Reading typography** (`globals.css`): 17–18px body / 1.8 line-height / 72ch measure, H1–H4
  scale, accent links, zebra tables with mobile scroll wrapper, bordered inline code, themed
  scrollbars, offset focus rings, token-mapped syntax theme.
- **Components:** premium code block (language label + copy chrome), 6 color-coded callouts,
  redesigned buttons, lift-on-hover cards, refined header (brand mark + pill search), divided
  3-pane reading layout (independent-scroll rails, accent-subtle active nav), redesigned landing
  hero + sections.
- Fix: missing `nav.courses` i18n key (en/es). Docs: `docs/12-design-system.md` rewritten.
- **Follow-ups shipped (2026-06-23):** mobile drawer nav for the docs reader (`DocsMobileNav` —
  sticky Contents trigger → slide-in drawer with nav + TOC, closes on overlay/Escape/navigation);
  intentional responsive reading layout (drawer < md, two-pane at md, three-pane at lg); premium
  cards on the docs index + courses; and an admin-panel polish pass (branded sidebar, themed focus
  rings/scrollbars/form defaults).

## [0.2.0] — 2026-06-22

**The content platform.** The `Tutorials Database/` dataset (1,144 markdown + 23 PDFs) is
ingested → a derived index → Postgres as 13 courses (239 chapters / 1,144 pages), live under
`/docs`, with Typesense search + facets (type/category/difficulty), course progress, enrollment
and completion certificates, gated PDF downloads, a `/downloads` page, course-overview landings,
full admin content CRUD + Markdown upload, and PDF→Markdown conversion of the native reports.
The source dataset is committed read-only; the deploy workflow now runs migrations.

### Tests & CI

- Unit tests for the content-ingestion helpers — 11 tests in `@docshub/content` covering
  slugify, type/difficulty detection, tag derivation, and chapter/page slug mapping (importer
  helpers consolidated into `scripts/content/lib/extract.mjs`).
- Bumped `aquasecurity/trivy-action` 0.24.0 → 0.28.0 in the deploy workflow.

### Difficulty facet & deploy migrations (2026-06-22)

- **Difficulty facet:** `Page.difficulty` (migration `page_difficulty`) populated by the importer
  from the registry; indexed into Typesense (collection bumped to `content_v2`); `/search` gains a
  Difficulty facet (beginner/intermediate/advanced) beside Type and Category. Re-run
  `pnpm content:import -- --all` + `pnpm content:search-index` to backfill.
- **Deploy migrations:** the Deploy workflow now has a `migrate` job (`prisma migrate deploy`,
  `DATABASE_URL` from the GitHub Environment) between build and Helm deploy (`needs: [build,
migrate]`) — deploys previously never applied DB migrations.

### Learning, search & content depth (2026-06-22)

- **Enrollment + certificates:** new `Enrollment` and `Certificate` models (migration
  `enrollment_certificate`). Explicit Enroll button on the course landing; a certificate is
  auto-issued when the last lesson is completed; public verifiable certificate page at
  `/certificates/[serial]`; enrolled/cert state on the landing + `/courses` cards.
- **Faceted search:** Typesense query now returns facet counts + filters (`searchIndexFaceted`);
  the `/search` page has a Type/Category facet sidebar with counts (query-param filtering).
  Difficulty faceting deferred (not stored per-page in the DB).
- **Admin Markdown upload:** `uploadPageMarkdown(docId)` creates a page from an uploaded `.md`
  file (title from first H1); file-input on the admin doc-detail page (EDITOR-gated, audited).
- **PDF→Markdown:** `scripts/content/pdf-to-markdown.mjs` (pdf-parse) converts the 2 PDF-native
  reports (Data Science, AI Tools & Agents) into `content/converted/*.md` + single-page Docs, so
  they're readable/searchable under `/docs` while the PDF stays downloadable. `pnpm content:pdf-to-md`

### Content UX + admin CRUD (2026-06-22)

- **`/downloads` page:** lists all 23 course PDFs grouped by collection (incl. the 2 PDF-only
  collections with no course page) with sign-in-gated download buttons; "Downloads" footer link.
- **Course overview landing:** `/docs/[slug]` now renders a course overview (progress bar,
  Start/Continue to the first incomplete lesson, full module→lesson outline with completion
  ticks, PDF downloads) instead of redirecting to the first page.
- **Admin content CRUD:** on top of the existing create/status scaffolding — edit/soft-delete
  docs, page-level CRUD (edit mdx, status transitions, delete, add) on `(dashboard)/docs/[id]`,
  category creation, and a "Reindex search" button. All EDITOR-gated, audited, search-synced.

### Content platform (2026-06-22)

- **Course progress, search indexing, PDF downloads** (PR #28):
  - **Search:** `scripts/content/index-search.mjs` pushes published Pages/Guides/Tools/Posts into
    Typesense (`pnpm content:search-index`) — site search now returns the imported corpus (the
    index was enabled but empty).
  - **Courses:** `/courses` index with per-user progress bars, a "Mark as complete" control on
    every lesson, and a `Courses` nav item — built on the existing `ReadingProgress` model (no
    schema change; first completed lesson = implicit enrollment).
  - **Downloads:** `scripts/content/upload-pdfs.mjs` uploads the 23 PDFs to MinIO/S3 and writes
    `apps/web/lib/pdf-assets.generated.json`; lessons of the matching course show sign-in-gated
    download buttons (records `Download` + `AuditLog`; `pnpm content:upload-pdfs`).
- **Content → Postgres importer** (PR #27): `scripts/content/import-to-db.mjs` maps the registry
  into the DB the site reads from — collection→Doc(course), `module-NN`→Chapter, `.md`→Page.
  `pnpm content:import -- --all` → 13 courses / 239 chapters / 1,144 pages, live under `/docs`.
- **Content ingestion pipeline** (PR #26): treats `Tutorials Database/` (1,144 md + 23 PDFs,
  ~780k words) as a read-only source; `scripts/content/{ingest,ai-discoverability}.mjs` generate
  `content/` (registry, categories, tags, courses, search-index, knowledge-graph, seo-manifest)
  - `content/ai/` (llms.txt, llms-full.txt, mcp.json, sitemap). Strategy/audit docs:
    `content-audit.md`, `docs/{content-strategy,pdf-strategy,admin-content-workflow}.md`
    (chosen architecture: Option D hybrid, DB-canonical).

### Fixes & DX (2026-06-22)

- **Local run fixes:** `dotenv -e ../../.env` wrappers so Prisma (`db:migrate`/`db:seed`) and
  `next dev` (web/admin) load the monorepo-root `.env`; added the initial Prisma migration.
- **Guides routes:** added `/guides` list + `/guides/[slug]` detail (the nav linked to a 404).
- **Auth:** enabled `allowDangerousEmailAccountLinking` on Google + GitHub (verified-email
  providers) to resolve `OAuthAccountNotLinked`; `AUTH_URL` unset so each app infers its own host.
- **a11y:** fixed a theme-toggle hydration mismatch (gated `aria-label` behind `mounted`).

- Docs refresh: marked all roadmap phases complete; added `docs/19-implementation-status.md`
  (phase → code map) and new skills (`prisma`, `auth`, `stripe`, `i18n`, `tailwind`); updated
  `CLAUDE.md` / `tech-stack.md` / `folder-structure.md` for `packages/jobs`, i18n, and infra.

## [0.1.0] — 2026-06-22

First feature-complete cut: all 10 roadmap phases + refinements (Typesense search, BullMQ email
worker, newsletter double opt-in, category/PDF bundles, S3 media uploads, i18n en/es) merged to
`main`. Quality gate green; 49 unit tests + E2E specs. Details below.

### Added

- `.claude/` operating system: CLAUDE.md, agents, skills, project knowledge base, prompts,
  memory, commands, templates.
- `.agents/` product team role definitions.
- Initial architecture, database schema, API contracts, folder structure, tech stack, and
  roadmap documentation (2026-06-21).
- `docs/` product documentation set (19 files): PRD, TDD, architecture/ER/flow/CI-CD diagrams
  (Mermaid), schema, API contracts, folder structure, user flows, wireframes, SEO,
  AI-discoverability, content strategy, design system, DevOps, monitoring, security, testing,
  launch plan, and 12-month roadmap (2026-06-21).

- Turborepo monorepo scaffold (2026-06-21): root config (pnpm workspace, turbo, tsconfig base,
  prettier, .npmrc, .env.example); `packages/{config,shared,database,auth,content,ui}`;
  `apps/{web,admin}` (Next.js 15 + React 19, Tailwind v3 + design tokens, theming, RBAC).
- Full Prisma schema (`packages/database`) matching the documented data model + seed script.
- Phase 1 landing page (`apps/web`): hero + 9 sections, header/footer, theme toggle, skip link,
  and SEO/AI routes (`robots.ts`, `sitemap.ts`, `llms.txt`, `/api/healthz`).
- CI workflow (`.github/workflows/ci.yml`), Dependabot, local Docker Compose
  (Postgres/Redis/Typesense/MinIO/Mailpit).
- 16 unit tests passing (entitlements, RBAC, cn, TOC). Verified green:
  **lint · typecheck · test · build** all pass across the workspace.

- **Phase 2 — Documentation Engine** (2026-06-21): content data layer (`lib/queries/docs.ts`),
  pure nav logic (`lib/docs-nav.ts` — sidebar grouping + flat reading order + prev/next, unit
  tested), and the 3-pane reading experience: `/docs` index, `/docs/[slug]` (redirects to first
  page), `/docs/[slug]/[pageSlug]` reader with sidebar nav, breadcrumbs, prev/next, TOC,
  reading-progress bar, markdown rendering (react-markdown + GFM + rehype-slug, anchors matched
  to `@docshub/content` TOC via github-slugger), code-copy button, theme-aware syntax
  highlighting, and premium paywall gating (`canReadPremium`, free-user stub until Phase 3/4).
- Search foundation: `lib/search.ts` (Postgres `contains` fallback, Typesense-swappable),
  `/api/v1/search` (Zod-validated), `/search` page, header Search link.
- Docs section `loading`/`error`/`not-found` states. Reading-flow E2E (`e2e/docs.spec.ts`).
- 21 unit tests passing; **lint · typecheck · test · build** all green.

- **Phase 3 — Authentication** (2026-06-21): Auth.js (NextAuth v5) wired in `apps/web/auth.ts`
  with the Prisma adapter + database sessions. Providers (GitHub, Google, Resend email magic
  link) are enabled per-env so dev runs without every secret. Role added to the session via the
  `session` callback; `next-auth.d.ts` augments `Session.user` with `id` + `role`.
  `lib/current-user.ts` now returns the real session (replacing the Phase-2 stub) and resolves
  the plan from `Entitlement` (FREE until Phase 4). Added `/sign-in` (provider buttons via
  server actions + email magic link), protected `/account` page, `/api/auth/[...nextauth]`
  handler, and a client `AuthNav` in the header. Marketing/docs pages stay statically rendered
  by reading auth state client-side (`SessionProvider` + `useSession`).
- Fixed `next-auth` v5 + pnpm `TS2742` portability error by setting `declaration:false` in the
  Next.js tsconfig preset (apps don't emit declarations).
- **lint · typecheck · test · build** all green; `/` remains static.

- **Phase 4 — Subscriptions** (2026-06-21): Stripe billing. Lazy Stripe client (`lib/stripe.ts`,
  no key needed at build); pure entitlement mapping (`lib/billing.ts` — Stripe status → DB enum +
  entitlement flags, 6 unit tests). Checkout + Billing Portal server actions
  (`lib/billing-actions.ts`); signature-verified, idempotent webhook
  (`/api/webhooks/stripe`) that syncs `Subscription` → `Entitlement` and writes an `AuditLog`.
  Real `/pricing` page (Free vs Pro; Sign-in / Upgrade / Manage-billing by state); account page
  gains Upgrade/Manage-billing. Ads gating wired: `AdSlot` shown to free users on `/docs`,
  hidden when `adsDisabled` (active subscribers). `getCurrentPlan` already resolves PRO from
  `Entitlement`, so premium content + downloads unlock automatically once a subscription is active.
- **lint · typecheck · test · build** all green; `/` remains static.

- **Phase 5 — Downloads** (2026-06-21): single-page download (free) + full-doc bundle (Pro).
  Pure access logic (`lib/downloads.ts` — `canDownloadKind` + `downloadKey`, 3 unit tests).
  Lazy S3 client (`lib/storage.ts`, MinIO-compatible, no creds at build) with `uploadObject` +
  short-lived signed download URLs. `GET /api/downloads/page` streams a page as `.md`
  (premium pages gated → 402). `requestDocBundle` server action zips all published pages
  (JSZip) → uploads to S3 → records `Download` + `AuditLog` → redirects to a signed URL;
  entitlement-checked (redirects free users to `/pricing`). `DownloadControls` on the reading
  page. lint · typecheck · test · build green (29 unit tests).

- **Phase 6 — AI Tools Directory** (2026-06-21): `/tools` listing with category + pricing
  filters (URL-driven, server-rendered) and `/tools/[slug]` detail pages with `SoftwareApplication`
  JSON-LD. Queries in `lib/queries/tools.ts`; presentation helpers in `lib/tools-format.ts`
  (`pricingLabel`, `titleCase`, 2 unit tests); `ToolCard` component; `/tools` loading state.
  Seed expanded with Cursor, ChatGPT, Perplexity, Midjourney (search already indexes tools).
  lint · typecheck · test · build green (31 unit tests).

- **Phase 7 — Blog Engine** (2026-06-21): `/blog` listing (tag filter) + `/blog/[slug]` detail
  with MDX render, `BlogPosting` JSON-LD, author/date/reading-time, tags, **reactions**
  (👍❤️🚀 toggle), threaded **comments**, and **related posts**. Pure logic: `lib/comments.ts`
  (`buildCommentTree`) + `lib/reactions.ts` (`aggregateReactions`) — 5 unit tests. Server actions
  `lib/blog-actions.ts` (addComment, toggleReaction — authed, revalidate) and
  `lib/newsletter-actions.ts` (double-opt-in via `useActionState`). `NewsletterForm` wired into
  landing + blog; `/rss.xml` feed. Seed adds an AI-Engineering post + MCP tag. lint · typecheck ·
  test · build green (36 unit tests); `/` stays static.

- **Phase 8 — Admin Dashboard** (2026-06-21): RBAC-gated `apps/admin` authoring app. Extracted
  the shared Auth.js config to `@docshub/auth/config` (both apps now `NextAuth(authConfig)`).
  Admin dashboard (route group + layout guard via `requireEditor`/`requireAdmin`): overview KPIs;
  content management for **Docs, Posts, AI Tools** (create + publish-workflow transitions) and
  **Users** (role change, ADMIN-only) — all server actions RBAC-checked + `AuditLog`-written.
  Publish workflow logic in `@docshub/shared` (`allowedTransitions`/`canTransition`, 3 unit
  tests). Admin sign-in + denied pages + auth route. lint · typecheck · test · build green
  (39 unit tests).

- **Phase 9 — Analytics** (2026-06-21): PostHog wiring. Client `Analytics` component (Suspense-
  wrapped, no-ops without a key) captures `$pageview` on route changes — `/` stays static.
  Fail-soft server-side `captureEvent` (`lib/analytics.ts`, lazy, never throws/blocks) wired into
  conversion flows: `newsletter_signup`, `comment_created`, `download`, and
  `subscription_*` (webhook). Admin **content-insights** page (`/analytics`): DB-derived KPIs
  (users, paid subscribers, free→paid conversion, downloads, subscribers) + most-downloaded docs.
  `conversionRate` helper in `@docshub/shared` + 2 unit tests. lint · typecheck · test · build
  green (41 unit tests).

- **Phase 10 — Production Deployment** (2026-06-21): `infra/` fleshed out. Multi-stage
  Dockerfiles for web + admin (Turborepo `prune` + Next.js standalone, non-root, slim runner) +
  `.dockerignore`. **Helm chart** (`infra/helm`): web/admin deployments + services, ingress
  (TLS via cert-manager), **pre-upgrade migration Job** (`prisma migrate deploy`), HPA, per-env
  values (staging/prod). Nginx reverse-proxy config; production Docker Compose; base k8s
  namespaces. **Deploy workflow** (`.github/workflows/deploy.yml`): build + push images to GHCR,
  **Trivy scan** (fail HIGH/CRITICAL), Helm upgrade `--atomic` (manual/tag-triggered). **Sentry**
  wired in web (`instrumentation.ts` + `instrumentation-client.ts`, inert without DSN). lint ·
  typecheck · test · build green (41 unit tests).

- **Post-MVP refinements** (2026-06-21): closed the documented gaps.
  - **Search:** real Typesense indexer in `@docshub/content` (lazy, no-op when unconfigured);
    web search uses it when enabled else Postgres fallback; admin reindexes on publish/unpublish.
  - **Newsletter:** double-opt-in email via Resend (lazy/fail-soft) with HMAC confirm token
    (`signToken`/`verifyToken`, 4 unit tests) + `/api/newsletter/confirm` route.
  - **Media uploads:** admin `/media` page + presigned-PUT S3 upload (editor-gated, allowlisted,
    audit-logged) via `createMediaUpload`.
  - **Bundles:** category zip (`requestCategoryBundle`) + on-the-fly **PDF** (`pdf-lib`,
    streamed via `/api/downloads/doc-pdf`, Pro-gated); buttons on reader + docs index.
  - **i18n groundwork:** next-intl with a single default locale (static-safe — `/` stays `○`);
    `i18n/request.ts` + `messages/en.json`, one string wired through `getTranslations`. Locale
    routing is the next step.
  - lint · typecheck · test · build green (45 unit tests).

- **Follow-ups** (2026-06-21): closed the three remaining items.
  - **Email/job worker:** new `@docshub/jobs` package — BullMQ email queue + worker process
    (retries/exponential backoff). `enqueueEmail` returns false without Redis so `sendEmail`
    falls back to a direct Resend send (+ unit test). `infra/docker/Dockerfile.worker` + Helm
    `worker-deployment`; deploy workflow builds the worker image.
  - **Typesense backfill:** `reindexAll` + an ADMIN-gated "Reindex all content" action/button on
    admin `/analytics`.
  - **i18n locale routing:** full next-intl routing — `routing.ts` (en + es, `as-needed` prefix),
    `middleware.ts`, navigation helpers, routes moved under `app/[locale]/` (API/sitemap/robots/
    rss/llms stay at root), `NextIntlClientProvider` + `setRequestLocale` + `generateStaticParams`
    (locale pages stay SSG `●`), `messages/{en,es}.json`, and a header `LocaleSwitcher`.
  - lint · typecheck · test · build green (46 unit tests).

- **Polish** (2026-06-21): i18n depth + DX + tests.
  - **i18n:** translated header nav (`getTranslations('nav')`) + landing newsletter section;
    converted reusable nav components (breadcrumbs, doc-sidebar, tool-card) and all
    `app/[locale]/` page links from `next/link` → locale-aware `@/i18n/navigation` (root-file
    links like llms/rss/sitemap stay plain). `/[locale]` still prerendered (`●`) for en + es.
  - **DX:** worker service added to the dev Docker Compose (behind a `worker` profile).
  - **Tests:** `shared/utils` unit tests (slugify/readingTime/formatPrice) + an i18n E2E spec
    (default vs `/es`, locale switcher). 49 unit tests; lint · typecheck · test · build green.

### Notes

- Deploy needs cluster secrets + a registry; Helm chart still unvalidated locally (no `helm`
  CLI). **CodeQL Default setup and the CodeRabbit GitHub App are UI-only toggles** — enable them
  in repo settings (the API rejects enabling CodeQL until code scanning is turned on once in the
  UI). Dependabot PRs are managed via `@dependabot merge` (self-validating through CI).
- Data pages use `force-dynamic` so the build needs no live DB; dev/E2E need the Compose stack
  - `pnpm db:seed`. Custom MDX components (`<Callout>`, `<Tabs>`) and Typesense are the next
    Phase-2 refinements. `experimental.typedRoutes` deferred until all routes exist.

<!-- When a release is cut:
## [0.1.0] - YYYY-MM-DD
### Added / Changed / Fixed / Removed / Security
-->

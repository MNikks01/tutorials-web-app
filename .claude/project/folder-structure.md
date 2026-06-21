# Folder Structure (Turborepo)

As built (the original planned tree used route groups that were not used; this reflects reality).

```
docshub/
├── apps/
│   ├── web/                      # Public reading + SaaS (Next.js App Router)
│   │   ├── app/
│   │   │   ├── [locale]/         # localized pages (i18n routing)
│   │   │   │   ├── page.tsx (landing)  layout.tsx  providers.tsx
│   │   │   │   ├── docs/[slug]/[pageSlug]/   blog/[slug]/   tools/[slug]/
│   │   │   │   ├── account/  sign-in/  pricing/  search/
│   │   │   ├── api/             # v1, billing, webhooks, downloads, newsletter, auth, healthz
│   │   │   ├── sitemap.ts  robots.ts  rss.xml/  llms.txt/   # un-localized (root)
│   │   │   ├── globals.css  layout.tsx (passthrough root)
│   │   ├── i18n/ (routing, request, navigation)   messages/{en,es}.json
│   │   ├── middleware.ts   instrumentation.ts   instrumentation-client.ts
│   │   ├── components/           # app-specific (composed from packages/ui)
│   │   ├── lib/                  # server actions, data loaders, integrations
│   │   └── e2e/                  # playwright
│   └── admin/                    # Authoring dashboard (Next.js, RBAC-gated)
│       ├── app/(dashboard)/      # overview, docs, posts, tools, media, analytics, users
│       ├── app/{sign-in,denied,api/auth}/   auth.ts
│       └── lib/ (actions, auth-guard, reindex, media-actions, storage)
│
├── packages/
│   ├── ui/                       # design system: tokens, primitives, cn
│   ├── database/                 # Prisma schema + client + seed
│   ├── auth/                     # @docshub/auth/config (NextAuth) + RBAC helpers
│   ├── content/                  # MDX/TOC pipeline + Typesense indexer
│   ├── shared/                   # types, Zod schemas, entitlements, utils
│   ├── jobs/                     # BullMQ email queue + worker
│   └── config/                   # eslint-config, tsconfig, tailwind preset
│
├── infra/
│   ├── docker/                   # Dockerfile.{web,admin,worker}
│   ├── compose/                  # docker-compose.{dev,prod}.yml
│   ├── k8s/                      # base namespaces
│   ├── helm/                     # chart: deployments, ingress, migration Job, HPA
│   └── nginx/                    # reverse proxy config
│
├── .github/workflows/           # ci.yml, deploy.yml   ·   dependabot.yml
├── .claude/  .agents/  docs/    # operating manual · team roles · product docs
├── turbo.json  pnpm-workspace.yaml  package.json  .nvmrc  .coderabbit.yaml
└── README.md
```

## Rules

- **No cross-app imports.** Apps depend on packages, never on each other.
- **`packages/ui` owns presentation;** apps compose, don't redefine primitives.
- **All DB access via `packages/database`;** apps never import Prisma directly except in
  server code through the shared client.
- **Types & Zod schemas live in `packages/shared`** and are imported by both apps + API.
- **Path aliases:** `@docshub/ui`, `@docshub/database`, `@docshub/shared`, etc.
- Co-locate tests with source (`*.test.ts`) or under `tests/` for E2E.

See `coding-standards.md` for naming and file conventions.

# Folder Structure (Turborepo)

```
docshub/
├── apps/
│   ├── web/                      # Public reading + SaaS (Next.js App Router)
│   │   ├── app/
│   │   │   ├── (marketing)/      # landing, pricing, about
│   │   │   ├── docs/[slug]/[...path]/
│   │   │   ├── guides/[slug]/
│   │   │   ├── tools/[[...filter]]/
│   │   │   ├── blog/[slug]/
│   │   │   ├── (account)/        # profile, bookmarks, history, billing
│   │   │   ├── api/              # route handlers (v1, billing, webhooks)
│   │   │   ├── sitemap.ts | robots.ts | rss/ | llms.txt/route.ts
│   │   │   └── layout.tsx
│   │   ├── components/           # app-specific (composed from packages/ui)
│   │   ├── lib/                  # server actions, data loaders, cache
│   │   └── tests/                # vitest + playwright
│   └── admin/                    # Authoring dashboard (Next.js, RBAC-gated)
│       ├── app/(dashboard)/ ...  # content CRUD, analytics, users
│       └── ...
│
├── packages/
│   ├── ui/                       # design system: shadcn/ui, tokens, primitives
│   │   ├── src/components/  src/tokens/  src/styles/
│   ├── database/                 # Prisma
│   │   ├── prisma/schema.prisma  prisma/migrations/  seed.ts
│   │   └── src/client.ts
│   ├── auth/                     # Auth.js config, RBAC, session helpers
│   ├── content/                  # MDX pipeline, TOC, reading-time, search indexer
│   ├── shared/                   # types, Zod schemas, constants, utils
│   └── config/                   # eslint-config, tsconfig, tailwind preset, prettier
│
├── infra/
│   ├── docker/                   # Dockerfiles per app
│   ├── compose/                  # docker-compose.*.yml (local/dev)
│   ├── k8s/                      # manifests
│   ├── helm/                     # charts
│   └── nginx/                    # reverse proxy config
│
├── .github/workflows/           # CI/CD, codeql, container-scan
├── .claude/                     # AI operating manual (this system)
├── .agents/                     # product team role definitions
├── docs/                        # human product docs (PRD, TDD, diagrams)
├── turbo.json  pnpm-workspace.yaml  package.json  .nvmrc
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

# 06 — Folder Structure

> **Source of truth:** `.claude/project/folder-structure.md` (full tree + rules). Summary here.

## Top level

```
docshub/
├── apps/        web (public+SaaS), admin (authoring)
├── packages/    ui, database, auth, content, shared, config
├── infra/       docker, compose, k8s, helm, nginx
├── .github/     workflows (CI/CD, codeql, container-scan)
├── .claude/     AI operating system (manual, agents, project specs, prompts, memory)
├── .agents/     product-team role definitions
├── docs/        this product documentation
└── turbo.json  pnpm-workspace.yaml  package.json
```

## Dependency rules

```mermaid
flowchart TD
  web[apps/web] --> ui & db[packages/database] & auth & content & shared & config
  admin[apps/admin] --> ui & db & auth & content & shared & config
  ui --> shared & config
  content --> shared
  auth --> db & shared
  db --> shared
  web -.no.-> admin
```

- Apps depend on packages, **never on each other**.
- `packages/ui` owns presentation; apps compose, never redefine primitives.
- All DB access through `packages/database`; types + Zod in `packages/shared`.
- Path aliases: `@docshub/{ui,database,auth,content,shared,config}`.

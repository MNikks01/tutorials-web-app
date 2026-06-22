# Section 6 — Mastering CLAUDE.md

[← Project Structure](05-project-structure.md) · [Index](README.md) · [Next: Building AI Agents →](07-building-agents.md)

---

## 6.1 Purpose

CLAUDE.md is the **always-loaded instruction file**. It's the cheapest, highest-leverage way to shape Claude's behavior because it's in the window on every turn (and prompt-cacheable). Treat it as the project's "operating manual for the agent."

## 6.2 Structure (recommended skeleton)

```markdown
# <Project> — Claude Instructions

## What this is
<1-3 lines: purpose, stack, stage>

## Commands
- install: `...`
- dev: `...`
- test: `...`        # how to run a single test
- build/lint/typecheck: `...`

## Architecture (map)
<bullet map of modules; link docs/architecture.md>

## Conventions
- language/style, error handling, naming
- testing approach

## Do / Don't
- DO: ...
- DON'T: ... (e.g., don't add deps without asking; don't touch generated/*)

## Gotchas
<non-obvious traps, flaky areas, env quirks>
```

## 6.3 Best practices

- **Terse and factual.** It's read every turn — every line costs tokens forever.
- **Commands must be exact and current.** Claude trusts them.
- **Include how to run ONE test**, not just the whole suite (saves huge token/time).
- **State boundaries** ("never edit `dist/`, `generated/`").
- **Link, don't inline,** long docs.
- **Keep it under ~1–2 pages.** If it's growing, push detail into `docs/` and link.

## 6.4 Common mistakes

| Mistake | Fix |
|---|---|
| Novel-length CLAUDE.md | Trim to commands + conventions + map; link the rest |
| Stale commands/deps | Keep in sync with package.json; review on dep changes |
| Vague style rules ("write clean code") | Concrete rules ("use Result types; no throw in services") |
| Duplicating README | One source of truth; cross-link |
| Secrets/credentials | Never — use .env.example with key names only |

## 6.5 Templates

### Beginner
```markdown
# MyApp — Claude Instructions
## What this is
Small <stack> app. Stage: learning/prototype.
## Commands
- dev: `npm run dev`
- test: `npm test` (single: `npm test -- <file>`)
## Conventions
- TypeScript, functional components, prettier defaults.
## Don't
- Don't add dependencies without asking.
```

### Startup
```markdown
# <Startup> — Claude Instructions
## What this is
<Product> MVP. Stack: <…>. Stage: pre-PMF — optimize for speed + clarity.
## Commands
install/dev/test/build/lint/typecheck: <exact>
## Architecture
- web/ (Next.js), api/ (Express), db/ (Prisma+Postgres). See docs/architecture.md.
## Conventions
- Strict TS. Zod at boundaries. Thin controllers, logic in services.
## Do / Don't
- DO ship vertical slices with one test.
- DON'T over-abstract; DON'T add deps/infra without asking.
## Gotchas
- Auth tokens are httpOnly cookies; don't read them client-side.
```

### SaaS
```markdown
# <SaaS> — Claude Instructions
## What this is
Multi-tenant B2B SaaS. Stack: <…>.
## Commands
<exact incl. single-test, migration, seed>
## Architecture
- Tenancy: every query scoped by orgId (see docs/architecture.md#tenancy).
- Modules: auth, billing (Stripe), core, admin.
## Conventions
- All DB access via repositories. Money in integer cents. UTC everywhere.
- Feature flags via <tool>.
## Do / Don't
- DO enforce orgId scoping on every new query.
- DON'T log PII; DON'T bypass the repository layer.
## Gotchas
- Stripe webhooks must be idempotent (see services/billing/webhooks.ts).
```

### AI Agent
```markdown
# <Agent> — Claude Instructions
## What this is
LLM agent that <goal>. Runtime: <SDK/model>.
## Commands
run/eval/test: <exact>
## Architecture
- planner → tool-executor → memory store. Tools in src/tools/*.
## Conventions
- Every tool: typed input schema, validated, logged, idempotent if possible.
- Never let model output reach a shell/db unsanitized.
## Do / Don't
- DO add an eval case for each new capability.
- DON'T expand the tool surface without updating the system prompt + evals.
## Gotchas
- Token budget per run is capped; summarize memory beyond N turns.
```

### Enterprise (monorepo root)
```markdown
# <Org Platform> — Claude Instructions (ROOT)
## What this is
Monorepo. Packages map below; work in ONE package per task.
## Map (where to go)
- packages/web — Next.js app → see its CLAUDE.md
- packages/api — services → see its CLAUDE.md
- packages/billing — Stripe → see its CLAUDE.md
- packages/shared — types/utils (changes ripple; be careful)
## Global rules
- Conventional commits. Codeowners enforced. ADRs in docs/adr.
- Don't cross package boundaries without an interface change + review.
## Commands (root)
- build all: `pnpm -r build`; test pkg: `pnpm --filter <pkg> test`
```

## 6.6 How Claude uses each section

- **Commands** → executes them verbatim; avoids guessing.
- **Architecture/map** → routes its file reads; avoids wrong-module edits.
- **Conventions** → matches style without you restating it.
- **Do/Don't** → hard guardrails it respects across turns.
- **Gotchas** → prevents known failure modes.

---

[← Project Structure](05-project-structure.md) · [Index](README.md) · [Next: Building AI Agents →](07-building-agents.md)

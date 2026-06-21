# DocsHub — Claude Operating Manual

This file is the entry point for any AI agent (and human) working in this repository.
Read it first. It links to everything else.

---

## What we are building

**DocsHub** is a documentation & knowledge SaaS platform — think _GitHub Docs × MDN ×
Stripe Docs × Notion_, but a **product**, not a tutorial site. Users read structured
documentation, setup guides, an AI-tools directory, and a blog. Free users read online and
download single pages; paid users download whole categories/PDF bundles/offline packages.
Admins author and organize all content.

Read-first experience: clean, minimal, calm, distraction-free. WCAG AA, light + dark.

---

## Golden rules for agents

1. **Plan before coding.** For any non-trivial change, state the plan, the files you will
   touch, and the tests you will add. Reference `project/architecture.md`.
2. **The `project/` folder is the source of truth.** Tech stack, schema, API contracts,
   coding standards, and folder structure live there. If your change contradicts those
   docs, update the docs in the same PR or stop and flag it.
3. **Type-safe everywhere.** No `any`. No untyped API boundaries. Validate all external
   input with Zod at the edge.
4. **Tests are not optional.** New logic ships with tests. Target ≥ 80% coverage. See
   `skills/testing.md`.
5. **Accessibility is a requirement, not a polish step.** See `skills/accessibility.md`.
6. **Security by default.** RBAC on every mutation, rate-limit public endpoints, never log
   secrets/PII. See `.agents/security-engineer.md`.
7. **Small, reviewable PRs.** One concern per PR. Use `templates/pr-template.md`.
8. **Record decisions.** Architectural choices go in `memory/decisions.md`; surprises and
   gotchas go in `memory/lessons-learned.md`.

---

## Authoritative stack (summary)

Next.js (App Router) · React · TypeScript · TailwindCSS · shadcn/ui · PostgreSQL · Prisma ·
Auth.js · Stripe · AWS S3 · Typesense · Redis · Resend · PostHog · Sentry · Turborepo.

Full detail: `project/tech-stack.md`. **This governs the product.** The `skills/` folder
also contains general references (Express, MongoDB, Firebase) used as capability knowledge;
they are NOT the product stack unless `tech-stack.md` says so.

---

## Repository map

```
apps/web        Public reading + SaaS app (Next.js)
apps/admin      Admin/authoring dashboard (Next.js)
packages/ui     Shared design system (shadcn/ui + tokens)
packages/database  Prisma schema + client + migrations
packages/auth   Auth.js config + RBAC helpers
packages/content   MDX pipeline, TOC, search indexing
packages/shared    Types, Zod schemas, utils
packages/config    eslint/tsconfig/tailwind presets
```

Full tree + rationale: `project/folder-structure.md`.

---

## How the `.claude` system is organized

| Folder       | Purpose                                                          |
| ------------ | ---------------------------------------------------------------- |
| `agents/`    | Role briefs Claude adopts for a task (architect, frontend, …).   |
| `skills/`    | Reusable technical know-how (how to do X well in stack Y).       |
| `project/`   | **Source of truth** for this product (arch, schema, standards…). |
| `prompts/`   | Repeatable task recipes (create-feature, fix-bug, review-pr…).   |
| `memory/`    | Durable record: decisions, changelog, known-issues, lessons.     |
| `commands/`  | Operational runbooks (build, deploy, release, publish).          |
| `templates/` | Scaffolds (component, api-route, hook, test, PR).                |

A parallel `.agents/` folder (repo root) holds the **product team** role definitions used
for planning and review — broader than the coding-focused `.claude/agents/`.

---

## Default workflow

1. Identify the task type → open the matching `prompts/*.md`.
2. Adopt the relevant `agents/*.md` persona(s).
3. Pull constraints from `project/*.md`.
4. Implement using `templates/*` and `skills/*`.
5. Add/adjust tests; run lint, typecheck, test, build.
6. Update `project/` docs + `memory/` if anything changed.
7. Open PR with `templates/pr-template.md`.

---

## Definition of Done

- [ ] Meets acceptance criteria in the issue/PRD.
- [ ] Types pass, lint passes, tests pass, build passes.
- [ ] Coverage not regressed (≥ 80% on touched code).
- [ ] a11y: keyboard nav + contrast verified.
- [ ] SEO/metadata present for new public pages.
- [ ] Docs in `project/` and `memory/` updated.
- [ ] PR uses the template and is scoped to one concern.

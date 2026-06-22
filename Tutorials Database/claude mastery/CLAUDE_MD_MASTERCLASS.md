# CLAUDE.md Masterclass: Writing Effective Project Instructions for Claude Code

> "CLAUDE.md is not documentation for humans. It is a precise briefing document for an AI that executes code. Every word is compute."

---

## Table of Contents

1. [What is CLAUDE.md and How Claude Reads It](#1-what-is-claudemd-and-how-claude-reads-it)
2. [Scope and Inheritance Rules](#2-scope-and-inheritance-rules)
3. [The Anatomy of a Perfect CLAUDE.md](#3-the-anatomy-of-a-perfect-claudemd)
4. [CLAUDE.md for Different Project Types](#4-claudemd-for-different-project-types)
5. [Templates by Stack](#5-templates-by-stack)
6. [Anti-Patterns](#6-anti-patterns)
7. [Production Examples](#7-production-examples)
8. [Keeping CLAUDE.md Fresh](#8-keeping-claudemd-fresh)
9. [Teams vs Individuals](#9-teams-vs-individuals)
10. [Memory vs CLAUDE.md](#10-memory-vs-claudemd)
11. [Full Examples by Directory](#11-full-examples-by-directory)

---

## 1. What is CLAUDE.md and How Claude Reads It

### The Mechanism

When you run Claude Code in any directory, it automatically reads `CLAUDE.md` files:

1. It walks **up** from the current directory to the root, collecting all `CLAUDE.md` files
2. It reads `CLAUDE.md` files in **subdirectories** you navigate into
3. All content is injected into Claude's system context **before your first message**

This means Claude reads your CLAUDE.md before it reads a single line of your actual task. It is the highest-priority context shaping Claude's behavior.

### What Claude Does With It

Claude treats CLAUDE.md as **authoritative standing instructions**. When CLAUDE.md says "always use TypeScript strict mode", Claude will:
- Write all new code with TypeScript strict mode
- Flag existing code that violates strict mode
- Refuse to write code that would require disabling strict mode
- Remind you if you ask it to do something that conflicts

Think of it as the difference between asking a contractor to build something with no context versus handing them a detailed spec sheet first. The spec sheet wins.

### What CLAUDE.md Is Not

- It is **not** a README (though it can reference your README)
- It is **not** a substitute for good code documentation
- It is **not** read by humans in their normal workflow
- It is **not** a place to explain your business domain in prose

### File Discovery

```
Working directory: /home/user/projects/myapp/frontend/components/

Claude reads (in order, from root to current dir):
  /CLAUDE.md                              (if it exists)
  /home/CLAUDE.md                         (if it exists)
  /home/user/CLAUDE.md                    (if it exists)
  /home/user/projects/CLAUDE.md           (if it exists)
  /home/user/projects/myapp/CLAUDE.md     (PRIMARY - most important)
  /home/user/projects/myapp/frontend/CLAUDE.md
  /home/user/projects/myapp/frontend/components/CLAUDE.md
```

The **closest** CLAUDE.md to your working directory has the highest specificity. Higher-level files set broad context; lower-level files add specific overrides.

---

## 2. Scope and Inheritance Rules

### The Three Scopes

```mermaid
graph TB
    Root["~/.claude/CLAUDE.md (Global)
    Personal preferences, global tools, identity"]
    Project["myapp/CLAUDE.md (Project)
    Architecture, stack, conventions, commands"]
    Module["myapp/frontend/CLAUDE.md (Module)
    Frontend-specific rules, component patterns"]

    Root -->|inherited by| Project
    Project -->|inherited by| Module

    style Root fill:#dae8fc
    style Project fill:#d5e8d4
    style Module fill:#ffe6cc
```

**Global** (`~/.claude/CLAUDE.md` or `~/.config/claude/CLAUDE.md`):
- Your personal preferences that apply everywhere
- Global tool configurations
- Your coding style preferences
- "Never use `var`" type rules

**Project** (`./CLAUDE.md`):
- Project architecture and tech stack
- Build and test commands
- Coding conventions for this codebase
- Domain-specific terminology
- What to avoid (deprecated patterns, banned dependencies)

**Module** (`./frontend/CLAUDE.md`, `./services/auth/CLAUDE.md`):
- Module-specific patterns
- Component/service-level conventions
- Specific APIs or libraries used in this module

### Inheritance Behavior

When multiple CLAUDE.md files apply, their contents are **concatenated in order from outermost to innermost**. The innermost file's instructions take precedence when there is a conflict.

**Practical implication**: Put stable, broad rules at the project level. Put specific, frequently-changing rules at the module level.

```
Root CLAUDE.md:    "Use TypeScript for all code"
Project CLAUDE.md: "TypeScript 5.x with strict mode"
Module CLAUDE.md:  "This module is migrating from JS; legacy .js files exist, do not convert them yet"

Result: Claude writes new code in TypeScript strict mode,
        leaves existing .js files alone in this module.
```

### What to Put Where

| Rule Type | Location |
|-----------|----------|
| Personal code style | Global CLAUDE.md |
| Tech stack and versions | Project CLAUDE.md |
| Build/test/deploy commands | Project CLAUDE.md |
| Architecture decisions | Project CLAUDE.md |
| Domain glossary | Project CLAUDE.md |
| Module-specific patterns | Module CLAUDE.md |
| Migration notes | Module CLAUDE.md |
| Temporary constraints | Module CLAUDE.md |

---

## 3. The Anatomy of a Perfect CLAUDE.md

A well-structured CLAUDE.md has five sections, in this order:

### Section 1: Project Identity (5-10 lines)

What is this project? What does it do? What stage is it in?

```markdown
## Project Overview
This is a B2B SaaS platform for construction project management.
Built with Next.js 14 (App Router), PostgreSQL via Prisma, and deployed on Vercel.
Currently in active development; ~30% feature complete.
Primary users: construction managers and site supervisors.
```

### Section 2: Critical Commands (the most important section)

Every command Claude needs to run. Exact, copy-pasteable commands.

```markdown
## Commands

### Development
- Start dev server: `npm run dev` (runs on port 3000)
- Run tests: `npm test` (uses Jest + React Testing Library)
- Run single test: `npm test -- --testPathPattern=ComponentName`
- Type check: `npm run type-check`
- Lint: `npm run lint`
- Format: `npm run format`

### Database
- Run migrations: `npx prisma migrate dev`
- Generate types: `npx prisma generate`
- Open Prisma Studio: `npx prisma studio`
- Seed database: `npm run db:seed`

### Build & Deploy
- Build: `npm run build`
- Preview build: `npm run start`
```

### Section 3: Architecture Overview

How is the codebase structured? What are the key patterns?

```markdown
## Architecture

### Directory Structure
- `src/app/` - Next.js App Router pages and layouts
- `src/components/` - Shared React components (atomic design)
- `src/lib/` - Utilities, database client, auth helpers
- `src/server/` - Server actions and API route handlers
- `prisma/` - Database schema and migrations

### Key Patterns
- Server Actions for all data mutations (no client-side API calls)
- React Query for client-side data fetching where needed
- Zod for all form and API validation
- Prisma for all database access (no raw SQL except in reports)
- next-auth for authentication (Google + email magic link)
```

### Section 4: Conventions and Standards

The rules Claude must follow when writing code.

```markdown
## Conventions

### TypeScript
- Strict mode is enabled. All types must be explicit.
- Prefer `interface` over `type` for object shapes
- Use `z.infer<typeof Schema>` for Zod-derived types
- No `any` — use `unknown` and narrow it

### Components
- Function components only, no class components
- Props interface defined above the component: `interface Props { ... }`
- Co-locate component tests: `Button.tsx` → `Button.test.tsx`
- Use `cn()` from `src/lib/utils` for conditional classes

### Database
- All DB access in `src/lib/db/` — never in components
- Use transactions for multi-table writes
- Include `createdAt`/`updatedAt` on all models
- Soft delete with `deletedAt` — never hard delete user data
```

### Section 5: What to Avoid

Explicit prohibitions prevent common mistakes.

```markdown
## Do Not

- Do NOT use `useEffect` for data fetching — use Server Actions or React Query
- Do NOT import from `@prisma/client` outside `src/lib/db/`
- Do NOT use `console.log` in production code — use the logger at `src/lib/logger`
- Do NOT create new API routes — use Server Actions instead
- Do NOT install `moment.js` — we use `date-fns`
- Do NOT modify migrations — create new ones instead
- Do NOT commit `.env` files or API keys
```

### The Complete Anatomy

```
CLAUDE.md
├── Project Overview          (what, why, status)
├── Commands                  (dev, test, build, deploy)
├── Architecture              (structure, patterns, key decisions)
├── Conventions               (code style, naming, patterns to use)
└── Do Not                    (explicit prohibitions)
```

---

## 4. CLAUDE.md for Different Project Types

### Frontend-Heavy Projects

Key concerns: component patterns, state management, styling, testing library.

```markdown
## Frontend Specifics
- Component library: shadcn/ui (do not install other UI libraries)
- State: Zustand for global state, useState for local
- Styling: Tailwind CSS only — no styled-components, no CSS modules
- Testing: React Testing Library — test behavior, not implementation
- Icons: lucide-react only
- Forms: React Hook Form + Zod (never controlled inputs for complex forms)
- Data fetching: TanStack Query for client data, Server Actions for mutations
```

### Backend API Projects

Key concerns: authentication, database patterns, error handling, validation.

```markdown
## Backend Specifics
- All routes must be authenticated unless explicitly marked public
- Input validation with Zod at the controller layer
- Error responses always use: `{ error: string, code: string, details?: unknown }`
- Logging: use Pino logger — no console.log in production
- Database: connection pool via pg-pool, max 10 connections
- Never expose database IDs externally — use ULIDs instead
- Rate limiting: all public routes must have rate limiting applied
```

### Monorepos

Key concerns: package boundaries, shared code, build orchestration.

```markdown
## Monorepo Structure
This is a Turborepo monorepo.

### Packages
- `apps/web` - Next.js frontend
- `apps/api` - Node.js API server
- `packages/ui` - Shared component library
- `packages/db` - Prisma schema and migrations (single source of truth)
- `packages/types` - Shared TypeScript types

### Rules
- Import from packages by name: `import { Button } from "@repo/ui"`
- Never import across apps (web should not import from api and vice versa)
- Database access only through `@repo/db` — never direct prisma in apps
- Run all commands from root using Turborepo: `turbo build`, `turbo test`
- To run for a single package: `turbo build --filter=web`
```

### Microservices

Key concerns: service boundaries, inter-service communication, deployment.

```markdown
## Microservices Context
This repository contains the `auth-service`.

### This Service Owns
- User authentication (login, logout, token refresh)
- OAuth provider integrations
- Session management

### This Service Does NOT Own
- User profile data (owned by user-service)
- Authorization/permissions (owned by permissions-service)
- Email sending (owned by notification-service)

### Inter-Service Communication
- Synchronous: REST calls to other services via service mesh
- Asynchronous: Publish events to RabbitMQ (see `src/events/`)
- Never call the database of another service directly

### Deployment
- Deployed as a Docker container on Kubernetes
- Build: `docker build -t auth-service .`
- Environment variables are injected by Kubernetes secrets
```

---

## 5. Templates by Stack

### React/Next.js Template

```markdown
# [Project Name] - CLAUDE.md

## Project Overview
[Brief description]. Next.js [version] with App Router, TypeScript, deployed on [platform].

## Commands
- Dev: `npm run dev`
- Test: `npm test` / `npm run test:watch`
- Type check: `npx tsc --noEmit`
- Lint: `npm run lint`
- Build: `npm run build`
- E2E tests: `npm run test:e2e` (requires dev server running)

## Tech Stack
- Framework: Next.js [version] (App Router)
- Language: TypeScript [version] (strict mode)
- Styling: Tailwind CSS + shadcn/ui
- State: Zustand (global) / React useState (local)
- Forms: React Hook Form + Zod
- Data fetching: Server Actions + TanStack Query
- Database: Prisma + PostgreSQL
- Auth: next-auth v5
- Testing: Jest + React Testing Library + Playwright

## Directory Structure
```
src/
  app/           - Pages, layouts (App Router)
  components/    - Reusable components
    ui/          - shadcn/ui components (do not edit)
    custom/      - Our custom components
  lib/           - Utilities and helpers
  server/        - Server actions
  hooks/         - Custom React hooks
  types/         - TypeScript types
```

## Component Conventions
- One component per file
- Props interface declared above component
- Export: named export (not default)
- File name matches component name: `UserCard.tsx`
- Tests co-located: `UserCard.test.tsx`
- Use `cn()` for class merging

## TypeScript Rules
- strict mode: on (no exceptions)
- No `any` — use `unknown` and narrow
- Zod for runtime validation; infer types from schemas
- `interface` for objects, `type` for unions/primitives

## Do Not
- No `useEffect` for data fetching
- No CSS Modules or styled-components
- No default exports for components
- No `moment.js` (use date-fns)
- No direct fetch calls from components (use Server Actions or query hooks)
```

### Node.js/Express Template

```markdown
# [Service Name] - CLAUDE.md

## Project Overview
[Description]. Node.js [version] + Express [version] REST API.

## Commands
- Dev (with reload): `npm run dev`
- Test: `npm test`
- Test with coverage: `npm run test:coverage`
- Lint: `npm run lint`
- Build: `npm run build`
- Start production: `npm start`
- Database migrate: `npm run migrate`
- Database seed: `npm run seed`

## Architecture
- Pattern: Layered architecture (routes → controllers → services → repositories)
- HTTP: Express with express-validator for input validation
- Database: PostgreSQL via node-postgres (pg), connection pool
- Auth: JWT (access + refresh token pattern)
- Logging: Pino structured logging
- Config: dotenv with env-schema validation at startup

## Directory Structure
```
src/
  routes/       - Express route definitions only (no business logic)
  controllers/  - Request handling, input validation, response formatting
  services/     - Business logic (framework-agnostic)
  repositories/ - All database queries
  middleware/   - Express middleware (auth, logging, error handling)
  models/       - TypeScript types/interfaces
  utils/        - Pure utility functions
  config/       - Configuration loading and validation
```

## API Conventions
- All endpoints return: `{ data?: unknown, error?: string, meta?: object }`
- HTTP status codes: 200 (ok), 201 (created), 400 (validation), 401 (unauth),
  403 (forbidden), 404 (not found), 409 (conflict), 500 (server error)
- Pagination: `?page=1&limit=20`, return `meta.total` and `meta.pages`
- Sorting: `?sortBy=createdAt&order=desc`

## Database Rules
- All queries in repositories/ only
- Use transactions for multi-table writes
- Parameterized queries only — never string concatenation
- Log slow queries (>100ms) as warnings

## Security
- Authenticate all routes by default; mark public routes explicitly with `@public`
- Rate limit: 100 req/min per IP on public routes, 1000 req/min for authenticated
- Sanitize all user input before database operations
- Never log request bodies (may contain passwords)

## Do Not
- No business logic in routes or controllers
- No database queries outside repositories
- No synchronous file I/O
- No `console.log` (use Pino logger)
- No unhandled Promise rejections (always use try/catch or .catch())
```

### Python/FastAPI Template

```markdown
# [Project Name] - CLAUDE.md

## Project Overview
[Description]. Python [version] + FastAPI [version] API.

## Commands
- Dev server: `uvicorn app.main:app --reload`
- Tests: `pytest`
- Tests with coverage: `pytest --cov=app --cov-report=term-missing`
- Type check: `mypy app/`
- Lint: `ruff check app/`
- Format: `ruff format app/`
- Database migrate: `alembic upgrade head`
- Generate migration: `alembic revision --autogenerate -m "description"`

## Tech Stack
- Framework: FastAPI [version]
- Language: Python [version]
- Database: PostgreSQL via SQLAlchemy 2.x (async)
- Migrations: Alembic
- Validation: Pydantic v2
- Auth: python-jose (JWT)
- Testing: pytest + httpx (async test client)
- Task queue: Celery + Redis

## Architecture
```
app/
  api/          - Route definitions and request handlers
    v1/         - API version 1 routes
  core/         - Config, security, dependencies
  db/           - Database session, base model
  models/       - SQLAlchemy ORM models
  schemas/      - Pydantic request/response schemas
  services/     - Business logic
  repositories/ - Database query logic
  tasks/        - Celery background tasks
```

## Conventions
- Pydantic models: `CamelCase` for classes, `snake_case` for fields
- Route handlers: thin — validate, call service, return response
- Services: business logic only, no direct DB access
- Repositories: DB access only, return model instances
- Always use async functions for route handlers and services
- Type hints required on all function signatures

## Do Not
- No synchronous DB calls (use async SQLAlchemy)
- No business logic in route handlers
- No `print()` statements (use `logging` or `structlog`)
- No bare `except:` clauses — always catch specific exceptions
- No mutable default arguments
```

### Go Template

```markdown
# [Service Name] - CLAUDE.md

## Project Overview
[Description]. Go [version] microservice.

## Commands
- Build: `go build ./...`
- Run: `go run ./cmd/server/`
- Test: `go test ./...`
- Test with race: `go test -race ./...`
- Test with coverage: `go test -coverprofile=coverage.out ./... && go tool cover -html=coverage.out`
- Lint: `golangci-lint run`
- Generate mocks: `go generate ./...`
- Migrate: `migrate -path ./migrations -database $DATABASE_URL up`

## Architecture
- Pattern: Hexagonal (ports and adapters)
- HTTP: net/http standard library + chi router
- Database: PostgreSQL via pgx/v5
- Config: envconfig for environment-based configuration
- Logging: slog (structured logging)
- Testing: testify + gomock

## Directory Structure
```
cmd/server/     - Main entry point
internal/
  handler/      - HTTP handlers (adapters)
  service/      - Business logic (domain)
  repository/   - Database access (adapters)
  domain/       - Types, interfaces (ports)
  config/       - Configuration struct
migrations/     - SQL migration files
```

## Conventions
- Error handling: always return errors, never panic in handlers
- Use `context.Context` as first parameter for all I/O functions
- Table-driven tests for all pure functions
- Interface in the package that uses it, not the package that implements it
- No global state — pass dependencies via constructor

## Do Not
- No `init()` functions
- No global variables (except package-level loggers)
- No panics in non-main code
- No `interface{}` — use `any` (Go 1.18+) or specific types
```

### Mobile (React Native) Template

```markdown
# [App Name] - CLAUDE.md

## Project Overview
[Description]. React Native [version] with Expo [version], targeting iOS and Android.

## Commands
- Start Expo: `npx expo start`
- iOS simulator: `npx expo run:ios`
- Android emulator: `npx expo run:android`
- Test: `npm test`
- Type check: `npx tsc --noEmit`
- Build for store: `eas build --platform all`

## Tech Stack
- Framework: React Native [version] + Expo
- Navigation: Expo Router (file-based)
- State: Zustand + React Query
- Styling: NativeWind (Tailwind for RN)
- Auth: Clerk
- Push Notifications: Expo Notifications
- Analytics: PostHog

## Conventions
- Platform-specific files: `Component.ios.tsx` / `Component.android.tsx`
- Use `Platform.select()` for inline platform differences
- Always test on both platforms before marking done
- Accessible: all touchables need `accessibilityLabel`
- Images: use `@2x` and `@3x` variants in `assets/`

## Do Not
- No web-only APIs (localStorage, window, document)
- No inline styles (use NativeWind classes)
- No navigation via `router.push` in useEffect (causes loops)
```

---

## 6. Anti-Patterns

### Anti-Pattern 1: The Novel

Writing a CLAUDE.md that reads like a blog post.

```markdown
# BAD — Do not do this

## About Our Team
We're a small but mighty team of 5 engineers based in San Francisco.
We believe in clean code and good architecture. Our journey started
when we realized that existing tools weren't meeting our needs...

[continues for 3 paragraphs]
```

Claude does not need your team's backstory. Every word in CLAUDE.md costs tokens. Be terse.

### Anti-Pattern 2: Outdated Commands

```markdown
# BAD
- Run tests: `npm run test:unit`   ← This command was renamed 6 months ago
```

If Claude runs an outdated command and gets an error, it will waste time debugging instead of working. Keep commands current.

### Anti-Pattern 3: Vague Rules

```markdown
# BAD
- Write clean, readable code
- Follow best practices
- Make sure tests pass
```

These tell Claude nothing it does not already know. Every rule should be specific enough that Claude could violate it if you did not mention it.

```markdown
# GOOD
- Component files must not exceed 200 lines — extract sub-components if longer
- All test names must start with "should" — e.g., "should return 404 when user not found"
- Do not use Promise chains (.then/.catch) — always use async/await
```

### Anti-Pattern 4: Duplicating Existing Docs

```markdown
# BAD
## How to Use Prisma
Prisma is an ORM for Node.js. To create a model, add it to schema.prisma:
model User {
  id    Int    @id @default(autoincrement())
  ...
}
[continues explaining Prisma basics]
```

Claude already knows how Prisma works. Do not explain the tool — explain how **your project** uses it differently or what conventions to follow.

### Anti-Pattern 5: Secrets and Credentials

```markdown
# NEVER do this
DATABASE_URL=postgresql://admin:mypassword@prod-db.company.com/prod
API_KEY=sk-1234567890abcdef
```

CLAUDE.md may be committed to version control. Never put secrets in it.

### Anti-Pattern 6: Over-Restricting

```markdown
# BAD — too restrictive
- Never refactor existing code
- Never add new dependencies
- Never change the database schema
- Always ask before making any changes
```

If you want Claude to check in before major decisions, say so. But blanket prohibitions make Claude nearly useless. Be precise about what needs approval.

### Anti-Pattern 7: Missing Commands

The most common mistake: not including the commands needed to run the project.

Claude will often need to run tests, start the dev server, or check types. If these are not in CLAUDE.md, Claude guesses — and guesses wrong.

---

## 7. Production Examples

### Startup SaaS Product

```markdown
# AcmeSaaS — CLAUDE.md

## What This Is
A project management tool for remote engineering teams. Next.js 14, PostgreSQL,
deployed on Railway. Paying customers in production — be careful with migrations.

## Commands
- Dev: `npm run dev` (port 3000; requires .env.local)
- Test: `npm test` (Jest; do not need DB running)
- Test single: `npm test -- UserCard`
- E2E: `npm run test:e2e` (needs dev server + test DB)
- Type check: `npm run typecheck`
- DB migrate: `npx prisma migrate dev` (dev only; use migrate deploy in prod)
- DB studio: `npx prisma studio`
- Lint+format: `npm run check` (runs both together)

## Stack
- Next.js 14 App Router + TypeScript 5 strict
- Tailwind + shadcn/ui (components in src/components/ui — do not edit these)
- Prisma 5 + PostgreSQL 15
- next-auth v5 (Google OAuth + magic link)
- Stripe for billing
- Resend for email
- Vercel for hosting, Neon for database

## Project Structure
```
src/
  app/           # Pages and layouts
  components/    # Reusable UI
  server/        # Server actions (all mutations go here)
  lib/           # Utils, db client, auth, email
  hooks/         # React hooks
  types/         # Shared types
prisma/
  schema.prisma  # Single source of truth for DB schema
  migrations/    # Never edit manually
```

## Coding Rules
- All data mutations: Server Actions in src/server/ (no client-side POST)
- Database: only via Prisma client at src/lib/db.ts
- Auth: use `getServerSession()` at the top of every protected server action
- Errors: Server Actions return `{ data, error }` — never throw to the client
- Logging: `console.error` only — no console.log in production paths
- Styling: Tailwind classes only — no inline styles, no CSS files

## Business Rules (do not violate)
- An organization can have at most 5 projects on the free plan
- `deletedAt` soft delete pattern — never hard delete user or project records
- All financial events must be logged to the `billing_events` table
- User email is unique globally — enforce at DB level and in application

## Current Work
- Migrating from Pages Router to App Router — new code uses App Router
- Some components in src/components/legacy/ — leave these alone, they will be deleted
- stripe-webhook route is being refactored — do not touch src/app/api/webhooks/stripe

## Do Not
- Do NOT use moment.js (use date-fns which is installed)
- Do NOT add new npm packages without checking if functionality exists
- Do NOT use `useEffect` for data fetching
- Do NOT expose internal IDs in URLs (use slugs)
- Do NOT skip input validation in Server Actions
```

---

## 8. Keeping CLAUDE.md Fresh

### The Drift Problem

CLAUDE.md becomes stale. The team renames a script, adds a new convention, upgrades a major dependency — and nobody updates CLAUDE.md. Over time, Claude gets bad instructions.

### Strategies for Freshness

**1. Update CLAUDE.md in the same PR as the change**

Treat CLAUDE.md updates the same as documentation updates. If you rename `npm run test:unit` to `npm test`, update CLAUDE.md in the same commit.

Add a line to your PR template:
```markdown
- [ ] Updated CLAUDE.md if commands or conventions changed
```

**2. Regular CLAUDE.md reviews**

Schedule a monthly 15-minute review: open CLAUDE.md, run every command listed, check that the directory structure still matches, verify the "do not" rules are still relevant.

**3. Use Claude to audit its own instructions**

```
"Read CLAUDE.md and then read the actual codebase. 
Identify any instructions in CLAUDE.md that are outdated, 
incorrect, or conflict with what you see in the code."
```

**4. Start CLAUDE.md with a last-updated date**

```markdown
<!-- Last reviewed: 2024-01-15 by @alice -->
```

### What Changes Most Often

- Build and test commands (highest churn)
- Directory structure (medium churn)
- Dependencies and versions (medium churn)
- Architecture patterns (low churn)
- "Do not" rules (low churn — but important when they do change)

---

## 9. Teams vs Individuals

### Individual Developers

Your personal CLAUDE.md at `~/.claude/CLAUDE.md` can capture preferences that apply everywhere:

```markdown
# My Global Claude Preferences

## Code Style
- TypeScript strict mode in all TS projects
- Async/await over Promise chains
- Functional over OOP where practical
- Descriptive variable names — avoid abbreviations unless obvious (e.g., `i` in loops is fine)

## Testing
- Write tests before code when fixing bugs (regression tests)
- Test file next to source file, same name with .test suffix
- Tests should read like specifications

## Comments
- Comment "why", not "what"
- No inline comments for obvious code
- JSDoc for all public functions

## Git
- Conventional commits format: feat/fix/chore/docs/refactor
- Small, atomic commits — one logical change per commit
```

### Team Projects

For team CLAUDE.md files, the key differences:

1. **Run through the team first**: CLAUDE.md becomes law. Get buy-in before adding rules.
2. **Be explicit about exceptions**: "Use X, except in the auth module where Y is used"
3. **Document decisions, not just rules**: "Use date-fns instead of moment.js (moment is deprecated)"
4. **Onboarding context**: New team members will read this. A one-line project summary helps.
5. **Track authorship**: For debatable rules, note who decided and why.

### The Team CLAUDE.md Review Process

1. Draft changes in a PR
2. Team reviews for correctness and completeness
3. Merge with unanimous agreement (CLAUDE.md is configuration, not code — disputes need resolution)
4. Pin to team wiki or README so engineers know it exists

---

## 10. Memory vs CLAUDE.md

Claude has two mechanisms for persistent context: CLAUDE.md and Memory. They serve different purposes.

### The Distinction

| Dimension | CLAUDE.md | Memory |
|-----------|-----------|--------|
| Scope | Project-scoped | Cross-project, personal |
| Visibility | All team members (if committed) | Individual only |
| Content | Architecture, conventions, commands | Personal preferences, learned facts |
| Trigger | Automatic on project entry | Stored and retrieved explicitly |
| Freshness | Manual updates required | Claude can update automatically |
| Version control | Yes (in git) | No |

### Decision Framework

Use **CLAUDE.md** when:
- The information is about this specific project
- Other team members should benefit from the same instructions
- The information is stable enough to version-control
- It is about architecture decisions, commands, or conventions

Use **Memory** when:
- The information is about your personal workflow
- It applies across many projects
- Claude discovered it during a session (e.g., "user prefers bullet points")
- It would change frequently based on context

### They Work Together

```
Memory: "User prefers concise responses and dislikes lengthy preambles"
   +
CLAUDE.md: "Use Server Actions for all mutations; no client-side fetch"
   =
Claude writes concise Server Actions without over-explaining what it is doing
```

### When to Prefer One Over the Other

```
Question: "Should I put our API rate limiting rules in CLAUDE.md or Memory?"
Answer: CLAUDE.md — this is project-specific and the whole team needs it.

Question: "Should I put 'I prefer Python over Node.js when there's a choice' in CLAUDE.md or Memory?"
Answer: Memory — this is a personal preference that applies across all projects.

Question: "We switched from Jest to Vitest last week. Where do I update the test command?"
Answer: CLAUDE.md — project-specific command that affects everyone.
```

---

## 11. Full Examples by Directory

### frontend/CLAUDE.md

```markdown
# Frontend — CLAUDE.md

This directory contains the Next.js frontend application.

## Commands
- Dev: `npm run dev` (port 3000)
- Test: `npm test`
- Storybook: `npm run storybook` (port 6006)
- Build: `npm run build`

## Component Rules
- Atomic design: atoms/ → molecules/ → organisms/ → templates/
- Each component is one file: ComponentName.tsx
- Props interface named `ComponentNameProps` declared above component
- Storybook story required for all components in atoms/ and molecules/
- Tests required for all organisms/ and above

## Styling
- Tailwind CSS only
- Design tokens defined in tailwind.config.ts — use those, do not hardcode colors
- Dark mode: use `dark:` prefix, do not use media queries directly
- Responsive: mobile-first (`sm:`, `md:`, `lg:` prefixes)

## State Management
- Local UI state: useState
- Shared UI state (modals, sidebar): Zustand store in src/store/
- Server state: TanStack Query — hooks in src/hooks/queries/
- Form state: React Hook Form

## Performance
- Images: always use next/image with explicit width/height
- Code split: dynamic imports for components > 50KB
- Fonts: next/font only — no external font CDNs

## Do Not
- No class components
- No default exports
- No prop drilling past 2 levels (use context or Zustand)
- No hardcoded pixel values in Tailwind (use design system tokens)
```

### backend/CLAUDE.md

```markdown
# Backend API — CLAUDE.md

This directory contains the Node.js/Express API server.

## Commands
- Dev: `npm run dev` (port 4000, hot reload with tsx watch)
- Test: `npm test` (no DB required — uses mocks)
- Test with DB: `npm run test:integration` (requires test DB in .env.test)
- Coverage: `npm run test:coverage` (must stay above 80%)
- Lint: `npm run lint`

## Architecture
Routes → Controllers → Services → Repositories → Database

- **Routes**: Express router only — no logic
- **Controllers**: Parse request, validate, call service, format response
- **Services**: Business logic, orchestrates repositories
- **Repositories**: Database queries only, returns domain objects

## Error Handling
All errors must flow through `src/middleware/errorHandler.ts`.
Throw `AppError` (from `src/utils/AppError.ts`) for known errors:
```typescript
throw new AppError("User not found", 404, "USER_NOT_FOUND");
```

## Authentication
- All routes require authentication by default
- Mark public routes with `router.get("/health", publicRoute, handler)`
- JWT validated in `src/middleware/authenticate.ts`
- User attached to `req.user` after authentication

## Database
- Connection pool via `src/db/pool.ts` (max 10 connections)
- All queries in `src/repositories/`
- Parameterized queries only — no string interpolation
- Transactions for multi-table writes via `pool.transaction()`

## Do Not
- No `require()` — use ES modules import
- No business logic in routes or controllers
- No database queries outside repositories
- No environment variables read outside src/config/index.ts
```

### infrastructure/CLAUDE.md

```markdown
# Infrastructure — CLAUDE.md

This directory contains Terraform for AWS infrastructure.

## Commands
- Plan: `terraform plan -var-file=vars/staging.tfvars`
- Apply staging: `terraform apply -var-file=vars/staging.tfvars`
- Format: `terraform fmt -recursive`
- Validate: `terraform validate`
- Lint: `tflint`

## AWS Account Layout
- production: account ID 123456789012
- staging: account ID 234567890123
- shared-services: account ID 345678901234 (ECR, Route53, etc.)

## Conventions
- One module per AWS service: `modules/rds/`, `modules/ecs/`, etc.
- Environments: `environments/staging/`, `environments/production/`
- Variable files: `vars/staging.tfvars`, `vars/production.tfvars`
- State: Terraform Cloud (do not change backend configuration without approval)
- Tagging: all resources must have `Environment`, `Service`, `Owner` tags

## Security Rules
- S3 buckets: block public access enabled by default
- Security groups: no 0.0.0.0/0 ingress except ALB on 80/443
- RDS: no public accessibility
- Secrets: use SSM Parameter Store, never in tfvars files

## Do Not
- Do NOT apply to production directly — PRs only, requires 2 approvals
- Do NOT hardcode account IDs in module code (use variables)
- Do NOT create IAM users (use roles and instance profiles)
- Do NOT delete state files
```

### services/auth/CLAUDE.md

```markdown
# Auth Service — CLAUDE.md

Microservice responsible for authentication and session management only.

## Commands
- Dev: `docker compose up auth-service`
- Test: `go test ./...`
- Build: `go build ./cmd/auth-service/`
- Lint: `golangci-lint run`

## This Service Owns
- JWT token issuance and validation
- OAuth 2.0 flows (Google, GitHub)
- Session creation and expiry
- Password hashing and verification

## This Service Does NOT Own
- User profile data → user-service
- Authorization / role checking → permissions-service
- Email sending → notification-service

## Events Published (RabbitMQ)
- `auth.user.login` — user successfully authenticated
- `auth.user.logout` — user session ended
- `auth.token.refreshed` — access token refreshed

## JWT Claims
```json
{
  "sub": "user_ulid",
  "org": "org_ulid",
  "roles": ["member"],
  "jti": "token_id",
  "exp": 1234567890
}
```

## Do Not
- Do NOT fetch user profile data (call user-service if needed)
- Do NOT check authorization (that is permissions-service's job)
- Do NOT issue tokens without verifying the credential
- Do NOT store plain-text passwords (bcrypt with cost 12)
```

---

*A CLAUDE.md that is terse, accurate, and current is worth ten times one that is comprehensive but stale. When in doubt, less is more — Claude fills in reasonable defaults. Only write down what Claude would otherwise get wrong.*

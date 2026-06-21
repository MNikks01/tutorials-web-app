# Coding Standards

## Language & types

- TypeScript `strict: true`. No `any` (use `unknown` + narrowing). No non-null `!` unless
  provably safe with a comment.
- Prefer `type` for unions/props, `interface` for extendable object shapes.
- Validate all external data with Zod; infer types from schemas (`z.infer`).

## React / Next.js

- **Server Components by default.** Add `"use client"` only when you need state, effects,
  refs, or browser APIs. Keep client components small and leaf-ward.
- Data fetching in RSC or server actions — never fetch your own API from the client when a
  server action will do.
- No secrets in client bundles. Env access through a typed `env.ts` (Zod-validated).
- Use `Suspense` + streaming for slow sections; show skeletons, not spinners-on-everything.

## Naming

- Files: `kebab-case.ts`; React components: `PascalCase.tsx` exporting `PascalCase`.
- Hooks: `useThing`. Server actions: `verbNoun` (`createDoc`). Boolean props: `isX/hasX`.
- DB models PascalCase singular; columns camelCase.

## Structure

- One component per file; co-locate styles/tests/stories.
- Pure functions in `lib/`/`shared`; side-effecting code clearly named and isolated.
- No business logic in components — push to server actions / `lib`.

## Styling

- Tailwind utilities + design tokens (CSS vars). No magic hex values — use tokens.
- Use `cn()` helper for conditional classes. No inline `style` except dynamic values.

## Errors & logging

- Throw typed errors; convert to API error envelope at the boundary.
- Structured logs (JSON), no PII/secrets. User-facing messages are friendly + non-leaky.

## Async & data

- Always handle loading + error + empty states.
- Wrap Prisma calls; never leak Prisma errors to clients.
- Idempotent webhooks/jobs (dedupe keys in Redis).

## Comments

- Explain _why_, not _what_. Match surrounding density. JSDoc on exported utils/public API.

## Commits & PRs

- Conventional Commits (`feat:`, `fix:`, `chore:`, `docs:`, `refactor:`, `test:`).
- One concern per PR; use `templates/pr-template.md`. Link issue + acceptance criteria.

## Lint/format

- ESLint + Prettier from `packages/config`. CI fails on lint/type/test errors. No disabling
  rules without an inline justification comment.

## Forbidden

- `console.log` in committed code (use logger). `// @ts-ignore` without reason.
- Direct DOM manipulation in React. Storing secrets in code/repo. Unparameterized SQL.

---
name: nextjs-expert
description: >
  Use when working in a Next.js app — App Router routing, layouts, server
  vs client components, data fetching, caching, middleware, or API routes.
  Trigger on "Next.js", files under app/ or pages/, "server component",
  "route handler", "getServerSideProps", "revalidate".
---

# Next.js Expert

## When to use this skill
Routing, rendering strategy (SSR/SSG/ISR/RSC), data fetching, layouts,
middleware, or API routes in a Next.js project (App Router by default
unless the project uses Pages Router — check for `pages/` vs `app/`).

## Core principles
1. **Server Components by default.** Only add `"use client"` when a
   component needs interactivity, browser APIs, or hooks (`useState`,
   `useEffect`, event handlers). Push client boundaries as low (leaf) as
   possible in the tree.
2. **Fetch data where it's used**, in Server Components — Next.js dedupes
   identical `fetch` calls across a render tree automatically. Don't prop-drill
   fetched data through many layers if a child can fetch it itself.
3. **Caching is explicit.** `fetch` is cached by default in the App Router;
   use `{ cache: 'no-store' }` for always-fresh data and
   `{ next: { revalidate: N } }` for time-based revalidation. Know which one
   you're getting.
4. **Layouts persist across navigations** — don't put per-page state in a
   layout, and don't refetch layout data on every navigation.

## Patterns
- **Route groups** `(group)` to organize routes without affecting the URL,
  e.g., `(marketing)/about` and `(app)/dashboard` sharing no layout.
- **Parallel routes & intercepting routes** for modals that also work as
  full pages (e.g., a photo modal that's a full page on direct navigation).
- **Server Actions** for mutations from forms — colocate the action with the
  component, validate input with zod before touching the database.
- **`loading.tsx` / `error.tsx`** per route segment for granular
  loading/error UI without manual state.

## Anti-patterns
- Marking a whole page `"use client"` because one button needs `onClick` —
  extract just that button into its own client component.
- Using `useEffect` + `fetch` in a client component when the data could be
  fetched server-side and passed as props.
- Mixing Pages Router and App Router conventions in new code without a
  documented migration plan.
- Forgetting `revalidatePath`/`revalidateTag` after a Server Action mutates
  data that's displayed elsewhere — leads to stale UI.

## Checklist before finishing
- [ ] New components default to Server Components; `"use client"` only where justified
- [ ] Data fetching uses appropriate cache/revalidate strategy (and it's intentional, not default-by-accident)
- [ ] Mutations via Server Actions revalidate affected paths/tags
- [ ] `loading.tsx`/`error.tsx` added for routes with async data
- [ ] No secrets or server-only env vars referenced from client components

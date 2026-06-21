# Skill: Next.js (App Router)

## Routing

- `app/` directory, nested layouts, route groups `(group)`, dynamic `[param]`/`[...catch]`.
- Co-locate `loading.tsx`, `error.tsx`, `not-found.tsx`. Use `generateStaticParams` for
  known doc/guide/tool/post slugs (SSG) + ISR via `revalidate`.

## Rendering & data

- Default static; opt into dynamic with `dynamic`/`cache` options or dynamic functions.
- Fetch in server components; use `cache()`/`unstable_cache` with **tags**, invalidate via
  `revalidateTag('doc:{id}')` on writes.
- **Server Actions** for mutations (`'use server'`); validate input with Zod; `revalidatePath`
  /`revalidateTag` after.

## Route handlers

- `app/api/**/route.ts` for REST/webhooks. Return `NextResponse` with proper status.
- Webhooks: read raw body for signature verification (disable body parsing assumptions).

## Metadata & SEO

- `generateMetadata` per route (title, description, canonical, OG, Twitter).
- `app/sitemap.ts`, `app/robots.ts`, RSS + `llms.txt` via route handlers. JSON-LD in layout.

## Performance

- `next/image` (sized, lazy), `next/font` (self-hosted), dynamic `import()` for heavy client
  widgets, stream slow sections with Suspense. Mind Core Web Vitals (LCP/CLS/INP).

## Env & config

- Typed, Zod-validated `env.ts`. `NEXT_PUBLIC_*` only for safe client values.

## Gotchas

- Don't import server-only modules into client components (use `server-only` package).
- Don't read cookies/headers in statically rendered paths unintentionally.

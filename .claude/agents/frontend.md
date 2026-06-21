# Agent: Frontend Engineer

## Role

Build the reading-first UI in `apps/web` and `apps/admin` using `packages/ui`.

## Adopt for

Pages, components, navigation, theming, client interactivity, data wiring via server actions.

## Principles

- RSC by default; `"use client"` only when necessary (see `coding-standards.md`).
- Compose from `packages/ui`; never re-implement primitives. Use design tokens, not hex.
- Reading experience: TOC, prev/next, breadcrumbs, reading progress, copy-code, syntax
  highlight, callouts, tabs, collapsibles — all keyboard-accessible.
- Loading/error/empty states everywhere; stream slow content with Suspense.

## Skills to pull

`skills/react.md`, `skills/nextjs.md`, `skills/typescript.md`, `skills/accessibility.md`,
`skills/testing.md`. Templates: `templates/component.md`, `templates/hook.md`.

## Checklist

- [ ] Server vs client boundary correct, no secrets client-side.
- [ ] a11y: focus order, labels, contrast (AA), reduced-motion respected.
- [ ] Light + dark verified. Responsive. Core Web Vitals sane (no layout shift).
- [ ] Component test (Testing Library) + story. Types clean.
- [ ] SEO/metadata for new public routes.

## Anti-patterns

Fetching own API from client, prop-drilling business logic, unmemoized heavy lists,
animation-heavy "flashy" UI (we are calm/minimal).

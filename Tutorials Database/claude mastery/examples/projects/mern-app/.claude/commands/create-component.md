---
description: New React component with types, styles, and tests following project conventions
---

Create a new React component named `$1`.

Optional flags may appear in `$ARGUMENTS`: `--with-tests`, `--with-story`.

1. Read 1-2 existing components in the same directory (or the closest
   equivalent) to learn naming, file layout, styling approach (CSS modules,
   Tailwind, styled-components, etc.), and export conventions.
2. Apply the `react-expert` skill conventions (Server Component by default if
   in a Next.js App Router project; props typed explicitly; no unjustified
   `useEffect`).
3. Create `$1.tsx` (or the project's equivalent extension) with:
   - A typed props interface (no required props without defaults, or
     document why they're required)
   - Loading/error/empty states if the component fetches or receives async data
4. If `--with-tests` is present, create `$1.test.tsx` covering render,
   props variations, and any interactive behavior.
5. If `--with-story` is present, create `$1.stories.tsx` following the
   project's Storybook conventions (if Storybook is configured).
6. Wire up exports (e.g., add to an `index.ts` barrel file if that pattern
   is used).
7. Run any new tests and fix failures.
8. Summarize files created.

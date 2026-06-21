# Skill: TailwindCSS

Utility-first styling driven by design tokens. Preset in `@docshub/config/tailwind/preset.ts`;
tokens in `@docshub/ui/styles/tokens.css`. See `docs/12-design-system.md`.

## Token-driven, not hex

- Colors map to CSS variables: `bg`, `surface`, `fg`, `muted`, `border`, `accent`,
  `accent-fg`, `success`, `warning`, `danger`, `code-bg`. Use `bg-bg`, `text-fg`,
  `border-border`, etc. **Never** hardcode hex — light/dark is driven by `:root` / `.dark`.
- Spacing on a 4px scale; `max-w-prose` (~72ch) for reading width; `font-sans`/`font-mono` via
  CSS-var fonts.

## Conventions

- Conditional classes via `cn()` (clsx + tailwind-merge) from `@docshub/ui` — last utility
  wins, so variant maps merge cleanly.
- `darkMode: 'class'` (via `next-themes`). Respect `prefers-reduced-motion` (handled in tokens).
- Prettier orders classes (`prettier-plugin-tailwindcss`) — don't hand-sort.
- Component visual variants: a `Record<Variant, string>` of token classes (see `ui` Button).

## Accessibility

Visible focus ring (`ring-accent` + offset), AA contrast both themes (tokens are pre-checked),
don't remove outlines without a replacement. See `skills/accessibility.md`.

## Where styles live

`packages/ui` owns primitives + tokens; apps compose. Global prose + syntax-highlight styles
are in `apps/web/app/globals.css` (`.prose-docs`, `.hljs-*`, theme-aware via tokens).

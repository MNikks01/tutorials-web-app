# 12 — Design System

Reading-first documentation design, redesigned around a **plum → mauve** brand palette
(`#1A1A1D · #3B1C32 · #6A1E55 · #A64D79`). Dark is the default theme; both themes share one
design language. Tokens are CSS variables in `packages/ui/src/styles/tokens.css`, surfaced to
Tailwind via `packages/config/tailwind/preset.ts`. **Never hardcode hex in components — use the
token utilities** (`bg-surface-2`, `text-fg-muted`, `border-code-border`, …).

Reading comfort outranks brand saturation: every text/background pair is tuned for WCAG AA
(≥ 4.5:1 body, ≥ 3:1 large/UI). The mauve accent (`#C77DA1` dark / `#8A2A6E` light) is the one
value that works both as link text on the page **and** as a button fill, which keeps the system
small.

## 1. Color tokens (semantic, per theme)

| Role                       | Token                                                                             | Dark (default)                          | Light                                   |
| -------------------------- | --------------------------------------------------------------------------------- | --------------------------------------- | --------------------------------------- |
| Page                       | `--bg`                                                                            | `#1A1A1D`                               | `#FBF9FB`                               |
| Zebra/well                 | `--bg-subtle`                                                                     | `#161518`                               | `#F3EDF1`                               |
| Panel/sidebar              | `--surface`                                                                       | `#221620`                               | `#F4EEF2`                               |
| Card/code header           | `--surface-2`                                                                     | `#2C1D28`                               | `#ECE2E9`                               |
| Hover well                 | `--surface-3`                                                                     | `#382433`                               | `#E3D5DF`                               |
| Primary text               | `--fg`                                                                            | `#ECE6EC`                               | `#241A21`                               |
| Secondary                  | `--fg-muted` / `--muted`                                                          | `#B8A9B4`                               | `#695863`                               |
| Tertiary                   | `--fg-subtle`                                                                     | `#8F7F8B`                               | `#8A7A84`                               |
| Divider                    | `--border`                                                                        | `#3A2A37`                               | `#E6DAE2`                               |
| Strong divider             | `--border-strong`                                                                 | `#503C4C`                               | `#D3C3CD`                               |
| Accent / primary           | `--accent` / `--primary`                                                          | `#C77DA1`                               | `#8A2A6E`                               |
| On accent                  | `--accent-fg`                                                                     | `#1A1A1D`                               | `#FFFFFF`                               |
| Accent hover/active        | `--accent-hover` / `--accent-active`                                              | `#D896B6` / `#B06A8C`                   | `#76225D` / `#6A1E55`                   |
| Accent tint                | `--accent-subtle`                                                                 | `#2E1C28`                               | `#F6E8F1`                               |
| Deep brand                 | `--secondary`                                                                     | `#6A1E55`                               | `#6A1E55`                               |
| Success/Warning/Error/Info | `--success` `--warning` `--danger` `--info`                                       | `#5BBF86` `#E0A85A` `#F0716E` `#7FB0E6` | `#18794A` `#8A5A12` `#B4271F` `#1F5298` |
| Code                       | `--code-bg` `--code-header` `--code-border` `--code-inline-bg` `--code-inline-fg` | plum-dark set                           | plum-light set                          |
| Focus ring                 | `--ring`                                                                          | `#C77DA1`                               | `#8A2A6E`                               |

Elevation: `--shadow-sm|md|lg`. Selection: `--selection`. Each status color also has a
`--*-subtle` tint for callout/badge backgrounds.

## 2. Theme system

next-themes with `attribute="class"`, `defaultTheme="dark"`, `themes=['light','dark']`. Dark
tokens live on `:root, .dark`; light on `.light`. Admin renders dark (no toggle). `color-scheme`
is set per theme so native controls match.

## 3. Typography

- **Sans (UI + body):** Inter via `next/font` (`--font-inter`) — neutral, large x-height,
  excellent at small sizes and long reads (the workhorse of modern docs).
- **Mono (code):** JetBrains Mono (`--font-mono-jetbrains`) — generous spacing, clear `0`/`O`,
  designed for code.
- **Reading scale** (`.prose-docs`): body 17px (18px ≥ lg), line-height **1.8**, measure capped
  at `max-w-prose` (72ch ≈ 70–80 chars). Headings H1 40–48px / H2 32–36px (hairline rule) / H3
  24px / H4 20px, tight tracking, balanced wrapping. Named scale tokens (`text-h1…`, `text-body`)
  live in the preset.

## 4. Components

- **Code blocks** — bordered, rounded card with a **chrome header** (language label + copy
  button) over a dedicated `--code-bg`; syntax theme mapped to tokens.
- **Inline code** — tinted bg + border + accent text; never reads as body.
- **Tables** — wrapped for horizontal scroll on mobile, zebra rows, surfaced header.
- **Callouts** (`@docshub/ui`) — `note · info · tip · success · warning · danger`, color-coded
  left border + tint + icon.
- **Buttons** — `primary · secondary · outline · ghost · danger` × `sm/md/lg`.
- **Cards** — `surface-2` + `shadow-sm`, hover lifts to `shadow-md` + `-translate-y-0.5`.
- **Layout** — 3-pane docs: left nav rail (divider, independent scroll, active = accent-subtle),
  centered measure-capped content, right context rail (TOC, `border-l`).

## 5. Accessibility

WCAG AA contrast throughout; visible 2px focus ring (offset via box-shadow) on every focusable;
`prefers-reduced-motion` honoured; semantic landmarks + `aria-current` for active nav.

## 6. Responsive

Mobile (≤ md): rails hidden, content full-width, code scrolls horizontally, tables scroll inside
their wrapper, no page overflow. Tablet (md–lg): two-pane. Desktop (≥ lg): full three-pane.
Drawer navigation for the left rail on mobile is the next iteration.

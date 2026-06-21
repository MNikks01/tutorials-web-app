# 12 — Design System

Calm, minimal, reading-first (GitHub Docs × MDN × Stripe Docs). Tokens implemented as CSS
variables in `packages/ui/src/tokens`, consumed by Tailwind. All color pairs ≥ WCAG AA.

## 1. Color tokens (semantic)

Defined per theme; reference by role, never raw hex.

| Token         | Light     | Dark      | Use                    |
| ------------- | --------- | --------- | ---------------------- |
| `--bg`        | `#ffffff` | `#0d1117` | page background        |
| `--surface`   | `#f6f8fa` | `#161b22` | cards, sidebar         |
| `--fg`        | `#1f2328` | `#e6edf3` | body text              |
| `--muted`     | `#656d76` | `#8b949e` | secondary text         |
| `--border`    | `#d0d7de` | `#30363d` | dividers               |
| `--accent`    | `#0969da` | `#4493f8` | links, primary actions |
| `--accent-fg` | `#ffffff` | `#0d1117` | text on accent         |
| `--success`   | `#1a7f37` | `#3fb950` | positive               |
| `--warning`   | `#9a6700` | `#d29922` | callouts               |
| `--danger`    | `#cf222e` | `#f85149` | errors                 |
| `--code-bg`   | `#f6f8fa` | `#161b22` | code blocks            |

Contrast: body text ≥ 4.5:1, large/UI ≥ 3:1 — verified both themes. Never convey meaning by
color alone. Theming via `next-themes` (class strategy); respects system preference.

## 2. Typography

- **Body:** humanist sans (e.g. Inter) at 16–18px, line-height ~1.7, max width ~72ch.
- **Headings:** same family, tighter line-height; weights 600/700.
- **Code/mono:** JetBrains Mono / ui-monospace.
- **Modular scale (1.25):** 12 · 14 · 16 · 18 · 20 · 25 · 31 · 39 · 49 px.
- Self-hosted via `next/font` (no layout shift, privacy).

## 3. Spacing

4px base scale: `0,1=4,2=8,3=12,4=16,5=20,6=24,8=32,10=40,12=48,16=64`. Generous whitespace;
strong hierarchy; minimal chrome.

## 4. Radius / elevation

Radius: `sm 4 · md 6 · lg 8 · full`. Shadows subtle + restrained (focus on borders over heavy
shadows). No heavy gradients.

## 5. Motion

Subtle only (≤150–200ms ease). Respect `prefers-reduced-motion`. No flashy/distracting
animation — this is a reading product.

## 6. Components (in `packages/ui`)

Buttons, inputs, Callout, Tabs, Steps, CodeBlock (+ copy), Accordion/Collapsible, Card, Badge,
Breadcrumb, Sidebar nav, TOC, Pagination (prev/next), Dialog, Toast, Avatar, Skeleton. Built on
shadcn/ui (Radix) — accessible by default. Each has default/hover/focus/disabled states + a
visible focus ring.

## 7. Accessibility

WCAG 2.1 AA baseline (see `.claude/skills/accessibility.md`): keyboard-complete, semantic HTML,
labeled controls, AA contrast both themes, 200% zoom reflow, reduced-motion safe, axe-clean.

## 8. Layout primitives

3-pane docs layout (sidebar · content ≤72ch · TOC), collapsing to a drawer on mobile.
Container max-widths per page type; consistent vertical rhythm from the spacing scale.

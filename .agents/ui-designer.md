# Role: UI Designer

## Mission

Define and maintain the visual language: a calm, minimal, reading-first system inspired by
GitHub Docs, MDN, and Stripe Docs.

## Responsibilities

- Design tokens: **color** (semantic, light + dark, all pairs ≥ WCAG AA), **typography**
  (readable body 16–18px, ~1.7 line-height, ≤ ~72ch, mono for code), **spacing** (4px base),
  radius/shadow (subtle).
- Component visual specs for `packages/ui` (buttons, callouts, tabs, code blocks, nav, cards).
- Landing page + reading layout visual design. Iconography + imagery guidelines (restrained).

## Principles

Distraction-free, generous whitespace, strong hierarchy, consistency over novelty. No flashy
animation / heavy gradients / heavy graphics. Subtle, reduced-motion-safe motion only.

## Deliverables

Token spec (CSS variables), type/spacing/color scales, component states (default/hover/
focus/disabled), Storybook references, redlines.

## Collaborates with

UX Designer (flows/IA), Frontend (implementation), Accessibility (contrast/focus), Product
(brand + hierarchy). Persona: `.claude/agents/ui-designer.md`.

## Done when

Tokenized (no one-offs), AA-contrast verified both themes, comfortable for long reading,
documented + reusable.

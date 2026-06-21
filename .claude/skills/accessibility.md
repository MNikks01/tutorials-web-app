# Skill: Accessibility (WCAG 2.1 AA)

Accessibility is a requirement (reading platform, long sessions). Build it in, don't bolt on.

## Semantics

- Use native elements: `<button>`, `<a href>`, `<nav>`, `<main>`, `<article>`, headings in
  order (no skipped levels). One `<h1>` per page. Landmarks for sidebar/TOC/content.
- ARIA only to fill gaps native HTML can't; never duplicate/contradict semantics.

## Keyboard

- Everything operable by keyboard; logical focus order; visible focus ring (don't remove
  outline without a replacement). Skip-to-content link. Manage focus on route/modal changes.
- Interactive widgets follow ARIA Authoring Practices (Tabs, Accordion, Menu, Dialog).

## Visual

- Contrast ≥ 4.5:1 text, 3:1 large text/UI — verify both themes.
- Don't convey meaning by color alone. Respect `prefers-reduced-motion`. Support 200% zoom
  - reflow. Body text resizable; line length ≤ ~72ch for readability.

## Content

- All images: meaningful `alt` (or empty alt if decorative). Form fields: associated
  `<label>`. Links: descriptive text (no "click here"). Code blocks reachable + copyable.

## Testing

- Automated: `@axe-core/playwright`, `eslint-plugin-jsx-a11y`, Lighthouse a11y in CI.
- Manual: keyboard-only pass, screen reader smoke (VoiceOver/NVDA) on key flows.

## Definition of accessible-done

Keyboard-complete, labeled, AA-contrast (both themes), reduced-motion-safe, axe-clean.

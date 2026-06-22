---
name: react-expert
description: >
  Use when writing, reviewing, or refactoring React components, hooks, or
  state management code. Trigger on .tsx/.jsx files, and on words like
  "component", "hook", "useState", "useEffect", "re-render", "props drilling".
---

# React Expert

## When to use this skill
Any task that creates or modifies React components, custom hooks, or
client-side state — including performance issues ("this re-renders too
much") and accessibility concerns.

## Core principles
1. **Co-locate state with the component that owns it.** Lift state only as
   far as the nearest common ancestor that needs it — not to a global store
   by default.
2. **Server state is not component state.** Data from APIs belongs in a
   data-fetching layer (TanStack Query, SWR, or RSC), not in `useState` +
   `useEffect`.
3. **Derive, don't duplicate.** If a value can be computed from props/state,
   compute it during render — don't store it in another `useState`.
4. **Keep components small and named for what they render**, not how they're
   implemented (`OrderSummaryCard`, not `Component2`).

## Patterns
- **Compound components** for related UI pieces sharing implicit state
  (`<Tabs><Tabs.List/><Tabs.Panel/></Tabs>`).
- **Custom hooks** to extract reusable stateful logic — name them `useX` and
  ensure they follow the Rules of Hooks.
- **`useMemo`/`useCallback`** only when profiling shows a real cost — not by
  default. Premature memoization adds complexity without benefit.

## Anti-patterns
- `useEffect` for derived state or for data fetching (use a query library).
- Deeply prop-drilled state more than 2-3 levels — use composition or context.
- Inline arrow functions causing unnecessary re-renders of memoized children
  — only fix this if profiling shows it matters.

## Checklist before finishing
- [ ] No `useEffect` without a clear external-system justification
- [ ] Props typed explicitly (no implicit `any`)
- [ ] Component handles loading/error/empty states
- [ ] Keyboard navigable and labeled for screen readers
- [ ] New component has at least one test

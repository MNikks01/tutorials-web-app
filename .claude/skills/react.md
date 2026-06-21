# Skill: React

## Core stance

RSC-first. A component is a server component unless it needs interactivity. Keep client
components small and at the leaves.

## Do

- Lift data fetching to the server; pass plain serializable props to client components.
- Co-locate state with the component that needs it; lift only when shared.
- Derive, don't duplicate state. Compute during render instead of syncing via effects.
- Use `useEffect` only for true external synchronization (subscriptions, non-React widgets).
- Memoize (`useMemo`/`useCallback`/`React.memo`) only for measured hot paths or stable
  identities passed to memoized children.
- Stable, meaningful `key`s (never array index for dynamic lists).
- Controlled inputs; `<form>` + server actions for mutations.
- Error boundaries around risky subtrees; `Suspense` for async + streaming.

## Don't

- Don't fetch in effects when a server component/action can do it.
- Don't store derivable values in state. Don't mutate props/state. No index keys.
- No giant "god" components — split by responsibility.

## Patterns

- Compound components for flexible UIs (Tabs, Accordion via `packages/ui`).
- Custom hooks for reusable client logic (`templates/hook.md`).
- Render-as-you-fetch with Suspense boundaries + skeletons.

## Testing

Testing Library, query by role/label, assert behavior. See `skills/testing.md`.

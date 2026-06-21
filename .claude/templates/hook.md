# Template: Custom Hook

Client-only logic reuse. File starts with `"use client"` in the consuming component, not the
hook file itself (hooks are imported into client components).

```ts
// apps/web/lib/hooks/use-reading-progress.ts
import { useEffect, useState } from 'react'

/**
 * Tracks vertical reading progress (0–100) of a target element.
 * Returns the percentage scrolled through the element's content.
 */
export function useReadingProgress(targetId: string): number {
  const [progress, setProgress] = useState(0)

  useEffect(() => {
    const el = document.getElementById(targetId)
    if (!el) return

    const onScroll = () => {
      const { top, height } = el.getBoundingClientRect()
      const scrolled = Math.min(Math.max(-top, 0), height)
      const pct = height > 0 ? Math.round((scrolled / height) * 100) : 0
      setProgress(pct)
    }

    onScroll()
    window.addEventListener('scroll', onScroll, { passive: true })
    window.addEventListener('resize', onScroll)
    return () => {
      window.removeEventListener('scroll', onScroll)
      window.removeEventListener('resize', onScroll)
    }
  }, [targetId])

  return progress
}
```

## Rules

- [ ] Name `useX`. Typed inputs/outputs. [ ] Clean up every subscription/listener in the
      effect return. [ ] No effect when a derived value or server data would do.
- [ ] Stable deps array (no missing/extra deps). [ ] Unit-tested with Testing Library
      `renderHook`.

```

```

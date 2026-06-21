# Template: Component

Server component by default. Add `"use client"` only for interactivity.

```tsx
// packages/ui/src/components/callout.tsx  (or apps/*/components/...)
import { type ReactNode } from 'react'
import { cn } from '@docshub/ui/lib/cn'

type CalloutVariant = 'note' | 'tip' | 'warning'

interface CalloutProps {
  variant?: CalloutVariant
  title?: string
  children: ReactNode
  className?: string
}

const variantStyles: Record<CalloutVariant, string> = {
  note: 'border-border bg-muted text-fg',
  tip: 'border-accent/40 bg-accent/10 text-fg',
  warning: 'border-warning/50 bg-warning/10 text-fg',
}

export function Callout({ variant = 'note', title, children, className }: CalloutProps) {
  return (
    <aside
      role="note"
      className={cn(
        'rounded-md border p-4 text-sm leading-relaxed',
        variantStyles[variant],
        className,
      )}
    >
      {title ? <p className="mb-1 font-medium">{title}</p> : null}
      {children}
    </aside>
  )
}
```

## Checklist

- [ ] Typed props (no `any`); sensible defaults. [ ] Uses tokens via Tailwind, not hex.
- [ ] Accessible (semantic element/role, labels, keyboard, contrast both themes).
- [ ] Loading/error/empty handled if it fetches. [ ] Test + story co-located.
- [ ] `"use client"` only if it needs state/effects/refs/browser APIs.

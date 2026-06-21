import { type ReactNode } from 'react'
import { cn } from '../lib/cn'

type CalloutVariant = 'note' | 'tip' | 'warning'

export interface CalloutProps {
  variant?: CalloutVariant
  title?: string
  children: ReactNode
  className?: string
}

const variantStyles: Record<CalloutVariant, string> = {
  note: 'border-border bg-surface',
  tip: 'border-accent/40 bg-accent/10',
  warning: 'border-warning/50 bg-warning/10',
}

export function Callout({ variant = 'note', title, children, className }: CalloutProps) {
  return (
    <aside
      role="note"
      className={cn(
        'text-fg rounded-md border p-4 text-sm leading-relaxed',
        variantStyles[variant],
        className,
      )}
    >
      {title ? <p className="mb-1 font-medium">{title}</p> : null}
      {children}
    </aside>
  )
}

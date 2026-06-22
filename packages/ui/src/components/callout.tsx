import { type ReactNode } from 'react'
import { cn } from '../lib/cn'

type CalloutVariant = 'note' | 'info' | 'tip' | 'success' | 'warning' | 'danger'

export interface CalloutProps {
  variant?: CalloutVariant
  title?: string
  children: ReactNode
  className?: string
}

// Color-coded accents driven by design tokens (left border + tinted surface + icon color).
const VARIANTS: Record<CalloutVariant, { wrap: string; icon: string; label: string }> = {
  note: { wrap: 'border-l-border-strong bg-surface', icon: 'text-fg-muted', label: 'Note' },
  info: { wrap: 'border-l-info bg-info-subtle', icon: 'text-info', label: 'Info' },
  tip: { wrap: 'border-l-accent bg-accent-subtle', icon: 'text-accent', label: 'Tip' },
  success: {
    wrap: 'border-l-success bg-success-subtle',
    icon: 'text-success',
    label: 'Success',
  },
  warning: {
    wrap: 'border-l-warning bg-warning-subtle',
    icon: 'text-warning',
    label: 'Warning',
  },
  danger: { wrap: 'border-l-danger bg-danger-subtle', icon: 'text-danger', label: 'Danger' },
}

const ICONS: Record<CalloutVariant, string> = {
  note: '✎',
  info: 'ℹ',
  tip: '💡',
  success: '✓',
  warning: '⚠',
  danger: '⚠',
}

export function Callout({ variant = 'note', title, children, className }: CalloutProps) {
  const v = VARIANTS[variant]
  return (
    <aside
      role="note"
      className={cn(
        'text-fg my-6 flex gap-3 rounded-lg border border-l-4 p-4 text-[0.95rem] leading-relaxed',
        'border-border',
        v.wrap,
        className,
      )}
    >
      <span className={cn('mt-0.5 shrink-0 text-base', v.icon)} aria-hidden>
        {ICONS[variant]}
      </span>
      <div className="min-w-0">
        <p className={cn('mb-1 font-semibold', v.icon)}>{title ?? v.label}</p>
        <div className="text-fg-muted [&_a]:text-accent [&>:last-child]:mb-0">{children}</div>
      </div>
    </aside>
  )
}

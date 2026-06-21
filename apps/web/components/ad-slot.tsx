import Link from 'next/link'

/** Placeholder ad unit. Hidden for entitled (ads-disabled) users. See docs/01 business model. */
export function AdSlot({ hidden, label = 'Advertisement' }: { hidden: boolean; label?: string }) {
  if (hidden) return null
  return (
    <div className="border-border bg-surface text-muted my-8 rounded-md border border-dashed p-6 text-center text-xs">
      {label} ·{' '}
      <Link href="/pricing" className="text-accent hover:underline">
        Go ad-free with Pro
      </Link>
    </div>
  )
}

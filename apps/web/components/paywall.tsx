import Link from 'next/link'
import { Callout, cn } from '@docshub/ui'

/** Shown in place of premium body content for non-entitled readers. See docs/11. */
export function Paywall() {
  return (
    <div className="my-8">
      <Callout variant="tip" title="This is premium content">
        <p className="mb-3">
          Upgrade to Pro to read premium pages, download full docs and offline bundles, and remove
          ads.
        </p>
        <Link
          href="/pricing"
          className={cn(
            'inline-flex h-9 items-center justify-center rounded-md px-4 text-sm font-medium',
            'bg-accent text-accent-fg hover:opacity-90',
          )}
        >
          See Pricing
        </Link>
      </Callout>
    </div>
  )
}

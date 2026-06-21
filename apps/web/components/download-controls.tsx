import { requestDocBundle } from '@/lib/downloads-actions'

interface DownloadControlsProps {
  docId: string
  docSlug: string
  pageSlug: string
  /** True when the current page is premium and the reader is not entitled. */
  locked: boolean
  /** True when the reader can download full bundles (active Pro). */
  canBundle: boolean
}

export function DownloadControls({
  docId,
  docSlug,
  pageSlug,
  locked,
  canBundle,
}: DownloadControlsProps) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      {!locked ? (
        <a
          href={`/api/downloads/page?doc=${encodeURIComponent(docSlug)}&page=${encodeURIComponent(pageSlug)}`}
          className="border-border hover:border-accent rounded-md border px-3 py-1.5 text-xs font-medium"
        >
          Download page (.md)
        </a>
      ) : null}

      <form action={requestDocBundle.bind(null, docId)}>
        <button
          type="submit"
          className="border-border hover:border-accent rounded-md border px-3 py-1.5 text-xs font-medium"
          title={canBundle ? 'Download all pages as a zip' : 'Pro feature'}
        >
          Download full doc (.zip){canBundle ? '' : ' · Pro'}
        </button>
      </form>

      <a
        href={`/api/downloads/doc-pdf?doc=${encodeURIComponent(docSlug)}`}
        className="border-border hover:border-accent rounded-md border px-3 py-1.5 text-xs font-medium"
        title={canBundle ? 'Download as PDF' : 'Pro feature'}
      >
        Download PDF{canBundle ? '' : ' · Pro'}
      </a>
    </div>
  )
}

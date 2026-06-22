import type { Metadata } from 'next'
import { getPdfsByCollection } from '@/lib/pdf-assets'
import { requestPdf } from '@/lib/pdf-actions'
import { Breadcrumbs } from '@/components/breadcrumbs'

export const dynamic = 'force-dynamic'

export const metadata: Metadata = {
  title: 'Downloads',
  description: 'Offline PDF copies of courses and reference material.',
  alternates: { canonical: '/downloads' },
}

function mb(bytes: number): string {
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`
}

export default function DownloadsPage() {
  const groups = getPdfsByCollection()
  const total = groups.reduce((n, g) => n + g.pdfs.length, 0)

  return (
    <div className="mx-auto max-w-4xl px-4 py-10">
      <Breadcrumbs items={[{ label: 'Home', href: '/' }, { label: 'Downloads' }]} />
      <h1 className="mt-4 text-3xl font-bold">Downloads</h1>
      <p className="text-muted mt-2">
        {total} offline PDF{total === 1 ? '' : 's'}. Sign in to download.
      </p>

      {groups.length === 0 ? (
        <p className="text-muted mt-10">No downloads available yet.</p>
      ) : (
        <div className="mt-8 space-y-8">
          {groups.map((g) => (
            <section key={g.collection}>
              <h2 className="text-lg font-semibold">{g.collection}</h2>
              <ul className="mt-3 space-y-2">
                {g.pdfs.map((a) => (
                  <li key={a.id}>
                    <form action={requestPdf.bind(null, a.id)}>
                      <button
                        type="submit"
                        className="border-border hover:border-accent flex w-full items-center justify-between rounded-md border px-3 py-2 text-left text-sm"
                      >
                        <span>⬇ {a.title}</span>
                        <span className="text-muted text-xs">{mb(a.bytes)}</span>
                      </button>
                    </form>
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>
      )}
    </div>
  )
}

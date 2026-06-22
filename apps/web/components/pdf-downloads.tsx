import { getPdfsForDoc } from '@/lib/pdf-assets'
import { requestPdf } from '@/lib/pdf-actions'

function mb(bytes: number): string {
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`
}

/** Lists a course's downloadable PDFs. Renders nothing for courses without any. */
export function PdfDownloads({ docSlug }: { docSlug: string }) {
  const pdfs = getPdfsForDoc(docSlug)
  if (pdfs.length === 0) return null

  return (
    <section className="border-border mt-12 border-t pt-6">
      <h2 className="text-lg font-semibold">Course PDF downloads</h2>
      <p className="text-muted mt-1 text-sm">Offline copies of this course. Sign in to download.</p>
      <ul className="mt-3 space-y-2">
        {pdfs.map((a) => (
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
  )
}

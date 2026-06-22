import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { Link } from '@/i18n/navigation'
import { getCertificateBySerial } from '@/lib/queries/courses'

export const dynamic = 'force-dynamic'

type Params = Promise<{ serial: string }>

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const { serial } = await params
  const cert = await getCertificateBySerial(serial)
  if (!cert) return { title: 'Certificate not found' }
  return {
    title: `Certificate · ${cert.doc.title}`,
    description: `Certificate of completion for ${cert.doc.title}.`,
  }
}

export default async function CertificatePage({ params }: { params: Params }) {
  const { serial } = await params
  const cert = await getCertificateBySerial(serial)
  if (!cert) notFound()

  return (
    <div className="mx-auto max-w-2xl px-4 py-16">
      <div className="border-accent rounded-xl border-2 p-10 text-center">
        <p className="text-muted text-xs uppercase tracking-[0.2em]">Certificate of Completion</p>
        <p className="mt-6 text-sm">This certifies that</p>
        <p className="mt-1 text-2xl font-bold">{cert.user.name ?? 'A DocsHub learner'}</p>
        <p className="mt-4 text-sm">has successfully completed</p>
        <p className="mt-1 text-xl font-semibold">
          <Link href={`/docs/${cert.doc.slug}`} className="hover:text-accent">
            {cert.doc.title}
          </Link>
        </p>
        <p className="text-muted mt-8 text-xs">
          Issued {cert.issuedAt.toLocaleDateString('en-US', { dateStyle: 'long' })}
        </p>
        <p className="text-muted mt-1 text-xs">Serial: {cert.serial}</p>
      </div>
      <p className="text-muted mt-4 text-center text-xs">
        Verify this certificate by its serial at this URL.
      </p>
    </div>
  )
}

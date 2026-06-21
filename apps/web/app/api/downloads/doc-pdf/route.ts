import { NextResponse } from 'next/server'
import { prisma } from '@docshub/database'
import { canDownloadBundle } from '@docshub/shared'
import { getCurrentPlan } from '@/lib/current-user'
import { buildPdf } from '@/lib/pdf'

export const dynamic = 'force-dynamic'

/** Stream a full-doc PDF (Pro only). Generated on the fly — no S3 round-trip. */
export async function GET(req: Request) {
  const slug = new URL(req.url).searchParams.get('doc')
  if (!slug) {
    return NextResponse.json(
      { error: { code: 'INVALID_INPUT', message: 'doc required' } },
      { status: 422 },
    )
  }

  const plan = await getCurrentPlan()
  if (!canDownloadBundle(plan)) {
    return NextResponse.json(
      { error: { code: 'PAYMENT_REQUIRED', message: 'Downloads require a subscription' } },
      { status: 402 },
    )
  }

  const doc = await prisma.doc.findFirst({
    where: { slug, status: 'PUBLISHED', deletedAt: null },
    include: {
      pages: {
        where: { status: 'PUBLISHED', deletedAt: null },
        orderBy: { order: 'asc' },
        select: { title: true, mdx: true },
      },
    },
  })
  if (!doc) {
    return NextResponse.json(
      { error: { code: 'NOT_FOUND', message: 'Doc not found' } },
      { status: 404 },
    )
  }

  const pdf = await buildPdf(
    doc.title,
    doc.pages.map((p) => ({ heading: p.title, body: p.mdx })),
  )

  const bytes = new Uint8Array(pdf)
  return new NextResponse(new Blob([bytes], { type: 'application/pdf' }), {
    headers: {
      'Content-Type': 'application/pdf',
      'Content-Disposition': `attachment; filename="${doc.slug}.pdf"`,
    },
  })
}

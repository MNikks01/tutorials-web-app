import { NextResponse } from 'next/server'
import { prisma } from '@docshub/database'
import { canReadPremium } from '@docshub/shared'
import { getCurrentPlan } from '@/lib/current-user'

export const dynamic = 'force-dynamic'

/** Single-page download (free). Premium pages require an active subscription. */
export async function GET(req: Request) {
  const { searchParams } = new URL(req.url)
  const docSlug = searchParams.get('doc')
  const pageSlug = searchParams.get('page')
  if (!docSlug || !pageSlug) {
    return NextResponse.json(
      { error: { code: 'INVALID_INPUT', message: 'doc and page are required' } },
      { status: 422 },
    )
  }

  const page = await prisma.page.findFirst({
    where: { slug: pageSlug, status: 'PUBLISHED', deletedAt: null, doc: { slug: docSlug } },
    include: { doc: { select: { slug: true } } },
  })
  if (!page) {
    return NextResponse.json(
      { error: { code: 'NOT_FOUND', message: 'Page not found' } },
      { status: 404 },
    )
  }

  if (page.isPremium) {
    const plan = await getCurrentPlan()
    if (!canReadPremium(plan)) {
      return NextResponse.json(
        { error: { code: 'PAYMENT_REQUIRED', message: 'Premium content requires a subscription' } },
        { status: 402 },
      )
    }
  }

  const filename = `${page.doc.slug}-${page.slug}.md`
  return new NextResponse(page.mdx, {
    headers: {
      'Content-Type': 'text/markdown; charset=utf-8',
      'Content-Disposition': `attachment; filename="${filename}"`,
    },
  })
}

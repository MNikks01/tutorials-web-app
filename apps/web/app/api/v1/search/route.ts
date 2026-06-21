import { NextResponse } from 'next/server'
import { searchQuerySchema } from '@docshub/shared'
import { searchContent } from '@/lib/search'

export const dynamic = 'force-dynamic'

export async function GET(req: Request) {
  const parsed = searchQuerySchema.safeParse(Object.fromEntries(new URL(req.url).searchParams))
  if (!parsed.success) {
    return NextResponse.json(
      { error: { code: 'INVALID_INPUT', message: 'Bad query', details: parsed.error.flatten() } },
      { status: 422 },
    )
  }

  const { q, type } = parsed.data
  const items = await searchContent(q, type)
  return NextResponse.json({ items })
}

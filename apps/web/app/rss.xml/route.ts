import { prisma } from '@docshub/database'
import { site } from '@/lib/site'

export const dynamic = 'force-dynamic'

function escapeXml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;')
}

/** RSS 2.0 feed of the latest published blog posts. See docs/10-ai-discoverability.md. */
export async function GET(): Promise<Response> {
  const posts = await prisma.post.findMany({
    where: { status: 'PUBLISHED', deletedAt: null },
    orderBy: { publishedAt: 'desc' },
    take: 50,
  })

  const items = posts
    .map((p) => {
      const url = `${site.url}/blog/${p.slug}`
      const date = (p.publishedAt ?? p.createdAt).toUTCString()
      return `<item><title>${escapeXml(p.title)}</title><link>${url}</link><guid>${url}</guid><pubDate>${date}</pubDate><description>${escapeXml(p.excerpt ?? '')}</description></item>`
    })
    .join('')

  const xml = `<?xml version="1.0" encoding="UTF-8"?><rss version="2.0"><channel><title>${escapeXml(site.name)} Blog</title><link>${site.url}/blog</link><description>${escapeXml(site.description)}</description>${items}</channel></rss>`

  return new Response(xml, {
    headers: { 'Content-Type': 'application/xml; charset=utf-8' },
  })
}

import type { Metadata } from 'next'
import { Link } from '@/i18n/navigation'
import { notFound } from 'next/navigation'
import { getToolBySlug } from '@/lib/queries/tools'
import { pricingLabel, titleCase } from '@/lib/tools-format'
import { Breadcrumbs } from '@/components/breadcrumbs'

export const dynamic = 'force-dynamic'

type Params = Promise<{ slug: string }>

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const { slug } = await params
  const tool = await getToolBySlug(slug)
  if (!tool) return { title: 'Not found' }
  return {
    title: tool.name,
    description: tool.description,
    alternates: { canonical: `/tools/${slug}` },
    openGraph: { title: tool.name, description: tool.description, type: 'website' },
  }
}

export default async function ToolPage({ params }: { params: Params }) {
  const { slug } = await params
  const tool = await getToolBySlug(slug)
  if (!tool) notFound()

  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'SoftwareApplication',
    name: tool.name,
    description: tool.description,
    applicationCategory: titleCase(tool.category),
    url: tool.websiteUrl,
    ...(tool.pricingModel === 'FREE'
      ? { offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' } }
      : tool.priceFrom != null
        ? {
            offers: { '@type': 'Offer', price: String(tool.priceFrom / 100), priceCurrency: 'USD' },
          }
        : {}),
  }

  return (
    <div className="mx-auto max-w-3xl px-4 py-10">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />
      <Breadcrumbs
        items={[
          { label: 'AI Tools', href: '/tools' },
          { label: titleCase(tool.category), href: `/tools?category=${tool.category}` },
          { label: tool.name },
        ]}
      />

      <div className="mt-4 flex items-start justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold">{tool.name}</h1>
          <p className="text-muted mt-1 text-sm">
            {titleCase(tool.category)} · {pricingLabel(tool.pricingModel, tool.priceFrom)}
          </p>
        </div>
        <a
          href={tool.websiteUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="bg-accent text-accent-fg rounded-md px-4 py-2 text-sm font-medium hover:opacity-90"
        >
          Visit website
        </a>
      </div>

      <p className="mt-6">{tool.description}</p>

      <dl className="border-border mt-8 divide-y rounded-lg border">
        {[
          ['Category', titleCase(tool.category)],
          ['Pricing', pricingLabel(tool.pricingModel, tool.priceFrom)],
          ['Latest model', tool.latestModel ?? '—'],
          [
            'Released',
            tool.releaseDate ? new Date(tool.releaseDate).toLocaleDateString('en-US') : '—',
          ],
        ].map(([label, value]) => (
          <div key={label} className="flex items-center justify-between px-4 py-3">
            <dt className="text-muted text-sm">{label}</dt>
            <dd className="text-sm font-medium">{value}</dd>
          </div>
        ))}
      </dl>

      {tool.features.length > 0 ? (
        <section className="mt-8">
          <h2 className="text-lg font-semibold">Features</h2>
          <ul className="mt-3 grid gap-2 sm:grid-cols-2">
            {tool.features.map((f) => (
              <li key={f} className="text-muted text-sm">
                ✓ {f}
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      <Link href="/tools" className="text-accent mt-10 inline-block text-sm hover:underline">
        ← Back to all tools
      </Link>
    </div>
  )
}

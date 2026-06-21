import { getTranslations } from 'next-intl/server'
import { Link } from '@/i18n/navigation'
import { cn } from '@docshub/ui'
import { site } from '@/lib/site'
import { NewsletterForm } from '@/components/newsletter-form'

const featuredDocs = ['Docker', 'Kubernetes', 'React', 'Next.js', 'TypeScript', 'AWS']
const popularGuides = ['Install Docker', 'Setup Claude Code', 'Setup Cursor', 'Setup MCP Servers']
const toolCategories = ['Chatbots', 'Coding', 'Agents', 'MCP', 'Automation', 'Writing']
const recentPosts = [
  { title: 'Getting started with MCP servers', tag: 'AI' },
  { title: 'A calm approach to DevOps', tag: 'DevOps' },
  { title: 'Why server components win for docs', tag: 'Web' },
]

function Section({
  title,
  children,
  cta,
}: {
  title: string
  children: React.ReactNode
  cta?: { label: string; href: string }
}) {
  return (
    <section className="mx-auto max-w-6xl px-4 py-12">
      <div className="mb-6 flex items-center justify-between">
        <h2 className="text-xl font-semibold">{title}</h2>
        {cta ? (
          <Link href={cta.href} className="text-accent text-sm hover:underline">
            {cta.label} →
          </Link>
        ) : null}
      </div>
      {children}
    </section>
  )
}

export default async function HomePage() {
  const t = await getTranslations('newsletter')
  return (
    <>
      {/* 1. Hero */}
      <section className="mx-auto max-w-6xl px-4 py-24 text-center">
        <h1 className="mx-auto max-w-3xl text-balance text-4xl font-bold tracking-tight sm:text-5xl">
          {site.tagline}
        </h1>
        <p className="text-muted mx-auto mt-4 max-w-xl text-pretty">{site.description}</p>
        <div className="mt-8 flex justify-center gap-3">
          <Link
            href="/docs"
            className={cn(
              'inline-flex h-10 items-center justify-center rounded-md px-4 text-sm font-medium',
              'bg-accent text-accent-fg hover:opacity-90',
            )}
          >
            Browse Docs
          </Link>
          <Link
            href="/tools"
            className={cn(
              'inline-flex h-10 items-center justify-center rounded-md px-4 text-sm font-medium',
              'border-border bg-surface text-fg hover:bg-border/40 border',
            )}
          >
            Explore AI Tools
          </Link>
        </div>
      </section>

      {/* 2. Featured Docs */}
      <Section title="Featured Docs" cta={{ label: 'All docs', href: '/docs' }}>
        <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-6">
          {featuredDocs.map((doc) => (
            <li key={doc}>
              <Link
                href="/docs"
                className="border-border bg-surface hover:border-accent block rounded-md border p-4 text-center text-sm"
              >
                {doc}
              </Link>
            </li>
          ))}
        </ul>
      </Section>

      {/* 3. Popular Guides */}
      <Section title="Popular Guides" cta={{ label: 'All guides', href: '/guides' }}>
        <ul className="grid gap-3 sm:grid-cols-2">
          {popularGuides.map((guide) => (
            <li key={guide}>
              <Link
                href="/guides"
                className="border-border hover:border-accent block rounded-md border p-4 text-sm"
              >
                ▸ {guide}
              </Link>
            </li>
          ))}
        </ul>
      </Section>

      {/* 4. AI Tools Directory */}
      <Section title="AI Tools Directory" cta={{ label: 'Browse tools', href: '/tools' }}>
        <ul className="flex flex-wrap gap-2">
          {toolCategories.map((cat) => (
            <li key={cat}>
              <Link
                href="/tools"
                className="border-border hover:border-accent rounded-full border px-3 py-1 text-sm"
              >
                {cat}
              </Link>
            </li>
          ))}
        </ul>
      </Section>

      {/* 5. Recent Blog Posts */}
      <Section title="Recent Blog Posts" cta={{ label: 'All posts', href: '/blog' }}>
        <ul className="grid gap-4 md:grid-cols-3">
          {recentPosts.map((post) => (
            <li key={post.title}>
              <Link
                href="/blog"
                className="border-border hover:border-accent block h-full rounded-md border p-5"
              >
                <span className="text-muted text-xs">{post.tag}</span>
                <p className="mt-2 font-medium">{post.title}</p>
              </Link>
            </li>
          ))}
        </ul>
      </Section>

      {/* 6. Categories */}
      <Section title="Browse by Category" cta={{ label: 'All categories', href: '/docs' }}>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {['Containers', 'AI & Agents', 'Web', 'Cloud & DevOps', 'Data', 'Languages'].map(
            (cat) => (
              <Link
                key={cat}
                href="/docs"
                className="border-border bg-surface hover:border-accent rounded-md border p-4 text-sm"
              >
                {cat}
              </Link>
            ),
          )}
        </div>
      </Section>

      {/* 7. Pricing */}
      <Section title="Pricing" cta={{ label: 'Compare plans', href: '/pricing' }}>
        <div className="grid gap-4 md:grid-cols-2">
          <div className="border-border rounded-lg border p-6">
            <p className="font-semibold">Free</p>
            <p className="text-muted mt-1 text-sm">Read online · download single pages</p>
          </div>
          <div className="border-accent rounded-lg border p-6">
            <p className="font-semibold">Pro</p>
            <p className="text-muted mt-1 text-sm">
              Full downloads · offline docs · premium content · no ads
            </p>
          </div>
        </div>
      </Section>

      {/* 8. Newsletter */}
      <Section title={t('heading')}>
        <p className="text-muted mb-4 text-sm">{t('subtext')}</p>
        <NewsletterForm source="landing" />
      </Section>

      {/* 9. Footer is rendered by the root layout */}
    </>
  )
}

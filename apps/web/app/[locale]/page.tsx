import { getTranslations } from 'next-intl/server'
import { Link } from '@/i18n/navigation'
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
    <section className="mx-auto max-w-6xl px-4 py-14 sm:px-6">
      <div className="mb-6 flex items-end justify-between gap-4">
        <h2 className="text-fg text-2xl font-bold tracking-tight">{title}</h2>
        {cta ? (
          <Link
            href={cta.href}
            className="text-accent hover:text-accent-hover shrink-0 text-sm font-medium"
          >
            {cta.label} →
          </Link>
        ) : null}
      </div>
      {children}
    </section>
  )
}

const cardBase =
  'border-border bg-surface-2 hover:border-border-strong block rounded-xl border shadow-sm transition-all hover:-translate-y-0.5 hover:shadow-md'

export default async function HomePage() {
  const t = await getTranslations('newsletter')
  return (
    <>
      {/* 1. Hero */}
      <section className="border-border relative overflow-hidden border-b">
        {/* tasteful brand backdrop — subtle, not flashy */}
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0 -z-10 opacity-70"
          style={{
            background:
              'radial-gradient(60% 80% at 50% -10%, var(--accent-subtle), transparent 70%)',
          }}
        />
        <div className="mx-auto max-w-4xl px-4 py-28 text-center sm:px-6">
          <span className="border-border bg-surface text-fg-muted mb-6 inline-flex items-center gap-2 rounded-full border px-3 py-1 text-xs font-medium">
            <span className="bg-accent h-1.5 w-1.5 rounded-full" aria-hidden />
            Documentation, courses & AI tools
          </span>
          <h1 className="text-fg mx-auto max-w-3xl text-balance text-4xl font-bold tracking-tight sm:text-5xl md:text-6xl">
            {site.tagline}
          </h1>
          <p className="text-fg-muted mx-auto mt-5 max-w-xl text-pretty text-lg leading-relaxed">
            {site.description}
          </p>
          <div className="mt-9 flex flex-wrap justify-center gap-3">
            <Link
              href="/docs"
              className="bg-accent text-accent-fg hover:bg-accent-hover inline-flex h-11 items-center justify-center rounded-lg px-5 text-sm font-semibold shadow-sm transition-colors"
            >
              Browse Docs
            </Link>
            <Link
              href="/courses"
              className="border-border-strong text-fg hover:bg-surface inline-flex h-11 items-center justify-center rounded-lg border px-5 text-sm font-semibold transition-colors"
            >
              Explore Courses
            </Link>
          </div>
        </div>
      </section>

      {/* 2. Featured Docs */}
      <Section title="Featured Docs" cta={{ label: 'All docs', href: '/docs' }}>
        <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-6">
          {featuredDocs.map((doc) => (
            <li key={doc}>
              <Link
                href="/docs"
                className={`${cardBase} text-fg p-4 text-center text-sm font-medium`}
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
              <Link href="/guides" className={`${cardBase} text-fg-muted p-4 text-sm`}>
                <span className="text-accent mr-1">▸</span> {guide}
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
                className="border-border bg-surface-2 text-fg-muted hover:border-accent hover:text-fg rounded-full border px-3.5 py-1.5 text-sm font-medium transition-colors"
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
              <Link href="/blog" className={`${cardBase} h-full p-5`}>
                <span className="text-accent text-xs font-medium uppercase tracking-wide">
                  {post.tag}
                </span>
                <p className="text-fg mt-2 font-semibold">{post.title}</p>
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
                className={`${cardBase} text-fg p-4 text-sm font-medium`}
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
          <div className="border-border bg-surface-2 rounded-xl border p-6 shadow-sm">
            <p className="text-fg font-semibold">Free</p>
            <p className="text-fg-muted mt-1 text-sm">Read online · download single pages</p>
          </div>
          <div className="border-accent bg-accent-subtle rounded-xl border p-6 shadow-sm">
            <p className="text-fg font-semibold">
              Pro <span className="text-accent">★</span>
            </p>
            <p className="text-fg-muted mt-1 text-sm">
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

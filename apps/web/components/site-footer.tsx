import Link from 'next/link'
import { getTranslations } from 'next-intl/server'
import { site } from '@/lib/site'

const columns = [
  { title: 'Product', links: site.nav },
  {
    title: 'Resources',
    links: [
      { label: 'Downloads', href: '/downloads' },
      { label: 'llms.txt', href: '/llms.txt' },
      { label: 'RSS', href: '/rss.xml' },
      { label: 'Sitemap', href: '/sitemap.xml' },
    ],
  },
  {
    title: 'Legal',
    links: [
      { label: 'Privacy', href: '/privacy' },
      { label: 'Terms', href: '/terms' },
    ],
  },
]

export async function SiteFooter() {
  const t = await getTranslations('common')
  return (
    <footer className="border-border mt-24 border-t">
      <div className="mx-auto grid max-w-6xl gap-8 px-4 py-12 sm:grid-cols-2 md:grid-cols-4">
        <div>
          <p className="font-semibold">{site.name}</p>
          <p className="text-muted mt-2 max-w-xs text-sm">{site.description}</p>
        </div>
        {columns.map((col) => (
          <div key={col.title}>
            <p className="text-sm font-medium">{col.title}</p>
            <ul className="mt-3 space-y-2">
              {col.links.map((link) => (
                <li key={link.href}>
                  <Link href={link.href} className="text-muted hover:text-fg text-sm">
                    {link.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
      <div className="border-border text-muted border-t py-6 text-center text-xs">
        © {new Date().getFullYear()} {site.name}. {t('rights')}
      </div>
    </footer>
  )
}

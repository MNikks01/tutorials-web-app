import { getTranslations } from 'next-intl/server'
import { Link } from '@/i18n/navigation'
import { site } from '@/lib/site'
import { ThemeToggle } from './theme-toggle'
import { AuthNav } from './auth-nav'
import { LocaleSwitcher } from './locale-switcher'

export async function SiteHeader() {
  const t = await getTranslations('nav')
  return (
    <header className="border-border bg-bg/80 sticky top-0 z-40 border-b backdrop-blur">
      <div className="mx-auto flex h-14 max-w-6xl items-center justify-between px-4">
        <div className="flex items-center gap-6">
          <Link href="/" className="font-semibold">
            {site.name}
          </Link>
          <nav aria-label="Primary" className="hidden gap-4 md:flex">
            {site.nav.map((item) => (
              <Link key={item.href} href={item.href} className="text-muted hover:text-fg text-sm">
                {t(item.key)}
              </Link>
            ))}
          </nav>
        </div>
        <div className="flex items-center gap-3">
          <Link href="/search" aria-label="Search" className="text-muted hover:text-fg text-sm">
            Search
          </Link>
          <AuthNav />
          <LocaleSwitcher />
          <ThemeToggle />
        </div>
      </div>
    </header>
  )
}

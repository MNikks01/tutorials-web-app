import { getTranslations } from 'next-intl/server'
import { Link } from '@/i18n/navigation'
import { site } from '@/lib/site'
import { ThemeToggle } from './theme-toggle'
import { AuthNav } from './auth-nav'
import { LocaleSwitcher } from './locale-switcher'

export async function SiteHeader() {
  const t = await getTranslations('nav')
  return (
    <header className="border-border bg-bg/75 sticky top-0 z-40 border-b backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6">
        <div className="flex items-center gap-7">
          <Link href="/" className="group flex items-center gap-2.5">
            <span
              aria-hidden
              className="from-secondary to-accent grid h-7 w-7 place-items-center rounded-lg bg-gradient-to-br text-sm font-bold text-white shadow-sm"
            >
              D
            </span>
            <span className="text-fg text-[0.95rem] font-semibold tracking-tight">{site.name}</span>
          </Link>
          <nav aria-label="Primary" className="hidden items-center gap-1 md:flex">
            {site.nav.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                className="text-fg-muted hover:text-fg hover:bg-surface rounded-md px-3 py-1.5 text-sm font-medium transition-colors"
              >
                {t(item.key)}
              </Link>
            ))}
          </nav>
        </div>
        <div className="flex items-center gap-1.5">
          <Link
            href="/search"
            aria-label="Search"
            className="border-border bg-surface text-fg-subtle hover:text-fg hover:border-border-strong hidden items-center gap-2 rounded-lg border px-3 py-1.5 text-sm transition-colors sm:flex"
          >
            <span aria-hidden>⌕</span>
            <span>Search</span>
          </Link>
          <AuthNav />
          <LocaleSwitcher />
          <ThemeToggle />
        </div>
      </div>
    </header>
  )
}

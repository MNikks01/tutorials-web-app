'use client'

import { useLocale } from 'next-intl'
import { Link, usePathname } from '@/i18n/navigation'
import { routing } from '@/i18n/routing'

/** Switch locale while preserving the current path. */
export function LocaleSwitcher() {
  const pathname = usePathname()
  const active = useLocale()

  return (
    <div className="flex items-center gap-1 text-xs" aria-label="Language">
      {routing.locales.map((locale) => (
        <Link
          key={locale}
          href={pathname}
          locale={locale}
          aria-current={locale === active ? 'true' : undefined}
          className={locale === active ? 'text-fg font-semibold' : 'text-muted hover:text-fg'}
        >
          {locale.toUpperCase()}
        </Link>
      ))}
    </div>
  )
}

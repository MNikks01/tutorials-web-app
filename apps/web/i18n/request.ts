import { getRequestConfig } from 'next-intl/server'

/**
 * i18n groundwork. Single default locale for now (no locale routing), so statically-rendered
 * pages stay static. Next step (Q4): locale-prefixed routing + `setRequestLocale` +
 * additional `messages/<locale>.json` dictionaries. See docs/18-roadmap.md.
 */
export const locales = ['en'] as const
export const defaultLocale = 'en'

export default getRequestConfig(async () => {
  const locale = defaultLocale
  return {
    locale,
    messages: (await import(`../messages/${locale}.json`)).default,
  }
})

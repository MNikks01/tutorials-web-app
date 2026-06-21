import { defineRouting } from 'next-intl/routing'

/** Locale-prefixed routing. Default locale (en) is unprefixed; others get `/<locale>/…`. */
export const routing = defineRouting({
  locales: ['en', 'es'],
  defaultLocale: 'en',
  localePrefix: 'as-needed',
})

export type Locale = (typeof routing.locales)[number]

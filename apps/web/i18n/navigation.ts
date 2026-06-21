import { createNavigation } from 'next-intl/navigation'
import { routing } from './routing'

/** Locale-aware navigation primitives. Use these instead of next/link in localized chrome. */
export const { Link, redirect, usePathname, useRouter, getPathname } = createNavigation(routing)

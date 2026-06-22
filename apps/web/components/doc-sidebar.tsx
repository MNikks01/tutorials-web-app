'use client'

import { cn } from '@docshub/ui'
import { Link } from '@/i18n/navigation'
import type { SidebarGroup } from '@/lib/docs-nav'

interface DocSidebarProps {
  docTitle: string
  docSlug: string
  groups: SidebarGroup[]
  activeSlug?: string
}

export function DocSidebar({ docTitle, docSlug, groups, activeSlug }: DocSidebarProps) {
  return (
    <nav aria-label={`${docTitle} navigation`} className="text-sm">
      <Link
        href={`/docs/${docSlug}`}
        className="text-fg hover:text-accent mb-4 block text-[0.8rem] font-semibold uppercase tracking-wider"
      >
        {docTitle}
      </Link>
      <div className="space-y-6">
        {groups.map((group, i) => (
          <div key={group.chapter?.id ?? `loose-${i}`}>
            {group.chapter ? (
              <p className="text-fg-subtle mb-2 px-2 text-[0.7rem] font-semibold uppercase tracking-wider">
                {group.chapter.title}
              </p>
            ) : null}
            <ul className="space-y-0.5">
              {group.pages.map((page) => {
                const active = page.slug === activeSlug
                return (
                  <li key={page.id}>
                    <Link
                      href={`/docs/${docSlug}/${page.slug}`}
                      aria-current={active ? 'page' : undefined}
                      className={cn(
                        'flex items-center justify-between rounded-md px-2 py-1.5 leading-snug transition-colors',
                        active
                          ? 'bg-accent-subtle text-accent font-semibold'
                          : 'text-fg-muted hover:bg-surface hover:text-fg',
                      )}
                    >
                      <span>{page.title}</span>
                      {page.isPremium ? (
                        <span className="text-warning text-[0.65rem] font-medium uppercase">
                          Pro
                        </span>
                      ) : null}
                    </Link>
                  </li>
                )
              })}
            </ul>
          </div>
        ))}
      </div>
    </nav>
  )
}

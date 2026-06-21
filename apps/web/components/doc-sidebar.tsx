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
      <p className="mb-3 font-semibold">{docTitle}</p>
      <div className="space-y-5">
        {groups.map((group, i) => (
          <div key={group.chapter?.id ?? `loose-${i}`}>
            {group.chapter ? (
              <p className="text-muted mb-1.5 text-xs font-medium uppercase tracking-wide">
                {group.chapter.title}
              </p>
            ) : null}
            <ul className="border-border space-y-0.5 border-l">
              {group.pages.map((page) => {
                const active = page.slug === activeSlug
                return (
                  <li key={page.id}>
                    <Link
                      href={`/docs/${docSlug}/${page.slug}`}
                      aria-current={active ? 'page' : undefined}
                      className={cn(
                        '-ml-px block border-l py-1 pl-3 transition-colors',
                        active
                          ? 'border-accent text-fg font-medium'
                          : 'text-muted hover:border-border hover:text-fg border-transparent',
                      )}
                    >
                      {page.title}
                      {page.isPremium ? (
                        <span className="text-warning ml-1 text-xs">Pro</span>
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

import Link from 'next/link'
import { signOut } from '@/auth'
import { requireEditor } from '@/lib/auth-guard'

export const dynamic = 'force-dynamic'

const nav: [string, string][] = [
  ['Overview', '/'],
  ['Docs', '/docs'],
  ['Posts', '/posts'],
  ['AI Tools', '/tools'],
  ['Media', '/media'],
  ['Analytics', '/analytics'],
  ['Users', '/users'],
]

export default async function DashboardLayout({ children }: { children: React.ReactNode }) {
  const user = await requireEditor()

  return (
    <div className="flex min-h-dvh">
      <aside className="border-border bg-surface sticky top-0 flex h-dvh w-60 flex-col border-r p-4">
        <Link href="/" className="mb-6 flex items-center gap-2.5 px-1">
          <span
            aria-hidden
            className="from-secondary to-accent grid h-7 w-7 place-items-center rounded-lg bg-gradient-to-br text-sm font-bold text-white shadow-sm"
          >
            D
          </span>
          <span className="text-fg text-sm font-semibold">
            DocsHub <span className="text-fg-subtle font-normal">Admin</span>
          </span>
        </Link>
        <nav aria-label="Admin" className="space-y-0.5">
          {nav.map(([label, href]) => (
            <Link
              key={href}
              href={href}
              className="text-fg-muted hover:bg-surface-2 hover:text-fg block rounded-md px-3 py-2 text-sm font-medium transition-colors"
            >
              {label}
            </Link>
          ))}
        </nav>
        <div className="border-border text-fg-muted mt-auto border-t pt-4 text-xs">
          <p className="text-fg truncate font-medium">{user.email}</p>
          <p className="text-accent mt-0.5 uppercase tracking-wide">{user.role}</p>
          <form
            action={async () => {
              'use server'
              await signOut({ redirectTo: '/sign-in' })
            }}
            className="mt-3"
          >
            <button
              type="submit"
              className="hover:text-fg hover:border-border-strong border-border rounded-md border px-3 py-1.5"
            >
              Sign out
            </button>
          </form>
        </div>
      </aside>
      <main className="bg-bg mx-auto w-full max-w-5xl flex-1 p-6 sm:p-10">{children}</main>
    </div>
  )
}

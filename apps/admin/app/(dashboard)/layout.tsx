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
      <aside className="border-border bg-surface flex w-56 flex-col border-r p-4">
        <p className="mb-4 font-semibold">DocsHub Admin</p>
        <nav aria-label="Admin" className="space-y-1">
          {nav.map(([label, href]) => (
            <Link
              key={href}
              href={href}
              className="text-muted hover:bg-bg hover:text-fg block rounded-md px-3 py-2 text-sm"
            >
              {label}
            </Link>
          ))}
        </nav>
        <div className="text-muted mt-auto pt-6 text-xs">
          <p className="truncate">{user.email}</p>
          <p>{user.role}</p>
          <form
            action={async () => {
              'use server'
              await signOut({ redirectTo: '/sign-in' })
            }}
            className="mt-2"
          >
            <button type="submit" className="hover:text-fg underline">
              Sign out
            </button>
          </form>
        </div>
      </aside>
      <main className="flex-1 p-8">{children}</main>
    </div>
  )
}

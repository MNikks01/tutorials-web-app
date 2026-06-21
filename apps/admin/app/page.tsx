const nav = ['Dashboard', 'Docs', 'Guides', 'AI Tools', 'Blog', 'Users', 'Analytics']

export default function AdminHome() {
  return (
    <div className="flex min-h-dvh">
      <aside className="border-border bg-surface w-56 border-r p-4">
        <p className="mb-4 font-semibold">DocsHub Admin</p>
        <nav aria-label="Admin" className="space-y-1">
          {nav.map((item) => (
            <button
              key={item}
              type="button"
              className="text-muted hover:bg-bg hover:text-fg block w-full rounded-md px-3 py-2 text-left text-sm"
            >
              {item}
            </button>
          ))}
        </nav>
      </aside>
      <main className="flex-1 p-8">
        <h1 className="text-2xl font-semibold">Overview</h1>
        <p className="text-muted mt-2">
          Authoring dashboard scaffold. Content CRUD, publish workflow, and analytics arrive in
          Phase 8 (see docs/18-roadmap.md).
        </p>
        <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {['Views', 'Signups', 'Conversion', 'MRR'].map((kpi) => (
            <div key={kpi} className="border-border rounded-lg border p-5">
              <p className="text-muted text-sm">{kpi}</p>
              <p className="mt-1 text-2xl font-semibold">—</p>
            </div>
          ))}
        </div>
      </main>
    </div>
  )
}

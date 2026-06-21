export default function DocsLoading() {
  return (
    <div
      className="mx-auto max-w-5xl animate-pulse px-4 py-10"
      aria-busy="true"
      aria-label="Loading"
    >
      <div className="bg-surface h-8 w-48 rounded" />
      <div className="bg-surface mt-4 h-4 w-72 rounded" />
      <div className="mt-10 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {Array.from({ length: 6 }).map((_, i) => (
          <div key={i} className="border-border bg-surface h-24 rounded-lg border" />
        ))}
      </div>
    </div>
  )
}

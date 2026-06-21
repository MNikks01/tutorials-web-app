export default function ToolsLoading() {
  return (
    <div
      className="mx-auto max-w-6xl animate-pulse px-4 py-10"
      aria-busy="true"
      aria-label="Loading"
    >
      <div className="bg-surface h-8 w-56 rounded" />
      <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {Array.from({ length: 6 }).map((_, i) => (
          <div key={i} className="border-border bg-surface h-32 rounded-lg border" />
        ))}
      </div>
    </div>
  )
}

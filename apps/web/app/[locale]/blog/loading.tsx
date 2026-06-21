export default function BlogLoading() {
  return (
    <div
      className="mx-auto max-w-4xl animate-pulse px-4 py-10"
      aria-busy="true"
      aria-label="Loading"
    >
      <div className="bg-surface h-8 w-32 rounded" />
      <div className="mt-8 space-y-6">
        {Array.from({ length: 4 }).map((_, i) => (
          <div key={i} className="space-y-2">
            <div className="bg-surface h-3 w-40 rounded" />
            <div className="bg-surface h-6 w-3/4 rounded" />
            <div className="bg-surface h-4 w-full rounded" />
          </div>
        ))}
      </div>
    </div>
  )
}

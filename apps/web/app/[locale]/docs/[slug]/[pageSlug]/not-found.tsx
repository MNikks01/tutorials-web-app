import { Link } from '@/i18n/navigation'

export default function PageNotFound() {
  return (
    <div className="mx-auto max-w-xl px-4 py-20 text-center">
      <h1 className="text-2xl font-bold">Page not found</h1>
      <p className="text-muted mt-2">This documentation page doesn’t exist or isn’t published.</p>
      <Link href="/docs" className="text-accent mt-6 inline-block hover:underline">
        ← Back to all docs
      </Link>
    </div>
  )
}

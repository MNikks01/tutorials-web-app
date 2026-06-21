import { signOut } from '@/auth'

export default function DeniedPage() {
  return (
    <div className="mx-auto max-w-md px-4 py-20 text-center">
      <h1 className="text-2xl font-bold">Access denied</h1>
      <p className="text-muted mt-2">Your account doesn’t have editor access to the admin app.</p>
      <form
        action={async () => {
          'use server'
          await signOut({ redirectTo: '/sign-in' })
        }}
        className="mt-6"
      >
        <button type="submit" className="border-border rounded-md border px-4 py-2 text-sm">
          Sign out
        </button>
      </form>
    </div>
  )
}

import { prisma } from '@docshub/database'
import { ROLES } from '@docshub/shared'
import { requireAdmin } from '@/lib/auth-guard'
import { setUserRole } from '@/lib/actions'

export const dynamic = 'force-dynamic'

export default async function UsersAdmin() {
  await requireAdmin()
  const users = await prisma.user.findMany({ orderBy: { createdAt: 'desc' }, take: 100 })

  return (
    <div>
      <h1 className="text-2xl font-semibold">Users</h1>
      <p className="text-muted mt-1 text-sm">Admin only. Change a user’s role.</p>

      <table className="mt-6 w-full text-sm">
        <thead className="text-muted text-left text-xs">
          <tr>
            <th className="py-2">Email</th>
            <th>Name</th>
            <th>Role</th>
          </tr>
        </thead>
        <tbody>
          {users.map((user) => (
            <tr key={user.id} className="border-border border-t">
              <td className="py-2">{user.email}</td>
              <td className="text-muted">{user.name ?? '—'}</td>
              <td className="py-2">
                <form action={setUserRole} className="flex items-center gap-2">
                  <input type="hidden" name="userId" value={user.id} />
                  <label htmlFor={`role-${user.id}`} className="sr-only">
                    Role for {user.email}
                  </label>
                  <select
                    id={`role-${user.id}`}
                    name="role"
                    defaultValue={user.role}
                    className="border-border bg-bg rounded-md border px-2 py-1 text-xs"
                  >
                    {ROLES.map((r) => (
                      <option key={r} value={r}>
                        {r}
                      </option>
                    ))}
                  </select>
                  <button
                    type="submit"
                    className="border-border hover:border-accent rounded border px-2 py-1 text-xs"
                  >
                    Save
                  </button>
                </form>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

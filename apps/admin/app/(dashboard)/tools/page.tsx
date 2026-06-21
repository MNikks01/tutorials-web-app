import { prisma } from '@docshub/database'
import { allowedTransitions, AI_TOOL_CATEGORIES, PRICING_MODELS } from '@docshub/shared'
import { createTool, setToolStatus } from '@/lib/actions'

export const dynamic = 'force-dynamic'

export default async function ToolsAdmin() {
  const tools = await prisma.aiTool.findMany({ orderBy: { updatedAt: 'desc' } })

  return (
    <div>
      <h1 className="text-2xl font-semibold">AI Tools</h1>

      <form
        action={createTool}
        className="border-border mt-6 grid gap-3 rounded-lg border p-4 sm:grid-cols-2"
      >
        <input
          name="name"
          required
          placeholder="Name"
          className="border-border bg-bg rounded-md border px-3 py-2 text-sm"
        />
        <input
          name="websiteUrl"
          required
          type="url"
          placeholder="https://…"
          className="border-border bg-bg rounded-md border px-3 py-2 text-sm"
        />
        <select
          name="category"
          required
          className="border-border bg-bg rounded-md border px-3 py-2 text-sm"
        >
          <option value="">Category…</option>
          {AI_TOOL_CATEGORIES.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </select>
        <select
          name="pricingModel"
          className="border-border bg-bg rounded-md border px-3 py-2 text-sm"
        >
          {PRICING_MODELS.map((p) => (
            <option key={p} value={p}>
              {p}
            </option>
          ))}
        </select>
        <input
          name="latestModel"
          placeholder="Latest model (optional)"
          className="border-border bg-bg rounded-md border px-3 py-2 text-sm"
        />
        <input
          name="description"
          placeholder="Short description"
          className="border-border bg-bg rounded-md border px-3 py-2 text-sm sm:col-span-2"
        />
        <button
          type="submit"
          className="bg-accent text-accent-fg w-fit rounded-md px-4 py-2 text-sm font-medium"
        >
          Create tool
        </button>
      </form>

      <table className="mt-8 w-full text-sm">
        <thead className="text-muted text-left text-xs">
          <tr>
            <th className="py-2">Name</th>
            <th>Category</th>
            <th>Status</th>
            <th>Actions</th>
          </tr>
        </thead>
        <tbody>
          {tools.map((tool) => (
            <tr key={tool.id} className="border-border border-t">
              <td className="py-2 font-medium">{tool.name}</td>
              <td className="text-muted">{tool.category}</td>
              <td>{tool.status}</td>
              <td className="flex flex-wrap gap-1 py-2">
                {allowedTransitions(tool.status).map((target) => (
                  <form key={target} action={setToolStatus.bind(null, tool.id, target)}>
                    <button
                      type="submit"
                      className="border-border hover:border-accent rounded border px-2 py-1 text-xs"
                    >
                      {target}
                    </button>
                  </form>
                ))}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

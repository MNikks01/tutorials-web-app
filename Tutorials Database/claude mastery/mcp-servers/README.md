# MCP Server Examples

This directory accompanies [MCP_MASTERCLASS.md](../MCP_MASTERCLASS.md). It
contains one fully runnable MCP server (`custom-api-mcp/`) and a map of
where to find (or how to build, from the same pattern) the other 10
integrations referenced in the masterclass.

## Fully scaffolded example

| Server | Location | Status |
|---|---|---|
| **Custom API** | [`custom-api-mcp/`](custom-api-mcp/) | ✅ Complete, runnable (TypeScript SDK, stdio transport, Zod-validated tools) |

Use `/create-mcp-server <name>` (see
[`.claude/commands/create-mcp-server.md`](../.claude/commands/create-mcp-server.md))
to scaffold a new server following this same template.

## Documented patterns (covered in MCP_MASTERCLASS.md, build via the Custom API template)

| Integration | Where it's covered | Notes |
|---|---|---|
| Filesystem | §13 (official server) | `npx -y @modelcontextprotocol/server-filesystem <dir>` — no custom code needed |
| GitHub | §6 (full worked example) | Tool list + auth pattern fully written out in the masterclass |
| PostgreSQL | §7 (full worked example) | Read-only query tool + schema-introspection tool |
| SQLite | §13 (official server) | `npx -y @modelcontextprotocol/server-sqlite <db-path>` |
| MongoDB | §8 pattern | Replace `APIClient`/`fetch` with the `mongodb` driver; tools: `find`, `aggregate`, `insertOne` (each Zod-validated) |
| Docker | §8 pattern | Wrap `dockerode`; tools: `list_containers`, `container_logs`, `restart_container` |
| AWS | §8 pattern | Wrap `@aws-sdk/client-*`; tools scoped to specific services/actions per `aws-expert` skill (least privilege) |
| Slack | §13 (official server) or §8 pattern | Official `@modelcontextprotocol/server-slack`, or wrap `@slack/web-api` for custom tools |
| Notion | §8 pattern | Wrap `@notionhq/client`; tools: `query_database`, `create_page`, `update_page` |
| Jira | §8 pattern | Wrap Jira REST API v3 with the `APIClient` class directly — same auth-header pattern |
| Linear | §8 pattern | Wrap Linear's GraphQL API; tools: `list_issues`, `create_issue`, `update_issue_status` |

## Building one of the "pattern" integrations

1. Copy `custom-api-mcp/` to `mcp-servers/<name>-mcp/`.
2. Replace `APIClient` with the relevant SDK client (or keep `fetch` if the
   service is REST).
3. Replace the `API_TOOLS` array with tools for that service — keep
   descriptions action-oriented ("use this BEFORE X") per
   `AGENTS_MASTERCLASS.md` §3 (tool description principles).
4. Apply `MCP_MASTERCLASS.md` §9 (MCP Security) — input validation, path/
   injection safety, and never echo secrets in tool output or errors.
5. Register in `.mcp.json` and test with `npx @modelcontextprotocol/inspector`.

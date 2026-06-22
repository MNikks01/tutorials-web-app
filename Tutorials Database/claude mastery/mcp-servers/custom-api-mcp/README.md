# custom-api-mcp

A minimal, runnable MCP server that wraps a generic REST API as a set of
tools. This is the worked example for
[MCP_MASTERCLASS.md §8 — Building a Custom API MCP Server](../../MCP_MASTERCLASS.md#8-building-a-custom-api-mcp-server).

## What it does

Exposes two example tools backed by `API_BASE_URL`:

| Tool | Method | Endpoint | Description |
|---|---|---|---|
| `get_user` | GET | `/users/:user_id` | Get user details by ID |
| `create_order` | POST | `/orders` | Create a new order for a customer |

Both tools' input is validated with Zod before any HTTP request is made
(see MCP_MASTERCLASS.md §9, "MCP Security" — input validation checklist).

## Setup

```bash
cd mcp-servers/custom-api-mcp
npm install
cp .env.example .env   # then fill in API_BASE_URL and API_TOKEN
npm run build
```

## Run standalone (for testing)

```bash
npm run dev
```

The server speaks MCP over stdio — it won't print anything to stdout on
success; logs go to stderr. Use the MCP Inspector to interact with it
manually:

```bash
npx @modelcontextprotocol/inspector node dist/index.js
```

## Register with Claude Code

Add to your `.mcp.json` (or the relevant MCP config file):

```json
{
  "mcpServers": {
    "custom-api": {
      "command": "node",
      "args": ["mcp-servers/custom-api-mcp/dist/index.js"],
      "env": {
        "API_BASE_URL": "https://api.example.com",
        "API_TOKEN": "${API_TOKEN}"
      }
    }
  }
}
```

## Adapting this template

To wrap a different API:

1. Add entries to the `API_TOOLS` array in `src/index.ts` — name,
   description (describe *when* to use the tool, not just what it does),
   HTTP method, a Zod schema, and a `buildPath` function.
2. Update `.env.example` with any additional required configuration.
3. If the API uses a different auth scheme (API key header, OAuth, etc.),
   adjust the `APIClient` constructor's `headers`.
4. Add error handling specific to the API's error response shape if it's
   not a simple `{status, body}` pair.

## Other integrations

This repo documents 11 MCP integration patterns in
[MCP_MASTERCLASS.md](../../MCP_MASTERCLASS.md):

- **Filesystem** — official `@modelcontextprotocol/server-filesystem` (§13)
- **GitHub** — full worked example in §6
- **PostgreSQL / generic database** — full worked example in §7
- **SQLite** — official `@modelcontextprotocol/server-sqlite` (§13)
- **MongoDB, Docker, AWS, Slack, Notion, Jira, Linear** — follow the
  Custom API pattern in this directory (§8): wrap each service's REST/SDK
  client the same way `APIClient` wraps a generic REST API. Swap `fetch`
  calls for the relevant SDK client (`@aws-sdk/client-*`, `mongodb`,
  `dockerode`, `@slack/web-api`, etc.) and define `API_TOOLS` for the
  operations you need.

See [`mcp-servers/README.md`](../README.md) for the full integration map.

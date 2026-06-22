---
description: Scaffold a new MCP server project (TypeScript SDK, stdio transport, one example tool)
---

Scaffold a new MCP server named `$1`.

1. Create a new directory `mcp-servers/$1/` (or `$1/` if this repo isn't
   using an `mcp-servers/` convention) with:
   - `package.json` depending on `@modelcontextprotocol/sdk`, `zod`,
     and TypeScript dev dependencies
   - `tsconfig.json`
   - `src/index.ts` that:
     - Constructs a `Server` from the MCP SDK
     - Registers `ListTools` and `CallTool` request handlers
     - Implements one example tool with a Zod input schema and a clear
       description (per `MCP_MASTERCLASS.md` conventions)
     - Connects via `StdioServerTransport`
2. Add a `README.md` for the server explaining what it does, its tools,
   and how to run it (`npm install && npm run build && node dist/index.js`).
3. Add a `.mcp.json` snippet (or update the repo's existing `.mcp.json`)
   registering this server so Claude Code can load it.
4. Run `npm install` and `npm run build` (or equivalent) to verify it
   compiles.
5. Summarize the server's tool(s) and how to register/test it.

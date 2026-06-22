# Module 9 -- Model Context Protocol (MCP)

> **Student:** Nikhil (MERN Stack Developer, 5+ years experience)
> **Prerequisites:** Module 1-8 (AI Foundations, LLMs, Prompt Engineering, RAG, Tools, Memory, Agent Architectures, Multi-Agent Systems)
> **Duration:** ~60 hours of study + projects
> **Goal:** Master the Model Context Protocol -- the universal standard for connecting AI models to tools, data, and services. Build, deploy, and operate production MCP servers that any AI client can connect to.

---

## Why This Module Changes Everything

Module 5 taught you how function calling works -- LLMs generate structured JSON, your code
executes the function, you send results back. Module 8 taught you how multiple agents
coordinate. This module is about the protocol that makes all of that interoperable.

Here is the problem MCP solves:

Before MCP, every AI application built its own tool integrations from scratch. If you wanted
Claude to access your database, you wrote a custom integration. If you wanted ChatGPT to
access the same database, you wrote a completely different integration. If you wanted Cursor
to access it, you wrote a third one. Three AI clients times one data source equals three
integrations. Now multiply that by every tool and every client in your stack.

This is the N times M problem. N AI clients times M tools equals N times M integrations.
Every new client requires re-implementing every tool. Every new tool requires integration
with every client. This does not scale.

```
BEFORE MCP: The N x M Problem

+----------+     +-----------+     +----------+
|  Claude  |---->| Database  |     |  ChatGPT |
+----------+  |  +-----------+     +----------+
              |                        |
              |  +-----------+         |
              +->|   Slack   |<--------+
              |  +-----------+         |
              |                        |
              |  +-----------+         |
              +->|  GitHub   |<--------+
              |  +-----------+         |
              |                        |
              |  +-----------+         |
              +->|   Files   |<--------+
                 +-----------+

Each client needs custom code for EVERY tool.
3 clients x 4 tools = 12 integrations.
Add Cursor? 16 integrations. Add VS Code? 20.
```

MCP reduces this to N plus M:

```
AFTER MCP: The N + M Solution

+----------+                     +-----------+
|  Claude  |--+                  | DB Server |--+
+----------+  |                  +-----------+  |
              |   +----------+                  |
+----------+  +-->|          |  +-----------+   |
|  ChatGPT |--+-->|   MCP    |<-|Slack Srvr |---+
+----------+  |   | Protocol |  +-----------+   |
              |   |          |                  |
+----------+  +-->|          |  +-----------+   |
|  Cursor  |--+   +----------+  |GitHub Srv |---+
+----------+                    +-----------+

3 clients + 4 servers = 7 integrations.
Add a new client? It connects to ALL servers instantly.
Add a new server? ALL clients can use it instantly.
```

**The web dev analogy:** MCP is to AI tools what REST was to web APIs. Before REST, every
service had its own custom protocol. SOAP, XML-RPC, custom binary protocols -- integrating
two services meant weeks of work understanding each other's format. REST standardized the
interface: HTTP methods, URLs, JSON payloads. Suddenly any client that speaks HTTP can talk
to any server that speaks HTTP. MCP does exactly this for AI. Any AI client that speaks MCP
can talk to any server that speaks MCP. You build the server once, and Claude, ChatGPT,
Cursor, VS Code, and every future AI client can use it.

By mid-2026, MCP has become the dominant standard:
- 97 million plus monthly SDK downloads
- 10,000 plus public MCP servers
- Adopted by Anthropic, OpenAI, Google, Microsoft, and every major AI platform
- Built into Claude Desktop, ChatGPT, Cursor, VS Code, Windsurf, and dozens more
- The TypeScript SDK is the reference implementation -- perfect for MERN developers

This module teaches you to build MCP servers that any AI client in the world can connect to.
You already know Express middleware, REST APIs, and TypeScript. MCP uses all of that
knowledge. By the end, you will have production MCP servers deployed and serving real AI
clients.

---

## Table of Contents

1. [What is MCP](#1-what-is-mcp)
2. [MCP Architecture](#2-mcp-architecture)
3. [MCP Servers](#3-mcp-servers)
4. [MCP Clients](#4-mcp-clients)
5. [MCP Tools](#5-mcp-tools)
6. [MCP Resources](#6-mcp-resources)
7. [MCP Prompts](#7-mcp-prompts)
8. [MCP in Practice](#8-mcp-in-practice)
9. [Building Production MCP Servers](#9-building-production-mcp-servers)
10. [MCP Ecosystem](#10-mcp-ecosystem)
11. [Code Examples](#11-code-examples)
12. [Projects](#12-projects)
13. [Interview Questions](#13-interview-questions)
14. [Common Mistakes](#14-common-mistakes)
15. [Production Considerations](#15-production-considerations)
16. [Further Reading](#16-further-reading)

---

## 1. What is MCP

### The Protocol

The Model Context Protocol is an open standard created by Anthropic in late 2024 that defines
how AI applications communicate with external tools and data sources. It is a wire protocol --
it specifies the exact message format, transport mechanisms, and capability negotiation that
happens between an AI client and a tool server.

Think of MCP as a contract. The client says "I speak MCP version 2025-06-18." The server
says "I also speak MCP version 2025-06-18, and I offer these tools, these resources, and
these prompts." From that point forward, they communicate using a well-defined set of
JSON-RPC 2.0 messages.

The key insight: MCP separates the AI model from the tools. The model does not need to know
how to call your Postgres database. It does not need a custom plugin. It just needs an MCP
client that connects to your Postgres MCP server. The server handles all the database-specific
logic. The model just sees tools with names, descriptions, and input schemas.

### Why Anthropic Created MCP

Before MCP, Anthropic faced the same problem every AI company faced. They wanted Claude to be
able to access user data -- files, databases, APIs, internal tools. But every integration was
custom. The Claude team was building one-off connectors for each service, and so was every
company that wanted to extend Claude.

The realization was simple: this is a protocol problem, not an implementation problem. The
same realization that led to HTTP, SMTP, and USB. When every device had its own connector,
USB standardized the interface. When every web service had its own communication format, REST
standardized the approach.

Anthropic open-sourced MCP in November 2024 because they understood that a protocol only
works if everyone uses it. Making it open meant competitors could adopt it too, which they
did. OpenAI added MCP support in March 2025. Google followed. Microsoft integrated it into
VS Code and GitHub Copilot. By 2026, MCP is the standard.

### The USB-C Analogy

This analogy is used everywhere in MCP documentation because it is genuinely accurate:

```
USB-C Physical Analogy          MCP Protocol Analogy
========================        ========================
USB-C port on laptop     =     MCP client in AI app
USB-C cable              =     MCP transport (stdio/HTTP)
USB-C device (drive,     =     MCP server (database,
 monitor, charger)              API, file system)
USB protocol spec        =     MCP protocol spec
Device capabilities      =     Server capabilities
 (storage, display)              (tools, resources, prompts)
Plug and play            =     Connect and discover
```

Just as you plug any USB-C device into any USB-C port and it works, you connect any MCP
server to any MCP client and it works. The monitor does not need to know it is connected to
a MacBook vs a ThinkPad. The MCP server does not need to know it is connected to Claude vs
ChatGPT.

### What MCP is NOT

Common misconceptions:

1. **MCP is not an agent framework.** It does not tell you how to build agents, orchestrate
   multi-step workflows, or manage agent memory. It is a communication protocol. Frameworks
   like LangChain, CrewAI, and the OpenAI Agents SDK use MCP as one of their transport layers.

2. **MCP is not function calling.** Function calling is how a model decides to invoke a tool.
   MCP is how the client discovers available tools and communicates with the server that
   implements them. Function calling happens inside the model's context window. MCP happens
   over a transport layer between processes or machines.

3. **MCP is not a replacement for REST APIs.** Your existing REST APIs keep working. MCP
   servers often wrap REST APIs to expose them to AI models. Think of MCP as a layer on top of
   your existing infrastructure, not a replacement for it.

4. **MCP is not Anthropic-specific.** Despite being created by Anthropic, MCP is an open
   standard. It works with any AI model from any provider. The protocol does not assume Claude.

---

## 2. MCP Architecture

### Client-Server Model

MCP uses a client-server architecture that should feel very familiar from web development.
But there is an important nuance about where the client and server live:

```
+------------------------------------------------------------------+
|                        HOST APPLICATION                           |
|  (Claude Desktop, Cursor, VS Code, your custom app)              |
|                                                                  |
|  +-------------------+    +-------------------+                  |
|  |   MCP Client A    |    |   MCP Client B    |                  |
|  | (manages one      |    | (manages one      |                  |
|  |  server conn.)    |    |  server conn.)    |                  |
|  +--------+----------+    +--------+----------+                  |
|           |                        |                             |
+-----------|------------------------|-----------------------------+
            |                        |
            | MCP Protocol           | MCP Protocol
            | (JSON-RPC 2.0)         | (JSON-RPC 2.0)
            |                        |
   +--------v----------+   +--------v----------+
   |   MCP Server A     |   |   MCP Server B    |
   | (e.g., filesystem) |   | (e.g., database)  |
   |                    |   |                    |
   | Exposes:           |   | Exposes:           |
   |  - Tools           |   |  - Tools           |
   |  - Resources       |   |  - Resources       |
   |  - Prompts         |   |  - Prompts         |
   +--------------------+   +--------------------+
```

Key points:

- **Host Application:** The AI application the user interacts with. Claude Desktop, Cursor,
  VS Code, or your own Node.js application. The host creates and manages MCP clients.

- **MCP Client:** Lives inside the host application. Each client maintains a 1:1 connection
  with one MCP server. If the host connects to 5 servers, it creates 5 MCP clients.

- **MCP Server:** A separate process or service that exposes capabilities to the AI model.
  Servers implement the actual functionality -- reading files, querying databases, calling APIs.

**The Express analogy:** The MCP server is like an Express app. It defines routes (tools),
serves static files (resources), and has middleware (authentication, logging). The MCP client
is like Axios or fetch -- it connects to the server and makes requests. The host application
is like your React frontend that uses Axios to talk to the Express backend.

### Transport Layers

MCP supports multiple transport mechanisms, each suited to different deployment scenarios:

```
+-----------------------------------------------------------------------+
|                    MCP TRANSPORT LAYERS                                 |
|                                                                        |
|  Transport          When to Use              How It Works              |
|  =========          ===========              ============              |
|                                                                        |
|  stdio              Local servers,           Client spawns server      |
|                     CLI tools,               as child process.         |
|                     desktop apps             Communicates via           |
|                                              stdin/stdout pipes.       |
|                                                                        |
|  HTTP + SSE         Remote servers,          Server sends events       |
|  (2024 spec)        cloud deployment,        via SSE stream.           |
|                     multi-client.            Client sends requests     |
|                     DEPRECATED in 2025.      via HTTP POST.            |
|                                                                        |
|  Streamable HTTP    Remote servers,          Single HTTP endpoint.     |
|  (2025 spec)        cloud deployment,        Supports both request-    |
|                     production use.          response AND streaming    |
|                     CURRENT STANDARD.        via SSE. Stateless or     |
|                                              stateful sessions.        |
+-----------------------------------------------------------------------+
```

#### stdio Transport

The simplest transport. The client spawns the server as a child process and communicates
through stdin and stdout. Every message is a JSON-RPC object written to the pipe, one per
line.

```
Host Application Process
  |
  +-- spawns --> MCP Server Process
  |                |
  |   stdin ------>|  (client sends requests)
  |                |
  |   stdout <-----|  (server sends responses)
  |                |
  |   stderr <-----|  (server sends logs -- NOT protocol messages)
```

This is how Claude Desktop and Cursor connect to local MCP servers. When you configure a
server in Claude Desktop's config, it spawns that server as a subprocess and uses stdio.

Advantages: No networking, no ports, no authentication needed. Just process communication.
Disadvantages: Server must run on the same machine. Cannot share a server between clients.
No horizontal scaling.

#### Streamable HTTP Transport (Current Standard)

The modern remote transport, introduced in the 2025 MCP spec. It replaces the older HTTP+SSE
transport with a single endpoint design:

```
Client                          Server
  |                                |
  |  POST /mcp                     |
  |  Content-Type: application/json|
  |  {JSON-RPC request}            |
  |------------------------------->|
  |                                |
  |  Response options:             |
  |                                |
  |  Option A: Direct response     |
  |  Content-Type: application/json|
  |  {JSON-RPC response}           |
  |<-------------------------------|
  |                                |
  |  Option B: SSE stream          |
  |  Content-Type: text/event-stream
  |  data: {partial result 1}      |
  |  data: {partial result 2}      |
  |  data: {final result}          |
  |<-------------------------------|
```

The key innovation: the server decides whether to respond with a single JSON response or
open an SSE stream. Short operations return immediately. Long-running operations stream
progress. Same endpoint, flexible response format.

Session management is via the `Mcp-Session-Id` header. The client receives a session ID in
the initialization response and includes it in subsequent requests. Servers can be stateful
(maintaining session state) or stateless (treating each request independently).

### Message Format: JSON-RPC 2.0

Every MCP message follows the JSON-RPC 2.0 specification. If you have used JSON-RPC before
(Ethereum, some microservice architectures), this is identical. If not, it is straightforward:

```
Three message types:

1. REQUEST (client or server sends, expects response)
{
  "jsonrpc": "2.0",
  "id": 1,
  "method": "tools/call",
  "params": {
    "name": "query_database",
    "arguments": { "sql": "SELECT * FROM users LIMIT 10" }
  }
}

2. RESPONSE (reply to a request)
{
  "jsonrpc": "2.0",
  "id": 1,
  "result": {
    "content": [
      { "type": "text", "text": "Found 10 users..." }
    ]
  }
}

3. NOTIFICATION (fire-and-forget, no response expected)
{
  "jsonrpc": "2.0",
  "method": "notifications/progress",
  "params": {
    "progressToken": "abc123",
    "progress": 50,
    "total": 100
  }
}
```

Requests have an `id` field. Responses echo that `id`. Notifications have no `id` -- they
are one-way messages. This is exactly like WebSocket message handling in your MERN apps, but
with a formal structure.

### Capability Negotiation

When a client connects to a server, they exchange capabilities. This is like the TLS
handshake for HTTPS -- both sides declare what they support:

```
Client                                Server
  |                                      |
  |  initialize request                  |
  |  { protocolVersion: "2025-06-18",    |
  |    capabilities: {                   |
  |      roots: { listChanged: true },   |
  |      sampling: {}                    |
  |    },                                |
  |    clientInfo: {                     |
  |      name: "my-app",                |
  |      version: "1.0.0"               |
  |    }                                 |
  |  }                                   |
  |------------------------------------->|
  |                                      |
  |  initialize response                 |
  |  { protocolVersion: "2025-06-18",    |
  |    capabilities: {                   |
  |      tools: { listChanged: true },   |
  |      resources: {                    |
  |        subscribe: true,              |
  |        listChanged: true             |
  |      },                              |
  |      prompts: { listChanged: true }  |
  |    },                                |
  |    serverInfo: {                     |
  |      name: "my-db-server",          |
  |      version: "2.1.0"               |
  |    }                                 |
  |  }                                   |
  |<-------------------------------------|
  |                                      |
  |  initialized notification            |
  |  (client confirms ready)             |
  |------------------------------------->|
  |                                      |
  |  Now: normal request/response flow   |
```

After initialization, both sides know what the other supports. If the server does not declare
a `resources` capability, the client will not send `resources/list` requests. If the client
does not declare `sampling`, the server will not try to request LLM completions from the
client.

---

## 3. MCP Servers

### What Servers Expose

An MCP server exposes three types of capabilities to AI models:

```
+----------------------------------------------------------+
|                  MCP SERVER CAPABILITIES                  |
|                                                          |
|  TOOLS            RESOURCES          PROMPTS             |
|  ============     ==============     ===============     |
|  Actions the      Data the model     Reusable prompt     |
|  model can        can read.          templates with      |
|  execute.         Similar to GET     arguments.          |
|  Similar to       endpoints.                             |
|  POST endpoints.                                         |
|                                                          |
|  Examples:        Examples:          Examples:            |
|  - query_db       - file://config    - summarize_code    |
|  - send_email     - db://users/123   - review_pr         |
|  - create_issue   - api://metrics    - explain_error     |
|                                                          |
|  Model-           Application-       User-               |
|  controlled       controlled         controlled          |
|  (model decides   (app decides       (user selects       |
|   when to call)    when to read)      which to use)      |
+----------------------------------------------------------+
```

The distinction matters:

- **Tools** are like POST/PUT/DELETE endpoints. They perform actions and have side effects.
  The model decides when to call them based on the user's request.
- **Resources** are like GET endpoints. They provide data without side effects. The host
  application typically decides when to read them (e.g., attaching a file to the context).
- **Prompts** are like stored procedures or template endpoints. The user explicitly selects
  them (e.g., from a slash-command menu in Claude Desktop).

### Building a Server: The Basics

An MCP server in TypeScript uses the `@modelcontextprotocol/sdk` package. Here is the
minimal structure:

```typescript
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";

// Create the server
const server = new McpServer({
  name: "my-first-server",
  version: "1.0.0",
});

// Register a tool
server.tool(
  "greet",                              // Tool name
  "Generate a greeting for a person",   // Description (shown to the model)
  {                                     // Input schema (JSON Schema via Zod)
    name: { type: "string", description: "Person's name" },
  },
  async ({ name }) => {                 // Handler function
    return {
      content: [
        { type: "text", text: `Hello, ${name}! Welcome to MCP.` }
      ],
    };
  }
);

// Connect to transport and start
const transport = new StdioServerTransport();
await server.connect(transport);
```

If you have built Express apps, this pattern is immediately familiar. `McpServer` is like
`express()`. `server.tool()` is like `app.post()`. The transport is like `app.listen()`. The
handler function is like your route handler.

### Server Lifecycle

```
+-----------------------------------------------------------+
|                    MCP SERVER LIFECYCLE                     |
|                                                            |
|  1. SPAWN          Client starts server process            |
|     |               (or server starts independently        |
|     |                for HTTP transport)                    |
|     v                                                      |
|  2. INITIALIZE     Client sends initialize request.        |
|     |              Server responds with capabilities.      |
|     |              Client sends initialized notification.  |
|     v                                                      |
|  3. OPERATIONAL    Normal request/response flow.           |
|     |              Client calls tools, reads resources,    |
|     |              lists prompts. Server responds.         |
|     |              Notifications flow both directions.     |
|     v                                                      |
|  4. SHUTDOWN       Client sends close request or           |
|                    drops the connection. Server cleans     |
|                    up resources and exits.                 |
+-----------------------------------------------------------+
```

For stdio servers, the lifecycle is tied to the client. When Claude Desktop starts, it
spawns your server. When Claude Desktop quits, the server process ends.

For HTTP servers, the lifecycle is independent. Your server runs continuously (like an Express
app on a port), and clients connect and disconnect as needed.

### Stateless vs Stateful Servers

The 2025 MCP spec introduced first-class support for stateless servers, which is a critical
production concern:

**Stateful servers** maintain session state between requests. They remember what the client
has done, can hold database connections, and track conversation context. This is like Express
with session middleware -- great for desktop apps, harder to scale.

**Stateless servers** treat each request independently. No session memory. Each request
contains all the context needed to process it. This is like a REST API with JWT auth -- easy
to scale horizontally, easy to deploy behind a load balancer.

```
STATEFUL                              STATELESS
=========                             =========
Client A: "Open file X"               Each request: "Read file X"
Server: *remembers file X is open*     Server: *opens, reads, closes*
Client A: "Read line 5"               Each request is self-contained
Server: *reads from remembered file*   No session state to manage

Pros:                                 Pros:
- Efficient for multi-step ops        - Horizontally scalable
- Can hold connections open           - Deploy behind load balancer
- Natural for conversations           - No session cleanup needed
                                      - Simpler failure recovery
Cons:                                 Cons:
- Hard to scale horizontally          - May re-do setup work per request
- Session cleanup on disconnect       - Client must send full context
- Memory grows with connections       - Cannot hold connections open
```

For most production deployments in 2026, stateless servers behind a load balancer is the
recommended approach. The `Mcp-Session-Id` header can still be used for routing hints, but
the server does not depend on session state.

---

## 4. MCP Clients

### How Clients Discover and Connect

MCP clients discover servers through configuration. There is no automatic discovery protocol
(unlike mDNS for network devices). The user or application explicitly configures which
servers to connect to.

For Claude Desktop, configuration lives in a JSON file:

```json
{
  "mcpServers": {
    "filesystem": {
      "command": "npx",
      "args": ["-y", "@modelcontextprotocol/server-filesystem", "/Users/nikhil/projects"],
      "env": {
        "NODE_ENV": "production"
      }
    },
    "database": {
      "command": "node",
      "args": ["./my-db-server/dist/index.js"],
      "env": {
        "DATABASE_URL": "postgresql://localhost:5432/mydb"
      }
    },
    "remote-api": {
      "url": "https://mcp.mycompany.com/api",
      "headers": {
        "Authorization": "Bearer ${API_TOKEN}"
      }
    }
  }
}
```

Local servers use `command` and `args` (stdio transport). Remote servers use `url`
(Streamable HTTP transport). Environment variables pass configuration like database URLs and
API keys.

### Client Implementation

Building an MCP client in your own application is straightforward with the SDK:

```typescript
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js";

// Create the client
const client = new Client({
  name: "my-ai-app",
  version: "1.0.0",
});

// Connect to a stdio server
const transport = new StdioClientTransport({
  command: "node",
  args: ["./my-server/dist/index.js"],
});

await client.connect(transport);

// Now discover what the server offers
const tools = await client.listTools();
console.log("Available tools:", tools.tools.map(t => t.name));

const resources = await client.listResources();
console.log("Available resources:", resources.resources.map(r => r.uri));

// Call a tool
const result = await client.callTool({
  name: "query_database",
  arguments: { sql: "SELECT COUNT(*) FROM users" },
});

console.log("Result:", result.content);
```

For HTTP servers, swap the transport:

```typescript
import { StreamableHTTPClientTransport } from "@modelcontextprotocol/sdk/client/streamableHttp.js";

const transport = new StreamableHTTPClientTransport(
  new URL("https://mcp.mycompany.com/api")
);

await client.connect(transport);
// Same API from here -- listTools, callTool, etc.
```

The client API is transport-agnostic. Your application code does not change whether you are
connecting to a local stdio server or a remote HTTP server. This is the power of the protocol
abstraction.

### Multi-Server Client Architecture

Production AI applications typically connect to multiple MCP servers simultaneously:

```
+------------------------------------------------------------------+
|                     YOUR AI APPLICATION                            |
|                                                                    |
|  +------------------+  +------------------+  +-----------------+  |
|  | MCP Client #1    |  | MCP Client #2    |  | MCP Client #3   |  |
|  | -> filesystem    |  | -> database      |  | -> github       |  |
|  | server           |  | server           |  | server          |  |
|  +------------------+  +------------------+  +-----------------+  |
|                                                                    |
|  Tool Aggregation Layer:                                           |
|  All tools from all servers are merged and presented to the LLM   |
|  as a single unified tool list. Tool names must be unique across  |
|  all connected servers.                                           |
|                                                                    |
|  +-----------------------------------------------------------+   |
|  |  LLM sees: read_file, write_file, query_db, insert_record,|   |
|  |  create_issue, list_prs, merge_pr, ...                     |   |
|  +-----------------------------------------------------------+   |
+------------------------------------------------------------------+
```

The host aggregates tools from all connected servers into a single list that the LLM sees.
From the model's perspective, there are no "servers" -- just a flat list of available tools.
The client layer handles routing each tool call to the correct server.

---

## 5. MCP Tools

### Defining Tools with JSON Schema

Tools are the most commonly used MCP capability. They let the AI model perform actions. Every
tool has three parts: a name, a description, and an input schema.

The name is what the model uses to call the tool. Keep it snake_case, descriptive, and
action-oriented: `query_database`, `send_email`, `create_issue`.

The description is critical. This is what the model reads to decide WHEN to use the tool.
Write it like API documentation for an intelligent consumer. Include what the tool does, when
to use it, and what it returns.

The input schema uses JSON Schema (typically via Zod in the TypeScript SDK) to define the
expected arguments:

```typescript
import { z } from "zod";

server.tool(
  "query_database",
  "Execute a read-only SQL query against the application database. " +
  "Use this when the user asks about data, metrics, or records. " +
  "Only SELECT queries are allowed. Returns results as a formatted table. " +
  "Maximum 100 rows returned.",
  {
    query: z.string().describe(
      "SQL SELECT query to execute. Must be read-only. " +
      "Example: SELECT name, email FROM users WHERE active = true"
    ),
    limit: z.number().optional().default(50).describe(
      "Maximum number of rows to return. Default 50, max 100."
    ),
  },
  async ({ query, limit }) => {
    // Validate it is actually a SELECT query
    if (!query.trim().toUpperCase().startsWith("SELECT")) {
      return {
        content: [{ type: "text", text: "Error: Only SELECT queries are allowed." }],
        isError: true,
      };
    }

    const results = await db.query(`${query} LIMIT ${Math.min(limit, 100)}`);
    return {
      content: [{ type: "text", text: formatAsTable(results) }],
    };
  }
);
```

### Tool Execution Flow

Here is the complete flow of a tool call in MCP, from user message to final response:

```
+-----------------------------------------------------------------------+
|                    TOOL CALLING FLOW IN MCP                            |
|                                                                        |
|  1. User: "How many active users do we have?"                          |
|     |                                                                  |
|  2. Host sends user message + tool list to LLM                         |
|     |                                                                  |
|  3. LLM decides to call query_database tool                            |
|     Returns: { tool: "query_database",                                 |
|               args: { query: "SELECT COUNT(*) FROM users              |
|                        WHERE active = true" } }                        |
|     |                                                                  |
|  4. Host receives tool call from LLM                                   |
|     Looks up which MCP client owns "query_database"                    |
|     |                                                                  |
|  5. MCP Client sends tools/call request to MCP Server                  |
|     { method: "tools/call",                                            |
|       params: { name: "query_database",                                |
|                 arguments: { query: "SELECT COUNT(*)..." } } }         |
|     |                                                                  |
|  6. MCP Server executes the handler function                           |
|     Validates input, runs the query, formats result                    |
|     |                                                                  |
|  7. MCP Server returns result to MCP Client                            |
|     { content: [{ type: "text", text: "Count: 15,234" }] }            |
|     |                                                                  |
|  8. Host sends tool result back to LLM                                 |
|     |                                                                  |
|  9. LLM generates final response:                                      |
|     "You have 15,234 active users in the database."                    |
+-----------------------------------------------------------------------+
```

Notice the separation of concerns. The LLM never touches the database. The MCP server never
sees the conversation context. The host orchestrates the flow. Each component does its job.

### Tool Listing

Clients discover available tools via the `tools/list` method:

```typescript
// Client sends:
{ "jsonrpc": "2.0", "id": 1, "method": "tools/list" }

// Server responds:
{
  "jsonrpc": "2.0",
  "id": 1,
  "result": {
    "tools": [
      {
        "name": "query_database",
        "description": "Execute a read-only SQL query...",
        "inputSchema": {
          "type": "object",
          "properties": {
            "query": { "type": "string", "description": "SQL SELECT query..." },
            "limit": { "type": "number", "description": "Max rows..." }
          },
          "required": ["query"]
        }
      },
      {
        "name": "list_tables",
        "description": "List all tables in the database...",
        "inputSchema": {
          "type": "object",
          "properties": {},
          "required": []
        }
      }
    ]
  }
}
```

The tool list is sent to the LLM as part of the system prompt or tool definitions. The model
reads the names, descriptions, and schemas to decide which tool to use and how to construct
the arguments. This is why good descriptions matter enormously -- they are the model's only
documentation.

### Tool Annotations

The 2025 MCP spec added tool annotations that provide metadata about tool behavior without
affecting the protocol. These help clients make UI and safety decisions:

```typescript
server.tool(
  "delete_record",
  {
    description: "Permanently delete a record from the database",
    annotations: {
      destructive: true,        // This tool destroys data
      readOnly: false,          // Not a read-only operation
      idempotent: false,        // Calling twice has different effects
      openWorld: false,         // Does not interact with external entities
    },
  },
  { id: z.string().describe("Record ID to delete") },
  async ({ id }) => {
    await db.delete("records", id);
    return { content: [{ type: "text", text: `Deleted record ${id}` }] };
  }
);
```

Clients can use annotations to show confirmation dialogs for destructive tools, auto-approve
read-only tools, or implement retry logic for idempotent tools.

---

## 6. MCP Resources

### Exposing Data to the Model

Resources represent data that the model can read. Unlike tools (which the model calls to
perform actions), resources are typically loaded by the host application to provide context.

Think of resources like files in a project that an IDE loads into the editor. The user or
application decides which resources to attach to the conversation. The model then has access
to that data when reasoning.

```typescript
// Static resource -- always available at a fixed URI
server.resource(
  "config",                             // Resource name
  "app://config/database",              // URI
  "Current database configuration",     // Description
  async () => {
    const config = await loadConfig();
    return {
      contents: [
        {
          uri: "app://config/database",
          mimeType: "application/json",
          text: JSON.stringify(config, null, 2),
        },
      ],
    };
  }
);
```

### Resource Templates

Resource templates allow dynamic URIs with parameters, like Express route parameters:

```typescript
// Dynamic resource template -- URI contains parameters
server.resourceTemplate(
  "user/{userId}",                      // URI template
  "User profile data",                  // Description
  async ({ userId }) => {
    const user = await db.findUser(userId);
    return {
      contents: [
        {
          uri: `user://${userId}`,
          mimeType: "application/json",
          text: JSON.stringify(user, null, 2),
        },
      ],
    };
  }
);
```

The client can request `user://123` or `user://456` and the template handles both. This is
exactly like Express route parameters: `app.get('/users/:userId', handler)`.

### URI Schemes

MCP resources use URIs to identify data. The scheme can be anything meaningful:

```
Standard schemes:
  file:///path/to/document.txt       Local file
  https://api.example.com/data       Web resource

Custom schemes (you define these):
  db://users/123                     Database record
  slack://channels/general           Slack channel data
  mongo://mydb/users?active=true     MongoDB query result
  config://app/settings              Application config
  log://server/2026-06-13            Server logs for a date
```

The URI scheme is informational. MCP does not enforce any scheme-specific behavior. Your
server decides what each URI means and how to resolve it. The URI just needs to be unique
and meaningful.

### Resource vs Tool: When to Use Which

```
+---------------------------------------------------------------+
|              RESOURCE vs TOOL DECISION GUIDE                   |
|                                                                |
|  Use a RESOURCE when:         Use a TOOL when:                |
|  ========================     =========================        |
|  You are exposing data        You are performing an action     |
|  No side effects              Has side effects                 |
|  Data the model reads         Action the model executes        |
|  Context for reasoning        Capability for doing             |
|  Application decides when     Model decides when               |
|  to load                      to call                          |
|                                                                |
|  Examples:                    Examples:                        |
|  - Database schema            - Execute a query                |
|  - Config files               - Update a config                |
|  - API documentation          - Call an API                    |
|  - User profile data          - Update user profile            |
|  - Log files                  - Clear logs                     |
+---------------------------------------------------------------+
```

A practical guideline: if the model should be able to trigger it spontaneously during
reasoning, make it a tool. If it provides background context that informs the model's
decisions, make it a resource.

---

## 7. MCP Prompts

### Reusable Prompt Templates

MCP prompts are pre-written prompt templates that the server exposes. Users select them
explicitly (like slash commands in Slack or Claude Desktop). They are not automatically
injected into conversations.

```typescript
server.prompt(
  "review_code",                        // Prompt name
  "Review code for bugs, performance issues, and best practices",
  {
    language: z.string().describe("Programming language of the code"),
    focus: z.enum(["security", "performance", "readability", "all"])
      .optional()
      .default("all")
      .describe("What to focus the review on"),
  },
  async ({ language, focus }) => {
    return {
      messages: [
        {
          role: "user",
          content: {
            type: "text",
            text: `You are reviewing ${language} code. ` +
              `Focus on: ${focus}. ` +
              `For each issue found, provide:\n` +
              `1. The problematic code\n` +
              `2. Why it is a problem\n` +
              `3. The fix\n` +
              `4. Severity (critical/warning/info)\n\n` +
              `Review the following code:`,
          },
        },
      ],
    };
  }
);
```

When the user selects this prompt in their AI client, the client fills in the arguments
(possibly with a UI form) and sends the resulting messages to the LLM. The prompt can also
include embedded resources to provide additional context.

### Prompt Discovery

Clients discover prompts via `prompts/list` and retrieve a specific prompt via `prompts/get`:

```typescript
// Client: list available prompts
const { prompts } = await client.listPrompts();
// Returns: [{ name: "review_code", description: "...", arguments: [...] }]

// Client: get a specific prompt with arguments
const { messages } = await client.getPrompt({
  name: "review_code",
  arguments: { language: "typescript", focus: "security" },
});
// Returns: { messages: [{ role: "user", content: { type: "text", text: "..." } }] }
```

### When to Use Prompts vs Tools

Prompts and tools serve different purposes:

- **Tools** are for the model. The model decides to call a tool during reasoning.
- **Prompts** are for the user. The user explicitly selects a prompt to start or guide a
  conversation.

Think of prompts as "expert modes" or "workflow starters." A code review prompt sets up the
model with the right instructions. A debugging prompt establishes a systematic approach. The
user chooses to enter these modes; the model does not spontaneously decide to.

---

## 8. MCP in Practice

### Claude Desktop

Claude Desktop was the first major AI client with MCP support. Configuration file location:

- macOS: `~/Library/Application Support/Claude/claude_desktop_config.json`
- Windows: `%APPDATA%\Claude\claude_desktop_config.json`

```json
{
  "mcpServers": {
    "filesystem": {
      "command": "npx",
      "args": ["-y", "@modelcontextprotocol/server-filesystem", "/Users/nikhil/projects"]
    },
    "github": {
      "command": "npx",
      "args": ["-y", "@modelcontextprotocol/server-github"],
      "env": {
        "GITHUB_TOKEN": "ghp_your_token_here"
      }
    },
    "postgres": {
      "command": "npx",
      "args": ["-y", "@modelcontextprotocol/server-postgres"],
      "env": {
        "DATABASE_URL": "postgresql://localhost:5432/myapp"
      }
    }
  }
}
```

After saving this config and restarting Claude Desktop, you will see a hammer icon in the
chat interface showing the number of available tools. Claude can now read your files, interact
with GitHub, and query your database -- all through MCP.

### Cursor and VS Code

Cursor and VS Code support MCP through their settings. In Cursor, you can add MCP servers
via the settings UI or through `.cursor/mcp.json` in your project:

```json
{
  "mcpServers": {
    "my-project-db": {
      "command": "node",
      "args": ["./mcp-servers/db-server.js"],
      "env": {
        "DATABASE_URL": "${env:DATABASE_URL}"
      }
    }
  }
}
```

VS Code uses a similar configuration in `.vscode/mcp.json`. This means MCP server
configurations can be committed to your repository, so every developer on the team
automatically gets access to the same MCP tools.

### OpenAI Integration

OpenAI added MCP support in 2025, allowing ChatGPT and the Assistants API to connect to MCP
servers. Their integration focuses on remote (HTTP) MCP servers:

```typescript
import OpenAI from "openai";

const client = new OpenAI();

const response = await client.responses.create({
  model: "gpt-4.1",
  tools: [
    {
      type: "mcp",
      server_label: "my-server",
      server_url: "https://mcp.mycompany.com/api",
      headers: {
        Authorization: "Bearer ${MCP_API_KEY}",
      },
    },
  ],
  input: "How many active users do we have?",
});
```

The OpenAI SDK handles the MCP protocol internally. It connects to your server, discovers
tools, and routes tool calls -- all through the standard MCP protocol.

### Connecting to Existing Servers

The fastest way to start with MCP is to use existing servers. The MCP ecosystem has thousands
of pre-built servers for common services:

```
Popular Pre-Built MCP Servers (2026):
=============================================
Server                    What It Does
-----                     ------------
@modelcontextprotocol/    Read/write local files
  server-filesystem

@modelcontextprotocol/    GitHub issues, PRs, repos
  server-github

@modelcontextprotocol/    Query Postgres databases
  server-postgres

@modelcontextprotocol/    Google Drive access
  server-gdrive

@modelcontextprotocol/    Slack messages, channels
  server-slack

@modelcontextprotocol/    Web browser control
  server-puppeteer

@modelcontextprotocol/    Git operations
  server-git

Community servers:
  mcp-server-mongodb      MongoDB operations
  mcp-server-redis        Redis key-value ops
  mcp-server-docker       Docker management
  mcp-server-kubernetes   K8s cluster operations
  mcp-server-notion       Notion pages/databases
  mcp-server-linear       Linear issue tracking
```

Installing and using one is typically a single npx command in your MCP client configuration.

---

## 9. Building Production MCP Servers

### Error Handling

Production MCP servers must handle errors gracefully. There are two levels of errors:

1. **Protocol-level errors:** Problems with the MCP message itself (invalid JSON-RPC,
   unknown method, malformed parameters). These use standard JSON-RPC error codes.

2. **Tool-level errors:** Problems executing the tool (database connection failed, API
   returned 500, invalid input). These use the `isError` flag in tool results.

```typescript
server.tool(
  "query_database",
  "Execute a SQL query",
  { query: z.string(), timeout: z.number().optional().default(5000) },
  async ({ query, timeout }) => {
    // Input validation
    if (!query.trim()) {
      return {
        content: [{ type: "text", text: "Error: Query cannot be empty" }],
        isError: true,
      };
    }

    // Sanitize: prevent dangerous operations
    const upperQuery = query.trim().toUpperCase();
    if (upperQuery.startsWith("DROP") || upperQuery.startsWith("TRUNCATE")) {
      return {
        content: [{
          type: "text",
          text: "Error: DROP and TRUNCATE operations are not allowed"
        }],
        isError: true,
      };
    }

    try {
      const result = await Promise.race([
        db.query(query),
        new Promise((_, reject) =>
          setTimeout(() => reject(new Error("Query timeout")), timeout)
        ),
      ]);

      return {
        content: [{
          type: "text",
          text: formatResults(result),
        }],
      };
    } catch (error) {
      // Log the full error server-side
      logger.error("Database query failed", {
        query,
        error: error.message,
        stack: error.stack,
      });

      // Return a safe error message to the model
      return {
        content: [{
          type: "text",
          text: `Database error: ${error.message}. Please try a simpler query.`,
        }],
        isError: true,
      };
    }
  }
);
```

Key principles:
- Always validate inputs before execution
- Use `isError: true` for tool-level errors so the model knows something went wrong
- Log full error details server-side but return safe messages to the model
- Implement timeouts for external calls
- Never expose stack traces or internal details to the model

### Authentication: OAuth 2.1

The 2025 MCP spec standardized authentication using OAuth 2.1. For remote MCP servers that
require authentication, here is the flow:

```
+-----------------------------------------------------------------------+
|                    MCP OAuth 2.1 FLOW                                  |
|                                                                        |
|  Client                   Server                  Auth Provider        |
|    |                         |                         |               |
|    |  GET /.well-known/      |                         |               |
|    |  oauth-authorization-   |                         |               |
|    |  server                 |                         |               |
|    |------------------------>|                         |               |
|    |                         |                         |               |
|    |  { authorization_       |                         |               |
|    |    endpoint,            |                         |               |
|    |    token_endpoint }     |                         |               |
|    |<------------------------|                         |               |
|    |                         |                         |               |
|    |  Authorization request  |                         |               |
|    |  (PKCE code challenge)  |                         |               |
|    |-------------------------------------------------->|               |
|    |                         |                         |               |
|    |  User authenticates     |                         |               |
|    |  (browser redirect)     |                         |               |
|    |<--------------------------------------------------|               |
|    |                         |                         |               |
|    |  Exchange code for      |                         |               |
|    |  token (PKCE verifier)  |                         |               |
|    |-------------------------------------------------->|               |
|    |                         |                         |               |
|    |  Access token +         |                         |               |
|    |  refresh token          |                         |               |
|    |<--------------------------------------------------|               |
|    |                         |                         |               |
|    |  MCP requests with      |                         |               |
|    |  Authorization: Bearer  |                         |               |
|    |  <token>                |                         |               |
|    |------------------------>|                         |               |
|    |                         |                         |               |
+-----------------------------------------------------------------------+
```

Implementing OAuth on the server side:

```typescript
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/streamableHttp.js";
import express from "express";

const app = express();
const mcpServer = new McpServer({
  name: "authenticated-server",
  version: "1.0.0",
});

// OAuth metadata endpoint
app.get("/.well-known/oauth-authorization-server", (req, res) => {
  res.json({
    issuer: "https://mcp.mycompany.com",
    authorization_endpoint: "https://auth.mycompany.com/authorize",
    token_endpoint: "https://auth.mycompany.com/token",
    registration_endpoint: "https://auth.mycompany.com/register",
    response_types_supported: ["code"],
    grant_types_supported: ["authorization_code", "refresh_token"],
    code_challenge_methods_supported: ["S256"],
    token_endpoint_auth_methods_supported: ["client_secret_post"],
  });
});

// MCP endpoint with auth middleware
app.post("/mcp", authenticateToken, async (req, res) => {
  const transport = new StreamableHTTPServerTransport({
    sessionIdGenerator: () => crypto.randomUUID(),
  });
  await mcpServer.connect(transport);
  await transport.handleRequest(req, res);
});

// Auth middleware
function authenticateToken(req, res, next) {
  const authHeader = req.headers.authorization;
  if (!authHeader?.startsWith("Bearer ")) {
    return res.status(401).json({ error: "Missing bearer token" });
  }

  const token = authHeader.slice(7);
  try {
    const payload = verifyJWT(token);
    req.user = payload;
    next();
  } catch {
    return res.status(403).json({ error: "Invalid token" });
  }
}

app.listen(3000);
```

### Rate Limiting

MCP servers should implement rate limiting, especially for remote deployments:

```typescript
import { RateLimiter } from "./rate-limiter.js";

const limiter = new RateLimiter({
  windowMs: 60_000,      // 1 minute window
  maxRequests: 60,        // 60 requests per window
  keyExtractor: (req) => req.user?.id || req.ip,
});

// In your tool handler:
server.tool(
  "expensive_operation",
  "Perform a resource-intensive operation",
  { input: z.string() },
  async ({ input }, { meta }) => {
    const userId = meta?.userId || "anonymous";

    if (!limiter.tryConsume(userId)) {
      return {
        content: [{
          type: "text",
          text: "Rate limit exceeded. Please wait before making more requests.",
        }],
        isError: true,
      };
    }

    // Proceed with the operation
    const result = await performExpensiveOperation(input);
    return { content: [{ type: "text", text: result }] };
  }
);
```

### Logging and Observability

MCP servers should produce structured logs. The protocol reserves stderr for logging (stdout
is the protocol channel for stdio servers):

```typescript
import pino from "pino";

// For stdio servers: log to stderr, NOT stdout
const logger = pino({
  transport: {
    target: "pino-pretty",
    options: { destination: 2 }, // stderr file descriptor
  },
});

// MCP also supports sending log messages to the client
server.server.sendLoggingMessage({
  level: "info",
  logger: "database",
  data: "Connected to PostgreSQL",
});
```

For production monitoring, emit structured logs that your observability stack can ingest:

```typescript
function logToolCall(toolName: string, args: unknown, result: unknown, duration: number) {
  logger.info({
    event: "tool_call",
    tool: toolName,
    arguments: args,
    success: !result.isError,
    durationMs: duration,
    timestamp: new Date().toISOString(),
  });
}

// Wrap tool handlers with logging
function withLogging(toolName: string, handler: Function) {
  return async (...args: any[]) => {
    const start = Date.now();
    try {
      const result = await handler(...args);
      logToolCall(toolName, args[0], result, Date.now() - start);
      return result;
    } catch (error) {
      logger.error({
        event: "tool_error",
        tool: toolName,
        error: error.message,
        durationMs: Date.now() - start,
      });
      throw error;
    }
  };
}
```

### 2026 Spec Updates

The MCP specification continues to evolve. Key 2025-2026 updates:

**Stateless HTTP:** The `Streamable HTTP` transport supports fully stateless servers. The
server does not need to maintain session state between requests. This enables horizontal
scaling behind load balancers and serverless deployments.

**ttlMs Caching:** Tools, resources, and prompts can include a `_meta.ttlMs` field indicating
how long the client should cache the list. This reduces unnecessary `tools/list` calls:

```typescript
// Server responds to tools/list with caching hint
{
  "tools": [...],
  "_meta": {
    "ttlMs": 300000  // Client can cache this list for 5 minutes
  }
}
```

**Tool Annotations:** Metadata about tool behavior (destructive, readOnly, idempotent,
openWorld) that clients use for UI decisions and safety checks.

**JSON-RPC Batching:** Multiple JSON-RPC requests can be sent in a single HTTP request,
reducing network round trips.

**Structured Content:** Tool results can include structured data alongside text, enabling
richer client-side rendering.

---

## 10. MCP Ecosystem

### The MCP Registry

The MCP ecosystem has grown around registries and discovery mechanisms. The official MCP
registry at mcp.so and other community registries catalog thousands of servers:

```
+-----------------------------------------------------------------------+
|                     MCP ECOSYSTEM (2026)                               |
|                                                                        |
|  Registry Layer:                                                       |
|  +-------------------+  +------------------+  +-------------------+   |
|  | mcp.so (official) |  | Smithery.ai      |  | Community repos   |   |
|  | 10,000+ servers   |  | Hosted servers   |  | npm packages      |   |
|  +-------------------+  +------------------+  +-------------------+   |
|                                                                        |
|  Server Categories:                                                    |
|  +------------------+  +------------------+  +-------------------+    |
|  | Data & Storage   |  | Dev Tools        |  | Communication     |    |
|  | - Filesystem     |  | - GitHub         |  | - Slack           |    |
|  | - PostgreSQL     |  | - GitLab         |  | - Email           |    |
|  | - MongoDB        |  | - Docker         |  | - Discord         |    |
|  | - Redis          |  | - Kubernetes     |  | - Twilio          |    |
|  | - S3             |  | - CI/CD          |  | - Teams           |    |
|  | - SQLite         |  | - Sentry         |  | - Notion          |    |
|  +------------------+  +------------------+  +-------------------+    |
|                                                                        |
|  +------------------+  +------------------+  +-------------------+    |
|  | Web & Browser    |  | Business Apps    |  | Infrastructure    |    |
|  | - Puppeteer      |  | - Salesforce     |  | - AWS             |    |
|  | - Playwright     |  | - HubSpot        |  | - GCP             |    |
|  | - Fetch          |  | - Stripe         |  | - Azure           |    |
|  | - Crawl4AI       |  | - QuickBooks     |  | - Terraform       |    |
|  +------------------+  +------------------+  +-------------------+    |
+-----------------------------------------------------------------------+
```

### Build vs Use Existing

Decision framework for when to build a custom MCP server vs use an existing one:

```
Use an existing server when:
- A well-maintained server exists for your service
- You need standard CRUD operations
- The server is from the official @modelcontextprotocol org or has significant adoption
- You do not need custom business logic in the tools

Build a custom server when:
- No server exists for your service
- You need domain-specific tools with custom logic
- You need to combine data from multiple sources in one tool
- You need custom auth integration with your identity provider
- You need fine-grained access control per user or tenant
- The existing server does not expose the right abstraction for your use case
```

### Future Roadmap

MCP continues to evolve. Areas of active development in 2026:

1. **Agent-to-Agent communication:** Using MCP as the protocol between agents, not just
   between agents and tools. This builds on Module 8's multi-agent patterns.

2. **Elicitation:** A new primitive that allows servers to request additional information from
   the user mid-execution, enabling interactive workflows.

3. **Streaming tool results:** Tools that stream partial results as they execute, enabling
   real-time progress for long-running operations.

4. **Registry standardization:** A standard protocol for discovering and installing MCP
   servers, similar to npm for packages.

5. **Authorization scoping:** Fine-grained permissions that let users control exactly what
   each MCP server can access.

---

## 11. Code Examples

### Beginner: Calculator MCP Server

A simple MCP server that exposes basic math operations. This demonstrates server creation,
tool registration, input validation, and error handling.

```typescript
// File: calculator-server/src/index.ts

import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { z } from "zod";

const server = new McpServer({
  name: "calculator",
  version: "1.0.0",
});

// ─── Tool: add ──────────────────────────────────────────────
server.tool(
  "add",
  "Add two numbers together. Use when the user asks to add, sum, or total numbers.",
  {
    a: z.number().describe("First number"),
    b: z.number().describe("Second number"),
  },
  async ({ a, b }) => ({
    content: [{ type: "text", text: `${a} + ${b} = ${a + b}` }],
  })
);

// ─── Tool: subtract ────────────────────────────────────────
server.tool(
  "subtract",
  "Subtract one number from another. Use for subtraction or difference.",
  {
    a: z.number().describe("Number to subtract from"),
    b: z.number().describe("Number to subtract"),
  },
  async ({ a, b }) => ({
    content: [{ type: "text", text: `${a} - ${b} = ${a - b}` }],
  })
);

// ─── Tool: multiply ────────────────────────────────────────
server.tool(
  "multiply",
  "Multiply two numbers. Use for multiplication or product.",
  {
    a: z.number().describe("First number"),
    b: z.number().describe("Second number"),
  },
  async ({ a, b }) => ({
    content: [{ type: "text", text: `${a} * ${b} = ${a * b}` }],
  })
);

// ─── Tool: divide ───────────────────────────────────────────
server.tool(
  "divide",
  "Divide one number by another. Returns error for division by zero.",
  {
    a: z.number().describe("Dividend (number to divide)"),
    b: z.number().describe("Divisor (number to divide by)"),
  },
  async ({ a, b }) => {
    if (b === 0) {
      return {
        content: [{ type: "text", text: "Error: Division by zero is not allowed." }],
        isError: true,
      };
    }
    const result = a / b;
    const formatted = Number.isInteger(result) ? result.toString() : result.toFixed(6);
    return {
      content: [{ type: "text", text: `${a} / ${b} = ${formatted}` }],
    };
  }
);

// ─── Tool: percentage ───────────────────────────────────────
server.tool(
  "percentage",
  "Calculate what percentage one number is of another, or calculate a percentage of a number.",
  {
    operation: z.enum(["of", "is_what_percent"])
      .describe("'of': calculate X% of Y. 'is_what_percent': X is what % of Y?"),
    x: z.number().describe("First number"),
    y: z.number().describe("Second number"),
  },
  async ({ operation, x, y }) => {
    if (operation === "of") {
      const result = (x / 100) * y;
      return {
        content: [{ type: "text", text: `${x}% of ${y} = ${result}` }],
      };
    } else {
      if (y === 0) {
        return {
          content: [{ type: "text", text: "Error: Cannot calculate percentage of zero." }],
          isError: true,
        };
      }
      const result = (x / y) * 100;
      return {
        content: [{ type: "text", text: `${x} is ${result.toFixed(2)}% of ${y}` }],
      };
    }
  }
);

// ─── Start the server ───────────────────────────────────────
const transport = new StdioServerTransport();
await server.connect(transport);
console.error("Calculator MCP server started on stdio");
```

To use this server with Claude Desktop, add to your config:

```json
{
  "mcpServers": {
    "calculator": {
      "command": "npx",
      "args": ["tsx", "./calculator-server/src/index.ts"]
    }
  }
}
```

### Intermediate: Multi-Capability MCP Server

A server with tools, resources, and prompts -- demonstrating all three MCP primitives. This
server provides weather data, note management, and a code review prompt.

```typescript
// File: multi-server/src/index.ts

import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { z } from "zod";
import fs from "fs/promises";
import path from "path";

const server = new McpServer({
  name: "multi-capability-server",
  version: "1.0.0",
});

// ═══════════════════════════════════════════════════════════
// TOOLS: Actions the model can perform
// ═══════════════════════════════════════════════════════════

// ─── Tool: get_weather ──────────────────────────────────────
interface WeatherData {
  temperature: number;
  condition: string;
  humidity: number;
  wind_speed: number;
}

async function fetchWeather(city: string): Promise<WeatherData> {
  const apiKey = process.env.WEATHER_API_KEY;
  if (!apiKey) {
    throw new Error("WEATHER_API_KEY environment variable not set");
  }

  const response = await fetch(
    `https://api.openweathermap.org/data/2.5/weather?q=${encodeURIComponent(city)}&appid=${apiKey}&units=metric`
  );

  if (!response.ok) {
    throw new Error(`Weather API returned ${response.status}: ${response.statusText}`);
  }

  const data = await response.json();
  return {
    temperature: data.main.temp,
    condition: data.weather[0].description,
    humidity: data.main.humidity,
    wind_speed: data.wind.speed,
  };
}

server.tool(
  "get_weather",
  "Get the current weather for a city. Returns temperature (Celsius), " +
  "conditions, humidity, and wind speed.",
  {
    city: z.string().describe("City name, e.g., 'Mumbai' or 'New York'"),
  },
  async ({ city }) => {
    try {
      const weather = await fetchWeather(city);
      return {
        content: [{
          type: "text",
          text: [
            `Weather in ${city}:`,
            `  Temperature: ${weather.temperature}C`,
            `  Condition: ${weather.condition}`,
            `  Humidity: ${weather.humidity}%`,
            `  Wind: ${weather.wind_speed} m/s`,
          ].join("\n"),
        }],
      };
    } catch (error) {
      return {
        content: [{
          type: "text",
          text: `Failed to get weather for "${city}": ${(error as Error).message}`,
        }],
        isError: true,
      };
    }
  }
);

// ─── Tool: manage_notes ─────────────────────────────────────
const NOTES_DIR = process.env.NOTES_DIR || "./notes";

server.tool(
  "create_note",
  "Create a new text note. Notes are stored as files. " +
  "Use when the user asks to save, write down, or remember something.",
  {
    title: z.string().describe("Note title (used as filename)"),
    content: z.string().describe("Note content (markdown supported)"),
    tags: z.array(z.string()).optional().describe("Optional tags for categorization"),
  },
  async ({ title, content, tags }) => {
    await fs.mkdir(NOTES_DIR, { recursive: true });

    const slug = title.toLowerCase().replace(/[^a-z0-9]+/g, "-");
    const filename = `${slug}.md`;
    const filepath = path.join(NOTES_DIR, filename);

    const header = [
      `# ${title}`,
      `Created: ${new Date().toISOString()}`,
      tags?.length ? `Tags: ${tags.join(", ")}` : "",
      "---",
      "",
    ].filter(Boolean).join("\n");

    await fs.writeFile(filepath, header + content);

    return {
      content: [{
        type: "text",
        text: `Note saved: ${filename}\nPath: ${filepath}`,
      }],
    };
  }
);

server.tool(
  "search_notes",
  "Search through saved notes by keyword. Returns matching note titles and excerpts.",
  {
    query: z.string().describe("Search keyword or phrase"),
  },
  async ({ query }) => {
    try {
      const files = await fs.readdir(NOTES_DIR);
      const mdFiles = files.filter(f => f.endsWith(".md"));
      const results: string[] = [];

      for (const file of mdFiles) {
        const content = await fs.readFile(path.join(NOTES_DIR, file), "utf-8");
        if (content.toLowerCase().includes(query.toLowerCase())) {
          const lines = content.split("\n");
          const title = lines[0]?.replace(/^#\s*/, "") || file;
          const matchLine = lines.find(l =>
            l.toLowerCase().includes(query.toLowerCase())
          );
          results.push(`- ${title} (${file}): ...${matchLine?.trim()}...`);
        }
      }

      if (results.length === 0) {
        return {
          content: [{ type: "text", text: `No notes found matching "${query}"` }],
        };
      }

      return {
        content: [{
          type: "text",
          text: `Found ${results.length} matching notes:\n${results.join("\n")}`,
        }],
      };
    } catch {
      return {
        content: [{ type: "text", text: "No notes directory found. Create a note first." }],
      };
    }
  }
);

// ═══════════════════════════════════════════════════════════
// RESOURCES: Data the model can read
// ═══════════════════════════════════════════════════════════

// ─── Resource: list of all notes ────────────────────────────
server.resource(
  "all-notes",
  "notes://all",
  "List of all saved notes with metadata",
  async () => {
    try {
      const files = await fs.readdir(NOTES_DIR);
      const mdFiles = files.filter(f => f.endsWith(".md"));
      const notes = [];

      for (const file of mdFiles) {
        const content = await fs.readFile(path.join(NOTES_DIR, file), "utf-8");
        const lines = content.split("\n");
        const title = lines[0]?.replace(/^#\s*/, "") || file;
        const created = lines.find(l => l.startsWith("Created:"))?.replace("Created: ", "");
        notes.push({ file, title, created });
      }

      return {
        contents: [{
          uri: "notes://all",
          mimeType: "application/json",
          text: JSON.stringify(notes, null, 2),
        }],
      };
    } catch {
      return {
        contents: [{
          uri: "notes://all",
          mimeType: "application/json",
          text: "[]",
        }],
      };
    }
  }
);

// ─── Resource Template: individual note by slug ─────────────
server.resourceTemplate(
  "notes://{slug}",
  "Content of a specific note",
  async ({ slug }) => {
    const filepath = path.join(NOTES_DIR, `${slug}.md`);
    try {
      const content = await fs.readFile(filepath, "utf-8");
      return {
        contents: [{
          uri: `notes://${slug}`,
          mimeType: "text/markdown",
          text: content,
        }],
      };
    } catch {
      return {
        contents: [{
          uri: `notes://${slug}`,
          mimeType: "text/plain",
          text: `Note "${slug}" not found`,
        }],
      };
    }
  }
);

// ═══════════════════════════════════════════════════════════
// PROMPTS: Reusable prompt templates
// ═══════════════════════════════════════════════════════════

server.prompt(
  "summarize_notes",
  "Summarize all notes or notes matching a tag",
  {
    tag: z.string().optional().describe("Filter by tag (optional)"),
    style: z.enum(["brief", "detailed"]).optional().default("brief")
      .describe("Summary style"),
  },
  async ({ tag, style }) => {
    return {
      messages: [
        {
          role: "user",
          content: {
            type: "text",
            text: `Please summarize my notes${tag ? ` tagged with "${tag}"` : ""}. ` +
              `Use a ${style} style. ` +
              `For each note, provide the title and a ${style === "brief" ? "one-line" : "paragraph"} summary. ` +
              `At the end, identify any common themes or action items.`,
          },
        },
      ],
    };
  }
);

// ─── Start the server ───────────────────────────────────────
const transport = new StdioServerTransport();
await server.connect(transport);
console.error("Multi-capability MCP server started");
```

### Advanced: Production MCP Server with Auth and Monitoring

A production-grade HTTP MCP server with authentication, rate limiting, structured logging,
error handling, and health checks. This is what a real deployment looks like.

```typescript
// File: production-server/src/index.ts

import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/streamableHttp.js";
import express from "express";
import { z } from "zod";
import pino from "pino";
import { randomUUID } from "crypto";

// ═══════════════════════════════════════════════════════════
// Configuration
// ═══════════════════════════════════════════════════════════

const config = {
  port: parseInt(process.env.PORT || "3000"),
  logLevel: process.env.LOG_LEVEL || "info",
  rateLimitWindowMs: 60_000,
  rateLimitMaxRequests: 100,
  allowedOrigins: (process.env.ALLOWED_ORIGINS || "*").split(","),
};

// ═══════════════════════════════════════════════════════════
// Logging
// ═══════════════════════════════════════════════════════════

const logger = pino({
  level: config.logLevel,
  formatters: {
    level: (label) => ({ level: label }),
  },
  timestamp: pino.stdTimeFunctions.isoTime,
});

// ═══════════════════════════════════════════════════════════
// Rate Limiter
// ═══════════════════════════════════════════════════════════

class RateLimiter {
  private requests = new Map<string, { count: number; resetAt: number }>();

  tryConsume(key: string): boolean {
    const now = Date.now();
    const entry = this.requests.get(key);

    if (!entry || now > entry.resetAt) {
      this.requests.set(key, {
        count: 1,
        resetAt: now + config.rateLimitWindowMs,
      });
      return true;
    }

    if (entry.count >= config.rateLimitMaxRequests) {
      return false;
    }

    entry.count++;
    return true;
  }
}

const rateLimiter = new RateLimiter();

// ═══════════════════════════════════════════════════════════
// Metrics
// ═══════════════════════════════════════════════════════════

interface ToolMetrics {
  calls: number;
  errors: number;
  totalDurationMs: number;
}

const metrics = new Map<string, ToolMetrics>();

function recordToolCall(tool: string, durationMs: number, isError: boolean) {
  const existing = metrics.get(tool) || { calls: 0, errors: 0, totalDurationMs: 0 };
  existing.calls++;
  if (isError) existing.errors++;
  existing.totalDurationMs += durationMs;
  metrics.set(tool, existing);
}

// ═══════════════════════════════════════════════════════════
// Auth Middleware
// ═══════════════════════════════════════════════════════════

interface AuthUser {
  id: string;
  email: string;
  tenantId: string;
  scopes: string[];
}

function authenticateToken(
  req: express.Request,
  res: express.Response,
  next: express.NextFunction
) {
  const authHeader = req.headers.authorization;

  if (!authHeader?.startsWith("Bearer ")) {
    logger.warn({ path: req.path }, "Missing bearer token");
    return res.status(401).json({
      error: "unauthorized",
      message: "Bearer token required",
    });
  }

  const token = authHeader.slice(7);

  try {
    // In production: verify JWT with your auth provider
    // This is a placeholder -- use jose, jsonwebtoken, or your auth SDK
    const payload = verifyAndDecodeJWT(token);

    (req as any).user = {
      id: payload.sub,
      email: payload.email,
      tenantId: payload.tenant_id,
      scopes: payload.scope?.split(" ") || [],
    } as AuthUser;

    next();
  } catch (error) {
    logger.warn({ error: (error as Error).message }, "Invalid token");
    return res.status(403).json({
      error: "forbidden",
      message: "Invalid or expired token",
    });
  }
}

// Placeholder -- replace with real JWT verification
function verifyAndDecodeJWT(token: string): any {
  // Use jose or jsonwebtoken in production
  return JSON.parse(Buffer.from(token.split(".")[1], "base64").toString());
}

// ═══════════════════════════════════════════════════════════
// MCP Server Setup
// ═══════════════════════════════════════════════════════════

const mcpServer = new McpServer({
  name: "production-crm-server",
  version: "2.0.0",
});

// ─── Tool: search_customers ────────────────────────────────
mcpServer.tool(
  "search_customers",
  "Search customers in the CRM by name, email, or company. " +
  "Returns matching customer records with contact info and account status. " +
  "Use when the user asks about a customer, client, or account.",
  {
    query: z.string().min(2).describe("Search term (min 2 characters)"),
    field: z.enum(["name", "email", "company", "all"]).optional().default("all")
      .describe("Which field to search"),
    status: z.enum(["active", "inactive", "all"]).optional().default("all")
      .describe("Filter by account status"),
    limit: z.number().min(1).max(50).optional().default(10)
      .describe("Max results to return"),
  },
  async ({ query, field, status, limit }, { meta }) => {
    const start = Date.now();

    try {
      // In production: query your actual CRM database
      const customers = await searchCRMDatabase({
        query,
        field,
        status,
        limit,
        tenantId: (meta as any)?.tenantId,
      });

      const result = {
        content: [{
          type: "text" as const,
          text: customers.length > 0
            ? `Found ${customers.length} customers:\n` +
              customers.map((c: any) =>
                `- ${c.name} (${c.email}) - ${c.company} - ${c.status}`
              ).join("\n")
            : `No customers found matching "${query}"`,
        }],
      };

      recordToolCall("search_customers", Date.now() - start, false);
      return result;
    } catch (error) {
      recordToolCall("search_customers", Date.now() - start, true);
      logger.error({ error: (error as Error).message, query }, "Customer search failed");
      return {
        content: [{
          type: "text" as const,
          text: `Search failed: ${(error as Error).message}`,
        }],
        isError: true,
      };
    }
  }
);

// ─── Tool: get_customer_history ────────────────────────────
mcpServer.tool(
  "get_customer_history",
  "Get the interaction history for a specific customer. " +
  "Returns recent support tickets, orders, and communications. " +
  "Use when the user asks about a customer's history or past interactions.",
  {
    customerId: z.string().describe("Customer ID"),
    historyType: z.enum(["tickets", "orders", "communications", "all"])
      .optional().default("all")
      .describe("Type of history to retrieve"),
    days: z.number().min(1).max(365).optional().default(30)
      .describe("How many days of history to retrieve"),
  },
  async ({ customerId, historyType, days }) => {
    const start = Date.now();

    try {
      const history = await getCRMCustomerHistory({
        customerId,
        historyType,
        days,
      });

      const sections = [];
      if (history.tickets?.length) {
        sections.push("Support Tickets:\n" +
          history.tickets.map((t: any) =>
            `  [${t.status}] ${t.subject} (${t.date})`
          ).join("\n")
        );
      }
      if (history.orders?.length) {
        sections.push("Orders:\n" +
          history.orders.map((o: any) =>
            `  ${o.id}: $${o.total} - ${o.status} (${o.date})`
          ).join("\n")
        );
      }

      recordToolCall("get_customer_history", Date.now() - start, false);
      return {
        content: [{
          type: "text" as const,
          text: sections.length > 0
            ? sections.join("\n\n")
            : `No history found for customer ${customerId} in the last ${days} days.`,
        }],
      };
    } catch (error) {
      recordToolCall("get_customer_history", Date.now() - start, true);
      return {
        content: [{
          type: "text" as const,
          text: `Failed to get history: ${(error as Error).message}`,
        }],
        isError: true,
      };
    }
  }
);

// ─── Tool: create_ticket ───────────────────────────────────
mcpServer.tool(
  "create_ticket",
  "Create a new support ticket for a customer. " +
  "Use when the user asks to open a ticket, report an issue, or escalate a problem.",
  {
    customerId: z.string().describe("Customer ID to create the ticket for"),
    subject: z.string().min(5).max(200).describe("Ticket subject line"),
    description: z.string().min(10).describe("Detailed description of the issue"),
    priority: z.enum(["low", "medium", "high", "urgent"]).optional().default("medium")
      .describe("Ticket priority level"),
  },
  async ({ customerId, subject, description, priority }) => {
    const start = Date.now();

    try {
      const ticket = await createCRMTicket({
        customerId,
        subject,
        description,
        priority,
      });

      recordToolCall("create_ticket", Date.now() - start, false);
      return {
        content: [{
          type: "text" as const,
          text: `Ticket created successfully:\n` +
            `  ID: ${ticket.id}\n` +
            `  Subject: ${subject}\n` +
            `  Priority: ${priority}\n` +
            `  Status: open`,
        }],
      };
    } catch (error) {
      recordToolCall("create_ticket", Date.now() - start, true);
      return {
        content: [{
          type: "text" as const,
          text: `Failed to create ticket: ${(error as Error).message}`,
        }],
        isError: true,
      };
    }
  }
);

// ═══════════════════════════════════════════════════════════
// Express App
// ═══════════════════════════════════════════════════════════

const app = express();
app.use(express.json());

// ─── CORS ──────────────────────────────────────────────────
app.use((req, res, next) => {
  const origin = req.headers.origin || "*";
  if (config.allowedOrigins.includes("*") ||
      config.allowedOrigins.includes(origin)) {
    res.setHeader("Access-Control-Allow-Origin", origin);
  }
  res.setHeader("Access-Control-Allow-Methods", "POST, GET, OPTIONS, DELETE");
  res.setHeader("Access-Control-Allow-Headers",
    "Content-Type, Authorization, Mcp-Session-Id");
  res.setHeader("Access-Control-Expose-Headers", "Mcp-Session-Id");
  if (req.method === "OPTIONS") return res.sendStatus(204);
  next();
});

// ─── Health check ──────────────────────────────────────────
app.get("/health", (req, res) => {
  res.json({
    status: "healthy",
    version: "2.0.0",
    uptime: process.uptime(),
  });
});

// ─── Metrics endpoint ──────────────────────────────────────
app.get("/metrics", authenticateToken, (req, res) => {
  const metricsOutput: Record<string, any> = {};
  for (const [tool, data] of metrics.entries()) {
    metricsOutput[tool] = {
      ...data,
      avgDurationMs: data.calls > 0
        ? Math.round(data.totalDurationMs / data.calls)
        : 0,
      errorRate: data.calls > 0
        ? (data.errors / data.calls * 100).toFixed(1) + "%"
        : "0%",
    };
  }
  res.json(metricsOutput);
});

// ─── MCP endpoint ──────────────────────────────────────────
// Session management for stateful connections
const sessions = new Map<string, StreamableHTTPServerTransport>();

app.post("/mcp", authenticateToken, async (req, res) => {
  const user = (req as any).user as AuthUser;

  // Rate limiting
  if (!rateLimiter.tryConsume(user.id)) {
    logger.warn({ userId: user.id }, "Rate limit exceeded");
    return res.status(429).json({
      error: "rate_limit_exceeded",
      message: "Too many requests. Please wait.",
    });
  }

  // Session handling
  const sessionId = req.headers["mcp-session-id"] as string;

  if (sessionId && sessions.has(sessionId)) {
    // Existing session
    const transport = sessions.get(sessionId)!;
    await transport.handleRequest(req, res);
  } else {
    // New session
    const newSessionId = randomUUID();
    const transport = new StreamableHTTPServerTransport({
      sessionIdGenerator: () => newSessionId,
    });

    // Pass user context to tool handlers
    transport.onmessage = (msg) => {
      (msg as any)._userContext = user;
    };

    sessions.set(newSessionId, transport);
    await mcpServer.connect(transport);

    logger.info({ sessionId: newSessionId, userId: user.id }, "New MCP session");
    await transport.handleRequest(req, res);
  }
});

// ─── Session cleanup ───────────────────────────────────────
app.delete("/mcp", (req, res) => {
  const sessionId = req.headers["mcp-session-id"] as string;
  if (sessionId && sessions.has(sessionId)) {
    sessions.delete(sessionId);
    logger.info({ sessionId }, "Session closed");
  }
  res.sendStatus(204);
});

// ─── Start server ──────────────────────────────────────────
app.listen(config.port, () => {
  logger.info({ port: config.port }, "Production MCP server started");
});

// ─── Graceful shutdown ─────────────────────────────────────
process.on("SIGTERM", () => {
  logger.info("Received SIGTERM, shutting down gracefully");
  sessions.clear();
  process.exit(0);
});

// ═══════════════════════════════════════════════════════════
// Placeholder CRM functions (replace with real implementation)
// ═══════════════════════════════════════════════════════════

async function searchCRMDatabase(params: any): Promise<any[]> {
  // Replace with actual database/API calls
  return [
    { name: "Acme Corp", email: "contact@acme.com", company: "Acme", status: "active" },
  ];
}

async function getCRMCustomerHistory(params: any): Promise<any> {
  return { tickets: [], orders: [] };
}

async function createCRMTicket(params: any): Promise<any> {
  return { id: `TKT-${Date.now()}` };
}
```

### Production: Full MCP Server with MongoDB Integration

A complete MCP server that connects to MongoDB, demonstrating real database integration with
proper connection management, query validation, and multi-tenant data isolation.

```typescript
// File: mongo-mcp-server/src/index.ts

import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { z } from "zod";
import { MongoClient, Db, ObjectId } from "mongodb";

// ═══════════════════════════════════════════════════════════
// MongoDB Connection
// ═══════════════════════════════════════════════════════════

const MONGO_URI = process.env.MONGODB_URI || "mongodb://localhost:27017";
const DB_NAME = process.env.MONGODB_DATABASE || "myapp";

let client: MongoClient;
let db: Db;

async function connectDB(): Promise<void> {
  client = new MongoClient(MONGO_URI, {
    maxPoolSize: 10,
    serverSelectionTimeoutMS: 5000,
    socketTimeoutMS: 10000,
  });

  await client.connect();
  db = client.db(DB_NAME);
  console.error(`Connected to MongoDB: ${DB_NAME}`);
}

// ═══════════════════════════════════════════════════════════
// Server Setup
// ═══════════════════════════════════════════════════════════

const server = new McpServer({
  name: "mongodb-server",
  version: "1.0.0",
});

// ─── Tool: list_collections ────────────────────────────────
server.tool(
  "list_collections",
  "List all collections in the MongoDB database with document counts. " +
  "Use this first to understand what data is available.",
  {},
  async () => {
    const collections = await db.listCollections().toArray();
    const results = [];

    for (const col of collections) {
      const count = await db.collection(col.name).estimatedDocumentCount();
      results.push(`${col.name} (${count} documents)`);
    }

    return {
      content: [{
        type: "text",
        text: results.length > 0
          ? `Collections in ${DB_NAME}:\n${results.map(r => `  - ${r}`).join("\n")}`
          : "No collections found in the database.",
      }],
    };
  }
);

// ─── Tool: find_documents ──────────────────────────────────
server.tool(
  "find_documents",
  "Query documents from a MongoDB collection. Supports filtering, " +
  "projection (field selection), sorting, and pagination. " +
  "Use when the user asks about data in the database.",
  {
    collection: z.string().describe("Collection name to query"),
    filter: z.string().optional().default("{}")
      .describe("MongoDB filter as JSON string. Example: {\"status\": \"active\"}"),
    projection: z.string().optional()
      .describe("Fields to include/exclude as JSON. Example: {\"name\": 1, \"email\": 1}"),
    sort: z.string().optional()
      .describe("Sort order as JSON. Example: {\"createdAt\": -1}"),
    limit: z.number().min(1).max(100).optional().default(20)
      .describe("Maximum documents to return (default 20, max 100)"),
    skip: z.number().min(0).optional().default(0)
      .describe("Number of documents to skip (for pagination)"),
  },
  async ({ collection, filter, projection, sort, limit, skip }) => {
    try {
      // Parse JSON strings safely
      let parsedFilter, parsedProjection, parsedSort;

      try {
        parsedFilter = JSON.parse(filter);
      } catch {
        return {
          content: [{ type: "text", text: "Error: Invalid filter JSON" }],
          isError: true,
        };
      }

      if (projection) {
        try {
          parsedProjection = JSON.parse(projection);
        } catch {
          return {
            content: [{ type: "text", text: "Error: Invalid projection JSON" }],
            isError: true,
          };
        }
      }

      if (sort) {
        try {
          parsedSort = JSON.parse(sort);
        } catch {
          return {
            content: [{ type: "text", text: "Error: Invalid sort JSON" }],
            isError: true,
          };
        }
      }

      // Prevent dangerous operations
      const filterStr = JSON.stringify(parsedFilter);
      if (filterStr.includes("$where") || filterStr.includes("$function")) {
        return {
          content: [{
            type: "text",
            text: "Error: $where and $function operators are not allowed for security.",
          }],
          isError: true,
        };
      }

      const cursor = db.collection(collection)
        .find(parsedFilter, { projection: parsedProjection })
        .skip(skip)
        .limit(limit);

      if (parsedSort) cursor.sort(parsedSort);

      const docs = await cursor.toArray();
      const total = await db.collection(collection).countDocuments(parsedFilter);

      return {
        content: [{
          type: "text",
          text: `Found ${total} total documents (showing ${docs.length}):\n\n` +
            JSON.stringify(docs, null, 2),
        }],
      };
    } catch (error) {
      return {
        content: [{
          type: "text",
          text: `Query failed: ${(error as Error).message}`,
        }],
        isError: true,
      };
    }
  }
);

// ─── Tool: aggregate ───────────────────────────────────────
server.tool(
  "aggregate",
  "Run a MongoDB aggregation pipeline on a collection. " +
  "Use for grouping, counting, averaging, and complex data analysis. " +
  "The pipeline is an array of stages like $match, $group, $sort, $project.",
  {
    collection: z.string().describe("Collection name"),
    pipeline: z.string().describe(
      "Aggregation pipeline as JSON array string. " +
      "Example: [{\"$group\": {\"_id\": \"$status\", \"count\": {\"$sum\": 1}}}]"
    ),
  },
  async ({ collection, pipeline }) => {
    try {
      let parsedPipeline;
      try {
        parsedPipeline = JSON.parse(pipeline);
      } catch {
        return {
          content: [{ type: "text", text: "Error: Invalid pipeline JSON" }],
          isError: true,
        };
      }

      if (!Array.isArray(parsedPipeline)) {
        return {
          content: [{ type: "text", text: "Error: Pipeline must be a JSON array" }],
          isError: true,
        };
      }

      // Safety: block $out and $merge stages (they write data)
      for (const stage of parsedPipeline) {
        const keys = Object.keys(stage);
        if (keys.includes("$out") || keys.includes("$merge")) {
          return {
            content: [{
              type: "text",
              text: "Error: $out and $merge stages are not allowed (read-only server).",
            }],
            isError: true,
          };
        }
      }

      // Add a $limit stage if not present to prevent huge results
      const hasLimit = parsedPipeline.some(
        (s: any) => Object.keys(s).includes("$limit")
      );
      if (!hasLimit) {
        parsedPipeline.push({ $limit: 100 });
      }

      const results = await db.collection(collection)
        .aggregate(parsedPipeline)
        .toArray();

      return {
        content: [{
          type: "text",
          text: `Aggregation results (${results.length} documents):\n\n` +
            JSON.stringify(results, null, 2),
        }],
      };
    } catch (error) {
      return {
        content: [{
          type: "text",
          text: `Aggregation failed: ${(error as Error).message}`,
        }],
        isError: true,
      };
    }
  }
);

// ─── Tool: get_schema ──────────────────────────────────────
server.tool(
  "get_schema",
  "Analyze a collection and infer its schema by sampling documents. " +
  "Use this to understand the structure of a collection before querying it.",
  {
    collection: z.string().describe("Collection name to analyze"),
    sampleSize: z.number().min(1).max(100).optional().default(10)
      .describe("Number of documents to sample for schema inference"),
  },
  async ({ collection, sampleSize }) => {
    try {
      const docs = await db.collection(collection)
        .find({})
        .limit(sampleSize)
        .toArray();

      if (docs.length === 0) {
        return {
          content: [{
            type: "text",
            text: `Collection "${collection}" is empty.`,
          }],
        };
      }

      // Infer schema from sampled documents
      const schema: Record<string, Set<string>> = {};

      for (const doc of docs) {
        analyzeDocument(doc, "", schema);
      }

      const schemaLines = Object.entries(schema)
        .sort(([a], [b]) => a.localeCompare(b))
        .map(([field, types]) =>
          `  ${field}: ${Array.from(types).join(" | ")}`
        );

      return {
        content: [{
          type: "text",
          text: `Schema for "${collection}" (sampled ${docs.length} docs):\n` +
            schemaLines.join("\n"),
        }],
      };
    } catch (error) {
      return {
        content: [{
          type: "text",
          text: `Schema analysis failed: ${(error as Error).message}`,
        }],
        isError: true,
      };
    }
  }
);

function analyzeDocument(
  obj: any,
  prefix: string,
  schema: Record<string, Set<string>>
) {
  for (const [key, value] of Object.entries(obj)) {
    const path = prefix ? `${prefix}.${key}` : key;
    const type = value === null ? "null"
      : Array.isArray(value) ? "array"
      : typeof value;

    if (!schema[path]) schema[path] = new Set();
    schema[path].add(type);

    if (type === "object" && value !== null) {
      analyzeDocument(value, path, schema);
    }
  }
}

// ─── Resource: database info ───────────────────────────────
server.resource(
  "database-info",
  "mongo://info",
  "Database connection info and statistics",
  async () => {
    const stats = await db.stats();
    const collections = await db.listCollections().toArray();

    return {
      contents: [{
        uri: "mongo://info",
        mimeType: "application/json",
        text: JSON.stringify({
          database: DB_NAME,
          collections: collections.length,
          dataSize: stats.dataSize,
          indexSize: stats.indexSize,
          objects: stats.objects,
        }, null, 2),
      }],
    };
  }
);

// ─── Start ─────────────────────────────────────────────────
async function main() {
  await connectDB();
  const transport = new StdioServerTransport();
  await server.connect(transport);
  console.error("MongoDB MCP server started");
}

main().catch((error) => {
  console.error("Fatal error:", error);
  process.exit(1);
});

// Cleanup on exit
process.on("SIGINT", async () => {
  await client?.close();
  process.exit(0);
});
```

---

## 12. Projects

### Mini Project: TODO List MCP Server

**Objective:** Build an MCP server that exposes a TODO list through tools and resources.

**Requirements:**
1. Tools: `add_todo`, `complete_todo`, `delete_todo`, `list_todos`
2. Resources: `todos://all` (all todos), `todos://pending` (pending only)
3. Store todos in a JSON file for persistence
4. Input validation on all tools
5. Error handling for edge cases (duplicate IDs, completing already-completed todos)

**Implementation guidance:**

```typescript
// Data model
interface Todo {
  id: string;
  title: string;
  description?: string;
  completed: boolean;
  createdAt: string;
  completedAt?: string;
  priority: "low" | "medium" | "high";
}

// Storage: read/write a JSON file
const STORE_PATH = "./todos.json";

async function loadTodos(): Promise<Todo[]> {
  try {
    const data = await fs.readFile(STORE_PATH, "utf-8");
    return JSON.parse(data);
  } catch {
    return [];
  }
}

async function saveTodos(todos: Todo[]): Promise<void> {
  await fs.writeFile(STORE_PATH, JSON.stringify(todos, null, 2));
}
```

**Tools to implement:**

- `add_todo`: Takes title, optional description, priority. Generates UUID. Saves to file.
- `complete_todo`: Takes todo ID. Marks as completed with timestamp. Returns error if
  already completed or not found.
- `delete_todo`: Takes todo ID. Removes from list. Returns error if not found.
- `list_todos`: Optional filter by status (all/pending/completed) and priority. Returns
  formatted list.

**Resources to implement:**

- `todos://all`: Returns all todos as JSON.
- `todos://pending`: Returns only incomplete todos.
- `todos://stats`: Returns statistics (total, completed, pending, by priority).

**Testing:** Configure in Claude Desktop and verify:
- "Add a todo to buy groceries with high priority"
- "Show me my pending todos"
- "Complete the groceries todo"
- "What are my todo statistics?"

**Expected duration:** 3-4 hours

---

### Medium Project: MongoDB MCP Server

**Objective:** Build a full MCP server that connects to MongoDB and provides collection
browsing, querying, and data analysis tools, plus document resources.

**Requirements:**
1. Connect to a real MongoDB instance
2. Tools: `list_collections`, `find_documents`, `aggregate`, `get_schema`, `count_documents`
3. Resources: database info, collection schemas (using templates)
4. Read-only: no insert, update, or delete operations
5. Safety: block dangerous operators ($where, $function)
6. Connection pooling and timeout handling
7. Proper error messages that help the model correct its queries

**Architecture:**

```
+--------------------------------------------------+
|               MongoDB MCP Server                  |
|                                                  |
|  +-------------------------------------------+  |
|  |          Input Validation Layer            |  |
|  |  - Parse JSON safely                       |  |
|  |  - Block dangerous operators               |  |
|  |  - Enforce limits                          |  |
|  +-------------------------------------------+  |
|                      |                           |
|  +-------------------------------------------+  |
|  |          Query Execution Layer             |  |
|  |  - Connection pooling (maxPoolSize: 10)    |  |
|  |  - Timeout handling (10s per query)        |  |
|  |  - Result formatting                      |  |
|  +-------------------------------------------+  |
|                      |                           |
|  +-------------------------------------------+  |
|  |          MongoDB Driver                    |  |
|  |  (mongodb npm package)                     |  |
|  +-------------------------------------------+  |
+--------------------------------------------------+
```

**Testing scenarios:**
- "What collections are in my database?"
- "Show me the schema of the users collection"
- "Find all users who signed up in the last 30 days"
- "What is the average order value by product category?"
- "How many active vs inactive users do we have?"

**Expected duration:** 8-10 hours

---

### Advanced Project: Production SaaS MCP Server

**Objective:** Build a production-grade MCP server for a SaaS application with
authentication, multi-tenant data isolation, rate limiting, monitoring, and deployment.

**Requirements:**

1. **Authentication:** OAuth 2.1 flow with JWT validation
2. **Multi-tenancy:** Tenant ID extracted from JWT, all queries scoped to tenant
3. **Tools:** At least 5 business-specific tools (customer management, analytics, etc.)
4. **Resources:** Dynamic resources based on tenant data
5. **Rate limiting:** Per-user and per-tenant limits
6. **Logging:** Structured JSON logging with request correlation IDs
7. **Metrics:** Tool call counts, latency, error rates exposed on /metrics
8. **Health check:** /health endpoint for load balancer probes
9. **Deployment:** Dockerfile, docker-compose.yml, deployment instructions
10. **Documentation:** API docs, configuration guide, troubleshooting

**Architecture:**

```
+-----------------------------------------------------------------------+
|                    PRODUCTION MCP SERVER                                |
|                                                                        |
|                    Load Balancer (nginx/ALB)                            |
|                           |                                            |
|                    +------v------+                                      |
|                    | Express App |                                      |
|                    +------+------+                                      |
|                           |                                            |
|           +---------------+---------------+                            |
|           |               |               |                            |
|    +------v------+  +-----v------+  +-----v------+                    |
|    | Auth Layer  |  | Rate Limit |  | CORS       |                    |
|    | (JWT verify)|  | (per-user) |  | (origins)  |                    |
|    +------+------+  +-----+------+  +-----+------+                    |
|           |               |               |                            |
|           +-------+-------+-------+-------+                            |
|                   |                                                    |
|            +------v------+                                              |
|            | MCP Server  |                                              |
|            |  - Tools    |                                              |
|            |  - Resources|                                              |
|            |  - Prompts  |                                              |
|            +------+------+                                              |
|                   |                                                    |
|         +---------+---------+                                          |
|         |                   |                                          |
|   +-----v-----+      +-----v-----+                                    |
|   | Database  |      | External  |                                    |
|   | (MongoDB/ |      | APIs      |                                    |
|   |  Postgres)|      | (Stripe,  |                                    |
|   +-----------+      | Sendgrid) |                                    |
|                      +-----------+                                    |
+-----------------------------------------------------------------------+
```

**Deployment:**

```dockerfile
# Dockerfile
FROM node:22-alpine AS builder
WORKDIR /app
COPY package*.json ./
RUN npm ci
COPY . .
RUN npm run build

FROM node:22-alpine
WORKDIR /app
COPY --from=builder /app/dist ./dist
COPY --from=builder /app/node_modules ./node_modules
COPY package*.json ./

ENV NODE_ENV=production
EXPOSE 3000
HEALTHCHECK --interval=30s --timeout=5s --retries=3 \
  CMD wget -qO- http://localhost:3000/health || exit 1

CMD ["node", "dist/index.js"]
```

```yaml
# docker-compose.yml
services:
  mcp-server:
    build: .
    ports:
      - "3000:3000"
    environment:
      - DATABASE_URL=mongodb://mongo:27017/saas
      - JWT_SECRET=${JWT_SECRET}
      - LOG_LEVEL=info
      - RATE_LIMIT_RPM=100
    depends_on:
      - mongo
    restart: unless-stopped
    healthcheck:
      test: ["CMD", "wget", "-qO-", "http://localhost:3000/health"]
      interval: 30s
      timeout: 5s
      retries: 3

  mongo:
    image: mongo:7
    volumes:
      - mongo-data:/data/db
    ports:
      - "27017:27017"

volumes:
  mongo-data:
```

**Testing strategy:**
- Unit tests for each tool handler (mock the database)
- Integration tests against a test database
- Load testing with autocannon or k6
- Manual testing with Claude Desktop and Cursor

**Expected duration:** 20-30 hours

---

## 13. Interview Questions

### Question 1: What is MCP and what problem does it solve?

**Answer:** MCP (Model Context Protocol) is an open standard created by Anthropic that
defines how AI applications communicate with external tools and data sources. It solves the
N times M integration problem. Without MCP, N AI clients connecting to M tools requires
N times M custom integrations. With MCP, each client implements the MCP client protocol once
and each tool implements the MCP server protocol once, reducing the total to N plus M. This
is analogous to how USB standardized device connections -- before USB, every device had a
custom connector. MCP standardizes AI-to-tool connections using JSON-RPC 2.0 over stdio or
HTTP transports.

### Question 2: Explain the three types of capabilities an MCP server can expose.

**Answer:** MCP servers expose three primitives:

1. **Tools:** Actions the model can execute (model-controlled). Like POST endpoints in REST.
   Example: `query_database`, `send_email`. The model decides when to call them based on
   the conversation.

2. **Resources:** Data the model can read (application-controlled). Like GET endpoints.
   Example: `file://config.json`, `db://schema`. The host application decides when to load
   them into context. No side effects.

3. **Prompts:** Reusable prompt templates (user-controlled). Like stored procedures. Example:
   "code review" prompt, "summarize" prompt. The user explicitly selects them from a menu
   or slash command.

The control distinction matters: tools are invoked by the model's reasoning, resources are
loaded by the application, prompts are selected by the user.

### Question 3: Compare stdio and Streamable HTTP transports. When would you use each?

**Answer:** stdio transport spawns the MCP server as a child process and communicates via
stdin/stdout pipes. Best for local servers, CLI tools, and desktop applications like Claude
Desktop. Advantages: no networking, no auth needed, simple. Disadvantages: must run on the
same machine, cannot share between clients, cannot scale horizontally.

Streamable HTTP transport uses a single HTTP endpoint (typically POST /mcp) where the server
can respond with either a direct JSON response or an SSE stream. Best for remote servers,
cloud deployments, and multi-client scenarios. Advantages: runs anywhere, supports multiple
clients, horizontally scalable, supports both stateful and stateless modes. Disadvantages:
requires networking, authentication, and infrastructure.

Use stdio for development, local tools, and desktop integrations. Use Streamable HTTP for
production deployments, shared servers, and cloud-hosted tools.

### Question 4: How does MCP handle authentication for remote servers?

**Answer:** The 2025 MCP spec standardizes authentication using OAuth 2.1 with PKCE. The
flow is:

1. Client discovers the authorization server via `/.well-known/oauth-authorization-server`
2. Client initiates authorization with PKCE code challenge
3. User authenticates in a browser (redirect flow)
4. Client exchanges the authorization code (with PKCE verifier) for access and refresh tokens
5. Client includes the access token as a Bearer token in all subsequent MCP requests
6. Server validates the token on each request

This is the standard OAuth 2.1 flow with PKCE, which prevents authorization code interception
attacks. For server-to-server integrations, client credentials flow can also be used.

### Question 5: What is the difference between MCP and function calling?

**Answer:** Function calling is the mechanism by which an LLM decides to invoke a tool. The
model outputs structured JSON (tool name + arguments) based on the conversation context.
Function calling happens inside the model's context window as part of the inference process.

MCP is the communication protocol between the AI client application and the tool server.
MCP defines how the client discovers available tools, how it sends tool call requests, and
how the server returns results. MCP happens over a transport layer (stdio or HTTP) between
separate processes or machines.

They work together: the model uses function calling to decide WHAT tool to call and with
WHAT arguments. The MCP client then uses the MCP protocol to send that call to the appropriate
server and return the result. Function calling is the decision layer. MCP is the transport
layer.

### Question 6: How would you design an MCP server for multi-tenant SaaS?

**Answer:** Key design considerations:

1. **Tenant isolation:** Extract tenant ID from the JWT token. Every database query must be
   scoped to the tenant. Never allow cross-tenant data access.

2. **Per-tenant rate limiting:** Different tenants may have different rate limits based on
   their plan. Implement rate limiting keyed by tenant ID, not just user ID.

3. **Connection management:** Use connection pooling (e.g., MongoDB connection pool) shared
   across tenants, but ensure queries are tenant-scoped.

4. **Tool visibility:** Consider whether all tenants see the same tools. Enterprise tenants
   might have access to admin tools that free-tier tenants do not.

5. **Audit logging:** Log every tool call with tenant ID, user ID, tool name, and whether it
   succeeded. This is essential for compliance and debugging.

6. **Stateless design:** Deploy behind a load balancer with stateless request handling. Each
   request carries all necessary context (tenant ID in JWT).

### Question 7: What are MCP tool annotations and why do they matter?

**Answer:** Tool annotations are metadata fields added to tool definitions that describe
the tool's behavior characteristics: `destructive` (modifies or deletes data), `readOnly`
(no side effects), `idempotent` (calling multiple times has same effect as once), and
`openWorld` (interacts with external entities outside the server's control).

They matter because MCP clients use them to make safety and UX decisions. A client might
auto-approve read-only tools but show a confirmation dialog for destructive tools. It might
implement automatic retry for idempotent tools but not for non-idempotent ones. Annotations
are hints that do not change protocol behavior -- they are advisory metadata for the client.

### Question 8: How do you handle errors in MCP tools?

**Answer:** MCP has two error levels:

1. **Protocol-level errors:** Invalid JSON-RPC, unknown method, malformed parameters. These
   use standard JSON-RPC error codes (-32700 parse error, -32600 invalid request, -32601
   method not found, -32602 invalid params, -32603 internal error).

2. **Tool-level errors:** The tool executed but encountered a problem. Return a normal tool
   result with `isError: true` and a descriptive error message. The model sees this and can
   adjust its approach.

Best practices: validate inputs before execution, use timeouts for external calls, log full
error details server-side but return safe messages to the model (never expose stack traces),
and use `isError: true` so the model knows the call failed and can either retry or inform
the user.

### Question 9: Explain the MCP capability negotiation process.

**Answer:** When a client connects to a server, they perform a three-step handshake:

1. Client sends `initialize` request with its protocol version, capabilities (what features
   it supports like `roots` and `sampling`), and client info (name, version).

2. Server responds with its protocol version, capabilities (what it offers -- `tools`,
   `resources`, `prompts`, with sub-capabilities like `listChanged` and `subscribe`), and
   server info.

3. Client sends `initialized` notification confirming it is ready.

After this, both sides know what the other supports. If the server does not declare
`resources` capability, the client will not send `resources/list`. If the client does not
support `sampling`, the server will not try to request LLM completions. This prevents
errors from unsupported features and allows the protocol to evolve while maintaining backward
compatibility.

### Question 10: How would you test an MCP server?

**Answer:** Testing at multiple levels:

1. **Unit tests:** Test each tool handler function in isolation. Mock external dependencies
   (databases, APIs). Verify correct output for valid inputs, proper error handling for
   invalid inputs, and that edge cases are covered.

2. **Integration tests:** Start the MCP server and connect an MCP client. Send real protocol
   messages. Verify the full request-response cycle. Use a test database.

3. **Protocol conformance:** Verify the server handles all required protocol messages
   correctly -- initialize, tools/list, tools/call, and shutdown. Test with malformed
   inputs to ensure proper JSON-RPC errors.

4. **Client testing:** Configure the server in Claude Desktop and Cursor. Verify that tool
   discovery works, tool calls execute correctly, and error messages are useful.

5. **Load testing:** For HTTP servers, use tools like autocannon or k6 to verify rate
   limiting, connection handling, and response times under load.

### Question 11: What is the relationship between MCP and agent frameworks?

**Answer:** MCP is a communication protocol. Agent frameworks (LangChain, CrewAI, OpenAI
Agents SDK) are orchestration layers. MCP defines HOW a client talks to a tool server.
Frameworks define HOW an agent decides which tools to use, chains multiple steps together,
manages memory, and coordinates multiple agents.

Frameworks use MCP as one of their transport mechanisms. An agent built with LangChain can
connect to MCP servers to access tools. An OpenAI Agent can use MCP as a tool source. The
framework handles the agent loop (observe-think-act), and MCP handles the tool communication.

They are complementary, not competing. MCP standardizes the tool interface. Frameworks
standardize the agent behavior.

### Question 12: How does MCP handle long-running operations?

**Answer:** MCP supports progress notifications and streaming for long-running operations.
The client includes a `progressToken` in the tool call request. The server sends
`notifications/progress` messages with the token, current progress, and total:

```json
{
  "method": "notifications/progress",
  "params": {
    "progressToken": "abc123",
    "progress": 45,
    "total": 100
  }
}
```

With Streamable HTTP transport, the server can also respond with an SSE stream instead of
a single JSON response. Each SSE event contains a partial result, allowing the client to
show real-time progress. The final SSE event contains the complete tool result.

For very long operations (minutes to hours), the recommended pattern is to return an
immediate acknowledgment with a tracking ID, then provide a separate tool to check status.

---

## 14. Common Mistakes

### Mistake 1: Confusing MCP with function calling

**The mistake:** Thinking MCP replaces or is the same as function calling.

**Why it happens:** Both involve "calling tools." Tutorials often conflate the model's
decision to call a function with the protocol used to execute it.

**The fix:** Understand the layers. Function calling is the model's output format -- the
model generates JSON saying "call this tool with these args." MCP is the transport protocol
that carries that call from the client to the server and brings back the result. Your
Express analogy: function calling is the frontend deciding which API to call. MCP is HTTP
carrying the request.

### Mistake 2: Writing tool descriptions for humans instead of for models

**The mistake:** Tool descriptions like "Gets the weather" or "Database tool."

**Why it happens:** Developers write descriptions the way they would write code comments --
brief and aimed at other developers.

**The fix:** Tool descriptions are the model's only documentation. Write them like you are
explaining to a very capable but literal-minded colleague who has never seen your system.
Include: what the tool does, when to use it, what inputs it expects, what it returns, and
any limitations. "Get the current weather for a city. Returns temperature in Celsius,
conditions, humidity, and wind speed. Use when the user asks about weather, temperature,
or climate conditions for a specific location."

### Mistake 3: Not validating inputs in tool handlers

**The mistake:** Trusting that the model will always send valid inputs.

**Why it happens:** "The model is smart, it will send the right data." Plus, Zod validation
in the schema definition feels like enough.

**The fix:** Schema validation catches type errors. You still need business logic validation.
Check for empty strings, SQL injection attempts, path traversal, out-of-range values, and
dangerous MongoDB operators. The model hallucinating a malformed query should result in a
clear error message, not a server crash.

### Mistake 4: Logging to stdout in stdio servers

**The mistake:** Using `console.log()` for debug output in an stdio-transport server.

**Why it happens:** It is the default logging behavior in Node.js.

**The fix:** For stdio servers, stdout IS the protocol channel. Any non-JSON-RPC output on
stdout will corrupt the protocol stream. Use `console.error()` or a logger configured to
write to stderr (file descriptor 2). This is a common source of "server won't connect"
bugs.

### Mistake 5: Building a single massive server instead of multiple focused servers

**The mistake:** One MCP server with 50 tools covering database, email, files, GitHub, Slack,
and everything else.

**Why it happens:** It seems simpler to manage one server. Plus, it mirrors the monolithic
habit from web development.

**The fix:** Follow the microservices principle. Each server should have a clear domain. A
database server. A GitHub server. An email server. This keeps tool lists manageable (the
model gets confused with too many tools), makes servers independently deployable, and allows
different auth/access patterns per domain.

### Mistake 6: Ignoring the stateless option for HTTP servers

**The mistake:** Building stateful HTTP servers that maintain session state in memory.

**Why it happens:** Stateful servers feel more natural. The stdio model is inherently
stateful. Developers carry that mental model to HTTP.

**The fix:** For production HTTP servers, default to stateless design. Each request carries
all necessary context (auth token, parameters). This enables horizontal scaling behind load
balancers, zero-downtime deployments, and simpler failure recovery. Use stateful servers
only when you genuinely need session state (e.g., maintaining a database transaction across
multiple tool calls).

### Mistake 7: Exposing write operations without safety guards

**The mistake:** MCP tools that directly execute INSERT, UPDATE, DELETE, or DROP operations
without confirmation or constraints.

**Why it happens:** The model asks for it, and the developer implements it directly.

**The fix:** For destructive operations: require confirmation (use tool annotations with
`destructive: true`), implement soft deletes instead of hard deletes, add rate limits on
write operations, log all mutations for audit, and consider making the server read-only with
write operations exposed through a separate, more tightly controlled server.

### Mistake 8: Not handling server disconnections gracefully

**The mistake:** Assuming the MCP connection will always be available.

**Why it happens:** In development, the server runs locally and rarely drops.

**The fix:** Implement reconnection logic in your client code. Handle the case where a
tool call fails because the server is disconnected. For stdio servers, implement process
monitoring to restart crashed servers. For HTTP servers, implement health checks and
circuit breakers. The AI client should degrade gracefully -- inform the model that a tool
is temporarily unavailable rather than crashing.

---

## 15. Production Considerations

### Security

```
+-----------------------------------------------------------------------+
|                    SECURITY CHECKLIST                                   |
|                                                                        |
|  Authentication & Authorization:                                       |
|  [ ] OAuth 2.1 with PKCE for remote servers                           |
|  [ ] JWT validation on every request                                   |
|  [ ] Scope-based access control (which tools each user can call)       |
|  [ ] Tenant isolation for multi-tenant deployments                     |
|                                                                        |
|  Input Validation:                                                     |
|  [ ] Zod schemas for all tool inputs                                   |
|  [ ] SQL injection prevention (parameterized queries)                  |
|  [ ] Path traversal prevention for file operations                     |
|  [ ] Block dangerous operators ($where, $function in MongoDB)          |
|  [ ] Input size limits to prevent resource exhaustion                  |
|                                                                        |
|  Tool Sandboxing:                                                      |
|  [ ] Read-only tools separated from write tools                        |
|  [ ] Destructive operations behind confirmation (annotations)          |
|  [ ] Resource limits (query timeouts, result size caps)                |
|  [ ] No shell command execution in tool handlers                       |
|                                                                        |
|  Transport Security:                                                   |
|  [ ] TLS for all HTTP connections                                      |
|  [ ] CORS configuration (restrict allowed origins)                     |
|  [ ] Rate limiting per user and per tenant                             |
|  [ ] Request logging for audit trail                                   |
+-----------------------------------------------------------------------+
```

### Performance

**Connection pooling:** For database-backed servers, use connection pools. MongoDB's driver
has built-in pooling (`maxPoolSize`). PostgreSQL uses pg-pool. Do not open a new connection
per request.

**Caching:** Use the `_meta.ttlMs` field to tell clients how long to cache tool lists and
resource data. For frequently-read resources, implement server-side caching with TTL:

```typescript
const cache = new Map<string, { data: any; expiresAt: number }>();

function getCached<T>(key: string, ttlMs: number, fetcher: () => Promise<T>): Promise<T> {
  const cached = cache.get(key);
  if (cached && Date.now() < cached.expiresAt) {
    return cached.data;
  }

  return fetcher().then(data => {
    cache.set(key, { data, expiresAt: Date.now() + ttlMs });
    return data;
  });
}
```

**Response size:** Limit the amount of data returned in tool results. A tool that returns
10,000 rows will overwhelm the model's context window and waste tokens. Implement pagination
and default limits.

**Async operations:** For operations that take more than a few seconds, use progress
notifications. For operations that take minutes, return a tracking ID and provide a status
check tool.

### Deployment

**Docker deployment** is the standard for HTTP MCP servers. Use multi-stage builds to
minimize image size. Include health checks. Set `NODE_ENV=production`.

**Serverless deployment** works well for stateless MCP servers. AWS Lambda, Google Cloud
Functions, or Cloudflare Workers can host lightweight MCP servers. The Streamable HTTP
transport's stateless mode is designed for this.

**Kubernetes deployment** for larger-scale servers:

```yaml
apiVersion: apps/v1
kind: Deployment
metadata:
  name: mcp-server
spec:
  replicas: 3
  selector:
    matchLabels:
      app: mcp-server
  template:
    metadata:
      labels:
        app: mcp-server
    spec:
      containers:
        - name: mcp-server
          image: your-registry/mcp-server:latest
          ports:
            - containerPort: 3000
          env:
            - name: DATABASE_URL
              valueFrom:
                secretKeyRef:
                  name: mcp-secrets
                  key: database-url
          livenessProbe:
            httpGet:
              path: /health
              port: 3000
            initialDelaySeconds: 10
            periodSeconds: 30
          readinessProbe:
            httpGet:
              path: /health
              port: 3000
            initialDelaySeconds: 5
            periodSeconds: 10
          resources:
            requests:
              memory: "128Mi"
              cpu: "100m"
            limits:
              memory: "512Mi"
              cpu: "500m"
```

### Versioning

MCP servers should follow semantic versioning. The server declares its version in the
`initialize` response. Key versioning considerations:

1. **Tool schema changes:** Adding optional parameters is backward-compatible. Removing
   parameters or changing types is a breaking change. Use a new tool name for breaking
   changes (`query_v2`) rather than modifying the existing tool.

2. **Protocol version:** The MCP protocol itself is versioned (e.g., `2025-06-18`). Servers
   should declare which protocol version they support. Clients negotiate the version during
   initialization.

3. **Graceful deprecation:** When deprecating a tool, keep it available for at least one
   major version cycle. Add a deprecation notice to the tool description so the model (and
   users) know to migrate.

### Monitoring

Production MCP servers need the same observability as any production service:

```
+-----------------------------------------------------------------------+
|                    MONITORING STACK                                     |
|                                                                        |
|  Metrics (what to track):                                              |
|  - Tool call count by tool name                                        |
|  - Tool call latency (p50, p95, p99)                                   |
|  - Error rate by tool name                                             |
|  - Active connections / sessions                                       |
|  - Rate limit rejections                                               |
|  - Token/auth failures                                                 |
|                                                                        |
|  Logging (what to log):                                                |
|  - Every tool call (tool name, args, user, tenant, duration, success) |
|  - Auth events (login, token refresh, failures)                        |
|  - Protocol errors (malformed messages, unknown methods)               |
|  - Server lifecycle events (start, shutdown, connection/disconnect)    |
|                                                                        |
|  Alerting (what to alert on):                                          |
|  - Error rate > 5% for any tool                                        |
|  - P95 latency > 5s for any tool                                       |
|  - Rate limit rejections > 100/min                                     |
|  - Server restarts                                                     |
|  - Auth failure spike (possible attack)                                |
+-----------------------------------------------------------------------+
```

Emit metrics in Prometheus format for easy integration with Grafana, or use structured JSON
logs that your log aggregation platform (Datadog, Elastic, CloudWatch) can parse.

---

## 16. Further Reading

### Official Resources
- **MCP Specification** -- modelcontextprotocol.io -- the authoritative protocol spec
- **MCP TypeScript SDK** -- github.com/modelcontextprotocol/typescript-sdk -- reference
  implementation
- **MCP Python SDK** -- github.com/modelcontextprotocol/python-sdk
- **MCP Servers Repository** -- github.com/modelcontextprotocol/servers -- official and
  community servers

### Tutorials and Guides
- **Building MCP Servers (Anthropic docs)** -- step-by-step server building guide
- **MCP Quickstart** -- modelcontextprotocol.io/quickstart -- get a server running in
  minutes
- **Debugging MCP** -- MCP Inspector tool for testing servers interactively

### Ecosystem
- **mcp.so** -- MCP server registry and discovery
- **Smithery.ai** -- hosted MCP server platform
- **Glama.ai** -- MCP server directory and testing

### Key Blog Posts
- "Introducing the Model Context Protocol" (Anthropic, November 2024) -- the launch
  announcement
- "MCP: The Universal Standard" (2025) -- adoption across the industry

### Related Technologies
- **JSON-RPC 2.0 Specification** -- jsonrpc.org -- the underlying message format
- **OAuth 2.1** -- the authentication standard used by MCP
- **Server-Sent Events (SSE)** -- the streaming mechanism used by Streamable HTTP transport

---

## Summary

MCP is the protocol layer that makes AI tool integration interoperable. It solves the N times
M integration problem by standardizing how AI clients communicate with tool servers. You build
a server once, and every AI client that speaks MCP can use it.

The key concepts:

1. **Architecture:** Client-server model. Host application creates MCP clients. Each client
   connects to one server. Servers expose tools, resources, and prompts.

2. **Transports:** stdio for local servers (development, desktop apps). Streamable HTTP for
   remote servers (production, cloud, multi-client).

3. **Tools:** Actions the model can perform. Defined with JSON Schema. Model-controlled.
   The most commonly used primitive.

4. **Resources:** Data the model can read. Application-controlled. Provides context without
   side effects.

5. **Prompts:** Reusable templates. User-controlled. Selected explicitly from menus or
   slash commands.

6. **Production:** Auth (OAuth 2.1), rate limiting, structured logging, error handling,
   health checks, stateless design for horizontal scaling.

7. **Ecosystem:** 10,000 plus servers, adopted by every major AI platform, TypeScript SDK
   is the reference implementation.

As a MERN developer, MCP maps directly to concepts you already know. An MCP server is an
Express app. Tools are route handlers. Resources are static file serving. The transport is
the HTTP layer. Authentication is JWT middleware. The only new concept is that your API
consumer is an AI model instead of a frontend application -- so descriptions and schemas
matter more than ever.

Start with the calculator server. Get it running in Claude Desktop. Then build the MongoDB
server to connect AI to your real data. Then deploy a production HTTP server. Each step
builds on the previous one, and each step uses skills you already have from five years of
MERN development.

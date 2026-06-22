# MCP Masterclass: Building and Integrating Model Context Protocol Servers

> "MCP is to AI what USB-C is to devices — a universal connector that eliminates the chaos of proprietary integrations."

---

## Table of Contents

1. [What is MCP and Why It Matters](#1-what-is-mcp-and-why-it-matters)
2. [MCP Architecture Deep Dive](#2-mcp-architecture-deep-dive)
3. [MCP Primitives](#3-mcp-primitives)
4. [Transport Mechanisms](#4-transport-mechanisms)
5. [Building Your First MCP Server](#5-building-your-first-mcp-server)
6. [Building a GitHub MCP Server](#6-building-a-github-mcp-server)
7. [Building a Database MCP Server](#7-building-a-database-mcp-server)
8. [Building a Custom API MCP Server](#8-building-a-custom-api-mcp-server)
9. [MCP Security](#9-mcp-security)
10. [MCP in Claude Code](#10-mcp-in-claude-code)
11. [Best Practices and Anti-Patterns](#11-best-practices-and-anti-patterns)
12. [Debugging MCP Servers](#12-debugging-mcp-servers)
13. [MCP Resources Directory](#13-mcp-resources-directory)

---

## 1. What is MCP and Why It Matters

### The Problem Before MCP

Before MCP, every AI integration was a custom, one-off solution. Want Claude to read your Notion docs? Write a custom integration. Want it to query your database? Another custom integration. Want it to call your internal APIs? Yet another. Each integration:

- Used different authentication schemes
- Had incompatible data formats
- Required bespoke error handling
- Could not be reused across AI models
- Created security nightmares with ad-hoc credential management

This is the "N×M problem": N AI models × M tools = an explosion of custom integrations that nobody can maintain.

### The USB-C Analogy

USB-C standardized physical connectivity for devices. Before it, you had micro-USB, Lightning, proprietary laptop connectors, and more. USB-C said: one standard, everything connects.

MCP does the same for AI:

```
BEFORE MCP:                          AFTER MCP:
┌─────────┐                          ┌─────────┐
│ Claude  │──custom──▶ GitHub        │ Claude  │──MCP──▶ GitHub MCP Server
│         │──custom──▶ Postgres      │         │──MCP──▶ Postgres MCP Server
│         │──custom──▶ Slack         │         │──MCP──▶ Slack MCP Server
└─────────┘                          └─────────┘
                                     Any AI model can use any MCP server.
```

### What MCP Actually Is

MCP (Model Context Protocol) is an **open protocol** created by Anthropic (December 2024) that standardizes how AI models communicate with external data sources and tools. It defines:

1. **A wire format** — JSON-RPC 2.0 messages
2. **A capability model** — Resources, Tools, Prompts
3. **A lifecycle** — how connections are established, maintained, and torn down
4. **Security primitives** — how authentication and authorization work

MCP is **model-agnostic**. While Anthropic created it, any AI model can implement an MCP client. Any service can implement an MCP server. The ecosystem is already vast.

### Why MCP Matters for Claude Code

Claude Code runs MCP servers locally and connects to remote ones. This means:

- Claude can read your filesystem, query your databases, call your APIs
- All through a **standardized, auditable interface**
- With **granular permission control**
- Without custom integration code in your codebase

```mermaid
graph LR
    CC[Claude Code] --> MCP_Client[MCP Client Layer]
    MCP_Client --> FS[Filesystem MCP Server]
    MCP_Client --> GH[GitHub MCP Server]
    MCP_Client --> DB[Database MCP Server]
    MCP_Client --> API[Custom API MCP Server]
    FS --> LocalFiles[(Local Files)]
    GH --> GitHub[(GitHub API)]
    DB --> Postgres[(PostgreSQL)]
    API --> YourAPI[(Your API)]
```

---

## 2. MCP Architecture Deep Dive

### The Three-Layer Model

MCP has a clean three-layer architecture:

```mermaid
graph TB
    subgraph "Host Application (Claude Code)"
        Host[Host Process]
        Client1[MCP Client 1]
        Client2[MCP Client 2]
        Client3[MCP Client 3]
        Host --> Client1
        Host --> Client2
        Host --> Client3
    end

    subgraph "MCP Servers"
        Server1[Filesystem Server]
        Server2[GitHub Server]
        Server3[Database Server]
    end

    Client1 <-->|stdio| Server1
    Client2 <-->|stdio| Server2
    Client3 <-->|SSE| Server3
```

**Host**: The application (Claude Code, Claude Desktop, your custom app) that contains and manages MCP clients. The host orchestrates connections and enforces security policies.

**Client**: Lives inside the host. Maintains a 1:1 connection with one server. Handles the MCP protocol mechanics.

**Server**: An external process that exposes capabilities (Resources, Tools, Prompts) to clients. Servers are typically lightweight and focused on one domain.

### The Conversation Flow

When Claude Code uses an MCP tool, here is what happens:

```mermaid
sequenceDiagram
    participant User
    participant Claude
    participant MCPClient
    participant MCPServer
    participant ExternalSystem

    User->>Claude: "Read the README and suggest improvements"
    Claude->>MCPClient: Request tool: read_file("/README.md")
    MCPClient->>MCPServer: JSON-RPC: tools/call {name: "read_file", args: {...}}
    MCPServer->>ExternalSystem: fs.readFile("/README.md")
    ExternalSystem-->>MCPServer: File contents
    MCPServer-->>MCPClient: JSON-RPC response: {content: [...]}
    MCPClient-->>Claude: Tool result: "# My Project..."
    Claude->>User: "Here are my suggestions for your README..."
```

### Protocol Lifecycle

```
1. INITIALIZATION
   Client → Server: initialize {protocolVersion, capabilities, clientInfo}
   Server → Client: initialize result {protocolVersion, capabilities, serverInfo}
   Client → Server: initialized (notification)

2. OPERATION (any order)
   Client → Server: tools/list (discover available tools)
   Client → Server: resources/list (discover available resources)
   Client → Server: prompts/list (discover available prompts)
   Client → Server: tools/call (execute a tool)
   Client → Server: resources/read (read a resource)
   Server → Client: notifications/resources/updated (server pushes update)

3. SHUTDOWN
   Client → Server: (closes connection)
```

### Capability Negotiation

During initialization, client and server negotiate what each supports:

```json
// Client capabilities
{
  "capabilities": {
    "roots": { "listChanged": true },
    "sampling": {}
  }
}

// Server capabilities
{
  "capabilities": {
    "resources": { "subscribe": true, "listChanged": true },
    "tools": { "listChanged": true },
    "prompts": { "listChanged": true },
    "logging": {}
  }
}
```

---

## 3. MCP Primitives

MCP has three core primitives. Understanding them is essential for building good servers.

### 3.1 Resources

Resources are **data sources** that servers expose. They are analogous to GET endpoints — read-only, URI-addressable content.

```
Resource URI examples:
  file:///home/user/project/README.md
  postgres://localhost/mydb/users
  github://repos/owner/repo/issues
  slack://channels/general/messages
```

Resources have:
- **URI**: Unique identifier
- **Name**: Human-readable name
- **Description**: What the resource contains
- **MIME type**: Content type (text/plain, application/json, image/png)

**Types of resources:**

| Type | Description | Example |
|------|-------------|---------|
| Static | Fixed content | Configuration files, documentation |
| Dynamic | Generated on read | Database query results, API responses |
| Templated | Parameterized URIs | `file:///{path}`, `github://repos/{owner}/{repo}` |
| Subscribable | Push updates | Log streams, real-time data |

**Resource example:**

```typescript
server.setRequestHandler(ListResourcesRequestSchema, async () => {
  return {
    resources: [
      {
        uri: "file:///project/README.md",
        name: "Project README",
        description: "Main project documentation",
        mimeType: "text/markdown"
      },
      {
        uri: "postgres://db/schema",
        name: "Database Schema",
        description: "Current database schema",
        mimeType: "application/json"
      }
    ]
  };
});
```

### 3.2 Tools

Tools are **callable functions** that servers expose. They are analogous to POST endpoints — they take arguments and produce results (and may have side effects).

Tools are what Claude uses to actually **do things**: write files, query databases, call APIs, run commands.

**Tool anatomy:**

```typescript
{
  name: "create_issue",                    // Unique identifier
  description: "Creates a GitHub issue",   // What it does (LLM reads this)
  inputSchema: {                           // JSON Schema for arguments
    type: "object",
    properties: {
      title: { type: "string", description: "Issue title" },
      body: { type: "string", description: "Issue body in markdown" },
      labels: {
        type: "array",
        items: { type: "string" },
        description: "Labels to apply"
      }
    },
    required: ["title", "body"]
  }
}
```

**Tool result types:**

```typescript
// Text result
{ content: [{ type: "text", text: "Issue #42 created" }] }

// Image result (e.g., screenshot)
{ content: [{ type: "image", data: "<base64>", mimeType: "image/png" }] }

// Error result
{ content: [{ type: "text", text: "Error: repo not found" }], isError: true }
```

### 3.3 Prompts

Prompts are **reusable message templates** that servers expose. They allow servers to provide structured workflows that the host can present to users.

```typescript
server.setRequestHandler(ListPromptsRequestSchema, async () => {
  return {
    prompts: [
      {
        name: "code_review",
        description: "Review code for issues",
        arguments: [
          {
            name: "language",
            description: "Programming language",
            required: true
          },
          {
            name: "code",
            description: "Code to review",
            required: true
          }
        ]
      }
    ]
  };
});

server.setRequestHandler(GetPromptRequestSchema, async (request) => {
  if (request.params.name === "code_review") {
    const { language, code } = request.params.arguments;
    return {
      description: "Code review prompt",
      messages: [
        {
          role: "user",
          content: {
            type: "text",
            text: `Please review this ${language} code for bugs, security issues, and improvements:\n\n\`\`\`${language}\n${code}\n\`\`\``
          }
        }
      ]
    };
  }
});
```

### Primitive Comparison

| Primitive | Direction | Has Side Effects | Parameterized | Use When |
|-----------|-----------|------------------|---------------|----------|
| Resource | Server → Client | No | Via URI templates | Reading data |
| Tool | Client → Server | Yes | Via input schema | Taking actions |
| Prompt | Server → Client | No | Via arguments | Structured workflows |

---

## 4. Transport Mechanisms

MCP supports two transport mechanisms. Choosing the right one matters.

### 4.1 stdio (Standard I/O)

The server runs as a **child process** of the host. Communication happens through stdin/stdout as newline-delimited JSON.

```
Host Process
├── stdin  ──writes──▶ MCP Server Process
└── stdout ◀──reads── MCP Server Process
```

**Best for:**
- Local tools (filesystem, git, local databases)
- CLI tools wrapped as MCP servers
- Development and testing
- Security-sensitive tools (no network exposure)

**Claude Code configuration:**

```json
{
  "mcpServers": {
    "filesystem": {
      "command": "node",
      "args": ["/path/to/filesystem-server/build/index.js"],
      "env": {
        "ALLOWED_DIRS": "/home/user/projects"
      }
    }
  }
}
```

**How it works:**

```typescript
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";

const transport = new StdioServerTransport();
await server.connect(transport);
// Server now reads from process.stdin, writes to process.stdout
```

### 4.2 SSE (Server-Sent Events)

The server runs as an **HTTP server**. The client connects via HTTP, receives events through SSE, and sends requests via HTTP POST.

```
MCP Client (HTTP)
├── GET /sse  ──────▶ MCP HTTP Server (event stream)
└── POST /messages ──▶ MCP HTTP Server (send requests)
```

**Best for:**
- Remote servers (cloud services, shared infrastructure)
- Multi-client scenarios (multiple Claude instances sharing one server)
- Servers that need to push updates (real-time data)
- Integration with existing HTTP infrastructure

**Claude Code configuration:**

```json
{
  "mcpServers": {
    "remote-api": {
      "url": "https://mcp.mycompany.com/sse",
      "headers": {
        "Authorization": "Bearer ${MY_API_TOKEN}"
      }
    }
  }
}
```

**Server implementation:**

```typescript
import { SSEServerTransport } from "@modelcontextprotocol/sdk/server/sse.js";
import express from "express";

const app = express();
const transports: Map<string, SSEServerTransport> = new Map();

app.get("/sse", async (req, res) => {
  const transport = new SSEServerTransport("/messages", res);
  const sessionId = transport.sessionId;
  transports.set(sessionId, transport);

  res.on("close", () => {
    transports.delete(sessionId);
  });

  await server.connect(transport);
});

app.post("/messages", async (req, res) => {
  const sessionId = req.query.sessionId as string;
  const transport = transports.get(sessionId);
  if (!transport) {
    res.status(404).send("Session not found");
    return;
  }
  await transport.handlePostMessage(req, res);
});
```

### Transport Comparison

| Aspect | stdio | SSE |
|--------|-------|-----|
| Location | Local only | Local or remote |
| Security | Process isolation | Network security needed |
| Multi-client | No (1:1) | Yes |
| Push updates | Limited | Native |
| Latency | Very low | Network dependent |
| Setup complexity | Simple | Requires HTTP server |
| Authentication | OS-level | HTTP auth, tokens |

---

## 5. Building Your First MCP Server

Let us build a real, working filesystem MCP server from scratch.

### Setup

```bash
mkdir my-filesystem-mcp
cd my-filesystem-mcp
npm init -y
npm install @modelcontextprotocol/sdk zod
npm install -D typescript @types/node
npx tsc --init
```

**tsconfig.json:**
```json
{
  "compilerOptions": {
    "target": "ES2022",
    "module": "Node16",
    "moduleResolution": "Node16",
    "outDir": "./build",
    "rootDir": "./src",
    "strict": true,
    "esModuleInterop": true
  },
  "include": ["src/**/*"]
}
```

**package.json additions:**
```json
{
  "type": "module",
  "scripts": {
    "build": "tsc",
    "start": "node build/index.js"
  }
}
```

### The Complete Server

**src/index.ts:**

```typescript
import { Server } from "@modelcontextprotocol/sdk/server/index.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import {
  CallToolRequestSchema,
  ListResourcesRequestSchema,
  ListToolsRequestSchema,
  ReadResourceRequestSchema,
  ErrorCode,
  McpError,
} from "@modelcontextprotocol/sdk/types.js";
import { z } from "zod";
import * as fs from "fs/promises";
import * as path from "path";

// Configuration
const ALLOWED_DIRECTORIES = (process.env.ALLOWED_DIRS || process.cwd())
  .split(":")
  .map((d) => path.resolve(d));

// Security: Path validation
function isPathAllowed(targetPath: string): boolean {
  const resolved = path.resolve(targetPath);
  return ALLOWED_DIRECTORIES.some((allowed) =>
    resolved.startsWith(allowed + path.sep) || resolved === allowed
  );
}

function validatePath(targetPath: string): string {
  const resolved = path.resolve(targetPath);
  if (!isPathAllowed(resolved)) {
    throw new McpError(
      ErrorCode.InvalidParams,
      `Path not allowed: ${targetPath}. Allowed: ${ALLOWED_DIRECTORIES.join(", ")}`
    );
  }
  return resolved;
}

// Server Setup
const server = new Server(
  {
    name: "filesystem-mcp",
    version: "1.0.0",
  },
  {
    capabilities: {
      resources: {},
      tools: {},
    },
  }
);

// Resources
server.setRequestHandler(ListResourcesRequestSchema, async () => {
  const resources = [];

  for (const dir of ALLOWED_DIRECTORIES) {
    try {
      const entries = await fs.readdir(dir, { withFileTypes: true });
      for (const entry of entries) {
        if (entry.isFile()) {
          const filePath = path.join(dir, entry.name);
          resources.push({
            uri: `file://${filePath}`,
            name: entry.name,
            description: `File in ${dir}`,
            mimeType: getMimeType(entry.name),
          });
        }
      }
    } catch {
      // Directory may not be readable
    }
  }

  return { resources };
});

server.setRequestHandler(ReadResourceRequestSchema, async (request) => {
  const uri = request.params.uri;

  if (!uri.startsWith("file://")) {
    throw new McpError(ErrorCode.InvalidParams, "Only file:// URIs are supported");
  }

  const filePath = validatePath(uri.slice("file://".length));

  try {
    const content = await fs.readFile(filePath, "utf-8");
    return {
      contents: [
        {
          uri,
          mimeType: getMimeType(filePath),
          text: content,
        },
      ],
    };
  } catch (error) {
    throw new McpError(
      ErrorCode.InternalError,
      `Failed to read file: ${error instanceof Error ? error.message : String(error)}`
    );
  }
});

// Tools
server.setRequestHandler(ListToolsRequestSchema, async () => {
  return {
    tools: [
      {
        name: "read_file",
        description: "Read the contents of a file",
        inputSchema: {
          type: "object",
          properties: {
            path: {
              type: "string",
              description: "Path to the file to read",
            },
          },
          required: ["path"],
        },
      },
      {
        name: "write_file",
        description: "Write content to a file (creates or overwrites)",
        inputSchema: {
          type: "object",
          properties: {
            path: {
              type: "string",
              description: "Path to the file to write",
            },
            content: {
              type: "string",
              description: "Content to write to the file",
            },
          },
          required: ["path", "content"],
        },
      },
      {
        name: "list_directory",
        description: "List the contents of a directory",
        inputSchema: {
          type: "object",
          properties: {
            path: {
              type: "string",
              description: "Path to the directory to list",
            },
          },
          required: ["path"],
        },
      },
      {
        name: "create_directory",
        description: "Create a directory (and parent directories if needed)",
        inputSchema: {
          type: "object",
          properties: {
            path: {
              type: "string",
              description: "Path to the directory to create",
            },
          },
          required: ["path"],
        },
      },
      {
        name: "delete_file",
        description: "Delete a file",
        inputSchema: {
          type: "object",
          properties: {
            path: {
              type: "string",
              description: "Path to the file to delete",
            },
          },
          required: ["path"],
        },
      },
      {
        name: "move_file",
        description: "Move or rename a file",
        inputSchema: {
          type: "object",
          properties: {
            source: {
              type: "string",
              description: "Source file path",
            },
            destination: {
              type: "string",
              description: "Destination file path",
            },
          },
          required: ["source", "destination"],
        },
      },
      {
        name: "search_files",
        description: "Search for files matching a pattern",
        inputSchema: {
          type: "object",
          properties: {
            directory: {
              type: "string",
              description: "Directory to search in",
            },
            pattern: {
              type: "string",
              description: "Search pattern (substring match on filename)",
            },
            recursive: {
              type: "boolean",
              description: "Search recursively (default: false)",
            },
          },
          required: ["directory", "pattern"],
        },
      },
      {
        name: "get_file_info",
        description: "Get metadata about a file (size, dates, permissions)",
        inputSchema: {
          type: "object",
          properties: {
            path: {
              type: "string",
              description: "Path to the file",
            },
          },
          required: ["path"],
        },
      },
    ],
  };
});

server.setRequestHandler(CallToolRequestSchema, async (request) => {
  const { name, arguments: args } = request.params;

  try {
    switch (name) {
      case "read_file": {
        const { path: filePath } = z
          .object({ path: z.string() })
          .parse(args);
        const resolved = validatePath(filePath);
        const content = await fs.readFile(resolved, "utf-8");
        return {
          content: [{ type: "text", text: content }],
        };
      }

      case "write_file": {
        const { path: filePath, content } = z
          .object({ path: z.string(), content: z.string() })
          .parse(args);
        const resolved = validatePath(filePath);
        await fs.mkdir(path.dirname(resolved), { recursive: true });
        await fs.writeFile(resolved, content, "utf-8");
        return {
          content: [{ type: "text", text: `Written to ${resolved}` }],
        };
      }

      case "list_directory": {
        const { path: dirPath } = z
          .object({ path: z.string() })
          .parse(args);
        const resolved = validatePath(dirPath);
        const entries = await fs.readdir(resolved, { withFileTypes: true });
        const listing = entries
          .map((e) => `${e.isDirectory() ? "[DIR]" : "[FILE]"} ${e.name}`)
          .join("\n");
        return {
          content: [{ type: "text", text: listing || "(empty directory)" }],
        };
      }

      case "create_directory": {
        const { path: dirPath } = z
          .object({ path: z.string() })
          .parse(args);
        const resolved = validatePath(dirPath);
        await fs.mkdir(resolved, { recursive: true });
        return {
          content: [{ type: "text", text: `Directory created: ${resolved}` }],
        };
      }

      case "delete_file": {
        const { path: filePath } = z
          .object({ path: z.string() })
          .parse(args);
        const resolved = validatePath(filePath);
        await fs.unlink(resolved);
        return {
          content: [{ type: "text", text: `Deleted: ${resolved}` }],
        };
      }

      case "move_file": {
        const { source, destination } = z
          .object({ source: z.string(), destination: z.string() })
          .parse(args);
        const resolvedSrc = validatePath(source);
        const resolvedDst = validatePath(destination);
        await fs.rename(resolvedSrc, resolvedDst);
        return {
          content: [
            { type: "text", text: `Moved ${resolvedSrc} to ${resolvedDst}` },
          ],
        };
      }

      case "search_files": {
        const { directory, pattern, recursive = false } = z
          .object({
            directory: z.string(),
            pattern: z.string(),
            recursive: z.boolean().optional(),
          })
          .parse(args);
        const resolved = validatePath(directory);
        const results = await searchFiles(resolved, pattern, recursive);
        return {
          content: [
            {
              type: "text",
              text:
                results.length > 0
                  ? results.join("\n")
                  : "No files found matching pattern",
            },
          ],
        };
      }

      case "get_file_info": {
        const { path: filePath } = z
          .object({ path: z.string() })
          .parse(args);
        const resolved = validatePath(filePath);
        const stat = await fs.stat(resolved);
        const info = {
          path: resolved,
          size: stat.size,
          created: stat.birthtime.toISOString(),
          modified: stat.mtime.toISOString(),
          isDirectory: stat.isDirectory(),
          isFile: stat.isFile(),
          permissions: stat.mode.toString(8),
        };
        return {
          content: [{ type: "text", text: JSON.stringify(info, null, 2) }],
        };
      }

      default:
        throw new McpError(ErrorCode.MethodNotFound, `Unknown tool: ${name}`);
    }
  } catch (error) {
    if (error instanceof McpError) throw error;
    throw new McpError(
      ErrorCode.InternalError,
      `Tool execution failed: ${error instanceof Error ? error.message : String(error)}`
    );
  }
});

// Helpers
async function searchFiles(
  dir: string,
  pattern: string,
  recursive: boolean
): Promise<string[]> {
  const results: string[] = [];
  const entries = await fs.readdir(dir, { withFileTypes: true });

  for (const entry of entries) {
    const fullPath = path.join(dir, entry.name);
    if (entry.name.includes(pattern)) {
      results.push(fullPath);
    }
    if (recursive && entry.isDirectory()) {
      if (isPathAllowed(fullPath)) {
        results.push(...(await searchFiles(fullPath, pattern, recursive)));
      }
    }
  }

  return results;
}

function getMimeType(filePath: string): string {
  const ext = path.extname(filePath).toLowerCase();
  const mimeTypes: Record<string, string> = {
    ".txt": "text/plain",
    ".md": "text/markdown",
    ".json": "application/json",
    ".ts": "text/typescript",
    ".js": "text/javascript",
    ".py": "text/x-python",
    ".go": "text/x-go",
    ".rs": "text/x-rust",
    ".html": "text/html",
    ".css": "text/css",
    ".yaml": "text/yaml",
    ".yml": "text/yaml",
    ".png": "image/png",
    ".jpg": "image/jpeg",
    ".pdf": "application/pdf",
  };
  return mimeTypes[ext] || "text/plain";
}

// Start Server
async function main() {
  const transport = new StdioServerTransport();
  await server.connect(transport);
  console.error("Filesystem MCP server running");
}

main().catch(console.error);
```

### Building and Testing

```bash
npm run build

# Test manually with MCP inspector
npx @modelcontextprotocol/inspector node build/index.js
```

The MCP inspector opens a web UI where you can invoke tools and inspect responses.

---

## 6. Building a GitHub MCP Server

A GitHub MCP server wraps the GitHub REST API, letting Claude manage repositories, issues, PRs, and code.

```typescript
import { Server } from "@modelcontextprotocol/sdk/server/index.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import {
  CallToolRequestSchema,
  ListToolsRequestSchema,
  ErrorCode,
  McpError,
} from "@modelcontextprotocol/sdk/types.js";
import { z } from "zod";

const GITHUB_TOKEN = process.env.GITHUB_TOKEN;
if (!GITHUB_TOKEN) throw new Error("GITHUB_TOKEN is required");

// GitHub API Client
async function githubRequest<T>(
  method: string,
  endpoint: string,
  body?: unknown
): Promise<T> {
  const response = await fetch(`https://api.github.com${endpoint}`, {
    method,
    headers: {
      Authorization: `Bearer ${GITHUB_TOKEN}`,
      Accept: "application/vnd.github.v3+json",
      "Content-Type": "application/json",
      "User-Agent": "github-mcp/1.0",
    },
    body: body ? JSON.stringify(body) : undefined,
  });

  if (!response.ok) {
    const error = await response.json().catch(() => ({ message: response.statusText }));
    throw new Error(`GitHub API error ${response.status}: ${(error as any).message}`);
  }

  return response.json() as Promise<T>;
}

const server = new Server(
  { name: "github-mcp", version: "1.0.0" },
  { capabilities: { tools: {} } }
);

server.setRequestHandler(ListToolsRequestSchema, async () => ({
  tools: [
    {
      name: "list_repos",
      description: "List repositories for a user or organization",
      inputSchema: {
        type: "object",
        properties: {
          owner: { type: "string", description: "Username or org name" },
          type: {
            type: "string",
            enum: ["all", "public", "private", "forks", "sources"],
            description: "Repository type filter",
          },
        },
        required: ["owner"],
      },
    },
    {
      name: "get_file_contents",
      description: "Get the contents of a file in a repository",
      inputSchema: {
        type: "object",
        properties: {
          owner: { type: "string" },
          repo: { type: "string" },
          path: { type: "string", description: "File path within repo" },
          ref: { type: "string", description: "Branch, tag, or commit SHA" },
        },
        required: ["owner", "repo", "path"],
      },
    },
    {
      name: "create_issue",
      description: "Create a new GitHub issue",
      inputSchema: {
        type: "object",
        properties: {
          owner: { type: "string" },
          repo: { type: "string" },
          title: { type: "string" },
          body: { type: "string" },
          labels: { type: "array", items: { type: "string" } },
          assignees: { type: "array", items: { type: "string" } },
        },
        required: ["owner", "repo", "title"],
      },
    },
    {
      name: "list_pull_requests",
      description: "List pull requests for a repository",
      inputSchema: {
        type: "object",
        properties: {
          owner: { type: "string" },
          repo: { type: "string" },
          state: {
            type: "string",
            enum: ["open", "closed", "all"],
          },
        },
        required: ["owner", "repo"],
      },
    },
    {
      name: "create_pull_request",
      description: "Create a new pull request",
      inputSchema: {
        type: "object",
        properties: {
          owner: { type: "string" },
          repo: { type: "string" },
          title: { type: "string" },
          head: { type: "string", description: "Branch with changes" },
          base: { type: "string", description: "Target branch" },
          body: { type: "string" },
          draft: { type: "boolean" },
        },
        required: ["owner", "repo", "title", "head", "base"],
      },
    },
    {
      name: "search_code",
      description: "Search for code across GitHub repositories",
      inputSchema: {
        type: "object",
        properties: {
          query: {
            type: "string",
            description: "Search query (GitHub code search syntax)",
          },
          per_page: {
            type: "number",
            description: "Results per page (max 100)",
          },
        },
        required: ["query"],
      },
    },
  ],
}));

server.setRequestHandler(CallToolRequestSchema, async (request) => {
  const { name, arguments: args } = request.params;

  try {
    switch (name) {
      case "list_repos": {
        const { owner, type = "all" } = z
          .object({ owner: z.string(), type: z.string().optional() })
          .parse(args);
        const repos = await githubRequest<any[]>(
          "GET",
          `/users/${owner}/repos?type=${type}&per_page=100`
        );
        const summary = repos.map((r) => ({
          name: r.name,
          description: r.description,
          stars: r.stargazers_count,
          language: r.language,
          updated: r.updated_at,
        }));
        return { content: [{ type: "text", text: JSON.stringify(summary, null, 2) }] };
      }

      case "get_file_contents": {
        const { owner, repo, path: filePath, ref } = z
          .object({
            owner: z.string(),
            repo: z.string(),
            path: z.string(),
            ref: z.string().optional(),
          })
          .parse(args);
        const url = `/repos/${owner}/${repo}/contents/${filePath}${ref ? `?ref=${ref}` : ""}`;
        const data = await githubRequest<any>("GET", url);

        if (data.encoding === "base64") {
          const content = Buffer.from(data.content, "base64").toString("utf-8");
          return { content: [{ type: "text", text: content }] };
        }
        return { content: [{ type: "text", text: JSON.stringify(data, null, 2) }] };
      }

      case "create_issue": {
        const { owner, repo, title, body, labels, assignees } = z
          .object({
            owner: z.string(),
            repo: z.string(),
            title: z.string(),
            body: z.string().optional(),
            labels: z.array(z.string()).optional(),
            assignees: z.array(z.string()).optional(),
          })
          .parse(args);
        const issue = await githubRequest<any>(
          "POST",
          `/repos/${owner}/${repo}/issues`,
          { title, body, labels, assignees }
        );
        return {
          content: [
            {
              type: "text",
              text: `Created issue #${issue.number}: ${issue.html_url}`,
            },
          ],
        };
      }

      case "list_pull_requests": {
        const { owner, repo, state = "open" } = z
          .object({
            owner: z.string(),
            repo: z.string(),
            state: z.string().optional(),
          })
          .parse(args);
        const prs = await githubRequest<any[]>(
          "GET",
          `/repos/${owner}/${repo}/pulls?state=${state}&per_page=50`
        );
        const summary = prs.map((pr) => ({
          number: pr.number,
          title: pr.title,
          author: pr.user.login,
          created: pr.created_at,
          url: pr.html_url,
        }));
        return { content: [{ type: "text", text: JSON.stringify(summary, null, 2) }] };
      }

      case "create_pull_request": {
        const { owner, repo, title, head, base, body, draft } = z
          .object({
            owner: z.string(),
            repo: z.string(),
            title: z.string(),
            head: z.string(),
            base: z.string(),
            body: z.string().optional(),
            draft: z.boolean().optional(),
          })
          .parse(args);
        const pr = await githubRequest<any>(
          "POST",
          `/repos/${owner}/${repo}/pulls`,
          { title, head, base, body, draft }
        );
        return {
          content: [{ type: "text", text: `Created PR #${pr.number}: ${pr.html_url}` }],
        };
      }

      case "search_code": {
        const { query, per_page = 30 } = z
          .object({ query: z.string(), per_page: z.number().optional() })
          .parse(args);
        const results = await githubRequest<any>(
          "GET",
          `/search/code?q=${encodeURIComponent(query)}&per_page=${per_page}`
        );
        const items = results.items.map((item: any) => ({
          repo: item.repository.full_name,
          path: item.path,
          url: item.html_url,
        }));
        return { content: [{ type: "text", text: JSON.stringify(items, null, 2) }] };
      }

      default:
        throw new McpError(ErrorCode.MethodNotFound, `Unknown tool: ${name}`);
    }
  } catch (error) {
    if (error instanceof McpError) throw error;
    return {
      content: [
        {
          type: "text",
          text: `Error: ${error instanceof Error ? error.message : String(error)}`,
        },
      ],
      isError: true,
    };
  }
});

const transport = new StdioServerTransport();
await server.connect(transport);
```

---

## 7. Building a Database MCP Server

A PostgreSQL MCP server with read and write operations, connection pooling, and SQL injection protection.

```typescript
import { Server } from "@modelcontextprotocol/sdk/server/index.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import {
  CallToolRequestSchema,
  ListResourcesRequestSchema,
  ListToolsRequestSchema,
  ReadResourceRequestSchema,
  ErrorCode,
  McpError,
} from "@modelcontextprotocol/sdk/types.js";
import { z } from "zod";
import pg from "pg";

const { Pool } = pg;

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  max: 10,
  idleTimeoutMillis: 30000,
  connectionTimeoutMillis: 2000,
});

// Safety: block dangerous patterns
const DANGEROUS_PATTERNS = [
  /DROP\s+(TABLE|DATABASE|SCHEMA)/i,
  /TRUNCATE/i,
  /DELETE\s+FROM\s+\w+\s*;?\s*$/i,
  /UPDATE\s+\w+\s+SET\s+.+;?\s*$/i,
];

function validateQuery(sql: string): void {
  for (const pattern of DANGEROUS_PATTERNS) {
    if (pattern.test(sql)) {
      throw new McpError(
        ErrorCode.InvalidParams,
        `Potentially dangerous query detected. Use specific WHERE clauses.`
      );
    }
  }
}

const server = new Server(
  { name: "postgres-mcp", version: "1.0.0" },
  { capabilities: { resources: {}, tools: {} } }
);

// Resources: expose schema information
server.setRequestHandler(ListResourcesRequestSchema, async () => {
  const result = await pool.query(`
    SELECT table_name, table_type
    FROM information_schema.tables
    WHERE table_schema = 'public'
    ORDER BY table_name
  `);

  const resources = result.rows.map((row) => ({
    uri: `postgres://schema/${row.table_name}`,
    name: `Table: ${row.table_name}`,
    description: `${row.table_type === "VIEW" ? "View" : "Table"} schema`,
    mimeType: "application/json",
  }));

  return { resources };
});

server.setRequestHandler(ReadResourceRequestSchema, async (request) => {
  const uri = request.params.uri;
  const match = uri.match(/^postgres:\/\/schema\/(.+)$/);

  if (!match) {
    throw new McpError(ErrorCode.InvalidParams, `Invalid URI: ${uri}`);
  }

  const tableName = match[1];

  const columns = await pool.query(
    `
    SELECT column_name, data_type, is_nullable, column_default
    FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = $1
    ORDER BY ordinal_position
    `,
    [tableName]
  );

  return {
    contents: [
      {
        uri,
        mimeType: "application/json",
        text: JSON.stringify({ table: tableName, columns: columns.rows }, null, 2),
      },
    ],
  };
});

server.setRequestHandler(ListToolsRequestSchema, async () => ({
  tools: [
    {
      name: "query",
      description: "Execute a read-only SQL SELECT query",
      inputSchema: {
        type: "object",
        properties: {
          sql: { type: "string", description: "SQL SELECT query" },
          params: { type: "array", description: "Query parameters" },
          limit: { type: "number", description: "Maximum rows (default: 100)" },
        },
        required: ["sql"],
      },
    },
    {
      name: "execute",
      description: "Execute a data modification statement (INSERT/UPDATE/DELETE)",
      inputSchema: {
        type: "object",
        properties: {
          sql: { type: "string" },
          params: { type: "array" },
        },
        required: ["sql"],
      },
    },
    {
      name: "list_tables",
      description: "List all tables in the database",
      inputSchema: { type: "object", properties: {} },
    },
    {
      name: "describe_table",
      description: "Get schema information for a table",
      inputSchema: {
        type: "object",
        properties: {
          table: { type: "string" },
        },
        required: ["table"],
      },
    },
  ],
}));

server.setRequestHandler(CallToolRequestSchema, async (request) => {
  const { name, arguments: args } = request.params;

  try {
    switch (name) {
      case "query": {
        const { sql, params = [], limit = 100 } = z
          .object({
            sql: z.string(),
            params: z.array(z.unknown()).optional(),
            limit: z.number().optional(),
          })
          .parse(args);

        if (!/^\s*SELECT\s/i.test(sql)) {
          throw new McpError(
            ErrorCode.InvalidParams,
            "Only SELECT statements allowed in query(). Use execute() for modifications."
          );
        }

        const limitedSql = /LIMIT\s+\d+/i.test(sql) ? sql : `${sql} LIMIT ${limit}`;
        const result = await pool.query(limitedSql, params as any[]);
        return {
          content: [
            {
              type: "text",
              text: JSON.stringify({ rows: result.rows, count: result.rowCount }, null, 2),
            },
          ],
        };
      }

      case "execute": {
        const { sql, params = [] } = z
          .object({ sql: z.string(), params: z.array(z.unknown()).optional() })
          .parse(args);

        validateQuery(sql);

        const client = await pool.connect();
        try {
          await client.query("BEGIN");
          const result = await client.query(sql, params as any[]);
          await client.query("COMMIT");
          return {
            content: [{ type: "text", text: `Affected rows: ${result.rowCount}` }],
          };
        } catch (e) {
          await client.query("ROLLBACK");
          throw e;
        } finally {
          client.release();
        }
      }

      case "list_tables": {
        const result = await pool.query(`
          SELECT table_name, table_type
          FROM information_schema.tables
          WHERE table_schema = 'public'
          ORDER BY table_name
        `);
        return {
          content: [{ type: "text", text: JSON.stringify(result.rows, null, 2) }],
        };
      }

      case "describe_table": {
        const { table } = z.object({ table: z.string() }).parse(args);
        const result = await pool.query(
          `SELECT column_name, data_type, is_nullable, column_default
           FROM information_schema.columns
           WHERE table_schema = 'public' AND table_name = $1
           ORDER BY ordinal_position`,
          [table]
        );
        return {
          content: [{ type: "text", text: JSON.stringify(result.rows, null, 2) }],
        };
      }

      default:
        throw new McpError(ErrorCode.MethodNotFound, `Unknown tool: ${name}`);
    }
  } catch (error) {
    if (error instanceof McpError) throw error;
    return {
      content: [
        {
          type: "text",
          text: `Database error: ${error instanceof Error ? error.message : String(error)}`,
        },
      ],
      isError: true,
    };
  }
});

const transport = new StdioServerTransport();
await server.connect(transport);
```

---

## 8. Building a Custom API MCP Server

Pattern for wrapping any REST API as an MCP server:

```typescript
import { Server } from "@modelcontextprotocol/sdk/server/index.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import {
  CallToolRequestSchema,
  ListToolsRequestSchema,
} from "@modelcontextprotocol/sdk/types.js";

// Generic API Client
class APIClient {
  constructor(
    private baseUrl: string,
    private headers: Record<string, string>
  ) {}

  async get<T>(endpoint: string, params?: Record<string, string>): Promise<T> {
    const url = new URL(endpoint, this.baseUrl);
    if (params) {
      Object.entries(params).forEach(([k, v]) => url.searchParams.set(k, v));
    }
    return this.request<T>("GET", url.toString());
  }

  async post<T>(endpoint: string, body: unknown): Promise<T> {
    return this.request<T>("POST", `${this.baseUrl}${endpoint}`, body);
  }

  private async request<T>(method: string, url: string, body?: unknown): Promise<T> {
    const response = await fetch(url, {
      method,
      headers: { "Content-Type": "application/json", ...this.headers },
      body: body ? JSON.stringify(body) : undefined,
    });

    if (!response.ok) {
      const text = await response.text();
      throw new Error(`API error ${response.status}: ${text}`);
    }

    return response.json() as Promise<T>;
  }
}

// Define API tools declaratively
const API_TOOLS = [
  {
    name: "get_user",
    description: "Get user details by ID",
    method: "GET" as const,
    buildPath: (args: any) => `/users/${args.user_id}`,
    schema: {
      type: "object",
      properties: {
        user_id: { type: "string", description: "User ID" },
      },
      required: ["user_id"],
    },
  },
  {
    name: "create_order",
    description: "Create a new order",
    method: "POST" as const,
    buildPath: () => "/orders",
    schema: {
      type: "object",
      properties: {
        customer_id: { type: "string" },
        items: {
          type: "array",
          items: {
            type: "object",
            properties: {
              product_id: { type: "string" },
              quantity: { type: "number" },
            },
          },
        },
        shipping_address: { type: "string" },
      },
      required: ["customer_id", "items"],
    },
  },
];

const client = new APIClient(
  process.env.API_BASE_URL || "https://api.example.com",
  { Authorization: `Bearer ${process.env.API_TOKEN}` }
);

const server = new Server(
  { name: "custom-api-mcp", version: "1.0.0" },
  { capabilities: { tools: {} } }
);

server.setRequestHandler(ListToolsRequestSchema, async () => ({
  tools: API_TOOLS.map((tool) => ({
    name: tool.name,
    description: tool.description,
    inputSchema: tool.schema,
  })),
}));

server.setRequestHandler(CallToolRequestSchema, async (request) => {
  const { name, arguments: args } = request.params;
  const toolDef = API_TOOLS.find((t) => t.name === name);

  if (!toolDef) {
    return {
      content: [{ type: "text", text: `Unknown tool: ${name}` }],
      isError: true,
    };
  }

  try {
    const endpoint = toolDef.buildPath(args);
    let result: unknown;

    if (toolDef.method === "GET") {
      result = await client.get(endpoint);
    } else {
      result = await client.post(endpoint, args);
    }

    return {
      content: [{ type: "text", text: JSON.stringify(result, null, 2) }],
    };
  } catch (error) {
    return {
      content: [
        {
          type: "text",
          text: `API error: ${error instanceof Error ? error.message : String(error)}`,
        },
      ],
      isError: true,
    };
  }
});

const transport = new StdioServerTransport();
await server.connect(transport);
```

---

## 9. MCP Security

### The Threat Model

```mermaid
graph TD
    LLM[LLM Model] -->|Tool calls| MCPClient
    MCPClient -->|Executes| MCPServer
    MCPServer -->|Accesses| Filesystem
    MCPServer -->|Queries| Database
    MCPServer -->|Calls| ExternalAPI

    Attacker -->|Prompt injection| LLM
    Attacker -->|Malicious data| ExternalSource
    ExternalSource -->|Read via resource| LLM

    style Attacker fill:#f55,color:#fff
```

**Attack vectors:**
1. **Prompt injection**: Malicious content in files/databases tricks Claude into calling dangerous tools
2. **Path traversal**: Tool args like `../../etc/passwd` escape allowed directories
3. **SQL injection**: Unsanitized args lead to database attacks
4. **SSRF**: Server-side request forgery via URL-accepting tools
5. **Credential exposure**: Secrets in tool outputs or error messages

### Input Validation Checklist

```typescript
// 1. Always use Zod for input validation
const input = z.object({
  path: z.string().min(1).max(4096),
  content: z.string().max(10 * 1024 * 1024), // 10MB max
}).parse(args);

// 2. Path traversal prevention
function safePath(base: string, userPath: string): string {
  const resolved = path.resolve(base, userPath);
  if (!resolved.startsWith(path.resolve(base))) {
    throw new Error("Path traversal attempt detected");
  }
  return resolved;
}

// 3. URL validation to prevent SSRF
function validateUrl(url: string): void {
  const parsed = new URL(url);
  const blocked = ["localhost", "127.0.0.1", "0.0.0.0", "169.254.169.254"];
  if (blocked.some(b => parsed.hostname.includes(b))) {
    throw new Error("Requests to internal addresses are not allowed");
  }
  if (!["http:", "https:"].includes(parsed.protocol)) {
    throw new Error("Only HTTP/HTTPS URLs are allowed");
  }
}

// 4. Always use parameterized queries
// WRONG:
await pool.query(`SELECT * FROM users WHERE id = '${userId}'`);
// CORRECT:
await pool.query("SELECT * FROM users WHERE id = $1", [userId]);

// 5. Sanitize outputs to avoid leaking secrets
function sanitizeOutput(text: string): string {
  return text
    .replace(/Bearer [A-Za-z0-9._-]+/g, "Bearer [REDACTED]")
    .replace(/password["\s]*[:=]["\s]*[^\s"]+/gi, "password: [REDACTED]");
}
```

### Security Checklist

| Area | Check |
|------|-------|
| Paths | Validate all paths against allowlist, no traversal |
| SQL | Always use parameterized queries |
| URLs | Block internal IPs, validate protocols |
| Secrets | Never in tool descriptions, use env vars |
| Output size | Limit response size (1MB max recommended) |
| Rate limiting | Implement per-client rate limits |
| Authentication | Verify tokens on every SSE request |
| Logging | Log to stderr only, sanitize before logging |

---

## 10. MCP in Claude Code

### Configuration Files

Claude Code looks for MCP configuration in these locations (in priority order):

```
1. .mcp.json           (project-level, version-controlled)
2. ~/.claude.json       (user-level, global)
```

### .mcp.json Structure

```json
{
  "mcpServers": {
    "filesystem": {
      "command": "npx",
      "args": ["-y", "@modelcontextprotocol/server-filesystem", "/home/user/projects"],
      "description": "Local filesystem access"
    },
    "github": {
      "command": "npx",
      "args": ["-y", "@modelcontextprotocol/server-github"],
      "env": {
        "GITHUB_PERSONAL_ACCESS_TOKEN": "${GITHUB_TOKEN}"
      }
    },
    "postgres": {
      "command": "npx",
      "args": ["-y", "@modelcontextprotocol/server-postgres"],
      "env": {
        "POSTGRES_CONNECTION_STRING": "${DATABASE_URL}"
      }
    },
    "remote-service": {
      "url": "https://mcp.mycompany.com/sse",
      "headers": {
        "Authorization": "Bearer ${MCP_TOKEN}"
      }
    }
  }
}
```

### Managing Servers

```bash
# List configured servers
claude mcp list

# Add a stdio server
claude mcp add filesystem -- npx -y @modelcontextprotocol/server-filesystem /tmp

# Add a remote server
claude mcp add myservice --url https://mcp.example.com/sse

# Remove a server
claude mcp remove filesystem

# Check server status
claude mcp status
```

---

## 11. Best Practices and Anti-Patterns

### Best Practices

- Write tool descriptions as if explaining to a smart intern — be precise about what the tool does and when to use it
- Use Zod for all input validation, never trust args directly
- Return structured JSON when callers might need to process the data
- Use consistent URI schemes for resources (`service://category/identifier`)
- Implement connection pooling for databases
- Add timeouts on all external calls
- Log to stderr only — stdout is reserved for the MCP protocol

### Anti-Patterns

| Anti-Pattern | Problem | Better Approach |
|---|---|---|
| Generic "run_sql" tool | No guardrails, dangerous | Specific tools with built-in validation |
| Secrets in tool descriptions | Leaks to LLM context | Environment variables only |
| Returning entire large files | Wastes context window | Pagination, chunking |
| No rate limiting | Server abuse | Rate limits from day one |
| String-concatenated SQL | SQL injection | Parameterized queries always |
| Side effects in resources | Surprising, unexpected | Resources read-only; side effects in tools |
| console.log to stdout | Breaks MCP protocol | Always use console.error for logging |

---

## 12. Debugging MCP Servers

### MCP Inspector

```bash
npx @modelcontextprotocol/inspector node ./build/index.js

# With environment variables
GITHUB_TOKEN=xxx npx @modelcontextprotocol/inspector node ./build/index.js
```

The inspector provides a web UI to list tools, call them with custom args, and view raw JSON-RPC messages.

### Common Issues

| Issue | Symptom | Fix |
|-------|---------|-----|
| Server not starting | Shown as unavailable | Check command path; run manually to see errors |
| Tool not appearing | Missing from Claude's list | Verify ListToolsRequestSchema handler is registered |
| Auth failing | 401/403 in tool results | Check env vars are set and interpolated correctly |
| Path errors | "Path not allowed" | Verify ALLOWED_DIRS includes target paths |
| JSON parse error | Protocol error | Ensure no console.log to stdout; use console.error |
| Timeout | Long delay then failure | Add timeout handling; check external service latency |

### Logging Pattern

```typescript
// CORRECT: log to stderr
const log = {
  info: (msg: string, data?: unknown) =>
    console.error(`[INFO] ${new Date().toISOString()} ${msg}`, data ?? ""),
  error: (msg: string, err?: unknown) =>
    console.error(`[ERROR] ${new Date().toISOString()} ${msg}`,
      err instanceof Error ? err.stack : err),
};
```

---

## 13. MCP Resources Directory

### Official Servers

| Server | Package | Description |
|--------|---------|-------------|
| Filesystem | `@modelcontextprotocol/server-filesystem` | Read/write local files |
| GitHub | `@modelcontextprotocol/server-github` | GitHub API |
| PostgreSQL | `@modelcontextprotocol/server-postgres` | PostgreSQL queries |
| SQLite | `@modelcontextprotocol/server-sqlite` | SQLite databases |
| Brave Search | `@modelcontextprotocol/server-brave-search` | Web search |
| Puppeteer | `@modelcontextprotocol/server-puppeteer` | Browser automation |
| Slack | `@modelcontextprotocol/server-slack` | Slack integration |
| Memory | `@modelcontextprotocol/server-memory` | Knowledge graph memory |
| Fetch | `@modelcontextprotocol/server-fetch` | HTTP requests |

### SDK References

- **TypeScript SDK**: `npm install @modelcontextprotocol/sdk`
- **Python SDK**: `pip install mcp`
- **Specification**: https://modelcontextprotocol.io/specification
- **Inspector**: `npx @modelcontextprotocol/inspector`
- **Community servers**: https://github.com/punkpeye/awesome-mcp-servers

---

*MCP is evolving rapidly. Check the official specification at modelcontextprotocol.io for the latest capabilities.*

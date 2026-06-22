# Model Context Protocol (MCP)

## Why MCP Exists

Before MCP, every AI tool integration was a snowflake. Want to let Claude read your filesystem? Write custom code. Want it to query your database? Write different custom code. Want another team to use the same integrations? They rewrite everything.

The result: fragmented, non-reusable, hard-to-secure integrations that had to be rebuilt for every new LLM and every new application.

MCP is Anthropic's answer: a **standardized protocol** for connecting LLMs to external tools and data sources. Build a tool once as an MCP server, and it works with any MCP-compatible client — Claude, Cursor, Zed, n8n, or your own applications.

```
Before MCP:
┌───────────┐    custom    ┌─────────────┐
│ App with  │─────────────▶│  File System│
│  Claude   │              └─────────────┘
│           │    custom    ┌─────────────┐
│           │─────────────▶│  Database   │
│           │              └─────────────┘
│           │    custom    ┌─────────────┐
│           │─────────────▶│  GitHub API │
└───────────┘              └─────────────┘
(Every integration: custom, non-reusable)

After MCP:
┌───────────┐    MCP    ┌─────────────────────────────────────┐
│ Any MCP   │──────────▶│  MCP Server: Filesystem             │
│  Client   │    MCP    ├─────────────────────────────────────┤
│           │──────────▶│  MCP Server: PostgreSQL             │
│           │    MCP    ├─────────────────────────────────────┤
│           │──────────▶│  MCP Server: GitHub                 │
└───────────┘           └─────────────────────────────────────┘
(Standardized protocol, reusable across all clients)
```

---

## MCP Architecture

MCP has three components: **Clients**, **Servers**, and the **Transport** layer.

```
┌──────────────────────────────────────────────────────────────┐
│                       MCP ARCHITECTURE                        │
│                                                              │
│  MCP Client                          MCP Server             │
│  ┌──────────────────────┐           ┌───────────────────┐   │
│  │  LLM Application     │           │  Tool Provider    │   │
│  │  (Claude Desktop,    │◀─────────▶│  (Filesystem,     │   │
│  │   Cursor, n8n,       │  JSON-RPC │   Database,       │   │
│  │   Your App)          │  over     │   API Wrapper)    │   │
│  │                      │  stdio    │                   │   │
│  │  - Discovers tools   │  or HTTP  │  - Exposes tools  │   │
│  │  - Calls tools       │           │  - Executes them  │   │
│  │  - Reads resources   │           │  - Returns results│   │
│  └──────────────────────┘           └───────────────────┘   │
└──────────────────────────────────────────────────────────────┘
```

### Client
The LLM application that wants to use tools. Responsibilities:
- Connect to MCP servers at startup
- Discover what tools are available
- Send tool call requests when the LLM wants to use a tool
- Return tool results to the LLM

### Server
A standalone process that exposes tools. Responsibilities:
- List available tools with their schemas
- Execute tool calls and return results
- Optionally expose resources (file contents, DB records) for reading

### Transport
How client and server communicate:
- **stdio**: Client launches server as a subprocess, communicates via stdin/stdout. Simple, secure, good for local tools.
- **HTTP with SSE**: Server runs as a web service. Good for remote tools, shared servers, multiple clients.

---

## MCP Concepts: Tools, Resources, Prompts

MCP servers can expose three types of capabilities:

### Tools
Functions the LLM can call. These are the main thing you'll build.
```json
{
  "name": "read_file",
  "description": "Read the contents of a file at a given path",
  "inputSchema": {
    "type": "object",
    "properties": {
      "path": {
        "type": "string",
        "description": "Absolute path to the file"
      }
    },
    "required": ["path"]
  }
}
```

### Resources
Data the LLM can read (like attachments). These are passively read, not actively called.
```json
{
  "uri": "file:///Users/alex/docs/readme.md",
  "name": "README",
  "description": "Project documentation",
  "mimeType": "text/markdown"
}
```

### Prompts
Pre-built prompt templates that the client can use.
```json
{
  "name": "summarize_file",
  "description": "Summarize the contents of a file",
  "arguments": [
    { "name": "path", "description": "Path to the file", "required": true }
  ]
}
```

---

## Building a Custom MCP Server in Node.js

Let's build a practical MCP server that exposes tools for reading and writing to a simple notes system.

### Setup

```bash
mkdir mcp-notes-server
cd mcp-notes-server
npm init -y
npm install @modelcontextprotocol/sdk zod
```

### The Complete Server

```javascript
// server.js
import { Server } from '@modelcontextprotocol/sdk/server/index.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import {
  CallToolRequestSchema,
  ListToolsRequestSchema,
  ErrorCode,
  McpError
} from '@modelcontextprotocol/sdk/types.js';
import { z } from 'zod';
import fs from 'fs/promises';
import path from 'path';

const NOTES_DIR = path.join(process.env.HOME, '.notes');

// Ensure notes directory exists
await fs.mkdir(NOTES_DIR, { recursive: true });

// Initialize the MCP server
const server = new Server(
  {
    name: 'notes-server',
    version: '1.0.0',
  },
  {
    capabilities: {
      tools: {},  // We expose tools
    },
  }
);

// Define tool input schemas using Zod
const CreateNoteSchema = z.object({
  title: z.string().describe('Title of the note (used as filename)'),
  content: z.string().describe('Content of the note in markdown format'),
  tags: z.array(z.string()).optional().describe('Optional tags for the note'),
});

const ReadNoteSchema = z.object({
  title: z.string().describe('Title of the note to read'),
});

const SearchNotesSchema = z.object({
  query: z.string().describe('Search term to look for in note titles and content'),
});

const DeleteNoteSchema = z.object({
  title: z.string().describe('Title of the note to delete'),
});

// Handler: List all available tools
server.setRequestHandler(ListToolsRequestSchema, async () => {
  return {
    tools: [
      {
        name: 'create_note',
        description: 'Create a new note or overwrite an existing one. Use for saving information, ideas, or action items.',
        inputSchema: {
          type: 'object',
          properties: {
            title: { type: 'string', description: 'Title of the note (used as filename)' },
            content: { type: 'string', description: 'Content of the note in markdown format' },
            tags: {
              type: 'array',
              items: { type: 'string' },
              description: 'Optional tags for the note'
            }
          },
          required: ['title', 'content']
        }
      },
      {
        name: 'read_note',
        description: 'Read the contents of a specific note by title.',
        inputSchema: {
          type: 'object',
          properties: {
            title: { type: 'string', description: 'Title of the note to read' }
          },
          required: ['title']
        }
      },
      {
        name: 'list_notes',
        description: 'List all available notes with their titles and creation dates.',
        inputSchema: { type: 'object', properties: {} }
      },
      {
        name: 'search_notes',
        description: 'Search through notes by title and content. Use this to find relevant notes before creating new ones.',
        inputSchema: {
          type: 'object',
          properties: {
            query: { type: 'string', description: 'Search term to look for in note titles and content' }
          },
          required: ['query']
        }
      },
      {
        name: 'delete_note',
        description: 'Delete a note permanently. This cannot be undone.',
        inputSchema: {
          type: 'object',
          properties: {
            title: { type: 'string', description: 'Title of the note to delete' }
          },
          required: ['title']
        }
      }
    ]
  };
});

// Handler: Execute tool calls
server.setRequestHandler(CallToolRequestSchema, async (request) => {
  const { name, arguments: args } = request.params;

  try {
    switch (name) {
      case 'create_note': {
        const { title, content, tags } = CreateNoteSchema.parse(args);
        const filename = title.replace(/[^a-z0-9]/gi, '_').toLowerCase() + '.md';
        const filepath = path.join(NOTES_DIR, filename);

        const frontmatter = `---
title: ${title}
created: ${new Date().toISOString()}
tags: [${(tags || []).join(', ')}]
---

`;
        await fs.writeFile(filepath, frontmatter + content, 'utf8');

        return {
          content: [{
            type: 'text',
            text: `Note "${title}" created successfully at ${filepath}`
          }]
        };
      }

      case 'read_note': {
        const { title } = ReadNoteSchema.parse(args);
        const filename = title.replace(/[^a-z0-9]/gi, '_').toLowerCase() + '.md';
        const filepath = path.join(NOTES_DIR, filename);

        try {
          const content = await fs.readFile(filepath, 'utf8');
          return {
            content: [{
              type: 'text',
              text: content
            }]
          };
        } catch {
          throw new McpError(
            ErrorCode.InvalidRequest,
            `Note "${title}" not found. Use list_notes to see available notes.`
          );
        }
      }

      case 'list_notes': {
        const files = await fs.readdir(NOTES_DIR);
        const notes = await Promise.all(
          files
            .filter(f => f.endsWith('.md'))
            .map(async (f) => {
              const stat = await fs.stat(path.join(NOTES_DIR, f));
              const title = f.replace(/_/g, ' ').replace('.md', '');
              return { title, filename: f, modified: stat.mtime.toISOString() };
            })
        );

        if (notes.length === 0) {
          return { content: [{ type: 'text', text: 'No notes found.' }] };
        }

        const list = notes
          .sort((a, b) => new Date(b.modified) - new Date(a.modified))
          .map(n => `- ${n.title} (modified: ${n.modified.split('T')[0]})`)
          .join('\n');

        return { content: [{ type: 'text', text: `Available notes:\n${list}` }] };
      }

      case 'search_notes': {
        const { query } = SearchNotesSchema.parse(args);
        const files = await fs.readdir(NOTES_DIR);
        const results = [];

        for (const file of files.filter(f => f.endsWith('.md'))) {
          const content = await fs.readFile(path.join(NOTES_DIR, file), 'utf8');
          const title = file.replace(/_/g, ' ').replace('.md', '');

          if (
            title.toLowerCase().includes(query.toLowerCase()) ||
            content.toLowerCase().includes(query.toLowerCase())
          ) {
            // Return a snippet around the match
            const matchIndex = content.toLowerCase().indexOf(query.toLowerCase());
            const snippet = matchIndex >= 0
              ? '...' + content.slice(Math.max(0, matchIndex - 50), matchIndex + 150) + '...'
              : content.slice(0, 200) + '...';

            results.push({ title, snippet });
          }
        }

        if (results.length === 0) {
          return { content: [{ type: 'text', text: `No notes found matching "${query}"` }] };
        }

        const output = results
          .map(r => `**${r.title}**\n${r.snippet}`)
          .join('\n\n---\n\n');

        return { content: [{ type: 'text', text: output }] };
      }

      case 'delete_note': {
        const { title } = DeleteNoteSchema.parse(args);
        const filename = title.replace(/[^a-z0-9]/gi, '_').toLowerCase() + '.md';
        const filepath = path.join(NOTES_DIR, filename);

        try {
          await fs.unlink(filepath);
          return { content: [{ type: 'text', text: `Note "${title}" deleted.` }] };
        } catch {
          throw new McpError(ErrorCode.InvalidRequest, `Note "${title}" not found.`);
        }
      }

      default:
        throw new McpError(ErrorCode.MethodNotFound, `Unknown tool: ${name}`);
    }
  } catch (error) {
    if (error instanceof McpError) throw error;
    throw new McpError(ErrorCode.InternalError, `Tool error: ${error.message}`);
  }
});

// Start the server using stdio transport
const transport = new StdioServerTransport();
await server.connect(transport);
console.error('Notes MCP server running on stdio');
```

### Running the Server

```bash
node server.js
```

For Claude Desktop, add to `~/Library/Application Support/Claude/claude_desktop_config.json`:

```json
{
  "mcpServers": {
    "notes": {
      "command": "node",
      "args": ["/absolute/path/to/mcp-notes-server/server.js"]
    }
  }
}
```

---

## Using MCP in n8n

n8n supports MCP through the MCP Client node. This lets your n8n workflows use any MCP server's tools.

### Setup

1. Add an "MCP Client" node to your workflow
2. Configure the transport:
   - For local stdio servers: specify the command and args
   - For HTTP servers: specify the URL
3. The node will automatically discover available tools

```
n8n MCP Configuration:
Transport: stdio
Command: node
Arguments: /path/to/server.js

OR:

Transport: HTTP
Server URL: http://localhost:3001/mcp
```

The MCP Client node in n8n exposes a dynamic list of tools based on what the connected server advertises. You select which tool to call and provide the arguments.

---

## Available MCP Servers (Ready to Use)

### Official Anthropic Servers

```bash
# Filesystem access
npx @modelcontextprotocol/server-filesystem /path/to/directory

# PostgreSQL
npx @modelcontextprotocol/server-postgres postgresql://user:pass@localhost/db

# Brave Search
npx @modelcontextprotocol/server-brave-search

# GitHub
npx @modelcontextprotocol/server-github

# Slack
npx @modelcontextprotocol/server-slack

# Google Maps
npx @modelcontextprotocol/server-google-maps
```

### Community Servers

- `mcp-server-sqlite`: SQLite database access
- `mcp-server-redis`: Redis key-value operations
- `mcp-server-stripe`: Payment and subscription management
- `mcp-server-notion`: Notion workspace access
- `mcp-server-linear`: Linear issue tracking

---

## Security Considerations

MCP servers run with the permissions of the process. A compromised or malicious MCP server can do significant damage.

```
THREAT MODEL:
┌──────────────────────────────────────────────────────┐
│  Risk 1: Overprivileged servers                      │
│  A server that can "read files" can read /etc/passwd  │
│  → Scope servers to minimum necessary directories    │
│                                                      │
│  Risk 2: Prompt injection via tool results           │
│  A malicious website could include text that makes   │
│  the LLM call dangerous tools                        │
│  → Sanitize tool outputs, use allowlists            │
│                                                      │
│  Risk 3: Runaway tool execution                      │
│  Agent loops can call tools thousands of times       │
│  → Rate limit tool calls, require human approval    │
│  for destructive operations                          │
│                                                      │
│  Risk 4: Secret exposure                             │
│  Tool results may contain API keys, passwords        │
│  → Never log raw tool results, use secrets manager  │
└──────────────────────────────────────────────────────┘
```

### Implementing Tool Allowlists

```javascript
// Only allow specific tools to be called
const ALLOWED_TOOLS = new Set(['read_file', 'list_notes', 'search_notes']);
const DESTRUCTIVE_TOOLS = new Set(['delete_note', 'create_note']);

server.setRequestHandler(CallToolRequestSchema, async (request) => {
  const { name } = request.params;

  // Check allowlist
  if (!ALLOWED_TOOLS.has(name) && !DESTRUCTIVE_TOOLS.has(name)) {
    throw new McpError(ErrorCode.InvalidRequest, `Tool not available: ${name}`);
  }

  // Require confirmation for destructive operations
  if (DESTRUCTIVE_TOOLS.has(name)) {
    // In a real system, this would pause and wait for human confirmation
    // via a webhook or UI
    console.error(`DESTRUCTIVE TOOL CALLED: ${name} with args ${JSON.stringify(request.params.arguments)}`);
  }

  // ... rest of handler
});
```

### Rate Limiting

```javascript
// Simple in-memory rate limiter for MCP tools
const toolCallCounts = new Map();
const RATE_LIMIT = 100; // calls per minute
const WINDOW_MS = 60000;

function checkRateLimit(toolName) {
  const key = `${toolName}:${Math.floor(Date.now() / WINDOW_MS)}`;
  const count = (toolCallCounts.get(key) || 0) + 1;
  toolCallCounts.set(key, count);

  if (count > RATE_LIMIT) {
    throw new McpError(
      ErrorCode.InvalidRequest,
      `Rate limit exceeded for ${toolName}. Try again in ${WINDOW_MS / 1000} seconds.`
    );
  }
}
```

---

## Further Reading

- [MCP Specification](https://spec.modelcontextprotocol.io/) — official protocol docs
- [MCP SDK (Node.js)](https://github.com/modelcontextprotocol/typescript-sdk) — the SDK used in examples above
- [Anthropic MCP Servers](https://github.com/modelcontextprotocol/servers) — official reference servers
- [MCP in Claude Desktop](https://modelcontextprotocol.io/quickstart/user) — setup guide
- [n8n MCP Client Node](https://docs.n8n.io/integrations/builtin/cluster-nodes/root-nodes/n8n-nodes-langchain.mcpclient/) — n8n documentation

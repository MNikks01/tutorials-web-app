# Advanced Guide to Claude Code

> **Level:** Advanced | **Time:** 6–8 hours | **Prerequisites:** Completed [Intermediate Guide](INTERMEDIATE_GUIDE.md), comfortable with TypeScript/Python, basic familiarity with APIs

---

## Table of Contents

1. [Building Agents with the Anthropic SDK](#1-building-agents-with-the-anthropic-sdk)
2. [MCP — Model Context Protocol Overview](#2-mcp--model-context-protocol-overview)
3. [Writing Custom MCP Servers](#3-writing-custom-mcp-servers)
4. [Hooks — PreToolUse, PostToolUse, Notification, Stop](#4-hooks--pretooluse-posttooluse-notification-stop)
5. [Multi-Agent Orchestration](#5-multi-agent-orchestration)
6. [Prompt Caching Strategy](#6-prompt-caching-strategy)
7. [Memory Systems](#7-memory-systems)
8. [RAG Integration](#8-rag-integration)
9. [Claude for DevOps Automation](#9-claude-for-devops-automation)
10. [Advanced CLAUDE.md Patterns for Large Teams](#10-advanced-claudemd-patterns-for-large-teams)
11. [Measuring and Evaluating Claude Performance](#11-measuring-and-evaluating-claude-performance)
12. [Key Takeaways](#12-key-takeaways)
13. [Exercises](#13-exercises)

---

## 1. Building Agents with the Anthropic SDK

### What Is an Agent?

An agent is a program that uses an LLM to take autonomous actions over multiple steps. Unlike a single prompt-response, an agent:
- Loops until a goal is achieved
- Uses **tools** to interact with the world
- Makes decisions about which tool to use next
- Handles errors and retries

### The Agent Loop

```mermaid
graph TD
    A[User Input] --> B[Call Claude API]
    B --> C{Response type?}
    C -- text --> D[Return to user]
    C -- tool_use --> E[Execute tool]
    E --> F[Append tool result]
    F --> B
    D --> G[Done]
```

### Basic Agent in TypeScript

```typescript
import Anthropic from "@anthropic-ai/sdk";
import { execSync } from "child_process";

const client = new Anthropic();

// Define tools
const tools: Anthropic.Tool[] = [
  {
    name: "bash",
    description: "Execute a bash command and return stdout/stderr",
    input_schema: {
      type: "object",
      properties: {
        command: {
          type: "string",
          description: "The bash command to run",
        },
      },
      required: ["command"],
    },
  },
  {
    name: "read_file",
    description: "Read the contents of a file",
    input_schema: {
      type: "object",
      properties: {
        path: { type: "string", description: "Absolute file path" },
      },
      required: ["path"],
    },
  },
];

// Tool execution
function executeTool(name: string, input: Record<string, string>): string {
  switch (name) {
    case "bash":
      try {
        return execSync(input.command, { encoding: "utf8", timeout: 30000 });
      } catch (e: unknown) {
        const err = e as { message: string };
        return `Error: ${err.message}`;
      }
    case "read_file":
      const fs = require("fs");
      return fs.existsSync(input.path)
        ? fs.readFileSync(input.path, "utf8")
        : `File not found: ${input.path}`;
    default:
      return `Unknown tool: ${name}`;
  }
}

// The agent loop
async function runAgent(userMessage: string): Promise<string> {
  const messages: Anthropic.MessageParam[] = [
    { role: "user", content: userMessage },
  ];

  while (true) {
    const response = await client.messages.create({
      model: "claude-opus-4-5",
      max_tokens: 4096,
      tools,
      messages,
    });

    // Append assistant response to history
    messages.push({ role: "assistant", content: response.content });

    // If Claude is done, return the text
    if (response.stop_reason === "end_turn") {
      const textBlock = response.content.find((b) => b.type === "text");
      return textBlock ? (textBlock as Anthropic.TextBlock).text : "";
    }

    // Handle tool use
    if (response.stop_reason === "tool_use") {
      const toolResults: Anthropic.ToolResultBlockParam[] = [];

      for (const block of response.content) {
        if (block.type === "tool_use") {
          console.log(`[Agent] Using tool: ${block.name}`);
          const result = executeTool(
            block.name,
            block.input as Record<string, string>
          );
          toolResults.push({
            type: "tool_result",
            tool_use_id: block.id,
            content: result,
          });
        }
      }

      // Append tool results and continue loop
      messages.push({ role: "user", content: toolResults });
    }
  }
}

// Usage
const result = await runAgent(
  "Check if there are any TypeScript files in the current directory " +
    "with syntax errors. Show me a summary."
);
console.log(result);
```

### Agent Safety Boundaries

```typescript
// Always implement limits on agent autonomy
const AGENT_LIMITS = {
  maxToolCalls: 50,        // Stop runaway loops
  maxTokensPerSession: 100_000,
  allowedBashCommands: [   // Allowlist for bash
    /^npm (test|run|install)/,
    /^git (status|diff|log)/,
    /^cat /,
    /^grep /,
  ],
  forbiddenPatterns: [     // Block destructive commands
    /rm -rf/,
    /sudo/,
    /dd if=/,
    /mkfs/,
  ],
};

function isBashAllowed(command: string): boolean {
  if (AGENT_LIMITS.forbiddenPatterns.some((p) => p.test(command))) {
    return false;
  }
  return AGENT_LIMITS.allowedBashCommands.some((p) => p.test(command));
}
```

For more, see [`docs/07-building-agents.md`](docs/07-building-agents.md).

---

## 2. MCP — Model Context Protocol Overview

### What Is MCP?

The Model Context Protocol (MCP) is an open standard that lets AI models connect to external data sources and tools through a consistent interface. Think of it as a **USB standard for AI tools** — write a server once, use it from any MCP-compatible client (Claude Code, Claude Desktop, your own apps).

### Architecture

```mermaid
graph LR
    A[Claude Code / Client] -- "JSON-RPC over stdio/SSE" --> B[MCP Server]
    B --> C[Database]
    B --> D[GitHub API]
    B --> E[File System]
    B --> F[Slack]
    B --> G[Custom Tool]
```

### MCP Server Capabilities

| Capability | What it provides |
|---|---|
| **Tools** | Functions Claude can call (read DB, send email, etc.) |
| **Resources** | Data Claude can read (files, records, configs) |
| **Prompts** | Reusable prompt templates with parameters |

### Configuring MCP in Claude Code

MCP servers are configured in `~/.claude/claude.json`:

```json
{
  "mcpServers": {
    "my-db-server": {
      "command": "node",
      "args": ["/path/to/my-mcp-server/dist/index.js"],
      "env": {
        "DATABASE_URL": "postgresql://localhost/mydb"
      }
    },
    "github": {
      "command": "npx",
      "args": ["-y", "@modelcontextprotocol/server-github"],
      "env": {
        "GITHUB_TOKEN": "ghp_..."
      }
    }
  }
}
```

### Using MCP Tools in Claude Code Sessions

Once configured, MCP tools appear automatically:

```
> Search GitHub for open issues labeled "bug" in the anthropics/claude-code repo
  and create a summary grouped by severity.
```

Claude uses the GitHub MCP tool automatically.

---

## 3. Writing Custom MCP Servers

### Anatomy of an MCP Server

```typescript
// src/index.ts — minimal MCP server
import { Server } from "@modelcontextprotocol/sdk/server/index.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import {
  CallToolRequestSchema,
  ListToolsRequestSchema,
} from "@modelcontextprotocol/sdk/types.js";

const server = new Server(
  { name: "my-custom-server", version: "1.0.0" },
  { capabilities: { tools: {} } }
);

// Declare available tools
server.setRequestHandler(ListToolsRequestSchema, async () => ({
  tools: [
    {
      name: "query_database",
      description: "Run a read-only SQL query against the app database",
      inputSchema: {
        type: "object",
        properties: {
          sql: {
            type: "string",
            description: "The SQL SELECT query to run",
          },
        },
        required: ["sql"],
      },
    },
  ],
}));

// Handle tool calls
server.setRequestHandler(CallToolRequestSchema, async (request) => {
  if (request.params.name === "query_database") {
    const { sql } = request.params.arguments as { sql: string };

    // Safety check: only allow SELECT
    if (!sql.trim().toUpperCase().startsWith("SELECT")) {
      return {
        content: [{ type: "text", text: "Error: Only SELECT queries allowed" }],
        isError: true,
      };
    }

    try {
      const results = await runQuery(sql);
      return {
        content: [
          {
            type: "text",
            text: JSON.stringify(results, null, 2),
          },
        ],
      };
    } catch (e: unknown) {
      const err = e as { message: string };
      return {
        content: [{ type: "text", text: `Query error: ${err.message}` }],
        isError: true,
      };
    }
  }

  throw new Error(`Unknown tool: ${request.params.name}`);
});

// Start the server
const transport = new StdioServerTransport();
await server.connect(transport);
```

### Complete Example: Jira MCP Server

```typescript
import { Server } from "@modelcontextprotocol/sdk/server/index.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import {
  CallToolRequestSchema,
  ListToolsRequestSchema,
} from "@modelcontextprotocol/sdk/types.js";

const JIRA_BASE_URL = process.env.JIRA_BASE_URL!;
const JIRA_TOKEN = process.env.JIRA_TOKEN!;
const JIRA_EMAIL = process.env.JIRA_EMAIL!;

const server = new Server(
  { name: "jira-server", version: "1.0.0" },
  { capabilities: { tools: {} } }
);

server.setRequestHandler(ListToolsRequestSchema, async () => ({
  tools: [
    {
      name: "get_issue",
      description: "Get details of a Jira issue by key",
      inputSchema: {
        type: "object",
        properties: {
          key: { type: "string", description: "e.g. PROJ-123" },
        },
        required: ["key"],
      },
    },
    {
      name: "search_issues",
      description: "Search Jira issues with JQL",
      inputSchema: {
        type: "object",
        properties: {
          jql: { type: "string", description: "JQL query string" },
          maxResults: { type: "number", description: "Max results (default 20)" },
        },
        required: ["jql"],
      },
    },
    {
      name: "add_comment",
      description: "Add a comment to a Jira issue",
      inputSchema: {
        type: "object",
        properties: {
          key: { type: "string" },
          comment: { type: "string" },
        },
        required: ["key", "comment"],
      },
    },
  ],
}));

const headers = {
  Authorization: `Basic ${Buffer.from(`${JIRA_EMAIL}:${JIRA_TOKEN}`).toString("base64")}`,
  "Content-Type": "application/json",
};

server.setRequestHandler(CallToolRequestSchema, async (request) => {
  const { name, arguments: args } = request.params;
  const a = args as Record<string, string | number>;

  switch (name) {
    case "get_issue": {
      const res = await fetch(
        `${JIRA_BASE_URL}/rest/api/3/issue/${a.key}`,
        { headers }
      );
      const data = await res.json();
      return { content: [{ type: "text", text: JSON.stringify(data, null, 2) }] };
    }

    case "search_issues": {
      const res = await fetch(
        `${JIRA_BASE_URL}/rest/api/3/search?jql=${encodeURIComponent(a.jql as string)}&maxResults=${a.maxResults ?? 20}`,
        { headers }
      );
      const data = await res.json();
      return { content: [{ type: "text", text: JSON.stringify(data, null, 2) }] };
    }

    case "add_comment": {
      const res = await fetch(
        `${JIRA_BASE_URL}/rest/api/3/issue/${a.key}/comment`,
        {
          method: "POST",
          headers,
          body: JSON.stringify({
            body: {
              type: "doc",
              version: 1,
              content: [
                { type: "paragraph", content: [{ type: "text", text: a.comment }] },
              ],
            },
          }),
        }
      );
      const data = await res.json();
      return { content: [{ type: "text", text: `Comment added: ${data.id}` }] };
    }
  }

  throw new Error(`Unknown tool: ${name}`);
});

const transport = new StdioServerTransport();
await server.connect(transport);
```

---

## 4. Hooks — PreToolUse, PostToolUse, Notification, Stop

### What Are Hooks?

Hooks are scripts that run at specific points in the Claude Code lifecycle. They let you:
- **Intercept and approve/reject** tool calls before execution
- **Log or audit** every action Claude takes
- **Send notifications** when long tasks complete
- **Transform** inputs and outputs

### Hook Configuration

Hooks live in `~/.claude/settings.json`:

```json
{
  "hooks": {
    "PreToolUse": [
      {
        "matcher": "Bash",
        "hooks": [
          {
            "type": "command",
            "command": "/usr/local/bin/approve-bash-hook"
          }
        ]
      }
    ],
    "PostToolUse": [
      {
        "matcher": ".*",
        "hooks": [
          {
            "type": "command",
            "command": "/usr/local/bin/audit-log-hook"
          }
        ]
      }
    ],
    "Notification": [
      {
        "hooks": [
          {
            "type": "command",
            "command": "/usr/local/bin/notify-hook"
          }
        ]
      }
    ],
    "Stop": [
      {
        "hooks": [
          {
            "type": "command",
            "command": "/usr/local/bin/task-complete-hook"
          }
        ]
      }
    ]
  }
}
```

### PreToolUse Hook

Receives JSON on stdin with the tool name and inputs. Exit code 0 = allow, non-zero = block.

```python
#!/usr/bin/env python3
# approve-bash-hook: blocks dangerous bash commands

import json
import sys
import re

data = json.load(sys.stdin)
tool_name = data.get("tool_name", "")
tool_input = data.get("tool_input", {})

if tool_name == "Bash":
    command = tool_input.get("command", "")
    
    DANGEROUS_PATTERNS = [
        r"rm\s+-rf\s+/",
        r"sudo\s+rm",
        r"mkfs",
        r"dd\s+if=.*of=/dev",
        r">\s*/etc/",
        r"curl.*\|\s*(bash|sh)",
    ]
    
    for pattern in DANGEROUS_PATTERNS:
        if re.search(pattern, command):
            # Write reason to stderr — shown to user
            print(f"BLOCKED: Command matches dangerous pattern: {pattern}", 
                  file=sys.stderr)
            sys.exit(1)  # Block the tool call

# Exit 0 to allow
sys.exit(0)
```

### PostToolUse Hook

Runs after a tool completes. Good for logging:

```python
#!/usr/bin/env python3
# audit-log-hook: logs all tool calls

import json
import sys
from datetime import datetime
import os

data = json.load(sys.stdin)

log_entry = {
    "timestamp": datetime.utcnow().isoformat(),
    "session_id": os.environ.get("CLAUDE_SESSION_ID", "unknown"),
    "tool_name": data.get("tool_name"),
    "tool_input": data.get("tool_input"),
    "exit_code": data.get("exit_code"),  # for Bash tools
}

log_file = os.path.expanduser("~/.claude/audit.log")
with open(log_file, "a") as f:
    f.write(json.dumps(log_entry) + "\n")

sys.exit(0)
```

### Notification Hook

Triggered when Claude wants to show a notification (e.g., task complete):

```bash
#!/usr/bin/env bash
# notify-hook: desktop notification on macOS

DATA=$(cat)
MESSAGE=$(echo "$DATA" | python3 -c "import sys, json; print(json.load(sys.stdin).get('message', 'Task update'))")

# macOS notification
osascript -e "display notification \"$MESSAGE\" with title \"Claude Code\""

# Or: send to Slack
# curl -X POST -H 'Content-type: application/json' \
#   --data "{\"text\":\"Claude: $MESSAGE\"}" \
#   "$SLACK_WEBHOOK_URL"

exit 0
```

### Stop Hook

Runs when Claude finishes a session. Use for cleanup, reporting, or alerts:

```python
#!/usr/bin/env python3
# task-complete-hook

import json
import sys
import os
import subprocess

data = json.load(sys.stdin)

# Send summary to Slack if session was long
total_tokens = data.get("total_tokens_used", 0)
if total_tokens > 50_000:
    msg = f"Long Claude session completed: {total_tokens:,} tokens used"
    webhook = os.environ.get("SLACK_WEBHOOK_URL")
    if webhook:
        subprocess.run(
            ["curl", "-s", "-X", "POST", "-H", "Content-type: application/json",
             "--data", json.dumps({"text": msg}), webhook]
        )

sys.exit(0)
```

---

## 5. Multi-Agent Orchestration

### The Orchestrator/Subagent Pattern

For complex tasks, use one Claude instance to orchestrate others:

```mermaid
graph TD
    U[User] --> O[Orchestrator Agent]
    O --> A[Subagent: Code Analysis]
    O --> B[Subagent: Test Writer]
    O --> C[Subagent: Documentation]
    A --> O
    B --> O
    C --> O
    O --> U
```

### Implementing Subagents

```typescript
import Anthropic from "@anthropic-ai/sdk";

const client = new Anthropic();

// Specialized subagent runner
async function runSubagent(
  systemPrompt: string,
  task: string,
  tools: Anthropic.Tool[] = []
): Promise<string> {
  const messages: Anthropic.MessageParam[] = [
    { role: "user", content: task },
  ];

  const response = await client.messages.create({
    model: "claude-sonnet-4-5",
    max_tokens: 8096,
    system: systemPrompt,
    tools,
    messages,
  });

  // Extract text result
  for (const block of response.content) {
    if (block.type === "text") return block.text;
  }
  return "";
}

// Orchestrator
async function orchestrate(userRequest: string): Promise<void> {
  console.log("Orchestrator: Planning task...");

  // Step 1: Orchestrator breaks down the task
  const plan = await runSubagent(
    "You are a senior engineering lead. Break complex tasks into parallel subtasks.",
    `Break this task into subtasks that can run in parallel: ${userRequest}
     Output as JSON: { "subtasks": [{ "id": string, "agent": string, "task": string }] }`
  );

  const { subtasks } = JSON.parse(plan);

  // Step 2: Run subagents in parallel
  const results = await Promise.all(
    subtasks.map(async (subtask: { id: string; agent: string; task: string }) => {
      const systemPrompts: Record<string, string> = {
        "code-analyzer": "You are an expert code reviewer. Analyze code quality and security.",
        "test-writer": "You are a testing expert. Write comprehensive tests.",
        "doc-writer": "You are a technical writer. Write clear, accurate documentation.",
      };

      const result = await runSubagent(
        systemPrompts[subtask.agent] || "You are a helpful assistant.",
        subtask.task
      );

      return { id: subtask.id, result };
    })
  );

  // Step 3: Orchestrator synthesizes results
  const synthesis = await runSubagent(
    "You are a senior engineer. Synthesize multiple reports into a coherent summary.",
    `Synthesize these subagent results into a final report:\n${JSON.stringify(results, null, 2)}`
  );

  console.log("Final Report:\n", synthesis);
}
```

### Parallel vs Sequential Agents

Use **parallel agents** when subtasks are independent:
- Analyzing different modules simultaneously
- Running tests for separate packages
- Generating documentation for different APIs

Use **sequential agents** when output depends on previous results:
- Analyze code → Generate tests based on analysis → Run tests
- Plan migration → Execute migration → Validate migration

### Agent Communication Patterns

```typescript
// Message passing between agents via a shared queue
interface AgentMessage {
  from: string;
  to: string;
  type: "task" | "result" | "error";
  payload: unknown;
  correlationId: string;
}

class AgentOrchestrator {
  private messageQueue: AgentMessage[] = [];
  private agents: Map<string, (msg: AgentMessage) => Promise<AgentMessage>>;

  constructor() {
    this.agents = new Map();
  }

  register(name: string, handler: (msg: AgentMessage) => Promise<AgentMessage>) {
    this.agents.set(name, handler);
  }

  async dispatch(message: AgentMessage): Promise<AgentMessage> {
    const handler = this.agents.get(message.to);
    if (!handler) throw new Error(`No agent registered: ${message.to}`);
    return handler(message);
  }
}
```

---

## 6. Prompt Caching Strategy

### Why Caching Matters

Claude's API supports prompt caching: if the same content appears at the beginning of a prompt, Anthropic caches it and charges ~90% less for those tokens. For long-running systems, this is critical for cost control.

### What to Cache

```
High value to cache (large + reused):
- System prompts
- CLAUDE.md contents
- Large reference documents
- Codebase context loaded at session start

Low value to cache (small or changes every call):
- User messages
- Tool results
- Dynamic data
```

### Implementing Cache-Friendly Prompts

```typescript
import Anthropic from "@anthropic-ai/sdk";

const client = new Anthropic();

// Load your static context once
const claudeMdContent = fs.readFileSync("CLAUDE.md", "utf8");
const typeDefinitions = fs.readFileSync("src/types/index.ts", "utf8");

// Structure messages to maximize cache hits
// CRITICAL: Cached content must be at the BEGINNING of the prompt
const response = await client.messages.create({
  model: "claude-opus-4-5",
  max_tokens: 4096,
  system: [
    {
      type: "text",
      text: claudeMdContent + "\n\n" + typeDefinitions,
      // Mark for caching — must be >1024 tokens to be eligible
      cache_control: { type: "ephemeral" },
    },
    {
      type: "text",
      // Dynamic per-request instructions go AFTER the cached block
      text: "You are helping with the current coding task.",
    },
  ],
  messages: [
    {
      role: "user",
      content: userMessage, // changes each call
    },
  ],
});
```

### Cache Lifetime

- Cache entries persist for approximately 5 minutes of inactivity
- Designed for repeated calls within the same session or batch
- For sessions that run longer, structure prompts so the static prefix is re-sent (triggering cache hit)

### Measuring Cache Effectiveness

```typescript
const response = await client.messages.create({ /* ... */ });

const usage = response.usage;
console.log({
  input_tokens: usage.input_tokens,
  cache_creation_input_tokens: usage.cache_creation_input_tokens,
  cache_read_input_tokens: usage.cache_read_input_tokens,
  // Savings = cache_read_input_tokens * 0.9 * price_per_token
});
```

---

## 7. Memory Systems

### The Problem with Stateless LLMs

By default, every API call is stateless — Claude doesn't remember previous sessions. For agents that need to learn and improve over time, you must implement memory explicitly.

### Three Types of Memory

```
┌─────────────────────────────────────────────────────┐
│ Memory Type    │ What it stores      │ Duration      │
├─────────────────────────────────────────────────────┤
│ In-context     │ Current conversation│ This session  │
│ External (DB)  │ Facts, preferences  │ Permanent     │
│ File-based     │ CLAUDE.md, notes    │ Until deleted │
└─────────────────────────────────────────────────────┘
```

### File-Based Memory (CLAUDE.md Pattern)

```markdown
# Project Memory

## Decisions Made
- 2024-01-15: Chose PostgreSQL over MongoDB for ACID compliance
- 2024-01-20: Decided to use Zod for runtime validation (not io-ts)
- 2024-02-01: Migrated from REST to tRPC for the internal API

## Known Issues
- Payment webhook handler has a race condition (ticket: PROJ-456)
- The user search is O(n) — needs indexing before scaling

## Team Preferences
- Alice: prefers functional style, avoid OOP
- Bob: owns the deployment pipeline, cc on all infra changes
```

### Database Memory System

```typescript
import Database from "better-sqlite3";

interface MemoryEntry {
  id: string;
  type: "fact" | "preference" | "decision" | "error";
  content: string;
  project: string;
  createdAt: string;
  embedding?: number[];
}

class AgentMemory {
  private db: Database.Database;

  constructor(dbPath: string) {
    this.db = new Database(dbPath);
    this.db.exec(`
      CREATE TABLE IF NOT EXISTS memories (
        id TEXT PRIMARY KEY,
        type TEXT NOT NULL,
        content TEXT NOT NULL,
        project TEXT NOT NULL,
        created_at TEXT NOT NULL
      )
    `);
  }

  store(entry: Omit<MemoryEntry, "id" | "createdAt">): void {
    const id = crypto.randomUUID();
    this.db
      .prepare(
        `INSERT INTO memories (id, type, content, project, created_at) 
         VALUES (?, ?, ?, ?, ?)`
      )
      .run(id, entry.type, entry.content, entry.project, new Date().toISOString());
  }

  // Simple keyword search (use vector search for production)
  recall(project: string, query: string, limit = 10): MemoryEntry[] {
    return this.db
      .prepare(
        `SELECT * FROM memories 
         WHERE project = ? AND content LIKE ? 
         ORDER BY created_at DESC LIMIT ?`
      )
      .all(project, `%${query}%`, limit) as MemoryEntry[];
  }

  // Load relevant memories into context
  buildMemoryContext(project: string, task: string): string {
    const memories = this.recall(project, task, 5);
    if (memories.length === 0) return "";

    return [
      "## Relevant Project Memory",
      ...memories.map((m) => `- [${m.type}] ${m.content}`),
    ].join("\n");
  }
}
```

---

## 8. RAG Integration

### RAG for Codebase-Aware Agents

Retrieval-Augmented Generation lets your agent query a vector database of embeddings to retrieve relevant code snippets, documentation, or previous solutions.

```mermaid
graph LR
    A[User Task] --> B[Embed Task]
    B --> C[Vector Search]
    C --> D[Retrieve Relevant Chunks]
    D --> E[Inject into Context]
    E --> F[Claude API Call]
    F --> G[Response]
```

### Setting Up a Code Index

```typescript
import Anthropic from "@anthropic-ai/sdk";
import * as fs from "fs";
import * as path from "path";

const client = new Anthropic();

interface CodeChunk {
  file: string;
  startLine: number;
  endLine: number;
  content: string;
  embedding?: number[];
}

// Split a file into semantic chunks
function chunkFile(filePath: string, chunkSize = 50): CodeChunk[] {
  const content = fs.readFileSync(filePath, "utf8");
  const lines = content.split("\n");
  const chunks: CodeChunk[] = [];

  for (let i = 0; i < lines.length; i += chunkSize) {
    chunks.push({
      file: filePath,
      startLine: i + 1,
      endLine: Math.min(i + chunkSize, lines.length),
      content: lines.slice(i, i + chunkSize).join("\n"),
    });
  }

  return chunks;
}

// Generate embeddings for chunks
async function embedChunks(chunks: CodeChunk[]): Promise<CodeChunk[]> {
  return Promise.all(
    chunks.map(async (chunk) => {
      // Use your embedding model here (e.g., OpenAI, Voyage, etc.)
      // Anthropic doesn't provide embeddings directly — use a compatible service
      const embedding = await getEmbedding(chunk.content);
      return { ...chunk, embedding };
    })
  );
}

// Cosine similarity search
function cosineSimilarity(a: number[], b: number[]): number {
  const dot = a.reduce((sum, val, i) => sum + val * b[i], 0);
  const magA = Math.sqrt(a.reduce((sum, val) => sum + val * val, 0));
  const magB = Math.sqrt(b.reduce((sum, val) => sum + val * val, 0));
  return dot / (magA * magB);
}

async function searchCodebase(
  query: string,
  indexedChunks: CodeChunk[],
  topK = 5
): Promise<CodeChunk[]> {
  const queryEmbedding = await getEmbedding(query);

  return indexedChunks
    .filter((c) => c.embedding)
    .map((chunk) => ({
      chunk,
      score: cosineSimilarity(queryEmbedding, chunk.embedding!),
    }))
    .sort((a, b) => b.score - a.score)
    .slice(0, topK)
    .map((r) => r.chunk);
}

// Use RAG in an agent
async function ragAgent(userTask: string, codeIndex: CodeChunk[]) {
  // Retrieve relevant code
  const relevantChunks = await searchCodebase(userTask, codeIndex);
  
  const contextBlock = relevantChunks
    .map((c) => `// ${c.file} (lines ${c.startLine}-${c.endLine})\n${c.content}`)
    .join("\n\n---\n\n");

  const response = await client.messages.create({
    model: "claude-opus-4-5",
    max_tokens: 4096,
    system: "You are a coding assistant with access to the project codebase.",
    messages: [
      {
        role: "user",
        content: `## Relevant code from the codebase:\n\n${contextBlock}\n\n## Task:\n${userTask}`,
      },
    ],
  });

  return response.content[0].type === "text" ? response.content[0].text : "";
}
```

---

## 9. Claude for DevOps Automation

### Intelligent Log Analysis

```bash
#!/usr/bin/env bash
# analyze-logs: pipe production logs through Claude for analysis

LOG_FILE="${1:-/var/log/app/error.log}"
LINES="${2:-500}"

tail -n "$LINES" "$LOG_FILE" | claude --print "
Analyze these application logs. Provide:

1. **Error Summary**: Count and categorize unique error types
2. **Anomalies**: Any unusual patterns or spikes
3. **Root Cause Hypotheses**: For the top 3 error types, what's the likely cause?
4. **Recommended Actions**: Prioritized action items
5. **Severity**: Overall system health: healthy / degraded / critical

Format as markdown."
```

### Automated Incident Response

```python
#!/usr/bin/env python3
# incident-responder.py

import os
import sys
import json
import subprocess
import anthropic

client = anthropic.Anthropic()

def get_system_state() -> dict:
    """Gather system context for the incident."""
    return {
        "recent_errors": subprocess.run(
            ["tail", "-n", "100", "/var/log/app/error.log"],
            capture_output=True, text=True
        ).stdout,
        "process_list": subprocess.run(
            ["ps", "aux"], capture_output=True, text=True
        ).stdout,
        "disk_usage": subprocess.run(
            ["df", "-h"], capture_output=True, text=True
        ).stdout,
        "memory_usage": subprocess.run(
            ["free", "-h"], capture_output=True, text=True
        ).stdout,
    }

def run_incident_agent(alert: str) -> str:
    state = get_system_state()
    
    context = f"""
Alert: {alert}

System State:
{json.dumps(state, indent=2)}
"""
    
    response = client.messages.create(
        model="claude-opus-4-5",
        max_tokens=4096,
        system="""You are an incident response engineer. 
        Analyze the alert and system state.
        Provide: 1) Root cause hypothesis 2) Immediate remediation steps 
        3) Investigation commands to run 4) Escalation criteria.""",
        messages=[{"role": "user", "content": context}]
    )
    
    return response.content[0].text

if __name__ == "__main__":
    alert = sys.argv[1] if len(sys.argv) > 1 else "Unknown alert"
    print(run_incident_agent(alert))
```

---

## 10. Advanced CLAUDE.md Patterns for Large Teams

### Role-Based CLAUDE.md

```markdown
# Platform Engineering Team — Claude Code Instructions

## Team Context
This is a large engineering organization with 5 squads, 40+ engineers.
Always consider: who owns what, and who needs to be informed.

## Ownership Map
- `packages/api/**` → Backend Squad (lead: @alice)
- `packages/web/**` → Frontend Squad (lead: @bob)
- `infrastructure/**` → Platform Squad (lead: @carlos) — REQUIRES review
- `packages/shared/**` → Shared ownership — discuss before changing

## Change Categories

### Autonomous (Claude can proceed without flagging)
- Bug fixes in owned packages with existing tests
- Adding new unit tests
- Documentation updates
- Dependency updates (patch versions only)

### Flag for Review (add TODO comment, don't implement)
- New external service integrations
- Changes to authentication or authorization logic
- Database schema changes
- Any change to `packages/shared/`

### Hard Stop (explain, do not attempt)
- Changes to `infrastructure/` without explicit instruction
- Removing or changing public API endpoints
- Modifying database migrations that have been applied

## Architecture Constraints
- All new features must have a corresponding ADR in `docs/adr/`
- No new `any` types in TypeScript — use `unknown` and narrow
- All external HTTP calls must go through `src/http-client.ts`
- Never add direct database access in route handlers — use services

## Communication
When completing multi-package changes, summarize:
1. What changed and why
2. Which teams need to review which parts
3. What tests were added/modified
```

### Environment-Specific Instructions

```markdown
## Environment Rules

When working with code that touches environments:

### Development (safe)
- All operations permitted
- Use `DATABASE_URL` from `.env.local`
- Can reset/seed databases freely

### Staging (caution)
- Never delete data without explicit confirmation
- Database changes require migration scripts
- Notify in #staging-channel before running migrations

### Production (restricted)
- Read-only operations only, unless explicitly instructed
- Any data mutation requires: written justification + confirmation
- Always prefer reversible operations
- Have a rollback plan documented before proceeding
```

---

## 11. Measuring and Evaluating Claude Performance

### What to Measure

1. **Task completion rate** — Did Claude successfully complete the requested task?
2. **Code correctness** — Do tests pass? Does it type-check?
3. **Code quality** — Does it follow conventions? Is it readable?
4. **Efficiency** — Token cost per task, time to complete
5. **Regression rate** — How often does Claude's change break existing tests?

### Building an Evaluation Harness

```typescript
interface EvalCase {
  id: string;
  description: string;
  prompt: string;
  expectedBehavior: string;
  validateFn: (output: string) => Promise<{ passed: boolean; reason: string }>;
}

interface EvalResult {
  caseId: string;
  passed: boolean;
  reason: string;
  tokensUsed: number;
  durationMs: number;
}

async function runEval(cases: EvalCase[]): Promise<EvalResult[]> {
  const results: EvalResult[] = [];

  for (const evalCase of cases) {
    const start = Date.now();
    
    const response = await client.messages.create({
      model: "claude-opus-4-5",
      max_tokens: 4096,
      messages: [{ role: "user", content: evalCase.prompt }],
    });

    const output = response.content
      .filter((b) => b.type === "text")
      .map((b) => (b as Anthropic.TextBlock).text)
      .join("\n");

    const validation = await evalCase.validateFn(output);

    results.push({
      caseId: evalCase.id,
      passed: validation.passed,
      reason: validation.reason,
      tokensUsed: response.usage.input_tokens + response.usage.output_tokens,
      durationMs: Date.now() - start,
    });
  }

  return results;
}

// Example eval cases
const evalCases: EvalCase[] = [
  {
    id: "type-safety-1",
    description: "Claude should not introduce `any` types",
    prompt: "Write a function that parses JSON safely in TypeScript",
    expectedBehavior: "No use of `any` type",
    validateFn: async (output) => ({
      passed: !output.includes(": any"),
      reason: output.includes(": any") ? "Used `any` type" : "Type-safe",
    }),
  },
  {
    id: "test-coverage-1",
    description: "Claude should write tests for new functions",
    prompt: "Add a validateEmail function and tests for it",
    expectedBehavior: "Both the function and tests are present",
    validateFn: async (output) => ({
      passed: output.includes("test(") || output.includes("it("),
      reason: output.includes("test(") ? "Tests included" : "No tests found",
    }),
  },
];
```

### Tracking Performance Over Time

```python
import json
import sqlite3
from datetime import datetime

def log_eval_run(db_path: str, model: str, results: list[dict]):
    conn = sqlite3.connect(db_path)
    conn.execute("""
        CREATE TABLE IF NOT EXISTS eval_runs (
            id INTEGER PRIMARY KEY,
            run_date TEXT,
            model TEXT,
            pass_rate REAL,
            avg_tokens REAL,
            results_json TEXT
        )
    """)
    
    pass_rate = sum(1 for r in results if r["passed"]) / len(results)
    avg_tokens = sum(r["tokensUsed"] for r in results) / len(results)
    
    conn.execute(
        "INSERT INTO eval_runs VALUES (NULL, ?, ?, ?, ?, ?)",
        (datetime.utcnow().isoformat(), model, pass_rate, avg_tokens, json.dumps(results))
    )
    conn.commit()
    print(f"Eval: {pass_rate:.0%} pass rate, {avg_tokens:.0f} avg tokens")
```

---

## 12. Key Takeaways

- **Agents are loops**, not single calls — implement the tool-use loop explicitly
- **MCP is the plugin system for Claude** — write a server once, use it everywhere
- **Hooks give you governance** — audit, block, and notify at every tool call
- **Multi-agent orchestration** separates concerns and enables parallelism
- **Prompt caching** can reduce costs by ~90% for repeated context — structure prompts with static content first
- **Memory is explicit** — you must build it; Claude doesn't remember between API calls
- **RAG enables codebase-aware agents** without loading everything into context
- **Evaluate systematically** — instrument your agents, track pass rates, measure token costs
- **CLAUDE.md at scale** needs ownership maps, environment rules, and change categories

---

## 13. Exercises

### Exercise 1: Agent with Tools
Build the TypeScript agent from Section 1. Add a `write_file` tool. Test it with: "Create a file called hello.ts that exports a function printing 'Hello, World!'"

### Exercise 2: Custom MCP Server
Build an MCP server for a service you use daily (e.g., your todo app, a local database, a REST API). Register it in `~/.claude/claude.json` and test it from Claude Code.

### Exercise 3: Audit Hook
Implement the PostToolUse audit hook. Run a Claude Code session, then inspect the audit log. What surprised you about what was logged?

### Exercise 4: Two-Agent Pipeline
Build a two-agent pipeline: Agent 1 analyzes a TypeScript file and produces a structured report. Agent 2 takes that report and writes tests. Verify that Agent 2's tests are better than if you asked one agent to do both.

### Exercise 5: Prompt Cache Measurement
Build a script that makes the same API call 5 times and logs `cache_read_input_tokens` each time. Observe when the cache kicks in and calculate the cost savings.

### Exercise 6: Evaluation Suite
Write 5 eval cases for a specific task you use Claude for regularly. Run them, fix any failures, and establish a baseline pass rate. Track it weekly.

---

## Next Steps

- Read [`EXPERT_GUIDE.md`](EXPERT_GUIDE.md) for production systems and enterprise patterns
- Study [`docs/07-building-agents.md`](docs/07-building-agents.md) for deep SDK coverage
- Explore [`examples/agent/`](examples/agent/) for working code
- Review [`docs/09-prompt-engineering.md`](docs/09-prompt-engineering.md) for advanced prompting

---

*Part of the [Claude Mastery](CLAUDE_MASTERY.md) learning series.*

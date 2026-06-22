# n8n — Model Context Protocol (MCP)

## What Is MCP

Model Context Protocol (MCP) is an open standard created by Anthropic that defines how AI models (LLMs) connect to external tools and data sources. Instead of each AI app building its own custom integrations, MCP provides a universal protocol — a "USB standard" for AI tool use.

```
┌────────────────────────────────────────────────────────────┐
│                  MCP Architecture                            │
│                                                              │
│  ┌──────────────────┐         ┌────────────────────────┐  │
│  │    MCP Client     │         │      MCP Server         │  │
│  │   (AI / n8n)      │◀───────▶│   (your tools/data)    │  │
│  │                   │ protocol│                         │  │
│  │  Sends requests:  │         │  Exposes:               │  │
│  │  • list_tools     │         │  • Tools (functions)    │  │
│  │  • call_tool      │         │  • Resources (data)     │  │
│  │  • list_resources │         │  • Prompts              │  │
│  └──────────────────┘         └────────────────────────┘  │
│                                                              │
│  Transport: stdio (local) or SSE/HTTP (remote)              │
└────────────────────────────────────────────────────────────┘
```

**Why it matters for n8n:** n8n can act as both an MCP client (call tools on MCP servers) and an MCP server (expose workflow tools to AI agents like Claude Desktop or custom clients).

---

## 1. MCP Concepts

### Tools

A tool is a function an AI model can call. Tools have:
- A name (e.g., `get_weather`)
- A description (what it does, in natural language)
- Input schema (JSON Schema for parameters)
- Execution logic (what actually runs)

```json
{
  "name": "search_orders",
  "description": "Search customer orders by email or order ID",
  "inputSchema": {
    "type": "object",
    "properties": {
      "query": { "type": "string", "description": "Email or order ID" },
      "status": {
        "type": "string",
        "enum": ["all", "pending", "shipped", "delivered"],
        "default": "all"
      }
    },
    "required": ["query"]
  }
}
```

### Resources

Resources are data sources the AI can read — think of them like files or database views that the AI can browse without calling a tool function.

### Prompts

Pre-defined prompt templates stored on the MCP server that the AI client can list and use.

---

## 2. Using n8n as an MCP Client

n8n can connect to an MCP server and let your AI Agent call the tools it exposes.

### MCP Client Node Setup

1. Add an **MCP Client** node to your workflow
2. Configure the connection:

```
MCP Client Node:
  Connection Type: SSE (for remote servers) or Stdio (for local)

  SSE Configuration:
    URL: https://your-mcp-server.com/sse
    Authentication: Bearer Token
    Token: your_mcp_token

  Or Stdio Configuration:
    Command: npx -y @modelcontextprotocol/server-filesystem /path/to/dir
```

### Available Operations

```
Operation: List Tools     → see what tools the MCP server exposes
Operation: Call Tool      → execute a specific tool
Operation: List Resources → see available data sources
Operation: Read Resource  → read a specific resource
```

### Using MCP Tools in AI Agent

The most powerful pattern: attach an MCP client as a tool source for your AI Agent node.

```
AI Agent Node
  LLM: Claude or GPT
  System: "You help users with their orders..."
  Tools:
    ├── [MCP Client] → connected to order management MCP server
    ├── [MCP Client] → connected to inventory MCP server
    └── [Calculator] → built-in n8n tool
```

The AI agent automatically discovers available tools from the MCP server and calls them as needed.

---

## 3. Using n8n as an MCP Server

n8n can expose your workflows as MCP tools that external AI systems can call.

### Trigger: MCP Server Trigger

Add an **MCP Server Trigger** node to expose a workflow as an MCP tool:

```
MCP Server Trigger:
  Tool Name: send_slack_message
  Tool Description: "Send a message to a Slack channel. Use this when
                     the user wants to notify the team."
  Input Schema:
    channel (string, required): "The Slack channel name, e.g. #alerts"
    message (string, required): "The message text to send"
    urgent (boolean, optional): "Whether to @here the channel"
```

When an MCP client (like Claude Desktop) calls `send_slack_message`, this n8n workflow executes. The rest of the workflow does the actual work (calls Slack API).

### Full Example: CRM Tool Server

Create an n8n workflow for each CRM operation you want to expose:

**Workflow 1: search_contacts**
```
MCP Server Trigger
  Tool: search_contacts
  Schema: { query: string, limit: integer }
    │
    ▼
HTTP Request: GET your_crm.com/contacts?q={{ $json.query }}&limit={{ $json.limit }}
    │
    ▼
Return formatted results
```

**Workflow 2: create_contact**
```
MCP Server Trigger
  Tool: create_contact
  Schema: { name: string, email: string, company: string }
    │
    ▼
HTTP Request: POST your_crm.com/contacts
    │
    ▼
Return new contact ID
```

These workflows together form an MCP server that Claude Desktop (or any MCP client) can use to operate your CRM using natural language.

---

## 4. Setting Up MCP with Claude Desktop

Claude Desktop can connect to local MCP servers running via stdio.

### Configure Claude Desktop

Edit `~/Library/Application Support/Claude/claude_desktop_config.json`:

```json
{
  "mcpServers": {
    "n8n-tools": {
      "command": "node",
      "args": ["/path/to/your/mcp-bridge.js"],
      "env": {
        "N8N_BASE_URL": "https://your-n8n.com",
        "N8N_API_KEY": "your_api_key"
      }
    },
    "filesystem": {
      "command": "npx",
      "args": ["-y", "@modelcontextprotocol/server-filesystem", "/Users/you/Documents"]
    }
  }
}
```

### n8n MCP Bridge Script

This script bridges stdio (what Claude Desktop expects) to n8n's webhook endpoints:

```javascript
// mcp-bridge.js — translates MCP stdio protocol to n8n API calls
const readline = require('readline');

const rl = readline.createInterface({ input: process.stdin });
const N8N_BASE = process.env.N8N_BASE_URL;
const API_KEY = process.env.N8N_API_KEY;

// Define available tools (mirrors your n8n workflows)
const tools = [
  {
    name: "search_orders",
    description: "Search customer orders",
    inputSchema: {
      type: "object",
      properties: {
        query: { type: "string" }
      },
      required: ["query"]
    }
  }
];

rl.on('line', async (line) => {
  const request = JSON.parse(line);

  if (request.method === 'tools/list') {
    console.log(JSON.stringify({
      jsonrpc: "2.0",
      id: request.id,
      result: { tools }
    }));
  }

  if (request.method === 'tools/call') {
    const { name, arguments: args } = request.params;

    // Call the corresponding n8n webhook
    const response = await fetch(`${N8N_BASE}/webhook/${name}`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-API-Key': API_KEY
      },
      body: JSON.stringify(args)
    });

    const result = await response.json();

    console.log(JSON.stringify({
      jsonrpc: "2.0",
      id: request.id,
      result: {
        content: [{ type: "text", text: JSON.stringify(result, null, 2) }]
      }
    }));
  }
});
```

---

## 5. Built-in MCP Servers

Use community-maintained MCP servers without building your own:

```bash
# File system access
npx -y @modelcontextprotocol/server-filesystem /path/to/dir

# GitHub access
npx -y @modelcontextprotocol/server-github
# (requires GITHUB_PERSONAL_ACCESS_TOKEN env var)

# Postgres database
npx -y @modelcontextprotocol/server-postgres postgresql://user:pass@localhost/db

# Slack
npx -y @modelcontextprotocol/server-slack
# (requires SLACK_BOT_TOKEN env var)

# Brave Search
npx -y @modelcontextprotocol/server-brave-search
# (requires BRAVE_API_KEY env var)
```

These can be used directly with Claude Desktop or as tools in an n8n AI Agent via the MCP Client node.

---

## 6. MCP Tool Calling Flow

When an AI agent uses MCP, this is what happens:

```
1. User sends message to AI Agent
         │
         ▼
2. LLM decides it needs tool "search_orders"
         │
         ▼
3. LLM generates tool call:
   { "tool": "search_orders", "args": { "query": "john@example.com" } }
         │
         ▼
4. n8n's AI Agent node sees the tool call
         │
         ▼
5. n8n sends the call to the MCP client node
         │
         ▼
6. MCP client calls the MCP server with the request
         │
         ▼
7. MCP server (n8n workflow or external) executes
         │
         ▼
8. Result returned to MCP client → AI Agent → LLM
         │
         ▼
9. LLM incorporates result and generates final response
```

---

## 7. Practical Example: AI-Powered Help Desk

Build a complete help desk agent with MCP tools:

**MCP Tools exposed by n8n:**

```
Tool: get_ticket_history
  Input: { email: string }
  Action: Query Zendesk API for all tickets by customer email

Tool: get_product_docs
  Input: { query: string }
  Action: Vector search your documentation

Tool: create_ticket
  Input: { email, subject, description, priority }
  Action: Create ticket in Zendesk + notify Slack

Tool: check_account_status
  Input: { email: string }
  Action: Check subscription status from Stripe
```

**Agent Workflow:**
```
Chat Trigger (website widget)
      │
      ▼
AI Agent
  System: "You are a support agent with access to tools.
           Always check ticket history and account status
           before responding. Create tickets for unresolved issues."
  Model: Claude claude-opus-4-5
  Tools: [all MCP tools above via MCP Client node]
      │
      ▼
Respond to Chat
```

---

## Common Mistakes

**Mistake 1: Tool descriptions are vague**
The LLM decides which tool to call based on the description. "Get data" is unhelpful. "Retrieve customer order history by email address — returns orders from the past 12 months" is clear.

**Mistake 2: Not limiting tool scope**
Giving an agent too many tools causes confusion. Start with 3-5 focused tools, add more as needed.

**Mistake 3: No authentication on MCP server endpoints**
Anyone who discovers your n8n webhook URL can call your tools. Add authentication.

**Mistake 4: Expecting the LLM to format output for you**
Don't rely on the LLM to format tool outputs — format them in your n8n workflow before returning. Clean, structured JSON is easier for the LLM to reason about.

---

## Best Practices

1. **Write tool descriptions as you would for a junior developer** — be specific about what the tool does, when to use it, and what it returns.
2. **Keep tool outputs small** — LLMs have context limits. Return only what's needed, not entire database records.
3. **Add tool logging** — log every tool call (tool name, inputs, outputs, duration) for debugging and cost tracking.
4. **Version your MCP server** — when you change a tool's interface, bump the version to avoid breaking existing clients.
5. **Test tools independently** — test each n8n workflow/tool in isolation before connecting to an AI agent.

---

## Further Reading

- [MCP Specification](https://modelcontextprotocol.io/specification)
- [Anthropic MCP Introduction](https://www.anthropic.com/news/model-context-protocol)
- [n8n MCP Client node docs](https://docs.n8n.io/integrations/builtin/core-nodes/n8n-nodes-langchain.mcpclient/)
- [MCP Server directory](https://github.com/modelcontextprotocol/servers)
- [n8n AI Agent node](https://docs.n8n.io/integrations/builtin/cluster-nodes/root-nodes/n8n-nodes-langchain.agent/)

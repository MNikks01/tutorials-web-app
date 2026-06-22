# Tool Calling

## How LLMs Call Tools

Tool calling (also called function calling) is the mechanism by which an LLM requests your code to execute a specific function. The LLM doesn't run code itself — it generates a structured request, your application runs the function, and the result goes back to the LLM as context.

```
Tool Calling Flow:
┌──────────────────────────────────────────────────────────────┐
│                                                              │
│  1. You send: messages + tool definitions                    │
│  ┌────────────────────────────────────────────────────┐     │
│  │ messages: [{role: "user", content: "What's the     │     │
│  │            weather in Tokyo?"}]                     │     │
│  │ tools: [{name: "get_weather", description: "...",  │     │
│  │          parameters: {...}}]                        │     │
│  └────────────────────────────────────────────────────┘     │
│                          │                                   │
│                          ▼                                   │
│  2. LLM responds: tool_use (not text)                        │
│  ┌────────────────────────────────────────────────────┐     │
│  │ {type: "tool_use", name: "get_weather",            │     │
│  │  input: {city: "Tokyo", units: "celsius"}}         │     │
│  └────────────────────────────────────────────────────┘     │
│                          │                                   │
│                          ▼                                   │
│  3. You execute: actually call the weather API               │
│  ┌────────────────────────────────────────────────────┐     │
│  │ const weather = await fetchWeather("Tokyo");       │     │
│  │ // {temp: 22, condition: "Sunny", humidity: 65}    │     │
│  └────────────────────────────────────────────────────┘     │
│                          │                                   │
│                          ▼                                   │
│  4. You send: tool result back to LLM                        │
│  ┌────────────────────────────────────────────────────┐     │
│  │ {role: "tool", tool_use_id: "...",                 │     │
│  │  content: "{temp: 22, condition: 'Sunny'}"}        │     │
│  └────────────────────────────────────────────────────┘     │
│                          │                                   │
│                          ▼                                   │
│  5. LLM responds: natural language answer                    │
│  "The current weather in Tokyo is 22°C and sunny."           │
└──────────────────────────────────────────────────────────────┘
```

This is fundamentally different from just asking the LLM to "write code to get the weather." The tool calling mechanism:
- Returns structured data the LLM can reason about
- Keeps the actual execution in your controlled environment
- Allows the LLM to chain multiple tool calls
- Provides full visibility into what the LLM decided to do and why

---

## Tool Definition: The JSON Schema Contract

A tool definition is a JSON Schema that describes exactly what the tool does and what it accepts. Getting this right is the most important thing in tool calling.

### Anatomy of a Tool Definition

```javascript
// OpenAI format
{
  "type": "function",
  "function": {
    "name": "search_products",          // Snake_case, no spaces
    "description": "Search the product catalog for items matching the query. Returns up to 20 matching products with names, prices, and IDs. Use this when the user asks about what products are available or wants to find something specific.",
    "parameters": {
      "type": "object",
      "properties": {
        "query": {
          "type": "string",
          "description": "Search query. Can be a product name, category, or descriptive phrase."
        },
        "category": {
          "type": "string",
          "description": "Optional: filter by category. Available categories: electronics, clothing, books, home",
          "enum": ["electronics", "clothing", "books", "home"]
        },
        "max_price": {
          "type": "number",
          "description": "Optional: maximum price in USD. Only return products at or below this price."
        },
        "in_stock_only": {
          "type": "boolean",
          "description": "If true, only return products currently in stock. Default: false",
          "default": false
        }
      },
      "required": ["query"]
    }
  }
}
```

```javascript
// Anthropic (Claude) format — slightly different but same concepts
{
  "name": "search_products",
  "description": "Search the product catalog...",
  "input_schema": {   // Note: input_schema instead of parameters
    "type": "object",
    "properties": { /* same as above */ },
    "required": ["query"]
  }
}
```

### Writing Good Tool Descriptions

The description is what the LLM reads to decide whether and how to use your tool. Bad descriptions = wrong tool calls.

```javascript
// BAD descriptions:
{ "name": "db_query", "description": "Query the database" }
// → LLM doesn't know what's in the database or when to use it

{ "name": "send_email", "description": "Sends an email" }
// → No guidance on when to send vs when NOT to send

// GOOD descriptions:
{
  "name": "db_query",
  "description": "Execute a read-only SQL query against the customer database. Returns rows as JSON. Tables available: customers (id, name, email, plan), orders (id, customer_id, amount, status, created_at), products (id, name, price, category). Use this to look up customer information, order history, or product details. Do NOT use for write operations — use update_customer or create_order instead."
}

{
  "name": "send_email",
  "description": "Send an email to a customer. ONLY use this after explicitly confirming the content with the user. Never send an email that wasn't explicitly approved. Sends from support@company.com. The to, subject, and body are all required."
}
```

**Description writing checklist:**
- What does it return?
- When should you use it vs not use it?
- Are there related tools that do similar things?
- What are the constraints or side effects?
- What happens if the call fails?

---

## Implementation: OpenAI Tool Calling

```javascript
import OpenAI from 'openai';

const client = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });

// Define available tools
const tools = [
  {
    type: 'function',
    function: {
      name: 'get_weather',
      description: 'Get current weather for a city. Returns temperature (Celsius), condition, and humidity.',
      parameters: {
        type: 'object',
        properties: {
          city: {
            type: 'string',
            description: 'City name, optionally with country code (e.g., "London, UK")'
          }
        },
        required: ['city']
      }
    }
  },
  {
    type: 'function',
    function: {
      name: 'get_forecast',
      description: 'Get weather forecast for the next N days for a city.',
      parameters: {
        type: 'object',
        properties: {
          city: { type: 'string', description: 'City name' },
          days: {
            type: 'integer',
            description: 'Number of days to forecast (1-7)',
            minimum: 1,
            maximum: 7
          }
        },
        required: ['city', 'days']
      }
    }
  }
];

// Tool executor — maps tool names to actual functions
async function executeTool(toolName, toolArgs) {
  switch (toolName) {
    case 'get_weather':
      return await fetchCurrentWeather(toolArgs.city);
    case 'get_forecast':
      return await fetchForecast(toolArgs.city, toolArgs.days);
    default:
      throw new Error(`Unknown tool: ${toolName}`);
  }
}

// The main agentic loop
async function runAgent(userMessage) {
  const messages = [
    { role: 'user', content: userMessage }
  ];

  // Loop until the model returns a final text response (no more tool calls)
  while (true) {
    const response = await client.chat.completions.create({
      model: 'gpt-4o',
      messages: messages,
      tools: tools,
      tool_choice: 'auto'  // Let model decide when to use tools
    });

    const message = response.choices[0].message;
    messages.push(message); // Add assistant's response to history

    // Check if the model wants to call tools
    if (message.tool_calls && message.tool_calls.length > 0) {
      // Execute all tool calls (could be multiple in one response)
      for (const toolCall of message.tool_calls) {
        console.log(`Calling tool: ${toolCall.function.name}`);
        console.log(`Arguments: ${toolCall.function.arguments}`);

        let result;
        try {
          const args = JSON.parse(toolCall.function.arguments);
          result = await executeTool(toolCall.function.name, args);
        } catch (error) {
          result = { error: error.message };
        }

        // Add tool result to messages
        messages.push({
          role: 'tool',
          tool_call_id: toolCall.id,
          content: JSON.stringify(result)
        });
      }
      // Loop continues — model will now process the tool results
    } else {
      // No tool calls — this is the final response
      return message.content;
    }
  }
}

// Test it
const answer = await runAgent('What is the weather in Paris and should I bring an umbrella this week?');
console.log(answer);
```

---

## Implementation: Claude (Anthropic) Tool Calling

Claude's API is very similar but has slight differences:

```javascript
import Anthropic from '@anthropic-ai/sdk';

const client = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY });

const tools = [
  {
    name: 'search_database',
    description: 'Search the customer database by name, email, or ID. Returns customer record.',
    input_schema: {  // Note: input_schema, not parameters.properties
      type: 'object',
      properties: {
        query: {
          type: 'string',
          description: 'Customer name, email, or ID to search for'
        },
        field: {
          type: 'string',
          enum: ['name', 'email', 'id'],
          description: 'Which field to search by'
        }
      },
      required: ['query', 'field']
    }
  }
];

async function runClaudeAgent(userMessage) {
  const messages = [
    { role: 'user', content: userMessage }
  ];

  while (true) {
    const response = await client.messages.create({
      model: 'claude-3-5-sonnet-20241022',
      max_tokens: 1024,
      tools: tools,
      messages: messages
    });

    // Add assistant's full response to history
    messages.push({ role: 'assistant', content: response.content });

    if (response.stop_reason === 'tool_use') {
      // Find all tool use blocks
      const toolUseBlocks = response.content.filter(block => block.type === 'tool_use');
      const toolResults = [];

      for (const toolUse of toolUseBlocks) {
        console.log(`Claude calling: ${toolUse.name}(${JSON.stringify(toolUse.input)})`);

        let result;
        try {
          result = await executeMyTool(toolUse.name, toolUse.input);
        } catch (error) {
          result = { error: error.message };
        }

        toolResults.push({
          type: 'tool_result',
          tool_use_id: toolUse.id,
          content: JSON.stringify(result)
        });
      }

      // Add tool results as user turn
      messages.push({
        role: 'user',
        content: toolResults
      });

    } else if (response.stop_reason === 'end_turn') {
      // Find the final text response
      const textBlock = response.content.find(block => block.type === 'text');
      return textBlock ? textBlock.text : '';
    }
  }
}
```

---

## Tool Execution Flow: Error Handling

Tool calls fail. Networks are unreliable, APIs have rate limits, inputs can be invalid. Handle errors gracefully so the LLM can adapt:

```javascript
async function safeToolExecutor(toolName, toolArgs, options = {}) {
  const {
    timeout = 10000,    // 10 second default timeout
    retries = 2,
    onError = 'return_error'  // 'return_error' | 'throw' | 'retry'
  } = options;

  for (let attempt = 0; attempt <= retries; attempt++) {
    try {
      // Timeout wrapper
      const result = await Promise.race([
        executeTool(toolName, toolArgs),
        new Promise((_, reject) =>
          setTimeout(() => reject(new Error('Tool execution timeout')), timeout)
        )
      ]);

      return {
        success: true,
        result: result
      };

    } catch (error) {
      console.error(`Tool ${toolName} failed (attempt ${attempt + 1}): ${error.message}`);

      if (attempt < retries) {
        // Exponential backoff
        await new Promise(resolve => setTimeout(resolve, 1000 * Math.pow(2, attempt)));
        continue;
      }

      if (onError === 'throw') throw error;

      // Return error information so the LLM can adapt
      return {
        success: false,
        error: error.message,
        tool: toolName,
        suggestion: getSuggestion(error, toolName)
      };
    }
  }
}

function getSuggestion(error, toolName) {
  if (error.message.includes('timeout')) {
    return 'The tool timed out. Try with a more specific query or try again later.';
  }
  if (error.message.includes('rate limit')) {
    return 'Rate limit hit. Wait 60 seconds before trying again.';
  }
  if (error.message.includes('not found')) {
    return 'The requested resource was not found. Try different search terms.';
  }
  return 'Tool failed. Try an alternative approach.';
}
```

---

## Security: Protecting Your Tool Layer

### Input Validation

Never trust tool arguments from the LLM directly:

```javascript
import { z } from 'zod';

const DatabaseQuerySchema = z.object({
  table: z.enum(['customers', 'orders', 'products']),  // Only allowed tables
  filter: z.object({
    field: z.string().max(50).regex(/^[a-zA-Z_]+$/),  // No SQL injection
    value: z.union([z.string().max(200), z.number()])
  }),
  limit: z.number().int().min(1).max(100).default(10)
});

async function queryDatabase(rawArgs) {
  // Validate and sanitize before executing
  const args = DatabaseQuerySchema.parse(rawArgs);  // Throws if invalid

  // Use parameterized query — NEVER string concatenation
  const query = `SELECT * FROM ${args.table} WHERE ${args.filter.field} = $1 LIMIT $2`;
  const result = await db.query(query, [args.filter.value, args.limit]);

  return result.rows;
}
```

### Sandboxing Code Execution Tools

If you have a code execution tool, isolate it:

```javascript
// BAD: Running LLM-generated code directly
async function executeCode(code) {
  return eval(code);  // NEVER do this
}

// BETTER: Use a sandboxed execution environment
async function executeCode(code) {
  // Use a subprocess with resource limits
  const { execSync } = require('child_process');

  // Write code to temp file
  const tempFile = `/tmp/sandbox_${Date.now()}.js`;
  await fs.writeFile(tempFile, code);

  try {
    // Execute with strict limits
    const result = execSync(`node --max-old-space-size=64 ${tempFile}`, {
      timeout: 5000,    // 5 second timeout
      env: {            // Minimal environment
        PATH: '/usr/bin:/usr/local/bin'
        // No API keys, no credentials
      }
    });
    return result.toString();
  } finally {
    await fs.unlink(tempFile).catch(() => {});
  }
}

// BEST: Use a dedicated sandboxed service like E2B or Deno Deploy
```

### Tool Allowlists by Context

Different agents should have access to different tools:

```javascript
// Tool registry with permission levels
const TOOL_REGISTRY = {
  // Read-only tools — safe for any agent
  'read_only': ['search_products', 'get_weather', 'lookup_customer', 'check_inventory'],

  // Write tools — require elevated context
  'write': ['create_order', 'update_customer', 'send_email', 'schedule_meeting'],

  // Admin tools — require explicit human approval
  'admin': ['delete_record', 'bulk_update', 'export_data', 'change_pricing']
};

function getToolsForAgent(agentType, requireHumanApproval = false) {
  let allowedTools = [...TOOL_REGISTRY.read_only];

  if (agentType === 'support_agent') {
    allowedTools = [...allowedTools, ...TOOL_REGISTRY.write];
  }

  if (requireHumanApproval && agentType === 'admin_agent') {
    allowedTools = [...allowedTools, ...TOOL_REGISTRY.admin];
  }

  return ALL_TOOL_DEFINITIONS.filter(t => allowedTools.includes(t.function.name));
}
```

---

## Building Custom Tools for n8n

In n8n, custom tools are Code nodes or HTTP Request nodes connected to the AI Agent's "Tools" input. Here's how to structure them:

```javascript
// n8n Code Tool: get_crm_contact
// Input: { email: string } or { name: string }
// This code node acts as a tool the AI Agent can call

const query = $input.first().json;

// Validate input
if (!query.email && !query.name) {
  return [{ json: { error: 'Either email or name is required' } }];
}

try {
  let result;

  if (query.email) {
    // Search by email
    result = await $http.request({
      method: 'GET',
      url: `${$env.CRM_API_URL}/contacts?email=${encodeURIComponent(query.email)}`,
      headers: { 'Authorization': `Bearer ${$env.CRM_API_KEY}` }
    });
  } else {
    // Search by name
    result = await $http.request({
      method: 'GET',
      url: `${$env.CRM_API_URL}/contacts?name=${encodeURIComponent(query.name)}`,
      headers: { 'Authorization': `Bearer ${$env.CRM_API_KEY}` }
    });
  }

  const contacts = result.body.data;

  if (!contacts || contacts.length === 0) {
    return [{ json: { found: false, message: 'No contact found matching the query' } }];
  }

  // Return cleaned data — don't expose sensitive internal fields
  return [{
    json: {
      found: true,
      contact: {
        id: contacts[0].id,
        name: contacts[0].name,
        email: contacts[0].email,
        company: contacts[0].company,
        plan: contacts[0].subscription_plan,
        created_date: contacts[0].created_at
      }
    }
  }];

} catch (error) {
  return [{ json: { error: `CRM lookup failed: ${error.message}` } }];
}
```

---

## Further Reading

- [OpenAI Function Calling Guide](https://platform.openai.com/docs/guides/function-calling)
- [Anthropic Tool Use Guide](https://docs.anthropic.com/en/docs/build-with-claude/tool-use)
- [JSON Schema Reference](https://json-schema.org/learn/getting-started-step-by-step) — for writing parameter schemas
- [n8n Tools in AI Agent](https://docs.n8n.io/integrations/builtin/cluster-nodes/root-nodes/n8n-nodes-langchain.agent/#tools)
- [Zod Validation Library](https://zod.dev/) — for validating tool inputs in Node.js

# Module 5 -- Tools and Function Calling

> **Student:** Nikhil (MERN Stack Developer, 5+ years experience)
> **Prerequisites:** Module 1 (AI Foundations), Module 2 (LLM Fundamentals), Module 3 (Prompt Engineering), Module 4 (RAG)
> **Duration:** ~55 hours of study + projects
> **Goal:** Master the mechanism that turns a chatbot into an agent -- teaching LLMs to interact with the outside world through tools and function calling. This is THE core capability of every AI agent.

---

## Why This Module Changes Everything

Every module before this one was about making LLMs smarter at generating text. This module
is about making LLMs DO things. The difference is the gap between "interesting demo" and
"product that replaces a human workflow."

Here is the reality:

- Without tools, an LLM is a very expensive autocomplete. It can write code but not run it.
  It can describe weather but not check it. It can draft an email but not send it.
- With tools, an LLM becomes an agent. It can query databases, call APIs, browse the web,
  execute code, manage files, and orchestrate complex multi-step workflows.
- Every major AI agent framework -- LangChain, CrewAI, AutoGen, OpenAI Assistants -- is
  fundamentally a tool orchestration layer around an LLM.

Function calling is the API primitive. Tools are the abstraction. Together, they are the
hands and feet of AI agents.

---

## Table of Contents

1. [Function Calling Fundamentals](#1-function-calling-fundamentals)
2. [Tool Design Principles](#2-tool-design-principles)
3. [API Tools](#3-api-tools)
4. [Web Search Tools](#4-web-search-tools)
5. [Database Tools](#5-database-tools)
6. [File System Tools](#6-file-system-tools)
7. [Browser and Web Scraping Tools](#7-browser-and-web-scraping-tools)
8. [Code Execution Tools](#8-code-execution-tools)
9. [Parallel Tool Calling](#9-parallel-tool-calling)
10. [Tool Selection and Routing](#10-tool-selection-and-routing)
11. [Code Examples](#11-code-examples)
12. [Projects](#12-projects)
13. [Interview Questions](#13-interview-questions)
14. [Common Mistakes](#14-common-mistakes)
15. [Production Considerations](#15-production-considerations)
16. [Further Reading](#16-further-reading)

---

## 1. Function Calling Fundamentals

### What Function Calling Actually Is

Here is the single most important thing to understand about function calling:

**LLMs do not execute functions. They generate structured JSON that describes which function
to call and with what arguments. YOUR code executes the function and returns the result.**

This is where most beginners get confused. When OpenAI says "function calling," they mean
the model outputs a structured request like:

```json
{
  "function": "get_weather",
  "arguments": {
    "city": "Mumbai",
    "units": "celsius"
  }
}
```

Your application code then:
1. Parses this JSON
2. Actually calls the weather API
3. Gets the result
4. Sends the result back to the LLM
5. The LLM generates a natural language response using that result

The LLM is making a decision about WHAT to call and with WHAT arguments. Your code does
the actual execution. This separation is fundamental to agent architecture.

### The Function Calling Flow

```
┌─────────────────────────────────────────────────────────────────────────┐
│                    FUNCTION CALLING FLOW                                │
│                                                                         │
│   User                LLM               Your Code          External     │
│    │                   │                    │                Service     │
│    │  "What's the      │                    │                  │         │
│    │   weather in      │                    │                  │         │
│    │   Mumbai?"        │                    │                  │         │
│    │──────────────────>│                    │                  │         │
│    │                   │                    │                  │         │
│    │                   │  Tool Call:        │                  │         │
│    │                   │  get_weather(      │                  │         │
│    │                   │    city="Mumbai"   │                  │         │
│    │                   │  )                 │                  │         │
│    │                   │───────────────────>│                  │         │
│    │                   │                    │                  │         │
│    │                   │                    │  HTTP GET        │         │
│    │                   │                    │  /weather?q=     │         │
│    │                   │                    │  Mumbai          │         │
│    │                   │                    │─────────────────>│         │
│    │                   │                    │                  │         │
│    │                   │                    │  { temp: 32,     │         │
│    │                   │                    │    humid: 78% }  │         │
│    │                   │                    │<─────────────────│         │
│    │                   │                    │                  │         │
│    │                   │  Tool Result:      │                  │         │
│    │                   │  { temp: 32,       │                  │         │
│    │                   │    humid: 78% }    │                  │         │
│    │                   │<───────────────────│                  │         │
│    │                   │                    │                  │         │
│    │  "It's 32C in     │                    │                  │         │
│    │   Mumbai with     │                    │                  │         │
│    │   78% humidity"   │                    │                  │         │
│    │<──────────────────│                    │                  │         │
│    │                   │                    │                  │         │
└─────────────────────────────────────────────────────────────────────────┘
```

### How It Works Under the Hood

When you provide function definitions to an LLM, three things happen:

1. **Schema Injection.** The function schemas are injected into the system prompt (or a
   special section of the prompt). The model sees: "You have access to these functions
   with these parameters."

2. **Structured Output.** Instead of generating free-form text, the model generates JSON
   that conforms to the function schema. This is enforced through constrained decoding --
   the model's token probabilities are masked to only allow valid JSON tokens.

3. **Stop Condition.** The model stops generating text when it decides to call a function.
   It outputs the function call, and the API returns with a special `finish_reason` of
   `tool_calls` (OpenAI) or `tool_use` (Anthropic).

### The JSON Schema Approach

All major LLM providers use JSON Schema to define function parameters. This is the same
JSON Schema you already know from Express request validation or MongoDB schema validation.

```typescript
// A function definition for OpenAI
const weatherFunction = {
  type: "function",
  function: {
    name: "get_weather",
    description: "Get the current weather for a given city. Use this when the user asks about weather conditions, temperature, or forecasts.",
    parameters: {
      type: "object",
      properties: {
        city: {
          type: "string",
          description: "The city name, e.g., 'Mumbai', 'New York', 'London'"
        },
        units: {
          type: "string",
          enum: ["celsius", "fahrenheit"],
          description: "Temperature units. Default to celsius for non-US cities."
        }
      },
      required: ["city"]
    }
  }
};
```

The description fields are critically important. They are not documentation for humans --
they are instructions for the LLM. The model reads these descriptions to decide WHEN to
call the function and HOW to fill in the parameters. Bad descriptions lead to bad tool
selection and bad arguments.

### Provider Comparison: OpenAI vs Anthropic vs Google

Each provider has a slightly different API format, but the concept is identical.

**OpenAI (GPT-4o, GPT-4.1, o3):**

```typescript
import OpenAI from "openai";

const client = new OpenAI();

const response = await client.chat.completions.create({
  model: "gpt-4o",
  messages: [
    { role: "user", content: "What's the weather in Mumbai?" }
  ],
  tools: [weatherFunction],     // Array of tool definitions
  tool_choice: "auto"           // "auto" | "required" | "none" | specific tool
});

// Check if the model wants to call a tool
const message = response.choices[0].message;
if (message.tool_calls) {
  for (const toolCall of message.tool_calls) {
    console.log(toolCall.function.name);       // "get_weather"
    console.log(toolCall.function.arguments);  // '{"city":"Mumbai","units":"celsius"}'
    console.log(toolCall.id);                  // "call_abc123" -- needed for response
  }
}
```

**Anthropic (Claude 4 Opus, Claude 4 Sonnet):**

```typescript
import Anthropic from "@anthropic-ai/sdk";

const client = new Anthropic();

const response = await client.messages.create({
  model: "claude-sonnet-4-20250514",
  max_tokens: 1024,
  tools: [
    {
      name: "get_weather",
      description: "Get the current weather for a given city.",
      input_schema: {              // Note: input_schema, not parameters
        type: "object",
        properties: {
          city: { type: "string", description: "The city name" },
          units: { type: "string", enum: ["celsius", "fahrenheit"] }
        },
        required: ["city"]
      }
    }
  ],
  messages: [
    { role: "user", content: "What's the weather in Mumbai?" }
  ]
});

// Anthropic uses content blocks instead of tool_calls
for (const block of response.content) {
  if (block.type === "tool_use") {
    console.log(block.name);    // "get_weather"
    console.log(block.input);   // { city: "Mumbai", units: "celsius" }
    console.log(block.id);      // "toolu_abc123"
  }
}
```

**Google (Gemini 2.5 Pro):**

```typescript
import { GoogleGenAI } from "@google/genai";

const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });

const response = await ai.models.generateContent({
  model: "gemini-2.5-pro",
  contents: "What's the weather in Mumbai?",
  config: {
    tools: [
      {
        functionDeclarations: [
          {
            name: "get_weather",
            description: "Get the current weather for a given city.",
            parameters: {
              type: "object",
              properties: {
                city: { type: "string", description: "The city name" },
                units: { type: "string", enum: ["celsius", "fahrenheit"] }
              },
              required: ["city"]
            }
          }
        ]
      }
    ]
  }
});

// Check for function calls in parts
const part = response.candidates[0].content.parts[0];
if (part.functionCall) {
  console.log(part.functionCall.name);  // "get_weather"
  console.log(part.functionCall.args);  // { city: "Mumbai" }
}
```

### tool_choice: Controlling When the Model Calls Tools

The `tool_choice` parameter controls when and whether the model uses tools:

| Value | Behavior | Use Case |
|-------|----------|----------|
| `"auto"` | Model decides whether to call a tool | Default. Best for most cases. |
| `"required"` | Model MUST call at least one tool | When you know a tool is needed. |
| `"none"` | Model cannot call any tools | When you want text-only response. |
| `{ type: "function", function: { name: "X" } }` | Model MUST call this specific tool | Force a specific tool call. |

### The Tool Call Loop

Function calling is not a single request-response. It is a loop:

```
┌──────────────────────────────────────────────────────────────┐
│                    THE TOOL CALL LOOP                         │
│                                                              │
│   1. Send messages + tool definitions to LLM                 │
│                       │                                      │
│                       v                                      │
│   2. LLM responds with either:                               │
│      ┌────────────────┴────────────────┐                     │
│      │                                 │                     │
│      v                                 v                     │
│   Text response              Tool call(s)                    │
│   (done! return               │                              │
│    to user)                    v                              │
│                        3. Execute tool(s)                     │
│                               │                              │
│                               v                              │
│                        4. Append tool result(s)               │
│                           to messages                        │
│                               │                              │
│                               v                              │
│                        5. Send updated messages               │
│                           back to LLM ──────> Go to step 2   │
│                                                              │
└──────────────────────────────────────────────────────────────┘
```

This loop can repeat multiple times. An agent might:
1. Call a search tool to find information
2. Use the result to call a database tool
3. Use that result to call an email tool
4. Finally generate a text response summarizing what it did

Here is the loop implemented in code:

```typescript
async function runToolLoop(
  client: OpenAI,
  messages: OpenAI.Chat.ChatCompletionMessageParam[],
  tools: OpenAI.Chat.ChatCompletionTool[],
  maxIterations: number = 10
): Promise<string> {
  let iterations = 0;

  while (iterations < maxIterations) {
    iterations++;

    const response = await client.chat.completions.create({
      model: "gpt-4o",
      messages,
      tools,
      tool_choice: "auto"
    });

    const message = response.choices[0].message;

    // If no tool calls, we have our final response
    if (!message.tool_calls || message.tool_calls.length === 0) {
      return message.content || "";
    }

    // Add assistant message with tool calls to history
    messages.push(message);

    // Execute each tool call and add results
    for (const toolCall of message.tool_calls) {
      const args = JSON.parse(toolCall.function.arguments);
      const result = await executeTool(toolCall.function.name, args);

      messages.push({
        role: "tool",
        tool_call_id: toolCall.id,
        content: JSON.stringify(result)
      });
    }
  }

  throw new Error(`Tool loop exceeded ${maxIterations} iterations`);
}
```

### Limitations of Function Calling

1. **The model can hallucinate tool calls.** It might call a function with arguments that
   look valid but are nonsensical. Always validate arguments before execution.

2. **Schema complexity limits.** Deeply nested schemas or schemas with many properties
   reduce accuracy. Keep schemas simple -- ideally under 10 properties.

3. **Too many tools degrade performance.** Beyond ~20 tools, models struggle to select
   the right one. This is the "too many tools" problem we cover in Section 10.

4. **No guaranteed execution order.** When a model returns multiple tool calls, it does
   not guarantee they should be executed in the order returned.

5. **Cost.** Tool definitions consume tokens. Each function definition costs ~100-300
   tokens depending on complexity. With 20 tools, that is 2000-6000 tokens per request
   just for tool definitions.

6. **Latency.** Each tool call adds a round trip: LLM call + tool execution + LLM call.
   A 3-tool chain means at minimum 4 LLM API calls.

---

## 2. Tool Design Principles

### Tools as API Contracts

If you have built REST APIs for 5+ years, you already understand tool design. A tool is
an API contract between the LLM and your code. The same principles apply:

- Clear naming
- Predictable inputs and outputs
- Good error handling
- Idempotency where possible
- Versioning

### Naming Conventions

Tool names are the first signal the LLM uses to decide which tool to call. Make them
descriptive and consistent.

**Good names:**
```
get_current_weather        -- verb + noun, clear purpose
search_knowledge_base      -- action is obvious
create_calendar_event      -- CRUD-style, familiar pattern
calculate_shipping_cost    -- specific outcome
```

**Bad names:**
```
tool1                      -- meaningless
process                    -- too vague, process what?
doStuff                    -- camelCase is fine but name is terrible
weather                    -- is this get? set? forecast? current?
handle_request             -- what kind of request?
```

**Naming patterns that work well:**

| Pattern | Examples | When to Use |
|---------|----------|-------------|
| `get_X` | `get_user_profile`, `get_order_status` | Read operations |
| `search_X` | `search_products`, `search_documents` | Query with results |
| `create_X` | `create_ticket`, `create_invoice` | Write operations |
| `update_X` | `update_user_email`, `update_order` | Modify existing |
| `delete_X` | `delete_draft`, `delete_temp_file` | Remove operations |
| `calculate_X` | `calculate_tax`, `calculate_distance` | Computation |
| `send_X` | `send_email`, `send_notification` | Outbound actions |
| `convert_X` | `convert_currency`, `convert_units` | Transformation |

### Description Writing: The Most Underrated Skill

Your tool description is the single biggest factor in whether the LLM calls the right
tool at the right time. Think of it as prompt engineering for tool selection.

**Bad description:**
```
"Gets weather data"
```

**Good description:**
```
"Get the current weather conditions for a specific city. Returns temperature,
humidity, wind speed, and conditions (sunny/cloudy/rainy). Use this when the
user asks about current weather, temperature, or if they should bring an
umbrella. Do NOT use for weather forecasts -- use get_weather_forecast instead."
```

**What makes a great description:**
1. **What it does** -- one sentence summary
2. **What it returns** -- so the LLM knows what data to expect
3. **When to use it** -- positive triggers
4. **When NOT to use it** -- negative triggers (prevents misuse)
5. **Limitations** -- what it cannot do

### Parameter Design

Parameters should be as simple and unambiguous as possible. Remember: an LLM is
generating these values, not a programmer.

```typescript
// BAD: Too many parameters, unclear expectations
{
  name: "search",
  parameters: {
    q: { type: "string" },              // What is "q"?
    n: { type: "number" },              // Cryptic
    f: { type: "string" },              // ???
    sort: { type: "string" },           // What values?
    offset: { type: "number" },         // Will the LLM know to paginate?
    include_archived: { type: "boolean" }
  }
}

// GOOD: Clear, minimal, well-described
{
  name: "search_products",
  parameters: {
    query: {
      type: "string",
      description: "Natural language search query, e.g., 'red running shoes under $100'"
    },
    max_results: {
      type: "number",
      description: "Maximum number of results to return. Default: 5. Max: 20."
    },
    sort_by: {
      type: "string",
      enum: ["relevance", "price_low", "price_high", "rating", "newest"],
      description: "How to sort results. Default: relevance."
    }
  },
  required: ["query"]
}
```

**Parameter design rules:**

1. **Fewer is better.** Every parameter is a chance for the LLM to make a mistake.
   Start with 1-3 required parameters. Add optional ones only when needed.

2. **Use enums for constrained values.** If a parameter can only be one of a few
   values, use an enum. The model will always pick from the list.

3. **Provide defaults in descriptions.** Say "Default: 5" rather than making the
   LLM guess.

4. **Use natural language descriptions.** The LLM reads these. Write them like
   you would explain to a coworker.

5. **Avoid nested objects when possible.** Flat schemas are more reliable than
   deeply nested ones.

### Error Handling

Tools will fail. APIs go down, databases timeout, files do not exist. How you handle
errors determines whether your agent gracefully recovers or spirals into nonsense.

```typescript
interface ToolResult {
  success: boolean;
  data?: any;
  error?: {
    code: string;
    message: string;
    retryable: boolean;
    suggestion?: string;  // Help the LLM recover
  };
}

// When returning errors to the LLM, be descriptive
function formatToolError(error: Error, toolName: string): ToolResult {
  return {
    success: false,
    error: {
      code: "API_ERROR",
      message: `The ${toolName} tool failed: ${error.message}`,
      retryable: error.message.includes("timeout") || error.message.includes("rate limit"),
      suggestion: error.message.includes("rate limit")
        ? "Wait 10 seconds and try again."
        : "Try a different approach or ask the user for clarification."
    }
  };
}
```

The `suggestion` field is powerful. It tells the LLM what to do next when a tool
fails, preventing the common pattern of the agent retrying the same failed call
in an infinite loop.

### Idempotency

An idempotent tool produces the same result regardless of how many times it is called
with the same arguments. This matters because LLMs sometimes call the same tool
multiple times (due to retries, confusion, or loops).

```typescript
// IDEMPOTENT: Safe to call multiple times
async function setUserEmail(userId: string, email: string): Promise<ToolResult> {
  // This is safe -- calling it 5 times with the same email just sets it 5 times
  await db.users.updateOne({ _id: userId }, { $set: { email } });
  return { success: true, data: { email } };
}

// NOT IDEMPOTENT: Dangerous if called multiple times
async function sendEmail(to: string, subject: string, body: string): Promise<ToolResult> {
  // If the LLM calls this twice, the user gets two emails!
  await emailService.send({ to, subject, body });
  return { success: true };
}

// MAKING IT SAFER: Add idempotency key
async function sendEmailSafe(
  to: string,
  subject: string,
  body: string,
  idempotencyKey: string
): Promise<ToolResult> {
  const existing = await db.sentEmails.findOne({ idempotencyKey });
  if (existing) {
    return { success: true, data: { message: "Email already sent", id: existing.id } };
  }

  const result = await emailService.send({ to, subject, body });
  await db.sentEmails.insertOne({ idempotencyKey, id: result.id, sentAt: new Date() });
  return { success: true, data: { id: result.id } };
}
```

### Tool Architecture: The Registry Pattern

```
┌──────────────────────────────────────────────────────────────────────┐
│                       TOOL REGISTRY ARCHITECTURE                     │
│                                                                      │
│   ┌──────────────┐     ┌──────────────────────────────────────────┐  │
│   │              │     │          TOOL REGISTRY                    │  │
│   │     LLM      │     │                                          │  │
│   │              │     │  ┌────────────┐  ┌────────────┐          │  │
│   │  "I want to  │     │  │  Weather   │  │  Search    │          │  │
│   │   call       │────>│  │  Tool      │  │  Tool      │          │  │
│   │   get_weather│     │  │            │  │            │          │  │
│   │   "          │     │  │ - schema   │  │ - schema   │          │  │
│   │              │     │  │ - handler  │  │ - handler  │          │  │
│   └──────────────┘     │  │ - validate │  │ - validate │          │  │
│         ^              │  └────────────┘  └────────────┘          │  │
│         │              │                                          │  │
│         │              │  ┌────────────┐  ┌────────────┐          │  │
│   ┌─────┴──────┐       │  │  Database  │  │  Email     │          │  │
│   │            │       │  │  Tool      │  │  Tool      │          │  │
│   │  Tool      │<──────│  │            │  │            │          │  │
│   │  Executor  │       │  │ - schema   │  │ - schema   │          │  │
│   │            │       │  │ - handler  │  │ - handler  │          │  │
│   │ - validate │       │  │ - validate │  │ - validate │          │  │
│   │ - execute  │       │  └────────────┘  └────────────┘          │  │
│   │ - timeout  │       │                                          │  │
│   │ - retry    │       │  register(tool) -> adds to registry      │  │
│   │ - log      │       │  getSchemas()  -> returns all schemas    │  │
│   └────────────┘       │  execute(name, args) -> runs handler     │  │
│                        └──────────────────────────────────────────┘  │
└──────────────────────────────────────────────────────────────────────┘
```

---

## 3. API Tools

### Why API Tools Are the Most Common

As a MERN stack developer, you have spent years building and consuming APIs. API tools
let LLMs do the same thing -- call REST or GraphQL endpoints to read and write data.

In production AI systems, 60-70% of tools are API wrappers. An agent that can call
your company's internal APIs can do almost anything an employee can do through the UI.

### Building a REST API Tool

```typescript
import axios, { AxiosError } from "axios";

interface APIToolConfig {
  name: string;
  description: string;
  baseURL: string;
  method: "GET" | "POST" | "PUT" | "DELETE" | "PATCH";
  path: string;
  headers?: Record<string, string>;
  parameters: {
    query?: Record<string, ParameterDef>;
    body?: Record<string, ParameterDef>;
    path?: Record<string, ParameterDef>;
  };
  responseMapping?: (data: any) => any;  // Transform API response for LLM
}

interface ParameterDef {
  type: string;
  description: string;
  required?: boolean;
  enum?: string[];
}

function createAPITool(config: APIToolConfig) {
  // Generate the JSON schema for the LLM
  const schema = {
    type: "function",
    function: {
      name: config.name,
      description: config.description,
      parameters: {
        type: "object",
        properties: {} as Record<string, any>,
        required: [] as string[]
      }
    }
  };

  // Merge all parameter definitions into a flat schema
  const allParams = {
    ...config.parameters.query,
    ...config.parameters.body,
    ...config.parameters.path
  };

  for (const [key, def] of Object.entries(allParams)) {
    schema.function.parameters.properties[key] = {
      type: def.type,
      description: def.description,
      ...(def.enum ? { enum: def.enum } : {})
    };
    if (def.required) {
      schema.function.parameters.required.push(key);
    }
  }

  // Create the execution handler
  const handler = async (args: Record<string, any>): Promise<ToolResult> => {
    try {
      // Build the URL with path parameters
      let url = config.path;
      if (config.parameters.path) {
        for (const key of Object.keys(config.parameters.path)) {
          url = url.replace(`:${key}`, encodeURIComponent(args[key]));
        }
      }

      // Build query parameters
      const queryParams: Record<string, any> = {};
      if (config.parameters.query) {
        for (const key of Object.keys(config.parameters.query)) {
          if (args[key] !== undefined) {
            queryParams[key] = args[key];
          }
        }
      }

      // Build request body
      const bodyData: Record<string, any> = {};
      if (config.parameters.body) {
        for (const key of Object.keys(config.parameters.body)) {
          if (args[key] !== undefined) {
            bodyData[key] = args[key];
          }
        }
      }

      const response = await axios({
        method: config.method,
        url: `${config.baseURL}${url}`,
        headers: config.headers,
        params: queryParams,
        data: Object.keys(bodyData).length > 0 ? bodyData : undefined,
        timeout: 30000
      });

      const data = config.responseMapping
        ? config.responseMapping(response.data)
        : response.data;

      return { success: true, data };
    } catch (error) {
      const axiosError = error as AxiosError;
      return {
        success: false,
        error: {
          code: `HTTP_${axiosError.response?.status || "UNKNOWN"}`,
          message: axiosError.message,
          retryable: [429, 500, 502, 503].includes(axiosError.response?.status || 0),
          suggestion: axiosError.response?.status === 429
            ? "Rate limited. Wait 10 seconds and retry."
            : "Check if the parameters are correct and try again."
        }
      };
    }
  };

  return { schema, handler };
}
```

### Handling Authentication

```typescript
// API Key Authentication
const githubTool = createAPITool({
  name: "search_github_repos",
  description: "Search GitHub repositories by query. Returns repo name, description, stars, and URL.",
  baseURL: "https://api.github.com",
  method: "GET",
  path: "/search/repositories",
  headers: {
    "Authorization": `Bearer ${process.env.GITHUB_TOKEN}`,
    "Accept": "application/vnd.github.v3+json"
  },
  parameters: {
    query: {
      q: { type: "string", description: "Search query", required: true },
      sort: { type: "string", description: "Sort by", enum: ["stars", "forks", "updated"] },
      per_page: { type: "number", description: "Results per page (max 30)" }
    }
  },
  responseMapping: (data) => ({
    total_count: data.total_count,
    repositories: data.items.slice(0, 5).map((repo: any) => ({
      name: repo.full_name,
      description: repo.description,
      stars: repo.stargazers_count,
      url: repo.html_url,
      language: repo.language
    }))
  })
});

// OAuth Token Refresh Pattern
class OAuthAPITool {
  private accessToken: string;
  private refreshToken: string;
  private tokenExpiry: Date;

  constructor(
    private clientId: string,
    private clientSecret: string,
    private tokenUrl: string,
    initialAccessToken: string,
    initialRefreshToken: string
  ) {
    this.accessToken = initialAccessToken;
    this.refreshToken = initialRefreshToken;
    this.tokenExpiry = new Date(0);  // Force refresh on first call
  }

  async getValidToken(): Promise<string> {
    if (new Date() >= this.tokenExpiry) {
      const response = await axios.post(this.tokenUrl, {
        grant_type: "refresh_token",
        refresh_token: this.refreshToken,
        client_id: this.clientId,
        client_secret: this.clientSecret
      });

      this.accessToken = response.data.access_token;
      this.refreshToken = response.data.refresh_token || this.refreshToken;
      this.tokenExpiry = new Date(Date.now() + (response.data.expires_in - 60) * 1000);
    }
    return this.accessToken;
  }

  async callAPI(method: string, url: string, data?: any): Promise<any> {
    const token = await this.getValidToken();
    return axios({
      method,
      url,
      data,
      headers: { Authorization: `Bearer ${token}` }
    });
  }
}
```

### Response Mapping: Why It Matters

Raw API responses are often too large, too noisy, or too deeply nested for LLMs to
process efficiently. Response mapping filters and flattens the data.

```typescript
// BAD: Sending raw GitHub API response (200+ fields per repo)
// The LLM gets overwhelmed with irrelevant data and it wastes tokens.

// GOOD: Map to only what the LLM needs
responseMapping: (data) => ({
  total_count: data.total_count,
  repositories: data.items.slice(0, 5).map((repo: any) => ({
    name: repo.full_name,
    description: repo.description?.substring(0, 200),  // Truncate long descriptions
    stars: repo.stargazers_count,
    url: repo.html_url,
    language: repo.language
  }))
})
```

Rules for response mapping:
- Return at most 5-10 items from lists
- Truncate long strings (descriptions, content)
- Remove nested objects that the LLM does not need
- Include only fields that help answer the user's question
- Keep total response under 2000 tokens

### Rate Limiting

```typescript
class RateLimiter {
  private timestamps: number[] = [];

  constructor(
    private maxRequests: number,
    private windowMs: number
  ) {}

  async waitIfNeeded(): Promise<void> {
    const now = Date.now();
    this.timestamps = this.timestamps.filter(t => t > now - this.windowMs);

    if (this.timestamps.length >= this.maxRequests) {
      const oldestInWindow = this.timestamps[0];
      const waitTime = oldestInWindow + this.windowMs - now;
      await new Promise(resolve => setTimeout(resolve, waitTime));
    }

    this.timestamps.push(Date.now());
  }
}

// Usage in tool handler
const rateLimiter = new RateLimiter(10, 60000); // 10 requests per minute

async function handleAPITool(args: any): Promise<ToolResult> {
  await rateLimiter.waitIfNeeded();
  // ... make API call
}
```

---

## 4. Web Search Tools

### Why Agents Need Search

LLMs have a knowledge cutoff. When a user asks "What happened in the news today?" or
"What is the current stock price of AAPL?", the LLM needs real-time information. Web
search tools bridge this gap.

### Tavily: Purpose-Built for AI Agents

Tavily is the most popular search API for AI agents. Unlike Google or Bing, it returns
clean, structured content specifically formatted for LLM consumption.

```typescript
import axios from "axios";

const tavilySearchTool = {
  schema: {
    type: "function",
    function: {
      name: "web_search",
      description: `Search the web for current information. Use this for:
        - Recent events or news
        - Current prices, stats, or data
        - Information that may have changed after the LLM's training cutoff
        - Fact-checking claims
        Do NOT use for general knowledge questions the LLM can answer directly.`,
      parameters: {
        type: "object",
        properties: {
          query: {
            type: "string",
            description: "The search query. Be specific for better results."
          },
          search_depth: {
            type: "string",
            enum: ["basic", "advanced"],
            description: "basic: faster, cheaper. advanced: deeper search, more comprehensive."
          },
          max_results: {
            type: "number",
            description: "Number of results to return. Default: 5. Max: 10."
          }
        },
        required: ["query"]
      }
    }
  },

  handler: async (args: {
    query: string;
    search_depth?: string;
    max_results?: number;
  }): Promise<ToolResult> => {
    try {
      const response = await axios.post("https://api.tavily.com/search", {
        api_key: process.env.TAVILY_API_KEY,
        query: args.query,
        search_depth: args.search_depth || "basic",
        max_results: args.max_results || 5,
        include_answer: true,
        include_raw_content: false
      });

      return {
        success: true,
        data: {
          answer: response.data.answer,
          results: response.data.results.map((r: any) => ({
            title: r.title,
            url: r.url,
            content: r.content.substring(0, 500),  // Limit content length
            score: r.score
          }))
        }
      };
    } catch (error: any) {
      return {
        success: false,
        error: {
          code: "SEARCH_ERROR",
          message: error.message,
          retryable: true,
          suggestion: "Try rephrasing the search query."
        }
      };
    }
  }
};
```

### Brave Search API

```typescript
const braveSearchTool = {
  schema: {
    type: "function",
    function: {
      name: "brave_search",
      description: "Search the web using Brave Search. Good for privacy-focused searches and general web queries.",
      parameters: {
        type: "object",
        properties: {
          query: { type: "string", description: "Search query" },
          count: { type: "number", description: "Number of results (default 5, max 20)" },
          freshness: {
            type: "string",
            enum: ["pd", "pw", "pm", "py"],
            description: "Filter by freshness: pd=past day, pw=past week, pm=past month, py=past year"
          }
        },
        required: ["query"]
      }
    }
  },

  handler: async (args: { query: string; count?: number; freshness?: string }): Promise<ToolResult> => {
    try {
      const params: any = {
        q: args.query,
        count: args.count || 5
      };
      if (args.freshness) params.freshness = args.freshness;

      const response = await axios.get("https://api.search.brave.com/res/v1/web/search", {
        headers: {
          "X-Subscription-Token": process.env.BRAVE_SEARCH_API_KEY,
          "Accept": "application/json"
        },
        params
      });

      return {
        success: true,
        data: {
          results: response.data.web?.results?.map((r: any) => ({
            title: r.title,
            url: r.url,
            description: r.description?.substring(0, 300)
          })) || []
        }
      };
    } catch (error: any) {
      return {
        success: false,
        error: {
          code: "SEARCH_ERROR",
          message: error.message,
          retryable: true,
          suggestion: "Try a different search query."
        }
      };
    }
  }
};
```

### Building a Unified Search Tool

In production, you want a single search tool that can use multiple providers with
fallback:

```typescript
class UnifiedSearchTool {
  private providers: SearchProvider[];

  constructor(providers: SearchProvider[]) {
    this.providers = providers;
  }

  async search(query: string, options: SearchOptions = {}): Promise<ToolResult> {
    for (const provider of this.providers) {
      try {
        const result = await provider.search(query, options);
        if (result.success && result.data.results.length > 0) {
          return result;
        }
      } catch (error) {
        console.warn(`Search provider ${provider.name} failed:`, error);
        continue;  // Try next provider
      }
    }

    return {
      success: false,
      error: {
        code: "ALL_PROVIDERS_FAILED",
        message: "All search providers failed or returned no results.",
        retryable: false,
        suggestion: "Try rephrasing the query or ask the user to provide the information directly."
      }
    };
  }
}
```

---

## 5. Database Tools

### The Power and Danger of Database Tools

Database tools are the most powerful and the most dangerous type of tool. A database
tool gives an LLM the ability to read and write to your data store. This enables
incredible automation but introduces serious risks:

- **SQL injection from LLM.** The LLM generates query text. If you pass that directly
  to your database, you have the exact same vulnerability as unsanitized user input.
- **Unintended writes.** The LLM might DELETE or UPDATE records when it should only SELECT.
- **Data exposure.** The LLM might query sensitive data (PII, credentials) and include
  it in its response to the user.

### MongoDB Tools (Your Home Turf)

As a MERN stack developer, you know MongoDB. Here is how to build safe MongoDB tools:

```typescript
import { MongoClient, Db, Collection, ObjectId } from "mongodb";

class MongoDBTools {
  private db: Db;

  constructor(private client: MongoClient, dbName: string) {
    this.db = client.db(dbName);
  }

  // READ tool -- safe, limited
  getQueryTool() {
    return {
      schema: {
        type: "function",
        function: {
          name: "query_database",
          description: `Query the database to find records. Supports filtering, sorting, and
            limiting results. Available collections: users, orders, products.
            Returns at most 10 records per query.
            Do NOT use for sensitive fields like passwords, tokens, or SSNs.`,
          parameters: {
            type: "object",
            properties: {
              collection: {
                type: "string",
                enum: ["users", "orders", "products"],
                description: "Which collection to query"
              },
              filter: {
                type: "object",
                description: `MongoDB filter object. Examples:
                  { "status": "active" }
                  { "price": { "$gte": 100 } }
                  { "name": { "$regex": "john", "$options": "i" } }
                  { "createdAt": { "$gte": "2024-01-01" } }`
              },
              sort: {
                type: "object",
                description: 'Sort object. Example: { "createdAt": -1 } for newest first'
              },
              limit: {
                type: "number",
                description: "Max records to return. Default 10, max 10."
              },
              fields: {
                type: "object",
                description: 'Projection. Example: { "name": 1, "email": 1 }'
              }
            },
            required: ["collection"]
          }
        }
      },

      handler: async (args: any): Promise<ToolResult> => {
        try {
          const collection = this.db.collection(args.collection);

          // SECURITY: Sanitize the filter to prevent operator injection
          const filter = this.sanitizeFilter(args.filter || {});

          // SECURITY: Always exclude sensitive fields
          const projection = {
            ...(args.fields || {}),
            password: 0,
            passwordHash: 0,
            ssn: 0,
            token: 0,
            refreshToken: 0,
            apiKey: 0
          };

          // SECURITY: Cap results to prevent data dumps
          const limit = Math.min(args.limit || 10, 10);

          const results = await collection
            .find(filter)
            .project(projection)
            .sort(args.sort || {})
            .limit(limit)
            .toArray();

          return {
            success: true,
            data: {
              count: results.length,
              records: results.map(r => ({
                ...r,
                _id: r._id.toString()
              }))
            }
          };
        } catch (error: any) {
          return {
            success: false,
            error: {
              code: "DB_QUERY_ERROR",
              message: error.message,
              retryable: false,
              suggestion: "Check the filter syntax and try again."
            }
          };
        }
      }
    };
  }

  // WRITE tool -- restricted, validated
  getInsertTool() {
    return {
      schema: {
        type: "function",
        function: {
          name: "create_record",
          description: `Create a new record in the database. Only works for: orders, products.
            Cannot create users (use the registration endpoint).
            All records get automatic createdAt timestamp.`,
          parameters: {
            type: "object",
            properties: {
              collection: {
                type: "string",
                enum: ["orders", "products"],  // Note: no "users"
                description: "Which collection to insert into"
              },
              data: {
                type: "object",
                description: "The record data to insert"
              }
            },
            required: ["collection", "data"]
          }
        }
      },

      handler: async (args: any): Promise<ToolResult> => {
        try {
          // SECURITY: Validate collection is allowed
          if (!["orders", "products"].includes(args.collection)) {
            return {
              success: false,
              error: {
                code: "FORBIDDEN",
                message: `Cannot create records in ${args.collection}`,
                retryable: false
              }
            };
          }

          // SECURITY: Remove any fields that could be dangerous
          const sanitizedData = this.sanitizeInsertData(args.data);

          const collection = this.db.collection(args.collection);
          const result = await collection.insertOne({
            ...sanitizedData,
            createdAt: new Date(),
            createdBy: "ai-agent"  // Track that this was created by the agent
          });

          return {
            success: true,
            data: { id: result.insertedId.toString() }
          };
        } catch (error: any) {
          return {
            success: false,
            error: {
              code: "DB_INSERT_ERROR",
              message: error.message,
              retryable: false,
              suggestion: "Check the data format and try again."
            }
          };
        }
      }
    };
  }

  // SECURITY: Sanitize MongoDB filter to prevent operator injection
  private sanitizeFilter(filter: any): any {
    if (typeof filter !== "object" || filter === null) return {};

    const sanitized: any = {};
    const allowedOperators = new Set([
      "$eq", "$ne", "$gt", "$gte", "$lt", "$lte",
      "$in", "$nin", "$regex", "$options",
      "$and", "$or", "$not"
    ]);

    for (const [key, value] of Object.entries(filter)) {
      // Block dangerous operators
      if (key.startsWith("$") && !allowedOperators.has(key)) {
        continue;  // Skip disallowed operators like $where, $function
      }
      if (typeof value === "object" && value !== null) {
        sanitized[key] = this.sanitizeFilter(value);
      } else {
        sanitized[key] = value;
      }
    }
    return sanitized;
  }

  private sanitizeInsertData(data: any): any {
    if (typeof data !== "object" || data === null) return {};
    const blocked = ["$where", "$function", "$accumulator", "__proto__", "constructor"];
    const sanitized: any = {};
    for (const [key, value] of Object.entries(data)) {
      if (blocked.some(b => key.includes(b))) continue;
      sanitized[key] = value;
    }
    return sanitized;
  }
}
```

### PostgreSQL Tools: Preventing SQL Injection

```typescript
import { Pool, QueryResult } from "pg";

class PostgreSQLTools {
  constructor(private pool: Pool) {}

  // SAFE: Parameterized query builder (NOT raw SQL from LLM)
  getQueryTool() {
    return {
      schema: {
        type: "function",
        function: {
          name: "query_sql_database",
          description: `Query the PostgreSQL database. Supports selecting, filtering,
            sorting, and joining tables.
            Available tables: users (id, name, email, created_at),
            orders (id, user_id, total, status, created_at),
            products (id, name, price, category, stock).
            Do NOT query for password or token columns.`,
          parameters: {
            type: "object",
            properties: {
              table: {
                type: "string",
                enum: ["users", "orders", "products"],
                description: "Primary table to query"
              },
              columns: {
                type: "array",
                items: { type: "string" },
                description: "Columns to select. Default: all non-sensitive columns."
              },
              where: {
                type: "array",
                items: {
                  type: "object",
                  properties: {
                    column: { type: "string" },
                    operator: { type: "string", enum: ["=", "!=", ">", "<", ">=", "<=", "LIKE", "IN"] },
                    value: {}
                  }
                },
                description: "WHERE conditions"
              },
              orderBy: {
                type: "string",
                description: 'Column to sort by, e.g., "created_at DESC"'
              },
              limit: {
                type: "number",
                description: "Max rows (default 10, max 50)"
              },
              join: {
                type: "object",
                properties: {
                  table: { type: "string", enum: ["users", "orders", "products"] },
                  on: { type: "string", description: 'e.g., "orders.user_id = users.id"' }
                },
                description: "Optional JOIN clause"
              }
            },
            required: ["table"]
          }
        }
      },

      handler: async (args: any): Promise<ToolResult> => {
        try {
          // SECURITY: Whitelist tables and columns
          const allowedTables = ["users", "orders", "products"];
          if (!allowedTables.includes(args.table)) {
            throw new Error(`Table ${args.table} is not allowed`);
          }

          // SECURITY: Block sensitive columns
          const blockedColumns = new Set(["password", "password_hash", "token", "api_key", "ssn"]);
          const columns = (args.columns || ["*"])
            .filter((c: string) => !blockedColumns.has(c.toLowerCase()));

          // Build parameterized query
          const params: any[] = [];
          let query = `SELECT ${columns.join(", ")} FROM ${args.table}`;

          // Add JOIN if specified
          if (args.join && allowedTables.includes(args.join.table)) {
            // Validate join condition matches pattern "table.column = table.column"
            const joinPattern = /^[a-z_]+\.[a-z_]+ = [a-z_]+\.[a-z_]+$/;
            if (joinPattern.test(args.join.on)) {
              query += ` JOIN ${args.join.table} ON ${args.join.on}`;
            }
          }

          // Add WHERE with parameterized values (SAFE from injection)
          if (args.where && args.where.length > 0) {
            const conditions = args.where.map((w: any, i: number) => {
              // Validate column name (alphanumeric + underscore only)
              if (!/^[a-z_][a-z0-9_]*$/i.test(w.column)) {
                throw new Error(`Invalid column name: ${w.column}`);
              }
              const allowedOps = ["=", "!=", ">", "<", ">=", "<=", "LIKE", "IN"];
              if (!allowedOps.includes(w.operator)) {
                throw new Error(`Invalid operator: ${w.operator}`);
              }

              if (w.operator === "IN" && Array.isArray(w.value)) {
                const placeholders = w.value.map((_: any, j: number) => {
                  params.push(w.value[j]);
                  return `$${params.length}`;
                });
                return `${w.column} IN (${placeholders.join(", ")})`;
              }

              params.push(w.value);
              return `${w.column} ${w.operator} $${params.length}`;
            });
            query += ` WHERE ${conditions.join(" AND ")}`;
          }

          // Add ORDER BY (validate column name)
          if (args.orderBy) {
            const orderMatch = args.orderBy.match(/^([a-z_]+)\s*(ASC|DESC)?$/i);
            if (orderMatch) {
              query += ` ORDER BY ${orderMatch[1]} ${orderMatch[2] || "ASC"}`;
            }
          }

          // Add LIMIT (cap at 50)
          const limit = Math.min(args.limit || 10, 50);
          query += ` LIMIT ${limit}`;

          const result: QueryResult = await this.pool.query(query, params);

          return {
            success: true,
            data: {
              rowCount: result.rowCount,
              rows: result.rows
            }
          };
        } catch (error: any) {
          return {
            success: false,
            error: {
              code: "SQL_ERROR",
              message: error.message,
              retryable: false,
              suggestion: "Check column names and filter values."
            }
          };
        }
      }
    };
  }
}
```

**CRITICAL RULE: Never let the LLM write raw SQL.** Even if you are tempted to create
a "run any SQL query" tool, do not. Use structured parameters and build the query in
your code with parameterized inputs. The LLM provides the WHAT (which table, which
columns, which filters). Your code builds the HOW (the actual SQL with proper escaping).

### Redis Tools

```typescript
import Redis from "ioredis";

class RedisTools {
  constructor(private redis: Redis) {}

  getCacheTool() {
    return {
      schema: {
        type: "function",
        function: {
          name: "cache_lookup",
          description: `Look up a value in the cache by key. Use this before making expensive
            API calls or database queries to check if the data is already cached.`,
          parameters: {
            type: "object",
            properties: {
              key: { type: "string", description: "Cache key to look up" }
            },
            required: ["key"]
          }
        }
      },

      handler: async (args: { key: string }): Promise<ToolResult> => {
        const value = await this.redis.get(args.key);
        if (value === null) {
          return {
            success: true,
            data: { found: false, message: "Key not found in cache." }
          };
        }
        try {
          return { success: true, data: { found: true, value: JSON.parse(value) } };
        } catch {
          return { success: true, data: { found: true, value } };
        }
      }
    };
  }

  getSetCacheTool() {
    return {
      schema: {
        type: "function",
        function: {
          name: "cache_set",
          description: `Store a value in the cache. Use this to cache expensive results.
            Always set a TTL to prevent stale data.`,
          parameters: {
            type: "object",
            properties: {
              key: { type: "string", description: "Cache key" },
              value: { type: "string", description: "Value to cache (will be JSON serialized)" },
              ttl_seconds: {
                type: "number",
                description: "Time to live in seconds. Default: 3600 (1 hour). Max: 86400 (24 hours)."
              }
            },
            required: ["key", "value"]
          }
        }
      },

      handler: async (args: { key: string; value: string; ttl_seconds?: number }): Promise<ToolResult> => {
        const ttl = Math.min(args.ttl_seconds || 3600, 86400);
        await this.redis.setex(args.key, ttl, args.value);
        return { success: true, data: { key: args.key, ttl } };
      }
    };
  }
}
```

---

## 6. File System Tools

### Reading and Writing Files

File system tools let agents read documents, parse data files, write outputs, and
manage file operations. This is essential for agents that process reports, generate
documents, or work with data pipelines.

```typescript
import fs from "fs/promises";
import path from "path";
import { parse as csvParse } from "csv-parse/sync";
import pdf from "pdf-parse";

class FileSystemTools {
  private allowedBasePath: string;

  constructor(basePath: string) {
    // SECURITY: All file operations are restricted to this directory
    this.allowedBasePath = path.resolve(basePath);
  }

  private validatePath(filePath: string): string {
    const resolved = path.resolve(this.allowedBasePath, filePath);
    if (!resolved.startsWith(this.allowedBasePath)) {
      throw new Error("Access denied: path traversal detected");
    }
    return resolved;
  }

  getReadFileTool() {
    return {
      schema: {
        type: "function",
        function: {
          name: "read_file",
          description: `Read the contents of a file. Supports: .txt, .json, .csv, .md, .ts, .js, .html.
            For PDF files, use read_pdf instead.
            Maximum file size: 1MB. Returns text content.`,
          parameters: {
            type: "object",
            properties: {
              file_path: {
                type: "string",
                description: "Relative path to the file from the workspace root"
              },
              encoding: {
                type: "string",
                enum: ["utf-8", "ascii", "base64"],
                description: "File encoding. Default: utf-8"
              }
            },
            required: ["file_path"]
          }
        }
      },

      handler: async (args: { file_path: string; encoding?: string }): Promise<ToolResult> => {
        try {
          const fullPath = this.validatePath(args.file_path);

          const stats = await fs.stat(fullPath);
          if (stats.size > 1_000_000) {
            return {
              success: false,
              error: {
                code: "FILE_TOO_LARGE",
                message: `File is ${(stats.size / 1_000_000).toFixed(1)}MB. Max is 1MB.`,
                retryable: false,
                suggestion: "Try reading a smaller file or use a specific range."
              }
            };
          }

          const encoding = (args.encoding || "utf-8") as BufferEncoding;
          const content = await fs.readFile(fullPath, encoding);

          const ext = path.extname(fullPath).toLowerCase();

          // Parse CSV files into structured data
          if (ext === ".csv") {
            const records = csvParse(content, { columns: true, skip_empty_lines: true });
            return {
              success: true,
              data: {
                format: "csv",
                rowCount: records.length,
                columns: Object.keys(records[0] || {}),
                rows: records.slice(0, 50)  // Cap at 50 rows
              }
            };
          }

          // Parse JSON files
          if (ext === ".json") {
            const parsed = JSON.parse(content);
            const truncated = JSON.stringify(parsed, null, 2).substring(0, 5000);
            return {
              success: true,
              data: { format: "json", content: JSON.parse(truncated + (truncated.length >= 5000 ? "..." : "")) }
            };
          }

          return {
            success: true,
            data: {
              format: ext.slice(1),
              content: content.substring(0, 10000),  // Cap at 10K chars
              truncated: content.length > 10000
            }
          };
        } catch (error: any) {
          return {
            success: false,
            error: {
              code: error.code === "ENOENT" ? "FILE_NOT_FOUND" : "FILE_READ_ERROR",
              message: error.message,
              retryable: false,
              suggestion: error.code === "ENOENT"
                ? "Check the file path. Use list_files to see available files."
                : "Check file permissions."
            }
          };
        }
      }
    };
  }

  getWriteFileTool() {
    return {
      schema: {
        type: "function",
        function: {
          name: "write_file",
          description: `Write content to a file. Creates the file if it does not exist.
            Overwrites existing content. Supports .txt, .json, .csv, .md, .ts, .js files.
            Maximum content size: 500KB.`,
          parameters: {
            type: "object",
            properties: {
              file_path: {
                type: "string",
                description: "Relative path for the file"
              },
              content: {
                type: "string",
                description: "Content to write to the file"
              },
              append: {
                type: "boolean",
                description: "If true, append to existing file instead of overwriting. Default: false"
              }
            },
            required: ["file_path", "content"]
          }
        }
      },

      handler: async (args: { file_path: string; content: string; append?: boolean }): Promise<ToolResult> => {
        try {
          const fullPath = this.validatePath(args.file_path);

          if (args.content.length > 500_000) {
            return {
              success: false,
              error: {
                code: "CONTENT_TOO_LARGE",
                message: "Content exceeds 500KB limit.",
                retryable: false
              }
            };
          }

          // Create directory if it does not exist
          await fs.mkdir(path.dirname(fullPath), { recursive: true });

          if (args.append) {
            await fs.appendFile(fullPath, args.content, "utf-8");
          } else {
            await fs.writeFile(fullPath, args.content, "utf-8");
          }

          return {
            success: true,
            data: {
              path: args.file_path,
              size: args.content.length,
              action: args.append ? "appended" : "written"
            }
          };
        } catch (error: any) {
          return {
            success: false,
            error: {
              code: "FILE_WRITE_ERROR",
              message: error.message,
              retryable: false
            }
          };
        }
      }
    };
  }

  getListFilesTool() {
    return {
      schema: {
        type: "function",
        function: {
          name: "list_files",
          description: "List files and directories in a given path. Use to explore the workspace.",
          parameters: {
            type: "object",
            properties: {
              directory: {
                type: "string",
                description: "Relative path to list. Default: root workspace directory."
              }
            }
          }
        }
      },

      handler: async (args: { directory?: string }): Promise<ToolResult> => {
        try {
          const fullPath = this.validatePath(args.directory || ".");
          const entries = await fs.readdir(fullPath, { withFileTypes: true });

          const files = await Promise.all(
            entries.slice(0, 100).map(async (entry) => {
              const entryPath = path.join(fullPath, entry.name);
              const stats = await fs.stat(entryPath).catch(() => null);
              return {
                name: entry.name,
                type: entry.isDirectory() ? "directory" : "file",
                size: stats ? stats.size : 0,
                modified: stats ? stats.mtime.toISOString() : null
              };
            })
          );

          return { success: true, data: { path: args.directory || ".", files } };
        } catch (error: any) {
          return {
            success: false,
            error: {
              code: "LIST_ERROR",
              message: error.message,
              retryable: false
            }
          };
        }
      }
    };
  }

  // PDF reading tool
  getReadPDFTool() {
    return {
      schema: {
        type: "function",
        function: {
          name: "read_pdf",
          description: `Extract text content from a PDF file. Returns plain text.
            Maximum file size: 10MB. For large PDFs, only the first 50 pages are extracted.`,
          parameters: {
            type: "object",
            properties: {
              file_path: { type: "string", description: "Path to the PDF file" },
              max_pages: { type: "number", description: "Max pages to extract. Default: 50." }
            },
            required: ["file_path"]
          }
        }
      },

      handler: async (args: { file_path: string; max_pages?: number }): Promise<ToolResult> => {
        try {
          const fullPath = this.validatePath(args.file_path);
          const buffer = await fs.readFile(fullPath);

          const data = await pdf(buffer, {
            max: args.max_pages || 50
          });

          return {
            success: true,
            data: {
              pages: data.numpages,
              text: data.text.substring(0, 15000),  // Cap at 15K chars
              truncated: data.text.length > 15000
            }
          };
        } catch (error: any) {
          return {
            success: false,
            error: {
              code: "PDF_ERROR",
              message: error.message,
              retryable: false,
              suggestion: "Ensure the file is a valid PDF."
            }
          };
        }
      }
    };
  }
}
```

---

## 7. Browser and Web Scraping Tools

### When Agents Need a Browser

Some information lives on web pages that do not have APIs. Product prices, news articles,
documentation pages, social media profiles -- to access these, agents need browser or
scraping tools.

### Firecrawl: The Modern Approach

Firecrawl is a hosted service that handles all the complexity of web scraping -- JavaScript
rendering, anti-bot bypasses, content extraction -- and returns clean markdown.

```typescript
import axios from "axios";

const firecrawlTool = {
  schema: {
    type: "function",
    function: {
      name: "read_webpage",
      description: `Read and extract the main content from any webpage URL. Returns clean
        markdown text. Use this when you need to read the content of a specific URL.
        Does NOT search the web -- use web_search for that.`,
      parameters: {
        type: "object",
        properties: {
          url: {
            type: "string",
            description: "The full URL to read, e.g., https://example.com/page"
          },
          formats: {
            type: "array",
            items: { type: "string", enum: ["markdown", "links", "html"] },
            description: "What formats to return. Default: ['markdown']"
          }
        },
        required: ["url"]
      }
    }
  },

  handler: async (args: { url: string; formats?: string[] }): Promise<ToolResult> => {
    try {
      const response = await axios.post(
        "https://api.firecrawl.dev/v1/scrape",
        {
          url: args.url,
          formats: args.formats || ["markdown"]
        },
        {
          headers: {
            "Authorization": `Bearer ${process.env.FIRECRAWL_API_KEY}`,
            "Content-Type": "application/json"
          },
          timeout: 30000
        }
      );

      const content = response.data.data;
      return {
        success: true,
        data: {
          title: content.metadata?.title,
          description: content.metadata?.description,
          markdown: content.markdown?.substring(0, 10000),
          links: content.links?.slice(0, 20),
          truncated: (content.markdown?.length || 0) > 10000
        }
      };
    } catch (error: any) {
      return {
        success: false,
        error: {
          code: "SCRAPE_ERROR",
          message: error.message,
          retryable: true,
          suggestion: "Check that the URL is valid and accessible."
        }
      };
    }
  }
};
```

### Playwright: Headless Browser Control

For more complex interactions -- filling forms, clicking buttons, navigating SPAs --
you need a real browser. Playwright is the modern standard.

```typescript
import { chromium, Browser, Page } from "playwright";

class BrowserTools {
  private browser: Browser | null = null;
  private page: Page | null = null;

  async initialize(): Promise<void> {
    this.browser = await chromium.launch({ headless: true });
    const context = await this.browser.newContext({
      userAgent: "Mozilla/5.0 (compatible; AIAgent/1.0)"
    });
    this.page = await context.newPage();
  }

  getNavigateTool() {
    return {
      schema: {
        type: "function",
        function: {
          name: "browser_navigate",
          description: "Navigate the browser to a URL and return the page content.",
          parameters: {
            type: "object",
            properties: {
              url: { type: "string", description: "URL to navigate to" },
              wait_for: {
                type: "string",
                enum: ["load", "domcontentloaded", "networkidle"],
                description: "Wait condition. 'networkidle' waits for no network activity."
              }
            },
            required: ["url"]
          }
        }
      },

      handler: async (args: { url: string; wait_for?: string }): Promise<ToolResult> => {
        if (!this.page) await this.initialize();

        try {
          await this.page!.goto(args.url, {
            waitUntil: (args.wait_for as any) || "domcontentloaded",
            timeout: 30000
          });

          const title = await this.page!.title();
          const text = await this.page!.evaluate(() => {
            return document.body.innerText.substring(0, 8000);
          });

          return {
            success: true,
            data: { title, url: this.page!.url(), text }
          };
        } catch (error: any) {
          return {
            success: false,
            error: {
              code: "NAVIGATION_ERROR",
              message: error.message,
              retryable: true,
              suggestion: "Check the URL and try again."
            }
          };
        }
      }
    };
  }

  getExtractDataTool() {
    return {
      schema: {
        type: "function",
        function: {
          name: "browser_extract",
          description: `Extract structured data from the current page using CSS selectors.
            Navigate to the page first using browser_navigate.`,
          parameters: {
            type: "object",
            properties: {
              selector: {
                type: "string",
                description: "CSS selector to find elements, e.g., '.product-card', 'table tr'"
              },
              attributes: {
                type: "array",
                items: { type: "string" },
                description: "HTML attributes to extract, e.g., ['text', 'href', 'src', 'data-price']"
              },
              limit: {
                type: "number",
                description: "Max elements to extract. Default: 20."
              }
            },
            required: ["selector"]
          }
        }
      },

      handler: async (args: { selector: string; attributes?: string[]; limit?: number }): Promise<ToolResult> => {
        if (!this.page) {
          return {
            success: false,
            error: {
              code: "NO_PAGE",
              message: "No page loaded. Use browser_navigate first.",
              retryable: false
            }
          };
        }

        try {
          const limit = Math.min(args.limit || 20, 50);
          const attrs = args.attributes || ["text"];

          const elements = await this.page.evaluate(
            ({ selector, attrs, limit }) => {
              const els = Array.from(document.querySelectorAll(selector)).slice(0, limit);
              return els.map(el => {
                const result: Record<string, string> = {};
                for (const attr of attrs) {
                  if (attr === "text") {
                    result.text = (el as HTMLElement).innerText?.trim().substring(0, 500) || "";
                  } else if (attr === "href") {
                    result.href = (el as HTMLAnchorElement).href || "";
                  } else {
                    result[attr] = el.getAttribute(attr) || "";
                  }
                }
                return result;
              });
            },
            { selector: args.selector, attrs, limit }
          );

          return {
            success: true,
            data: { count: elements.length, elements }
          };
        } catch (error: any) {
          return {
            success: false,
            error: {
              code: "EXTRACT_ERROR",
              message: error.message,
              retryable: false,
              suggestion: "Check the CSS selector syntax."
            }
          };
        }
      }
    };
  }

  async cleanup(): Promise<void> {
    await this.browser?.close();
  }
}
```

---

## 8. Code Execution Tools

### The Most Powerful and Most Dangerous Tool

Code execution tools let an LLM write code AND run it. This enables agents to:
- Perform complex calculations
- Process data with arbitrary logic
- Generate charts and visualizations
- Run data analysis pipelines

The danger: if an LLM can execute arbitrary code, it can also `rm -rf /`, send your
data to a remote server, or mine cryptocurrency. Sandboxing is not optional.

### E2B: Cloud-Based Code Sandboxes

E2B provides lightweight, isolated cloud sandboxes for code execution. Each sandbox
is a fresh microVM that is destroyed after use.

```typescript
import { Sandbox } from "@e2b/code-interpreter";

const codeExecutionTool = {
  schema: {
    type: "function",
    function: {
      name: "execute_code",
      description: `Execute Python or JavaScript code in a secure sandbox.
        The sandbox has internet access and common libraries (numpy, pandas, requests).
        Use this for calculations, data processing, or generating outputs.
        Each execution starts with a fresh environment.
        Execution timeout: 30 seconds.`,
      parameters: {
        type: "object",
        properties: {
          code: {
            type: "string",
            description: "The code to execute"
          },
          language: {
            type: "string",
            enum: ["python", "javascript"],
            description: "Programming language. Default: python"
          }
        },
        required: ["code"]
      }
    }
  },

  handler: async (args: { code: string; language?: string }): Promise<ToolResult> => {
    let sandbox: Sandbox | null = null;

    try {
      sandbox = await Sandbox.create({
        timeoutMs: 30000
      });

      const execution = await sandbox.runCode(args.code, {
        language: args.language || "python"
      });

      return {
        success: true,
        data: {
          stdout: execution.logs.stdout.join("\n").substring(0, 5000),
          stderr: execution.logs.stderr.join("\n").substring(0, 2000),
          results: execution.results?.map((r: any) => ({
            type: r.type,
            text: r.text?.substring(0, 3000),
            // If the result is an image (chart), include base64
            png: r.png ? `data:image/png;base64,${r.png.substring(0, 50000)}` : undefined
          }))
        }
      };
    } catch (error: any) {
      return {
        success: false,
        error: {
          code: "EXECUTION_ERROR",
          message: error.message,
          retryable: true,
          suggestion: "Check the code for syntax errors and try again."
        }
      };
    } finally {
      await sandbox?.kill();
    }
  }
};
```

### Docker-Based Execution for Self-Hosted

If you need to self-host code execution (for compliance, cost, or latency reasons),
Docker provides sandboxing:

```typescript
import { exec } from "child_process";
import { promisify } from "util";
import fs from "fs/promises";
import path from "path";
import { v4 as uuid } from "uuid";

const execAsync = promisify(exec);

class DockerCodeExecutor {
  private readonly tempDir = "/tmp/code-execution";
  private readonly timeoutMs = 30000;
  private readonly memoryLimit = "256m";
  private readonly cpuLimit = "0.5";

  async execute(code: string, language: "python" | "javascript"): Promise<ToolResult> {
    const executionId = uuid();
    const workDir = path.join(this.tempDir, executionId);
    await fs.mkdir(workDir, { recursive: true });

    try {
      // Write the code to a file
      const ext = language === "python" ? "py" : "js";
      const filename = `code.${ext}`;
      await fs.writeFile(path.join(workDir, filename), code);

      // Build the Docker command with resource limits
      const image = language === "python" ? "python:3.12-slim" : "node:20-slim";
      const runCmd = language === "python" ? `python /code/${filename}` : `node /code/${filename}`;

      const dockerCmd = [
        "docker", "run",
        "--rm",                                // Remove container after execution
        "--network=none",                      // NO network access
        `--memory=${this.memoryLimit}`,         // Memory limit
        `--cpus=${this.cpuLimit}`,              // CPU limit
        "--read-only",                          // Read-only filesystem
        "--tmpfs=/tmp:size=50m",               // Small writable tmp
        "-v", `${workDir}:/code:ro`,            // Mount code read-only
        "--security-opt=no-new-privileges",     // No privilege escalation
        image,
        "sh", "-c", runCmd
      ].join(" ");

      const { stdout, stderr } = await execAsync(dockerCmd, {
        timeout: this.timeoutMs,
        maxBuffer: 1024 * 1024  // 1MB output limit
      });

      return {
        success: true,
        data: {
          stdout: stdout.substring(0, 5000),
          stderr: stderr.substring(0, 2000)
        }
      };
    } catch (error: any) {
      return {
        success: false,
        error: {
          code: error.killed ? "TIMEOUT" : "EXECUTION_ERROR",
          message: error.killed ? "Code execution timed out (30s limit)" : error.message,
          retryable: !error.killed,
          suggestion: error.killed
            ? "The code took too long. Optimize it or break it into smaller steps."
            : "Fix the code error and try again."
        }
      };
    } finally {
      // Clean up
      await fs.rm(workDir, { recursive: true, force: true });
    }
  }
}
```

### Security Considerations for Code Execution

| Threat | Mitigation |
|--------|-----------|
| Arbitrary file access | Read-only filesystem, no volume mounts |
| Network exfiltration | `--network=none` in Docker |
| Resource exhaustion | Memory and CPU limits |
| Infinite loops | Execution timeout (30s) |
| Privilege escalation | Run as non-root, `no-new-privileges` |
| Fork bombs | PID limit (`--pids-limit=50`) |
| Output flooding | Max buffer on stdout/stderr |
| Package installation | Pre-built images with allowed packages only |

---

## 9. Parallel Tool Calling

### What Is Parallel Tool Calling

When an LLM needs to call multiple tools that are independent of each other, it can
request them all in a single response. Your code then executes them simultaneously
instead of sequentially.

```
┌──────────────────────────────────────────────────────────────────────────┐
│                    PARALLEL vs SEQUENTIAL TOOL EXECUTION                 │
│                                                                          │
│   SEQUENTIAL (slow):                                                     │
│   ┌───────┐    ┌───────┐    ┌───────┐    ┌───────┐                      │
│   │ Call 1 │───>│ Wait  │───>│ Call 2 │───>│ Wait  │───> Total: 6s       │
│   │ 1.5s   │    │ 1.5s  │    │ 1.5s  │    │ 1.5s  │                     │
│   └───────┘    └───────┘    └───────┘    └───────┘                      │
│                                                                          │
│   PARALLEL (fast):                                                       │
│   ┌───────┐                                                              │
│   │ Call 1 │──┐                                                          │
│   │ 1.5s   │  │                                                          │
│   └───────┘  ├──> All complete ──> Total: 1.5s (4x faster!)             │
│   ┌───────┐  │                                                          │
│   │ Call 2 │──┘                                                          │
│   │ 1.2s   │                                                             │
│   └───────┘                                                              │
│                                                                          │
└──────────────────────────────────────────────────────────────────────────┘
```

### How OpenAI Parallel Tool Calling Works

When GPT-4o decides to call multiple tools, it returns all of them in a single
response. Your code should detect this and execute them concurrently:

```typescript
async function handleParallelToolCalls(
  message: OpenAI.Chat.ChatCompletionMessage,
  toolHandlers: Record<string, (args: any) => Promise<ToolResult>>
): Promise<OpenAI.Chat.ChatCompletionToolMessageParam[]> {
  if (!message.tool_calls || message.tool_calls.length === 0) {
    return [];
  }

  // Execute ALL tool calls in parallel using Promise.all
  const results = await Promise.all(
    message.tool_calls.map(async (toolCall) => {
      const handler = toolHandlers[toolCall.function.name];

      if (!handler) {
        return {
          tool_call_id: toolCall.id,
          role: "tool" as const,
          content: JSON.stringify({
            success: false,
            error: { message: `Unknown tool: ${toolCall.function.name}` }
          })
        };
      }

      try {
        const args = JSON.parse(toolCall.function.arguments);
        const result = await handler(args);
        return {
          tool_call_id: toolCall.id,
          role: "tool" as const,
          content: JSON.stringify(result)
        };
      } catch (error: any) {
        return {
          tool_call_id: toolCall.id,
          role: "tool" as const,
          content: JSON.stringify({
            success: false,
            error: { message: error.message }
          })
        };
      }
    })
  );

  return results;
}
```

### Parallel Execution with Dependency Resolution

Sometimes tools have dependencies: you need the result of tool A to call tool B.
A dependency resolver handles this:

```typescript
interface ToolCallWithDeps {
  id: string;
  name: string;
  args: any;
  dependsOn?: string[];  // IDs of tool calls this one depends on
}

async function executeWithDependencies(
  calls: ToolCallWithDeps[],
  handlers: Record<string, (args: any) => Promise<ToolResult>>
): Promise<Map<string, ToolResult>> {
  const results = new Map<string, ToolResult>();
  const pending = new Set(calls.map(c => c.id));

  while (pending.size > 0) {
    // Find calls whose dependencies are all resolved
    const ready = calls.filter(call =>
      pending.has(call.id) &&
      (!call.dependsOn || call.dependsOn.every(dep => results.has(dep)))
    );

    if (ready.length === 0 && pending.size > 0) {
      throw new Error("Circular dependency detected in tool calls");
    }

    // Execute all ready calls in parallel
    const batch = await Promise.all(
      ready.map(async (call) => {
        const handler = handlers[call.name];
        const result = await handler(call.args);
        return { id: call.id, result };
      })
    );

    for (const { id, result } of batch) {
      results.set(id, result);
      pending.delete(id);
    }
  }

  return results;
}
```

### When to Use Parallel Calling

| Scenario | Parallel? | Reason |
|----------|----------|--------|
| Weather for 3 cities | Yes | Independent, no data dependencies |
| Search + database query | Yes | If queries are independent |
| Search then summarize | No | Summarize depends on search results |
| Fetch user, then their orders | No | Orders query needs user ID |
| Send 5 notifications | Yes | Each is independent |
| Validate data, then save | No | Save depends on validation |

---

## 10. Tool Selection and Routing

### How Models Choose Tools

When you give an LLM access to tools, it uses several signals to decide which one
to call:

1. **Tool name** -- The strongest signal. A well-named tool is selected more often.
2. **Tool description** -- The model reads this to understand when to use the tool.
3. **Parameter descriptions** -- Help the model understand what data the tool needs.
4. **Conversation context** -- What the user asked determines the intent.
5. **Previous tool results** -- Inform the next tool choice in multi-step flows.

```
┌──────────────────────────────────────────────────────────────────────┐
│                    TOOL SELECTION DECISION FLOW                       │
│                                                                      │
│   User Query: "What was Apple's revenue last quarter?"               │
│                       │                                              │
│                       v                                              │
│   ┌─────────────────────────────────┐                                │
│   │  LLM evaluates available tools  │                                │
│   └─────────────────┬───────────────┘                                │
│                     │                                                │
│       ┌─────────────┼─────────────┐                                  │
│       v             v             v                                  │
│   ┌─────────┐ ┌──────────┐ ┌──────────┐                             │
│   │ search  │ │ database │ │ calculator│                             │
│   │ web     │ │ query    │ │          │                              │
│   │         │ │          │ │          │                              │
│   │ Score:  │ │ Score:   │ │ Score:   │                              │
│   │ HIGH    │ │ LOW      │ │ NONE     │                              │
│   │ (recent │ │ (no      │ │ (not a   │                              │
│   │  data)  │ │  revenue │ │  math    │                              │
│   │         │ │  table)  │ │  problem)│                              │
│   └────┬────┘ └──────────┘ └──────────┘                              │
│        │                                                             │
│        v                                                             │
│   Selected: web_search("Apple revenue Q4 2025")                      │
│                                                                      │
└──────────────────────────────────────────────────────────────────────┘
```

### The "Too Many Tools" Problem

When you give a model more than 15-20 tools, accuracy drops. The model:
- Picks the wrong tool more often
- Generates incorrect arguments
- Sometimes ignores tools and answers from its training data instead

**Solutions to the too many tools problem:**

**1. Tool Categories (Two-Step Selection):**

```typescript
// Instead of giving 50 tools, give categories first
const toolCategories = {
  type: "function",
  function: {
    name: "select_tool_category",
    description: `Select the category of tool you need. This will give you access to
      the specific tools in that category.`,
    parameters: {
      type: "object",
      properties: {
        category: {
          type: "string",
          enum: ["search", "database", "file_management", "communication", "calculation"],
          description: `Which category of tools do you need?
            - search: web search, URL reading, news search
            - database: query data, create records, update records
            - file_management: read/write/list files
            - communication: send email, send Slack message
            - calculation: math, code execution, data analysis`
        }
      },
      required: ["category"]
    }
  }
};

// Then provide only the tools in the selected category
const toolsByCategory: Record<string, any[]> = {
  search: [webSearchTool, readURLTool, newsSearchTool],
  database: [queryDBTool, insertRecordTool, updateRecordTool],
  file_management: [readFileTool, writeFileTool, listFilesTool],
  communication: [sendEmailTool, sendSlackTool],
  calculation: [calculatorTool, codeExecutionTool]
};
```

**2. Semantic Tool Routing:**

```typescript
import OpenAI from "openai";

class SemanticToolRouter {
  private client: OpenAI;
  private toolEmbeddings: Map<string, number[]> = new Map();

  constructor(client: OpenAI) {
    this.client = client;
  }

  async indexTools(tools: ToolDefinition[]): Promise<void> {
    for (const tool of tools) {
      const text = `${tool.name}: ${tool.description}`;
      const embedding = await this.getEmbedding(text);
      this.toolEmbeddings.set(tool.name, embedding);
    }
  }

  async selectRelevantTools(
    query: string,
    allTools: ToolDefinition[],
    topK: number = 5
  ): Promise<ToolDefinition[]> {
    const queryEmbedding = await this.getEmbedding(query);

    // Score each tool by cosine similarity to the query
    const scored = allTools.map(tool => ({
      tool,
      score: this.cosineSimilarity(
        queryEmbedding,
        this.toolEmbeddings.get(tool.name)!
      )
    }));

    // Return top-K most relevant tools
    scored.sort((a, b) => b.score - a.score);
    return scored.slice(0, topK).map(s => s.tool);
  }

  private async getEmbedding(text: string): Promise<number[]> {
    const response = await this.client.embeddings.create({
      model: "text-embedding-3-small",
      input: text
    });
    return response.data[0].embedding;
  }

  private cosineSimilarity(a: number[], b: number[]): number {
    let dotProduct = 0, normA = 0, normB = 0;
    for (let i = 0; i < a.length; i++) {
      dotProduct += a[i] * b[i];
      normA += a[i] * a[i];
      normB += b[i] * b[i];
    }
    return dotProduct / (Math.sqrt(normA) * Math.sqrt(normB));
  }
}
```

**3. Dynamic Tool Loading:**

```typescript
// Only load tools that are relevant to the current conversation turn
async function getToolsForQuery(
  query: string,
  router: SemanticToolRouter,
  allTools: ToolDefinition[]
): Promise<ToolDefinition[]> {
  // Always include "core" tools
  const coreTools = allTools.filter(t =>
    ["web_search", "read_file", "execute_code"].includes(t.name)
  );

  // Dynamically select additional relevant tools
  const dynamicTools = await router.selectRelevantTools(
    query,
    allTools.filter(t => !coreTools.includes(t)),
    5  // Pick 5 most relevant additional tools
  );

  return [...coreTools, ...dynamicTools];
}
```

### Tool Descriptions as Ranking Signals

The quality of your tool descriptions directly impacts selection accuracy. Here is
a before/after that shows the difference:

```
BEFORE (vague descriptions, 60% selection accuracy):

  search:      "Searches for stuff"
  calculator:  "Does math"
  database:    "Accesses data"

AFTER (specific descriptions, 95% selection accuracy):

  web_search:  "Search the internet for current information including news,
                prices, events, and facts that may have changed after 2024.
                Returns web page titles, URLs, and content snippets.
                Use when the user asks about recent events or real-time data.
                Do NOT use for historical facts or general knowledge."

  calculator:  "Perform mathematical calculations including arithmetic,
                percentages, unit conversions, and financial calculations.
                Use when the user asks to compute, calculate, or figure out
                a numerical answer. Returns the computed result."

  query_database: "Query the internal product database to find products,
                   check inventory, look up orders, or find customer info.
                   Use when the user asks about OUR products, orders, or
                   customers. Do NOT use for general web information."
```

---

## 11. Code Examples

### Beginner: OpenAI Function Calling with Weather Tool

A complete, runnable example of function calling with OpenAI.

```typescript
// beginner-weather-tool.ts
import OpenAI from "openai";
import axios from "axios";

const client = new OpenAI();

// Step 1: Define the tool
const tools: OpenAI.Chat.ChatCompletionTool[] = [
  {
    type: "function",
    function: {
      name: "get_current_weather",
      description: `Get the current weather for a city. Returns temperature, conditions,
        humidity, and wind speed. Use when the user asks about current weather.`,
      parameters: {
        type: "object",
        properties: {
          city: {
            type: "string",
            description: "City name, e.g., 'Mumbai', 'London', 'New York'"
          },
          units: {
            type: "string",
            enum: ["celsius", "fahrenheit"],
            description: "Temperature units. Use celsius for non-US cities."
          }
        },
        required: ["city"]
      }
    }
  }
];

// Step 2: Implement the tool handler
async function getWeather(city: string, units: string = "celsius"): Promise<any> {
  // Using OpenWeatherMap API as an example
  const apiKey = process.env.OPENWEATHER_API_KEY;
  const unitParam = units === "celsius" ? "metric" : "imperial";

  const response = await axios.get(
    `https://api.openweathermap.org/data/2.5/weather`, {
      params: { q: city, appid: apiKey, units: unitParam }
    }
  );

  const data = response.data;
  return {
    city: data.name,
    country: data.sys.country,
    temperature: data.main.temp,
    feels_like: data.main.feels_like,
    humidity: data.main.humidity,
    conditions: data.weather[0].description,
    wind_speed: data.wind.speed,
    units: units
  };
}

// Step 3: Run the tool loop
async function chat(userMessage: string): Promise<string> {
  const messages: OpenAI.Chat.ChatCompletionMessageParam[] = [
    {
      role: "system",
      content: "You are a helpful weather assistant. Use the weather tool to get accurate data."
    },
    { role: "user", content: userMessage }
  ];

  // First API call -- model decides whether to use a tool
  let response = await client.chat.completions.create({
    model: "gpt-4o",
    messages,
    tools,
    tool_choice: "auto"
  });

  let assistantMessage = response.choices[0].message;

  // Tool call loop
  while (assistantMessage.tool_calls && assistantMessage.tool_calls.length > 0) {
    // Add assistant's response (with tool calls) to messages
    messages.push(assistantMessage);

    // Execute each tool call
    for (const toolCall of assistantMessage.tool_calls) {
      console.log(`Calling tool: ${toolCall.function.name}`);
      console.log(`Arguments: ${toolCall.function.arguments}`);

      const args = JSON.parse(toolCall.function.arguments);

      let result: any;
      if (toolCall.function.name === "get_current_weather") {
        result = await getWeather(args.city, args.units);
      } else {
        result = { error: `Unknown tool: ${toolCall.function.name}` };
      }

      // Add tool result to messages
      messages.push({
        role: "tool",
        tool_call_id: toolCall.id,
        content: JSON.stringify(result)
      });
    }

    // Send updated messages back to the model
    response = await client.chat.completions.create({
      model: "gpt-4o",
      messages,
      tools,
      tool_choice: "auto"
    });

    assistantMessage = response.choices[0].message;
  }

  return assistantMessage.content || "I could not generate a response.";
}

// Step 4: Test it
async function main() {
  console.log(await chat("What is the weather like in Mumbai right now?"));
  console.log("---");
  console.log(await chat("Compare the weather in London and Tokyo"));
  // ^ This will trigger TWO parallel tool calls!
}

main().catch(console.error);
```

### Beginner: Anthropic Tool Use

The same concept, but with Anthropic's API:

```typescript
// beginner-anthropic-tool.ts
import Anthropic from "@anthropic-ai/sdk";

const client = new Anthropic();

const tools: Anthropic.Tool[] = [
  {
    name: "calculate",
    description: `Perform a mathematical calculation. Supports basic arithmetic (+, -, *, /),
      percentages, exponents, and common functions (sqrt, abs, round).
      Use when the user asks to compute, calculate, or figure out a number.`,
    input_schema: {
      type: "object" as const,
      properties: {
        expression: {
          type: "string",
          description: "Mathematical expression to evaluate, e.g., '(15 * 30) + 200'"
        }
      },
      required: ["expression"]
    }
  }
];

function safeCalculate(expression: string): number {
  // SECURITY: Only allow safe math characters
  const sanitized = expression.replace(/[^0-9+\-*/().%\s]/g, "");
  if (sanitized !== expression.trim()) {
    throw new Error("Expression contains invalid characters");
  }
  // Use Function constructor with strict scope (still safer than eval)
  const fn = new Function(`"use strict"; return (${sanitized})`);
  const result = fn();
  if (typeof result !== "number" || !isFinite(result)) {
    throw new Error("Expression did not produce a valid number");
  }
  return result;
}

async function chatWithClaude(userMessage: string): Promise<string> {
  const messages: Anthropic.MessageParam[] = [
    { role: "user", content: userMessage }
  ];

  let response = await client.messages.create({
    model: "claude-sonnet-4-20250514",
    max_tokens: 1024,
    tools,
    messages
  });

  // Tool call loop -- Anthropic uses stop_reason
  while (response.stop_reason === "tool_use") {
    // Collect all content blocks
    const assistantContent = response.content;
    messages.push({ role: "assistant", content: assistantContent });

    // Process tool use blocks
    const toolResults: Anthropic.ToolResultBlockParam[] = [];

    for (const block of assistantContent) {
      if (block.type === "tool_use") {
        console.log(`Tool call: ${block.name}(${JSON.stringify(block.input)})`);

        try {
          const input = block.input as { expression: string };
          const result = safeCalculate(input.expression);
          toolResults.push({
            type: "tool_result",
            tool_use_id: block.id,
            content: JSON.stringify({ result })
          });
        } catch (error: any) {
          toolResults.push({
            type: "tool_result",
            tool_use_id: block.id,
            content: JSON.stringify({ error: error.message }),
            is_error: true
          });
        }
      }
    }

    messages.push({ role: "user", content: toolResults });

    response = await client.messages.create({
      model: "claude-sonnet-4-20250514",
      max_tokens: 1024,
      tools,
      messages
    });
  }

  // Extract text from final response
  const textBlocks = response.content.filter(b => b.type === "text");
  return textBlocks.map(b => b.text).join("\n");
}

async function main() {
  console.log(await chatWithClaude("What is 15% of 2500?"));
  console.log("---");
  console.log(await chatWithClaude("If I invest $10,000 at 7% annual return for 10 years, how much will I have?"));
}

main().catch(console.error);
```

### Intermediate: Multi-Tool Agent

An agent with search, calculator, and database tools working together:

```typescript
// intermediate-multi-tool-agent.ts
import OpenAI from "openai";

const client = new OpenAI();

// --- Tool Definitions ---

const tools: OpenAI.Chat.ChatCompletionTool[] = [
  {
    type: "function",
    function: {
      name: "web_search",
      description: `Search the web for current information. Use for recent events,
        real-time data, or facts you're not sure about.`,
      parameters: {
        type: "object",
        properties: {
          query: { type: "string", description: "Search query" }
        },
        required: ["query"]
      }
    }
  },
  {
    type: "function",
    function: {
      name: "calculate",
      description: `Perform mathematical calculations. Supports basic arithmetic,
        percentages, and financial calculations.`,
      parameters: {
        type: "object",
        properties: {
          expression: { type: "string", description: "Math expression to evaluate" }
        },
        required: ["expression"]
      }
    }
  },
  {
    type: "function",
    function: {
      name: "query_products",
      description: `Query our product database. Returns product info including name,
        price, stock, and category.`,
      parameters: {
        type: "object",
        properties: {
          category: {
            type: "string",
            enum: ["electronics", "clothing", "books", "home"],
            description: "Product category"
          },
          max_price: { type: "number", description: "Maximum price filter" },
          in_stock: { type: "boolean", description: "Only show in-stock items" },
          search: { type: "string", description: "Text search in product name" }
        }
      }
    }
  },
  {
    type: "function",
    function: {
      name: "save_note",
      description: `Save a note or finding for the user. Use when you've found
        important information the user might want to reference later.`,
      parameters: {
        type: "object",
        properties: {
          title: { type: "string", description: "Short title for the note" },
          content: { type: "string", description: "The note content" },
          tags: {
            type: "array",
            items: { type: "string" },
            description: "Tags for categorization"
          }
        },
        required: ["title", "content"]
      }
    }
  }
];

// --- Tool Handlers ---

const toolHandlers: Record<string, (args: any) => Promise<any>> = {
  web_search: async (args: { query: string }) => {
    // In production, use Tavily or Brave Search
    // Simulated for demonstration
    console.log(`  [Search] Querying: "${args.query}"`);
    return {
      results: [
        {
          title: `Search result for: ${args.query}`,
          snippet: "This would be a real search result in production.",
          url: "https://example.com"
        }
      ]
    };
  },

  calculate: async (args: { expression: string }) => {
    console.log(`  [Calculate] Expression: ${args.expression}`);
    const sanitized = args.expression.replace(/[^0-9+\-*/().%\s]/g, "");
    try {
      const result = new Function(`"use strict"; return (${sanitized})`)();
      return { expression: args.expression, result };
    } catch {
      return { error: "Invalid expression" };
    }
  },

  query_products: async (args: any) => {
    console.log(`  [Database] Querying products:`, args);
    // In production, this queries MongoDB/PostgreSQL
    // Simulated product data
    const products = [
      { name: "Wireless Headphones", price: 79.99, stock: 45, category: "electronics" },
      { name: "Bluetooth Speaker", price: 49.99, stock: 120, category: "electronics" },
      { name: "USB-C Cable Pack", price: 14.99, stock: 500, category: "electronics" },
      { name: "Laptop Stand", price: 34.99, stock: 0, category: "electronics" }
    ];

    let filtered = products;
    if (args.category) filtered = filtered.filter(p => p.category === args.category);
    if (args.max_price) filtered = filtered.filter(p => p.price <= args.max_price);
    if (args.in_stock) filtered = filtered.filter(p => p.stock > 0);
    if (args.search) {
      const search = args.search.toLowerCase();
      filtered = filtered.filter(p => p.name.toLowerCase().includes(search));
    }

    return { products: filtered, total: filtered.length };
  },

  save_note: async (args: { title: string; content: string; tags?: string[] }) => {
    console.log(`  [Note] Saving: "${args.title}"`);
    // In production, save to database
    return { saved: true, id: `note_${Date.now()}`, title: args.title };
  }
};

// --- Agent Loop ---

async function runAgent(userQuery: string): Promise<string> {
  console.log(`\nUser: ${userQuery}\n`);

  const messages: OpenAI.Chat.ChatCompletionMessageParam[] = [
    {
      role: "system",
      content: `You are a helpful shopping assistant with access to our product database,
        web search, a calculator, and note-taking.
        When comparing prices or calculating totals, always use the calculator tool.
        When the user asks about products, query the database first.
        Save important findings as notes when appropriate.`
    },
    { role: "user", content: userQuery }
  ];

  let iterations = 0;
  const maxIterations = 10;

  while (iterations < maxIterations) {
    iterations++;

    const response = await client.chat.completions.create({
      model: "gpt-4o",
      messages,
      tools,
      tool_choice: "auto"
    });

    const message = response.choices[0].message;

    if (!message.tool_calls || message.tool_calls.length === 0) {
      console.log(`\nAssistant (after ${iterations} iteration(s)):`);
      return message.content || "";
    }

    messages.push(message);

    // Execute tools in parallel
    console.log(`  Iteration ${iterations}: ${message.tool_calls.length} tool call(s)`);

    const results = await Promise.all(
      message.tool_calls.map(async (toolCall) => {
        const handler = toolHandlers[toolCall.function.name];
        const args = JSON.parse(toolCall.function.arguments);
        const result = handler ? await handler(args) : { error: "Unknown tool" };

        return {
          role: "tool" as const,
          tool_call_id: toolCall.id,
          content: JSON.stringify(result)
        };
      })
    );

    messages.push(...results);
  }

  return "I was unable to complete the task within the iteration limit.";
}

// --- Test ---
async function main() {
  // Simple query -- single tool call
  console.log(await runAgent("Show me electronics under $50 that are in stock"));

  // Complex query -- multiple tool calls
  console.log(await runAgent(
    "Find our cheapest electronics product, calculate the price with 18% GST, " +
    "and save the result as a note"
  ));
}

main().catch(console.error);
```

### Advanced: Dynamic Tool Registry

A production-grade tool registry that supports dynamic registration, validation,
middleware (logging, timing, retries), and sandboxed execution:

```typescript
// advanced-tool-registry.ts
import { EventEmitter } from "events";
import { z, ZodSchema } from "zod";

// --- Types ---

interface ToolDefinition {
  name: string;
  description: string;
  parameters: Record<string, any>;  // JSON Schema
  handler: (args: any) => Promise<any>;
  validation?: ZodSchema;           // Runtime validation
  timeout?: number;                 // ms, default 30000
  retries?: number;                 // default 0
  rateLimit?: { max: number; windowMs: number };
  requiresAuth?: boolean;
  tags?: string[];
}

interface ToolExecutionResult {
  success: boolean;
  data?: any;
  error?: { code: string; message: string; retryable: boolean };
  metadata: {
    toolName: string;
    executionTimeMs: number;
    attempt: number;
    timestamp: string;
  };
}

interface ToolMiddleware {
  name: string;
  before?: (toolName: string, args: any) => Promise<any>;  // Can modify args
  after?: (toolName: string, result: ToolExecutionResult) => Promise<ToolExecutionResult>;
  onError?: (toolName: string, error: Error) => Promise<void>;
}

// --- Tool Registry ---

class ToolRegistry extends EventEmitter {
  private tools = new Map<string, ToolDefinition>();
  private middleware: ToolMiddleware[] = [];
  private rateLimiters = new Map<string, { timestamps: number[] }>();
  private executionLog: ToolExecutionResult[] = [];

  // Register a tool
  register(tool: ToolDefinition): void {
    if (this.tools.has(tool.name)) {
      throw new Error(`Tool "${tool.name}" is already registered`);
    }

    // Validate tool definition
    if (!tool.name.match(/^[a-z][a-z0-9_]*$/)) {
      throw new Error(`Tool name "${tool.name}" must be lowercase with underscores`);
    }
    if (!tool.description || tool.description.length < 20) {
      throw new Error(`Tool "${tool.name}" description must be at least 20 characters`);
    }

    this.tools.set(tool.name, tool);
    this.emit("tool:registered", tool.name);
  }

  // Unregister a tool
  unregister(name: string): boolean {
    const existed = this.tools.delete(name);
    if (existed) this.emit("tool:unregistered", name);
    return existed;
  }

  // Add middleware
  use(middleware: ToolMiddleware): void {
    this.middleware.push(middleware);
  }

  // Get schemas for the LLM (OpenAI format)
  getSchemas(filter?: { tags?: string[] }): any[] {
    let tools = Array.from(this.tools.values());

    if (filter?.tags) {
      tools = tools.filter(t =>
        t.tags?.some(tag => filter.tags!.includes(tag))
      );
    }

    return tools.map(tool => ({
      type: "function",
      function: {
        name: tool.name,
        description: tool.description,
        parameters: tool.parameters
      }
    }));
  }

  // Execute a tool
  async execute(name: string, args: any): Promise<ToolExecutionResult> {
    const tool = this.tools.get(name);
    if (!tool) {
      return {
        success: false,
        error: {
          code: "TOOL_NOT_FOUND",
          message: `Tool "${name}" is not registered. Available tools: ${Array.from(this.tools.keys()).join(", ")}`,
          retryable: false
        },
        metadata: {
          toolName: name,
          executionTimeMs: 0,
          attempt: 0,
          timestamp: new Date().toISOString()
        }
      };
    }

    // Check rate limit
    if (tool.rateLimit) {
      const rateLimitResult = this.checkRateLimit(name, tool.rateLimit);
      if (!rateLimitResult.allowed) {
        return {
          success: false,
          error: {
            code: "RATE_LIMITED",
            message: `Tool "${name}" is rate limited. Try again in ${rateLimitResult.retryAfterMs}ms.`,
            retryable: true
          },
          metadata: {
            toolName: name,
            executionTimeMs: 0,
            attempt: 0,
            timestamp: new Date().toISOString()
          }
        };
      }
    }

    // Run middleware "before" hooks
    let processedArgs = args;
    for (const mw of this.middleware) {
      if (mw.before) {
        processedArgs = await mw.before(name, processedArgs) || processedArgs;
      }
    }

    // Validate arguments
    if (tool.validation) {
      const validation = tool.validation.safeParse(processedArgs);
      if (!validation.success) {
        return {
          success: false,
          error: {
            code: "VALIDATION_ERROR",
            message: `Invalid arguments: ${validation.error.message}`,
            retryable: false
          },
          metadata: {
            toolName: name,
            executionTimeMs: 0,
            attempt: 0,
            timestamp: new Date().toISOString()
          }
        };
      }
      processedArgs = validation.data;
    }

    // Execute with retries
    const maxAttempts = (tool.retries || 0) + 1;
    const timeout = tool.timeout || 30000;

    for (let attempt = 1; attempt <= maxAttempts; attempt++) {
      const startTime = Date.now();

      try {
        // Execute with timeout
        const result = await Promise.race([
          tool.handler(processedArgs),
          new Promise((_, reject) =>
            setTimeout(() => reject(new Error("Tool execution timed out")), timeout)
          )
        ]);

        let executionResult: ToolExecutionResult = {
          success: true,
          data: result,
          metadata: {
            toolName: name,
            executionTimeMs: Date.now() - startTime,
            attempt,
            timestamp: new Date().toISOString()
          }
        };

        // Run middleware "after" hooks
        for (const mw of this.middleware) {
          if (mw.after) {
            executionResult = await mw.after(name, executionResult) || executionResult;
          }
        }

        this.executionLog.push(executionResult);
        this.emit("tool:executed", executionResult);
        return executionResult;

      } catch (error: any) {
        // Run middleware "onError" hooks
        for (const mw of this.middleware) {
          if (mw.onError) {
            await mw.onError(name, error);
          }
        }

        if (attempt === maxAttempts) {
          const errorResult: ToolExecutionResult = {
            success: false,
            error: {
              code: error.message.includes("timed out") ? "TIMEOUT" : "EXECUTION_ERROR",
              message: error.message,
              retryable: attempt < maxAttempts
            },
            metadata: {
              toolName: name,
              executionTimeMs: Date.now() - startTime,
              attempt,
              timestamp: new Date().toISOString()
            }
          };

          this.executionLog.push(errorResult);
          this.emit("tool:error", errorResult);
          return errorResult;
        }

        // Exponential backoff before retry
        await new Promise(resolve =>
          setTimeout(resolve, Math.pow(2, attempt) * 1000)
        );
      }
    }

    // Should never reach here, but TypeScript wants a return
    throw new Error("Unreachable");
  }

  // Rate limiting
  private checkRateLimit(
    name: string,
    limit: { max: number; windowMs: number }
  ): { allowed: boolean; retryAfterMs?: number } {
    const now = Date.now();
    let limiter = this.rateLimiters.get(name);
    if (!limiter) {
      limiter = { timestamps: [] };
      this.rateLimiters.set(name, limiter);
    }

    limiter.timestamps = limiter.timestamps.filter(t => t > now - limit.windowMs);

    if (limiter.timestamps.length >= limit.max) {
      const oldestInWindow = limiter.timestamps[0];
      return {
        allowed: false,
        retryAfterMs: oldestInWindow + limit.windowMs - now
      };
    }

    limiter.timestamps.push(now);
    return { allowed: true };
  }

  // Get execution stats
  getStats(): {
    totalExecutions: number;
    successRate: number;
    avgExecutionTimeMs: number;
    byTool: Record<string, { count: number; avgTime: number; errors: number }>;
  } {
    const byTool: Record<string, { count: number; totalTime: number; errors: number }> = {};

    for (const log of this.executionLog) {
      if (!byTool[log.metadata.toolName]) {
        byTool[log.metadata.toolName] = { count: 0, totalTime: 0, errors: 0 };
      }
      byTool[log.metadata.toolName].count++;
      byTool[log.metadata.toolName].totalTime += log.metadata.executionTimeMs;
      if (!log.success) byTool[log.metadata.toolName].errors++;
    }

    const total = this.executionLog.length;
    const successes = this.executionLog.filter(l => l.success).length;
    const totalTime = this.executionLog.reduce((sum, l) => sum + l.metadata.executionTimeMs, 0);

    return {
      totalExecutions: total,
      successRate: total > 0 ? successes / total : 0,
      avgExecutionTimeMs: total > 0 ? totalTime / total : 0,
      byTool: Object.fromEntries(
        Object.entries(byTool).map(([name, stats]) => [
          name,
          {
            count: stats.count,
            avgTime: stats.totalTime / stats.count,
            errors: stats.errors
          }
        ])
      )
    };
  }
}

// --- Built-in Middleware ---

const loggingMiddleware: ToolMiddleware = {
  name: "logging",
  before: async (toolName, args) => {
    console.log(`[TOOL] Calling ${toolName} with args:`, JSON.stringify(args).substring(0, 200));
    return args;
  },
  after: async (toolName, result) => {
    const status = result.success ? "SUCCESS" : "ERROR";
    console.log(`[TOOL] ${toolName} ${status} in ${result.metadata.executionTimeMs}ms`);
    return result;
  },
  onError: async (toolName, error) => {
    console.error(`[TOOL] ${toolName} FAILED:`, error.message);
  }
};

const costTrackingMiddleware: ToolMiddleware = {
  name: "cost_tracking",
  after: async (toolName, result) => {
    // Track costs per tool (API calls, compute time, etc.)
    const costs: Record<string, number> = {
      web_search: 0.01,       // $0.01 per search
      execute_code: 0.005,    // $0.005 per execution
      read_webpage: 0.002,    // $0.002 per scrape
      query_database: 0.0001  // $0.0001 per query
    };

    const cost = costs[toolName] || 0;
    if (cost > 0) {
      result.metadata = {
        ...result.metadata,
        estimatedCost: cost
      } as any;
    }
    return result;
  }
};

// --- Usage Example ---

async function main() {
  const registry = new ToolRegistry();

  // Add middleware
  registry.use(loggingMiddleware);
  registry.use(costTrackingMiddleware);

  // Register tools with validation
  registry.register({
    name: "web_search",
    description: "Search the web for current information. Use for recent events and real-time data.",
    parameters: {
      type: "object",
      properties: {
        query: { type: "string", description: "Search query" },
        max_results: { type: "number", description: "Max results (default 5)" }
      },
      required: ["query"]
    },
    validation: z.object({
      query: z.string().min(1).max(500),
      max_results: z.number().min(1).max(20).optional()
    }),
    handler: async (args) => {
      // Implementation here
      return { results: [`Result for: ${args.query}`] };
    },
    timeout: 15000,
    retries: 2,
    rateLimit: { max: 10, windowMs: 60000 },
    tags: ["search", "external"]
  });

  registry.register({
    name: "calculate",
    description: "Perform mathematical calculations including arithmetic, percentages, and financial math.",
    parameters: {
      type: "object",
      properties: {
        expression: { type: "string", description: "Math expression" }
      },
      required: ["expression"]
    },
    validation: z.object({
      expression: z.string().min(1).max(200)
    }),
    handler: async (args) => {
      const sanitized = args.expression.replace(/[^0-9+\-*/().%\s]/g, "");
      return { result: new Function(`"use strict"; return (${sanitized})`)() };
    },
    timeout: 5000,
    tags: ["math", "local"]
  });

  // Get schemas for LLM
  const schemas = registry.getSchemas();
  console.log("Available tools:", schemas.map(s => s.function.name));

  // Execute a tool
  const result = await registry.execute("web_search", { query: "AI agents 2026" });
  console.log("Result:", result);

  // Get stats
  console.log("Stats:", registry.getStats());
}

main().catch(console.error);
```

### Production: Complete Tool Execution Framework

Putting it all together -- a production framework that handles the full tool calling
lifecycle:

```typescript
// production-tool-framework.ts
import OpenAI from "openai";
import { EventEmitter } from "events";

// --- Configuration ---

interface AgentConfig {
  model: string;
  maxToolIterations: number;
  maxParallelTools: number;
  toolTimeout: number;
  systemPrompt: string;
  debug: boolean;
}

const DEFAULT_CONFIG: AgentConfig = {
  model: "gpt-4o",
  maxToolIterations: 15,
  maxParallelTools: 5,
  toolTimeout: 30000,
  systemPrompt: "You are a helpful assistant with access to various tools.",
  debug: false
};

// --- Conversation State ---

interface ConversationState {
  messages: OpenAI.Chat.ChatCompletionMessageParam[];
  toolCallCount: number;
  totalTokens: number;
  totalCost: number;
  startTime: number;
}

// --- Agent ---

class ProductionAgent extends EventEmitter {
  private client: OpenAI;
  private registry: ToolRegistry;
  private config: AgentConfig;

  constructor(
    client: OpenAI,
    registry: ToolRegistry,
    config: Partial<AgentConfig> = {}
  ) {
    super();
    this.client = client;
    this.registry = registry;
    this.config = { ...DEFAULT_CONFIG, ...config };
  }

  async run(userMessage: string, conversationHistory?: OpenAI.Chat.ChatCompletionMessageParam[]): Promise<{
    response: string;
    toolCalls: number;
    tokens: number;
    cost: number;
    durationMs: number;
  }> {
    const state: ConversationState = {
      messages: [
        { role: "system", content: this.config.systemPrompt },
        ...(conversationHistory || []),
        { role: "user", content: userMessage }
      ],
      toolCallCount: 0,
      totalTokens: 0,
      totalCost: 0,
      startTime: Date.now()
    };

    const tools = this.registry.getSchemas();

    for (let iteration = 0; iteration < this.config.maxToolIterations; iteration++) {
      this.emit("iteration:start", { iteration, toolCallCount: state.toolCallCount });

      // Call the LLM
      const response = await this.client.chat.completions.create({
        model: this.config.model,
        messages: state.messages,
        tools: tools.length > 0 ? tools : undefined,
        tool_choice: tools.length > 0 ? "auto" : undefined
      });

      // Track tokens
      const usage = response.usage;
      if (usage) {
        state.totalTokens += usage.total_tokens;
        // Approximate cost (GPT-4o pricing)
        state.totalCost += (usage.prompt_tokens * 2.5 + usage.completion_tokens * 10) / 1_000_000;
      }

      const message = response.choices[0].message;

      // No tool calls -- we have the final response
      if (!message.tool_calls || message.tool_calls.length === 0) {
        const durationMs = Date.now() - state.startTime;
        this.emit("complete", {
          toolCalls: state.toolCallCount,
          tokens: state.totalTokens,
          cost: state.totalCost,
          durationMs
        });

        return {
          response: message.content || "",
          toolCalls: state.toolCallCount,
          tokens: state.totalTokens,
          cost: state.totalCost,
          durationMs
        };
      }

      // Add assistant message to history
      state.messages.push(message);

      // Execute tool calls (parallel, with concurrency limit)
      const toolCalls = message.tool_calls.slice(0, this.config.maxParallelTools);
      state.toolCallCount += toolCalls.length;

      this.emit("tools:executing", toolCalls.map(tc => tc.function.name));

      const results = await Promise.all(
        toolCalls.map(async (toolCall) => {
          const args = JSON.parse(toolCall.function.arguments);
          const result = await this.registry.execute(toolCall.function.name, args);

          return {
            role: "tool" as const,
            tool_call_id: toolCall.id,
            content: this.formatToolResult(result)
          };
        })
      );

      state.messages.push(...results);
    }

    // Exceeded max iterations
    this.emit("max_iterations_reached", {
      toolCalls: state.toolCallCount,
      iterations: this.config.maxToolIterations
    });

    return {
      response: "I was unable to complete the request within the allowed number of steps. Please try a simpler query.",
      toolCalls: state.toolCallCount,
      tokens: state.totalTokens,
      cost: state.totalCost,
      durationMs: Date.now() - state.startTime
    };
  }

  private formatToolResult(result: ToolExecutionResult): string {
    const formatted = JSON.stringify(
      result.success ? result.data : result.error,
      null,
      result.success ? undefined : 2  // Pretty-print errors
    );

    // Cap result size to avoid token explosion
    if (formatted.length > 4000) {
      return JSON.stringify({
        truncated: true,
        message: "Result was too large. Showing first 3500 characters.",
        data: formatted.substring(0, 3500) + "..."
      });
    }

    return formatted;
  }
}

// --- Example Usage ---

async function main() {
  const client = new OpenAI();
  const registry = new ToolRegistry();
  registry.use(loggingMiddleware);

  // Register your tools here
  // registry.register(weatherTool);
  // registry.register(searchTool);
  // registry.register(databaseTool);

  const agent = new ProductionAgent(client, registry, {
    model: "gpt-4o",
    maxToolIterations: 10,
    systemPrompt: `You are a helpful assistant for an e-commerce platform.
      You can search the web, query the product database, perform calculations,
      and save notes. Always use tools to get accurate data rather than guessing.`
  });

  // Listen to events for monitoring
  agent.on("iteration:start", (data) => {
    console.log(`\n--- Iteration ${data.iteration} (${data.toolCallCount} tool calls so far) ---`);
  });

  agent.on("tools:executing", (toolNames) => {
    console.log(`Executing tools: ${toolNames.join(", ")}`);
  });

  agent.on("complete", (data) => {
    console.log(`\n--- Complete ---`);
    console.log(`Tool calls: ${data.toolCalls}`);
    console.log(`Tokens: ${data.tokens}`);
    console.log(`Cost: $${data.cost.toFixed(4)}`);
    console.log(`Duration: ${data.durationMs}ms`);
  });

  const result = await agent.run("What electronics do we have under $50?");
  console.log("\nResponse:", result.response);
}

main().catch(console.error);
```

---

## 12. Projects

### Mini Project: Three Tools Wired to an LLM

**Objective:** Build a simple agent with weather, calculator, and dictionary tools.

**Requirements:**
1. Implement three tools:
   - `get_weather`: Fetch weather using OpenWeatherMap API
   - `calculate`: Evaluate mathematical expressions safely
   - `define_word`: Look up word definitions using a free dictionary API
2. Wire all three to GPT-4o or Claude using function calling
3. Implement the tool call loop that handles multiple iterations
4. Handle errors gracefully (API down, invalid input, etc.)
5. Support parallel tool calls (e.g., "What's the weather in Mumbai and define 'monsoon'?")

**API suggestions:**
- Weather: OpenWeatherMap free tier (1000 calls/day)
- Dictionary: https://api.dictionaryapi.dev/api/v2/entries/en/{word}
- Calculator: Use `Function` constructor with sanitized input

**Test queries to verify:**
- "What is the weather in London?" (single tool)
- "Define 'ephemeral' and calculate 17 * 23" (parallel tools)
- "What is the weather in a city called 'asdlfkjasldf'?" (error handling)
- "What is 2 + 2?" (should the agent use the calculator or answer directly?)

**Deliverables:**
- Working TypeScript agent with all three tools
- Error handling for each tool
- Console output showing tool calls and results
- At least 5 test queries with expected outputs

---

### Medium Project: Research Assistant

**Objective:** Build a research assistant that can search the web, read URLs, take
structured notes, and produce a summary report.

**Requirements:**
1. Implement five tools:
   - `web_search`: Search the web using Tavily or Brave Search
   - `read_url`: Read and extract content from a URL using Firecrawl or Cheerio
   - `save_note`: Save a research finding with title, content, source URL, and tags
   - `list_notes`: Retrieve all saved notes, optionally filtered by tag
   - `write_report`: Compile notes into a structured markdown report

2. The agent should be able to:
   - Accept a research topic from the user
   - Search for relevant information
   - Read the top results
   - Extract key findings and save them as notes
   - Compile a final report with citations

3. Production features:
   - Rate limiting on the search tool (max 5 searches per minute)
   - Timeout handling for URL reading (30 second max)
   - Token budget tracking (stop researching after $X in API costs)
   - Source deduplication (do not read the same URL twice)

**Test scenario:** "Research the current state of AI agents in 2026. Focus on major
frameworks, common architectures, and production use cases."

**Deliverables:**
- Full TypeScript implementation
- Notes stored in a JSON file or SQLite database
- Generated markdown report from a test research session
- Cost tracking report showing tokens and estimated cost

---

### Advanced Project: Universal API Connector

**Objective:** Build a system where you describe any REST API using an OpenAPI/Swagger
spec (or plain JSON), and the agent can automatically generate tool definitions and
call that API.

**Requirements:**
1. Accept an API specification in one of these formats:
   - OpenAPI 3.0 JSON/YAML
   - Simple JSON config (like the `createAPITool` function from Section 3)
   - Plain English description (use the LLM to generate the tool config)

2. Automatically generate:
   - Tool schemas for the LLM
   - Request builders with proper auth, headers, and parameters
   - Response mappers that extract relevant fields

3. Handle:
   - Multiple authentication methods (API key, Bearer token, Basic auth)
   - Path parameters, query parameters, and request bodies
   - Pagination (auto-follow next pages up to a limit)
   - Error responses with appropriate retry logic

4. Dynamic features:
   - The user can say "Connect to the GitHub API" and the system generates
     tools for common GitHub endpoints
   - The user can say "Add a tool that calls POST /api/orders with body
     {product_id, quantity}" and it is added at runtime
   - Tool usage analytics (which tools are used most, success rates)

**Architecture hint:**

```
User describes API  ──>  LLM generates tool config  ──>  Registry creates tool
                                                              │
User asks question  ──>  LLM selects tool  ──>  Registry executes  ──>  Result
```

**Test scenarios:**
- Connect to the JSONPlaceholder API and fetch posts by a user
- Connect to a weather API and answer weather questions
- Add a custom tool at runtime and use it immediately

**Deliverables:**
- API connector system with OpenAPI spec parser
- Dynamic tool registration and unregistration
- At least 3 different APIs connected and tested
- Admin dashboard showing tool usage stats (can be CLI-based)

---

## 13. Interview Questions

### Q1: What is function calling and how does it work in LLMs?

**Answer:** Function calling is a mechanism where the LLM generates a structured JSON
request describing which function to call and with what arguments, rather than generating
free-form text. The LLM does not execute the function -- your application code receives
the structured request, executes the function, and sends the result back to the LLM for
interpretation.

The flow is: (1) You define tool schemas in JSON Schema format and pass them with your
API call. (2) The LLM reads the schemas and decides whether a tool is needed to answer
the user's query. (3) If yes, it outputs a structured JSON object with the function name
and arguments. (4) Your code parses this, executes the actual function, and appends the
result to the message history. (5) You send the updated history back to the LLM, which
either calls another tool or generates a text response.

Key nuance: Function schemas are injected into the prompt and consume tokens. With 20
tools, you might spend 2000-6000 tokens just on tool definitions per request.

---

### Q2: How do you prevent SQL injection when an LLM is generating database queries?

**Answer:** Never let the LLM generate raw SQL. Instead:

1. **Use structured parameters.** The LLM provides structured data (table name, columns,
   filter conditions as objects), and your code builds parameterized queries.
2. **Whitelist tables and columns.** Only allow access to pre-defined tables. Validate
   column names against a known schema.
3. **Use parameterized queries.** Values are passed as parameters ($1, $2), never
   interpolated into the SQL string.
4. **Block sensitive columns.** Always exclude password, token, SSN columns from results
   regardless of what the LLM requests.
5. **Limit result size.** Cap results at a reasonable number (10-50 rows) to prevent
   data dumps.

The same principle applies to MongoDB: sanitize filter objects to remove dangerous operators
like `$where` and `$function` that allow arbitrary JavaScript execution.

---

### Q3: What is the "too many tools" problem and how do you solve it?

**Answer:** When you give an LLM more than 15-20 tools, its ability to select the
correct tool degrades. The model gets confused by similar descriptions, picks wrong
tools, and generates incorrect arguments more often.

Solutions:
1. **Tool categories** -- Present a meta-tool that lets the LLM choose a category first,
   then show only tools in that category.
2. **Semantic routing** -- Embed all tool descriptions and the user query, then provide
   only the top-K most relevant tools based on cosine similarity.
3. **Dynamic tool loading** -- Maintain a core set of always-available tools and
   dynamically add/remove specialized tools based on conversation context.
4. **Hierarchical tools** -- Create "super tools" that internally delegate to sub-tools.
   E.g., one `manage_users` tool that handles create, read, update, and delete.

---

### Q4: How should you handle tool errors in an AI agent?

**Answer:** Return structured error objects with:
- **Error code** for programmatic handling
- **Human-readable message** for the LLM to understand what went wrong
- **Retryable flag** so the agent knows whether to try again
- **Suggestion** telling the LLM what to do next (try different parameters, use a
  different tool, ask the user)

Never let errors silently fail. Never return raw stack traces (they confuse the LLM
and may leak sensitive information). Always cap retries to prevent infinite loops.

---

### Q5: What is idempotency in the context of tools, and why does it matter?

**Answer:** An idempotent tool produces the same result no matter how many times it
is called with the same arguments. This matters because LLMs sometimes call the same
tool multiple times due to:
- Retry logic after timeouts
- Confusion in multi-step reasoning
- Agent loops where the model re-executes a step

Read operations are naturally idempotent. Write operations need protection:
use idempotency keys, check for existing records before creating, and use
`upsert` semantics instead of blind inserts.

---

### Q6: Compare function calling across OpenAI, Anthropic, and Google APIs.

**Answer:** The concept is identical -- all three use JSON Schema for tool definitions
and structured JSON for tool calls. The differences are in the API format:

- **OpenAI:** Uses `tools` array with `type: "function"`. Tool calls come in
  `message.tool_calls`. Results go back as `role: "tool"` messages with a
  `tool_call_id`. The model can return multiple parallel tool calls.

- **Anthropic:** Uses `tools` array with `input_schema` (not `parameters`). Tool
  calls are `tool_use` content blocks. Results go back as `tool_result` content
  blocks within a `role: "user"` message. Uses `stop_reason: "tool_use"` instead
  of `finish_reason: "tool_calls"`.

- **Google:** Uses `functionDeclarations` inside a `tools` array. Tool calls are
  `functionCall` objects in response parts. Results use `functionResponse` parts.

When building multi-provider agents, create an abstraction layer that normalizes
these differences.

---

### Q7: How do you sandbox code execution in an agent?

**Answer:** Multiple layers of protection:

1. **Container isolation** -- Run code in Docker containers with `--network=none`
   (no internet), `--read-only` filesystem, memory/CPU limits, and PID limits.
2. **Cloud sandboxes** -- Use E2B or similar services that provide ephemeral
   microVMs destroyed after execution.
3. **Execution timeout** -- Kill any execution that exceeds a time limit (usually 30s).
4. **Output limits** -- Cap stdout/stderr to prevent output flooding.
5. **No privilege escalation** -- Run as non-root with `--security-opt=no-new-privileges`.
6. **Pre-built images** -- Do not allow the code to install packages at runtime.
   Use images with pre-approved libraries.

---

### Q8: When should you use parallel vs sequential tool calling?

**Answer:** Use parallel calling when tool calls are **independent** -- neither needs
the result of the other. Examples: getting weather for multiple cities, searching
multiple databases, sending multiple notifications.

Use sequential calling when there is a **data dependency** -- tool B needs the result
of tool A. Examples: searching for a user (tool A), then fetching their orders (tool B
needs the user ID from tool A).

The model handles this automatically: when it returns multiple `tool_calls` in one
response, they are independent and can run in parallel. When it returns one tool call,
gets the result, then calls another tool, they are sequential.

In your code, always execute all tool calls from a single response in parallel using
`Promise.all`.

---

### Q9: How do you design tool descriptions that maximize selection accuracy?

**Answer:** A good tool description has five components:
1. **What it does** -- one clear sentence
2. **What it returns** -- so the LLM knows the output shape
3. **When to use it** -- positive triggers (user asks about X, Y, Z)
4. **When NOT to use it** -- negative triggers (prevents confusion with similar tools)
5. **Limitations** -- what the tool cannot do

Additionally: use descriptive parameter names (not `q`, `n`, `f`), provide enum values
for constrained inputs, include default values in descriptions, and keep parameter
count low (1-5 is ideal).

---

### Q10: What is the tool call loop and how do you implement it safely?

**Answer:** The tool call loop is the pattern where you repeatedly send messages to the
LLM, execute any tool calls it requests, add the results to the message history, and
send again until the model produces a text response (no more tool calls).

Safety measures:
- **Iteration limit** -- Cap at 10-15 iterations to prevent infinite loops
- **Cost tracking** -- Monitor token usage and stop if a budget is exceeded
- **Tool call deduplication** -- Detect if the model is calling the same tool with
  the same arguments repeatedly
- **Timeout per iteration** -- Each individual tool execution has a timeout
- **Total timeout** -- The entire loop has a wall-clock timeout
- **Human-in-the-loop** -- For destructive operations (delete, send email), pause
  and ask for confirmation before executing

---

### Q11: How do you handle rate limiting in tool execution?

**Answer:** Implement a token bucket or sliding window rate limiter per tool. Track
timestamps of recent calls and block execution when the limit is reached. Return a
structured error with a `retryable: true` flag and a suggestion like "Wait 10 seconds
and try again."

For external APIs, also implement:
- **Backoff on 429 responses** -- Exponential backoff with jitter
- **Request queuing** -- Queue requests when rate limited instead of failing immediately
- **Provider rotation** -- If one search provider is rate limited, fall back to another
- **Caching** -- Cache identical requests to reduce API calls

---

### Q12: What are the security considerations for tool-equipped agents?

**Answer:**
1. **Input validation** -- Validate all tool arguments before execution. Use Zod or
   JSON Schema validation. Never trust the LLM's output.
2. **Least privilege** -- Give tools minimum necessary permissions. A read tool should
   not be able to write. A database tool should only access allowed tables.
3. **Output sanitization** -- Filter sensitive data (PII, credentials) from tool results
   before sending them back to the LLM.
4. **Path traversal prevention** -- For file tools, validate that resolved paths stay
   within allowed directories.
5. **Network isolation** -- For code execution tools, disable network access.
6. **Audit logging** -- Log every tool execution with arguments, results, and caller.
7. **Confirmation for side effects** -- Require human confirmation before executing
   tools that modify data, send messages, or incur costs.

---

## 14. Common Mistakes

### Mistake 1: Letting the LLM Generate Raw Queries

```typescript
// WRONG: The LLM generates a raw SQL string
const tool = {
  name: "run_query",
  parameters: {
    query: { type: "string", description: "SQL query to run" }
  }
};
// LLM could generate: "DROP TABLE users; --"

// RIGHT: Structured parameters, code builds the query
const tool = {
  name: "query_users",
  parameters: {
    filter_name: { type: "string" },
    filter_status: { type: "string", enum: ["active", "inactive"] },
    limit: { type: "number" }
  }
};
// Your code builds a parameterized query from these safe inputs
```

### Mistake 2: No Iteration Limit on the Tool Loop

```typescript
// WRONG: Infinite loop if the model keeps calling tools
while (true) {
  const response = await callLLM(messages);
  if (!response.tool_calls) break;
  // ... execute tools
}
// An LLM bug or circular reasoning can burn hundreds of dollars

// RIGHT: Cap iterations
const MAX_ITERATIONS = 10;
for (let i = 0; i < MAX_ITERATIONS; i++) {
  const response = await callLLM(messages);
  if (!response.tool_calls) return response.content;
  // ... execute tools
}
return "Could not complete in the allowed number of steps.";
```

### Mistake 3: Sending Huge Tool Results Back to the LLM

```typescript
// WRONG: Sending 50KB of raw API data back to the LLM
const result = await fetch("https://api.example.com/huge-dataset");
messages.push({ role: "tool", content: JSON.stringify(await result.json()) });
// Burns tokens and confuses the model

// RIGHT: Filter and truncate
const data = await result.json();
const summary = {
  total: data.items.length,
  top_5: data.items.slice(0, 5).map(item => ({
    name: item.name,
    value: item.value
  }))
};
messages.push({ role: "tool", content: JSON.stringify(summary) });
```

### Mistake 4: Vague Tool Descriptions

```typescript
// WRONG: The LLM has no idea when to use this
{ name: "search", description: "Searches stuff" }

// RIGHT: Clear triggers and anti-triggers
{
  name: "search_web",
  description: `Search the internet for current information. Use when the user
    asks about recent events, current prices, or real-time data. Do NOT use
    for general knowledge the LLM already knows.`
}
```

### Mistake 5: Not Handling Parallel Tool Calls

```typescript
// WRONG: Executing tools sequentially when they could be parallel
for (const toolCall of message.tool_calls) {
  const result = await execute(toolCall);  // Each waits for the previous
  messages.push({ role: "tool", ...result });
}
// 3 tools at 2s each = 6 seconds

// RIGHT: Execute independent tools in parallel
const results = await Promise.all(
  message.tool_calls.map(toolCall => execute(toolCall))
);
results.forEach(result => messages.push({ role: "tool", ...result }));
// 3 tools at 2s each = 2 seconds (3x faster)
```

### Mistake 6: No Cost or Token Tracking

```typescript
// WRONG: No idea how much a conversation costs
async function chat(message: string) {
  // ... run tool loop with no tracking
  // A single complex query could burn $5+ in API calls without you knowing
}

// RIGHT: Track everything
let totalTokens = 0;
let totalCost = 0;
const MAX_COST_PER_QUERY = 0.50;  // $0.50 per user query

for (let i = 0; i < MAX_ITERATIONS; i++) {
  const response = await callLLM(messages);

  totalTokens += response.usage.total_tokens;
  totalCost += calculateCost(response.usage);

  if (totalCost > MAX_COST_PER_QUERY) {
    return "I've used the maximum budget for this query. Here's what I found so far...";
  }
  // ... continue
}
```

### Mistake 7: Ignoring Tool Call Validation

```typescript
// WRONG: Blindly trusting the LLM's arguments
const args = JSON.parse(toolCall.function.arguments);
await deleteRecord(args.id);  // What if id is undefined? Or "*"?

// RIGHT: Validate before execution
const args = JSON.parse(toolCall.function.arguments);
const validated = deleteSchema.safeParse(args);
if (!validated.success) {
  return { error: `Invalid arguments: ${validated.error.message}` };
}
await deleteRecord(validated.data.id);
```

---

## 15. Production Considerations

### Tool Sandboxing

In production, every tool execution should be sandboxed:

```typescript
interface SandboxConfig {
  timeout: number;          // Max execution time
  memoryLimit: string;      // e.g., "256m"
  networkAccess: boolean;   // Can the tool access the internet?
  fileSystemAccess: string; // "none" | "read-only" | "restricted-write"
  maxOutputSize: number;    // Cap result size in bytes
}

const sandboxDefaults: Record<string, SandboxConfig> = {
  web_search:     { timeout: 15000, memoryLimit: "128m", networkAccess: true,  fileSystemAccess: "none",     maxOutputSize: 10000  },
  query_database: { timeout: 10000, memoryLimit: "256m", networkAccess: false, fileSystemAccess: "none",     maxOutputSize: 50000  },
  execute_code:   { timeout: 30000, memoryLimit: "512m", networkAccess: false, fileSystemAccess: "read-only", maxOutputSize: 5000   },
  read_file:      { timeout: 5000,  memoryLimit: "64m",  networkAccess: false, fileSystemAccess: "read-only", maxOutputSize: 100000 },
  write_file:     { timeout: 5000,  memoryLimit: "64m",  networkAccess: false, fileSystemAccess: "restricted-write", maxOutputSize: 500000 },
};
```

### Timeout Management

```typescript
async function executeWithTimeout<T>(
  fn: () => Promise<T>,
  timeoutMs: number,
  toolName: string
): Promise<T> {
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const result = await Promise.race([
      fn(),
      new Promise<never>((_, reject) => {
        controller.signal.addEventListener("abort", () => {
          reject(new Error(`Tool "${toolName}" timed out after ${timeoutMs}ms`));
        });
      })
    ]);
    return result;
  } finally {
    clearTimeout(timeoutId);
  }
}
```

### Error Recovery Strategies

| Error Type | Recovery Strategy |
|-----------|------------------|
| Timeout | Retry once with doubled timeout, then fail with suggestion |
| Rate limit (429) | Exponential backoff with jitter, retry up to 3 times |
| Auth error (401/403) | Refresh token once, retry, then fail |
| Not found (404) | Do not retry. Return error with suggestion to check parameters. |
| Server error (500) | Retry once after 2 seconds, then fail |
| Network error | Retry once, then fail with "service unavailable" |
| Validation error | Do not retry. Return detailed error about which parameter is wrong. |
| Unknown error | Log full error, return generic message, do not retry |

### Tool Versioning

When you update a tool's behavior, you need to handle version transitions:

```typescript
// Versioned tool registration
registry.register({
  name: "search_products_v2",
  description: "Search products. V2: now supports fuzzy matching and category filters.",
  // ... new schema
  handler: async (args) => {
    // V2 implementation
  }
});

// Keep V1 available during migration
registry.register({
  name: "search_products",  // Old name still works
  description: "[DEPRECATED - use search_products_v2] Search products.",
  handler: async (args) => {
    console.warn("search_products V1 called -- this tool is deprecated");
    // Translate V1 args to V2 and delegate
    return registry.execute("search_products_v2", translateArgs(args));
  }
});
```

### Monitoring and Observability

Track these metrics for every tool in production:

```typescript
interface ToolMetrics {
  // Latency
  p50_latency_ms: number;
  p95_latency_ms: number;
  p99_latency_ms: number;

  // Reliability
  success_rate: number;         // Target: >99%
  error_rate_by_type: Record<string, number>;

  // Usage
  calls_per_minute: number;
  calls_per_user_session: number;
  most_common_arguments: Record<string, number>;

  // Cost
  cost_per_call: number;
  total_cost_today: number;

  // Quality
  argument_validation_failure_rate: number;  // How often does the LLM send bad args?
  selection_accuracy: number;                // How often is this the right tool?
}
```

### Human-in-the-Loop for Dangerous Tools

```typescript
const REQUIRES_CONFIRMATION = new Set([
  "send_email",
  "delete_record",
  "update_record",
  "execute_payment",
  "publish_content"
]);

async function executeToolWithConfirmation(
  toolName: string,
  args: any,
  confirmFn: (description: string) => Promise<boolean>
): Promise<ToolResult> {
  if (REQUIRES_CONFIRMATION.has(toolName)) {
    const description = formatToolCallDescription(toolName, args);
    // description example: "Send email to john@example.com with subject 'Invoice #123'"

    const confirmed = await confirmFn(description);
    if (!confirmed) {
      return {
        success: false,
        error: {
          code: "USER_DECLINED",
          message: "The user declined this action.",
          retryable: false,
          suggestion: "Ask the user what they would like to do instead."
        }
      };
    }
  }

  return registry.execute(toolName, args);
}
```

---

## 16. Further Reading

### Documentation
- [OpenAI Function Calling Guide](https://platform.openai.com/docs/guides/function-calling)
- [Anthropic Tool Use Guide](https://docs.anthropic.com/en/docs/build-with-claude/tool-use)
- [Google Gemini Function Calling](https://ai.google.dev/gemini-api/docs/function-calling)
- [Tavily Search API](https://docs.tavily.com/)
- [Firecrawl Documentation](https://docs.firecrawl.dev/)
- [E2B Code Interpreter](https://e2b.dev/docs)

### Key Papers
- "Gorilla: Large Language Model Connected with Massive APIs" (2023) -- Training LLMs for better API usage
- "ToolLLM: Facilitating Large Language Models to Master 16000+ Real-world APIs" (2023)
- "AnyTool: Self-Reflective, Hierarchical Agents for Large-Scale API Tools" (2024)
- "Toolformer: Language Models Can Teach Themselves to Use Tools" (2023) -- Meta's approach

### Tools and Libraries
- [LangChain Tool Abstraction](https://js.langchain.com/docs/concepts/tools)
- [Vercel AI SDK](https://sdk.vercel.ai/docs/ai-sdk-core/tools-and-tool-calling)
- [Instructor](https://github.com/jxnl/instructor) -- Structured output extraction
- [Zod](https://zod.dev/) -- Runtime type validation (essential for tool args)

---

## Module Summary Checklist

```
FUNCTION CALLING FUNDAMENTALS:
[x] LLMs generate structured JSON requests, they do NOT execute functions
[x] The tool call loop: LLM -> tool call -> execute -> result -> LLM
[x] JSON Schema for parameter definitions
[x] Provider comparison: OpenAI vs Anthropic vs Google
[x] tool_choice: auto, required, none, specific

TOOL DESIGN:
[x] Naming conventions (verb_noun pattern)
[x] Description writing (what/when/when-not/returns/limits)
[x] Parameter design (fewer is better, use enums)
[x] Error handling with structured error objects
[x] Idempotency for safe repeated execution
[x] Tool registry architecture pattern

TOOL TYPES:
[x] API tools with auth (API key, OAuth)
[x] Web search tools (Tavily, Brave, unified search)
[x] Database tools (MongoDB, PostgreSQL, Redis)
[x] File system tools (read, write, list, PDF parsing)
[x] Browser tools (Firecrawl, Playwright)
[x] Code execution tools (E2B, Docker sandboxing)

ADVANCED PATTERNS:
[x] Parallel tool calling with Promise.all
[x] Dependency resolution for sequential tool chains
[x] Tool selection and routing
[x] Semantic tool routing with embeddings
[x] Dynamic tool loading to solve "too many tools"

PRODUCTION:
[x] Sandboxing configurations per tool type
[x] Timeout management
[x] Error recovery strategies
[x] Tool versioning and deprecation
[x] Monitoring and observability metrics
[x] Human-in-the-loop for dangerous operations
[x] Cost tracking and budget enforcement
```

---

**Next Module:** [Module 6 -- Memory and State Management](../Module-06-Memory/README.md)

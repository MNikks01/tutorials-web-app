# Claude Mastery — Learning Path

> A structured 4-week progression from zero to production-grade Claude engineering.
> Each week builds directly on the previous. Skip ahead only if you can pass the checkpoint for that level.

---

## Table of Contents

1. [Overview](#1-overview)
2. [Prerequisites Check](#2-prerequisites-check)
3. [Week 1 — Beginner: Foundations](#3-week-1--beginner-foundations)
4. [Week 2 — Intermediate: Context and Cost](#4-week-2--intermediate-context-and-cost)
5. [Week 3 — Advanced: Agents, MCP, and Hooks](#5-week-3--advanced-agents-mcp-and-hooks)
6. [Week 4 — Expert: Production Systems](#6-week-4--expert-production-systems)
7. [Skill Checkpoints](#7-skill-checkpoints)
8. [Resources by Level](#8-resources-by-level)

---

## 1. Overview

```mermaid
flowchart TD
    A([Start Here]) --> B{Can you pass\nBeginner checkpoint?}
    B -- No --> W1[Week 1: Beginner\nInstall · First tasks · CLAUDE.md basics]
    B -- Yes --> C{Intermediate?}
    W1 --> C
    C -- No --> W2[Week 2: Intermediate\nContext · Tokens · Existing codebases]
    C -- Yes --> D{Advanced?}
    W2 --> D
    D -- No --> W3[Week 3: Advanced\nMCP · Agents · Hooks · Memory]
    D -- Yes --> E{Expert?}
    W3 --> E
    E -- No --> W4[Week 4: Expert\nProduction · Caching · Scale · MCP servers]
    W4 --> F([Production-grade\nClaude engineering])
    E -- Yes --> F
```

### Learning philosophy

This path is built around three principles:

1. **Mental models before mechanics.** Understanding *why* Claude works the way it does makes every other lesson click faster. Don't skip the architecture section.
2. **Build, don't just read.** Each level ends with a mini-project. Reading without building does not produce mastery.
3. **Token-awareness always.** Every technique in this course has a token cost. Develop the habit of estimating cost before running anything.

### Time investment

| Level | Time per day | Duration | Total hours |
|---|---|---|---|
| Beginner | 1–2 hrs | Week 1 (7 days) | ~10 hrs |
| Intermediate | 1–2 hrs | Week 2 (7 days) | ~12 hrs |
| Advanced | 2–3 hrs | Week 3 (7 days) | ~16 hrs |
| Expert | 2–3 hrs | Week 4 (7 days) | ~18 hrs |

---

## 2. Prerequisites Check

Before starting, verify you have the following:

### Technical prerequisites

- [ ] Node.js 18+ installed (`node --version`)
- [ ] npm or yarn installed
- [ ] Git installed
- [ ] A terminal you're comfortable with (bash/zsh)
- [ ] A code editor (VS Code recommended)
- [ ] A Claude account at [claude.ai](https://claude.ai)

### Knowledge prerequisites

- [ ] Comfortable writing and running JavaScript or TypeScript
- [ ] Basic understanding of APIs (what a REST call is)
- [ ] Comfortable using a terminal (cd, ls, cat)

### Install Claude Code

```bash
# Install the Claude Code CLI
npm install -g @anthropic-ai/claude-code

# Verify installation
claude --version

# Authenticate
claude auth login
```

> If `claude` isn't found after installation, check that your npm global bin directory is in your PATH.

---

## 3. Week 1 — Beginner: Foundations

**Goal:** Get Claude Code running, understand how Claude thinks, and write your first CLAUDE.md.

### What you'll be able to do after this week

- Run Claude Code in interactive and headless mode
- Understand why Claude's stateless nature matters for your workflow
- Write a CLAUDE.md that meaningfully improves Claude's output in your project
- Use the most important CLI flags without looking them up
- Make Claude explain and navigate an unfamiliar codebase

---

### Day 1 — The Mental Model

**Read:** `docs/01-architecture.md` (full)

**The one thing to internalize:**

> Claude is a stateless function. Every response re-reads everything from scratch. There is no memory between sessions unless you explicitly provide it.

This is not a limitation to work around — it's the system to design for.

**Key concepts:**

| Concept | What it means | Why it matters |
|---|---|---|
| Stateless function | No memory between API calls | You must provide all relevant context in each call |
| Context window | The fixed-size "screen" Claude reads | Bigger isn't always better — manage it deliberately |
| Token | ~4 chars of text; the unit of cost and limits | Think in tokens, not words |
| System prompt | Instructions that frame every response | Your CLAUDE.md becomes (part of) the system prompt |

**Exercise 1.1 — Observe statelessness**
1. Start a Claude Code session: `claude`
2. Tell Claude your name
3. Ask it to do a task that takes several responses
4. Start a new session: `claude` again
5. Ask: "What's my name?"
6. Observe that it doesn't know. This is expected and correct behavior.

**Checkpoint question:** If Claude "knows" something from message 3, and you're on message 10, why does it still know it? (Answer: because messages 1–9 are all included in the context window for message 10.)

---

### Day 2 — Claude Code CLI Basics

**Read:** `docs/02-claude-code.md` (full)

**The most important flags:**

```bash
# Interactive session (most common)
claude

# Single task, non-interactive (great for scripts)
claude -p "explain this file" --no-stream

# Continue the last session
claude --continue

# Resume a specific session
claude --resume <session-id>

# Set the model explicitly
claude --model claude-sonnet-4-5

# Limit output tokens (cost control)
claude --max-tokens 2000 -p "summarize this"

# Print mode — just output, no interactive UI
claude -p "what is 2+2" --output-format text
```

**Exercise 1.2 — CLI exploration**

Run each of these and observe the output format:
```bash
# 1. Basic task
claude -p "write a hello world in Python"

# 2. With a file
echo "const x = 1" > test.js
claude -p "explain this code" --file test.js

# 3. Headless with JSON output
claude -p "list 3 fruits" --output-format json --no-stream

# 4. Check your usage
claude usage
```

**Exercise 1.3 — Session management**
1. Start a session: `claude`
2. Ask it to remember three things about a project you're working on
3. End the session (Ctrl+C or type `exit`)
4. Run: `claude --continue`
5. Verify it picks up where you left off

---

### Day 3 — How Claude Reads Your Files

**Read:** `docs/08-existing-codebases.md` (full)

When you open Claude Code in a directory, it can read the files there. But it doesn't read all of them — it reads what you tell it to read, either explicitly or through CLAUDE.md.

**The read hierarchy:**

```
1. System prompt (your CLAUDE.md)
2. Explicit @mentions in messages (e.g., "@src/auth.ts what does this do?")
3. Files Claude decides to read via the Read tool
4. Nothing else — Claude can't see files you don't give it access to
```

**Exercise 1.4 — Codebase exploration**

Pick any project directory you have locally (or create a sample):
```bash
cd /path/to/your/project
claude

# Try these prompts:
# "Give me a 3-sentence summary of what this project does"
# "What are the main entry points?"
# "Which files handle authentication?"
# "What dependencies does this project have?"
```

Observe: Which files does Claude choose to read? Does it make smart choices?

---

### Day 4 — Writing Your First CLAUDE.md

**Read:** `docs/06-claude-md.md` (full)

CLAUDE.md is the most powerful tool for improving Claude's output on your project. It's included in every conversation automatically.

**CLAUDE.md anatomy:**

```markdown
# Project Name

## What this project is
[2-3 sentences. Helps Claude understand the domain.]

## Tech stack
- Language: TypeScript 5.x
- Framework: Next.js 14 (App Router)
- Database: PostgreSQL with Prisma ORM
- Testing: Vitest + Testing Library

## Project conventions
- File naming: kebab-case for files, PascalCase for components
- Imports: always use path aliases (@/components, @/lib)
- Error handling: always use Result<T, E> type, never throw
- Tests: co-located with source (auth.ts → auth.test.ts)

## What Claude should always do
- Run `npm test` after any code change
- Check types with `npm run typecheck` after edits
- Use the existing error handling pattern, not try/catch

## What Claude should never do
- Add console.log statements (use the logger utility)
- Use `any` type in TypeScript
- Modify files in /generated/ (these are auto-generated)

## Key files to understand first
- src/lib/db.ts — database client singleton
- src/lib/auth.ts — authentication utilities
- src/types/index.ts — all shared types
```

**Exercise 1.5 — Write a real CLAUDE.md**

For the project you used in Exercise 1.4 (or a new one):
1. Create a `CLAUDE.md` at the project root
2. Fill in at minimum: what it is, tech stack, 3 conventions, 2 "always" rules, 2 "never" rules
3. Start a Claude Code session
4. Ask Claude to make a small change and observe whether it follows your conventions
5. Iterate on the CLAUDE.md until Claude behaves the way you want

---

### Day 5 — Your First Real Task

**Exercise 1.6 — Mini-project: "Code Review Assistant"**

Build a simple bash script that uses Claude Code headless mode to review a file:

```bash
#!/bin/bash
# review.sh — usage: ./review.sh <file>

FILE=$1

if [ -z "$FILE" ]; then
  echo "Usage: ./review.sh <file>"
  exit 1
fi

echo "Reviewing $FILE..."

claude -p "
Review the following file for:
1. Security issues (injection, auth, secrets)
2. Performance problems (N+1 queries, unnecessary loops)
3. Error handling gaps
4. Code style issues

File: $FILE

Format your response as:
## Security
[issues or 'None found']

## Performance  
[issues or 'None found']

## Error Handling
[issues or 'None found']

## Style
[issues or 'None found']
" --file "$FILE" --no-stream --output-format text
```

Make it executable and test it on 3 real files in a project.

**Day 5 reflection questions:**
1. Did Claude follow your CLAUDE.md conventions?
2. Were there false positives in the code review?
3. What would you add to the CLAUDE.md to improve accuracy?

---

### Day 6–7 — Week 1 Review and Checkpoint

**Re-read:** Skim `CLAUDE_MASTERY.md` sections 1–3 (use the table of contents)

**Week 1 Checkpoint — pass all 5 to move to Week 2:**

| # | Question | Pass criteria |
|---|---|---|
| 1 | What happens to context between two separate `claude` sessions? | "It's gone — Claude is stateless" |
| 2 | What is a token? | "~4 chars; the unit of cost and context limits" |
| 3 | How do you run Claude on a single file non-interactively? | `claude -p "..." --file <path>` |
| 4 | What does CLAUDE.md do? | "Auto-included in every conversation; sets project context and conventions" |
| 5 | Why does context window size matter for cost? | "Every token in the window is charged on every request" |

---

## 4. Week 2 — Intermediate: Context and Cost

**Goal:** Engineer context deliberately, optimize token usage, and work efficiently with large codebases.

### What you'll be able to do after this week

- Design prompts that use context window space efficiently
- Calculate approximate cost before running a task
- Use prompt caching to reduce costs by 60–90% on repeated tasks
- Work with large codebases without running into context limits
- Write prompts that produce consistently structured output

---

### Day 8 — Context Engineering

**Read:** `docs/03-context-engineering.md` (full)

**The context window is not "more is better."** It's a scarce resource to allocate deliberately.

```mermaid
pie title Context Window Allocation (example)
    "System prompt / CLAUDE.md" : 5
    "Task description" : 10
    "Relevant code files" : 50
    "Conversation history" : 25
    "Reserve for response" : 10
```

**Context engineering principles:**

| Principle | What it means | Example |
|---|---|---|
| Relevance over completeness | Include only files relevant to the task | Don't @mention the whole project for a single function edit |
| Front-load key information | Put the most important context early | Put conventions before examples in CLAUDE.md |
| Use structure, not prose | Tables and lists tokenize more efficiently than paragraphs | Use markdown headers and bullets |
| Explicit > implicit | State what you want explicitly | "Output only the changed function, not the whole file" |

**Exercise 2.1 — Context audit**

Take a complex task you'd want to run with Claude:
1. List all the files Claude would need to do it properly
2. Estimate the token count: `wc -c <file> | awk '{print $1/4}'` (rough estimate)
3. Sum the total and compare to the 200K token limit
4. Identify which files are truly necessary vs "nice to have"

---

### Day 9 — Token Optimization

**Read:** `docs/04-token-optimization.md` (full)

**Token cost math:**

```
Cost = (input_tokens × input_price) + (output_tokens × output_price)

Example (Claude Sonnet 4):
- Input: 10,000 tokens × $3/MTok  = $0.030
- Output:  2,000 tokens × $15/MTok = $0.030
- Total: $0.060 per call

If you call this 100 times/day: $6/day = $180/month
With caching (80% hit rate): ~$36/month (80% reduction)
```

> Note: Check [anthropic.com/pricing](https://anthropic.com/pricing) for current prices — they change.

**The three levers for cost control:**

1. **Input reduction** — Send fewer tokens. Use concise prompts, summarize context, use scoped file reads.
2. **Output reduction** — Ask for less. "Output only the changed lines" vs. "rewrite the whole file."
3. **Caching** — Reuse computed tokens. Keep your system prompt stable to maximize cache hits.

**Exercise 2.2 — Cost comparison**

Run the same task two ways and compare using `claude usage`:
```bash
# Way 1: Provide the whole file
claude -p "fix the bug on line 47" --file src/bigfile.ts

# Way 2: Provide only the relevant section
claude -p "fix the bug on line 47. Here's the relevant section: [paste 20 lines]"
```

Which cost more? By how much? Was the output quality different?

---

### Day 10 — Prompt Caching

**Key caching facts:**

| Fact | Detail |
|---|---|
| Cache TTL | 5 minutes (default); extended cache available |
| Minimum to cache | 1,024 tokens |
| What's cached | The token prefix (beginning of the prompt) |
| Cache discount | Typically 90% cost reduction on cached tokens |
| What breaks the cache | Any change to the cached prefix |

**How to structure prompts for maximum cache hits:**

```
[STABLE - gets cached]
System prompt / CLAUDE.md
Project context
Static reference material
Tool definitions

[DYNAMIC - not cached, charged full price]
The user's specific request
Current file contents (if they change)
Tool call results
```

**Exercise 2.3 — Observe caching in action**

Using the API directly (to see cache statistics):
```typescript
import Anthropic from "@anthropic-ai/sdk";

const client = new Anthropic();

const systemPrompt = `You are a code review assistant...
[add a large system prompt here - at least 1500 tokens]
`;

// First call — cache miss
const response1 = await client.messages.create({
  model: "claude-sonnet-4-5",
  max_tokens: 100,
  system: [{ type: "text", text: systemPrompt, cache_control: { type: "ephemeral" } }],
  messages: [{ role: "user", content: "Review this: const x = 1" }],
});
console.log("Cache write tokens:", response1.usage.cache_creation_input_tokens);

// Second call — should be a cache hit
const response2 = await client.messages.create({
  model: "claude-sonnet-4-5",
  max_tokens: 100,
  system: [{ type: "text", text: systemPrompt, cache_control: { type: "ephemeral" } }],
  messages: [{ role: "user", content: "Review this: const y = 2" }],
});
console.log("Cache read tokens:", response2.usage.cache_read_input_tokens);
```

---

### Day 11 — Structured Output

**Read:** `docs/09-prompt-engineering.md` sections on structured output

Getting Claude to produce consistent, machine-readable output is essential for automation.

**Techniques from least to most reliable:**

```
1. Ask nicely:   "Output as JSON"        ← unreliable, Claude may add prose
2. Show format:  "Output exactly: {...}" ← better
3. Prefill:      Start the assistant turn with { ← best (API only)
4. Tool use:     Define a tool, force Claude to call it ← most reliable
```

**Exercise 2.4 — Structured output pipeline**

Build a script that analyzes a list of files and outputs structured results:

```bash
#!/bin/bash
# analyze.sh — outputs JSON array of file analyses

FILES=$(find src -name "*.ts" | head -10)

claude -p "
Analyze each file listed below. For each, output ONLY a JSON object
with this exact schema (no prose, no markdown, just the JSON):

{\"file\": \"path\", \"purpose\": \"one sentence\", \"complexity\": \"low|medium|high\", \"has_tests\": true|false}

Output one JSON object per line.

Files to analyze:
$FILES
" --no-stream --output-format text
```

---

### Day 12 — Working With Large Codebases

**Read:** `docs/08-existing-codebases.md` (revisit with fresh eyes)

**The exploration strategy:**

```mermaid
flowchart LR
    A[New codebase] --> B[Read README\nand package.json]
    B --> C[Read entry points\nmain.ts, index.ts, app.ts]
    C --> D[Read key config files\ntsconfig, env.example]
    D --> E[Ask Claude:\n"What are the main modules?"]
    E --> F[Deep-dive into\nrelevant module only]
```

**Exercise 2.5 — Codebase mapping**

On a real project (not a toy):
1. Run: `claude -p "Generate a 1-page architecture overview of this project. Include: main components, data flow, external services used, and key abstractions. Format as markdown."`
2. Run: `claude -p "List the 10 most important files in this project and explain the role of each. Output as a table."`
3. Save the output — this is your context seed for future sessions

---

### Day 13 — Iteration and Refinement

**Exercise 2.6 — Mini-project: "Codebase Analyzer"**

Build a tool that generates a codebase health report:

```typescript
// analyzer.ts
import { execSync } from "child_process";
import * as fs from "fs";

async function analyzeCodbase(dir: string) {
  // 1. Gather raw data
  const files = execSync(`find ${dir} -name "*.ts" -not -path "*/node_modules/*"`)
    .toString()
    .trim()
    .split("\n");
  
  const fileContents = files.slice(0, 20).map(f => ({
    path: f,
    content: fs.readFileSync(f, "utf8").slice(0, 500), // first 500 chars only
  }));

  // 2. Ask Claude
  const prompt = `
Analyze this TypeScript codebase and produce a health report with:
1. Architecture pattern (MVC, clean architecture, etc.)
2. Estimated complexity (low/medium/high) with reasoning
3. Top 3 code quality concerns
4. Top 3 strengths
5. Recommended first refactoring task

Files (first 500 chars each):
${fileContents.map(f => `### ${f.path}\n${f.content}`).join("\n\n")}
`;

  const result = execSync(`claude -p "${prompt.replace(/"/g, '\\"')}" --no-stream`);
  return result.toString();
}
```

---

### Day 14 — Week 2 Checkpoint

**Week 2 Checkpoint — pass all 5 to move to Week 3:**

| # | Question | Pass criteria |
|---|---|---|
| 1 | What's the minimum prompt size for prompt caching? | 1,024 tokens |
| 2 | What breaks a cache hit? | Any change to the cached prefix |
| 3 | You need to analyze 50 files but only 10 are relevant. What do you do? | Read only the 10 relevant files |
| 4 | How do you get Claude to output only JSON with no prose? | Use prefilling or force a tool call; show exact format |
| 5 | What's the difference between input tokens and output tokens in cost? | Output typically costs 5x more than input |

---

## 5. Week 3 — Advanced: Agents, MCP, and Hooks

**Goal:** Build autonomous agents, extend Claude with MCP servers, and automate workflows with hooks.

### What you'll be able to do after this week

- Build a multi-step agent that uses tools to complete complex tasks
- Configure and use MCP servers to give Claude access to new tools
- Write hooks that run automatically before/after tool calls
- Set up a `.claude/` directory with custom commands and settings
- Understand when to use single-agent vs multi-agent architecture

---

### Day 15 — The Agent Loop

**Read:** `docs/07-building-agents.md` (full)

An agent is just a loop: call Claude → it calls a tool → feed result back → repeat until done.

```mermaid
sequenceDiagram
    participant U as User
    participant O as Orchestrator
    participant C as Claude
    participant T as Tools

    U->>O: "Deploy the new feature"
    O->>C: Task + available tools
    C->>O: Tool call: run_tests()
    O->>T: Execute run_tests()
    T->>O: Tests passed
    O->>C: Tool result + context
    C->>O: Tool call: deploy(env=staging)
    O->>T: Execute deploy()
    T->>O: Deployed successfully
    O->>C: Tool result + context
    C->>O: Task complete
    O->>U: "Deployed to staging"
```

**Exercise 3.1 — Build a file-processing agent**

```typescript
// agent.ts
import Anthropic from "@anthropic-ai/sdk";
import * as fs from "fs";
import * as path from "path";

const client = new Anthropic();

const tools: Anthropic.Tool[] = [
  {
    name: "read_file",
    description: "Read the contents of a file",
    input_schema: {
      type: "object",
      properties: {
        path: { type: "string", description: "File path to read" },
      },
      required: ["path"],
    },
  },
  {
    name: "write_file",
    description: "Write content to a file",
    input_schema: {
      type: "object",
      properties: {
        path: { type: "string" },
        content: { type: "string" },
      },
      required: ["path", "content"],
    },
  },
  {
    name: "list_files",
    description: "List files in a directory",
    input_schema: {
      type: "object",
      properties: {
        directory: { type: "string" },
      },
      required: ["directory"],
    },
  },
];

function executeTool(name: string, input: Record<string, string>): string {
  switch (name) {
    case "read_file":
      return fs.readFileSync(input.path, "utf8");
    case "write_file":
      fs.writeFileSync(input.path, input.content);
      return `Written ${input.content.length} chars to ${input.path}`;
    case "list_files":
      return fs.readdirSync(input.directory).join("\n");
    default:
      return `Unknown tool: ${name}`;
  }
}

async function runAgent(task: string): Promise<void> {
  const messages: Anthropic.MessageParam[] = [
    { role: "user", content: task },
  ];

  while (true) {
    const response = await client.messages.create({
      model: "claude-sonnet-4-5",
      max_tokens: 4096,
      tools,
      messages,
    });

    // Add assistant response to history
    messages.push({ role: "assistant", content: response.content });

    if (response.stop_reason === "end_turn") {
      const textBlock = response.content.find(b => b.type === "text");
      console.log("Agent complete:", textBlock?.text);
      break;
    }

    if (response.stop_reason === "tool_use") {
      const toolResults: Anthropic.ToolResultBlockParam[] = [];
      
      for (const block of response.content) {
        if (block.type === "tool_use") {
          console.log(`Calling tool: ${block.name}`, block.input);
          const result = executeTool(block.name, block.input as Record<string, string>);
          toolResults.push({
            type: "tool_result",
            tool_use_id: block.id,
            content: result,
          });
        }
      }

      messages.push({ role: "user", content: toolResults });
    }
  }
}

// Run it
runAgent("List all .ts files in ./src, then summarize what each one does in a new file called SUMMARY.md");
```

---

### Day 16 — The `.claude/` Directory

The `.claude/` directory in your project root is Claude Code's configuration home.

**Full anatomy:**

```
.claude/
├── settings.json          # Permissions, model, hooks config
├── commands/              # Custom slash commands
│   ├── review.md          # /review — code review workflow
│   ├── test.md            # /test — run tests and fix failures
│   └── ship.md            # /ship — pre-deploy checklist
├── hooks/                 # Lifecycle hooks
│   ├── pre-tool.sh        # Runs before every tool call
│   └── post-edit.sh       # Runs after file edits
└── agents/                # Subagent definitions
    └── reviewer.md        # Subagent for code review tasks
```

**Example `.claude/settings.json`:**

```json
{
  "model": "claude-sonnet-4-5",
  "permissions": {
    "allow": [
      "Read",
      "Write",
      "Bash(npm run *)",
      "Bash(git *)",
      "Bash(ls *)"
    ],
    "deny": [
      "Bash(rm -rf *)",
      "Bash(curl *)",
      "Bash(wget *)"
    ]
  },
  "hooks": {
    "PostToolUse": [
      {
        "matcher": "Write",
        "hooks": [
          {
            "type": "command",
            "command": "npm run lint --fix ${file}"
          }
        ]
      }
    ]
  }
}
```

**Example custom slash command (`.claude/commands/review.md`):**

```markdown
# /review

Perform a thorough code review of the specified file or recent changes.

## Steps

1. Read the file(s) to review
2. Check for security issues (injection, auth, secrets in code)
3. Check for performance issues (N+1s, unnecessary work)
4. Check for test coverage gaps
5. Check for adherence to our conventions (see CLAUDE.md)

## Output format

Produce a review in this format:
### Security [PASS/WARN/FAIL]
[findings or "No issues found"]

### Performance [PASS/WARN/FAIL]  
[findings or "No issues found"]

### Tests [PASS/WARN/FAIL]
[findings or "No issues found"]

### Conventions [PASS/WARN/FAIL]
[findings or "No issues found"]

## Usage
/review src/auth.ts
/review  (reviews recently changed files)
```

**Exercise 3.2 — Set up your .claude/ directory**

1. Create `.claude/settings.json` with at least 3 allowed and 2 denied commands
2. Create one custom slash command for a task you do frequently
3. Test it: open Claude Code and type `/yourcommand`

---

### Day 17 — MCP (Model Context Protocol)

MCP lets you give Claude access to external systems as first-class tools — databases, APIs, file systems, and more.

**MCP architecture:**

```mermaid
graph LR
    CC[Claude Code] -->|stdio/HTTP| MS[MCP Server]
    MS --> DB[(Database)]
    MS --> GH[GitHub API]
    MS --> FS[File System]
    MS --> EXT[Any External System]
```

**Using an existing MCP server:**

Add to your `.claude/settings.json`:
```json
{
  "mcpServers": {
    "filesystem": {
      "command": "npx",
      "args": ["-y", "@modelcontextprotocol/server-filesystem", "/path/to/allow"]
    },
    "github": {
      "command": "npx",
      "args": ["-y", "@modelcontextprotocol/server-github"],
      "env": {
        "GITHUB_TOKEN": "${GITHUB_TOKEN}"
      }
    }
  }
}
```

**Building a minimal MCP server:**

```typescript
// mcp-server.ts
import { Server } from "@modelcontextprotocol/sdk/server/index.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { CallToolRequestSchema, ListToolsRequestSchema } from "@modelcontextprotocol/sdk/types.js";

const server = new Server(
  { name: "my-tools", version: "1.0.0" },
  { capabilities: { tools: {} } }
);

// Register tools
server.setRequestHandler(ListToolsRequestSchema, async () => ({
  tools: [
    {
      name: "get_weather",
      description: "Get current weather for a city",
      inputSchema: {
        type: "object",
        properties: {
          city: { type: "string", description: "City name" },
        },
        required: ["city"],
      },
    },
  ],
}));

// Handle tool calls
server.setRequestHandler(CallToolRequestSchema, async (request) => {
  if (request.params.name === "get_weather") {
    const city = (request.params.arguments as { city: string }).city;
    // In reality, call a weather API here
    return {
      content: [{ type: "text", text: `Weather in ${city}: 72°F, sunny` }],
    };
  }
  throw new Error(`Unknown tool: ${request.params.name}`);
});

// Start server
const transport = new StdioServerTransport();
await server.connect(transport);
```

**Exercise 3.3 — Build and use an MCP server**

1. Install the MCP SDK: `npm install @modelcontextprotocol/sdk`
2. Copy the server above and add 2 more tools (e.g., `list_todos`, `add_todo` that reads/writes a JSON file)
3. Register it in `.claude/settings.json`
4. Open Claude Code and ask it to use your new tools

---

### Day 18 — Hooks

Hooks let you run code automatically at key points in Claude's execution.

**Hook types:**

| Hook | When it runs | Common use |
|---|---|---|
| `PreToolUse` | Before any tool is called | Safety checks, logging |
| `PostToolUse` | After a tool completes | Auto-lint, auto-test, alerts |
| `Stop` | When Claude finishes | Notification, cleanup |
| `Notification` | When Claude wants user input | Custom prompting |

**Example hooks:**

```bash
#!/bin/bash
# .claude/hooks/post-edit.sh
# Runs after any file is written

FILE=$CLAUDE_TOOL_INPUT_PATH

# Auto-lint TypeScript files
if [[ "$FILE" == *.ts ]]; then
  npx eslint --fix "$FILE" 2>/dev/null
  echo "Linted: $FILE"
fi

# Auto-format
npx prettier --write "$FILE" 2>/dev/null
```

```bash
#!/bin/bash  
# .claude/hooks/pre-bash.sh
# Safety check before running bash commands

COMMAND=$CLAUDE_TOOL_INPUT_COMMAND

# Block destructive commands
if echo "$COMMAND" | grep -qE "rm -rf|DROP TABLE|DELETE FROM"; then
  echo "BLOCKED: Potentially destructive command detected"
  exit 1
fi
```

Configure hooks in `.claude/settings.json`:
```json
{
  "hooks": {
    "PostToolUse": [
      {
        "matcher": "Write",
        "hooks": [{ "type": "command", "command": ".claude/hooks/post-edit.sh" }]
      }
    ],
    "PreToolUse": [
      {
        "matcher": "Bash",
        "hooks": [{ "type": "command", "command": ".claude/hooks/pre-bash.sh" }]
      }
    ]
  }
}
```

**Exercise 3.4 — Implement safety hooks**

Create hooks that:
1. Log every file write (with timestamp) to `.claude/edit-log.txt`
2. Block any bash command containing `rm -rf`
3. Auto-run `npm test` after any `.ts` file edit (exit 0 even if tests fail)

---

### Day 19 — Multi-Agent Orchestration

**When single agent vs multi-agent:**

| Use case | Single agent | Multi-agent |
|---|---|---|
| Edit one file | Yes | Overkill |
| Research + write + review | Possible | Better — parallel |
| 100 files to analyze | No (context overflow) | Yes — parallelize |
| Complex, multi-domain task | Possible | Better — specialization |

**Orchestrator/subagent pattern:**

```typescript
// orchestrator.ts
async function orchestrate(task: string) {
  // 1. Orchestrator breaks task into subtasks
  const plan = await callClaude(`
    Break this task into 3-5 independent subtasks:
    "${task}"
    Output as JSON array: [{"id": 1, "task": "...", "depends_on": []}]
  `);

  const subtasks = JSON.parse(plan);

  // 2. Run independent subtasks in parallel
  const independent = subtasks.filter(t => t.depends_on.length === 0);
  const results = await Promise.all(
    independent.map(t => runSubagent(t.task))
  );

  // 3. Run dependent tasks with results as context
  const dependent = subtasks.filter(t => t.depends_on.length > 0);
  for (const task of dependent) {
    const context = task.depends_on.map(id => results[id - 1]).join("\n\n");
    const result = await runSubagent(`${task.task}\n\nContext from previous steps:\n${context}`);
    results.push(result);
  }

  // 4. Synthesize final result
  return callClaude(`
    Synthesize these results into a final answer:
    ${results.join("\n\n---\n\n")}
  `);
}
```

**Exercise 3.5 — Mini-project: "Parallel Code Analyzer"**

Build an orchestrator that:
1. Takes a list of files as input
2. Spawns one subagent per file (up to 5 in parallel)
3. Each subagent analyzes its file for bugs and outputs structured JSON
4. Orchestrator aggregates results and produces a summary report

---

### Day 21 — Week 3 Checkpoint

**Week 3 Checkpoint — pass all 5 to move to Week 4:**

| # | Question | Pass criteria |
|---|---|---|
| 1 | What stops the agent loop? | `stop_reason === "end_turn"` (no more tool calls needed) |
| 2 | What goes in `.claude/settings.json`? | Permissions, model, hooks config, MCP server definitions |
| 3 | What's the difference between a hook and a tool? | Tools are called by Claude; hooks run automatically based on events |
| 4 | When should you use multi-agent instead of single agent? | Tasks that overflow context, benefit from parallelism, or need specialization |
| 5 | What does MCP stand for and what does it do? | Model Context Protocol; lets you extend Claude with custom external tools |

---

## 6. Week 4 — Expert: Production Systems

**Goal:** Build reliable, observable, cost-efficient Claude-powered systems ready for production.

### What you'll be able to do after this week

- Design a Claude-powered system that handles failures gracefully
- Implement prompt caching for 60–90% cost reduction in production
- Monitor quality and cost with structured logging
- Run Claude Code in CI/CD pipelines
- Build rate-limit-aware API clients
- Implement memory systems for long-running agents

---

### Day 22 — Production Error Handling

**The failure modes you must handle:**

| Failure | Cause | Recovery |
|---|---|---|
| `overloaded_error` | API at capacity | Exponential backoff with jitter |
| `rate_limit_error` | Too many requests | Respect `retry-after` header |
| Context overflow | Prompt > 200K tokens | Truncate or summarize context |
| Tool call loop | Agent stuck calling same tool | Max iteration limit |
| Malformed output | Claude didn't follow output format | Retry with stronger instruction |
| Timeout | Response took too long | Retry; reduce max_tokens |

**Production-grade API client:**

```typescript
// robust-client.ts
import Anthropic from "@anthropic-ai/sdk";

const client = new Anthropic();

async function callWithRetry(
  params: Anthropic.MessageCreateParams,
  maxRetries = 3,
  baseDelayMs = 1000
): Promise<Anthropic.Message> {
  for (let attempt = 0; attempt < maxRetries; attempt++) {
    try {
      return await client.messages.create(params);
    } catch (error: unknown) {
      const isLastAttempt = attempt === maxRetries - 1;
      
      if (isLastAttempt) throw error;
      
      const apiError = error as { status?: number; headers?: Record<string, string>; error?: { type?: string } };
      
      // Rate limited — respect retry-after
      if (apiError.status === 429) {
        const retryAfter = parseInt(apiError.headers?.["retry-after"] ?? "5") * 1000;
        await sleep(retryAfter);
        continue;
      }
      
      // Overloaded — exponential backoff with jitter
      if (apiError.status === 529 || apiError.error?.type === "overloaded_error") {
        const delay = baseDelayMs * Math.pow(2, attempt) + Math.random() * 1000;
        await sleep(delay);
        continue;
      }
      
      // Don't retry on 4xx (except 429)
      if (apiError.status && apiError.status >= 400 && apiError.status < 500) {
        throw error;
      }
      
      // 5xx — retry with backoff
      const delay = baseDelayMs * Math.pow(2, attempt);
      await sleep(delay);
    }
  }
  throw new Error("Max retries exceeded");
}

function sleep(ms: number): Promise<void> {
  return new Promise(resolve => setTimeout(resolve, ms));
}
```

---

### Day 23 — Observability and Cost Tracking

**What to log for every API call:**

```typescript
interface CallLog {
  timestamp: string;
  model: string;
  task_id: string;
  input_tokens: number;
  output_tokens: number;
  cache_read_tokens: number;
  cache_write_tokens: number;
  cost_usd: number;
  latency_ms: number;
  stop_reason: string;
  success: boolean;
  error?: string;
}

function calculateCost(usage: Anthropic.Usage, model: string): number {
  // Prices in $/MTok — verify at anthropic.com/pricing
  const pricing: Record<string, { input: number; output: number; cache_read: number }> = {
    "claude-sonnet-4-5": { input: 3.0, output: 15.0, cache_read: 0.30 },
    "claude-opus-4-5": { input: 15.0, output: 75.0, cache_read: 1.50 },
  };
  
  const p = pricing[model] ?? pricing["claude-sonnet-4-5"];
  return (
    (usage.input_tokens * p.input +
     usage.output_tokens * p.output +
     (usage.cache_read_input_tokens ?? 0) * p.cache_read) /
    1_000_000
  );
}
```

**Exercise 4.1 — Build a cost dashboard**

Create a script that:
1. Reads your logged API calls from a JSON file
2. Outputs: total cost today, average cost per call, cache hit rate, top 5 most expensive tasks
3. Alerts (console.warn) if today's spend exceeds a threshold you set

---

### Day 24 — Memory Systems

For agents that need to remember things across sessions:

**Memory types:**

| Type | Persistence | Use case | Implementation |
|---|---|---|---|
| In-context | Current session only | Short conversation | Messages array |
| File-based | Across sessions | Project facts, user preferences | JSON file |
| Summarized | Across sessions, compressed | Long conversation history | Summarize → store |
| Vector | Semantic search | Large knowledge bases | Embeddings + DB |

**File-based memory pattern:**

```typescript
// memory.ts
import * as fs from "fs";

interface Memory {
  facts: string[];
  decisions: { date: string; decision: string; reason: string }[];
  preferences: Record<string, string>;
  lastUpdated: string;
}

const MEMORY_PATH = ".claude/memory/project.json";

function loadMemory(): Memory {
  if (!fs.existsSync(MEMORY_PATH)) {
    return { facts: [], decisions: [], preferences: {}, lastUpdated: new Date().toISOString() };
  }
  return JSON.parse(fs.readFileSync(MEMORY_PATH, "utf8"));
}

function saveMemory(memory: Memory): void {
  fs.mkdirSync(".claude/memory", { recursive: true });
  memory.lastUpdated = new Date().toISOString();
  fs.writeFileSync(MEMORY_PATH, JSON.stringify(memory, null, 2));
}

function memoryToPrompt(memory: Memory): string {
  return `
## Project Memory (loaded from previous sessions)

### Known facts
${memory.facts.map(f => `- ${f}`).join("\n")}

### Past decisions
${memory.decisions.map(d => `- ${d.date}: ${d.decision} (reason: ${d.reason})`).join("\n")}

### Preferences
${Object.entries(memory.preferences).map(([k, v]) => `- ${k}: ${v}`).join("\n")}
`.trim();
}
```

---

### Day 25 — CI/CD Integration

Running Claude Code in automated pipelines:

**GitHub Actions example:**

```yaml
# .github/workflows/ai-review.yml
name: AI Code Review

on:
  pull_request:
    types: [opened, synchronize]

jobs:
  ai-review:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
        with:
          fetch-depth: 0

      - name: Install Claude Code
        run: npm install -g @anthropic-ai/claude-code

      - name: Get changed files
        id: changed
        run: |
          FILES=$(git diff --name-only origin/${{ github.base_ref }}...HEAD | grep '\.ts$' | head -20)
          echo "files=$FILES" >> $GITHUB_OUTPUT

      - name: Run AI review
        env:
          ANTHROPIC_API_KEY: ${{ secrets.ANTHROPIC_API_KEY }}
        run: |
          claude -p "
          Review these changed files for security issues and bugs.
          Output findings as GitHub PR comments in this format:
          FILE: <path>
          LINE: <line number>
          ISSUE: <description>
          SEVERITY: low|medium|high
          
          Files to review: ${{ steps.changed.outputs.files }}
          " --no-stream > review-output.txt
          cat review-output.txt

      - name: Post review as PR comment
        uses: actions/github-script@v7
        with:
          script: |
            const output = require('fs').readFileSync('review-output.txt', 'utf8');
            await github.rest.issues.createComment({
              owner: context.repo.owner,
              repo: context.repo.repo,
              issue_number: context.payload.pull_request.number,
              body: `## AI Code Review\n\n\`\`\`\n${output}\n\`\`\``
            });
```

---

### Day 26 — Extended Thinking

For tasks requiring deep reasoning — architecture decisions, complex algorithms, multi-step analysis:

```typescript
// extended-thinking.ts
const response = await client.messages.create({
  model: "claude-sonnet-4-5",  // Extended thinking requires Claude 3.7+
  max_tokens: 16000,
  thinking: {
    type: "enabled",
    budget_tokens: 10000,  // How many tokens Claude can "think" before responding
  },
  messages: [{
    role: "user",
    content: `
    Design the data model for a multi-tenant SaaS application with:
    - Users and organizations (many-to-many)
    - Subscription plans with feature flags
    - Audit logging for all mutations
    - Soft deletes throughout
    - Row-level security
    
    Consider: performance, scalability, maintainability.
    Recommend the schema with rationale for each design decision.
    `,
  }],
});

// The thinking block is available (but usually not shown to users)
const thinkingBlock = response.content.find(b => b.type === "thinking");
const textBlock = response.content.find(b => b.type === "text");

console.log("Response:", textBlock?.text);
// thinkingBlock contains Claude's internal reasoning
```

**When extended thinking is worth the cost (3x tokens):**
- Architecture decisions with many trade-offs
- Complex algorithm design
- Security analysis of complex code
- Multi-step planning tasks

**When it's not worth it:**
- Simple Q&A
- Code formatting
- Summarization
- Most routine coding tasks

---

### Day 28 — Week 4 Checkpoint (Expert)

**Expert Checkpoint — demonstrate mastery:**

| # | Demonstration | What to show |
|---|---|---|
| 1 | Error handling | Show a retry function that handles rate limits and overloads correctly |
| 2 | Cost tracking | Show a logged call with all token fields and calculated cost |
| 3 | Memory system | Show a memory file being written and loaded in a subsequent session |
| 4 | CI integration | Show a working GitHub Actions workflow that runs Claude Code |
| 5 | Production system design | Describe (or diagram) how you'd build a production agent with: retry logic, cost limits, observability, and error recovery |

---

## 7. Skill Checkpoints

### Quick self-assessment table

| Skill | Beginner | Intermediate | Advanced | Expert |
|---|---|---|---|---|
| Explain Claude's stateless model | Can explain it | Can use it to design prompts | Can teach it | Can derive all implications |
| CLI usage | Basic commands | All flags, sessions | Headless scripting | CI/CD integration |
| CLAUDE.md | Write one | Iterate based on output | Multi-level hierarchy | Team conventions + imports |
| Token optimization | Aware of cost | Can estimate cost | Uses caching | Measures cache hit rate |
| Agents | Understand the loop | Build one from scratch | Multi-step with retry | Multi-agent orchestration |
| MCP | Know what it is | Use existing servers | Build a simple server | Build production server |
| Hooks | Know they exist | Configure one | Safety + automation hooks | Full hook system |
| Production | Know it matters | Basic retry logic | Full error handling | Observability + cost control |

---

## 8. Resources by Level

### Beginner resources

| Resource | What to read | Why |
|---|---|---|
| `docs/01-architecture.md` | Full | Mental model foundation |
| `docs/02-claude-code.md` | Full | CLI basics |
| `docs/06-claude-md.md` | Full | Most impactful beginner skill |
| `docs/08-existing-codebases.md` | Full | Daily workflow |

### Intermediate resources

| Resource | What to read | Why |
|---|---|---|
| `docs/03-context-engineering.md` | Full | Context strategy |
| `docs/04-token-optimization.md` | Full | Cost control |
| `docs/09-prompt-engineering.md` | Full | Output quality |
| `CLAUDE_MASTERY.md` sections 1–6 | Skim | Reinforce all basics |

### Advanced resources

| Resource | What to read | Why |
|---|---|---|
| `docs/07-building-agents.md` | Full | Agent foundations |
| `examples/agent/` | Full — run it | Working code to learn from |
| Anthropic MCP docs | Full | MCP server development |
| `docs/05-project-structure.md` | Full + expand `.claude/` | Directory setup |

### Expert resources

| Resource | What to read | Why |
|---|---|---|
| `CLAUDE_MASTERY.md` | Complete read | Catch anything missed |
| Anthropic API reference | Rate limits, caching, errors | Production reliability |
| `docs/10-playbooks.md` | Full | Workflow templates |
| `docs/11-common-mistakes.md` | Full | Avoid known pitfalls |

---

*Last updated: 2026-06-09. Verify model names and pricing against [anthropic.com](https://anthropic.com) before using in production.*

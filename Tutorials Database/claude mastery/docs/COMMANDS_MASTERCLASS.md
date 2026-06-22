# Commands Masterclass: Custom Slash Commands in Claude Code

## Table of Contents

1. [What Are Slash Commands?](#1-what-are-slash-commands)
2. [Built-in Commands](#2-built-in-commands)
3. [Custom Command Files](#3-custom-command-files)
4. [Command File Syntax and Structure](#4-command-file-syntax-and-structure)
5. [Command Parameters and Arguments](#5-command-parameters-and-arguments)
6. [When to Create Custom Commands](#6-when-to-create-custom-commands)
7. [Command Gallery: Complete Examples](#7-command-gallery-complete-examples)
8. [Best Practices](#8-best-practices)
9. [Anti-Patterns](#9-anti-patterns)
10. [Exercises](#10-exercises)

---

## 1. What Are Slash Commands?

Slash commands are shortcuts that expand into detailed prompts or workflows when typed in the Claude Code interface. They let you encode complex, multi-step instructions into a simple invocable name.

```
/create-feature user-authentication

# Expands to hundreds of lines of instructions telling Claude to:
# - Plan the feature
# - Create the files
# - Write tests
# - Update documentation
# - Run verification
```

### Why Commands Matter

Without commands, every complex task requires you to re-explain:
- What pattern to follow
- What files to create
- What tests to write
- What to verify

With commands, you type `/create-feature X` and Claude knows everything it needs to do.

### Command Types

| Type | Description | Location |
|------|-------------|----------|
| Built-in | Provided by Claude Code itself | Built into Claude Code |
| Project commands | Shared with the team via version control | `.claude/commands/` |
| User commands | Personal commands for all projects | `~/.claude/commands/` |

---

## 2. Built-in Commands

Claude Code ships with these built-in slash commands:

### /help
Displays available commands and help information.
```
/help
/help create-feature
```

### /clear
Clears the conversation context and starts fresh.
```
/clear
```

### /compact
Compacts the conversation to reduce token usage while preserving key context.
```
/compact
```

### /plan
Enters planning mode — Claude explains what it will do before doing it.
```
/plan add JWT authentication to the API
```

### /memory
Reads and manages the CLAUDE.md memory file.
```
/memory
/memory update  # Opens CLAUDE.md for editing
```

### /review
Reviews staged changes before committing.
```
/review
```

### /cost
Displays token usage and estimated cost for the current session.
```
/cost
```

### /status
Shows current agent status, active tasks, and pending operations.
```
/status
```

---

## 3. Custom Command Files

Custom commands are markdown files stored in `.claude/commands/`.

### File Naming

The filename becomes the command name:
```
.claude/commands/create-api.md      -> /create-api
.claude/commands/review-code.md     -> /review-code
.claude/commands/deploy-check.md    -> /deploy-check
```

### Directory Structure

```
.claude/
  commands/
    create-api.md
    create-feature.md
    create-component.md
    create-service.md
    create-agent.md
    create-mcp-server.md
    review-code.md
    debug.md
    refactor.md
    write-tests.md
    security-scan.md
    deploy-check.md
    create-pr.md
```

### Making Commands Available

Commands in `.claude/commands/` are automatically available within the project. No registration needed — Claude Code discovers them at startup.

For user-level commands (available in all projects):
```
~/.claude/commands/
  my-workflow.md
  personal-review.md
```

---

## 4. Command File Syntax and Structure

A command file is a markdown document. The content becomes the instruction set that Claude executes when the command is invoked.

### Basic Structure

```markdown
# Command Name

Brief description of what this command does.

## Instructions

1. Step one
2. Step two
3. Step three

## Output

What this command produces.
```

### Using Arguments

Arguments are passed after the command name. Reference them with `$ARGUMENTS`:

```
/create-component UserProfile
```

In your command file:
```markdown
# Create Component

Create a React component named `$ARGUMENTS`.

## Steps
1. Create `src/components/$ARGUMENTS/$ARGUMENTS.tsx`
2. Create `src/components/$ARGUMENTS/$ARGUMENTS.test.tsx`
3. Create `src/components/$ARGUMENTS/index.ts`
```

When invoked as `/create-component UserProfile`, Claude replaces `$ARGUMENTS` with `UserProfile`.

### Multi-word Arguments

```
/create-feature user authentication with JWT
```

`$ARGUMENTS` = "user authentication with JWT" (everything after the command name)

### Dynamic Context

Commands can reference file contents using `@file` syntax in Claude Code:

```markdown
# Review Code

Review the changes in: @git diff HEAD

Focus on:
- Security vulnerabilities
- Performance issues
- Missing error handling
```

---

## 5. Command Parameters and Arguments

### Positional Argument Pattern

Design your command to parse positional information from $ARGUMENTS:

```markdown
# Create Service

Create a new microservice.

Argument format: `<service-name> [--port <port>] [--db <postgres|mongo|redis>]`

Examples:
- `/create-service user-service`
- `/create-service product-service --port 3002 --db postgres`

Parse the service name as the first word in: $ARGUMENTS

## Instructions
Create a service named according to $ARGUMENTS.
...
```

### Structured Argument Pattern

For complex commands, instruct Claude to parse a structured argument:

```markdown
# Create API

Create a REST API endpoint.

Argument format: `<HTTP_METHOD> <path> <description>`

Example: `/create-api POST /users/invite "Invite a user by email"`

Parse $ARGUMENTS to extract method, path, and description.
```

---

## 6. When to Create Custom Commands

Create a custom command when:

1. **You do the task repeatedly** -- more than 3 times means it's worth a command
2. **The task has many steps** -- commands prevent you from forgetting steps
3. **Consistency matters** -- commands ensure the same approach every time
4. **Onboarding new engineers** -- commands encode your team's conventions
5. **The task is complex enough to explain** -- if it takes >2 sentences, make it a command

Do NOT create a command when:
- The task is simple and self-explanatory
- You only do it once
- The task varies too much to standardize

---

## 7. Command Gallery: Complete Examples

### /create-api

```markdown
# Create API Endpoint

Create a complete REST API endpoint based on: $ARGUMENTS

Parse the argument as: `<HTTP_METHOD> <path> "<description>"`
Example: `POST /users/invite "Invite a user by email"`

## Steps

### 1. Analyze the Request
- Parse the HTTP method, path, and description from: $ARGUMENTS
- Identify the resource being operated on
- Determine required request body fields and response shape

### 2. Create the Route Handler

Create `src/routes/<resource>.ts` (or update if it exists):
```typescript
// Add this route to the router
router.<method>('<path>', authenticate, validate(<schema>), controller.<action>)
```

### 3. Create or Update the Schema

Create `src/schemas/<resource>.ts`:
```typescript
import { z } from 'zod'

export const <action>Schema = z.object({
  // fields based on the endpoint description
})
```

### 4. Create or Update the Controller

In `src/controllers/<resource>.ts`:
```typescript
<action> = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const result = await this.service.<action>(req.body)
    res.status(<statusCode>).json({ data: result })
  } catch (err) {
    next(err)
  }
}
```

### 5. Create or Update the Service

In `src/services/<resource>.ts`:
```typescript
async <action>(data: <Schema>): Promise<<ReturnType>> {
  // Business logic here
}
```

### 6. Write Tests

Create `src/routes/<resource>.test.ts`:
- Test the happy path
- Test validation failures (400)
- Test unauthorized access (401)
- Test not found cases (404)
- Test business logic errors

### 7. Update API Documentation

Update or create `docs/api/<resource>.md` with:
- Endpoint: METHOD /path
- Description
- Request body (with types and examples)
- Response (with types and examples)
- Error responses

### 8. Verify

Run:
```bash
npm test -- --testPathPattern="<resource>"
npm run lint
npm run build
```

## Output
- New/updated route handler
- New/updated schema
- New/updated controller method
- New/updated service method
- Test file
- Updated API docs
```

---

### /create-feature

```markdown
# Create Feature

Create a complete feature end-to-end: $ARGUMENTS

## Phase 1: Planning

Before writing any code:
1. Read CLAUDE.md for project conventions
2. Explore the existing codebase structure with `find src/ -type f | head -50`
3. Read any existing related code to understand patterns in use
4. Write a brief plan (3-5 bullet points) of what you will create
5. List the files you will create or modify

## Phase 2: Implementation

Implement the feature following these rules:
- Follow existing code patterns found in the codebase
- Use TypeScript strict mode
- Handle all error conditions
- Write comments for non-obvious logic only
- Keep functions small and single-purpose

### Files to Create

Based on the feature "$ARGUMENTS", create:

**Backend (if applicable):**
- `src/schemas/<feature>.ts` -- Zod validation schemas
- `src/models/<feature>.ts` -- Database model (if new entity)
- `src/repositories/<feature>.ts` -- Data access layer
- `src/services/<feature>.ts` -- Business logic
- `src/controllers/<feature>.ts` -- Request handling
- `src/routes/<feature>.ts` -- Route definitions

**Frontend (if applicable):**
- `src/features/<feature>/` -- Feature directory
  - `<Feature>Page.tsx` -- Page component
  - `<Feature>Form.tsx` -- Form component (if needed)
  - `use<Feature>.ts` -- Custom hook
  - `<feature>.api.ts` -- API calls
  - `<feature>.types.ts` -- TypeScript types

## Phase 3: Testing

Write tests for every file created:

**Unit tests:**
- Test each service method with mocked repositories
- Test each validation schema (valid and invalid inputs)
- Test edge cases and error conditions

**Integration tests (if API endpoint):**
- Test the full request/response cycle
- Test authentication and authorization
- Test validation error responses

**Component tests (if UI):**
- Test rendering with different props
- Test user interactions
- Test loading and error states

## Phase 4: Verification

Run these checks and fix any failures:
```bash
npm run build          # TypeScript compilation
npm test               # All tests pass
npm run lint           # No lint errors
npm run type-check     # No type errors
```

## Phase 5: Summary

After implementation, write a brief summary:
- What was created (list of files)
- How to use the feature
- Any important design decisions made
- What tests were written
```

---

### /create-component

```markdown
# Create React Component

Create a React component named: $ARGUMENTS

## Instructions

### 1. Identify Component Type

Determine from $ARGUMENTS what kind of component to create:
- **UI Component** (Button, Input, Modal) -- goes in `src/components/ui/`
- **Feature Component** (UserProfile, OrderHistory) -- goes in `src/features/<feature>/`
- **Layout Component** (Header, Sidebar, Layout) -- goes in `src/components/layout/`
- **Page Component** (UsersPage, SettingsPage) -- goes in `src/app/` or `src/pages/`

### 2. Create the Component File

Create `src/components/<type>/<ComponentName>/<ComponentName>.tsx`:

```typescript
import { type FC } from 'react'
import { cn } from '@/lib/utils'

interface <ComponentName>Props {
  // Define props based on the component's purpose
  className?: string
  children?: React.ReactNode
}

export const <ComponentName>: FC<<ComponentName>Props> = ({
  className,
  children,
}) => {
  return (
    <div className={cn('<base-classes>', className)}>
      {children}
    </div>
  )
}
```

### 3. Create the Test File

Create `src/components/<type>/<ComponentName>/<ComponentName>.test.tsx`:

```typescript
import { render, screen } from '@testing-library/react'
import { <ComponentName> } from './<ComponentName>'

describe('<ComponentName>', () => {
  it('renders correctly', () => {
    render(<<ComponentName> />)
    // Add appropriate assertions
  })

  it('applies custom className', () => {
    render(<<ComponentName> className="custom-class" />)
    // Assert className is applied
  })

  // Add tests for each prop and interaction
})
```

### 4. Create the Index File

Create `src/components/<type>/<ComponentName>/index.ts`:
```typescript
export { <ComponentName> } from './<ComponentName>'
export type { <ComponentName>Props } from './<ComponentName>'
```

### 5. Export from Components Index

Update `src/components/index.ts` (if it exists) to include the new export.

### 6. Write a Storybook Story (if project uses Storybook)

Create `src/components/<type>/<ComponentName>/<ComponentName>.stories.tsx`.

### 7. Verify

```bash
npm test -- --testPathPattern="<ComponentName>"
npm run type-check
```

## Output
- `<ComponentName>.tsx` -- Component implementation
- `<ComponentName>.test.tsx` -- Component tests
- `index.ts` -- Barrel export
- (Optional) `<ComponentName>.stories.tsx` -- Storybook story
```

---

### /create-service

```markdown
# Create Microservice

Scaffold a new microservice named: $ARGUMENTS

## Instructions

### 1. Create Service Directory

```bash
mkdir -p services/$ARGUMENTS
cd services/$ARGUMENTS
```

### 2. Initialize Package

Create `services/$ARGUMENTS/package.json`:
```json
{
  "name": "@myorg/$ARGUMENTS",
  "version": "1.0.0",
  "private": true,
  "scripts": {
    "dev": "tsx watch src/server.ts",
    "build": "tsc",
    "start": "node dist/server.js",
    "test": "jest",
    "lint": "eslint src/",
    "type-check": "tsc --noEmit"
  }
}
```

### 3. Create Service Structure

```
services/$ARGUMENTS/
  src/
    routes/
      health.ts         <- Health check endpoint
      index.ts          <- Route aggregator
    controllers/
    services/
    repositories/
    middleware/
      auth.ts
      error-handler.ts
      logger.ts
    lib/
      db.ts
      logger.ts
    types/
    app.ts              <- Express app factory
    server.ts           <- HTTP server entry
  tests/
    setup.ts
  Dockerfile
  .env.example
  tsconfig.json
```

### 4. Create Core Files

**src/app.ts:**
```typescript
import express from 'express'
import helmet from 'helmet'
import cors from 'cors'
import { router } from './routes'
import { errorHandler } from './middleware/error-handler'
import { requestLogger } from './middleware/logger'

export function createApp() {
  const app = express()

  app.use(helmet())
  app.use(cors())
  app.use(express.json())
  app.use(requestLogger)
  app.use('/api/v1', router)
  app.use(errorHandler)

  return app
}
```

**src/server.ts:**
```typescript
import { createApp } from './app'

const PORT = process.env.PORT || 3000

const app = createApp()
app.listen(PORT, () => {
  console.log(`$ARGUMENTS service running on port ${PORT}`)
})
```

**src/routes/health.ts:**
```typescript
import { Router } from 'express'

const router = Router()

router.get('/health', (req, res) => {
  res.json({ status: 'ok', service: '$ARGUMENTS', timestamp: new Date().toISOString() })
})

export { router as healthRouter }
```

**Dockerfile:**
```dockerfile
FROM node:20-alpine AS builder
WORKDIR /app
COPY package*.json ./
RUN npm ci
COPY . .
RUN npm run build

FROM node:20-alpine AS runner
WORKDIR /app
RUN addgroup --system --gid 1001 nodejs
RUN adduser --system --uid 1001 appuser
COPY --from=builder --chown=appuser:nodejs /app/dist ./dist
COPY --from=builder --chown=appuser:nodejs /app/node_modules ./node_modules
USER appuser
EXPOSE 3000
HEALTHCHECK --interval=30s --timeout=3s CMD wget -qO- http://localhost:3000/api/v1/health || exit 1
CMD ["node", "dist/server.js"]
```

### 5. Verify

```bash
cd services/$ARGUMENTS
npm install
npm run build
npm test
```

## Output
A complete, runnable microservice scaffold with health check endpoint,
error handling middleware, Docker support, and test setup.
```

---

### /create-agent

```markdown
# Create AI Agent

Create an AI agent that: $ARGUMENTS

## Instructions

### 1. Plan the Agent

Based on "$ARGUMENTS", determine:
- Agent name and purpose
- What tools it needs
- System prompt content
- Expected inputs and outputs

### 2. Create Agent File

Create `src/agents/<agent-name>.ts`:

```typescript
import Anthropic from '@anthropic-ai/sdk'
import { execSync } from 'child_process'
import { readFileSync, writeFileSync, existsSync } from 'fs'

const client = new Anthropic()

// Tool definitions
const tools: Anthropic.Tool[] = [
  {
    name: 'bash',
    description: 'Execute a shell command',
    input_schema: {
      type: 'object' as const,
      properties: {
        command: { type: 'string', description: 'Command to execute' },
      },
      required: ['command'],
    },
  },
  {
    name: 'read_file',
    description: 'Read a file',
    input_schema: {
      type: 'object' as const,
      properties: {
        path: { type: 'string', description: 'File path to read' },
      },
      required: ['path'],
    },
  },
  {
    name: 'write_file',
    description: 'Write content to a file',
    input_schema: {
      type: 'object' as const,
      properties: {
        path: { type: 'string', description: 'File path' },
        content: { type: 'string', description: 'Content to write' },
      },
      required: ['path', 'content'],
    },
  },
]

// Tool execution
function executeTool(name: string, input: Record<string, unknown>): string {
  switch (name) {
    case 'bash':
      try {
        return execSync(input.command as string, {
          encoding: 'utf8',
          timeout: 30000,
          maxBuffer: 1024 * 1024,
        }) || '(no output)'
      } catch (e: unknown) {
        const err = e as { stdout?: string; stderr?: string; message?: string }
        return `Error: ${err.stderr || err.message || 'unknown error'}`
      }

    case 'read_file':
      return existsSync(input.path as string)
        ? readFileSync(input.path as string, 'utf8')
        : `File not found: ${input.path}`

    case 'write_file':
      writeFileSync(input.path as string, input.content as string, 'utf8')
      return `Written: ${input.path}`

    default:
      return `Unknown tool: ${name}`
  }
}

const SYSTEM_PROMPT = `You are an AI agent that <describe purpose based on $ARGUMENTS>.

Your capabilities:
- bash: run shell commands
- read_file: read file contents
- write_file: write files

Guidelines:
1. Plan before acting -- think through the steps
2. Verify results after each significant action
3. Handle errors gracefully and try alternatives
4. Be concise in your final response
5. If you cannot complete the task, explain why`

// Main agent loop
export async function run<AgentName>(task: string): Promise<string> {
  const messages: Anthropic.MessageParam[] = [
    { role: 'user', content: task }
  ]

  for (let i = 0; i < 30; i++) {
    const response = await client.messages.create({
      model: 'claude-opus-4-5',
      max_tokens: 8096,
      system: SYSTEM_PROMPT,
      tools,
      messages,
    })

    messages.push({ role: 'assistant', content: response.content })

    if (response.stop_reason === 'end_turn') {
      const textBlock = response.content.find(b => b.type === 'text')
      return textBlock ? (textBlock as Anthropic.TextBlock).text : ''
    }

    if (response.stop_reason === 'tool_use') {
      const results: Anthropic.ToolResultBlockParam[] = []

      for (const block of response.content) {
        if (block.type === 'tool_use') {
          const result = executeTool(block.name, block.input as Record<string, unknown>)
          results.push({
            type: 'tool_result',
            tool_use_id: block.id,
            content: result,
          })
        }
      }

      messages.push({ role: 'user', content: results })
    }
  }

  return 'Agent reached maximum iterations'
}

// CLI entry point
if (require.main === module) {
  const task = process.argv.slice(2).join(' ')
  if (!task) {
    console.error('Usage: ts-node agent.ts <task>')
    process.exit(1)
  }

  run<AgentName>(task)
    .then(result => console.log('\nResult:\n', result))
    .catch(err => { console.error('Error:', err); process.exit(1) })
}
```

### 3. Create Test File

Create `src/agents/<agent-name>.test.ts` with:
- Mock the Anthropic client
- Test tool execution functions
- Test the agent loop with a simple task
- Test error handling

### 4. Add to package.json Scripts

```json
"scripts": {
  "<agent-name>": "ts-node src/agents/<agent-name>.ts"
}
```

### 5. Document the Agent

Add to README.md:
```markdown
## <Agent Name>

**Purpose:** <description>
**Usage:** `npm run <agent-name> "<task>"`
**Example:** `npm run <agent-name> "analyze the error logs and summarize the top 5 issues"`
```

### 6. Verify

```bash
npm run type-check
npm test -- --testPathPattern="<agent-name>"
```
```

---

### /create-mcp-server

```markdown
# Create MCP Server

Create a Model Context Protocol server that: $ARGUMENTS

## Instructions

### 1. Create MCP Server File

Create `src/mcp/<server-name>.ts`:

```typescript
import { Server } from '@modelcontextprotocol/sdk/server/index.js'
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js'
import {
  CallToolRequestSchema,
  ListToolsRequestSchema,
} from '@modelcontextprotocol/sdk/types.js'

const server = new Server(
  {
    name: '<server-name>',
    version: '1.0.0',
  },
  {
    capabilities: {
      tools: {},
    },
  }
)

// Define available tools
server.setRequestHandler(ListToolsRequestSchema, async () => {
  return {
    tools: [
      {
        name: 'example_tool',
        description: 'Description of what this tool does',
        inputSchema: {
          type: 'object',
          properties: {
            input: {
              type: 'string',
              description: 'Input parameter',
            },
          },
          required: ['input'],
        },
      },
      // Add more tools based on $ARGUMENTS
    ],
  }
})

// Handle tool calls
server.setRequestHandler(CallToolRequestSchema, async (request) => {
  const { name, arguments: args } = request.params

  switch (name) {
    case 'example_tool': {
      const input = args?.input as string

      // Tool implementation
      const result = `Processed: ${input}`

      return {
        content: [
          {
            type: 'text',
            text: result,
          },
        ],
      }
    }

    default:
      throw new Error(`Unknown tool: ${name}`)
  }
})

// Start server
async function main() {
  const transport = new StdioServerTransport()
  await server.connect(transport)
  console.error('<server-name> MCP server running')
}

main().catch((err) => {
  console.error('Server error:', err)
  process.exit(1)
})
```

### 2. Add MCP Configuration

Update `.claude/settings.json` (or `claude_desktop_config.json` for Claude Desktop):

```json
{
  "mcpServers": {
    "<server-name>": {
      "command": "node",
      "args": ["dist/mcp/<server-name>.js"]
    }
  }
}
```

### 3. Add Build Script

In `package.json`:
```json
"scripts": {
  "build:mcp": "tsc --outDir dist src/mcp/<server-name>.ts"
}
```

### 4. Create Tests

Create `src/mcp/<server-name>.test.ts`:
- Test each tool with valid input
- Test each tool with invalid/edge case input
- Test error responses

### 5. Verify

```bash
npm run build:mcp
npm test -- --testPathPattern="mcp"
# Test the server manually:
echo '{"jsonrpc":"2.0","id":1,"method":"tools/list","params":{}}' | node dist/mcp/<server-name>.js
```

## Output
- Working MCP server with tool definitions
- Configuration file update
- Test file
```

---

### /review-code

```markdown
# Code Review

Perform a comprehensive code review of the current changes.

## Instructions

### 1. Get the Changes

Run: `git diff HEAD` (or `git diff main` if reviewing a feature branch)

If there are no uncommitted changes, run: `git log --oneline -1` then `git show HEAD`

### 2. Understand the Context

- Read the files changed to understand their purpose
- Check if there are related tests
- Look for any recent related changes in git log

### 3. Review Categories

Evaluate the code against each category and assign findings:

#### CRITICAL (must fix before merge)
- Security vulnerabilities (injection, auth bypass, data exposure)
- Data loss risks (missing transactions, incorrect deletes)
- Crashes or panics in production paths
- Breaking changes without migration path

#### HIGH (should fix before merge)
- Logic errors or incorrect algorithm
- Missing error handling for failure cases
- Performance issues that will impact production (N+1, missing indexes)
- Missing authentication or authorization checks

#### MEDIUM (fix soon, can merge with note)
- Code quality issues that will accumulate as tech debt
- Missing tests for important paths
- Documentation that is incorrect or missing
- Inconsistency with project conventions

#### LOW (suggestions)
- Naming improvements
- Minor code clarity improvements
- Optional optimizations
- Style preferences

### 4. Format the Review

Structure the output as:

```
## Code Review

**Summary:** [2-3 sentence overall assessment]

**Risk Level:** [LOW / MEDIUM / HIGH / CRITICAL]

### Critical Findings
- [file:line] **Finding title**
  What: [description]
  Why: [impact]
  Fix: [specific recommendation with code example]

### High Findings
...

### Medium Findings
...

### Low Findings
...

### What Looks Good
[List 2-3 positive aspects of the change]

### Testing
- [ ] Does the change have appropriate test coverage?
- [ ] Are edge cases tested?
- [ ] Are error paths tested?
```

### 5. Post-Review Actions

If CRITICAL findings exist: list them prominently and recommend blocking merge.
If HIGH findings exist: recommend fixing before merge.
For MEDIUM/LOW: note they can be addressed in follow-up.
```

---

### /debug

```markdown
# Debug Session

Start a structured debugging session for: $ARGUMENTS

## Instructions

Follow this systematic debugging process:

### Step 1: Reproduce the Problem

Try to reproduce the issue described in: $ARGUMENTS

- Read the relevant source files
- Run any available tests that might trigger the issue
- Check recent git changes: `git log --oneline -10`
- Look for error logs: check log files or run with verbose logging

### Step 2: Gather Evidence

Collect all available information:
- Exact error message (copy it verbatim)
- Stack trace (if available)
- What was the expected behavior?
- What is the actual behavior?
- When did this start happening?
- What changed recently?

### Step 3: Form Hypotheses

Based on the evidence, list 3-5 possible root causes (most likely first):
1. [Hypothesis 1] - likelihood: HIGH/MEDIUM/LOW
2. [Hypothesis 2] - likelihood: HIGH/MEDIUM/LOW
...

### Step 4: Test Hypotheses

For each hypothesis (starting with most likely):
- Add temporary debug logging to verify/disprove
- Check the relevant code path
- Run a targeted test

### Step 5: Identify Root Cause

Once the root cause is confirmed:
- State the root cause clearly
- Explain WHY this causes the observed behavior
- Show the exact code that is wrong

### Step 6: Implement Fix

- Write the minimal fix that addresses the root cause
- Do NOT fix unrelated issues (stay focused)
- Make sure the fix does not break existing tests

### Step 7: Verify

```bash
# Run the specific test for the bug
npm test -- --testPathPattern="<relevant test>"

# Run full test suite to check for regressions
npm test

# Verify the original behavior is fixed
```

### Step 8: Prevent Recurrence

- Add a regression test that specifically tests for this bug
- Add the test BEFORE applying the fix and verify it fails
- Then apply the fix and verify the test passes

## Output Format

```
## Debug Report: <issue>

**Root Cause:** [One-sentence summary]

**Explanation:** [Why this causes the observed behavior]

**Fix Applied:** [What was changed and why]

**Regression Test Added:** [Test name and what it verifies]
```
```

---

### /refactor

```markdown
# Safe Refactoring Workflow

Refactor the following: $ARGUMENTS

## Instructions

Safe refactoring means: improve the code without changing behavior.

### Phase 1: Establish Safety Net

Before touching any code:

1. Run existing tests and verify they pass:
```bash
npm test
```

2. Record the current test count and coverage:
```bash
npm test -- --coverage 2>&1 | tail -20
```

3. If there are no tests for the code to be refactored, STOP and write tests first:
```
Cannot safely refactor without test coverage.
Create tests for the current behavior before refactoring.
```

### Phase 2: Understand Current Code

1. Read all files related to: $ARGUMENTS
2. Map the data flow -- what goes in, what comes out
3. Identify all callers/consumers of the code
4. Note any external dependencies (APIs, databases, other services)

### Phase 3: Plan the Refactoring

State the refactoring goal clearly:
- What problem does the current code have?
- What will the refactored code look like?
- What will change? What will stay the same?
- Are there any risky parts of the refactoring?

### Phase 4: Refactor in Small Steps

Apply each change individually and run tests after each:

**Small steps means:**
- Extract one function at a time
- Rename one thing at a time
- Move one file at a time
- DO NOT combine multiple changes into one step

After each step:
```bash
npm test  # Must still pass
```

If tests fail after a step: revert that step and rethink.

### Phase 5: Clean Up

After the structural refactoring is done:
- Remove dead code
- Update comments that are now wrong
- Update any documentation

### Phase 6: Final Verification

```bash
npm test           # All tests pass
npm run lint       # No new lint errors
npm run type-check # No type errors
npm run build      # Build succeeds
```

Check that test coverage has not decreased:
```bash
npm test -- --coverage
```

## Output

Summary of changes made:
- What was extracted, renamed, moved
- How many tests run and pass
- Before/after code complexity (if measurable)
```

---

### /write-tests

```markdown
# Write Tests

Write comprehensive tests for: $ARGUMENTS

## Instructions

### 1. Analyze the Code

Read the code for: $ARGUMENTS

Identify:
- All exported functions, classes, and methods
- All branches (if/else, switch, try/catch)
- All input types and edge cases
- All dependencies that need mocking

### 2. Determine Test Framework

Check `package.json` to identify the test framework:
- Jest: `jest.config.ts` or `"jest"` in package.json
- Vitest: `vitest.config.ts`
- pytest: `pytest.ini` or `pyproject.toml`

Use whatever framework is already configured.

### 3. Write Tests by Category

#### Happy Path Tests
Test that the code works correctly with valid, expected inputs:
```typescript
it('creates a user with valid data', async () => {
  // Arrange, Act, Assert
})
```

#### Edge Case Tests
Test boundary conditions:
```typescript
it('handles empty input', ...)
it('handles maximum length input', ...)
it('handles null/undefined inputs', ...)
it('handles zero', ...)
```

#### Error Case Tests
Test that errors are handled correctly:
```typescript
it('throws ValidationError for invalid email', ...)
it('returns 404 when user not found', ...)
it('handles database connection failure', ...)
```

#### Security Tests (if applicable)
```typescript
it('rejects requests without authentication', ...)
it('prevents accessing other users data', ...)
it('sanitizes input to prevent injection', ...)
```

### 4. Mock External Dependencies

Identify and mock:
- Database calls
- HTTP/API calls
- File system operations
- Time/date (use fake timers)
- Random number generation

### 5. Test File Location

Create test files co-located with the source:
```
src/services/users.ts         -> src/services/users.test.ts
src/components/Button.tsx     -> src/components/Button.test.tsx
src/utils/format.ts           -> src/utils/format.test.ts
```

### 6. Run and Verify

```bash
npm test -- --testPathPattern="<filename>"
npm test -- --coverage --testPathPattern="<filename>"
```

Target: >80% coverage for business logic, 100% for utilities.

## Output

Test file with:
- At minimum 3 tests per exported function
- Tests for all error conditions
- Tests passing when run
```

---

### /security-scan

```markdown
# Security Scan

Perform a security audit of: $ARGUMENTS

## Instructions

### 1. Run Automated Scans

```bash
# Dependency vulnerabilities
npm audit

# Check for secrets in code (if git-secrets or similar is installed)
git log --all --oneline | head -20

# Look for common vulnerability patterns
grep -rn "eval(" src/ --include="*.ts" --include="*.js"
grep -rn "dangerouslySetInnerHTML" src/ --include="*.tsx"
grep -rn "innerHTML" src/ --include="*.ts" --include="*.js"
grep -rn "process.env" src/ --include="*.ts"
```

### 2. Manual Code Review

Check every file in $ARGUMENTS (or the full src/ if not specified) for:

#### Injection Vulnerabilities
- SQL: Look for string concatenation in queries
- Command injection: Look for shell exec with user input
- XSS: Look for unescaped HTML output

#### Authentication and Authorization
- Are all sensitive endpoints protected?
- Is authorization checked (not just authentication)?
- Can users access other users' data (IDOR)?

#### Sensitive Data Handling
- Are passwords hashed (bcrypt/argon2)?
- Is PII encrypted at rest?
- Are secrets in environment variables (not code)?
- Are tokens/passwords logged anywhere?

#### Input Validation
- Is all user input validated before use?
- Are file uploads restricted by type and size?
- Are URL parameters validated?

#### Error Handling
- Do error responses leak stack traces?
- Do error messages reveal internal implementation?

#### Dependencies
- Are there known CVEs in dependencies? (see npm audit output)
- Are dependencies pinned to specific versions?

### 3. Generate Security Report

Format findings as:

```
## Security Scan Report

**Scan Date:** [today]
**Target:** $ARGUMENTS
**Risk Level:** CRITICAL / HIGH / MEDIUM / LOW

### Critical Vulnerabilities
[If any found]

### High Vulnerabilities
[If any found]

### Medium Vulnerabilities
[If any found]

### Low / Informational
[If any found]

### Dependency Vulnerabilities
[npm audit summary]

### Recommendations
[Top 3-5 most important things to fix]

### What Looks Secure
[2-3 positive security observations]
```

### 4. Create Remediation Tickets

For each CRITICAL and HIGH finding, create a summary that can be pasted into a GitHub/Jira issue:

```
Title: [SECURITY] <Brief description>
Priority: Critical/High
Description: [What the vulnerability is]
Impact: [What an attacker could do]
Steps to reproduce: [How to verify the vulnerability]
Fix: [What needs to be changed]
```
```

---

### /deploy-check

```markdown
# Pre-Deployment Checklist

Verify this deployment is ready to go.

## Instructions

Work through this checklist and report the status of each item.

### 1. Code Quality

```bash
npm run build        # Must succeed with no errors
npm test             # Must pass (0 failures)
npm run lint         # Must pass (0 errors)
npm run type-check   # Must pass (0 errors)
```

Status each: PASS / FAIL / SKIP (with reason)

### 2. Tests

- [ ] All unit tests pass
- [ ] Integration tests pass (if applicable)
- [ ] Test coverage has not decreased
- [ ] New features have tests

Run: `npm test -- --coverage`

### 3. Security

Run: `npm audit`

- [ ] No CRITICAL vulnerabilities
- [ ] No HIGH vulnerabilities (or documented exception)
- [ ] No secrets committed to git: `git log --all -p | grep -i "password\|secret\|key" | head -5`
- [ ] Environment variables are documented in .env.example

### 4. Database Migrations

- [ ] All migrations are backwards-compatible
- [ ] Migration has been tested on a copy of production data
- [ ] Rollback migration exists
- [ ] Migration does not lock tables for > 1 second on production data size

### 5. Breaking Changes

- [ ] No breaking API changes (or versioned)
- [ ] Consumers of changed APIs have been updated
- [ ] Deprecation warnings added for deprecated APIs

### 6. Dependencies

- [ ] No major dependency upgrades (or tested thoroughly)
- [ ] `package-lock.json` is committed
- [ ] No unnecessary new dependencies added

### 7. Configuration

- [ ] All new config variables are documented
- [ ] Config has sensible defaults
- [ ] Config has been updated in all environments (dev, staging, prod)

### 8. Monitoring

- [ ] New features have appropriate logging
- [ ] Errors are logged at the right level
- [ ] New endpoints have health checks / metrics

### 9. Documentation

- [ ] API documentation updated (if API changed)
- [ ] CHANGELOG updated
- [ ] README updated (if setup changed)

### 10. Rollback Plan

Define clearly:
- How to detect if the deployment is failing (what metric/error to watch)
- How to roll back (command or steps)
- Who to notify if rollback is needed

## Output

```
## Deployment Checklist Results

**Overall Status:** READY / NOT READY / READY WITH NOTES

**Blockers (must fix):**
- [Any FAIL items]

**Warnings (should address):**
- [Any items needing attention]

**Passed:**
- [Count] of [total] checks passed

**Rollback Plan:**
[Describe how to roll back]
```
```

---

### /create-pr

```markdown
# Create PR Description

Generate a pull request description for the current changes.

## Instructions

### 1. Gather Information

```bash
# Get the branch name
git branch --show-current

# Get commits in this branch vs main
git log main..HEAD --oneline

# Get the diff
git diff main..HEAD --stat

# Get the full diff
git diff main..HEAD
```

### 2. Read Related Files

Read the main files changed to understand the purpose of the changes.

### 3. Generate PR Description

Write a PR description in this format:

```markdown
## Summary

[2-3 sentences describing what this PR does and why]

## Changes

### Added
- [New functionality added]

### Changed
- [Existing behavior changed]

### Fixed
- [Bugs fixed]

### Removed
- [Things removed or deprecated]

## How to Test

1. [Step-by-step instructions for a reviewer to test the changes]
2. [Include specific test cases to verify]
3. [Note any environment setup required]

## Screenshots (if UI changes)

[Placeholder -- add before merging if there are UI changes]

## Checklist

- [ ] Tests added/updated
- [ ] Documentation updated
- [ ] No breaking changes (or documented)
- [ ] Tested locally
- [ ] Reviewed own changes

## Related Issues

Closes #[issue number]
```

### 4. Output

Print the PR description ready to paste into GitHub/GitLab.
```

---

## 8. Best Practices

1. **Write commands like runbooks.** Imagine you are writing instructions for a new team member on their first day. That level of detail produces the best results.

2. **Use phases and numbered steps.** Structure commands as phases (Plan, Implement, Test, Verify). Numbered steps give Claude a clear sequence to follow.

3. **Include verification steps.** Always end commands with a verification section that runs tests or builds. Commands should not just create code — they should verify it works.

4. **Make commands idempotent where possible.** Running `/create-feature X` twice should not break things. Update/upsert rather than create blind.

5. **Version control your commands.** Commands are team documentation. Put them in git. Review changes to commands the same way you review code changes.

6. **Test your commands.** Run them on a real task and verify the output is what you expected. Iterate on the command file.

7. **Keep commands focused.** One command, one responsibility. `/create-feature` should not also deploy. `/deploy-check` should not also create a PR.

8. **Use clear argument patterns.** Document the argument format at the top of the command and include an example invocation.

---

## 9. Anti-Patterns

**Mega Commands**: A command that does everything. "Create a feature, test it, review it, deploy it, document it, and create a PR." Split into separate commands.

**No Verification**: Commands that create files but never run tests. Always include a verification step.

**Vague Instructions**: "Create a good component." What is good? Define it explicitly with patterns and examples.

**Hard-Coded Paths**: Commands that reference specific file paths that only exist in your project. Make paths relative or reference the project structure.

**No Error Handling**: Commands that do not tell Claude what to do if a step fails. Include explicit guidance: "If the build fails, do X."

**Stale Commands**: Commands that reference outdated patterns. Review and update commands when your conventions change.

---

## 10. Exercises

**Exercise 1**: Write a `/create-hook` command that creates a React custom hook with tests, following your team's hook patterns.

**Exercise 2**: Write a `/create-migration` command that creates a database migration file, validates it is backwards-compatible, and runs it against a test database.

**Exercise 3**: Write a `/upgrade-dependency` command that upgrades a specific npm package, runs tests, and summarizes any breaking changes found.

**Exercise 4**: Write a `/profile` command that runs the application's benchmark suite and compares results against a baseline, flagging regressions.

**Exercise 5**: Write a `/create-docs` command that reads a module's source code and generates JSDoc comments, a README, and API documentation in your project's doc format.

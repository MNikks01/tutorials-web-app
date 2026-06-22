# Beginner's Guide to Claude Code

> **Level:** Beginner | **Time:** 3–4 hours | **Prerequisites:** Node.js 18+, a terminal, an Anthropic API key

---

## Table of Contents

1. [What Is Claude Code?](#1-what-is-claude-code)
2. [Installation & First Launch](#2-installation--first-launch)
3. [Your First Session](#3-your-first-session)
4. [Understanding the Context Window](#4-understanding-the-context-window)
5. [Writing Your First CLAUDE.md](#5-writing-your-first-claudemd)
6. [Simple Coding Tasks](#6-simple-coding-tasks)
7. [Understanding Permissions](#7-understanding-permissions)
8. [When to Use /plan Mode](#8-when-to-use-plan-mode)
9. [Common Beginner Mistakes](#9-common-beginner-mistakes)
10. [First Project Walkthrough](#10-first-project-walkthrough)
11. [Key Takeaways](#11-key-takeaways)
12. [Exercises](#12-exercises)

---

## 1. What Is Claude Code?

Claude Code is Anthropic's official agentic CLI tool. Instead of copying and pasting code to and from a chat window, you run `claude` in your terminal and delegate real tasks — writing files, running tests, debugging errors, refactoring modules — directly to an AI that can read your codebase, execute commands, and iterate.

```
You (terminal) ──► claude ──► reads files, runs commands, edits code ──► git-ready result
```

### How It Differs from Claude.ai Chat

| Feature | Claude.ai (chat) | Claude Code (CLI) |
|---|---|---|
| File access | Paste only | Full filesystem read/write |
| Command execution | None | Bash, npm, git, etc. |
| Context loading | Manual | Auto-reads your project |
| Iteration | You copy results | Claude edits in-place |
| CLAUDE.md | N/A | Central instruction file |

### The Mental Model

Think of Claude Code as a **very capable junior developer** sitting at your keyboard. You describe what you want, it reads the relevant code, proposes a plan, asks clarifying questions when needed, and then executes — creating files, running tests, and committing changes. Your job is to direct, review, and approve.

---

## 2. Installation & First Launch

### Prerequisites

```bash
# Check Node version — need 18+
node --version

# Check npm
npm --version
```

### Install Claude Code

```bash
npm install -g @anthropic-ai/claude-code
```

### Set Your API Key

```bash
# Option 1: Environment variable (recommended)
export ANTHROPIC_API_KEY="sk-ant-..."

# Add to your shell profile so it persists
echo 'export ANTHROPIC_API_KEY="sk-ant-..."' >> ~/.zshrc
source ~/.zshrc

# Option 2: Claude Code will prompt you on first launch
claude
```

### Verify the Installation

```bash
claude --version
# Expected: claude-code/X.Y.Z

claude --help
# Shows all available flags and commands
```

### Your First Launch

```bash
# Navigate to any project directory
mkdir my-first-claude-project
cd my-first-claude-project

# Start Claude Code
claude
```

You will see the interactive REPL. Type a message and press Enter.

```
> Hello! What can you help me with?
```

Claude will respond and wait for your next message. Type `/help` to see built-in commands.

---

## 3. Your First Session

### The Interactive REPL

Claude Code runs as an interactive Read-Eval-Print Loop (REPL). The basic flow is:

```
claude                    # start the session
> your task here          # type a task
[Claude responds]         # Claude reads, executes, responds
> follow-up or approval   # continue the conversation
/exit                     # end the session
```

### Essential Built-in Commands

| Command | What it does |
|---|---|
| `/help` | Show all available commands |
| `/plan` | Enter planning mode — Claude outlines steps before acting |
| `/clear` | Clear conversation history (frees context) |
| `/compact` | Summarize history to free context while keeping memory |
| `/status` | Show current token usage |
| `/exit` or `Ctrl+C` | End the session |
| `/init` | Generate a CLAUDE.md for the current directory |

### Your First Real Task

Create a simple project and ask Claude to scaffold it:

```bash
mkdir todo-app && cd todo-app
claude
```

```
> Create a simple todo app in TypeScript with functions to add, remove, 
  list, and mark todos as done. Write the code to src/todo.ts and add 
  tests in src/todo.test.ts using Node's built-in test runner.
```

Watch what happens:
1. Claude reads your directory (sees it's empty)
2. Proposes what it will create
3. Creates `src/todo.ts` and `src/todo.test.ts`
4. May run `npm init` and install dependencies
5. Runs the tests to verify they pass

### Approving Actions

By default, Claude asks for permission before running commands. You will see prompts like:

```
Claude wants to run: npm init -y
Allow? [Y/n]
```

Press `Y` (or just Enter) to approve, `n` to deny.

---

## 4. Understanding the Context Window

### What Is a Context Window?

The context window is the total amount of text Claude can "see" at once — your instructions, the conversation history, and any files it has read. Claude Code uses **Claude Sonnet** or **Claude Opus**, which have 200,000-token context windows.

A rough guide to tokens:
- 1 token ≈ 4 characters of English text
- 200,000 tokens ≈ 150,000 words ≈ 300–400 pages of text
- A typical source file ≈ 500–2,000 tokens

### How Context Gets Used

```
┌─────────────────────────────────────────────┐
│              Context Window (200K)           │
├─────────────────────────────────────────────┤
│ CLAUDE.md instructions         ~1,000 tokens │
│ Conversation history           ~5,000 tokens │
│ Files read this session       ~10,000 tokens │
│ Tool outputs (command results) ~2,000 tokens │
│ Available for new content    ~182,000 tokens │
└─────────────────────────────────────────────┘
```

### Signs You're Running Out of Context

- Claude starts forgetting earlier instructions
- Responses become less coherent
- You see a warning about context length

### Managing Context as a Beginner

```
# Option 1: Start fresh when switching tasks
/clear

# Option 2: Compact the history
/compact

# Option 3: Start a new session
/exit
claude
```

**Golden rule:** One session, one task. Don't ask Claude to add a feature, then fix a bug, then refactor tests, all in one session. Start fresh between unrelated tasks.

---

## 5. Writing Your First CLAUDE.md

### What Is CLAUDE.md?

`CLAUDE.md` is a special file that Claude Code automatically reads at the start of every session. It's your standing instructions — think of it as the onboarding doc you'd give a new developer joining your project.

### Auto-Generate One

```bash
cd your-project
claude
> /init
```

Claude will analyze your project and generate a `CLAUDE.md`. Review it and adjust.

### Manual CLAUDE.md Template

Create `CLAUDE.md` in your project root:

```markdown
# Project: My Todo App

## What this project does
A TypeScript CLI todo manager with SQLite storage.

## Tech Stack
- Runtime: Node.js 18+
- Language: TypeScript 5.x
- Database: SQLite via better-sqlite3
- Test runner: Node's built-in test runner (`node --test`)

## Development Commands
- `npm run dev` — run in development mode
- `npm test` — run all tests
- `npm run build` — compile TypeScript
- `npm run lint` — run ESLint

## Code Conventions
- Use async/await, not callbacks
- All functions must have JSDoc comments
- Error handling: always use typed errors (never throw strings)
- File naming: kebab-case for files, PascalCase for classes

## Project Structure
src/
  todo.ts        — core todo logic
  db.ts          — database layer
  cli.ts         — CLI entry point
tests/
  todo.test.ts   — unit tests

## Do Not Touch
- The `migrations/` directory — ask before modifying
- `package-lock.json` — never edit manually

## Testing Requirements
- All new functions must have tests
- Run `npm test` before considering any task complete
```

### Why CLAUDE.md Matters

Without `CLAUDE.md`, Claude has to guess your conventions. With it, Claude:
- Knows which test command to run
- Knows your code style preferences
- Knows what NOT to touch
- Understands your project structure

For more details, see [`docs/06-claude-md.md`](docs/06-claude-md.md).

---

## 6. Simple Coding Tasks

### Task 1: Add a New Function

```
> Add a function `searchTodos(query: string)` to src/todo.ts that filters 
  todos by matching the query string against the todo text (case-insensitive). 
  Add a test for it.
```

### Task 2: Fix a Bug

```
> The `removeTodo` function throws an uncaught error when given an ID that 
  doesn't exist. Make it return false instead of throwing.
```

### Task 3: Refactor

```
> The `listTodos` function in src/todo.ts is getting long. Extract the 
  formatting logic into a separate `formatTodo` helper function.
```

### Task 4: Add Documentation

```
> Add JSDoc comments to all exported functions in src/todo.ts following 
  our convention of describing what the function does, its parameters, 
  and return value.
```

### Writing Good Task Descriptions

Compare these two prompts:

**Vague (bad):**
```
> make the code better
```

**Specific (good):**
```
> Refactor the `createUser` function in src/auth/user.ts to:
  1. Validate email format using a regex before saving
  2. Hash passwords using bcrypt (already installed) 
  3. Return a typed Result object instead of throwing on failure
  Keep existing tests green.
```

**The specificity formula:**
- **What** to change (function name, file)
- **How** to change it (the approach)
- **Constraints** (don't break tests, keep existing API)

---

## 7. Understanding Permissions

### The Permission Model

Claude Code operates in a **trust but verify** model. It will:
1. Tell you what it plans to do before doing it
2. Ask permission before running shell commands
3. Show you file diffs before writing them (in some modes)
4. Never use `sudo` without explicit approval

### Permission Levels

```bash
# Default: Ask before every command
claude

# Auto-approve safe commands (read-only + known-safe)
claude --dangerously-skip-permissions  # NOT recommended for beginners

# Specific allowlist
claude --allowedTools "Bash(npm test),Bash(npm run build)"
```

### What Claude Can and Cannot Do by Default

| Action | Allowed by default |
|---|---|
| Read any file in the project | Yes |
| Create new files | Yes (with confirmation) |
| Edit existing files | Yes (with confirmation) |
| Run `npm`, `python`, `node` | Yes (with confirmation) |
| Run `git` commands | Yes (with confirmation) |
| Install packages | Yes (with confirmation) |
| Delete files | Asks explicitly |
| Network requests from bash | Asks explicitly |

### The Safety Mindset

Always review what Claude is about to run. If a command looks unexpected:

```
Claude wants to run: rm -rf node_modules && npm install
Allow? [Y/n]
```

Ask yourself:
- Does this make sense for the task I described?
- Could this cause data loss?
- Is there a safer way to achieve the same result?

It's always fine to say `n` and ask Claude to explain or use a different approach.

---

## 8. When to Use /plan Mode

### What Is /plan Mode?

When you type `/plan` before or during a task, Claude will:
1. Analyze the task
2. Break it into numbered steps
3. Show you the plan and ask for approval
4. Only execute after you confirm

### When to Use /plan

Use `/plan` when:
- The task involves **multiple files** (more than 3)
- You're **unsure of the scope** ("refactor the entire auth module")
- The task is **risky** (database migrations, removing code)
- You're **learning** what Claude intends to do

```
> /plan Migrate the database layer from SQLite to PostgreSQL. 
  The connection string is in .env. Keep all existing tests passing.
```

Claude will output something like:

```
Plan:
1. Install `pg` and `@types/pg` packages
2. Create src/db/postgres.ts adapter mirroring the SQLite interface
3. Update src/db/index.ts to export the new adapter
4. Update .env.example with PostgreSQL connection vars
5. Migrate each query in src/db/sqlite.ts to PostgreSQL syntax
6. Run `npm test` to verify all tests pass
7. Remove the SQLite dependency

Does this plan look correct? Should I proceed?
```

You can say "Yes, proceed", "Skip step 7 for now", or "Actually, also update the README".

### When NOT to Use /plan

- Simple, single-file changes
- When you already know exactly what you want
- Quick bug fixes with obvious solutions

---

## 9. Common Beginner Mistakes

### Mistake 1: Too-Vague Tasks

```
# Bad
> fix the bug

# Good
> The login function in src/auth.ts throws "Cannot read property 'id' of undefined" 
  when the user doesn't exist in the database. Fix it to return null instead.
```

### Mistake 2: One Giant Session

```
# Bad: doing everything in one session
> build me an entire e-commerce platform

# Good: incremental tasks
> Create the User model in src/models/user.ts with fields: id, email, 
  hashedPassword, createdAt. Use the existing database module in src/db.ts.
```

### Mistake 3: Not Having a CLAUDE.md

Without CLAUDE.md, you'll waste tokens re-explaining your project on every session. Write it once, save it forever.

### Mistake 4: Approving Without Reading

Always read what Claude wants to run before approving. It's rare but possible for Claude to misunderstand and propose something destructive.

### Mistake 5: Not Running Tests

```
# After Claude finishes a task, always verify:
> Run the tests and show me the results
```

Or add to your CLAUDE.md: "Always run `npm test` after making changes."

### Mistake 6: Forgetting `/compact` on Long Sessions

If you're in a long session and Claude starts seeming forgetful, run `/compact`. This summarizes the conversation history into a concise brief, freeing context.

### Mistake 7: Not Using `/plan` for Big Tasks

If Claude starts editing 10 files and you didn't expect that, you've lost control. Use `/plan` first.

### Mistake 8: Asking Claude to Guess Your Preferences

```
# Bad
> write a function to parse dates

# Good  
> write a function to parse ISO 8601 date strings using the `date-fns` 
  library (already installed). Return a Date object or null if invalid.
```

---

## 10. First Project Walkthrough

Let's build a complete mini-project from scratch using Claude Code.

### Project: CLI Weather App

**Goal:** A TypeScript CLI app that fetches weather for a city using the Open-Meteo API (free, no key needed).

### Step 1: Setup

```bash
mkdir weather-cli && cd weather-cli
claude
```

### Step 2: Initialize the Project

```
> Initialize a TypeScript Node.js project with:
  - package.json (name: weather-cli, type: module)  
  - tsconfig.json targeting ES2022 with moduleResolution: bundler
  - A .gitignore for node_modules and dist/
  - Install typescript and tsx as dev dependencies
```

### Step 3: Create CLAUDE.md

```
> /init
```

Review and add:

```markdown
## API
Using Open-Meteo (https://api.open-meteo.com) — free, no API key needed.
Geocoding: https://geocoding-api.open-meteo.com/v1/search?name={city}
Weather: https://api.open-meteo.com/v1/forecast?latitude={lat}&longitude={lon}&current_weather=true

## Commands
- npm run dev -- <city>  — run the app
- npm test               — run tests
```

### Step 4: Build the App

```
> Create src/weather.ts with:
  1. A `geocodeCity(city: string)` function that calls the geocoding API 
     and returns {lat, lon, name} or null if not found
  2. A `getCurrentWeather(lat: number, lon: number)` function that returns
     {temperature, windspeed, weathercode}
  3. A `describeWeather(weathercode: number)` function using the WMO 
     weather code table (https://open-meteo.com/en/docs) to return a 
     human-readable string

All functions should be async and handle network errors gracefully.
```

### Step 5: Build the CLI Entry Point

```
> Create src/index.ts as the CLI entry point that:
  1. Takes a city name from process.argv[2]
  2. Shows "Looking up [city]..." while fetching
  3. Prints: "[City]: [temperature]°C, [description], wind [windspeed] km/h"
  4. Exits with code 1 and a helpful message if city not found

Add a "dev" script to package.json: "tsx src/index.ts"
```

### Step 6: Add Tests

```
> Add tests in src/weather.test.ts using Node's built-in test runner. 
  Test the following:
  1. describeWeather() returns correct strings for codes 0, 2, 61, 95
  2. geocodeCity() returns null for "NonexistentCityXYZ123"
  3. geocodeCity() returns coordinates for "London"
  
  Use the built-in fetch (Node 18+). Add "test" script: "node --test src/*.test.ts"
```

### Step 7: Verify Everything Works

```
> Run the tests. If they pass, run the app with "London" as the city name 
  and show me the output.
```

### Step 8: Polish

```
> Add a --help flag that prints usage instructions, and handle the case 
  where no city argument is provided (show --help automatically).
```

### What You've Learned

By completing this walkthrough you've practiced:
- Project initialization via Claude
- Creating CLAUDE.md with API documentation
- Incremental task delegation
- Test-first development
- CLI argument handling

---

## 11. Key Takeaways

- **Claude Code is a terminal-based AI pair programmer** that can read, write, and execute in your project
- **Install with** `npm install -g @anthropic-ai/claude-code`
- **CLAUDE.md is your most important file** — it's the standing brief Claude reads every session
- **The context window is finite** — use `/compact` or `/clear` between unrelated tasks
- **Use `/plan` for multi-file or risky tasks** — always know what Claude intends before it acts
- **Be specific in your task descriptions** — who, what, how, and what constraints
- **Review before approving** — Claude is powerful but you are responsible for the outcome
- **One session, one task** — don't mix unrelated concerns in a single conversation

---

## 12. Exercises

### Exercise 1: Installation Check
Install Claude Code and verify it works. Run `claude --version` and post the output.

### Exercise 2: First CLAUDE.md
Pick any project you're working on (or clone an open-source repo). Run `/init` and review the generated CLAUDE.md. Manually add 3 things it missed.

### Exercise 3: Simple Function
Ask Claude to add a function to a file in your project. Review the diff before approving. Run the tests afterward.

### Exercise 4: Bug Fix
Introduce a deliberate bug in a simple file (e.g., off-by-one error). Start a new Claude session and describe the bug. See how Claude diagnoses and fixes it.

### Exercise 5: Full Project
Build the Weather CLI from the walkthrough above. Try modifying the task descriptions and see how different specificity affects the output quality.

### Exercise 6: Context Experiment
Start a session and describe a task. Then use `/status` to see how many tokens are being used. Use `/compact` and check again. Notice the difference.

---

## Next Steps

Once you're comfortable with the basics:
- Read [`INTERMEDIATE_GUIDE.md`](INTERMEDIATE_GUIDE.md) for context engineering and multi-file workflows
- Study [`docs/06-claude-md.md`](docs/06-claude-md.md) for advanced CLAUDE.md patterns
- Explore [`docs/11-common-mistakes.md`](docs/11-common-mistakes.md) for a full list of pitfalls
- Check [`docs/appendix-cheatsheet.md`](docs/appendix-cheatsheet.md) for a quick reference

---

*Part of the [Claude Mastery](CLAUDE_MASTERY.md) learning series.*

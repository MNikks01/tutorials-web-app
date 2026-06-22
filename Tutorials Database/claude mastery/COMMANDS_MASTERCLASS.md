# Commands Masterclass

[← Skills Masterclass](SKILLS_MASTERCLASS.md) · [Index](README.md) · [Next: Hooks Masterclass →](HOOKS_MASTERCLASS.md)

> Slash commands are reusable, parameterized prompts you invoke by name. This document covers built-in commands, the custom command file format, and 13 production-ready commands (full files in [`.claude/commands/`](.claude/commands/)).

---

## Table of Contents

1. [What Slash Commands Are](#1-what-slash-commands-are)
2. [Built-In Commands](#2-built-in-commands)
3. [Custom Command Files](#3-custom-command-files)
4. [Arguments & Parameters](#4-arguments--parameters)
5. [When to Create a Custom Command](#5-when-to-create-a-custom-command)
6. [The 13 Example Commands](#6-the-13-example-commands)
7. [Commands vs Skills vs Sub-Agents](#7-commands-vs-skills-vs-sub-agents)
8. [Exercises](#8-exercises)

---

## 1. What Slash Commands Are

A slash command is shorthand for "run this specific, often-repeated prompt, optionally with arguments." Typing `/create-component Button` expands into a full prompt template with `Button` substituted in — saving you from retyping a detailed multi-paragraph instruction every time.

```mermaid
flowchart LR
    INPUT["/create-component Button --with-tests"] --> PARSE[Parse command name + args]
    PARSE --> TEMPLATE[Load .claude/commands/create-component.md]
    TEMPLATE --> SUBSTITUTE["Substitute $ARGUMENTS / $1, $2..."]
    SUBSTITUTE --> EXPANDED[Fully-expanded prompt]
    EXPANDED --> CLAUDE[Sent to Claude as the user turn]
```

---

## 2. Built-In Commands

| Command | Purpose |
|---|---|
| `/help` | List available commands and usage |
| `/clear` | Wipe conversation history; CLAUDE.md reloads fresh |
| `/compact` | Summarize conversation to free context space while preserving key info |
| `/plan` | Enter Plan Mode — Claude proposes a plan before making changes |
| `/memory` | View or edit persistent memory files |
| `/review` | Review the current diff/PR |
| `/init` | Bootstrap a CLAUDE.md for the current repo by analyzing it |
| `/agents` | List/manage configured sub-agents |
| `/permissions` | View or change tool permission settings |
| `/cost` | Show token usage and cost for the current session |
| `/model` | Switch the active model |

> Built-in command names and exact behavior can change between Claude Code versions — run `/help` in your installed version to see the authoritative list.

---

## 3. Custom Command Files

Custom commands live in `.claude/commands/<name>.md`. The filename (minus `.md`) becomes the command name. The file's content is a prompt template, optionally with frontmatter.

```
.claude/commands/
├── create-api.md          → /create-api
├── create-feature.md      → /create-feature
├── create-component.md    → /create-component
├── create-service.md      → /create-service
├── create-agent.md        → /create-agent
├── create-mcp-server.md   → /create-mcp-server
├── create-skill.md        → /create-skill
├── create-hook.md         → /create-hook
├── review-code.md         → /review-code
├── debug.md                → /debug
├── refactor.md             → /refactor
├── write-tests.md          → /write-tests
├── deploy-check.md          → /deploy-check
└── create-pr.md             → /create-pr
```

### Minimal example: `.claude/commands/write-tests.md`

```markdown
---
description: Generate tests for a file or function, following project conventions
---

Write tests for: $ARGUMENTS

1. Locate an existing test file in the same package/module to match conventions
   (test framework, naming, assertion style, fixture patterns).
2. Identify untested branches: happy path, edge cases (empty/null/boundary),
   and error paths.
3. Write tests covering all of the above.
4. Run the test suite for this file and fix any failures.
5. Report a one-line summary: tests added, coverage delta if measurable.
```

Invoking `/write-tests src/utils/pricing.ts` substitutes `$ARGUMENTS` with `src/utils/pricing.ts`.

---

## 4. Arguments & Parameters

| Syntax | Meaning |
|---|---|
| `$ARGUMENTS` | Everything after the command name, as one string |
| `$1`, `$2`, ... | Positional arguments if the command splits on whitespace |
| (no placeholder) | Command runs with no parameterization — purely a fixed macro |

### Example with positional arguments: `.claude/commands/create-pr.md`

```markdown
---
description: Create a PR description from the current branch's diff
---

Generate a pull request description for the current branch against `$1`
(default: `main` if not specified).

1. Run `git diff $1...HEAD --stat` and `git log $1..HEAD --oneline` to
   understand the scope of changes.
2. Read the actual diffs for the changed files to understand *what* changed,
   not just file names.
3. Produce a PR description with: Summary, Changes (bulleted), Testing
   (how was this verified), and Risk/Rollback notes.
4. Do not open or submit the PR — output the description as markdown for the
   user to paste.
```

---

## 5. When to Create a Custom Command

| Signal | Create a command? |
|---|---|
| You've typed a similar multi-paragraph instruction 3+ times | Yes |
| The task has a fixed sequence of steps regardless of input | Yes |
| The task is genuinely different every time (no fixed structure) | No — just write the prompt |
| The "expertise" applies across many different commands | That's a **skill**, not a command |
| The task should run autonomously on every file edit | That's a **hook**, not a command |

---

## 6. The 13 Example Commands

Full files for all of these are in [`.claude/commands/`](.claude/commands/). Each entry below: **Purpose → Syntax → Example → Implementation summary.**

### `/create-api`
- **Purpose:** Scaffold a new REST API endpoint (route, handler, validation, types, test).
- **Syntax:** `/create-api <resource> <method> <path>`
- **Example:** `/create-api orders POST /api/orders`
- **Implementation:** Reads existing route files for conventions → creates route + handler + Zod/validation schema + types → adds to router → writes a test → runs the test.

### `/create-feature`
- **Purpose:** End-to-end feature scaffold spanning frontend + backend + tests.
- **Syntax:** `/create-feature <description>`
- **Example:** `/create-feature "users can export their data as CSV"`
- **Implementation:** Produces a short plan (Plan Mode) → backend endpoint → frontend component/hook → tests for both → updates CLAUDE.md if a new convention was introduced.

### `/create-component`
- **Purpose:** New React component with types, styles, and tests following project conventions.
- **Syntax:** `/create-component <Name> [--with-tests] [--with-story]`
- **Example:** `/create-component OrderSummaryCard --with-tests`
- **Implementation:** Applies the `react-expert` skill conventions → creates `Component.tsx`, optional `.test.tsx` and `.stories.tsx` → wires up exports.

### `/create-service`
- **Purpose:** Scaffold a new microservice (folder structure, Dockerfile, CI entry, health check).
- **Syntax:** `/create-service <name> [--lang=node|python|go]`
- **Example:** `/create-service notification-service --lang=node`
- **Implementation:** Copies a service template → updates monorepo workspace config → adds Dockerfile + docker-compose entry → adds CI job → writes a `CLAUDE.md` for the new service.

### `/create-agent`
- **Purpose:** Scaffold a new agent (system prompt, tools, eval cases) following [AGENTS_MASTERCLASS.md](AGENTS_MASTERCLASS.md) templates.
- **Syntax:** `/create-agent <name> "<responsibilities>"`
- **Example:** `/create-agent changelog-writer "Summarize merged PRs into a CHANGELOG entry"`
- **Implementation:** Creates `.claude/agents/<name>.md` with Responsibilities/Instructions/Constraints/Tools sections → creates a starter eval file.

### `/create-mcp-server`
- **Purpose:** Scaffold a new MCP server project (TypeScript SDK, stdio transport, one example tool).
- **Syntax:** `/create-mcp-server <name>`
- **Example:** `/create-mcp-server jira-mcp`
- **Implementation:** Creates `package.json`, `src/index.ts` with `Server` + `StdioServerTransport`, one example tool with Zod schema, and a `.mcp.json` snippet to register it.

### `/create-skill`
- **Purpose:** Scaffold a new `.claude/skills/<name>/SKILL.md` following [SKILLS_MASTERCLASS.md](SKILLS_MASTERCLASS.md) structure.
- **Syntax:** `/create-skill <name> "<when-to-use description>"`
- **Example:** `/create-skill graphql-expert "Use when designing or modifying GraphQL schemas/resolvers"`
- **Implementation:** Creates the folder + `SKILL.md` with frontmatter, prompts for principles/patterns/anti-patterns/checklist sections, leaves `[TODO]` placeholders for the user to fill in domain specifics.

### `/create-hook`
- **Purpose:** Scaffold a new hook script + settings.json registration.
- **Syntax:** `/create-hook <event> <name>` where event ∈ `PreToolUse|PostToolUse|Notification|Stop`
- **Example:** `/create-hook PostToolUse run-lint-after-edit`
- **Implementation:** Creates `.claude/hooks/<name>.sh` (or `.py`) with the correct stdin-JSON contract for the event type → adds a matcher entry to `.claude/settings.json` → explains the exit-code contract (0 = allow, non-zero = block with stderr message).

### `/review-code`
- **Purpose:** Comprehensive review of the current diff (correctness, security, performance, style).
- **Syntax:** `/review-code [--base=<branch>]`
- **Example:** `/review-code --base=main`
- **Implementation:** `git diff <base>...HEAD` → reads CLAUDE.md for conventions → categorizes findings Blocking/Should-fix/Nit (mirrors the Reviewer Agent in AGENTS_MASTERCLASS.md).

### `/debug`
- **Purpose:** Structured debugging session for a given error/symptom.
- **Syntax:** `/debug "<error message or symptom>"`
- **Example:** `/debug "TypeError: Cannot read properties of undefined (reading 'map') in OrdersList"`
- **Implementation:** Reproduce → isolate (Grep for the symbol/error) → form hypothesis → verify with targeted reads/a minimal repro → propose minimal fix → verify fix doesn't break tests.

### `/refactor`
- **Purpose:** Safe, test-covered refactor of a target file/module.
- **Syntax:** `/refactor <path> "<goal>"`
- **Example:** `/refactor src/services/billing.ts "extract the tax calculation into its own pure function"`
- **Implementation:** Confirms test coverage exists for current behavior (writes characterization tests first if missing) → performs refactor → re-runs tests → confirms no behavior change.

### `/write-tests`
- See full example in Section 3.

### `/deploy-check`
- **Purpose:** Pre-deployment checklist (mirrors `engineering:deploy-checklist` skill).
- **Syntax:** `/deploy-check [--env=staging|production]`
- **Example:** `/deploy-check --env=production`
- **Implementation:** Verifies CI status, checks for pending migrations, confirms feature flags, checks rollback plan exists, summarizes risk level.

### `/create-pr`
- See full example in Section 4.

---

## 7. Commands vs Skills vs Sub-Agents

```mermaid
flowchart TD
    Q1{Is it a fixed sequence\nof steps you run on demand?} -->|Yes| CMD[Slash Command]
    Q1 -->|No| Q2{Is it domain expertise that\nshould auto-apply when relevant?}
    Q2 -->|Yes| SKILL[Skill]
    Q2 -->|No| Q3{Does it need an isolated\ncontext / different toolset?}
    Q3 -->|Yes| AGENT[Sub-Agent]
    Q3 -->|No| PROMPT[Just write the prompt directly]
```

A command can *invoke* a sub-agent (`/review-code` might spawn the Reviewer Agent) and can *rely on* skills being active (`/create-component` benefits from `react-expert` being loaded). The three layers are complementary, not competing.

---

## 8. Exercises

1. **Convert a repeated prompt.** Find a prompt you've typed more than twice in this project. Turn it into a `.claude/commands/<name>.md` file with `$ARGUMENTS`.

2. **Add positional arguments.** Modify `/create-pr` to accept a second argument for the PR title, used as a heading in the output.

3. **Command + skill interplay.** Run `/create-component Button` in a project with `react-expert` in `.claude/skills/`. Then remove the skill and run it again. Diff the outputs — what changed?

4. **Build `/create-hook`.** Implement it fully, then use it to scaffold a `PostToolUse` hook that runs `eslint --fix` after any `Edit`/`Write` to a `.ts` file.

5. **Audit for command candidates.** Look at your last 10 Claude Code sessions (or imagine 10 typical ones for this repo). Which 3 prompts are most repetitive and would benefit most from becoming commands?

---

[← Skills Masterclass](SKILLS_MASTERCLASS.md) · [Index](README.md) · [Next: Hooks Masterclass →](HOOKS_MASTERCLASS.md)

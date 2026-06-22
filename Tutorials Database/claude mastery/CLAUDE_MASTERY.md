# The Claude Mastery Manual

> A complete reference for using Claude effectively as a software engineer, AI engineer, and technical founder.
> Optimized for: understanding how Claude *actually* works, communicating efficiently, minimizing token cost, and maximizing output quality.

**Author's note on how to read this:** This is a reference manual, not a tutorial. Skim the table of contents, jump to what you need, and treat the templates/checklists as copy-paste assets. The mental models in Sections 1–3 are the foundation — everything else is application.

---

## Table of Contents

1. [Claude Architecture and Mental Model](#section-1--claude-architecture-and-mental-model)
2. [Claude Code Deep Dive](#section-2--claude-code-deep-dive)
3. [Context Engineering](#section-3--context-engineering)
4. [Token Optimization](#section-4--token-optimization)
5. [Claude Project Structure Best Practices](#section-5--claude-project-structure-best-practices)
6. [Mastering CLAUDE.md](#section-6--mastering-claudemd)
7. [Building AI Agents with Claude](#section-7--building-ai-agents-with-claude)
8. [Working With Existing Codebases](#section-8--working-with-existing-codebases)
9. [Advanced Prompt Engineering](#section-9--advanced-prompt-engineering)
10. [Claude Workflow Playbooks](#section-10--claude-workflow-playbooks)
11. [Common Mistakes](#section-11--common-mistakes)
12. [Claude Mastery Roadmap (30 Days)](#section-12--claude-mastery-roadmap-30-days)
13. [Personal Recommendations](#section-13--personal-recommendations)

---

# Section 1 — Claude Architecture and Mental Model

## 1.1 The single most important mental model

> **Claude is a stateless function that turns a sequence of tokens into the next token, repeated.**

Everything else is a consequence of this. There is no hidden database, no persistent "Claude that remembers you," no background thinking between messages. Each time Claude responds, the *entire* conversation (system prompt + all messages + tool results + files you've shown it) is re-read from scratch and fed through the model in one pass. Then it predicts tokens one at a time until it stops.

```mermaid
flowchart LR
    A[Full token sequence:<br/>system prompt + history +<br/>files + tool results] --> B[Transformer<br/>forward pass]
    B --> C[Probability distribution<br/>over next token]
    C --> D[Sample one token]
    D --> E{Stop token?}
    E -- no --> A
    E -- yes --> F[Response complete]
```

**Practical consequence:** if a fact isn't in the current token sequence, Claude does not know it. Not "forgot it" — never had access to it on this pass. This is the root of almost every misconception about Claude.

## 1.2 How Claude processes prompts internally

A prompt goes through these stages:

| Stage | What happens | Why you care |
|---|---|---|
| **Tokenization** | Text is split into tokens (~3.5–4 chars/token in English; code is denser, ~3 chars/token). | Token count, not word count, drives cost and limits. |
| **Embedding** | Each token becomes a vector. | — |
| **Attention** | Every token "looks at" every other token to build context-aware meaning. | Cost grows with sequence length; distant info is reachable but competes for attention. |
| **Forward pass** | The whole sequence flows through all layers. | This happens *on every single turn*, not once. |
| **Decoding** | Output tokens are generated one at a time, each appended and re-fed. | Long outputs cost output tokens, which are billed at a higher rate than input. |

**Key insight: attention is global but not uniform.** Claude *can* reference anything in the window, but information that is recent, repeated, or structurally prominent (headings, the top/bottom of the prompt, explicit labels) gets used more reliably than a single sentence buried in the middle of a 100k-token dump. This is the "lost in the middle" effect.

## 1.3 How context windows work

The **context window** is the maximum number of tokens (input + output) the model can consider at once. Think of it as a desk, not a filing cabinet:

```mermaid
flowchart TB
    subgraph Window["Context Window (the desk)"]
        SP[System prompt / tools]
        MEM[CLAUDE.md, recalled memory]
        HIST[Conversation history]
        FILES[Files & tool outputs you've pulled in]
        OUT[Space reserved for output]
    end
    DISK[(Your repo on disk<br/>= the filing cabinet)] -. read on demand .-> FILES
```

- Everything on the desk competes for the same finite space.
- The repo on disk is *not* in context until something reads a file into the window.
- When the window fills, older content must be summarized or dropped (see 1.6).

**Mental model:** You are the desk's space manager. Your job in context engineering (Section 3) is to keep the *right* papers on the desk and the irrelevant ones in the cabinet.

## 1.4 How Claude reads files

Claude does not "have" your codebase. In Claude Code, reading a file is an explicit **tool call** that pulls file contents into the window:

```mermaid
sequenceDiagram
    participant U as You
    participant C as Claude
    participant T as Tools (Read/Grep/Glob)
    participant FS as Filesystem
    U->>C: "Fix the auth bug"
    C->>T: Grep "login" / Glob "**/auth*"
    T->>FS: search
    FS-->>T: matching paths + lines
    T-->>C: results (now in context)
    C->>T: Read src/auth/session.ts
    T->>FS: read file
    FS-->>C: file contents (now in context)
    C->>C: reason over what's in window
    C->>U: proposes edit
```

Consequences:
- **Reading is not free.** A 1,500-line file you Read is ~15–20k tokens sitting in context for the rest of the turn.
- Claude prefers **search-then-read**: Grep/Glob to locate, then read only the relevant file or range.
- If you paste a huge file when only one function matters, you've spent tokens and added noise.

## 1.5 How Claude prioritizes information

Rough priority order when there's tension between sources:

1. **The current user instruction** (most recent, most specific).
2. **System prompt / harness rules** (safety, tool contracts).
3. **Explicit, structured project instructions** (CLAUDE.md, AGENTS.md).
4. **Recently read code / tool results** (ground truth about the repo).
5. **Earlier conversation history.**
6. **General world knowledge** (training, weakest when it conflicts with the above).

> **Rule of thumb:** specific beats general, recent beats old, shown-code beats remembered-code, and an explicit instruction beats an inferred one.

## 1.6 Memory within a conversation — what's remembered vs. forgotten

| Remembered (in window) | Forgotten / never known |
|---|---|
| Everything still inside the context window | Anything pushed out when the window overflowed |
| Files/tool outputs explicitly read this session | Files you mentioned but never opened |
| Decisions stated earlier *and still in window* | Reasoning it did "silently" but didn't write down |
| Your stated constraints (if not summarized away) | Previous separate conversations (unless a memory system re-injects them) |

When the window approaches its limit, the harness **summarizes older turns** and continues. The summary is lossy: exact code, precise numbers, and subtle constraints can be compressed away. This is why **writing important decisions into a file** (CLAUDE.md, a spec, a comment) is more durable than keeping them "in the chat."

**Misconception:** "I told Claude earlier, so it remembers." → Only true if that text is still in the window or persisted to a file. After a long session or a summarization event, treat it as gone unless re-stated or written down.

## 1.7 How Claude reasons about and plans tasks

Modern Claude can produce explicit **reasoning/thinking** before acting, and Claude Code agents follow an **observe → plan → act → verify** loop:

```mermaid
flowchart LR
    O[Observe<br/>read code, run cmds] --> P[Plan<br/>break into steps]
    P --> A[Act<br/>edit, run, call tools]
    A --> V[Verify<br/>tests, build, diff]
    V -->|issues| O
    V -->|done| DONE[Report]
```

- For ambiguous or large tasks, Claude does better when you let it **plan first** (Plan Mode / "outline before coding").
- For trivial tasks, planning is overhead — just ask directly.
- Claude reasons better with a **goal + constraints + success criteria** than with a vague "make it better."

## 1.8 How Claude decides which files to read

Heuristics it uses (and you can steer):
1. Start from **signposts**: CLAUDE.md, README, package.json/manifest, directory names.
2. **Grep for symbols** named in your request (function, route, error string).
3. Follow **imports** outward from the entry point.
4. Read **tests** to learn intended behavior cheaply.
5. Stop when it has enough to act — it does *not* read the whole repo.

You accelerate this enormously by naming the file/path or pasting the exact error.

## 1.9 How Claude handles large codebases

It does **not** load the whole thing. It treats the repo as a searchable filesystem and pulls in slices. For very large work it uses **sub-agents** (Section 2/7) so each agent's window holds only its slice, and only the conclusion returns to the main thread.

**Misconception:** "Claude read my whole repo." → It read an index/signposts plus the handful of files relevant to the task. Big repos are navigated, not memorized.

## 1.10 Common misconceptions (consolidated)

| Misconception | Reality |
|---|---|
| Claude remembers across sessions | Stateless unless a memory file/system re-injects facts |
| Bigger context = better answers | Past a point, more context dilutes attention ("lost in the middle") |
| It read my entire codebase | It searched and read slices |
| Repeating myself can't hurt | Redundant context costs tokens and can confuse priority |
| It "knows" my framework version | Only if it's in the window (package.json, lockfile) — otherwise it guesses from training |
| Thinking happens between my messages | No background compute; all reasoning is within a turn |

---

# Section 2 — Claude Code Deep Dive

## 2.1 What Claude Code is

Claude Code is an **agentic CLI**: Claude plus a set of tools (Read, Edit/Write, Grep, Glob, Bash, sub-agents, etc.) running in a loop against your filesystem, with a permission layer. You give a goal; it observes the repo, plans, edits files, runs commands, and verifies — asking permission for risky actions.

## 2.2 Typical execution flow

```mermaid
flowchart TD
    START([User goal]) --> LOAD[Load CLAUDE.md + env context]
    LOAD --> UNDERSTAND[Understand request]
    UNDERSTAND --> SEARCH[Grep/Glob to locate relevant code]
    SEARCH --> READ[Read key files/ranges]
    READ --> PLAN{Task big or risky?}
    PLAN -- yes --> PLANMODE[Produce plan / Plan Mode]
    PLAN -- no --> EDIT
    PLANMODE --> APPROVE[User approves]
    APPROVE --> EDIT[Edit files]
    EDIT --> RUN[Run build/tests/linters via Bash]
    RUN --> VERIFY{Pass?}
    VERIFY -- no --> READ
    VERIFY -- yes --> REPORT([Report + diff])
```

## 2.3 How it scans repositories & discovers structure

It does **not** index everything. Order of operations on a fresh repo:

1. Read **CLAUDE.md** (if present) — the highest-signal file.
2. Read **README.md** — purpose, setup, scripts.
3. Read the **manifest** (`package.json`, `pyproject.toml`, `go.mod`, `Cargo.toml`) — language, deps, scripts, entry points.
4. `Glob` the top-level tree — infer architecture from folder names (`src/`, `app/`, `api/`, `components/`, `services/`).
5. Read **config** (`tsconfig.json`, `vite.config`, `next.config`, `docker-compose.yml`) — module resolution, build, services.
6. `Grep` for the **specific symbols** in your task.

## 2.4 Files it reads first and how much they influence behavior

| File | When read | Influence on behavior | What to put in it |
|---|---|---|---|
| **CLAUDE.md** | First, automatically | **Very high** — persistent instructions for every turn | Commands, conventions, do/don'ts, architecture map, gotchas |
| **AGENTS.md** | Loaded as agent instructions where supported | **High** — agent-specific rules, often equivalent/complement to CLAUDE.md | Same role as CLAUDE.md in tools that use it |
| **README.md** | Early | **Medium** — human-oriented; setup & intent | Project purpose, quickstart, scripts |
| **package.json** | Early | **High (factual)** — real scripts, deps, versions, entry | Accurate scripts; it trusts this over guesses |
| **tsconfig.json** | When relevant | **Medium-high** — paths/aliases, target, strictness | Path aliases so it imports correctly |
| **docker-compose.yml** | When infra relevant | **Medium** — services, ports, env, dependencies | Service topology |
| **.env.example** | When config relevant | **Medium** — required config keys (never secrets) | Names of required env vars |
| **architecture docs** (`docs/`, ADRs) | When pointed to or discovered | **Medium-high if linked from CLAUDE.md** | Diagrams, boundaries, decisions |

> **Maximize signal:** CLAUDE.md + an accurate package.json + a short README cover 80% of what Claude needs to behave well. Link architecture docs from CLAUDE.md so they're discoverable.

## 2.5 How it identifies entry points

- Manifest fields: `main`, `module`, `bin`, `scripts.start/dev`, framework conventions (`app/`, `pages/`, `src/index.*`, `main.py`, `cmd/`).
- Server bootstrap files (`server.ts`, `index.ts`, `app.module.ts`).
- For frontends: the router/root component.

## 2.6 How it identifies bugs

```mermaid
flowchart LR
    R[Reproduce / read error] --> L[Locate via Grep on error text/symbol]
    L --> T[Trace data flow through imports]
    T --> H[Form hypothesis]
    H --> C[Check with targeted reads / a test]
    C -->|confirmed| FIX[Propose minimal fix]
    C -->|wrong| H
```

Give it the **exact error message and stack trace** — that's the cheapest, highest-signal bug input.

## 2.7 How it creates implementation plans

For non-trivial work it: restates the goal → lists affected files → orders steps → flags risks/unknowns → defines verification. In Plan Mode it presents this for approval before editing. **Approve or correct the plan** — fixing a plan costs far fewer tokens than fixing a wrong implementation.

## 2.8 How it edits files

- Uses targeted **string-replacement edits**, not full rewrites, to keep diffs small and reviewable.
- Reads a file (or the relevant range) before editing it.
- Prefers matching surrounding style/idioms.
- Runs build/tests after edits when possible.

## 2.9 Token consumption flow

```mermaid
flowchart TD
    A[System prompt + tools<br/>~fixed cost/turn] --> B[CLAUDE.md<br/>every turn]
    B --> C[Conversation history<br/>grows each turn]
    C --> D[Files read this session<br/>persist in window]
    D --> E[Tool outputs<br/>test logs, greps]
    E --> F[Output tokens<br/>billed higher]
```

Where tokens go (typical agentic session):
- **History + read files** dominate over time. A long session re-pays for all retained context every turn.
- **Big tool outputs** (verbose test logs, `cat` of large files) are silent token sinks.
- **Sub-agents** are the antidote: their large reads stay in *their* window; only summaries return.

**Levers:** start fresh sessions per task, read ranges not whole files, prefer Grep over dumping, use sub-agents for big fan-out, keep CLAUDE.md tight.

---

# Section 3 — Context Engineering

## 3.1 What it is

**Context engineering** is the discipline of deciding *what information occupies the model's window, in what form, at what time* — so the model has exactly what it needs and little else. Prompt engineering is wording one message; context engineering is managing the whole window across a task.

## 3.2 Why it matters

Output quality is bounded by what's in the window. Two failure modes:

```mermaid
flowchart LR
    subgraph Under["Under-context"]
        U1[Missing constraints] --> U2[Wrong assumptions]
        U2 --> U3[Plausible but wrong code]
    end
    subgraph Over["Over-context"]
        O1[Dump everything] --> O2[Lost in the middle]
        O2 --> O3[Diluted attention, high cost]
    end
```

The target is the **middle band**: enough to be correct, little enough to stay sharp and cheap.

## 3.3 How context affects output quality

| Context provided | Typical result |
|---|---|
| Vague goal, no files | Generic code, wrong conventions, invented APIs |
| Goal + exact files + constraints + examples | Correct, idiomatic, minimal-diff code |
| Everything dumped, unstructured | Slow, expensive, inconsistent, misses the point |
| Goal + pointers to where to look | Claude fetches precisely; efficient and accurate |

## 3.4 How to provide context efficiently

1. **State the goal and the done-criteria first.**
2. **Give constraints** (stack, versions, style, what *not* to touch).
3. **Point, don't paste**, when the repo is reachable: name files/paths/symbols and let Claude read them.
4. **Paste, don't point**, when it's NOT reachable: exact error, the specific function, the API spec.
5. **Use structure**: headings, bullets, fenced code, explicit labels ("Constraints:", "Acceptance:").
6. **Put the most important thing first and/or last.**

## 3.5 Good vs. bad examples

**❌ Bad**
```
the app is broken can you fix it
```
**✅ Good**
```
Goal: Fix 500 on POST /api/orders.
Error (from logs): "TypeError: Cannot read properties of undefined (reading 'id')"
  at createOrder (src/services/orders.ts:42)
Constraints: don't change the public API shape; add a test.
Acceptance: POST with a valid body returns 201; invalid body returns 400.
Start by reading src/services/orders.ts and its test.
```

**❌ Bad (over-context):** pasting 8 full files "for context."
**✅ Good:** "Relevant files: `orders.ts`, `orderSchema.ts`. Read them as needed; the rest of the repo follows the same patterns."

## 3.6 Real-world workflows by project size

### Small project (script, single service, <50 files)
```mermaid
flowchart LR
    A[Tight CLAUDE.md or none] --> B[One clear goal per message]
    B --> C[Point to 1-3 files]
    C --> D[Iterate in same session]
```
- Minimal ceremony. A short CLAUDE.md (commands + style) is enough.

### Medium project (SaaS, MERN app, 50–500 files)
```mermaid
flowchart LR
    A[CLAUDE.md + README + docs/architecture.md] --> B[Plan Mode for features]
    B --> C[Feature branch per task]
    C --> D[Sub-agent for repo-wide search]
    D --> E[Verify: tests + build per change]
```
- Keep a `docs/` folder with an architecture overview and conventions; link from CLAUDE.md.

### Enterprise project (monorepo, many services)
```mermaid
flowchart TB
    A[Root CLAUDE.md: map of packages] --> B[Per-package CLAUDE.md]
    B --> C[ADRs in docs/adr/]
    C --> D[Scoped sessions: one package/task]
    D --> E[Sub-agents per subsystem]
    E --> F[Strict verification: CI, codeowners]
```
- Never load the whole monorepo into one session. Scope to a package. Use a root CLAUDE.md as a routing map ("for billing, see packages/billing/CLAUDE.md").

---

# Section 4 — Token Optimization

## 4.1 How tokens are consumed

- **Input tokens:** system prompt + CLAUDE.md + history + files + tool outputs — *re-counted every turn.*
- **Output tokens:** what Claude generates (billed at a higher rate than input).
- **Cached tokens:** stable prefixes (e.g. system prompt, CLAUDE.md) can be **prompt-cached**, dramatically cutting the cost of re-sending them. (In the API you set cache breakpoints; in Claude Code, stable context benefits automatically.)

```mermaid
flowchart LR
    subgraph Turn N
        IN[Input = everything in window] --> MODEL[Model]
        MODEL --> OUTN[Output]
    end
    OUTN --> HIST[Appended to history]
    HIST --> INN1[Input of Turn N+1<br/>even bigger]
```

## 4.2 Why costs increase over a session

Cost per turn ≈ (growing history + retained files) × turns. A long session is quadratic-ish in feel: every new turn re-pays for all accumulated context. **The fix is hygiene, not heroics.**

## 4.3 What wastes vs. saves tokens

| Wastes tokens | Saves tokens |
|---|---|
| Dumping whole files / `cat` large files | Grep to lines, Read ranges |
| One giant never-ending session | Fresh session per logical task |
| Re-explaining the project each message | Put durable facts in CLAUDE.md (cached) |
| Verbose tool output (full test logs) | Run focused tests; filter output |
| Pasting generated boilerplate back | Reference by path |
| Vague prompts → many correction rounds | Precise prompt → fewer rounds |
| Doing big research in main thread | Sub-agents return summaries only |
| Asking for huge code blocks you'll edit anyway | Ask for diffs / specific functions |

## 4.4 How to structure prompts efficiently

```
<goal: one line>
Context: <only what's needed; point to files>
Constraints: <stack, versions, do-not-touch>
Acceptance: <how we know it's done>
Output: <diff | function | plan> 
```

- Front-load the goal. Use labels. Ask for the **narrowest useful output**.

## 4.5 How to structure documentation efficiently

- **Terse, factual, scannable.** Bullets > prose. Tables > paragraphs.
- Commands as copy-paste blocks.
- One source of truth per fact (no duplication across README/CLAUDE.md/docs).
- Link out to detail rather than inlining everything (Claude reads on demand).

## 4.6 Templates

### 4.6.1 Token-efficient task prompt
```
Goal: <what + done-criteria>
Files: <paths to read>
Constraints: <versions/style/don't-touch>
Output: minimal diff + one test
```

### 4.6.2 Large-project / monorepo prompt
```
Scope: package <name> ONLY. Do not modify other packages.
Map: this package handles <X>; see packages/<name>/CLAUDE.md.
Goal: <...>
Use a sub-agent to locate usages of <symbol> across the package, then propose a plan before editing.
```

### 4.6.3 Startup / MVP prompt
```
Stage: MVP, optimize for speed + clarity over perfection.
Stack: <...>. No new deps without asking.
Goal: <feature>. Acceptance: <user can do X>.
Cut scope aggressively; flag anything you deferred.
```

### 4.6.4 AI-agent build prompt
```
Build an agent that <goal>.
Tools available: <list>. Memory: <none|store>. 
Constraints: deterministic where possible, log every tool call, fail safe.
Deliver: architecture sketch first, then code, then a test harness.
```

---

# Section 5 — Claude Project Structure Best Practices

## 5.1 Ideal repository layout

```text
repo/
├── CLAUDE.md                 # primary agent instructions (commands, conventions, map)
├── AGENTS.md                 # optional: agent rules for tools that read it
├── README.md                 # human onboarding: purpose + quickstart
├── .env.example              # required config keys (no secrets)
├── package.json              # accurate scripts/deps (ground truth)
├── tsconfig.json             # path aliases, strictness
├── docker-compose.yml        # service topology
├── docs/
│   ├── architecture.md       # system overview + Mermaid diagram
│   ├── conventions.md        # naming, error handling, testing style
│   ├── adr/                  # architecture decision records
│   │   └── 0001-...md
│   └── specs/                # feature specs / requirements
│       └── feature-x.md
├── src/
│   ├── index.ts              # clear entry point
│   ├── modules/<domain>/     # domain-grouped, not type-grouped at scale
│   └── ...
└── tests/
```

## 5.2 Which documents should exist, why, when Claude reads them, how it uses them

| Document | Why it matters | When Claude reads it | How Claude uses it |
|---|---|---|---|
| CLAUDE.md | Persistent rules & map | Every turn | Governs commands, style, boundaries |
| README.md | Human + agent onboarding | Early/exploration | Setup, scripts, intent |
| docs/architecture.md | Boundaries & data flow | When task spans modules | Avoids wrong cross-module edits |
| docs/conventions.md | Consistency | When writing code | Matches your idioms |
| docs/adr/* | Why decisions were made | When changing a decided area | Prevents re-litigating settled choices |
| docs/specs/* | Requirements/acceptance | When implementing a feature | Defines done-criteria |
| .env.example | Config contract | Config/infra tasks | Wires env correctly |

## 5.3 Principles

- **Group by domain at scale** (`modules/billing/…`) so a task touches one folder.
- **Co-locate** code, tests, and a short README per major module.
- **One source of truth** per fact; link rather than duplicate.
- **Discoverability:** every important doc is linked from CLAUDE.md or README.

---

# Section 6 — Mastering CLAUDE.md

## 6.1 Purpose

CLAUDE.md is the **always-loaded instruction file**. It's the cheapest, highest-leverage way to shape Claude's behavior because it's in the window on every turn (and prompt-cacheable). Treat it as the project's "operating manual for the agent."

## 6.2 Structure (recommended skeleton)

```markdown
# <Project> — Claude Instructions

## What this is
<1-3 lines: purpose, stack, stage>

## Commands
- install: `...`
- dev: `...`
- test: `...`        # how to run a single test
- build/lint/typecheck: `...`

## Architecture (map)
<bullet map of modules; link docs/architecture.md>

## Conventions
- language/style, error handling, naming
- testing approach

## Do / Don't
- DO: ...
- DON'T: ... (e.g., don't add deps without asking; don't touch generated/*)

## Gotchas
<non-obvious traps, flaky areas, env quirks>
```

## 6.3 Best practices

- **Terse and factual.** It's read every turn — every line costs tokens forever.
- **Commands must be exact and current.** Claude trusts them.
- **Include how to run ONE test**, not just the whole suite (saves huge token/time).
- **State boundaries** ("never edit `dist/`, `generated/`").
- **Link, don't inline,** long docs.
- **Keep it under ~1–2 pages.** If it's growing, push detail into `docs/` and link.

## 6.4 Common mistakes

| Mistake | Fix |
|---|---|
| Novel-length CLAUDE.md | Trim to commands + conventions + map; link the rest |
| Stale commands/deps | Keep in sync with package.json; review on dep changes |
| Vague style rules ("write clean code") | Concrete rules ("use Result types; no throw in services") |
| Duplicating README | One source of truth; cross-link |
| Secrets/credentials | Never — use .env.example with key names only |

## 6.5 Templates

### Beginner
```markdown
# MyApp — Claude Instructions
## What this is
Small <stack> app. Stage: learning/prototype.
## Commands
- dev: `npm run dev`
- test: `npm test` (single: `npm test -- <file>`)
## Conventions
- TypeScript, functional components, prettier defaults.
## Don't
- Don't add dependencies without asking.
```

### Startup
```markdown
# <Startup> — Claude Instructions
## What this is
<Product> MVP. Stack: <…>. Stage: pre-PMF — optimize for speed + clarity.
## Commands
install/dev/test/build/lint/typecheck: <exact>
## Architecture
- web/ (Next.js), api/ (Express), db/ (Prisma+Postgres). See docs/architecture.md.
## Conventions
- Strict TS. Zod at boundaries. Thin controllers, logic in services.
## Do / Don't
- DO ship vertical slices with one test.
- DON'T over-abstract; DON'T add deps/infra without asking.
## Gotchas
- Auth tokens are httpOnly cookies; don't read them client-side.
```

### SaaS
```markdown
# <SaaS> — Claude Instructions
## What this is
Multi-tenant B2B SaaS. Stack: <…>. 
## Commands
<exact incl. single-test, migration, seed>
## Architecture
- Tenancy: every query scoped by orgId (see docs/architecture.md#tenancy).
- Modules: auth, billing (Stripe), core, admin.
## Conventions
- All DB access via repositories. Money in integer cents. UTC everywhere.
- Feature flags via <tool>.
## Do / Don't
- DO enforce orgId scoping on every new query.
- DON'T log PII; DON'T bypass the repository layer.
## Gotchas
- Stripe webhooks must be idempotent (see services/billing/webhooks.ts).
```

### AI Agent
```markdown
# <Agent> — Claude Instructions
## What this is
LLM agent that <goal>. Runtime: <SDK/model>. 
## Commands
run/eval/test: <exact>
## Architecture
- planner → tool-executor → memory store. Tools in src/tools/*.
## Conventions
- Every tool: typed input schema, validated, logged, idempotent if possible.
- Never let model output reach a shell/db unsanitized.
## Do / Don't
- DO add an eval case for each new capability.
- DON'T expand the tool surface without updating the system prompt + evals.
## Gotchas
- Token budget per run is capped; summarize memory beyond N turns.
```

### Enterprise (monorepo root)
```markdown
# <Org Platform> — Claude Instructions (ROOT)
## What this is
Monorepo. Packages map below; work in ONE package per task.
## Map (where to go)
- packages/web — Next.js app → see its CLAUDE.md
- packages/api — services → see its CLAUDE.md
- packages/billing — Stripe → see its CLAUDE.md
- packages/shared — types/utils (changes ripple; be careful)
## Global rules
- Conventional commits. Codeowners enforced. ADRs in docs/adr.
- Don't cross package boundaries without an interface change + review.
## Commands (root)
- build all: `pnpm -r build`; test pkg: `pnpm --filter <pkg> test`
```

## 6.6 How Claude uses each section

- **Commands** → executes them verbatim; avoids guessing.
- **Architecture/map** → routes its file reads; avoids wrong-module edits.
- **Conventions** → matches style without you restating it.
- **Do/Don't** → hard guardrails it respects across turns.
- **Gotchas** → prevents known failure modes.

---

# Section 7 — Building AI Agents with Claude

## 7.1 Agent planning

Define before coding:
- **Goal & scope** (what it must/won't do).
- **Inputs/outputs** and success metrics (evals!).
- **Tools** it needs (the smallest set).
- **Autonomy level** (suggest vs. act; human-in-the-loop where stakes are high).
- **Failure policy** (retry, fallback, escalate).

## 7.2 Agent architecture (canonical loop)

```mermaid
flowchart TD
    IN[User/Trigger] --> PLAN[Plan: decide next action]
    PLAN --> ACT{Need a tool?}
    ACT -- yes --> TOOL[Call tool w/ validated args]
    TOOL --> OBS[Observe result]
    OBS --> PLAN
    ACT -- no --> ANS[Produce answer]
    ANS --> VERIFY[Self-check / eval]
    VERIFY --> OUT[Respond]
```

## 7.3 Tool usage (the core skill)

- Each tool = **typed schema + validation + side-effect policy + logging**.
- Keep tools **few, orthogonal, well-named**. Overlapping tools confuse selection.
- Make tools **idempotent** where possible; return structured results, not prose.
- **Never** pass raw model output to a shell/DB/HTTP call without validation.

```mermaid
flowchart LR
    M[Model picks tool + args] --> V[Validate args against schema]
    V -- invalid --> E[Return typed error to model]
    V -- valid --> X[Execute side effect]
    X --> R[Return structured result]
    R --> M
```

## 7.4 Memory systems

| Type | Use | Mechanism |
|---|---|---|
| **Short-term** | Within a run | Conversation/window; summarize old turns |
| **Episodic** | "What happened before" | Store run transcripts/summaries, retrieve by recency/relevance |
| **Semantic** | Facts/knowledge | Vector store (RAG) over docs |
| **Persistent/profile** | User prefs, state | Key-value/DB, re-injected at start |

Rule: **store outside the window, retrieve the minimum back in.** Summarize aggressively.

## 7.5 Retrieval systems (RAG)

```mermaid
flowchart LR
    Q[Query] --> EMB[Embed query]
    EMB --> SEARCH[Vector search top-k]
    SEARCH --> RERANK[Re-rank / filter]
    RERANK --> CTX[Inject only top chunks]
    CTX --> LLM[Claude answers w/ citations]
```
- Chunk by meaning (sections), not fixed bytes. Store metadata (source, section) for citations.
- Retrieve **few high-relevance chunks**, not many mediocre ones (Section 3's middle band).
- Always allow "I don't have that" to curb hallucination.

## 7.6 Multi-agent systems

```mermaid
flowchart TD
    ORCH[Orchestrator] --> A1[Researcher]
    ORCH --> A2[Coder]
    ORCH --> A3[Reviewer]
    A1 --> ORCH
    A2 --> ORCH
    A3 --> ORCH
    ORCH --> OUT[Synthesized result]
```
- Use when work **fans out** (parallel research) or needs **separation of concerns** (coder vs. reviewer).
- Each sub-agent has its **own window** → big reads don't pollute the orchestrator.
- Pass **summaries/structured results** between agents, not raw dumps.
- Cost: more agents = more tokens; justify with parallelism or quality gain.

## 7.7 Design patterns

| Pattern | When |
|---|---|
| Single ReAct agent | Simple tool-using tasks |
| Planner/Executor split | Long tasks needing upfront structure |
| Orchestrator + workers | Parallelizable or multi-skill tasks |
| Reflection/critic loop | Quality-critical output (code, writing) |
| Human-in-the-loop gate | High-stakes side effects |

## 7.8 Common mistakes

- Too many overlapping tools → poor selection.
- Stuffing all memory back into the window → cost + "lost in the middle."
- No evals → silent regressions; you can't tell if a change helped.
- Unbounded loops → cap iterations and token budget.
- Trusting model output as code/SQL/shell → injection/destruction risk.

## 7.9 Scaling strategies

- Add **evals first**, then scale capabilities against them.
- **Cache** stable system prompts/tool defs.
- Move heavy retrieval to sub-agents.
- Cap per-run **iteration + token budgets**; degrade gracefully.
- Observe everything (log tool calls, latencies, costs).

---

# Section 8 — Working With Existing Codebases

## 8.1 Repeatable analysis process

```mermaid
flowchart TD
    S1[1. Read signposts<br/>CLAUDE.md, README, manifest] --> S2[2. Map structure<br/>Glob tree, infer domains]
    S2 --> S3[3. Find entry points<br/>scripts, main, routers]
    S3 --> S4[4. Trace one happy path<br/>request → response]
    S4 --> S5[5. Read tests<br/>learn intended behavior]
    S5 --> S6[6. Note conventions + gotchas]
    S6 --> S7[7. Write/update CLAUDE.md + docs/architecture.md]
```

**Prompt to kick this off:**
```
Analyze this repo without changing anything. 
Produce: (1) a one-paragraph purpose, (2) a module map, (3) the main request/data flow, 
(4) conventions you detect, (5) risks/gotchas. 
Use Grep/Glob and read only what you need. Then draft a CLAUDE.md.
```

## 8.2 Documenting unknown systems

- Output a `docs/architecture.md` with a **Mermaid diagram** + module table.
- Capture **decisions** as ADRs as you discover the "why."
- Keep it **generated-from-truth**: derive from code/manifest, mark inferences as assumptions.

## 8.3 Generating architecture diagrams

Ask for Mermaid; verify against real imports. Example target:
```mermaid
flowchart LR
    Client --> API[API Gateway]
    API --> Auth
    API --> Orders
    Orders --> DB[(Postgres)]
    Orders --> Queue[(Job Queue)]
    Queue --> Worker
```

## 8.4 Identifying bugs (in unfamiliar code)

1. Reproduce; capture exact error + stack.
2. Grep the error string / failing symbol.
3. Trace inputs backward to the source of the bad value.
4. Confirm with a **failing test** before fixing.
5. Fix minimally; keep the test.

## 8.5 Refactoring safely

```mermaid
flowchart LR
    G[Green tests first] --> C[Characterize: add tests around current behavior]
    C --> S[Small step refactor]
    S --> T[Run tests]
    T -->|green| S
    T -->|red| R[Revert step]
    S --> D[Done: behavior unchanged, structure improved]
```
- **Never** refactor without a test net. If none exists, write characterization tests first.
- One behavior-preserving step at a time; commit between steps.
- Separate **refactor** commits from **behavior-change** commits.

---

# Section 9 — Advanced Prompt Engineering

## 9.1 Universal anatomy of a strong prompt

```
ROLE/CONTEXT (optional): you are working in <repo/stack>.
GOAL: <one sentence + done-criteria>
INPUTS: <files/paths/errors/specs>
CONSTRAINTS: <versions, style, do-not-touch, no new deps>
PROCESS: <plan first | minimal diff | write test>
OUTPUT FORMAT: <plan | diff | function | doc>
```

## 9.2 Planning prompts
```
Before writing any code, produce an implementation plan for: <feature>.
Include: files to change, order of steps, risks/unknowns, and how we'll verify.
Do not edit yet — wait for my approval.
```

## 9.3 Coding prompts
```
Implement <feature> in <files>.
Constraints: <stack/versions>; match existing patterns in <example file>.
Output: minimal diff + one focused test. Run the test and report results.
```

## 9.4 Refactoring prompts
```
Refactor <target> to <goal: e.g., extract service, remove duplication>.
Behavior must not change. First ensure tests cover it (add characterization tests if missing).
Do it in small steps; show the diff per step.
```

## 9.5 Debugging prompts
```
Bug: <symptom>. Exact error:
<paste stack trace>
Repro: <steps>. 
Form a hypothesis, confirm it with a targeted read or a failing test, THEN fix minimally.
Explain the root cause in 2 lines.
```

## 9.6 Documentation prompts
```
Document <module> for a new engineer.
Format: purpose (2 lines), public API table, data flow (Mermaid), gotchas.
Derive from the code; mark anything you're inferring as "assumption".
Keep it under one page.
```

## 9.7 Architecture prompts
```
Propose 2-3 architectures for <requirement> given constraints <…>.
For each: Mermaid diagram, tradeoffs (cost, complexity, scale), and when to pick it.
Recommend one and justify in 3 bullets.
```

## 9.8 Expert techniques

| Technique | Effect |
|---|---|
| **Done-criteria up front** | Claude self-verifies against it |
| **"Plan, wait for approval"** | Cheap correction before expensive code |
| **Few-shot with a real file** | Locks in your idioms |
| **"Point, don't paste"** | Lets Claude fetch precisely; saves tokens |
| **Ask for the narrowest output** | Less cost, easier review |
| **"List assumptions you made"** | Surfaces silent wrong guesses |
| **Negative constraints** ("don't touch X") | Prevents scope creep |
| **Request a diff** | Reviewable, minimal changes |

---

# Section 10 — Claude Workflow Playbooks

Each playbook = Planning → Architecture → Development → Testing → Deployment → Maintenance, with the prompts/checks that matter.

## 10.1 Building a SaaS product

```mermaid
flowchart LR
    P[Plan: specs in docs/specs] --> A[Architecture: multi-tenant, auth, billing]
    A --> D[Dev: vertical slices]
    D --> T[Test: unit + integration + e2e on critical paths]
    T --> DEP[Deploy: CI/CD, migrations, env]
    DEP --> M[Maintain: monitoring, flags, ADRs]
```
- **Planning:** write `docs/specs/feature.md` (user story + acceptance). Ask Claude to critique scope.
- **Architecture:** lock tenancy model (orgId scoping), authz, billing (Stripe idempotency), data model. ADR each big choice.
- **Development:** ship vertical slices (UI→API→DB→test) one at a time. CLAUDE.md enforces conventions.
- **Testing:** unit for logic, integration for boundaries, e2e for signup/billing.
- **Deployment:** automated migrations, staged envs, feature flags for risky rollouts.
- **Maintenance:** error monitoring, dashboards, scheduled dependency review.
- **Checklist:** ☐ tenant isolation tested ☐ webhooks idempotent ☐ PII not logged ☐ rollback plan.

## 10.2 Building a MERN application

- **Planning:** data model + API contract first (`docs/specs/api.md`).
- **Architecture:** `client/` (React), `server/` (Express), `models/` (Mongoose), shared types. Validation (Zod) at the API boundary.
- **Development order:** schema → API endpoint → tests → React hook → UI. One resource at a time.
- **Testing:** Supertest for API, React Testing Library for components.
- **Deployment:** containerized; env via `.env.example`; Atlas/managed Mongo.
- **Maintenance:** index review, query profiling.
- **Prompt:** `Implement the Orders resource end-to-end: Mongoose model, Express CRUD with Zod validation, Supertest tests, and a useOrders hook. Minimal diff, follow patterns in the Users resource.`

## 10.3 Building an AI Agent

- **Planning:** goal, tool list, autonomy level, **evals** (see 7.1).
- **Architecture:** planner→executor→memory; typed tools; logging (7.2–7.4).
- **Development:** build one tool at a time; add an eval per tool.
- **Testing:** eval suite (golden tasks), adversarial inputs, token-budget tests.
- **Deployment:** cap iterations/budget; observability; kill switch.
- **Maintenance:** track eval scores over time; expand toolset only with new evals.

## 10.4 Building a Chrome Extension

- **Planning:** define permissions (least privilege), MV3, surfaces (popup/content/background).
- **Architecture:** `manifest.json` (MV3), service worker (background), content scripts, message passing.
- **Development:** scaffold manifest → background ↔ content messaging → UI. Mind CSP and isolated worlds.
- **Testing:** load unpacked; test on target sites; check permission prompts.
- **Deployment:** package, store listing, privacy disclosure.
- **Maintenance:** watch for Chrome API/manifest deprecations.
- **Prompt:** `Create an MV3 extension: content script that extracts <data>, background worker that stores it, popup that lists it. Least-privilege permissions; explain each permission.`

## 10.5 Building a Mobile App

- **Planning:** platforms, offline behavior, auth, push.
- **Architecture:** React Native/Expo; navigation; state; API layer; secure storage for tokens.
- **Development:** screen + data hook + test per feature; platform-conditional code isolated.
- **Testing:** component tests; device/emulator smoke tests; deep-link tests.
- **Deployment:** EAS/build pipelines; store submission; OTA updates where allowed.
- **Maintenance:** crash reporting; staged rollouts.

## 10.6 Building a Startup MVP

```mermaid
flowchart LR
    Idea --> Slice[Thinnest end-to-end slice]
    Slice --> Ship[Ship to real users]
    Ship --> Learn[Measure + learn]
    Learn --> Next[Next slice or pivot]
```
- Optimize for **learning speed**. Cut scope ruthlessly. No premature infra/abstraction.
- CLAUDE.md "Startup" template; "no new deps without asking."
- One vertical slice at a time, each shippable.
- **Checklist:** ☐ analytics on key action ☐ auth ☐ deploy pipeline ☐ feedback loop.

## 10.7 Maintaining a production application

- **Daily/triage:** reproduce from exact errors; add regression test before fixing.
- **Dependency hygiene:** scheduled updates; read changelogs; run full suite.
- **Refactors:** behind green tests, small steps (Section 8.5).
- **Incident flow:** mitigate → root-cause with logs → regression test → ADR if systemic.
- **Maintenance checklist:** ☐ monitoring/alerts ☐ backups tested ☐ on-call runbook ☐ rollback verified ☐ deps current.

---

# Section 11 — Common Mistakes

## 11.1 Beginner
| Mistake | Why it happens | Fix |
|---|---|---|
| Vague prompts ("fix it") | Assume Claude has context it doesn't | Goal + files + acceptance |
| Expecting cross-session memory | Anthropomorphizing | Persist facts in CLAUDE.md/files |
| Pasting whole files/repos | "More context = better" | Point to paths; paste only the relevant slice |
| Accepting code blindly | Trust without review | Read the diff; run tests |
| No CLAUDE.md | Don't know it exists | Add a tight one early |

## 11.2 Intermediate
| Mistake | Why | Fix |
|---|---|---|
| One endless session | Convenience | Fresh session per task |
| Letting it code before planning | Impatience | Plan Mode for non-trivial work |
| Refactoring without tests | Overconfidence | Characterization tests first |
| Ignoring token cost of tool output | Invisible | Filter logs; Grep not cat |
| Stale CLAUDE.md/commands | Drift | Keep synced with manifest |

## 11.3 Advanced
| Mistake | Why | Fix |
|---|---|---|
| Multi-agent for everything | Hype | Use only for fan-out/quality gates |
| RAG dumping many chunks | "Recall over precision" | Few high-relevance chunks + re-rank |
| No evals for agents | Hard to measure | Golden tasks before scaling |
| Unbounded agent loops | Missing guards | Cap iterations + token budget |
| Trusting model output as SQL/shell | Underrating injection | Validate/sanitize all tool inputs |
| Over-stuffing context window | Fear of missing info | Middle band; summarize; sub-agents |

---

# Section 12 — Claude Mastery Roadmap (30 Days)

**Format:** ~30–60 min/day. Each day: objective + exercise. Weekly projects consolidate skills.

## Week 1 — Foundations & mental models
| Day | Objective | Exercise |
|---|---|---|
| 1 | Internalize stateless/window model | Run a long session; observe what it "forgets" after summarization. Note 3 examples. |
| 2 | Point vs. paste | Solve one task by pasting files, then again by pointing to paths. Compare token use/quality. |
| 3 | Tokenization intuition | Estimate tokens for a file; compare to actual. Practice trimming context 50%. |
| 4 | Prompt anatomy | Rewrite 5 vague prompts into Goal/Inputs/Constraints/Acceptance form. |
| 5 | CLAUDE.md basics | Write a tight CLAUDE.md for an existing project. |
| 6 | Plan Mode | Take a real feature; make Claude plan, critique, then implement. |
| 7 | **Project:** small CLI/script end-to-end with a CLAUDE.md and one test. |

## Week 2 — Claude Code & codebases
| Day | Objective | Exercise |
|---|---|---|
| 8 | Repo analysis process | Run the Section 8 analysis prompt on an unfamiliar repo. |
| 9 | Generate architecture doc | Produce `docs/architecture.md` with a Mermaid diagram; verify against imports. |
| 10 | Debugging discipline | Fix a real bug using the debugging prompt; require a failing test first. |
| 11 | Safe refactor | Refactor a function behind characterization tests, small steps. |
| 12 | Grep-first habit | Solve a task using only search+ranged reads; avoid full-file reads. |
| 13 | Token audit | Review a session; list top 3 token sinks; redo it 40% cheaper. |
| 14 | **Project:** Onboard to an open-source repo; ship a documented small PR + CLAUDE.md draft. |

## Week 3 — Context & token mastery
| Day | Objective | Exercise |
|---|---|---|
| 15 | Context middle band | Solve a task under-context, over-context, and just-right; compare. |
| 16 | Doc structure | Convert a prose doc into scannable tables/bullets; measure clarity. |
| 17 | Sub-agents | Use a sub-agent for repo-wide search; observe main-thread token savings. |
| 18 | Prompt-cache mindset | Keep stable context stable across turns; note speed/cost effect. |
| 19 | Templates | Build your own task/feature/debug prompt templates file. |
| 20 | Spec-driven dev | Write `docs/specs/x.md`, then implement strictly to acceptance. |
| 21 | **Project:** Build a medium feature in a MERN/SaaS app spec→code→tests. |

## Week 4 — AI agents & integration
| Day | Objective | Exercise |
|---|---|---|
| 22 | Agent design | Spec an agent: goal, tools, autonomy, evals. |
| 23 | Tooling | Implement 2 typed, validated, logged tools. |
| 24 | Evals | Write 5 golden-task evals; run them. |
| 25 | Memory/RAG | Add semantic retrieval; inject only top-k chunks with citations. |
| 26 | Multi-agent | Build orchestrator + researcher + reviewer for one task. |
| 27 | Guardrails | Add iteration/token caps + input validation; test failure modes. |
| 28 | Production maintenance | Practice incident flow: error → repro → regression test → fix. |
| 29 | Workflow integration | Wire Claude into your daily dev loop (Section 13). |
| 30 | **Capstone:** Ship a small AI agent with tools, memory, evals, CLAUDE.md, and docs. |

**Experiments to repeat throughout:** A/B prompts; measure tokens before/after trims; compare planned vs. unplanned implementations; track eval scores.

---

# Section 13 — Personal Recommendations

**Your profile:** 5y React, MERN, learning AI engineering, building agents + automation + startups, into DevOps/cloud.

## 13.1 How to use Claude daily

```mermaid
flowchart LR
    AM[Morning: plan day's tasks in Plan Mode] --> BUILD[Build: vertical slices, point-don't-paste]
    BUILD --> REVIEW[Review every diff + run tests]
    REVIEW --> DOC[Update CLAUDE.md/docs when conventions change]
    DOC --> PM[End of day: capture decisions as ADRs]
```

- **Per task, fresh session.** State goal + acceptance + files. Use Plan Mode for anything non-trivial.
- **Point to paths**, let Claude read. Reserve pasting for errors/specs/external APIs.
- **Always read the diff and run tests** before accepting.
- **Sub-agents** for repo-wide search and parallel research.

## 13.2 Skills to develop (priority order)
1. **Context engineering** — your highest-leverage skill (Section 3).
2. **Eval-driven agent development** — separates toy agents from real ones (7.5, 12 Wk4).
3. **RAG done right** — chunking, re-ranking, citations.
4. **DevOps with Claude** — IaC (Terraform), CI/CD, containerization; ask Claude to generate + you review.
5. **Spec-driven development** — write acceptance first; let it drive code.

## 13.3 Habits to build
- One CLAUDE.md per repo, kept tight and current.
- ADRs for non-obvious decisions.
- "Plan before code" for features; "test before fix" for bugs.
- Token hygiene: Grep-first, ranged reads, fresh sessions.
- Weekly: review eval scores + dependency updates.

## 13.4 Workflows to follow
- **Feature:** spec → Plan Mode → vertical slice → tests → review diff → merge.
- **Bug:** exact error → hypothesis → failing test → minimal fix.
- **Agent:** spec + evals → one tool at a time → guardrails → observe.
- **Onboarding a repo:** Section 8 analysis → generate CLAUDE.md + architecture.md.

## 13.5 Documents to maintain
| Doc | Purpose |
|---|---|
| `CLAUDE.md` (per repo) | Agent operating manual |
| `docs/architecture.md` | System map + diagram |
| `docs/conventions.md` | Idioms Claude should match |
| `docs/adr/*` | Why decisions were made |
| `docs/specs/*` | Acceptance-driven features |
| `prompts/*.md` | Your reusable prompt templates |
| `evals/*` (for agents) | Golden tasks to prevent regressions |

## 13.6 Tools to combine with Claude
- **Version control + CI:** GitHub + Actions (let Claude draft workflows; you gate).
- **Testing:** Vitest/Jest, Supertest, Playwright/RTL — the verification net that makes agentic editing safe.
- **AI stack:** Anthropic SDK with **prompt caching**, a vector DB (e.g., pgvector/Pinecone) for RAG, an eval harness.
- **DevOps/cloud:** Docker, Terraform, your cloud of choice; Claude generates IaC, you review.
- **Observability:** error monitoring + token/cost logging for agents.

## 13.7 Your 90-day action plan
```mermaid
flowchart LR
    M1[Month 1: Master context + Claude Code on MERN work] --> M2[Month 2: Ship one real AI agent with evals + RAG]
    M2 --> M3[Month 3: Add DevOps automation + productionize an MVP]
```
1. **Month 1:** Apply Sections 1–6 to your daily MERN work. Standardize CLAUDE.md + docs across your repos. Hit token-hygiene habits.
2. **Month 2:** Build one production-quality agent (Section 7): typed tools, memory/RAG, evals, guardrails. Treat evals as the deliverable.
3. **Month 3:** Automate your DevOps (CI/CD + IaC via Claude, reviewed by you). Productionize a startup MVP using the Section 10.6 + 10.7 playbooks.

---

## Appendix A — Quick Reference Cheat Sheet

**Prompt skeleton:** `Goal + Inputs(files) + Constraints + Acceptance + Output format`
**Token savers:** point > paste · Grep > cat · ranged reads · fresh sessions · sub-agents · tight CLAUDE.md
**Quality boosters:** plan first · done-criteria up front · few-shot real file · list assumptions · request a diff
**Agent must-haves:** typed/validated tools · evals · iteration+token caps · logging · input sanitization
**Refactor rule:** never without green tests · small steps · separate refactor from behavior commits
**Bug rule:** exact error → hypothesis → failing test → minimal fix

## Appendix B — Master Checklist (pin this)

```
PER TASK
☐ Fresh session, clear goal + acceptance
☐ Pointed to exact files/paths (or pasted exact error/spec)
☐ Plan reviewed (if non-trivial)
☐ Diff read, tests run, before accepting

PER REPO
☐ Tight CLAUDE.md (commands incl. single-test, conventions, do/don't, gotchas)
☐ docs/architecture.md + conventions.md
☐ ADRs for big decisions

PER AGENT
☐ Evals exist and pass
☐ Tools typed, validated, logged, minimal
☐ Iteration + token budget caps
☐ No raw model output to shell/db/http
```

---

*End of manual. Keep this file in your repo (or a personal `knowledge/` repo), link it from your CLAUDE.md, and update it as your workflow evolves.*

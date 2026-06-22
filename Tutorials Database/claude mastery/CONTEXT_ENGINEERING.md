# Context Engineering Masterclass: Managing the AI's Working Memory

> "Context engineering is the practice of deliberately controlling what an AI model knows, when it knows it, and in what order — to maximize the quality and efficiency of its outputs."

---

## Table of Contents

1. [Context Engineering vs Prompt Engineering](#1-context-engineering-vs-prompt-engineering)
2. [The Context Window as a Resource](#2-the-context-window-as-a-resource)
3. [Context Compression Techniques](#3-context-compression-techniques)
4. [Context Summarization Strategies](#4-context-summarization-strategies)
5. [Context Prioritization](#5-context-prioritization)
6. [Context Retrieval — RAG for Code](#6-context-retrieval--rag-for-code)
7. [Context Caching](#7-context-caching)
8. [Large Repository Strategies](#8-large-repository-strategies)
9. [Monorepo Context Management](#9-monorepo-context-management)
10. [The Lost in the Middle Problem](#10-the-lost-in-the-middle-problem)
11. [Context Injection Patterns](#11-context-injection-patterns)
12. [Measuring Context Efficiency](#12-measuring-context-efficiency)
13. [Context Budgeting](#13-context-budgeting)

---

## 1. Context Engineering vs Prompt Engineering

### The Distinction

Prompt engineering asks: "What should I say to get the best output?"

Context engineering asks: "What should the model know, in what form, and in what order — before it begins?"

```
Prompt Engineering                Context Engineering
─────────────────                 ───────────────────
"Please write clean code"    vs.  Feeding the model your ESLint config,
                                  existing code patterns, and test examples
                                  before asking for new code.

"Fix this bug"               vs.  Providing the error trace, relevant source
                                  files, recent git history, and related
                                  test cases before asking.

"Refactor this function"     vs.  Showing similar functions that were
                                  refactored well, the coding standards doc,
                                  and the callers of the function first.
```

Prompt engineering optimizes the **request**. Context engineering optimizes the **knowledge state** of the model before the request.

### Why Context Engineering Matters More

An AI model with perfect context and a mediocre prompt will usually produce better results than one with a perfect prompt and poor context.

Consider: a contractor who has read all your architecture docs, code style guides, and recent PRs will understand your task better — even if you explain it poorly — than one who has never seen your codebase, no matter how well you explain it.

### The Three Levers

Context engineering operates across three dimensions simultaneously:

**What to include**: relevance filtering, compression, selection strategy

**How to format it**: structure and ordering, information density, markup conventions

**When to include it**: timing, caching, retrieval triggers

```mermaid
graph LR
    CE[Context Engineering] --> What[What to Include]
    CE --> How[How to Format It]
    CE --> When[When to Include It]

    What --> Relevance[Relevance filtering]
    What --> Compression[Compression]
    What --> Selection[Selection strategy]

    How --> Structure[Structure and ordering]
    How --> Density[Information density]
    How --> Markup[Markup conventions]

    When --> Timing[Timing]
    When --> Caching[Caching]
    When --> Retrieval[Retrieval triggers]
```

---

## 2. The Context Window as a Resource

### The Desk Metaphor

Think of the context window as a **physical desk**. It has a fixed surface area. Everything you want to work with must fit on the desk at the same time.

- A 200K token context window is a very large desk
- But large codebases fill even large desks quickly
- What you put on the desk determines what the model can work with
- Irrelevant papers on the desk distract from the important ones

### Token Economics

Rough token costs for common content types:

| Content Type | Approximate Tokens |
|---|---|
| 1 line of code | 5–15 tokens |
| 1 function (10–20 lines) | 100–250 tokens |
| 1 file (100–200 lines) | 1,000–2,500 tokens |
| 1 file (500 lines) | 5,000–7,500 tokens |
| Full README | 500–3,000 tokens |
| CLAUDE.md (typical) | 500–2,000 tokens |
| This entire masterclass | ~15,000–20,000 tokens |
| node_modules directory | Millions — never include |

**Claude's context limit**: 200,000 tokens  
**Practical working budget**: ~150,000 tokens (leave room for output and overhead)

At 1,500 tokens per file average, that is roughly 100 files maximum. A mid-size codebase has hundreds or thousands of files. You cannot load them all — selection is mandatory.

### Context Consumption Breakdown in a Typical Claude Code Session

```
Component                         Tokens       Notes
─────────────────────────────── ──────────── ────────────────────────────
System instructions               2,000–5,000  Claude Code internals
CLAUDE.md (root + subdirs)          500–3,000  Your project config
Active conversation history       0 → 80,000+  Grows per exchange
Files read this session          5,000–50,000  Each tool call adds
Tool call overhead                   ~100/call  Protocol overhead
─────────────────────────────── ──────────── ────────────────────────────
Typical working range            30,000–120,000
```

This is why long sessions degrade: history accumulates, budget shrinks.

### The Attention Distribution Problem

LLMs do not read context uniformly. Research shows a U-shaped attention curve:

```
Attention
   ▲
   │ ██                                                ██
   │ ██ █                                           █ ██
   │ ██ ██ █                                     █ ██ ██
   │ ██ ██ ██ █ █ █ █ █ █              █ █ █ █ █ ██ ██ ██
   └──────────────────────────────────────────────────────▶
     Start of context                               End

Content in the middle receives significantly less attention.
```

This means order matters — not just what you include.

---

## 3. Context Compression Techniques

When you need to provide information but cannot afford the full token cost, compress it.

### Technique 1: Summary Headers

Instead of loading entire files, create dense summaries:

```markdown
# COMPRESSED: src/lib/auth.ts
# Full file: 450 lines (~5,500 tokens) → Summary: ~150 tokens

Exports: getSession(), requireAuth(), createJWT(), validateJWT()

- getSession(): reads next-auth session; returns null if unauthenticated
- requireAuth(): throws 401 McpError if unauthenticated; use in server actions
- JWT: RS256 algorithm, 1-hour expiry, payload = {sub, org, roles, jti}
- Dependencies: next-auth, jose, src/db/users.ts
```

150 tokens gives Claude 90% of what it needs to use the auth module correctly.

### Technique 2: Interface Extraction

Strip implementations, keep signatures and types:

```typescript
// COMPRESSED: Full service layer (800 lines → 80 tokens)
// Interfaces only:

interface UserService {
  getUser(id: string): Promise<User | null>;
  createUser(data: CreateUserInput): Promise<User>;
  updateUser(id: string, data: Partial<UpdateUserInput>): Promise<User>;
  deleteUser(id: string): Promise<void>;
  listByOrg(orgId: string, opts?: PaginationOpts): Promise<Page<User>>;
}

interface ProjectService {
  getProject(id: string): Promise<Project | null>;
  createProject(data: CreateProjectInput): Promise<Project>;
  archiveProject(id: string): Promise<void>;
}
```

### Technique 3: Schema Over Data

The database schema tells Claude far more per token than sample rows:

```sql
-- COMPRESSED: 80 tokens vs 100 rows of sample data (8,000 tokens)

CREATE TABLE users (
  id          ULID PRIMARY KEY,
  email       TEXT UNIQUE NOT NULL,
  org_id      ULID REFERENCES organizations(id),
  role        TEXT CHECK (role IN ('owner', 'admin', 'member')),
  created_at  TIMESTAMPTZ DEFAULT NOW(),
  deleted_at  TIMESTAMPTZ  -- soft delete
);

CREATE TABLE projects (
  id          ULID PRIMARY KEY,
  org_id      ULID REFERENCES organizations(id) NOT NULL,
  slug        TEXT UNIQUE NOT NULL,
  name        TEXT NOT NULL,
  created_by  ULID REFERENCES users(id),
  archived_at TIMESTAMPTZ
);
```

### Technique 4: Diff Over Full File

When discussing changes to an existing file, provide the git diff:

```diff
# Full file (500 lines, ~6,000 tokens) → Diff (~200 tokens)

@@ -45,7 +45,12 @@ export async function createUser(data: CreateUserInput) {
-  const user = await db.user.create({ data });
+  const user = await db.user.create({
+    data: {
+      ...data,
+      id: generateULID(),
+    },
+  });
   return user;
```

### Technique 5: Compressed Error Context

When debugging, provide a structured error brief rather than a raw log dump:

```markdown
## Error Brief
Error: Cannot read properties of undefined (reading 'id')
Location: src/server/actions/projects.ts line 87
Expression: project.members.map(m => m.id)

Root cause hypothesis: project was fetched without the members relation included
Related fix: commit a3f9b2c — added `include: { members: true }` to getProject query
Files to check: src/lib/db/projects.ts (the getProject function)
```

### Compression Ratio Reference

| Technique | Original | Compressed | Savings |
|---|---|---|---|
| Summary header | 5,500 tokens | 150 tokens | 97% |
| Interface extraction | 3,000 tokens | 200 tokens | 93% |
| Schema over data | 8,000 tokens | 80 tokens | 99% |
| Diff over file | 6,000 tokens | 200 tokens | 97% |
| Error brief | 2,000 tokens | 150 tokens | 93% |

---

## 4. Context Summarization Strategies

### When to Summarize

Summarize when:
- A session has accumulated 50,000+ tokens of conversation history
- You are starting a new task that needs context from a previous session
- You have explored a large codebase and want to retain key findings without all the browsing history

### Manual Summarization

Before starting a new major task in a long session:

```
"Before we continue to the next feature, please write a summary of:
1. What we built in this session
2. Key architectural decisions made and why
3. Current state — what works, what is partially done
4. The immediate next step

Keep it under 500 words. I will save this and use it to start the next session."
```

Save the result in a file. Reference it in future sessions instead of replying the whole conversation.

### The SESSION_STATE.md Pattern

Maintain a rolling session state file:

```markdown
# Session State
Last updated: 2024-06-10 by Claude

## Current Task
Adding Stripe subscription billing to the SaaS app.

## Completed This Session
- Added Subscription model to Prisma schema (migration: 20240610_add_subscriptions)
- Created createCheckoutSession() server action in src/server/actions/billing.ts
- Added webhook handler for checkout.session.completed event

## In Progress
- Handling subscription.updated and subscription.deleted webhook events
- Need to add subscription status to user session JWT claims

## Pending
- Subscription management UI (upgrade/downgrade/cancel)
- Grace period logic for failed payments

## Key Decisions Made
- Using Stripe Customer Portal for management (avoids building it ourselves)
- Subscription status stored in Subscription table, not on User (allows multiple subs later)
- Free tier: users without a subscription row are considered free tier

## Critical Files Modified
- prisma/schema.prisma — added Subscription model
- src/server/actions/billing.ts — checkout and portal actions
- src/app/api/webhooks/stripe/route.ts — new event handlers
```

### Automated Session Compression

```python
import anthropic

client = anthropic.Anthropic()

def compress_session(conversation_history: list[dict], max_tokens: int = 800) -> str:
    """Compress a long conversation to a dense state summary."""
    
    response = client.messages.create(
        model="claude-opus-4-5",
        max_tokens=max_tokens,
        system=(
            "You are a technical note-taker. Extract only information needed to "
            "resume this work in a future session. Be terse and precise. "
            "Focus on: what was built, decisions made, current state, next steps."
        ),
        messages=[
            *conversation_history,
            {
                "role": "user",
                "content": (
                    "Write a SESSION_STATE.md that captures:\n"
                    "1. Current task (2 sentences)\n"
                    "2. Completed work (bullet points, file paths where relevant)\n"
                    "3. Architecture/design decisions\n"
                    "4. Current state and immediate next step\n"
                    "5. Key code patterns established\n"
                    f"Target: under {max_tokens // 2} tokens total."
                )
            }
        ]
    )
    return response.content[0].text

# Usage: call this when context is getting large
# Save result to SESSION_STATE.md
# Start fresh session with: "Read SESSION_STATE.md and continue the work."
```

### Progressive Summarization

For multi-day projects, summarize as you go:

```
Day 1: Full context → work → save SESSION_STATE.md (v1)
Day 2: SESSION_STATE.md v1 + new context → work → update SESSION_STATE.md (v2)  
Day 3: SESSION_STATE.md v2 + new context → work → update SESSION_STATE.md (v3)
```

Each day's summary builds on the previous. Claude never needs to re-read old conversations.

---

## 5. Context Prioritization

### The Four Zones

Organize context into zones based on attention priority:

```
┌─────────────────────────────────────────────────────────┐
│                    CONTEXT WINDOW                        │
│                                                          │
│  ZONE 1 — SYSTEM (beginning, highest attention)         │
│  ─────────────────────────────────────────────          │
│  • Core instructions (CLAUDE.md)                        │
│  • Identity, constraints, conventions                    │
│  • The "what kind of assistant are you" content         │
│                                                          │
│  ZONE 2 — ANCHORS (near beginning or end)               │
│  ─────────────────────────────────────────────          │
│  • The primary file being worked on                     │
│  • The specific task or error                            │
│  • Examples to emulate                                  │
│                                                          │
│  ZONE 3 — SUPPORTING CONTEXT (middle)                   │
│  ─────────────────────────────────────────────          │
│  • Related files (interfaces, callers, dependencies)    │
│  • Conversation history                                  │
│  • Database schema, type definitions                    │
│                                                          │
│  ZONE 4 — BACKGROUND (lower priority)                   │
│  ─────────────────────────────────────────────          │
│  • Broad codebase overview                              │
│  • Documentation                                        │
│  • Historical context                                   │
│                                                          │
│  THE TASK (end, highest recency attention)              │
│  ─────────────────────────────────────────────          │
│  • The exact question or instruction                    │
└─────────────────────────────────────────────────────────┘
```

### Ordering for Common Tasks

**Debugging:**
```
1. CLAUDE.md
2. The failing file (primary)
3. The error message / stack trace
4. Related test file
5. Called dependencies (interfaces only)
6. [task] "Find and fix the bug causing this error"
```

**Adding a feature:**
```
1. CLAUDE.md
2. Feature specification / brief
3. Files to be modified
4. Similar existing feature as example
5. Relevant types/interfaces
6. [task] "Add the X feature following the pattern shown"
```

**Code review:**
```
1. CLAUDE.md (especially conventions section)
2. The diff or changed files
3. Any related files that provide context
4. [task] "Review this code for correctness, security, and style"
```

### What to Drop First

When context is tight, drop in this order:

1. **Old conversation turns** — summarize and replace (highest token savings)
2. **Documentation files** — Claude already knows popular frameworks
3. **Test files** — keep source, drop tests (Claude can infer test patterns from source)
4. **Boilerplate files** — package.json, tsconfig.json, etc.
5. **Files mentioned but not directly relevant** — load only what the task touches

---

## 6. Context Retrieval — RAG for Code

### The Problem RAG Solves

In large codebases, you cannot load everything into context. Retrieval-Augmented Generation (RAG) automatically finds and injects only the relevant pieces for each specific task.

### Code RAG Architecture

```mermaid
graph TD
    Query[Task Description] --> Embed[Embed query text]
    Embed --> Search[Vector similarity search]

    subgraph "Index — built once, updated on file changes"
        Files[Source files] --> Chunk[Chunk into functions/classes]
        Chunk --> EmbedChunks[Embed each chunk]
        EmbedChunks --> VectorDB[(Vector database)]
    end

    Search --> VectorDB
    VectorDB --> TopK[Top-K relevant chunks]
    TopK --> Inject[Inject into Claude context]
    Inject --> Response[Claude's response]
```

### Chunking Strategy

For code, chunk at the **function/class level**, not the file level:

```python
import ast
import pathlib
from dataclasses import dataclass

@dataclass
class CodeChunk:
    content: str
    filepath: str
    name: str
    chunk_type: str  # "function", "class", "module"
    start_line: int
    docstring: str | None

def chunk_python_file(filepath: str) -> list[CodeChunk]:
    """Extract function and class level chunks from a Python file."""
    source = pathlib.Path(filepath).read_text()
    tree = ast.parse(source)
    lines = source.splitlines()
    chunks = []

    for node in ast.walk(tree):
        if isinstance(node, (ast.FunctionDef, ast.AsyncFunctionDef, ast.ClassDef)):
            # Only top-level and class-level definitions
            if not hasattr(node, '_parent') or isinstance(getattr(node, '_parent', None),
                                                           (ast.Module, ast.ClassDef)):
                end_line = getattr(node, 'end_lineno', node.lineno + 20)
                chunk_lines = lines[node.lineno - 1:end_line]
                docstring = ast.get_docstring(node)

                chunks.append(CodeChunk(
                    content='\n'.join(chunk_lines),
                    filepath=filepath,
                    name=node.name,
                    chunk_type='class' if isinstance(node, ast.ClassDef) else 'function',
                    start_line=node.lineno,
                    docstring=docstring,
                ))

    return chunks

def build_retrieval_text(chunk: CodeChunk) -> str:
    """
    Build the text used for embedding. Include filepath and docstring
    for better semantic search — these give context the raw code lacks.
    """
    parts = [
        f"File: {chunk.filepath}",
        f"Name: {chunk.name}",
        f"Type: {chunk.chunk_type}",
    ]
    if chunk.docstring:
        parts.append(f"Description: {chunk.docstring}")
    parts.append(chunk.content)
    return '\n'.join(parts)
```

### Retrieval in Practice

```python
import chromadb
from anthropic import Anthropic

client = Anthropic()
chroma = chromadb.Client()
collection = chroma.get_or_create_collection("codebase")

def retrieve_for_task(task: str, n_results: int = 5) -> list[str]:
    """Find the most relevant code chunks for a task description."""
    results = collection.query(
        query_texts=[task],
        n_results=n_results,
    )
    return results["documents"][0]

def code_task_with_retrieval(task: str) -> str:
    """Complete a coding task with automatically retrieved context."""
    # Retrieve relevant code
    relevant_chunks = retrieve_for_task(task)
    
    # Build context from retrieved chunks
    retrieved_context = "\n\n---\n\n".join(relevant_chunks)
    
    response = client.messages.create(
        model="claude-sonnet-4-5",
        max_tokens=4096,
        messages=[{
            "role": "user",
            "content": (
                f"Here are the most relevant code sections from the codebase:\n\n"
                f"{retrieved_context}\n\n"
                f"Task: {task}"
            )
        }]
    )
    return response.content[0].text
```

### Making Your Codebase Retrieval-Friendly

Claude Code uses grep and search tools rather than vector search. Help them work well:

```markdown
# In CLAUDE.md — Code Map section

## Key File Index
- Authentication: src/lib/auth.ts, src/middleware/authenticate.ts
- Database: src/lib/db.ts (client), prisma/schema.prisma (schema)
- Email: src/lib/email.ts (uses Resend API)
- Payments: src/lib/stripe.ts, src/server/webhooks/stripe.ts
- Feature flags: src/lib/flags.ts (uses PostHog)
- Background jobs: src/jobs/ (Bull queue, Redis-backed)
- API routes: src/routes/ (Express routers, one file per domain)
```

Also use **consistent, descriptive naming**. A function named `processPaymentWithRetry` is retrieved more accurately than `doPayment`.

---

## 7. Context Caching

### What Prompt Caching Does

Anthropic's prompt caching allows stable context (system prompt, CLAUDE.md, architecture docs, large source files) to be cached on the server side:

- **Speed**: cached tokens are read ~10x faster
- **Cost**: cached tokens cost ~90% less (exact rates vary by model)

### The Cache Breakpoint API

```python
import anthropic

client = anthropic.Anthropic()

# Build a system prompt with cacheable sections
system = [
    {
        "type": "text",
        "text": "You are an expert software engineer working on the following codebase.",
    },
    {
        "type": "text",
        "text": open("CLAUDE.md").read(),
        "cache_control": {"type": "ephemeral"},  # Cache CLAUDE.md
    },
    {
        "type": "text",
        "text": open("src/types/index.ts").read(),
        "cache_control": {"type": "ephemeral"},  # Cache shared types
    },
]

def ask_claude(task: str, relevant_file: str) -> str:
    response = client.messages.create(
        model="claude-sonnet-4-5",
        max_tokens=4096,
        system=system,
        messages=[
            {
                "role": "user",
                "content": [
                    {
                        "type": "text",
                        "text": f"Current file:\n\n```typescript\n{relevant_file}\n```",
                        "cache_control": {"type": "ephemeral"},  # Cache large files too
                    },
                    {
                        "type": "text",
                        "text": task,
                        # No cache_control on the actual task — it changes every call
                    },
                ],
            }
        ],
    )
    
    usage = response.usage
    print(f"Cache write: {usage.cache_creation_input_tokens} tokens")
    print(f"Cache read:  {usage.cache_read_input_tokens} tokens")
    print(f"Uncached:    {usage.input_tokens} tokens")
    
    return response.content[0].text
```

### Cache Strategy by Content Type

| Content | Cache? | Reason |
|---|---|---|
| System instructions | Yes | Identical every call |
| CLAUDE.md | Yes | Changes at most daily |
| Architecture docs | Yes | Rarely changes |
| Database schema | Yes | Changes on migrations only |
| Shared type files | Yes | Changes infrequently |
| Large stable source files | Yes | Saves significant tokens |
| The file being actively edited | Conditionally | Cache between minor edits |
| User messages / tasks | No | Changes every call |
| Dynamic query results | No | Always unique |

### Multi-Turn Caching Pattern

In a multi-turn session, cache grows progressively:

```python
class CachedSession:
    """Manages a multi-turn session with progressive caching."""
    
    def __init__(self, system_prompt: str, stable_files: list[str]):
        self.client = anthropic.Anthropic()
        self.history = []
        
        # Build cached system prompt from stable content
        self.system = [
            {"type": "text", "text": system_prompt},
        ]
        for filepath in stable_files:
            self.system.append({
                "type": "text",
                "text": f"File: {filepath}\n\n{open(filepath).read()}",
                "cache_control": {"type": "ephemeral"},
            })
    
    def send(self, message: str) -> str:
        self.history.append({"role": "user", "content": message})
        
        response = self.client.messages.create(
            model="claude-sonnet-4-5",
            max_tokens=4096,
            system=self.system,
            messages=self.history,
        )
        
        reply = response.content[0].text
        self.history.append({"role": "assistant", "content": reply})
        return reply

# Usage:
session = CachedSession(
    system_prompt=open("CLAUDE.md").read(),
    stable_files=["src/types/index.ts", "prisma/schema.prisma"]
)

# Each subsequent call reuses cached content — much faster and cheaper
session.send("Review the authentication flow")
session.send("Now add MFA support to the login function")
session.send("Write tests for the MFA login path")
```

### Cost Analysis

```
Scenario: 100 API calls, each with 50K tokens of stable context

Without caching:
  100 calls × 50K tokens × $3.00/MTok = $15.00

With caching (cache hit after first call):
  1 call × 50K tokens × $3.00/MTok  = $0.15  (cache write, slightly more)
  99 calls × 50K tokens × $0.30/MTok = $1.49  (cache reads, 90% cheaper)
  Total ≈ $1.64 — roughly 89% savings
```

---

## 8. Large Repository Strategies

### The Core Challenge

A repository with 500 files at 2,000 tokens average = 1,000,000 tokens. Even with a 200K context window, you can load only 20% at once — and you would not want to, because 80% is irrelevant to any given task.

### Strategy 1: Map Then Navigate

First build a map, then navigate into specifics.

```
Turn 1 — Explore:
  "List the top-level directories and describe what each contains in one sentence."

Claude responds with a directory map.

Turn 2 — Narrow:
  "I need to add OAuth login. Which files are most relevant to authentication?"

Claude identifies: src/lib/auth.ts, src/middleware/authenticate.ts, 
                   src/routes/auth.ts, src/models/User.ts

Turn 3 — Work:
  Load only those 4 files (~8,000 tokens) and begin the actual task.
```

This avoids the trap of loading everything and hoping Claude finds what it needs.

### Strategy 2: The Codebase Map File

Create a `docs/CODEBASE_MAP.md` that provides a compressed overview of the entire repository:

```markdown
# Codebase Map
<!-- ~2,000 tokens vs ~500,000 tokens for the full codebase -->

## Application Architecture
Single-page app (React) + REST API (Express) + PostgreSQL
Request flow: Browser → CDN → ALB → ECS (API) → RDS

## Entry Points
- src/server.ts — HTTP server startup, port binding
- src/app.ts — Express app, middleware registration
- src/client/main.tsx — React app mount point

## Core Modules
### src/lib/
- auth.ts — JWT issuance/validation, OAuth flows
- db.ts — pg connection pool, query helpers, transaction wrapper
- email.ts — Resend API client, template rendering
- cache.ts — Redis client, get/set/invalidate helpers
- logger.ts — Pino structured logger, request ID propagation

### src/routes/ (one file per domain)
- users.ts — /api/users/* — CRUD, profile management
- auth.ts — /api/auth/* — login, logout, refresh, OAuth callbacks
- projects.ts — /api/projects/* — project CRUD and membership
- billing.ts — /api/billing/* — Stripe checkout and portal

### src/services/ (business logic)
- UserService.ts, ProjectService.ts, BillingService.ts, EmailService.ts

### src/repositories/ (DB queries)
- UserRepo.ts, ProjectRepo.ts, SubscriptionRepo.ts

## Database
15 tables; key relationships:
  Organization → many Users (via memberships)
  Organization → many Projects
  Project → many Tasks → many Comments
See: prisma/schema.prisma (source of truth)

## Background Jobs (src/jobs/)
All use Bull queues backed by Redis.
- emailDigest — Daily digest, cron: 8am UTC
- expireSessions — Hourly cleanup
- syncStripe — Daily reconciliation

## Tests
- Unit: src/**/*.test.ts (Jest, no DB)
- Integration: tests/integration/*.test.ts (requires test DB)
- E2E: tests/e2e/*.spec.ts (Playwright, requires running server)
```

This single file lets Claude orient in any large codebase within seconds.

### Strategy 3: Dependency-First Loading

When working on a specific file, load its dependencies before it:

```python
def load_with_dependencies(target_file: str, max_depth: int = 2) -> list[str]:
    """
    Load a file and its imports up to max_depth levels.
    Returns files in dependency order (deps first, target last).
    """
    import re
    
    def get_imports(filepath: str) -> list[str]:
        content = open(filepath).read()
        # Match: import ... from './relative/path'
        pattern = r"from ['\"](\./[^'\"]+|\.\.\/[^'\"]+)['\"]"
        return re.findall(pattern, content)
    
    def resolve_path(base: str, relative: str) -> str:
        import os
        base_dir = os.path.dirname(base)
        resolved = os.path.normpath(os.path.join(base_dir, relative))
        # Try with common extensions
        for ext in ['', '.ts', '.tsx', '/index.ts']:
            candidate = resolved + ext
            if os.path.exists(candidate):
                return candidate
        return resolved
    
    visited = set()
    load_order = []
    
    def visit(filepath: str, depth: int):
        if filepath in visited or depth > max_depth:
            return
        visited.add(filepath)
        
        try:
            for imp in get_imports(filepath):
                resolved = resolve_path(filepath, imp)
                visit(resolved, depth + 1)
        except FileNotFoundError:
            return
        
        load_order.append(filepath)
    
    visit(target_file, 0)
    return load_order
```

### Strategy 4: Chunked Analysis for Large-Scale Tasks

For tasks that span the entire codebase (security audits, refactoring surveys):

```markdown
## Pattern: Chunked Survey

Task: "Audit all database queries for N+1 problems"

Step 1: Get the file list
  `find src -name "*.ts" | grep -v test | grep -v node_modules`

Step 2: Process in batches of 10-15 files
  For each batch: "Identify N+1 patterns in these files: [files]"
  Save findings per batch to findings.json

Step 3: Aggregate
  "Here are all N+1 findings across the codebase. Prioritize by severity."

Step 4: Fix by priority
  Load each affected file individually to apply fixes
```

---

## 9. Monorepo Context Management

### The Monorepo Context Problem

A monorepo contains multiple apps and shared packages. Claude needs enough context to understand how they connect without losing task focus.

### The Three-Layer Context Model

```mermaid
graph TB
    subgraph "Layer 0: Monorepo Level (always loaded)"
        Root[Root CLAUDE.md — workspace overview]
        Turbo[turbo.json / nx.json — build config]
    end

    subgraph "Layer 1: Package Level (loaded for relevant package)"
        PkgClaude[packages/X/CLAUDE.md]
        PkgJson[packages/X/package.json]
    end

    subgraph "Layer 2: Task Level (loaded per specific task)"
        TargetFile[Target file]
        RelatedFiles[Direct imports]
        Tests[Relevant tests]
    end

    Root --> PkgClaude
    PkgClaude --> TargetFile
```

### Root CLAUDE.md for Monorepos

```markdown
# MyApp Monorepo — CLAUDE.md

## Workspace Overview
Turborepo monorepo with 2 apps and 4 shared packages.

## Commands (run from repo root)
- Build all: `turbo build`
- Test all: `turbo test`
- Build specific: `turbo build --filter=web`
- Dev: `turbo dev` (starts all apps in dev mode)
- Add package dep: `pnpm add lodash --filter=web`

## Structure
apps/
  web/        — Next.js 14 frontend (port 3000)
  api/        — Fastify REST API (port 4000)
packages/
  db/         — Prisma schema + client (single source of truth for DB)
  ui/         — Shared React components
  types/      — Shared TypeScript types
  config/     — Shared ESLint, TypeScript, Tailwind configs

## Import Rules
- Import packages by name: `import { Button } from "@repo/ui"`
- Apps may NOT import from each other
- Packages may NOT import from apps
- Database access ONLY through @repo/db — never direct Prisma in apps

## Package Summaries
- @repo/db: Prisma client, all migrations, type-safe query helpers
- @repo/ui: 20+ accessible React components, NativeWind + Radix
- @repo/types: Shared types for users, projects, API responses
- @repo/config: ESLint/TS/Tailwind presets (do not modify directly)
```

### Package-Level CLAUDE.md

Each package should document its public surface:

```markdown
# packages/ui — CLAUDE.md

## Public Exports
All from packages/ui/src/index.ts:

Components: Button, Input, Select, Checkbox, Modal, Toast, Table,
            Card, Avatar, Badge, Dropdown, Tabs, Skeleton, Spinner

Utilities: cn() (className merging), toast() (programmatic notifications)

## Adding a New Component
1. Create src/components/NewComponent/
   - NewComponent.tsx (implementation)
   - NewComponent.stories.tsx (Storybook)
   - NewComponent.test.tsx (tests)
   - index.ts (re-export)
2. Export from src/index.ts

## Component Rules
- Use Radix UI primitives where applicable
- All interactive components must have accessible ARIA labels
- Export props type as ComponentNameProps
- Support className prop for customization
- Dark mode via CSS variables (defined in src/styles/tokens.css)

## Do Not
- Do not install new dependencies without checking bundle impact
- Do not use browser globals (this package may be used in SSR)
- Do not hardcode colors — use CSS variable tokens
```

---

## 10. The Lost in the Middle Problem

### What It Is

Research has demonstrated that LLMs show a "U-shaped" attention pattern across long contexts: they pay close attention to content at the beginning and end, but significantly less attention to content in the middle.

For a 50,000-token context, content at position 25,000 tokens (the midpoint) may receive dramatically less attention than content at positions 1,000 or 49,000.

### Why It Matters

If you load 20 files for a task, and the most important file happens to be file 10 of 20 (the middle), Claude may miss key details from it — not due to capability limits, but due to attention distribution.

### Solution 1: Sandwich Critical Content

Put the most important content at both the beginning AND end:

```python
def build_sandwich_context(
    critical_file: str,
    supporting_files: list[str],
    task: str
) -> str:
    """
    Structure: critical content first → supporting → critical again → task.
    The critical file appears twice: at the start (primary attention zone)
    and just before the task (recency zone).
    """
    sections = []
    
    # Beginning: critical file (primary attention)
    sections.append(f"## Primary File\n\n```\n{critical_file}\n```")
    
    # Middle: supporting context
    for i, f in enumerate(supporting_files):
        sections.append(f"## Supporting Context {i+1}\n\n```\n{f}\n```")
    
    # End: critical file reference + task (recency attention)
    sections.append(
        f"## Task\n\n"
        f"Working on the primary file shown at the start of this context.\n\n"
        f"Task: {task}"
    )
    
    return "\n\n".join(sections)
```

### Solution 2: Explicit Anchoring

Before asking a question, explicitly anchor Claude to the relevant section:

```
# Less effective:
"Why might the payment processing fail for users without a payment method?"

# More effective — explicit anchor:
"In the processPayment() function on line 45 of src/lib/stripe.ts, 
specifically the section that calls stripe.charges.create() — 
why might this fail silently when a customer has no default payment method?"
```

The explicit reference forces Claude to locate and focus on the specific content, overriding the attention bias.

### Solution 3: Keep Context Small

The best solution is to not have a large middle. Keep each task's context focused:

```
Instead of:    Load 20 files and hope Claude focuses on the right one
Do this:       Load 3 directly relevant files — no middle exists
```

This is why the "map then navigate" strategy beats loading everything upfront.

### Solution 4: Repeat References in Long Sessions

In very long sessions, refer back to important earlier content:

```
"Earlier in this session we established that the JWT uses RS256 with
a 1-hour expiry and stores {sub, org, roles} in the payload.
Given that constraint, how should the permissions service verify tokens
without calling the auth service on every request?"
```

The explicit restatement moves the key fact from the distant past (low attention) to the current message (high attention).

---

## 11. Context Injection Patterns

### Pattern 1: The Task Briefing Doc

For complex tasks, write a briefing before starting:

```markdown
# Task Briefing: Add Multi-Factor Authentication

## Objective
Add TOTP-based MFA as an optional second factor for user login.

## Scope
This task covers the backend only. UI will be done separately.

## Technical Requirements
- TOTP via RFC 6238 (use the `otplib` package which is already installed)
- Store encrypted TOTP secrets in users table (new column)
- New endpoints: POST /auth/mfa/setup, POST /auth/mfa/verify, DELETE /auth/mfa
- MFA status included in JWT claims

## Current Auth Flow (to be extended, not replaced)
1. POST /auth/login with email+password
2. Server validates, issues JWT
3. JWT stored in httpOnly cookie

## New Auth Flow (after MFA)
1. POST /auth/login with email+password
2. If user has MFA enabled: return {mfaRequired: true, tempToken: "..."}
3. Client sends tempToken + TOTP code to POST /auth/mfa/verify
4. Server validates TOTP, issues full JWT

## Files to Modify
- src/routes/auth.ts — add new MFA routes
- src/services/AuthService.ts — add MFA methods
- prisma/schema.prisma — add mfa_secret, mfa_enabled columns

## Do Not Break
- Existing login flow for users without MFA
- Token refresh endpoint
- OAuth login (GitHub, Google) — these bypass MFA for now
```

This briefing becomes the first thing injected into context. It orients Claude to the full scope before reading any code.

### Pattern 2: The Pattern Demonstrator

When Claude needs to follow a specific pattern, show it a working example:

```
"Here's an existing server action in our codebase that follows our patterns.
Study it closely, then write a similar action for updating a project.

[existing createProject action]

Note the patterns:
- Validate input with Zod before touching the database
- Call requireAuth() at the top
- Return {data, error} never throw
- Log the action with the user ID

Now write updateProject following the same structure:"
```

This works better than describing the pattern in prose, because Claude sees the actual code it should produce.

### Pattern 3: Progressive Context Injection

Load context progressively rather than front-loading everything:

```
Turn 1: Just the task description
  → Claude identifies what it needs to look at

Turn 2: Load only what Claude identified
  → Claude does initial analysis, identifies more specifics

Turn 3: Load the specific functions/files Claude identified
  → Claude has exactly what it needs, nothing more

Result: 10,000 tokens instead of 60,000 — same quality output
```

### Pattern 4: The Constraint Frame

When Claude tends to over-engineer, frame the context with constraints:

```
"We're working in a startup codebase. Constraints:
- Ship quickly: prefer 40 lines of working code over 200 lines of abstraction
- We have one engineer maintaining this: no clever patterns that require documentation
- No new dependencies unless absolutely necessary

With those constraints in mind: add pagination to the users endpoint."
```

The constraint frame shapes not just what Claude writes, but how much.

---

## 12. Measuring Context Efficiency

### Key Metrics

**Context utilization rate**: What fraction of the provided context does Claude actually reference in its response? High utilization = good context selection.

**Tokens per useful output**: How many input tokens were required to produce each useful output token? Lower is better.

**Task completion rate without additional context**: Does Claude ask for more files or clarification? If it does, your initial context selection was insufficient.

**Retrieval precision**: When Claude uses grep/search tools to find code, what percentage of results are actually relevant to the task?

### Measuring Token Usage Programmatically

```python
import anthropic
from dataclasses import dataclass

@dataclass
class ContextMetrics:
    input_tokens: int
    output_tokens: int
    cache_write_tokens: int
    cache_read_tokens: int
    
    @property
    def cache_hit_rate(self) -> float:
        total = self.cache_write_tokens + self.cache_read_tokens
        if total == 0:
            return 0.0
        return self.cache_read_tokens / total
    
    @property
    def output_input_ratio(self) -> float:
        if self.input_tokens == 0:
            return 0.0
        return self.output_tokens / self.input_tokens
    
    def __str__(self) -> str:
        return (
            f"Input: {self.input_tokens:,} tokens | "
            f"Output: {self.output_tokens:,} tokens | "
            f"Ratio: {self.output_input_ratio:.3f} | "
            f"Cache hit: {self.cache_hit_rate:.1%}"
        )

def measure_task(client: anthropic.Anthropic, messages: list, **kwargs) -> tuple[str, ContextMetrics]:
    response = client.messages.create(messages=messages, **kwargs)
    
    metrics = ContextMetrics(
        input_tokens=response.usage.input_tokens,
        output_tokens=response.usage.output_tokens,
        cache_write_tokens=getattr(response.usage, 'cache_creation_input_tokens', 0),
        cache_read_tokens=getattr(response.usage, 'cache_read_input_tokens', 0),
    )
    
    return response.content[0].text, metrics
```

### Efficiency Benchmarks for Common Tasks

| Task | Naive Context | Optimized Context | Token Savings |
|---|---|---|---|
| Fix a bug in one file | Entire codebase (200K) | 3 relevant files (6K) | 97% |
| Add a feature | 20 files (40K) | 5 key files + map (12K) | 70% |
| Code review | All changed files (20K) | Diff + changed files (8K) | 60% |
| Database migration | Entire schema (10K) | Affected tables only (1K) | 90% |
| Write tests | Source + all related (30K) | Source + interface (5K) | 83% |

### Signals of Poor Context Efficiency

- Claude asks for files you already provided
- Claude generates code inconsistent with files you provided
- Claude is uncertain about things explicitly stated in context
- Claude's response does not reference key parts of the context you injected
- Output quality does not improve when you add more context

When you see these signals, the fix is usually better selection — not more context.

---

## 13. Context Budgeting

### Setting a Budget Before You Start

Before beginning a complex task, estimate your token budget:

```python
CONTEXT_BUDGET = {
    "model_limit":          200_000,   # Claude's absolute maximum
    "output_reserve":        10_000,   # Space for Claude's response
    "system_overhead":        5_000,   # System prompt + CLAUDE.md
    "available":            185_000,   # What you can actually use for content
}

# Conservative working budget for a single task
# (leaves room for conversation history to grow)
TASK_BUDGET = 60_000
```

### Budget Allocation Templates

**Debugging task (30K budget):**
```
Error context / stack trace:    2,000  (7%)
Primary failing file:           5,000  (17%)
Called dependencies:            6,000  (20%)
Relevant test file:             3,000  (10%)
System / CLAUDE.md:             2,000  (7%)
Conversation history:           4,000  (13%)
Output reserve:                 8,000  (27%)
```

**Feature addition task (60K budget):**
```
Task briefing doc:              2,000  (3%)
Files to be modified:          15,000  (25%)
Related / dependent files:     10,000  (17%)
Example pattern to follow:      5,000  (8%)
Types and schema:               3,000  (5%)
System / CLAUDE.md:             2,000  (3%)
Conversation history:          10,000  (17%)
Output reserve:                13,000  (22%)
```

**Code review (40K budget):**
```
Git diff:                       5,000  (13%)
Changed source files:          15,000  (38%)
Test files:                     5,000  (13%)
System / CLAUDE.md:             2,000  (5%)
Output reserve:                13,000  (33%)
```

### The Budget Exhaustion Protocol

When approaching context limits (Claude starts getting confused or repetitive):

**1. Checkpoint** — ask Claude to write a summary to a file:

```
"Write SESSION_STATE.md with: what we've accomplished, 
current state of each modified file, and immediate next step. 
Be terse — under 500 words."
```

**2. Compress history** — the conversation itself is consuming the most tokens:

```
"Summarize our entire conversation to date in under 300 words, 
focusing on technical decisions and current code state."
```

Replace the full history with this summary in a new session.

**3. Start fresh** — begin a new session with just the checkpoint:

```
"Read SESSION_STATE.md then continue: [next specific task]"
```

This resets your context budget to near-zero overhead while preserving all important state.

### Just-In-Time Loading

The most effective budget strategy: do not pre-load context. Let Claude tell you what it needs:

```
Session start: Load CLAUDE.md + task description only (~3,000 tokens)

Claude: "To implement this, I'll need to look at the auth module
         and the user model. Can you show me those?"

Load only: src/lib/auth.ts + src/models/user.ts (~6,000 tokens)

Claude: "I also need to understand how sessions are stored."

Load only: src/lib/session.ts (~2,000 tokens)

Total loaded: ~11,000 tokens
Naive approach: ~100,000+ tokens

Same result. 90% cheaper. 90% faster.
```

---

*Context engineering is perhaps the single highest-leverage skill in working effectively with LLMs. A well-engineered context window can make a capable model perform like an expert collaborator who has been on your team for months. An overloaded or poorly ordered context turns even the best model into a confused generalist.*

*The core insight: every token should earn its place. Context that does not help the current task actively hurts it, both by consuming budget and by diluting attention from what matters.*

# Memory Systems Masterclass

[← Context Engineering](CONTEXT_ENGINEERING.md) · [Index](README.md) · [Next: Agents Masterclass →](AGENTS_MASTERCLASS.md)

> Claude is stateless between calls. Everything it "remembers" is either re-fed into the context window or retrieved from somewhere outside the model. This document is the complete map of where memory lives, how to build each kind, and when to use which.

---

## Table of Contents

1. [The Memory Taxonomy](#1-the-memory-taxonomy)
2. [Short-Term Memory (Conversation/Window)](#2-short-term-memory-conversationwindow)
3. [Project Memory (CLAUDE.md & Knowledge Files)](#3-project-memory-claudemd--knowledge-files)
4. [Agent Memory: Episodic, Semantic, Procedural](#4-agent-memory-episodic-semantic-procedural)
5. [Shared / Multi-Agent Memory](#5-shared--multi-agent-memory)
6. [External Memory: Vector Stores & Knowledge Bases](#6-external-memory-vector-stores--knowledge-bases)
7. [The Anthropic Memory Tool (Beta)](#7-the-anthropic-memory-tool-beta)
8. [Building a Memory System From Scratch](#8-building-a-memory-system-from-scratch)
9. [Memory Retrieval Strategies](#9-memory-retrieval-strategies)
10. [Memory Compression & Summarization](#10-memory-compression--summarization)
11. [Memory Evaluation & Quality](#11-memory-evaluation--quality)
12. [Production Memory Patterns](#12-production-memory-patterns)
13. [Exercises](#13-exercises)

---

## 1. The Memory Taxonomy

Four fundamentally different places "memory" can live:

```mermaid
flowchart TB
    subgraph InWeights["In-Weights Memory"]
        A[Pretraining knowledge<br/>frozen, can't be updated per-user]
    end
    subgraph InContext["In-Context Memory"]
        B[Conversation history<br/>system prompt<br/>CLAUDE.md<br/>files read this turn]
    end
    subgraph InCache["In-Cache Memory"]
        C[Prompt cache<br/>same prefix reused across calls<br/>5min default TTL, up to 1hr]
    end
    subgraph External["External Memory"]
        D[Files on disk<br/>vector DBs<br/>key-value stores<br/>memory tool files]
    end
    External -->|retrieved into| InContext
    InContext -->|written back to| External
```

| Type | Lifetime | Mutable per-user? | Cost to access | Examples |
|---|---|---|---|---|
| In-weights | Forever (until retrain) | No | Free (built in) | "Python uses indentation for blocks" |
| In-context | One conversation/window | Yes, instantly | Counts toward tokens every turn | Chat history, CLAUDE.md, open files |
| In-cache | Minutes (5min–1hr) | Yes | Cheap re-reads (~10% cost) | Repeated system prompt + tool defs |
| External | Indefinite | Yes | Retrieval latency + injection cost | Vector DB, JSONL logs, `.claude/memory/` |

**The core engineering problem:** the context window is small and expensive relative to "everything the agent has ever seen." Memory systems exist to decide *what* gets pulled back from external storage into the window, *when*, and in *what form*.

---

## 2. Short-Term Memory (Conversation/Window)

This is the default — the running transcript of the current session. It includes:

- The system prompt
- CLAUDE.md (loaded once, persists for the session)
- Every user message and assistant response
- Every tool call and tool result (often the largest consumer — file reads, command output)

### Failure modes

| Symptom | Cause | Fix |
|---|---|---|
| Claude "forgets" something from 50 turns ago | It's still in context but buried — attention dilutes over distance | Re-state the fact, or move it into CLAUDE.md / a pinned note |
| Context fills up, session gets slow/expensive | Large tool outputs (full file dumps, verbose logs) accumulate | Use `/compact`, read file ranges not whole files, pipe command output through `head`/`grep` |
| Claude contradicts an earlier decision | The decision was made in a part of the context that got compacted away | Persist decisions to a durable file (ADR, CLAUDE.md, or memory file) the moment they're made |

### `/compact` and `/clear`

- `/compact` — summarizes the conversation so far into a condensed form, keeping the gist while freeing tokens. Use when a session has been productive but is getting long and you want to continue.
- `/clear` — wipes the conversation entirely. Use when switching to an unrelated task; CLAUDE.md will be reloaded fresh.

**Rule of thumb:** if information needs to survive a `/clear`, it cannot live in conversation memory — it must be written to a file.

---

## 3. Project Memory (CLAUDE.md & Knowledge Files)

Project memory is "memory" in the sense that it's *re-injected automatically* every session without you re-explaining it. See [CLAUDE_MD_MASTERCLASS.md](CLAUDE_MD_MASTERCLASS.md) for the full treatment. The memory-relevant points:

- CLAUDE.md is read at the start of every session — it's the closest thing Claude Code has to "long-term memory of this project."
- `docs/*.md` referenced from CLAUDE.md act as **on-demand long-term memory** — not loaded automatically, but one Grep/Read away.
- `.claude/memory/` (convention, not built-in) can hold append-only logs of decisions, learned facts, and gotchas that Claude should re-read at the start of a task.

### Example: a project memory file

```markdown
<!-- .claude/memory/decisions.md -->
# Decisions Log

## 2026-04-02 — Switched from REST to tRPC for internal APIs
Reason: type safety across the monorepo boundary outweighed the cost of
losing OpenAPI docs. Do not suggest reverting without re-reading this entry.

## 2026-05-14 — Do not use `useEffect` for data fetching
We migrated to TanStack Query. Any new `useEffect` fetch is a regression.

## 2026-05-30 — `packages/legacy-billing` is frozen
No new features. Bug fixes only, and only with sign-off referenced in
JIRA-4821. Claude should flag any request to add features here.
```

Reference this file from CLAUDE.md:

```markdown
## Project memory
Before making architectural suggestions, read `.claude/memory/decisions.md` —
it contains decisions that override general best practices for this repo.
```

This converts a one-off explanation ("we don't do X because Y") into a durable fact that survives every `/clear` and every new session, without bloating the always-loaded CLAUDE.md.

---

## 4. Agent Memory: Episodic, Semantic, Procedural

When building agents with the SDK (not just using Claude Code interactively), it's useful to borrow cognitive-science categories:

```mermaid
flowchart LR
    subgraph Agent Memory
        EP[Episodic<br/>What happened: past runs,<br/>conversations, transcripts]
        SEM[Semantic<br/>Facts/knowledge: docs,<br/>schemas, domain rules]
        PROC[Procedural<br/>How-to: learned workflows,<br/>successful tool sequences]
    end
    EP --> RETRIEVE[Retrieval layer]
    SEM --> RETRIEVE
    PROC --> RETRIEVE
    RETRIEVE --> CTX[Injected into context<br/>for current task]
```

| Type | Question it answers | Storage | Example |
|---|---|---|---|
| **Episodic** | "What happened last time?" | Append-only log of run summaries, keyed by date/task | "Last deploy of `payments-service` failed on migration 0042; rolled back" |
| **Semantic** | "What is true about this domain?" | Vector DB or structured KB | "Our `User` table has a soft-delete column `deleted_at`" |
| **Procedural** | "How do we usually do X?" | Curated playbooks, often hand-written + agent-refined | "To add a new API endpoint: 1) add route, 2) add Zod schema, 3) add test, 4) update OpenAPI" |

### Worked example: episodic memory for a recurring agent

```typescript
// memory/episodic.ts
import { promises as fs } from "fs";
import path from "path";

interface RunRecord {
  taskId: string;
  timestamp: string;
  summary: string;
  outcome: "success" | "failure" | "partial";
  tags: string[];
}

const MEMORY_FILE = path.join(__dirname, "../.claude/memory/runs.jsonl");

export async function recordRun(record: RunRecord): Promise<void> {
  await fs.appendFile(MEMORY_FILE, JSON.stringify(record) + "\n");
}

export async function recallRelevant(tags: string[], limit = 5): Promise<RunRecord[]> {
  const content = await fs.readFile(MEMORY_FILE, "utf-8").catch(() => "");
  const records: RunRecord[] = content
    .trim()
    .split("\n")
    .filter(Boolean)
    .map((line) => JSON.parse(line));

  return records
    .filter((r) => r.tags.some((t) => tags.includes(t)))
    .sort((a, b) => b.timestamp.localeCompare(a.timestamp))
    .slice(0, limit);
}
```

Before starting a new task, the agent calls `recallRelevant(["deploy", "payments-service"])` and injects the results as a short context block: *"Relevant history: last 2 deploys of payments-service — one rollback due to migration 0042 (2026-05-30)."* This is far cheaper than re-reading entire transcripts.

---

## 5. Shared / Multi-Agent Memory

When multiple agents (or sub-agents) collaborate, memory has to be **legible across agents that don't share a context window**.

```mermaid
sequenceDiagram
    participant O as Orchestrator
    participant A as Research Agent
    participant B as Writer Agent
    participant M as Shared Memory Store

    O->>A: Task: research competitor pricing
    A->>M: write findings.json
    A-->>O: done
    O->>B: Task: write report using findings.json
    B->>M: read findings.json
    B-->>O: report.md
```

### Patterns

| Pattern | Description | When to use |
|---|---|---|
| **Filesystem handoff** | Each agent reads/writes files in a shared directory (`artifacts/`, `.claude/memory/shared/`) | Simple, debuggable, works great in Claude Code sub-agent workflows |
| **Structured blackboard** | A shared JSON/DB document that agents read and append to, with a schema | Multiple agents contribute partial results to one object |
| **Message bus** | Agents publish/subscribe to events (e.g., via a queue) | Long-running, asynchronous, production multi-agent systems |
| **Orchestrator-as-memory** | The orchestrator holds all state; sub-agents are stateless and receive everything they need in their prompt | Simplest to reason about; matches Claude Code's Task/sub-agent model |

**For Claude Code specifically:** sub-agents spawned via the Agent/Task tool do **not** share context with the parent or each other. The only shared memory is the filesystem (and whatever you explicitly pass in the prompt). Always have sub-agents write outputs to files with predictable names so the orchestrator (or the user) can find them.

---

## 6. External Memory: Vector Stores & Knowledge Bases

For semantic memory at scale — "find the 5 most relevant pieces of information out of 50,000" — you need embeddings + a vector index.

```mermaid
flowchart LR
    DOC[Documents / code / past tickets] --> CHUNK[Chunk into 200-800 token pieces]
    CHUNK --> EMBED[Embed each chunk]
    EMBED --> STORE[(Vector store<br/>pgvector / Chroma / Pinecone / etc.)]
    QUERY[User query / current task] --> QEMBED[Embed query]
    QEMBED --> SEARCH[Similarity search]
    STORE --> SEARCH
    SEARCH --> TOPK[Top-K chunks]
    TOPK --> CTX[Inject into context]
```

### Minimal RAG memory layer (TypeScript + pgvector)

```typescript
// memory/vectorStore.ts
import { Pool } from "pg";
import { embed } from "./embeddings"; // wraps your embedding model

const pool = new Pool({ connectionString: process.env.DATABASE_URL });

export async function upsertMemory(id: string, text: string, metadata: Record<string, unknown>) {
  const vector = await embed(text);
  await pool.query(
    `INSERT INTO memory (id, content, embedding, metadata)
     VALUES ($1, $2, $3, $4)
     ON CONFLICT (id) DO UPDATE SET content = $2, embedding = $3, metadata = $4`,
    [id, text, vector, metadata]
  );
}

export async function searchMemory(query: string, k = 5) {
  const vector = await embed(query);
  const { rows } = await pool.query(
    `SELECT content, metadata, 1 - (embedding <=> $1) AS similarity
     FROM memory
     ORDER BY embedding <=> $1
     LIMIT $2`,
    [vector, k]
  );
  return rows;
}
```

### When to reach for a vector store vs. simpler options

| Situation | Use |
|---|---|
| < 50 files of reference material | Plain files + Grep/Glob — Claude's tools are already a retrieval system |
| Need fuzzy/semantic match ("find similar bug reports") | Vector store |
| Structured facts with known keys | Key-value store / SQL, not vectors |
| One-off task | Don't build infrastructure — just point Claude at the files |

**Common over-engineering trap:** building a RAG pipeline for a 30-file codebase that Claude could just `Glob`/`Grep`/`Read` directly. Vector memory earns its complexity at scale (thousands of documents, fuzzy matching needs) — not before.

---

## 7. The Anthropic Memory Tool (Beta)

Anthropic provides a server-side **memory tool** (beta) that lets Claude manage a persistent file-based memory directory across conversations via dedicated tool calls (`view`, `create`, `str_replace`, `insert`, `delete`, `rename` operations on a `/memories` directory).

```mermaid
sequenceDiagram
    participant U as User
    participant C as Claude
    participant MT as Memory Tool
    participant FS as /memories directory

    U->>C: "Remember that our API base URL is api.acme.dev"
    C->>MT: create("/memories/facts.md", "API base URL: api.acme.dev")
    MT->>FS: write file
    Note over U,C: --- New conversation ---
    U->>C: "What's our API base URL?"
    C->>MT: view("/memories/facts.md")
    MT->>FS: read file
    FS-->>C: "API base URL: api.acme.dev"
```

Key properties:
- The memory directory persists **across separate conversations** (unlike context, which resets).
- Claude decides when to write/read — you guide it via system prompt instructions ("proactively store useful facts about this user/project in memory").
- Combine with **context editing** (automatic clearing of stale tool results) for long-running agents that would otherwise blow the context window.

### System prompt pattern enabling memory tool usage

```text
You have access to a persistent memory directory at /memories. At the start
of every conversation, check /memories/project-context.md for relevant facts
about this project. When you learn something durable (a convention, a
decision, a recurring gotcha), write it to /memories/ so future sessions
benefit. Keep entries terse and dated.
```

This is the closest official analog to "long-term memory" for API-based agents, and conceptually mirrors what `.claude/memory/*.md` conventions do for Claude Code today.

---

## 8. Building a Memory System From Scratch

A complete, minimal but production-shaped memory module combining several layers:

```typescript
// memory/index.ts
import { promises as fs } from "fs";
import path from "path";

const ROOT = path.join(__dirname, "../.claude/memory");

export interface MemoryEntry {
  id: string;
  type: "fact" | "decision" | "preference" | "episodic";
  content: string;
  tags: string[];
  createdAt: string;
  expiresAt?: string;
}

const FILE = path.join(ROOT, "memory.jsonl");

export async function remember(entry: Omit<MemoryEntry, "id" | "createdAt">) {
  const full: MemoryEntry = {
    ...entry,
    id: crypto.randomUUID(),
    createdAt: new Date().toISOString(),
  };
  await fs.mkdir(ROOT, { recursive: true });
  await fs.appendFile(FILE, JSON.stringify(full) + "\n");
  return full;
}

export async function recall(opts: { tags?: string[]; type?: MemoryEntry["type"]; limit?: number }) {
  const raw = await fs.readFile(FILE, "utf-8").catch(() => "");
  const now = Date.now();
  let entries: MemoryEntry[] = raw
    .trim()
    .split("\n")
    .filter(Boolean)
    .map((l) => JSON.parse(l))
    .filter((e: MemoryEntry) => !e.expiresAt || new Date(e.expiresAt).getTime() > now);

  if (opts.type) entries = entries.filter((e) => e.type === opts.type);
  if (opts.tags) entries = entries.filter((e) => e.tags.some((t) => opts.tags!.includes(t)));

  return entries.slice(-(opts.limit ?? 10)).reverse();
}

export function formatForContext(entries: MemoryEntry[]): string {
  if (entries.length === 0) return "";
  const lines = entries.map((e) => `- [${e.type}] ${e.content}`);
  return `## Relevant memory\n${lines.join("\n")}`;
}
```

Usage in an agent loop:

```typescript
const relevant = await recall({ tags: ["billing", "schema"] });
const memoryBlock = formatForContext(relevant);

const messages = [
  { role: "user", content: `${memoryBlock}\n\nTask: ${userTask}` },
];
```

This pattern — **append-only log + tag-filtered recall + compact formatting** — scales from a single-user CLI tool to a multi-tenant SaaS agent (swap the JSONL file for a database table with a `tenant_id` column).

---

## 9. Memory Retrieval Strategies

| Strategy | How it works | Pros | Cons |
|---|---|---|---|
| **Recency** | Most recent N entries | Simple, cheap | Misses old-but-relevant facts |
| **Tag/keyword match** | Filter by explicit tags or keyword overlap | Predictable, debuggable | Requires tagging discipline |
| **Semantic similarity** | Embed query, retrieve nearest vectors | Finds non-obvious matches | Infra cost, can retrieve irrelevant-but-similar |
| **Hybrid (tag + semantic)** | Pre-filter by tag/namespace, then rank by similarity | Best of both | More moving parts |
| **Agent-driven** | Claude itself decides to call a `search_memory` tool | Flexible, only retrieves when needed | Depends on prompt quality; can under/over-retrieve |

### Decision tree

```mermaid
flowchart TD
    Q{How many memory items?} -->|< 100| TAGS[Tags + recency — no vectors needed]
    Q -->|100 - 10,000| HYBRID[Hybrid: namespace/tag filter then rank]
    Q -->|> 10,000| VECTOR[Vector store, possibly with reranking]
    TAGS --> AGENT{Should Claude choose what to retrieve?}
    HYBRID --> AGENT
    VECTOR --> AGENT
    AGENT -->|Yes, dynamic needs| TOOL[Expose as a tool: search_memory]
    AGENT -->|No, predictable needs| INJECT[Pre-inject before each turn]
```

---

## 10. Memory Compression & Summarization

Raw memory grows unbounded. Two complementary techniques:

### Rolling summarization

Periodically (e.g., every N runs, or when a memory file exceeds a token budget), summarize older entries into a condensed form and archive the originals.

```typescript
async function compactMemory(entries: MemoryEntry[], summarizer: (text: string) => Promise<string>) {
  const old = entries.filter((e) => isOlderThan(e, "30 days"));
  if (old.length < 20) return entries; // not worth compacting yet

  const summary = await summarizer(old.map((e) => e.content).join("\n"));
  const compacted: MemoryEntry = {
    id: crypto.randomUUID(),
    type: "fact",
    content: `[Summary of ${old.length} entries from ${old[0].createdAt} to ${old.at(-1)!.createdAt}]\n${summary}`,
    tags: ["summary"],
    createdAt: new Date().toISOString(),
  };

  const recent = entries.filter((e) => !isOlderThan(e, "30 days"));
  return [...recent, compacted];
}
```

### TTL-based expiry

Not all memory should be permanent. A "user is currently debugging the payments flow" fact is useful for a day, not forever. Tag entries with `expiresAt` and filter on recall (as in the `recall()` function above).

| Memory kind | Suggested TTL |
|---|---|
| Session-scoped preference ("verbose output please") | End of session |
| Task-scoped fact ("currently working on JIRA-4821") | A few days |
| Architectural decision | Indefinite (or until superseded) |
| Learned procedure | Indefinite, but version it |

---

## 11. Memory Evaluation & Quality

Bad memory is worse than no memory — stale or wrong "remembered" facts get treated as ground truth. Build evaluation in:

1. **Precision check** — when memory is retrieved, is it actually relevant to the current task? (Sample and grade.)
2. **Staleness check** — periodically diff remembered facts against the source of truth (e.g., does `.claude/memory/decisions.md` still match the actual codebase?).
3. **Contradiction check** — does new information conflict with stored memory? Flag for human review rather than silently overwriting.
4. **Recall test** — give the agent a task that requires a specific memory item; verify it retrieves and uses it.

```typescript
// A simple eval: does the agent recall and apply a stored constraint?
const testCases = [
  {
    setup: async () => remember({ type: "decision", content: "Never use `any` in TypeScript", tags: ["typescript", "style"] }),
    task: "Write a function that parses JSON",
    check: (output: string) => !output.includes(": any"),
  },
];
```

---

## 12. Production Memory Patterns

| Pattern | Description |
|---|---|
| **Memory namespacing per project/tenant** | `.claude/memory/<project-id>/...` — never share memory across tenants |
| **Human-reviewable memory writes** | New memory entries go through a PR or review queue before becoming "trusted" |
| **Memory provenance** | Every entry records *why* it was written and *when* — enables audits and rollbacks |
| **Read-mostly hot path, write-rarely** | Optimize for fast recall; writes can be async/batched |
| **Separate "facts" from "preferences" from "history"** | Different retention, trust, and retrieval rules per category |
| **Fail open, not closed** | If the memory store is unavailable, the agent should proceed without it (degraded, not blocked) |

### Putting it together: a memory-aware CLAUDE.md snippet

```markdown
## Memory
This project uses `.claude/memory/` for durable facts:
- `decisions.md` — architectural decisions (read before proposing changes)
- `gotchas.md` — known footguns and workarounds
- `runs.jsonl` — episodic log of past agent runs (machine-readable)

When you make a significant decision or discover a non-obvious gotcha,
append it to the relevant file with today's date.
```

---

## 13. Exercises

1. **Audit your context usage.** In a real Claude Code session, run `/compact` and observe what gets summarized vs. dropped. What would have been lost if you'd run `/clear` instead?

2. **Build a decisions log.** Create `.claude/memory/decisions.md` for one of your projects, backfill 3 real past decisions, and reference it from CLAUDE.md. Start a fresh session and ask Claude a question that requires that context — verify it reads the file.

3. **Episodic memory for a recurring task.** Implement the `episodic.ts` module above for a task you run regularly (e.g., a daily report generator). After 5 runs, have the agent summarize "what's changed since last time" using the log.

4. **Compare retrieval strategies.** Take 50 short notes/facts about a hypothetical project. Implement recency-based and tag-based recall for a sample query. Which returns more useful results? When would semantic search change the answer?

5. **Design a multi-agent memory handoff.** Sketch (as a diagram + file layout) how a Research Agent would hand findings to a Writer Agent using only the filesystem. What's the schema for the handoff file?

6. **Memory eval.** Write 3 test cases in the style of Section 11 that would catch a regression where the agent stops respecting a stored constraint (e.g., "never edit `generated/`").

---

[← Context Engineering](CONTEXT_ENGINEERING.md) · [Index](README.md) · [Next: Agents Masterclass →](AGENTS_MASTERCLASS.md)

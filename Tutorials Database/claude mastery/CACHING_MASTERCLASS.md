# Caching Masterclass

[← Hooks Masterclass](HOOKS_MASTERCLASS.md) · [Index](README.md) · [Next: Artifacts Masterclass →](ARTIFACTS_MASTERCLASS.md)

> Caching is the single highest-leverage cost and latency lever available to anyone building with Claude. This document covers every layer of caching — from the API's prompt cache to application-level response caches — with concrete numbers and code.

---

## Table of Contents

1. [The Caching Stack](#1-the-caching-stack)
2. [Prompt Caching (API-Level)](#2-prompt-caching-api-level)
3. [Context Caching in Claude Code](#3-context-caching-in-claude-code)
4. [Response Caching](#4-response-caching)
5. [Artifact & Build Caching](#5-artifact--build-caching)
6. [Vector / Embedding Caching](#6-vector--embedding-caching)
7. [Cost Optimization Playbook](#7-cost-optimization-playbook)
8. [Latency Optimization Playbook](#8-latency-optimization-playbook)
9. [Diagrams: Cache Hit/Miss Flows](#9-diagrams-cache-hitmiss-flows)
10. [Exercises](#10-exercises)

---

## 1. The Caching Stack

```mermaid
flowchart TB
    subgraph L1["Layer 1: Prompt Cache (API)"]
        A[Repeated prefixes: system prompt,<br/>tool defs, large docs]
    end
    subgraph L2["Layer 2: Response Cache (Application)"]
        B[Identical/near-identical requests<br/>→ skip the API call entirely]
    end
    subgraph L3["Layer 3: Embedding/Vector Cache"]
        C[Don't re-embed unchanged content]
    end
    subgraph L4["Layer 4: Artifact/Build Cache"]
        D[Generated code, docs, reports —<br/>regenerate only on input change]
    end
    A --> COST[Lower cost + latency]
    B --> COST
    C --> COST
    D --> COST
```

Each layer addresses a different kind of repetition. Most production systems need at least L1 (essentially free to enable) and L2 (moderate effort, often the biggest win for high-traffic apps).

---

## 2. Prompt Caching (API-Level)

### How it works

You mark a point in your prompt with `cache_control: { type: "ephemeral" }`. Anthropic caches everything **up to and including** that point. On a subsequent request with an **identical prefix up to the same cache breakpoint**, the cached portion is read from cache instead of reprocessed.

```mermaid
sequenceDiagram
    participant App
    participant API as Anthropic API
    participant Cache

    App->>API: Request 1: [System+Tools+Docs (cached)] + "Question A"
    API->>Cache: Write cache (full prefix)
    API-->>App: Response (cache write cost: ~1.25x base input)

    App->>API: Request 2: [System+Tools+Docs (cached)] + "Question B"
    API->>Cache: Cache HIT on prefix
    API-->>App: Response (cached portion: ~0.1x base input cost)
```

### Pricing model (relative to base input token price)

| Operation | Relative cost |
|---|---|
| Cache write (first request, or after expiry) | ~1.25x base input price |
| Cache read (hit) | ~0.1x base input price (90% discount) |
| Cache miss (no caching used) | 1x base input price |
| Output tokens | Unaffected by caching (always full price) |

> Exact multipliers vary by model — check current pricing at the time of building. The *shape* of the incentive (write costs slightly more, hits cost ~10x less) is the durable lesson.

### Cache lifetime

- Default TTL: **5 minutes** of inactivity from last use (sliding window — each hit refreshes it).
- Extended TTL (1 hour) available on supported models for workloads with longer gaps between requests.
- Cache is **scoped to your organization** and the **exact token sequence** up to the breakpoint — any difference (even whitespace) before the breakpoint invalidates the cache for that prefix.

### What to put before the cache breakpoint

Order matters — put the **most stable, most reused** content first, and **volatile** content (the actual user question, current file being edited) last, *after* the cache breakpoint:

```mermaid
flowchart LR
    A["1. System prompt<br/>(never changes)"] --> B["2. Tool definitions<br/>(rarely change)"]
    B --> C["3. Large reference docs / CLAUDE.md<br/>(change occasionally)"]
    C --> CACHE{{"cache_control breakpoint"}}
    CACHE --> D["4. Conversation history<br/>(changes every turn)"]
    D --> E["5. Current user message<br/>(always unique)"]
```

### Code example (TypeScript)

```typescript
const response = await anthropic.messages.create({
  model: "claude-sonnet-4-6",
  max_tokens: 1024,
  system: [
    {
      type: "text",
      text: SYSTEM_PROMPT, // large, stable
      cache_control: { type: "ephemeral" },
    },
  ],
  tools: TOOL_DEFINITIONS, // stable across requests
  messages: [
    {
      role: "user",
      content: [
        {
          type: "text",
          text: LARGE_REFERENCE_DOC, // e.g., full API spec, 20k tokens
          cache_control: { type: "ephemeral" }, // second breakpoint
        },
        { type: "text", text: userQuestion }, // changes every request — NOT cached
      ],
    },
  ],
});

// Inspect cache performance:
console.log(response.usage);
// {
//   input_tokens: 50,
//   cache_creation_input_tokens: 21000,  // first request
//   cache_read_input_tokens: 0,
//   output_tokens: 312
// }
```

On the next request with the same `LARGE_REFERENCE_DOC` and `SYSTEM_PROMPT`:

```typescript
// {
//   input_tokens: 50,
//   cache_creation_input_tokens: 0,
//   cache_read_input_tokens: 21000,  // ~90% cheaper than input_tokens rate
//   output_tokens: 287
// }
```

### Up to 4 cache breakpoints

You can have up to 4 `cache_control` markers, enabling tiered caching: e.g., (1) system prompt, (2) tool defs + org-wide docs, (3) project-specific CLAUDE.md/docs, (4) long conversation history prefix. Each breakpoint is checked independently — a hit on breakpoint 2 but a miss on breakpoint 3 still saves the cost up through breakpoint 2.

---

## 3. Context Caching in Claude Code

Claude Code automatically structures its context to maximize cache hits:

- **CLAUDE.md and system context** are loaded once and stay stable across turns within a session — they form a natural cache prefix.
- **Tool definitions** (Read, Edit, Bash, etc.) are fixed for the whole session.
- **Conversation history** grows append-only — each new turn's prefix (everything before it) is identical to the previous turn's full context, so it's a cache hit.

```mermaid
flowchart TB
    T1["Turn 1: System+CLAUDE.md+Tools (cache write)"] --> T2["Turn 2: [Turn 1 context — cache HIT] + new turn"]
    T2 --> T3["Turn 3: [Turn 1+2 context — cache HIT] + new turn"]
    T3 --> T4["Turn 4: ..."]
```

**What breaks the cache in a session:**
- `/compact` — rewrites history, creating a new prefix (one-time cache write cost, but usually net-positive since the summarized history is shorter for all future turns)
- Editing CLAUDE.md mid-session (rare, but invalidates the prefix from that point)
- Switching models mid-session (caches are model-specific)
- Long idle gaps (> cache TTL) between turns

**Practical implication:** within an active session, later turns are *cheaper per input token* than the first turn — another reason to do focused, multi-step work in one session rather than many fresh `/clear`'d sessions for closely related tasks (balanced against context bloat — see [CONTEXT_ENGINEERING.md](CONTEXT_ENGINEERING.md)).

---

## 4. Response Caching

For application-layer LLM features (not interactive coding sessions), cache **full responses** for identical or near-identical requests — this avoids the API call entirely.

```mermaid
flowchart TD
    REQ[Incoming request] --> NORM[Normalize: lowercase, trim,<br/>strip irrelevant fields]
    NORM --> HASH[Hash normalized request]
    HASH --> LOOKUP{In cache?}
    LOOKUP -- hit --> RETURN[Return cached response<br/>cost: ~0]
    LOOKUP -- miss --> CALL[Call Claude API]
    CALL --> STORE[Store response keyed by hash]
    STORE --> RETURN2[Return response]
```

```typescript
import { createHash } from "crypto";
import { kv } from "./redis"; // any key-value store

async function cachedComplete(prompt: string, opts: { ttlSeconds?: number } = {}) {
  const key = `llm:${createHash("sha256").update(prompt).digest("hex")}`;

  const cached = await kv.get(key);
  if (cached) return JSON.parse(cached);

  const response = await anthropic.messages.create({
    model: "claude-sonnet-4-6",
    max_tokens: 1024,
    messages: [{ role: "user", content: prompt }],
  });

  await kv.set(key, JSON.stringify(response), { EX: opts.ttlSeconds ?? 3600 });
  return response;
}
```

### When response caching is appropriate

| Good fit | Poor fit |
|---|---|
| Classification ("is this email spam?") | Open-ended chat |
| Structured extraction from identical documents | Anything with `temperature > 0` where variety is desired |
| FAQ-style Q&A with a fixed knowledge base | Personalized responses (unless the cache key includes user context, defeating the hit rate) |
| Generating boilerplate from identical templates | Tasks where the answer should reflect "now" (e.g., "what's today's date") |

**TTL strategy:** short TTL (minutes) for content that might change soon; long TTL (days) for stable reference content; explicit invalidation (delete the key) when the underlying source data changes, rather than relying on TTL alone.

---

## 5. Artifact & Build Caching

For agents that *generate* files (code, docs, reports), avoid regenerating unchanged outputs:

```mermaid
flowchart LR
    INPUT[Input: source files + prompt] --> HASH[Hash inputs]
    HASH --> CHECK{Output exists for this hash?}
    CHECK -- yes --> SKIP[Skip generation,<br/>reuse existing artifact]
    CHECK -- no --> GEN[Generate via Claude]
    GEN --> SAVE[Save artifact + hash]
```

```typescript
// artifact-cache.ts
import { createHash } from "crypto";
import { promises as fs } from "fs";

async function generateWithCache(inputFiles: string[], outputPath: string, generate: () => Promise<string>) {
  const contents = await Promise.all(inputFiles.map((f) => fs.readFile(f, "utf-8")));
  const hash = createHash("sha256").update(contents.join("\n---\n")).digest("hex");

  const manifestPath = outputPath + ".hash";
  const existingHash = await fs.readFile(manifestPath, "utf-8").catch(() => "");

  if (existingHash.trim() === hash) {
    console.log(`Cache hit: ${outputPath} is up to date`);
    return;
  }

  const result = await generate();
  await fs.writeFile(outputPath, result);
  await fs.writeFile(manifestPath, hash);
  console.log(`Generated: ${outputPath}`);
}
```

This is the same idea as a build system (Make, Bazel) applied to LLM-generated artifacts — e.g., "regenerate API docs only if the OpenAPI spec changed."

---

## 6. Vector / Embedding Caching

Embeddings are deterministic for a given model + input — cache them aggressively:

```typescript
async function getEmbeddingCached(text: string): Promise<number[]> {
  const key = `emb:${EMBEDDING_MODEL}:${createHash("sha256").update(text).digest("hex")}`;
  const cached = await kv.get(key);
  if (cached) return JSON.parse(cached);

  const vector = await embed(text);
  await kv.set(key, JSON.stringify(vector)); // no TTL — embeddings don't go stale unless content changes
  return vector;
}
```

For RAG pipelines indexing a codebase or document set, this means re-indexing only **changed files** (hash-based diffing) rather than re-embedding everything on every run — often a 10-100x reduction in embedding API calls for incremental updates.

---

## 7. Cost Optimization Playbook

| Technique | Savings mechanism | Effort |
|---|---|---|
| Enable prompt caching for system prompt + tools + CLAUDE.md | ~90% off repeated prefix tokens | Low — add `cache_control` |
| Order context: stable → volatile | Maximizes cache hit rate | Low — restructure prompt construction |
| Response cache for deterministic tasks | Skip API call entirely | Medium — add KV store + hashing |
| Use a smaller model for simple sub-tasks (routing) | Cheaper per-token | Medium — model routing logic |
| Trim tool outputs (head/grep large command output) | Fewer input tokens | Low — discipline in tool usage |
| `/compact` long sessions | Shorter context = cheaper subsequent turns | Low — built-in |
| Batch independent requests via the Batches API | ~50% discount for async/non-interactive workloads | Medium |
| Avoid re-embedding unchanged content | Fewer embedding calls | Medium |

### Worked example: cost impact of caching a 20k-token CLAUDE.md + docs bundle

| Scenario | Tokens billed at full rate per turn | Tokens billed at cache-read rate per turn |
|---|---|---|
| No caching, 10-turn session | 20,000 × 10 = 200,000 | 0 |
| With caching (1 write + 9 reads) | 20,000 (write, ~1.25x) | 20,000 × 9 (reads, ~0.1x) |

Even accounting for the 1.25x write premium, 9 cache reads at ~0.1x vs. full price represents roughly an **85-90% reduction** in input-token cost for the repeated portion across the session.

---

## 8. Latency Optimization Playbook

| Technique | Latency mechanism |
|---|---|
| Prompt caching | Cached prefix tokens are processed faster (skip re-computation) |
| Streaming responses | User sees output incrementally instead of waiting for the full response |
| Parallel tool calls | If Claude requests multiple independent tools in one turn, execute them concurrently |
| Smaller models for latency-sensitive paths | Haiku-class models respond faster for simple classification/routing |
| Pre-warm caches before peak traffic | Issue a cache-priming request before expected load (keeps the 5-min TTL alive) |
| Avoid unnecessary round trips | Batch related questions into one turn rather than many sequential single-question turns |

```mermaid
flowchart LR
    subgraph Slow["Without optimization"]
        A1[Request] --> A2[Full prefix processed] --> A3[Sequential tool calls] --> A4[Full response, then return]
    end
    subgraph Fast["With optimization"]
        B1[Request] --> B2[Cached prefix — fast] --> B3[Parallel tool calls] --> B4[Stream response as generated]
    end
```

---

## 9. Diagrams: Cache Hit/Miss Flows

```mermaid
flowchart TD
    REQ[New request arrives] --> SAME{Same prefix as<br/>last request within TTL?}
    SAME -- yes --> HIT["Cache HIT<br/>~10% cost on cached portion<br/>faster TTFT"]
    SAME -- no, but content unchanged, TTL expired --> WRITE["Cache WRITE<br/>~125% cost on cached portion<br/>(re-establishes cache)"]
    SAME -- no, content changed --> MISS["Cache MISS<br/>100% cost — new prefix entirely"]
    HIT --> RESPOND[Generate response]
    WRITE --> RESPOND
    MISS --> RESPOND
```

---

## 10. Exercises

1. **Instrument cache usage.** In a script using the Anthropic SDK, send the same large system prompt twice within 5 minutes. Print `usage.cache_creation_input_tokens` and `usage.cache_read_input_tokens` for each call.

2. **Reorder for cacheability.** Take a prompt that interleaves stable docs with the user's question throughout. Restructure it so all stable content comes first, with a single `cache_control` breakpoint before the user's question. Measure the difference in `cache_read_input_tokens` on a second call.

3. **Build a response cache.** Implement `cachedComplete` from Section 4 for a classification task (e.g., "is this support ticket urgent?"). Test with 100 tickets where ~30% are duplicates/near-duplicates — measure API call reduction.

4. **Artifact cache for docs generation.** Using the pattern in Section 5, build a script that regenerates `API_REFERENCE.md` from an OpenAPI spec only when the spec file's hash changes.

5. **Cost model spreadsheet.** For your own project, estimate: average CLAUDE.md + docs size (tokens), average session length (turns), and sessions/day. Compute the cost difference with vs. without prompt caching enabled.

---

[← Hooks Masterclass](HOOKS_MASTERCLASS.md) · [Index](README.md) · [Next: Artifacts Masterclass →](ARTIFACTS_MASTERCLASS.md)

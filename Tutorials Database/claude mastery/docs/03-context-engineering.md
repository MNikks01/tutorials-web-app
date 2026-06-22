# Section 3 — Context Engineering (Expanded)

[← Claude Code](02-claude-code.md) · [Index](README.md) · [Next: Token Optimization →](04-token-optimization.md)

> This is the deepened edition of Section 3. Context engineering is the **highest-leverage skill** for getting good output from Claude cheaply — so this section goes well beyond the base manual: a working definition, a budget model, a failure taxonomy, retrieval strategy, multi-turn hygiene, and three fully worked end-to-end workflows.

---

## 3.1 What it is

**Context engineering** is the discipline of deciding *what information occupies the model's window, in what form, at what time* — so the model has exactly what it needs and little else.

- **Prompt engineering** = wording a single message well.
- **Context engineering** = managing the *whole window* across a task: what you load, what you keep, what you drop, what you persist to disk, and what you let the agent fetch on demand.

A useful one-liner: **prompt engineering optimizes the question; context engineering optimizes the model's working memory.**

## 3.2 Why it matters

Output quality is bounded by what's in the window. There are two opposite failure modes, and good context engineering threads between them:

```mermaid
flowchart LR
    subgraph Under["Under-context (starvation)"]
        U1[Missing constraints] --> U2[Wrong assumptions]
        U2 --> U3[Plausible but wrong code]
    end
    subgraph Over["Over-context (flooding)"]
        O1[Dump everything] --> O2[Lost in the middle]
        O2 --> O3[Diluted attention, high cost]
    end
    Under -.-> Mid([Target: the middle band])
    Over -.-> Mid
```

## 3.3 The context budget model

Treat the window as a **budget you allocate**, not a bucket you fill. Five buckets compete:

```mermaid
pie showData
    title Where window space goes (illustrative)
    "Instructions (goal + constraints)" : 15
    "Durable project context (CLAUDE.md, conventions)" : 15
    "Task-relevant code/files" : 35
    "Tool outputs (tests, greps, logs)" : 20
    "Reserved for output + reasoning" : 15
```

Principles for allocation:
1. **Instructions and constraints are cheap and high-value** — always include them.
2. **Task-relevant code is the main spend** — make it *relevant*, not *complete*.
3. **Tool outputs are the sneakiest cost** — a verbose test log or a `cat` of a big file can silently eat 30% of the window. Filter them.
4. **Always leave headroom for output and reasoning.** A near-full window produces truncated, rushed answers.
5. **Durable context belongs in files, not in chat** — it survives compaction and is prompt-cacheable.

## 3.4 How context affects output quality

| Context provided | Typical result |
|---|---|
| Vague goal, no files | Generic code, wrong conventions, invented APIs |
| Goal + exact files + constraints + examples | Correct, idiomatic, minimal-diff code |
| Everything dumped, unstructured | Slow, expensive, inconsistent, misses the point |
| Goal + pointers to where to look | Claude fetches precisely; efficient and accurate |

## 3.5 The four context channels (and when to use each)

| Channel | Lifespan | Best for | Cost profile |
|---|---|---|---|
| **CLAUDE.md / AGENTS.md** | Every turn, whole project | Durable rules, commands, architecture map | Paid every turn (cacheable) |
| **The prompt** | This turn | The specific goal, constraints, acceptance | Cheap, high signal |
| **Read files / tool output** | Until summarized | Ground-truth code for *this* task | Expensive; manage actively |
| **External docs / specs (`docs/`)** | On demand | Detail Claude fetches only when needed | Free until read |

**Rule:** put a fact in the *cheapest channel that still makes it available when needed*. A convention every task needs → CLAUDE.md. A detail one task needs → a `docs/` file you point to. A one-off constraint → the prompt.

## 3.6 How to provide context efficiently

1. **State the goal and the done-criteria first.**
2. **Give constraints** (stack, versions, style, what *not* to touch).
3. **Point, don't paste**, when the repo is reachable: name files/paths/symbols and let Claude read them.
4. **Paste, don't point**, when it's NOT reachable: exact error, the specific function, the API spec, the external doc.
5. **Use structure**: headings, bullets, fenced code, explicit labels (`Constraints:`, `Acceptance:`).
6. **Put the most important thing first and/or last** (attention is strongest at the ends).

### Point vs. paste — the decision

```mermaid
flowchart TD
    Q{Is it in the repo<br/>Claude can read?} -->|Yes| P[POINT: name the path/symbol]
    Q -->|No| Q2{Is it large?}
    Q2 -->|Yes, but only part matters| S[PASTE the relevant slice only]
    Q2 -->|No / it's an error or spec| S2[PASTE it verbatim]
    P --> Note1[Claude reads precisely; you save tokens]
    S --> Note1
    S2 --> Note1
```

## 3.7 Good vs. bad examples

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

**❌ Bad (buried instruction):** a 200-line paste with the actual ask in sentence 7.
**✅ Good:** the ask at the top as `Goal:`, then the supporting material below.

## 3.8 Failure taxonomy — diagnose a bad answer by its context cause

When Claude's output is wrong, the cause is usually a context problem. Use this table to diagnose and fix:

| Symptom | Likely context cause | Fix |
|---|---|---|
| Invents an API/function that doesn't exist | The real signature was never in the window | Point to the file defining it, or paste it |
| Uses wrong framework/version idioms | package.json/lockfile not in window | Mention versions or let it read the manifest |
| Ignores a constraint you stated earlier | Constraint summarized away in a long session | Re-state it; persist to CLAUDE.md if recurring |
| Edits the wrong module | No architecture map; guessed boundaries | Provide/point to `docs/architecture.md` |
| Vague, generic, hedge-y output | Under-context: no goal/constraints | Add goal + acceptance + the relevant file |
| Slow, expensive, misses the point | Over-context: huge unstructured dump | Trim to relevant slices; add structure |
| Inconsistent with the rest of the codebase | No example of your idioms | Show one representative file as the pattern |

## 3.9 Retrieval strategy (which files to bring in)

For a task, aim to load the **minimal set that makes the task correct**:

```mermaid
flowchart LR
    G[Goal] --> A[1. The file you'll change]
    G --> B[2. Its direct collaborators/imports]
    G --> C[3. Its test - shows intended behavior]
    G --> D[4. One sibling as a style example]
    A & B & C & D --> STOP{Enough to act<br/>correctly?}
    STOP -->|yes| ACT[Act]
    STOP -->|no| MORE[Pull one more, re-check]
```

- Prefer **reading ranges** over whole files for large files.
- Prefer **tests** over prose docs to learn behavior — they're executable truth.
- For repo-wide questions ("where is X used?"), use a **sub-agent** so the fan-out of reads stays out of your main window.

## 3.10 Multi-turn context hygiene

Context degrades over a long session. Keep it clean:

- **One logical task per session.** Start fresh for the next task — don't drag 40 turns of unrelated history.
- **Re-anchor after drift.** If the conversation wandered, restate the current goal + constraints in one message.
- **Persist decisions to disk** the moment they're made (CLAUDE.md, an ADR, a comment) — they survive compaction; chat doesn't.
- **Watch for compaction events.** After the harness summarizes, assume nuance was lost; re-state anything load-bearing.
- **Keep stable context byte-stable.** Don't rephrase your system/CLAUDE.md mid-session — stable prefixes are prompt-cacheable, and edits invalidate the cache (see [Token Optimization](04-token-optimization.md)).

## 3.11 Real-world workflows by project size

### Small project (script, single service, <50 files)
```mermaid
flowchart LR
    A[Tight CLAUDE.md or none] --> B[One clear goal per message]
    B --> C[Point to 1-3 files]
    C --> D[Iterate in same session]
```
- Minimal ceremony. A short CLAUDE.md (commands + style) is enough. Most context is just "the goal + the one file."

### Medium project (SaaS, MERN app, 50–500 files)
```mermaid
flowchart LR
    A[CLAUDE.md + README + docs/architecture.md] --> B[Plan Mode for features]
    B --> C[Feature branch per task]
    C --> D[Sub-agent for repo-wide search]
    D --> E[Verify: tests + build per change]
```
- Keep a `docs/` folder with an architecture overview and conventions; **link from CLAUDE.md** so they're fetched only when relevant.
- Per feature: spec → plan → load the 3–5 relevant files → implement → verify. Don't load the whole app.

### Enterprise project (monorepo, many services)
```mermaid
flowchart TB
    A[Root CLAUDE.md: map of packages] --> B[Per-package CLAUDE.md]
    B --> C[ADRs in docs/adr/]
    C --> D[Scoped sessions: one package/task]
    D --> E[Sub-agents per subsystem]
    E --> F[Strict verification: CI, codeowners]
```
- **Never load the whole monorepo into one session.** Scope to a package.
- Use a root CLAUDE.md as a **routing map** ("for billing, see `packages/billing/CLAUDE.md`").
- Sub-agents per subsystem keep each window small; only conclusions return to the orchestrator.

## 3.12 End-to-end worked example (medium project)

**Task:** add a "cancel order" endpoint to a MERN SaaS.

```
Goal: Add POST /api/orders/:id/cancel. Done = a pending order becomes "cancelled";
already-shipped orders return 409; response shape matches existing endpoints.

Context:
- Relevant files: src/services/orders.ts, src/routes/orders.ts, src/models/Order.ts,
  and the existing test src/services/orders.test.ts (read these).
- Conventions are in CLAUDE.md (Zod at boundaries, thin controllers, money in cents).

Constraints: no new deps; enforce orgId scoping like the other order routes; add a test.

Process: plan first (list files + steps + edge cases), wait for my OK, then implement
with a minimal diff and run the order tests.
```

Why this is well-engineered context:
- Goal + acceptance up front.
- Points to exactly the 4 relevant files (retrieval set), not the whole app.
- Defers conventions to CLAUDE.md (cheap channel) instead of repeating them.
- Names the constraints that are *non-obvious* (orgId scoping, no new deps).
- Asks for a plan first — cheap correction before expensive code.

## 3.13 Context engineering checklist

```
☐ Goal stated first, with done-criteria
☐ Constraints listed (stack/versions/style/do-not-touch)
☐ Pointed to the minimal relevant file set (or pasted exact error/spec)
☐ Durable facts live in CLAUDE.md/docs, not re-typed
☐ Tool output will be filtered, not dumped
☐ Headroom left for output + reasoning
☐ One logical task per session; re-anchor after drift
```

---

[← Claude Code](02-claude-code.md) · [Index](README.md) · [Next: Token Optimization →](04-token-optimization.md)

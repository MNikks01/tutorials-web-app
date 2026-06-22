# Section 1 — Claude Architecture and Mental Model

[← Index](README.md) · [Next: Claude Code →](02-claude-code.md)

---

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

| Stage | What happens | Why you care |
|---|---|---|
| **Tokenization** | Text is split into tokens (~3.5–4 chars/token in English; code is denser, ~3 chars/token). | Token count, not word count, drives cost and limits. |
| **Embedding** | Each token becomes a vector. | — |
| **Attention** | Every token "looks at" every other token to build context-aware meaning. | Cost grows with sequence length; distant info competes for attention. |
| **Forward pass** | The whole sequence flows through all layers. | This happens *on every single turn*, not once. |
| **Decoding** | Output tokens are generated one at a time, each appended and re-fed. | Long outputs cost output tokens, billed higher than input. |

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

> Modern Claude models (Opus 4.8 / Sonnet 4.6) offer very large windows (up to ~1M tokens), but **bigger is not automatically better** — see 1.10.

## 1.4 How Claude reads files

In Claude Code, reading a file is an explicit **tool call** that pulls file contents into the window:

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

- **Reading is not free.** A 1,500-line file you Read is ~15–20k tokens sitting in context for the rest of the turn.
- Claude prefers **search-then-read**: Grep/Glob to locate, then read only the relevant file or range.

## 1.5 How Claude prioritizes information

Rough priority order when sources conflict:

1. **The current user instruction** (most recent, most specific).
2. **System prompt / harness rules** (safety, tool contracts).
3. **Explicit, structured project instructions** (CLAUDE.md, AGENTS.md).
4. **Recently read code / tool results** (ground truth about the repo).
5. **Earlier conversation history.**
6. **General world knowledge** (training, weakest when it conflicts with the above).

> **Rule of thumb:** specific beats general, recent beats old, shown-code beats remembered-code, explicit beats inferred.

## 1.6 Memory within a conversation — remembered vs. forgotten

| Remembered (in window) | Forgotten / never known |
|---|---|
| Everything still inside the context window | Anything pushed out when the window overflowed |
| Files/tool outputs explicitly read this session | Files you mentioned but never opened |
| Decisions stated earlier *and still in window* | Reasoning it did "silently" but didn't write down |
| Your stated constraints (if not summarized away) | Previous separate conversations (unless a memory system re-injects them) |

When the window approaches its limit, the harness **summarizes/compacts older turns** and continues. The summary is lossy: exact code, precise numbers, and subtle constraints can be compressed away. **Writing important decisions into a file** (CLAUDE.md, a spec, a comment) is more durable than keeping them "in the chat."

**Misconception:** "I told Claude earlier, so it remembers." → Only true if that text is still in the window or persisted to a file.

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

- For ambiguous or large tasks, let Claude **plan first** (Plan Mode / "outline before coding").
- For trivial tasks, planning is overhead — ask directly.
- Claude reasons better with a **goal + constraints + success criteria** than with a vague "make it better."

## 1.8 How Claude decides which files to read

1. Start from **signposts**: CLAUDE.md, README, package.json/manifest, directory names.
2. **Grep for symbols** named in your request (function, route, error string).
3. Follow **imports** outward from the entry point.
4. Read **tests** to learn intended behavior cheaply.
5. Stop when it has enough to act — it does *not* read the whole repo.

You accelerate this by naming the file/path or pasting the exact error.

## 1.9 How Claude handles large codebases

It does **not** load the whole thing. It treats the repo as a searchable filesystem and pulls in slices. For very large work it uses **sub-agents** so each agent's window holds only its slice, and only the conclusion returns to the main thread.

## 1.10 Common misconceptions

| Misconception | Reality |
|---|---|
| Claude remembers across sessions | Stateless unless a memory file/system re-injects facts |
| Bigger context = better answers | Past a point, more context dilutes attention ("lost in the middle") |
| It read my entire codebase | It searched and read slices |
| Repeating myself can't hurt | Redundant context costs tokens and can confuse priority |
| It "knows" my framework version | Only if it's in the window (package.json, lockfile) — otherwise it guesses |
| Thinking happens between my messages | No background compute; all reasoning is within a turn |

---

[← Index](README.md) · [Next: Claude Code →](02-claude-code.md)

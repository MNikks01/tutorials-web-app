# Section 2 — Claude Code Deep Dive

[← Architecture](01-architecture.md) · [Index](README.md) · [Next: Context Engineering →](03-context-engineering.md)

---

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

> **Maximize signal:** CLAUDE.md + an accurate package.json + a short README cover ~80% of what Claude needs to behave well. Link architecture docs from CLAUDE.md so they're discoverable.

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

Give it the **exact error message and stack trace** — the cheapest, highest-signal bug input.

## 2.7 How it creates implementation plans

For non-trivial work it: restates the goal → lists affected files → orders steps → flags risks/unknowns → defines verification. **Approve or correct the plan** — fixing a plan costs far fewer tokens than fixing a wrong implementation.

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

**Levers:** start fresh sessions per task, read ranges not whole files, prefer Grep over dumping, use sub-agents for big fan-out, keep CLAUDE.md tight. Stable context (system prompt, CLAUDE.md) is **prompt-cacheable**, so keeping it byte-stable across turns also cuts cost — see [Token Optimization](04-token-optimization.md).

---

[← Architecture](01-architecture.md) · [Index](README.md) · [Next: Context Engineering →](03-context-engineering.md)

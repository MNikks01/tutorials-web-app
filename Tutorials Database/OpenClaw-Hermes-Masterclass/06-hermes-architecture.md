# Part 6 — Hermes Architecture

> **Goal:** trace a request through Hermes end-to-end, understand the four memory layers in motion, and see how the self-improvement loop and scheduler fit. Architecture facts come from the official developer-guide docs.

---

## 6.1 The big picture

Hermes is organized around **one agent core (`AIAgent` in `run_agent.py`) that every surface drives**. Around that core sit transports, tools, memory, the scheduler, and the gateways.

```mermaid
flowchart TB
    subgraph Surfaces["Surfaces (thin shells)"]
        CLI["CLI / TUI (Ink)"]
        GW["Messaging gateway<br/>(Telegram, Discord, Slack, 20+)"]
        ACP["IDE via ACP<br/>(VS Code, Zed, JetBrains)"]
        API["OpenAI-compatible API<br/>/v1/chat/completions"]
        CRON["Cron scheduler"]
    end

    Surfaces --> CORE["AIAgent core (run_agent.py)<br/>the single agent loop"]

    CORE --> TRANS["ProviderTransport ABC"]
    TRANS --> P1["AnthropicTransport"]
    TRANS --> P2["ChatCompletionsTransport"]
    TRANS --> P3["ResponsesApiTransport"]
    TRANS --> P4["BedrockTransport"]

    CORE --> TOOLS["Tool registry & dispatch<br/>(ThreadPoolExecutor, 8 workers)"]
    CORE --> CC["ContextCompressor"]
    CORE --> MEM[("SQLite: sessions, memory, skills<br/>+ FTS5 search")]
    CORE --> SUB["Subagent spawner"]

    TOOLS --> TB["Terminal backends:<br/>Local · Docker · SSH · Daytona · Singularity · Modal"]
```

The only outward dependency is the model call (through a transport). Everything else — tools, memory, scheduling, sessions — is local to your Hermes install.

---

## 6.2 The agent loop (`AIAgent` turn lifecycle)

```mermaid
sequenceDiagram
    participant In as Surface (CLI/gateway/API/cron)
    participant Agent as AIAgent
    participant Mem as SQLite + memory layers
    participant CC as ContextCompressor
    participant T as Transport
    participant Model as LLM
    participant Tools as Tool registry

    In->>Agent: user/cron input
    Agent->>Mem: load session history + MEMORY.md + relevant skills
    Agent->>CC: check token usage
    CC-->>Agent: compress middle if > ~50% window (protect last N)
    Agent->>T: assemble prompt (provider-specific conversion)
    T->>Model: request (stream tokens)
    Model-->>T: tool calls + text (streamed)
    T-->>Agent: normalized response
    Agent->>Tools: dispatch tool calls (parallel where independent)
    Tools-->>Agent: results (order preserved on reinsert)
    Agent->>Model: feed results back (loop)
    Model-->>Agent: final answer
    Agent->>Mem: persist session; maybe trigger reflection/skill creation
    Agent->>In: stream final reply
```

Key behaviors baked into the loop (all documented):

- **Streaming** — tokens stream to the user as generated; platforms without message-edit APIs (WhatsApp, Signal, Email, Home Assistant) fall back to non-streaming automatically.
- **Concurrent tools** — independent tool calls run in parallel via `ThreadPoolExecutor` (max 8). Interactive tools (e.g. `clarify`) force sequential execution; path-scoped tools (`read_file`/`write_file`/`patch`) run concurrently only on independent paths. **Result ordering is preserved** when reinserting tool outputs into history.
- **Context compression** — `ContextCompressor` watches token usage and compresses the *middle* of the conversation (via an auxiliary `call_llm(task="compression")`) when nearing the limit, while protecting the first turn and the last N messages (`compression.protect_last_n`, default 20). It also sanitizes orphaned tool-call/result pairs.
- **Session lineage** — compressed/continued sessions chain via `parent_session_id` in SQLite, so long-running work keeps a traceable history.

---

## 6.3 The four memory layers in motion

Part 5 introduced the layers; here's how they're *read and written* during a turn.

```mermaid
flowchart LR
    subgraph Read["Loaded INTO the prompt"]
        K["Knowledge (MEMORY.md)"]
        P["Procedural (matching skills)"]
        E["Episodic (FTS5 recall of past sessions)"]
        U["User model (Honcho)"]
    end
    Read --> Prompt["Prompt assembly"]
    Prompt --> Model["LLM"]
    Model --> Out["Answer + actions"]
    Out -->|"durable fact?"| K
    Out -->|"reusable how-to?"| P
    Out -->|"always"| E
    Out -->|"who-you-are signal"| U
```

| Layer | Storage | Read when | Written when |
|-------|---------|-----------|--------------|
| **Episodic** | SQLite sessions + FTS5 index | Cross-session recall needs context (search + LLM summary) | Every turn (history is persisted) |
| **Procedural** | `~/.hermes/skills/*/SKILL.md` | A skill's triggers/description match the task | After complex tasks (5+ tool calls), or patched mid-use |
| **Knowledge** | `MEMORY.md` | Loaded into every prompt | When the agent decides a fact is durable (nudged) |
| **User model** | Honcho backend | When personalization helps | Continuously, from dialectic modeling |

**Why FTS5 matters:** instead of dumping all history into the prompt (expensive, hits limits) or doing only vector search (needs embeddings infra), Hermes uses SQLite's built-in **full-text search** to find relevant past sessions, then has an LLM summarize them. It's cheap, local, and good enough for "what did we decide about X three weeks ago?"

---

## 6.4 The self-improvement loop (reflection → skill → curation)

This is the defining subsystem. It has three stages:

```mermaid
flowchart TB
    Task["Agent completes a task"] --> Reflect{"Post-task reflection:<br/>worth documenting?"}
    Reflect -->|"triggers: 5+ tool calls,<br/>error recovery, user correction,<br/>non-obvious workflow"| Create["Create SKILL.md in ~/.hermes/skills/"]
    Reflect -->|"no"| Skip["Do nothing"]
    Create --> Next["Next similar task:<br/>recall + execute the skill directly"]
    Next --> Patch{"Skill outdated,<br/>incomplete, or wrong?"}
    Patch -->|"yes"| Improve["Patch the skill in place<br/>(self-improvement)"]
    Patch -->|"no"| Keep["Use as-is"]
    Improve --> Curator
    Keep --> Curator
    Curator["hermes curator (background pass)"] --> Lifecycle["Track views/uses/patches →<br/>active → stale → archived;<br/>consolidate overlap; protect pinned"]
```

1. **Reflection** — after a task, the agent asks *"what approach did I use? Is it reusable?"* Documented triggers: **5+ tool calls, recovery from an error, a user correction, or a non-obvious workflow that worked.** If yes, it distills a `SKILL.md` into `~/.hermes/skills/`.
2. **Self-improvement** — when a skill is recalled and turns out outdated/incomplete/wrong, the agent **patches it in place** during use. Skills get better the more they're used.
3. **Curation** — `hermes curator` is a background maintenance pass that tracks how often each skill is viewed/used/patched, moves long-unused skills through **active → stale → archived**, proposes consolidations when skills overlap, protects **pinned** skills, and (v0.13.0+) supports archive/prune/list-archived plus synchronous manual runs.

This is "procedural memory" in the cognitive-science sense: the system literally learns *how to do things* and refines that procedural knowledge over time — the topic of Part 8.

---

## 6.5 Task decomposition & subagents

For complex work, the core **delegates to isolated subagents** — each gets its own context so a big task can be split into parallel workstreams without polluting the main conversation. Combined with the 8-worker thread pool for tool calls, Hermes can fan out work and recombine results.

```mermaid
flowchart TB
    Main["Main AIAgent (orchestrator)"] --> Plan["Decompose task into subtasks"]
    Plan --> S1["Subagent A (isolated context)"]
    Plan --> S2["Subagent B (isolated context)"]
    Plan --> S3["Subagent C (isolated context)"]
    S1 & S2 & S3 --> Merge["Results merged back to main"]
    Merge --> Reply["Final answer"]
```

---

## 6.6 Scheduling

Hermes scheduling is a real **cron system** (the `cron` extra), not a heartbeat checklist. You can express schedules in natural language ("every day at 9am, sweep these papers and send a digest"), manage jobs over a REST `/api/jobs` API, and have jobs spawn subagents. Internals are covered in Part 8, but the shape:

```mermaid
flowchart LR
    Def["Define job<br/>(natural language or cron expr)"] --> Store["Job store"]
    Store --> Sched["Scheduler fires at time"]
    Sched --> Run["Spawn AIAgent run (often a subagent)"]
    Run --> Deliver["Deliver result to a channel"]
```

---

## 6.7 Where this lives in the repo (orientation)

Names below are from the docs/README and map cleanly to the diagrams (full walkthrough in Part 11):

| Concern | File / module |
|---------|---------------|
| Agent core / loop | `run_agent.py` (`AIAgent`), `_interruptible_streaming_api_call()` |
| Transports | `agent/transports/` (`ProviderTransport` ABC + concrete classes) |
| Context compression | `ContextCompressor` |
| Sessions / search | SQLite state store, FTS5 (`developer-guide/session-storage.md`) |
| Secret redaction | `agent/redact.py` (`RedactingFormatter`) |
| Trajectories | `agent/trajectory.py`, `batch_runner.py`, `trajectory_compressor.py` |
| Skills | `~/.hermes/skills/` (runtime) |
| Plugins | `~/.hermes/plugins/` (runtime) |

---

## Key Takeaways

- **One loop, one core (`AIAgent`).** Every surface drives it, so behavior is consistent.
- The loop adds **streaming, parallel tools (8 workers), context compression (~50% threshold, protect last N), and session lineage** over the basic agent pattern.
- **Four memory layers** are read into the prompt and written back differentially; **FTS5** gives cheap cross-session recall.
- The **self-improvement loop** = reflection (capture a skill) → self-patch (improve in use) → Curator (lifecycle + consolidation).
- Complex tasks fan out to **isolated subagents**; scheduling is a **cron** subsystem with a REST API.

## Common Mistakes

- Assuming all tools run in parallel — interactive and same-path tools serialize.
- Forgetting compression protects the *first turn and last N* messages, summarizing the middle — so very recent context stays intact.
- Thinking reflection fires on every task — it needs a trigger (5+ calls, error recovery, correction, non-obvious win).
- Ignoring the Curator and wondering why skill quality drifts.

## Interview Questions

1. Walk the `AIAgent` turn from input to persisted session, naming compression and concurrency behaviors.
2. What exactly does `ContextCompressor` compress, and what does it protect?
3. Name the four memory layers and how each is read/written during a turn.
4. List the four reflection triggers that cause skill creation.
5. What does the Curator track, and what lifecycle states do skills move through?

## Hands-On Exercises

1. **Annotate the loop.** Take the §6.2 sequence diagram and label which steps are local vs. which hit the model/provider.
2. **Trigger reflection.** Design a task that hits ≥5 tool calls and predict the `SKILL.md` Hermes would write.
3. **Compression math.** Given a 200K-token window and `protect_last_n=20`, describe what gets summarized when you cross 50%.
4. **Decompose.** Write a task and split it into 3 subagent workstreams; define each subagent's isolated context.

## Further Reading

- `developer-guide/architecture.md`, `agent-loop.md`, `context-compression-and-caching.md`, `session-storage.md` — [docs](https://hermes-agent.nousresearch.com/docs/)
- Curator & memory feature docs — [docs](https://hermes-agent.nousresearch.com/docs/)

---

### Sources

- [hermes-agent-docs README](https://github.com/mudrii/hermes-agent-docs) · [hermes-agent.nousresearch.com/docs](https://hermes-agent.nousresearch.com/docs/) · [github.com/NousResearch/hermes-agent](https://github.com/NousResearch/hermes-agent)

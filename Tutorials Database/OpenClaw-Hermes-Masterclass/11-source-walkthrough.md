# Part 11 — Source Code Walkthrough (for Contributors)

> **Goal:** orient you in both repos so you can read the code, trace a request, and land a first PR. **Caveat:** repo layouts change. The Hermes file/module names below are taken from the official docs and README and are reliable anchors; the OpenClaw layout is inferred from documented architecture and marked `[ILLUSTRATIVE]`. **Always `git clone` and confirm against the current tree before relying on a path.**

---

## 11.1 How to read any agent repo (method)

Before specifics, the universal approach — it works on both:

1. **Find the loop.** Search for where the model is called in a `while`/recursion that also dispatches tools. That's the heart. (Hermes: `run_agent.py`. OpenClaw: the agent runtime inside the gateway.)
2. **Find the entry points.** CLI commands, gateway start, API server, scheduler — each is a thin wrapper that *calls the loop*.
3. **Find context assembly.** Where memory/skills/history become the prompt.
4. **Find tool dispatch.** The registry mapping tool names → functions, and how results re-enter the loop.
5. **Find persistence.** Where sessions/memory/skills are read/written (Hermes: SQLite; OpenClaw: files).
6. **Follow one message** end to end with a debugger or log statements.

---

## 11.2 Hermes Agent repository

### Structure (anchored to documented modules)

```
hermes-agent/
├── run_agent.py                 # AIAgent core — THE agent loop
├── agent/
│   ├── transports/              # ProviderTransport ABC + concrete transports
│   │   ├── anthropic.py         #   AnthropicTransport
│   │   ├── chat_completions.py  #   ChatCompletionsTransport
│   │   ├── responses_api.py     #   ResponsesApiTransport
│   │   └── bedrock.py           #   BedrockTransport
│   ├── redact.py                # secret redaction + RedactingFormatter
│   ├── trajectory.py            # trajectory serialization (training data)
│   └── ...                      # tools, memory, context compressor, sessions
├── batch_runner.py              # batch trajectory generation
├── trajectory_compressor.py     # trajectory compression
├── pyproject.toml               # deps, extras, requires-python >=3.11
├── scripts/install.sh           # the installer
└── docs/                        # developer-guide/, user-guide/, reference/
```

> The README states the agent core is `AIAgent` in `run_agent.py`, that "all other subsystems — gateway, CLI, ACP server, cron scheduler — use this single agent core," that transports live in `agent/transports/` behind a `ProviderTransport` ABC, and that redaction is `agent/redact.py`. Those are your reliable landmarks.

### Important files / modules

| File / module | Responsibility |
|---------------|----------------|
| `run_agent.py` (`AIAgent`) | The loop: assemble context → call model → dispatch tools → repeat. Holds streaming, retries, prompt cache, credential refresh. |
| `_interruptible_streaming_api_call()` | Streaming implementation with graceful fallback to non-streaming. |
| `agent/transports/*` | Per-provider message/tool conversion, kwargs assembly, response normalization. |
| `ContextCompressor` | Token-usage monitoring + middle-summarization (`call_llm(task="compression")`), protects first turn + last N. |
| SQLite state store | Sessions, memory, skills; FTS5 search; `parent_session_id` lineage. |
| `agent/redact.py` | Regex secret masking; `RedactingFormatter` log handler. |
| `agent/trajectory.py`, `batch_runner.py`, `trajectory_compressor.py` | ShareGPT trajectory export for SFT/RL. |
| `~/.hermes/skills/`, `~/.hermes/plugins/` | Runtime: learned skills and user plugins (not in repo). |

### Execution flow (contributor's view)

```mermaid
flowchart TB
    Entry["Entry point<br/>(hermes CLI / gateway / ACP / API / cron)"] --> Core["AIAgent.run() (run_agent.py)"]
    Core --> Ctx["assemble context<br/>(history + MEMORY.md + matched skills)"]
    Ctx --> Comp["ContextCompressor (if near limit)"]
    Comp --> Trans["transport.convert() → provider request"]
    Trans --> LLM["model (stream)"]
    LLM --> Norm["transport.normalize() → tool calls + text"]
    Norm --> Disp["tool dispatch (ThreadPoolExecutor, 8)"]
    Disp --> Feed["results fed back → loop"]
    Feed -->|done| Persist["persist session (SQLite) + maybe reflect→skill"]
    Persist --> Redact["RedactingFormatter on logs"]
```

### Where to make your first contribution

The docs literally provide a contributor map. Good first PRs:

- **Add a tool** — follow `developer-guide/adding-tools.md`. A self-contained new tool is the cleanest first PR.
- **Add a provider** — `developer-guide/adding-providers.md`; implement a new transport against the ABC.
- **Add/improve a skill** — `developer-guide/creating-skills.md`; bundled skills live in the tree.
- **Docs** — high-value, low-risk; the docs mirror is community-maintained.
- **A gateway adapter or plugin** — drop-in extension points reduce blast radius.

Start at `developer-guide/contributing.md` for dev setup and PR process.

---

## 11.3 OpenClaw repository

`[ILLUSTRATIVE]` — structure inferred from the documented "one process, five subsystems" architecture. Clone and verify.

```
openclaw/
├── src/
│   ├── cli.ts                   # CLI entry (onboard, gateway, dashboard, status)
│   ├── gateway/                 # the single long-lived process
│   │   ├── index.ts             #   boot: wire subsystems
│   │   ├── adapters/            #   1 · channel adapters (whatsapp/baileys, telegram/grammy, slack, …)
│   │   ├── sessions.ts          #   2 · session manager (identity/conversation)
│   │   ├── queue.ts             #   3 · per-session run queue
│   │   ├── runtime/             #   4 · agent runtime (the loop, context assembly)
│   │   ├── controlplane.ts      #   5 · WebSocket API :18789
│   │   ├── tools/               #   tool executor (shell, browser, files, email, calendar)
│   │   ├── models/              #   provider routing + fallback (openclaw.json)
│   │   └── heartbeat.ts         #   heartbeat scheduler (reads HEARTBEAT.md)
│   └── ...
├── package.json                 # Node 22+
└── install.sh / install.ps1
```

### Important areas

| Area | Responsibility (from documented architecture) |
|------|----------------------------------------------|
| Channel adapters | One per platform; normalize inbound, serialize outbound (Baileys/grammY/etc.). |
| Session manager | Resolve sender identity + conversation; DMs → main session, groups → own. |
| Queue | Serialize runs per session; hold/inject mid-run messages. |
| Agent runtime | Assemble context from `AGENTS.md`/`SOUL.md`/`TOOLS.md`/`MEMORY.md`/daily log + history; run the loop. |
| Control plane | WebSocket on `:18789`; serves CLI/app/web/nodes. |
| Models | Provider config, auth-profile rotation, exponential-backoff fallback. |
| Heartbeat | Timer → read `HEARTBEAT.md` → act or `HEARTBEAT_OK`. |

### Request lifecycle (contributor's view)

```mermaid
flowchart TB
    In["Channel adapter receives message"] --> Norm["normalize → common format"]
    Norm --> Sess["session manager resolves session"]
    Sess --> Q["queue serializes run"]
    Q --> RT["runtime: assemble context (memory files + history)"]
    RT --> Model["model call (provider routing/fallback)"]
    Model --> Tools["tool executor runs tool calls"]
    Tools --> Loop["feed results back → repeat"]
    Loop -->|done| Persist["append daily log / update MEMORY.md"]
    Persist --> Out["adapter serializes reply"]
```

### Where to make your first contribution

- **A new channel adapter** is the most self-contained OpenClaw PR — implement the normalize/serialize interface for a new platform.
- **A skill** for ClawHub (and a security review of an existing one).
- **Docs / install hardening** — given the security history, defensive defaults are welcome.
- Read `CONTRIBUTING` in the repo for the actual process.

---

## 11.4 Agent lifecycle, side by side

```mermaid
flowchart LR
    subgraph OC["OpenClaw"]
        OC1["adapter"] --> OC2["session"] --> OC3["queue"] --> OC4["runtime loop"] --> OC5["files"]
    end
    subgraph HM["Hermes"]
        HM1["surface"] --> HM2["AIAgent loop"] --> HM3["transport"] --> HM4["tools (8 workers)"] --> HM5["SQLite + reflect→skill"]
    end
```

The shapes rhyme: a surface feeds a loop that calls a model and dispatches tools, then persists. The differences a contributor feels most: **TypeScript + files + per-session queue** (OpenClaw) vs **Python + SQLite + thread-pool + transport ABC + a reflection/curation subsystem** (Hermes).

---

## Key Takeaways

- **Method first:** find the loop, the entry points, context assembly, tool dispatch, persistence — then follow one message.
- **Hermes anchors are documented:** `run_agent.py` (`AIAgent`), `agent/transports/` (ABC + 4 transports), `ContextCompressor`, SQLite+FTS5, `agent/redact.py`, trajectory files. Contributor guides exist for tools/providers/skills.
- **OpenClaw maps to its five subsystems** in one gateway process; the cleanest first PR is a **channel adapter**.
- **Best first PRs:** Hermes → a new tool/provider/skill or docs; OpenClaw → a channel adapter, a skill, or hardening/docs.

## Common Mistakes

- Trusting an inferred path without cloning. Verify the tree.
- Trying to understand the whole repo before following one request end-to-end.
- Editing the loop for a first PR — start at the edges (tools/adapters/docs).
- Ignoring the contributor docs that already map the codebase.

## Interview Questions

1. What's the single most important file in Hermes and what lives in it?
2. What does the `ProviderTransport` ABC own, and name the concrete transports.
3. Map OpenClaw's five subsystems to where you'd expect them in the source.
4. Describe a good first contribution to each project and why it's low-risk.
5. Compare the persistence layers a contributor must understand in each.

## Hands-On Exercises

1. **Clone both.** Confirm/correct the structures in this part against the live trees; note what's different.
2. **Find the loop.** In Hermes, open `run_agent.py` and identify the call-model → dispatch-tools cycle. In OpenClaw, locate the runtime.
3. **Trace a message.** Add log lines (or use a debugger) and follow one request from entry to reply in one project.
4. **Ship a tool.** Follow `adding-tools.md` and implement a trivial Hermes tool (e.g. `coin_flip`); run it.
5. **Read a contributor guide** end-to-end and open a docs PR fixing something you found confusing.

## Further Reading

- Hermes `developer-guide/` (architecture, agent-loop, adding-tools, adding-providers, creating-skills, contributing) — [docs](https://hermes-agent.nousresearch.com/docs/)
- [github.com/NousResearch/hermes-agent](https://github.com/NousResearch/hermes-agent) · [github.com/openclaw/openclaw](https://github.com/openclaw/openclaw)

---

### Sources

- [hermes-agent-docs README (module names, dev guide index)](https://github.com/mudrii/hermes-agent-docs) · [hermes-agent.nousresearch.com/docs](https://hermes-agent.nousresearch.com/docs/) · [Milvus OpenClaw guide (subsystem breakdown)](https://milvus.io/blog/openclaw-formerly-clawdbot-moltbot-explained-a-complete-guide-to-the-autonomous-ai-agent.md)

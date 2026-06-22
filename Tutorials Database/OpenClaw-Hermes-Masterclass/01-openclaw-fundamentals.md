# Part 1 — OpenClaw Fundamentals

> **Prereqs:** none. **Goal:** understand what OpenClaw is, why it exists, and how its architecture fits together — well enough to draw the diagram from memory.

---

## 1.1 Terminology first (don't skip)

Before anything else, here are the words this part uses. Learn them now and the rest reads easily.

- **Agent** — an LLM wrapped in a loop that can *take actions* (run a command, send an email) and *observe results*, not just produce text.
- **Gateway** — in OpenClaw, the single long-running process that *is* the system: it holds the channels, the agent loop, the tools, and the memory. Think of it as the "server" you run.
- **Daemon** — a background process that keeps running after you close your terminal (via `systemd` on Linux or a `LaunchAgent` on macOS). OpenClaw's gateway runs as a daemon.
- **Channel / channel adapter** — code that connects the gateway to one messaging platform (WhatsApp, Telegram, Slack…) and translates its messages into a common internal format.
- **Heartbeat** — a scheduled wake-up. On a timer (default every 30 min) the agent reads a checklist and decides whether to act *without you prompting it*. This is what makes it "autonomous."
- **Skill** — a reusable, plain-text capability described in a `SKILL.md` file (YAML front-matter + natural-language instructions). Portable across agents.
- **Tool** — a concrete function the model can call (run shell, read file, send email, control browser).
- **Workspace** — the folder on disk where this agent's memory, logs, and skills live.
- **Control plane** — a local API (WebSocket on port `18789`) that the CLI, desktop app, web dashboard, and phone nodes all connect to.

---

## 1.2 What is OpenClaw?

**OpenClaw is an open-source, self-hosted, autonomous AI agent that runs on your own machine, lives inside the chat apps you already use, and can take real actions on your behalf** — run shell commands, control a browser, read/write files, manage your calendar, and send email — triggered either by a message you send it *or by its own heartbeat*.

The mental contrast that defines it: ChatGPT or the Claude web app *answer questions*. OpenClaw *does things*. You text it "find me the cheapest flight to Lisbon next month and hold the booking page open," and it opens a browser, searches, and reports back — from your hardware, using your accounts, storing its memory as files you own.

It is **MIT-licensed, local-first (memory stored as Markdown/YAML on your disk), and community-extensible** through the portable `SKILL.md` skill format. Models can be cloud (Anthropic, OpenAI, Google) or local (Ollama, LM Studio) — your choice in config.

### Defining properties (the "why it's different" list)

| Property | What it means in practice |
|----------|---------------------------|
| **Self-hosted** | The gateway, tools, and memory live on *your* machine — not a vendor SaaS. You can `grep`, back up with Git, or delete your data. |
| **Local-first memory** | Conversations, long-term memory, and skills are plain Markdown/YAML under your workspace and `~/.openclaw`. Inspectable in any text editor. |
| **Autonomous** | A heartbeat daemon wakes the agent on a schedule to act without prompting. External events (webhooks, cron, teammate messages) also trigger it. |
| **Model-agnostic** | Cloud or local models, configured in `openclaw.json`, with auth-profile rotation and a fallback chain. |
| **Open-source (MIT)** | Core gateway is readable, forkable, auditable. |
| **Messaging-native** | Talks through WhatsApp, Telegram, Slack, Discord, Signal, iMessage out of the box — one gateway, many channels. |

---

## 1.3 History — why it was created

OpenClaw's lineage matters because the name changed twice and the security story is part of its identity:

```mermaid
timeline
    title OpenClaw naming & milestone timeline
    Nov 2025 : Launches as "Clawdbot" : viral on social media
    Jan 2026 : Renamed "Moltbot" (trademark dispute)
    Jan 28 2026 : Moltbook launches (social network for AI agents) : 1.5M agents in a week
    Jan 29 2026 : Rebranded to "OpenClaw"
    Jan 30 2026 : CVE-2026-25253 disclosed (1-click RCE, CVSS 8.8)
    Jan 31 2026 : Moltbook DB leak reported (1.5M API keys exposed)
    Feb 2026 : >230 malicious skills uploaded to ClawHub in first week
```

**The problem it set out to solve.** Before OpenClaw, "an AI that can act for you" meant one of two unsatisfying options: (1) a hosted agent (ChatGPT Agent, Manus) where the vendor owns your data, your memory, and the runtime; or (2) a developer CLI (Claude Code, Codex) that's powerful but tied to an interactive terminal session — it can't wake up at 6am and triage your inbox while you sleep. OpenClaw's bet was: take the same agent loop, **make it always-on, message-driven, self-hosted, and autonomous**, and let the community extend it with portable skills. The viral demos (an agent that negotiated $4,200 off a car over email while its owner slept; one that filed an insurance-claim rebuttal unprompted) are the thesis in action — and also the cautionary tale.

### Philosophy in one line

> *"Claude, but with hands — on your hardware, in your chat apps, on a loop, owning its own files."*

That's the popular description. It's vivid but slightly misleading: the *agent loop* is nothing special (every serious agent runs it). What's distinctive is the **deployment shape** — a persistent daemon wired to messaging platforms with a scheduler and on-disk memory.

---

## 1.4 Typical use cases

- **Always-on Slack/Telegram support bot** — answers questions from your docs 24/7 (Zilliz built a Milvus community bot this way in ~20 minutes).
- **Inbox triage while you sleep** — heartbeat checks email, summarizes, drafts replies for approval.
- **Personal ops assistant** — calendar management, daily briefings, reminders, file wrangling.
- **Web automation** — scraping, form filling, comparison shopping, monitoring a page for changes.
- **Home automation glue** — bridging messaging to scripts and devices on your LAN.

---

## 1.5 Core architecture

This is the heart of Part 1. OpenClaw's defining architectural choice is **"one process, everything inside."** When you run `openclaw gateway`, you start a single long-lived Node.js process. That process *is* the whole system. There is no separate database service, no microservice mesh — channels, session state, the agent loop, model calls, tool execution, and memory persistence all live in one place. The **only** thing that reaches outside is the LLM API call (and even that can be a local model).

### The five subsystems

```mermaid
flowchart TB
    subgraph External["External world"]
        U["You (human)"]
        TM["Teammates / webhooks / cron"]
        LLM["LLM provider<br/>(Anthropic / OpenAI / Google / local)"]
    end

    subgraph Gateway["OpenClaw Gateway (single Node.js process)"]
        CA["1 · Channel adapters<br/>WhatsApp · Telegram · Slack · Discord · Signal · iMessage"]
        SM["2 · Session manager<br/>resolves identity & conversation"]
        Q["3 · Queue<br/>serializes runs per session"]
        AR["4 · Agent runtime<br/>the loop: model → tools → repeat"]
        CP["5 · Control plane<br/>WebSocket API :18789"]
        MEM[("Memory & skills<br/>Markdown/YAML on disk")]
        TOOLS["Tool executor<br/>shell · browser · files · email · calendar"]
    end

    subgraph Clients["Control-plane clients"]
        CLI["CLI"]
        WEB["Web dashboard"]
        APP["macOS app"]
        NODE["iOS / Android nodes"]
    end

    U --> CA
    TM --> AR
    CA --> SM --> Q --> AR
    AR <--> LLM
    AR --> TOOLS
    AR <--> MEM
    AR --> CA
    CP --- CLI & WEB & APP & NODE
    CP --- AR
```

**Walk through the five subsystems:**

1. **Channel adapters** — one per platform (e.g. *Baileys* for WhatsApp, *grammY* for Telegram). They normalize inbound messages into a common format and serialize replies back out. Adding a platform = adding an adapter; nothing else changes.
2. **Session manager** — resolves *who is talking* and *which conversation this is*. Direct messages collapse into one main session; each group chat gets its own. This is what lets the agent keep separate context per person/room.
3. **Queue** — serializes runs *per session* so two messages don't race. If a message arrives mid-run, the queue holds it, injects it, or collects it for a follow-up turn.
4. **Agent runtime** — the loop. It assembles context from the memory files (`AGENTS.md`, `SOUL.md`, `TOOLS.md`, `MEMORY.md`, the daily log, and conversation history), then: **call model → execute tool calls → feed results back → repeat until done**. Simple requests finish in seconds; multi-step tool chains take longer.
5. **Control plane** — a WebSocket API on `:18789`. The CLI, macOS app, web dashboard, and phone nodes are all just clients of this one API.

### The request lifecycle (a single message)

```mermaid
sequenceDiagram
    participant User
    participant Adapter as Channel adapter
    participant Session as Session manager
    participant Queue
    participant Runtime as Agent runtime
    participant Model as LLM
    participant Tools as Tool executor
    participant Mem as Memory (disk)

    User->>Adapter: "Summarize today's unread email"
    Adapter->>Session: normalize message
    Session->>Queue: route to session run
    Queue->>Runtime: start turn
    Runtime->>Mem: load AGENTS.md, SOUL.md, MEMORY.md, history
    Runtime->>Model: prompt (system + context + tools schema)
    Model-->>Runtime: tool_call: read_email(filter="unread")
    Runtime->>Tools: execute read_email
    Tools-->>Runtime: 12 unread messages
    Runtime->>Model: tool result fed back
    Model-->>Runtime: final text answer
    Runtime->>Mem: append to daily log / update MEMORY.md
    Runtime->>Adapter: reply
    Adapter->>User: summary message
```

### The heartbeat (autonomy)

The same runtime is also driven by a **heartbeat** — not just by your messages.

```mermaid
flowchart LR
    Timer["Heartbeat timer<br/>(default 30 min)"] --> Read["Read HEARTBEAT.md checklist"]
    Read --> Decide{"Any item<br/>needs action?"}
    Decide -- "No" --> OK["Respond HEARTBEAT_OK<br/>(gateway silently drops it)"]
    Decide -- "Yes" --> Run["Run agent loop<br/>(tools, etc.)"]
    Run --> Notify["Message you / take action"]
```

On each heartbeat the agent reads a checklist from `HEARTBEAT.md` in the workspace, decides whether any item needs action, and either messages you or returns `HEARTBEAT_OK` (which the gateway silently drops so you aren't spammed). **How much autonomy it has is a config choice** — tool policies and exec approvals gate high-risk actions (e.g. allow email reads but require approval before sends).

### LLM providers & failover

OpenClaw is model-agnostic. You declare providers in `openclaw.json` and the gateway routes with **auth-profile rotation** and a **fallback chain** that uses exponential backoff when a provider goes down. Because OpenClaw assembles large prompts (system instructions + history + tool schemas + skills + memory), most deployments use a **frontier model as the primary orchestrator** and cheaper models for heartbeats and sub-agent tasks. From the gateway's perspective, cloud and local models look identical — both are OpenAI-compatible endpoints.

### Messaging integrations (the channel layer)

```mermaid
flowchart LR
    subgraph Channels
        WA["WhatsApp (Baileys)"]
        TG["Telegram (grammY)"]
        SL["Slack"]
        DC["Discord"]
        SG["Signal"]
        IM["iMessage"]
    end
    Channels --> GW["Gateway<br/>(one process)"]
    GW --> Claude["Claude / GPT / Gemini / local"]
    GW --> Gmail["Gmail"]
    GW --> Cal["Calendar"]
    GW --> Sh["Shell / Browser / Files"]
```

The key insight: **channels are decoupled from the model.** Swap Telegram for Slack, or Claude for Gemini, and nothing else in the system changes. The channel wiring, tools, and memory stay on your infra; the model is the one dependency pointing outward.

### Hardware reality

Despite the viral images of developers buying racks of Mac Minis, the official minimum is modest: **2 GB RAM + 2 CPU cores** for basic chat, **4 GB** if you want browser automation — a $5/month VPS handles it. People bought dedicated hardware for two real reasons: **isolation** (a machine you can physically unplug if the agent misbehaves) and **persistence** (always-on for the heartbeat).

---

## Key Takeaways

- OpenClaw is a **self-hosted, autonomous, messaging-native** agent: the same agent loop as Claude Code, but wrapped in an always-on daemon with a heartbeat and on-disk memory.
- The architecture is **"one process, everything inside"** — five subsystems (channel adapters, session manager, queue, agent runtime, control plane on `:18789`) in a single Node.js gateway. Only the model call goes outward.
- **Heartbeat = autonomy.** The agent reads `HEARTBEAT.md` on a timer and acts unprompted; `HEARTBEAT_OK` means "nothing to do."
- **Memory and skills are plain files** (Markdown/YAML) you own; **channels are decoupled from models**.
- It's young and powerful, which means **dangerous by default** — RCE CVE, leaked DBs, malicious skills all appeared within weeks.

## Common Mistakes

- **Thinking the gateway needs a database server.** It doesn't — state is files on disk inside one process.
- **Confusing channels with models.** A "Telegram bot" and "using Claude" are independent config choices.
- **Leaving the heartbeat wide open.** A misconfigured heartbeat + no approval gates = the agent emails your boss at 3am. Always gate irreversible actions.
- **Exposing `:18789` / the gateway to the public internet.** Censys found 21,000+ exposed instances; that's how CVE-2026-25253 became a one-click RCE.
- **Treating ClawHub skills as safe.** They're untrusted code from strangers.

## Interview Questions

1. Explain the "one process, everything inside" architecture and name the five subsystems.
2. What is the heartbeat, what file drives it, and what does `HEARTBEAT_OK` do?
3. Why are channels decoupled from models, and what does that buy you operationally?
4. How does OpenClaw achieve provider failover, and why do most deployments split frontier vs. cheap models?
5. Why did OpenClaw's autonomy create novel security risks compared to a chat-only assistant?

## Hands-On Exercises

1. **Draw it from memory.** Without looking, sketch the five-subsystem diagram and the single-message sequence. Check against §1.5.
2. **Map the analogy.** Write a one-paragraph comparison of OpenClaw's gateway to an Express server you've built: what's the "router," the "middleware," the "request handler," and the "persistent store" equivalent?
3. **Threat-model the heartbeat.** List five actions you would *never* allow a heartbeat to take without human approval, and why.
4. **Inventory.** From the docs, list which library powers each channel adapter you can find (e.g. Baileys → WhatsApp).

## Further Reading

- Milvus engineering guide: *What Is OpenClaw?* — [milvus.io blog](https://milvus.io/blog/openclaw-formerly-clawdbot-moltbot-explained-a-complete-guide-to-the-autonomous-ai-agent.md)
- Official site — [openclaw.ai](https://openclaw.ai)
- Source — [github.com/openclaw/openclaw](https://github.com/openclaw/openclaw)
- CVE-2026-25253 write-up — [The Hacker News](https://thehackernews.com/2026/02/openclaw-bug-enables-one-click-remote.html)

---

### Sources

- [What Is OpenClaw? Complete Guide (Milvus/Zilliz)](https://milvus.io/blog/openclaw-formerly-clawdbot-moltbot-explained-a-complete-guide-to-the-autonomous-ai-agent.md)
- [openclaw.ai](https://openclaw.ai) · [github.com/openclaw/openclaw](https://github.com/openclaw/openclaw)

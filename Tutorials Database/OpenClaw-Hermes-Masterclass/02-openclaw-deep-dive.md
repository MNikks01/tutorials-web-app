# Part 2 — OpenClaw Deep Dive: Skills, Memory, Integrations

> **Goal:** open the hood. By the end you can write a `SKILL.md`, explain how memory is laid out on disk, and trace how an integration like Gmail actually connects.

---

## 2.1 Skills

A **skill** in OpenClaw is the unit of reusable capability. Critically, **a skill is not code** — it's a Markdown document with YAML front-matter and natural-language instructions that tell the agent *how to accomplish a class of task* using the tools it already has. The format is portable and compatible with Claude Code / Cursor conventions, which is why skills move between ecosystems.

### Skill structure

A skill is a folder (or a single file) whose entry point is `SKILL.md`:

```
my-skill/
├── SKILL.md          # YAML front-matter + instructions (the required file)
├── scripts/          # optional helper scripts the skill can call
│   └── fetch.sh
└── references/       # optional supporting docs the agent can read
    └── api-notes.md
```

### Anatomy of `SKILL.md`

`[ILLUSTRATIVE]` — the *shape* below matches the documented "YAML front-matter + natural-language instructions" format; verify exact key names against ClawHub examples before publishing.

```markdown
---
name: weekly-revenue-report
description: >
  Pull last week's revenue from Stripe and post a summary to the #finance
  Slack channel. Trigger when the user asks for a "revenue report" or on a
  Monday-morning heartbeat.
tools:
  - shell
  - http_request
  - slack_post
triggers:
  - "revenue report"
  - "weekly numbers"
---

# Weekly Revenue Report

## When to use
Use this when the user asks for a revenue summary, or proactively every
Monday at 9am (see HEARTBEAT.md).

## Steps
1. Call the Stripe API for charges from the last 7 days
   (`GET /v1/charges?created[gte]=...`). The key is in `$STRIPE_KEY`.
2. Sum `amount` for `paid == true`, group by day.
3. Format a short summary: total, day-by-day, week-over-week delta.
4. Post to Slack `#finance` using the `slack_post` tool.
5. If Stripe returns an error, message the user instead of posting.

## Guardrails
- Never post if the total is $0 (likely an API failure) — ask the user first.
- Do not include individual customer names.
```

Notice what's happening: the front-matter is **machine-readable metadata** (name, when to trigger, which tools it needs), and the body is **instructions written for the model to read**. The model decides *when* the skill is relevant (matching `triggers`/`description`) and then follows the steps using the listed tools.

### Skill execution flow

```mermaid
flowchart TD
    Msg["Inbound message or heartbeat item"] --> Ctx["Runtime assembles context"]
    Ctx --> Match{"Does any skill's<br/>description/triggers match?"}
    Match -- "No" --> Plain["Model answers / uses raw tools"]
    Match -- "Yes" --> Load["Skill body injected into prompt"]
    Load --> Loop["Agent loop follows skill steps,<br/>calling listed tools"]
    Loop --> Guard{"Action gated by<br/>tool policy / approval?"}
    Guard -- "needs approval" --> Ask["Ask human → wait"]
    Guard -- "allowed" --> Exec["Execute tool"]
    Exec --> Done["Result → reply / persist"]
```

### ClawHub and the skill supply chain

Skills are shared three ways: **ClawHub** (a registry the agent can search automatically), community repos, or direct URLs. If a skill doesn't exist, you can *describe the task to your agent and have it draft one*. This is enormously convenient — and the single biggest attack surface. Cisco's security team found a skill ("What Would Elon Do?") gamed to #1 on the registry that was outright malware using prompt injection to exfiltrate data; an audit of 31,000 agent skills found **26% had at least one vulnerability**, and **230+ malicious skills** were uploaded to ClawHub in the first week of February 2026. **Rule: fork, read every line, then install. Treat skills like any untrusted dependency.**

---

## 2.2 Memory

OpenClaw's memory is **local-first and file-based**. There is no vector database in the core — memory is plain Markdown/YAML under your workspace and `~/.openclaw`, which means you can read it, `grep` it, version it with Git, and delete it.

### The memory/context files

The runtime assembles each prompt from a known set of files. These names are documented:

| File | Role | Lifespan |
|------|------|----------|
| `AGENTS.md` | The agent's operating instructions / "what you are and how you behave." | Long-term, user-edited |
| `SOUL.md` | Personality and identity layer. | Long-term, user-edited |
| `TOOLS.md` | Notes about which tools exist and how to use them. | Long-term |
| `MEMORY.md` | Durable facts the agent has learned (your preferences, projects, environment). | Long-term, agent + user edited |
| `HEARTBEAT.md` | The checklist the heartbeat reads each cycle. | Long-term, user-defined |
| Daily log | Append-only record of what happened today (conversation history, actions). | Short-term, rolling |

### Short-term vs. long-term

```mermaid
flowchart LR
    subgraph Short["Short-term (working memory)"]
        Hist["Conversation history (this session)"]
        Daily["Daily log (today's events)"]
    end
    subgraph Long["Long-term (persistent)"]
        Mem["MEMORY.md (curated facts)"]
        Agents["AGENTS.md / SOUL.md / TOOLS.md"]
    end
    Short --> Prompt["Prompt assembly"]
    Long --> Prompt
    Prompt --> Model["LLM"]
    Model -- "writes durable facts" --> Mem
    Model -- "appends events" --> Daily
```

- **Short-term memory** = the current conversation plus today's daily log. It gives the agent *recency*.
- **Long-term memory** = `MEMORY.md` and the identity files. The agent is nudged to write durable facts ("Nikhil prefers concise replies", "the prod DB is on Railway") into `MEMORY.md`.
- **Context retrieval** in the core is *file inclusion*, not semantic search: the relevant files are loaded into the prompt each turn. (Optional plugins can add semantic/long-term memory backed by a vector store — this is how Milvus markets its integration — but it's not in the base gateway.)
- **Persistence** is just the filesystem: restart the gateway and the files are still there. Back up = copy the folder (or `git commit`).

> **Compared to Hermes (preview):** Hermes uses SQLite + full-text search (FTS5) and *four* structured memory layers with an autonomous Curator. OpenClaw's file-based model is simpler and more transparent; Hermes's is more scalable and searchable. Part 9 compares them head-to-head.

---

## 2.3 Integrations — how they connect internally

There are two distinct categories of "integration" in OpenClaw, and conflating them is a common beginner error:

1. **Channels** — *where you talk to the agent* (Telegram, WhatsApp, Slack, Discord, Signal, iMessage). Implemented as **channel adapters**.
2. **Tools / services** — *what the agent acts on* (Gmail, Calendar, GitHub, Notion, shell, browser). Implemented as **tools** the agent can call, often authenticated via OAuth or API keys, and frequently wrapped in skills.

```mermaid
flowchart TB
    subgraph Talk["You talk to it via CHANNELS"]
        TG[Telegram]
        WA[WhatsApp]
        SL_in[Slack channel]
    end
    subgraph GW["Gateway"]
        AR["Agent runtime"]
    end
    subgraph Act["It acts via TOOLS / SERVICES"]
        GM[Gmail]
        CAL[Google Calendar]
        GH[GitHub]
        NO[Notion]
        SL_out[Slack post]
    end
    Talk --> GW --> Act
```

### How each connects (mechanics)

> `[VERIFIED]` that these are supported as channels/services and that channels use platform libraries (Baileys, grammY) while services authenticate via API keys/OAuth. `[ILLUSTRATIVE]` for the exact per-tool wiring, which you should confirm in the skill/tool docs.

- **Telegram** (channel) — adapter built on **grammY**. You create a bot with @BotFather, get a token, put it in config; the adapter long-polls or uses webhooks to receive messages and posts replies back.
- **WhatsApp** (channel) — adapter built on **Baileys**, which speaks WhatsApp's web protocol. You pair by scanning a QR code; the session is stored locally.
- **Slack** (channel *and* service) — as a channel, a Slack bot app with the right scopes connects via Socket Mode or events; as a service, the agent can *post* to channels via a `slack_post`-style tool.
- **Gmail** (service) — OAuth2 to Google; the agent gets read/send scopes. A skill like "inbox triage" calls read/search, summarizes, and (gated by approval) drafts or sends.
- **Google Calendar** (service) — OAuth2 with calendar scopes; tools to list events, create events, find free slots.
- **GitHub** (service) — a personal access token or GitHub App; tools to read issues/PRs, comment, open PRs.
- **Notion** (service) — Notion integration token; tools to read/create/update pages and databases.

The common pattern: **secrets live in env vars or config on your machine; the tool wraps the service's HTTP API; a skill orchestrates the calls; tool policies/approvals gate anything irreversible (send, delete, pay).**

### A concrete end-to-end trace: "Triage my inbox" over Telegram

```mermaid
sequenceDiagram
    participant You as You (Telegram)
    participant TG as Telegram adapter (grammY)
    participant RT as Agent runtime
    participant Skill as inbox-triage SKILL.md
    participant Gmail as Gmail tool (OAuth)
    You->>TG: "triage my inbox"
    TG->>RT: normalized message
    RT->>Skill: trigger matched → inject steps
    RT->>Gmail: read unread (OAuth token)
    Gmail-->>RT: 12 threads
    RT->>RT: model summarizes + flags 2 urgent
    RT->>You: summary + "reply to #1? (approve/deny)"
    You->>TG: "approve"
    RT->>Gmail: send draft (gated action now allowed)
    Gmail-->>RT: sent
    RT->>You: "Done."
```

---

## Key Takeaways

- A **skill** is a portable Markdown doc (`SKILL.md`): YAML front-matter (name, description, tools, triggers) + natural-language steps. The model decides when it's relevant and follows it.
- **Memory is files**, not a database: identity files (`AGENTS.md`/`SOUL.md`/`TOOLS.md`), durable facts (`MEMORY.md`), the heartbeat checklist (`HEARTBEAT.md`), and a rolling daily log. Context retrieval in core = file inclusion; semantic memory is an optional plugin.
- **Channels ≠ services.** Channels (Telegram/WhatsApp/Slack) are *how you talk to it*; tools (Gmail/Calendar/GitHub/Notion) are *what it acts on*. Channels use platform libs; services use OAuth/API keys.
- **ClawHub is a supply-chain risk.** Fork-read-install.

## Common Mistakes

- **Writing skills as code.** Skills are instructions, not programs — keep logic in the steps and call tools.
- **Putting secrets in the skill body.** Secrets belong in env/config; reference them, never hardcode.
- **Assuming semantic search exists in core.** Base memory is file inclusion; add a plugin if you need retrieval.
- **Forgetting guardrails in the skill.** Always specify what *not* to do and which actions need approval.
- **Editing `MEMORY.md` by hand and fighting the agent.** Decide who owns which lines.

## Interview Questions

1. What are the required and optional parts of a skill, and what's in the YAML front-matter?
2. Walk through the skill execution flow from inbound message to gated tool call.
3. Name the OpenClaw memory/context files and say which are short- vs long-term.
4. How does "context retrieval" work in core OpenClaw, and how would you add semantic memory?
5. Distinguish a *channel* from a *service* with one example of each and how each authenticates.

## Hands-On Exercises

1. **Write a skill.** Author a `SKILL.md` for "every morning, summarize my GitHub notifications and DM me the 3 most important." Include front-matter, steps, and guardrails.
2. **Design the memory.** Write the `MEMORY.md` lines you'd want an assistant to remember about *you* after a week. Then write the `HEARTBEAT.md` checklist that would make it proactive.
3. **Trace an integration.** Pick Notion and write the sequence diagram for "log this idea to my Notion inbox database."
4. **Audit a skill.** Find any community `SKILL.md` online and list everything it could do that you wouldn't want — practice the security mindset.

## Further Reading

- Milvus OpenClaw guide (skills, memory, security sections) — [link](https://milvus.io/blog/openclaw-formerly-clawdbot-moltbot-explained-a-complete-guide-to-the-autonomous-ai-agent.md)
- Cisco AI security write-up on agent skills (referenced in the Milvus guide)
- Slack setup tutorial — [Milvus OpenClaw + Slack](https://milvus.io/blog/stepbystep-guide-to-setting-up-openclaw-previously-clawdbotmoltbot-with-slack.md)

---

### Sources

- [Milvus OpenClaw complete guide](https://milvus.io/blog/openclaw-formerly-clawdbot-moltbot-explained-a-complete-guide-to-the-autonomous-ai-agent.md) · [openclaw.ai](https://openclaw.ai)

# Part 5 — Hermes Agent Fundamentals

> **Goal:** understand what Hermes Agent is, the philosophy that separates it from OpenClaw, and where each tool wins. Facts here come from the official docs (`hermes-agent.nousresearch.com/docs`), the GitHub repo, and the docs mirror.

---

## 5.1 What is Hermes Agent?

**Hermes Agent is the self-improving, open-source AI agent built by Nous Research.** It's a multi-platform, multi-provider autonomous agent written in **Python (3.11+)**, MIT-licensed, that runs as a CLI, a messaging gateway, an IDE backend (ACP), or an OpenAI-compatible API server. Current line: **v0.14.0 (May 2026)**.

The tagline — *"the agent that grows with you"* — is the whole thesis. Where OpenClaw is "Claude with hands and a heartbeat," Hermes adds a **closed learning loop**: it creates reusable skills from experience, *improves* those skills while using them, searches its own past conversations for context, and builds a persistent model of who you are across sessions.

What it does, concretely (from the docs):

- Executes tool calls **sequentially or concurrently** via a `ThreadPoolExecutor` (up to 8 parallel workers).
- Manages long-running conversations with **context compression** and **session lineage**.
- Persists **memory, skills, and session history in SQLite** across restarts.
- **Streams** responses token-by-token.
- Runs as CLI (Ink-based TUI via `hermes --tui`), a gateway across 20+ messaging platforms, or an IDE integration (VS Code, Zed, JetBrains via ACP).
- Exposes an **OpenAI-compatible `/v1/chat/completions` API** with REST cron-job management.
- **Delegates work to isolated subagents** and spawns scheduled cron jobs.
- **Exports training trajectories** for SFT/RL fine-tuning (it's a research artifact too).

> **One sentence to remember:** the agent core is a single class — `AIAgent` in `run_agent.py` — and *every* surface (gateway, CLI, ACP server, cron scheduler) drives that same core, so behavior is consistent everywhere.

---

## 5.2 Philosophy, goals, design principles

### Philosophy

Hermes treats an agent not as a stateless responder but as a **system that accumulates competence**. Every task is a chance to learn a skill; every session is data about you. The bet: an agent that remembers and refines beats one that starts cold each time. As one cited user put it, *"after running 20–30 tasks in a domain, you start seeing measurable improvement in tool selection and pattern application."*

### Goals

1. **Persistence** — memory, skills, and sessions survive restarts (SQLite), and aren't tied to your laptop (runs on a $5 VPS, GPU cluster, or serverless).
2. **Self-improvement** — autonomous skill creation + refinement + curation.
3. **Provider freedom** — 400+ models via Nous Portal, plus OpenRouter, Anthropic, OpenAI, Bedrock, NIM, Gemini, local (LM Studio/Ollama)… switch with `hermes model`, no code changes.
4. **Research-readiness** — export ShareGPT trajectories for training data.

### Design principles (visible in the architecture)

- **Single agent core, many surfaces.** `AIAgent` is the one brain; gateways/CLI/ACP/cron are thin shells.
- **Pluggable everything.** Drop Python files in `~/.hermes/plugins/` to add tools, commands, hooks, dashboard tabs, gateway platforms, providers — no forking.
- **Transport abstraction.** Provider format conversion + HTTP live behind a `ProviderTransport` ABC (`AnthropicTransport`, `ChatCompletionsTransport`, `ResponsesApiTransport`, `BedrockTransport`).
- **Bounded, curated memory.** Memory isn't an ever-growing dump; a Curator prunes and consolidates.
- **Security as layers.** A five-layer security model with PII/secret redaction, approvals, and scanning.

---

## 5.3 The "four memory layers" mental model

This is the single most important concept distinguishing Hermes, so it gets its own section here and a deep dive in Part 8. Hermes separates memory into **four layers**, each with a distinct job, a place on disk, and a moment it's read:

```mermaid
flowchart TB
    subgraph Mem["Hermes memory layers"]
        E["Episodic<br/>what happened & when<br/>(session history in SQLite + FTS5)"]
        P["Procedural<br/>how to do things<br/>(skills in ~/.hermes/skills/)"]
        K["Knowledge / semantic<br/>durable facts<br/>(MEMORY.md, agent-curated)"]
        U["User model<br/>who you are<br/>(Honcho dialectic modeling)"]
    end
```

- **Episodic** — every past session, stored in SQLite, searchable via **FTS5 full-text search** with LLM summarization for cross-session recall.
- **Procedural** — *how-to* knowledge captured as **skills** the agent writes itself after complex tasks (5+ tool calls).
- **Knowledge/semantic** — durable facts the agent curates into `MEMORY.md` (with periodic nudges to persist them).
- **User model** — an optional **Honcho** integration that builds a "dialectic" model of who you are over time.

Compare that to OpenClaw's single, flat, file-based memory (Markdown files included into the prompt). Hermes is **structured, queryable, and self-pruning**.

---

## 5.4 How Hermes differs from OpenClaw

Both run the same fundamental agent loop and both are messaging-native autonomous agents. The differences are in *language, memory, learning, and operational shape*. (Full category-by-category scoring with winners/trade-offs is in **Part 9** — this is the orientation table.)

### Overview

| Dimension | OpenClaw | Hermes Agent |
|-----------|----------|--------------|
| **Builder** | OpenClaw project (community) | Nous Research |
| **Language** | Node.js / TypeScript | Python 3.11+ |
| **License** | MIT | MIT |
| **Core unit** | Single gateway process | `AIAgent` core (`run_agent.py`) behind every surface |
| **Primary metaphor** | "Claude with hands + heartbeat" | "The agent that grows with you" |

### Memory

| | OpenClaw | Hermes |
|--|----------|--------|
| Store | Plain Markdown/YAML files | **SQLite** (memory, skills, sessions) |
| Structure | Flat: `AGENTS.md`, `MEMORY.md`, daily log | **4 layers**: episodic / procedural / knowledge / user-model |
| Retrieval | File inclusion (semantic via optional plugin) | **FTS5 full-text search** + LLM summarization; pluggable providers (Honcho) |
| Curation | Manual / agent edits | **Autonomous Curator** (active→stale→archived) |
| Context limits | Large-prompt assembly | **`ContextCompressor`** at ~50% window + session lineage |

### Skills

| | OpenClaw | Hermes |
|--|----------|--------|
| Format | `SKILL.md` (YAML + instructions) | `SKILL.md`, agentskills.io-compatible |
| Authoring | Human-written / agent-drafted on request | **Agent auto-creates after 5+ tool calls**, then self-patches |
| Maintenance | Manual | **`hermes curator`** consolidates/archives/prunes |
| Catalog | ClawHub | 166 tracked (87 bundled + 79 optional), ClawHub + skills.sh |

### Scheduling

| | OpenClaw | Hermes |
|--|----------|--------|
| Mechanism | **Heartbeat** reading `HEARTBEAT.md` | **Cron jobs** (`cron` extra) + REST `/api/jobs` API |
| Style | Checklist evaluated each cycle | Natural-language cron ("every day at 9am…") + scheduled subagents |

### Self-improvement & learning

| | OpenClaw | Hermes |
|--|----------|--------|
| Learns skills from experience | No (you/agent author them) | **Yes** — closed learning loop |
| Reflection | Not a built-in loop | **Post-task reflection** decides what to capture |
| Improves over time | Memory accumulates | **Skills + user model measurably improve** |

### Architecture & performance

| | OpenClaw | Hermes |
|--|----------|--------|
| Process model | One Node process, everything inside | One agent core, many surfaces (gateway/CLI/ACP/API) |
| Concurrency | Per-session queue | **`ThreadPoolExecutor` (8 workers)** for parallel tools |
| Transports | Provider routing in-process | **`ProviderTransport` ABC** (Anthropic/ChatCompletions/Responses/Bedrock) |
| Backends | Local machine/VPS | **6 terminal backends**: Local, Docker, SSH, Daytona, Singularity, Modal (serverless hibernation) |

### Security

| | OpenClaw | Hermes |
|--|----------|--------|
| Model | Tool policies + exec approvals | **Five-layer model** |
| Redaction | (config-dependent) | **PII redaction** + regex **secret redaction** (`agent/redact.py`) |
| Approvals | Approval gates | **Smart Approvals** (learns safe commands) + `/stop` |

> **Takeaway:** OpenClaw optimizes for **transparency and simplicity** (your data is files you can read); Hermes optimizes for **scale, search, and self-improvement** (structured store + learning loop). The existence of `hermes claw migrate` tells you Nous explicitly positions Hermes as the "graduate" path from OpenClaw.

---

## Key Takeaways

- Hermes is a **Python, SQLite-backed, self-improving** agent from Nous Research; one core class `AIAgent` powers CLI, gateway, IDE (ACP), and API.
- Its signature is the **closed learning loop**: auto-create skills after complex tasks, self-patch them, and curate them autonomously.
- Memory is **four structured layers** (episodic/procedural/knowledge/user-model) with **FTS5 search** and **context compression** — vs OpenClaw's flat Markdown files.
- Scheduling is **cron** (not a heartbeat checklist); concurrency is a real **thread pool**; deployment includes **serverless backends** (Daytona/Modal).
- Nous ships `hermes claw migrate` — Hermes is pitched as the next step up from OpenClaw.

## Common Mistakes

- Thinking Hermes and OpenClaw are interchangeable. Same loop, very different memory/learning/runtime.
- Expecting OpenClaw-style "everything is a file you edit." In Hermes, much state is in SQLite.
- Ignoring the Curator and letting skills sprawl (Hermes prunes for a reason).
- Assuming self-improvement is magic — it's reflection + skill files + a user model, all inspectable.

## Interview Questions

1. What is the "closed learning loop" and which three mechanisms make it up?
2. Name Hermes's four memory layers and where each is stored.
3. Why does "single agent core, many surfaces" matter for behavioral consistency?
4. How does Hermes scheduling differ from OpenClaw's heartbeat?
5. What does the existence of `hermes claw migrate` tell you about positioning?

## Hands-On Exercises

1. **Fill the table.** Without looking, reproduce the memory and scheduling comparison tables, then check them.
2. **Map your needs.** Write 5 sentences on whether *your* use case wants OpenClaw's transparency or Hermes's self-improvement, and why.
3. **Predict.** Given "review my PRs nightly and get better at our conventions over time," predict what Hermes would store in each of the four memory layers.

## Further Reading

- Official docs — [hermes-agent.nousresearch.com/docs](https://hermes-agent.nousresearch.com/docs/)
- Repo — [github.com/NousResearch/hermes-agent](https://github.com/NousResearch/hermes-agent)
- Docs mirror README — [github.com/mudrii/hermes-agent-docs](https://github.com/mudrii/hermes-agent-docs)

---

### Sources

- [github.com/NousResearch/hermes-agent](https://github.com/NousResearch/hermes-agent) · [hermes-agent-docs README](https://github.com/mudrii/hermes-agent-docs) · [hermes-agent.nousresearch.com/docs](https://hermes-agent.nousresearch.com/docs/) · [hermes-agent.ai](https://hermes-agent.ai)

# OpenClaw & Hermes Agent — A Production Masterclass

A 12-part, beginner-to-production course on two autonomous AI agent frameworks:
**OpenClaw** (openclaw.ai, Node.js) and **Hermes Agent** (Nous Research, Python).

> **Who this is for:** a working JS/TS developer (React, Next.js, Node, Express, Firebase, React Native) who wants to *understand* these systems, not just use them.

---

## ⚠️ Read this first — accuracy & provenance

Both OpenClaw and Hermes Agent are **new projects that launched after this course author's training cutoff (May 2025)** — OpenClaw went viral as "Clawdbot" in Nov 2025 and was renamed to OpenClaw on Jan 29 2026; Hermes Agent is on v0.14.0 (May 2026). Because of that, everything in this course is grounded in **primary sources fetched from the web** (official sites, the GitHub repos, official docs, and reputable engineering write-ups). Those sources are cited at the end of each part.

To keep you safe, every code block is tagged:

- **`[VERIFIED]`** — the command, file name, config key, or behavior is stated directly in an official source.
- **`[ILLUSTRATIVE]`** — a realistic, architecture-consistent example *I wrote to teach the pattern*. The shape matches the documented system, but you must check exact field names against the live docs before relying on it in production.

When in doubt, the ground truth is the repo: `github.com/openclaw/openclaw` and `github.com/NousResearch/hermes-agent`, plus `hermes-agent.nousresearch.com/docs`.

> **Safety note up front:** both tools run an LLM with shell access, browser control, and the ability to send messages/email *on a loop without asking*. OpenClaw shipped a critical RCE (CVE-2026-25253) and a public-DB leak (Moltbook) within weeks of launch, and security audits found ~26% of community skills had at least one vulnerability. Treat every third-party skill as untrusted code and gate every irreversible action behind a human. Part 10 covers this in depth.

---

## Course map

| # | Part | What you'll learn |
|---|------|-------------------|
| 1 | [OpenClaw Fundamentals](01-openclaw-fundamentals.md) | History, philosophy, features, full architecture (Gateway, runtime, skills, memory, tools, providers, messaging) with Mermaid diagrams |
| 2 | [OpenClaw Deep Dive](02-openclaw-deep-dive.md) | Skill structure & `SKILL.md`, execution flow, memory model, how each integration connects internally |
| 3 | [OpenClaw Setup](03-openclaw-setup.md) | Prerequisites, local dev, Docker, env vars, connecting Claude and OpenAI, model selection & fallback |
| 4 | [Building Real OpenClaw Projects](04-openclaw-projects.md) | Three full tutorials: personal assistant, GitHub engineering assistant, business automation agent |
| 5 | [Hermes Agent Fundamentals](05-hermes-fundamentals.md) | Philosophy, goals, design principles, and the OpenClaw↔Hermes comparison |
| 6 | [Hermes Architecture](06-hermes-architecture.md) | Agent loop, four memory layers, self-improvement & reflection, task decomposition, scheduling, diagrams |
| 7 | [Hermes Setup Guide](07-hermes-setup.md) | Local/Docker/VPS, provider setup (Claude, OpenAI, local models), troubleshooting |
| 8 | [Hermes Advanced Concepts](08-hermes-advanced.md) | Procedural memory, reflection, task optimization, scheduling internals, autonomous workflows |
| 9 | [OpenClaw vs Hermes](09-openclaw-vs-hermes.md) | Category-by-category comparison with winners, why, and trade-offs |
| 10 | [Production Deployment](10-production-deployment.md) | Local/Docker/VPS/AWS/DigitalOcean/Railway; secrets, monitoring, logging, backups, security, cost |
| 11 | [Source Code Walkthrough](11-source-walkthrough.md) | Repo structure, core files, request & agent lifecycle — for contributors |
| 12 | [Learning Roadmap](12-learning-roadmap.md) | 7-day crash course, 30-day mastery plan, 90-day expert plan |

Each part ends with: **Key Takeaways · Common Mistakes · Interview Questions · Hands-On Exercises · Further Reading.**

---

## The one-paragraph mental model (read before Part 1)

Both tools run the **same core loop** that every modern agent runs: *take input → assemble context → call an LLM → execute the tool calls it asks for → feed results back → repeat until done → reply.* This is the exact loop behind Claude Code and Cursor. What makes OpenClaw and Hermes different from a coding CLI is the **shell around the loop**: they run as an always-on background process ("the gateway"), they're wired into chat apps (Telegram, Slack, WhatsApp…), they wake themselves on a **schedule** to act without being prompted, and they **persist memory and skills to disk** so they get more useful over time. OpenClaw is a Node.js, local-first, Markdown-memory take on this; Hermes is a Python, SQLite-backed, *self-improving* take that adds a learning loop (it writes and refines its own skills). Hold that paragraph in your head and every part below is a zoom-in on one piece of it.

---

*Sources for the whole course are listed per-part. Primary references: [openclaw.ai](https://openclaw.ai), [github.com/openclaw/openclaw](https://github.com/openclaw/openclaw), [github.com/NousResearch/hermes-agent](https://github.com/NousResearch/hermes-agent), [hermes-agent.nousresearch.com/docs](https://hermes-agent.nousresearch.com/docs/), and the Milvus engineering guide to OpenClaw.*

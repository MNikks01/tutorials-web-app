# Part 12 — Learning Roadmap

> **Goal:** three concrete plans — a 7-day crash course, a 30-day mastery plan, and a 90-day expert track. Each day/block lists **Topics · Exercises · Project · Reading**. Pick the plan that fits your time; they nest (the 30-day contains the 7-day; the 90-day contains the 30-day).
>
> **Throughout: use a throwaway VM/VPS, read-only tools first, and gate every irreversible action.** Safety is part of the curriculum, not an afterthought.

---

## 7-Day Crash Course

*Outcome: both agents running locally, a working personal assistant on one of them, and a clear mental model of the loop.*

### Day 1 — The mental model
- **Topics:** the universal agent loop; "one process" (OpenClaw) vs "one core, many surfaces" (Hermes). Read Part 1 §1.5 and the index's one-paragraph model.
- **Exercise:** draw both architecture diagrams from memory.
- **Project:** none.
- **Reading:** Part 1; Milvus OpenClaw guide intro.

### Day 2 — OpenClaw up and running
- **Topics:** install, `onboard`, dashboard, foreground gateway, config.
- **Exercise:** stand up OpenClaw on a VM; chat via dashboard; run it in the foreground and read the logs.
- **Project:** wire up one channel (Telegram bot).
- **Reading:** Part 3.

### Day 3 — OpenClaw skills & memory
- **Topics:** `SKILL.md`, memory files, heartbeat.
- **Exercise:** write a read-only `daily-brief` skill + a `HEARTBEAT.md`.
- **Project:** start **Personal Assistant** (Part 4, Project 1) — read-only first.
- **Reading:** Part 2.

### Day 4 — Finish the personal assistant
- **Topics:** approvals, draft-not-send, guardrails.
- **Exercise:** add inbox-triage that *only drafts*; verify it can't send.
- **Project:** complete Project 1; test the morning heartbeat.
- **Reading:** Part 4 (Project 1 + cross-project patterns).

### Day 5 — Hermes up and running
- **Topics:** `hermes setup`, `doctor`, `model`, `tools`; SQLite memory; `hermes claw migrate`.
- **Exercise:** install Hermes; smoke test; migrate your OpenClaw settings; disable all but read-only tools.
- **Project:** none (exploration).
- **Reading:** Part 5, Part 7.

### Day 6 — Hermes's superpower: self-improvement
- **Topics:** four memory layers, reflection, skill creation, Curator.
- **Exercise:** run a ≥5-tool-call task; inspect the generated `~/.hermes/skills/` file; run `hermes curator`.
- **Project:** schedule one daily cron brief.
- **Reading:** Part 6, Part 8.

### Day 7 — Compare & decide
- **Topics:** the nine comparison categories.
- **Exercise:** score both for your use case (Part 9 exercise 1); write your decision.
- **Project:** capstone write-up: "Which I'd use for X and why," with diagrams.
- **Reading:** Part 9.

---

## 30-Day Mastery Plan

*Outcome: all three OpenClaw projects built, Hermes self-improvement understood hands-on, a hardened deployment, and your first source-level exploration. Builds on the 7-day course (Week 1 ≈ the crash course, slower).*

### Week 1 — Foundations (Days 1–7)
- Do the **7-Day Crash Course**, but spend the extra time reading source and writing notes.
- **Project:** Personal Assistant (OpenClaw) + one Hermes cron brief.
- **Milestone:** can draw both architectures and explain the loop unprompted.

### Week 2 — OpenClaw depth (Days 8–14)
- **Topics:** GitHub assistant + business automation; channel internals; provider fallback; local models.
- **Exercises:** build **Project 2 (GitHub assistant)** and **Project 3 (business automation)** from Part 4; add a fallback chain (Claude→GPT→local); audit a real ClawHub skill line-by-line.
- **Project:** all three OpenClaw projects working with approvals + anomaly guardrails.
- **Reading:** Parts 2–4; Cisco skill-security write-up.
- **Milestone:** a multi-skill OpenClaw agent you'd trust on a VM.

### Week 3 — Hermes depth (Days 15–21)
- **Topics:** procedural memory, reflection, task optimization, cron internals, subagents, context compression, profiles.
- **Exercises:** force several skills to be born; change a dependency and watch self-patch; run the Curator on overlapping skills and read its report; set up a profile; build a multi-source scheduled "living research" workflow with subagents.
- **Project:** a self-improving Hermes research/ops agent that delivers a weekly brief.
- **Reading:** Parts 5, 6, 8; Hermes developer-guide.
- **Milestone:** can explain how a skill is learned, improved, and curated — with file paths.

### Week 4 — Production & deployment (Days 22–30)
- **Topics:** Docker, VPS hardening, secrets, monitoring, logging, backups, cost, security defense-in-depth.
- **Exercises:** dockerize both (persist state volumes); harden a VPS (Part 10 exercise 1); set provider spend limits + a watchdog; do a backup/restore drill; red-team your control plane.
- **Project:** deploy one agent to a hardened VPS under systemd, localhost-bound, behind an SSH tunnel, with backups and spend alerts.
- **Reading:** Part 10; Hermes `security.md`; CVE-2026-25253 write-up.
- **Milestone:** a deployment you could defend in a security review.

---

## 90-Day Expert Plan

*Outcome: contributor-level understanding, a merged PR (or serious attempt), a production multi-agent system, and the ability to teach this. Builds on the 30-day plan (Month 1 ≈ the mastery plan).*

### Month 1 — Mastery (Days 1–30)
- Complete the **30-Day Mastery Plan**.
- **Deliverable:** three OpenClaw projects + a self-improving Hermes agent + one hardened deployment.

### Month 2 — Source mastery & contribution (Days 31–60)

**Days 31–40 — Read the code.**
- **Topics:** the read-any-agent-repo method; Hermes `run_agent.py`, transports, `ContextCompressor`, SQLite/FTS5, `redact.py`; OpenClaw gateway subsystems.
- **Exercises:** clone both; verify/correct Part 11's structures; trace one message end-to-end with a debugger in each.
- **Reading:** Part 11; Hermes `developer-guide/` in full.

**Days 41–50 — Extend.**
- **Topics:** adding tools/providers/skills (Hermes); channel adapters (OpenClaw); plugins, MCP, ACP.
- **Exercises:** implement a Hermes tool and a provider transport; write an OpenClaw channel adapter (or a serious skill); add a Hermes plugin with a lifecycle hook.
- **Project:** a non-trivial extension you actually use.

**Days 51–60 — Contribute.**
- **Topics:** contribution process, tests, security review.
- **Exercises:** pick a "good first issue" in either repo; write tests; open a PR; respond to review. If no PR lands, write a detailed design doc for one.
- **Reading:** `contributing.md`; recent PRs/issues.
- **Milestone:** a merged PR or a high-quality submitted one.

### Month 3 — Production multi-agent systems (Days 61–90)

**Days 61–70 — Multi-agent & orchestration.**
- **Topics:** subagent decomposition, parallel workstreams, Hermes profiles for separate roles, OpenClaw multi-agent routing (isolated sessions per agent/workspace/sender).
- **Exercises:** design a 3-agent system (e.g. researcher + writer + reviewer) with isolated contexts; measure where parallelism helps.
- **Project:** a multi-agent pipeline that produces a real recurring deliverable.

**Days 71–80 — Reliability & scale.**
- **Topics:** failover, credential pools, serverless backends (Daytona/Modal), API server, observability.
- **Exercises:** add provider failover + credential rotation; deploy a Hermes serverless backend; instrument metrics (spend, tool calls, error rate, approvals); load-test the API server.
- **Project:** an SLA-conscious deployment with monitoring dashboards and alerts.

**Days 81–90 — Capstone & teach.**
- **Topics:** synthesis; security posture; cost model; trade-offs.
- **Exercises:** full security review of your system; cost model with optimization; write a runbook.
- **Project:** **capstone** — a production multi-agent system (your choice of OpenClaw/Hermes/both) with: hardened deployment, monitoring, backups, approvals, audited skills, and a documented architecture. Then **teach it**: write a blog post or give a talk explaining the architecture and your decisions.
- **Milestone:** you can design, deploy, secure, and explain an agent system end-to-end.

---

## Progress tracker

```mermaid
flowchart LR
    D7["7 days:<br/>running + 1 project + mental model"] --> D30["30 days:<br/>all projects + self-improvement + hardened deploy"]
    D30 --> D90["90 days:<br/>contributor + multi-agent prod + can teach it"]
```

| Checkpoint | You can… |
|------------|----------|
| Day 7 | Run both, explain the loop, build a basic assistant |
| Day 30 | Build all three projects, use Hermes self-improvement, deploy safely |
| Day 60 | Read the source, extend it, contribute a PR |
| Day 90 | Design + deploy + secure a multi-agent production system, and teach it |

---

## Key Takeaways

- The plans **nest**: 7-day ⊂ 30-day ⊂ 90-day. Start where your time allows.
- Every block has a **project** — you learn agents by building and deploying them, not by reading.
- **Safety is woven in:** throwaway VM, read-only first, approvals, audited skills, hardened deploy — from Day 2.
- The 90-day track ends at **contributor + production + teaching**, the real definition of "expert."

## Common Mistakes

- Skipping the projects and only reading. The whole point is hands-on.
- Granting write/send tools before you've built approval gates.
- Deploying to a public URL during practice (still the RCE risk).
- Trying to contribute before tracing one request end-to-end.

## Interview Questions

1. What's the minimum viable understanding after 7 days, and how would you demonstrate it?
2. Sequence the four 30-day milestones and why that order.
3. What makes a good *first* contribution, and how do you prepare for it?
4. What's in a production-ready multi-agent capstone?
5. Why does "teach it" belong in an expert plan?

## Hands-On Exercises

1. **Commit to a plan** and put the checkpoints in your calendar.
2. **Keep a learning log** (a Markdown file or a Git repo) — each day: what you built, what broke, what you learned.
3. **Build in public** (optional): share your capstone write-up; teaching cements mastery.

## Further Reading

- Hermes `getting-started/learning-path.md` — [docs](https://hermes-agent.nousresearch.com/docs/)
- All prior parts of this course (1–11)
- The two repos' issues/discussions for current "good first issues"

---

### Sources

- [hermes-agent.nousresearch.com/docs (learning-path)](https://hermes-agent.nousresearch.com/docs/) · [github.com/NousResearch/hermes-agent](https://github.com/NousResearch/hermes-agent) · [github.com/openclaw/openclaw](https://github.com/openclaw/openclaw)

# Part 8 — Hermes Advanced Concepts

> **Goal:** go deep on the four things that make Hermes "self-improving": procedural memory, reflection, task optimization, and scheduling — plus how long-running autonomous agents actually behave.

---

## 8.1 Procedural memory — how skills are learned

**Procedural memory** is a term from cognitive science: it's *memory of how to do things* (riding a bike), as opposed to **declarative/semantic memory** (facts) and **episodic memory** (events). Hermes implements all three, but procedural memory is the one it *grows on its own* — and that's the headline feature.

### The lifecycle of a learned skill

```mermaid
flowchart TB
    Do["Agent performs a task<br/>(sequence of tool calls)"] --> Check{"Reflection check<br/>after the task"}
    Check -->|"5+ tool calls<br/>OR error recovery<br/>OR user correction<br/>OR non-obvious workflow"| Distill["Distill into SKILL.md"]
    Check -->|"trivial / one-shot"| Drop["Don't capture"]
    Distill --> Store["Write to ~/.hermes/skills/<name>/SKILL.md"]
    Store --> Recall["Next similar task: skill matched & loaded into context"]
    Recall --> Use["Execute the skill's steps directly"]
    Use --> Eval{"Did it still work?"}
    Eval -->|"outdated/incomplete/wrong"| Patch["Patch SKILL.md in place"]
    Eval -->|"fine"| Done["Leave it"]
    Patch --> Recall
```

**What actually happens, step by step:**

1. The agent completes a task that involved a real sequence of work.
2. **Reflection** runs and asks: *was this worth saving?* The documented triggers are **5+ tool calls, recovery from an error, a user correction, or a non-obvious workflow that worked.** Trivial one-shots are not captured (that would pollute the skill library).
3. If captured, the agent **distills** the approach into a `SKILL.md` — name, when to use, the steps, gotchas — and writes it to `~/.hermes/skills/`.
4. On the **next similar task**, the skill is matched and loaded, so the agent executes the known-good procedure directly instead of re-deriving it.
5. If reality has drifted (an API changed, a step was incomplete), the agent **patches the skill in place** — this is the "improves during use" property.

This is genuinely different from OpenClaw, where skills are authored by humans (or drafted by the agent only when you ask). In Hermes, **the library grows from doing the work.**

> **Mental model for a JS dev:** think of it like memoization for *workflows*. The first time you solve a problem you pay full cost (many tool calls, some dead ends). Hermes caches the *procedure*, not just the answer, and invalidates/refreshes the cache (patches the skill) when it stops working.

---

## 8.2 Reflection — how the system improves itself

Reflection is the **decision layer** that turns raw experience into stored competence. It's not a vague "the model thinks about itself" — it's a concrete post-task check with explicit triggers and outputs:

```mermaid
flowchart LR
    subgraph Reflection["Post-task reflection"]
        Q1["What approach did I use?"]
        Q2["Can it be reused?"]
        Q3["What went wrong / got corrected?"]
    end
    Reflection --> A1["→ new procedural skill"]
    Reflection --> A2["→ patch an existing skill"]
    Reflection --> A3["→ durable fact to MEMORY.md (knowledge layer)"]
    Reflection --> A4["→ signal to the user model (Honcho)"]
```

Reflection feeds *all four* memory layers, not just skills:
- A reusable procedure → **procedural** (skill).
- A durable fact about your world ("prod is on Railway") → **knowledge** (`MEMORY.md`).
- The whole session → **episodic** (always persisted, FTS5-searchable).
- A preference signal ("you like terse summaries") → **user model**.

The measurable claim from the field: *"after running 20–30 tasks in a domain, you start seeing measurable improvement in tool selection and pattern application."* That improvement is reflection compounding across sessions.

---

## 8.3 Task optimization — how workflows evolve over time

Three mechanisms make Hermes's workflows get *better*, not just *remembered*:

1. **Skill self-patching (intra-skill optimization).** A skill that fails or proves incomplete is edited the moment it's used, so the stored procedure converges toward the correct one.
2. **The Curator (inter-skill optimization).** Over many skills, drift and duplication accumulate. `hermes curator` is a background pass that:
   - tracks **views / uses / patches** per skill,
   - moves long-unused skills **active → stale → archived**,
   - proposes **consolidations** when skills overlap,
   - **protects pinned** skills you don't want touched,
   - (v0.13.0+) supports **archive / prune / list-archived** and synchronous manual runs.
3. **Context compression + session lineage (conversation optimization).** Long workflows don't blow the context window; `ContextCompressor` summarizes the middle, protects recent turns, and `parent_session_id` chains keep lineage.

```mermaid
flowchart TB
    subgraph Micro["Per-skill (micro)"]
        SP["Self-patch on failure"]
    end
    subgraph Macro["Across skills (macro)"]
        CUR["Curator: dedupe, archive stale,<br/>consolidate, protect pinned"]
    end
    subgraph Conv["Within a conversation"]
        CC["ContextCompressor + lineage"]
    end
    SP --> Quality["Library quality rises over time"]
    CUR --> Quality
    CC --> Endurance["Long tasks stay coherent"]
```

**Why the Curator is the unsung hero:** a self-writing skill library would otherwise rot — dozens of near-duplicate skills, stale instructions, conflicting advice. The Curator is the garbage collector + librarian that keeps procedural memory *bounded and curated* (Hermes's stated design principle) instead of an ever-growing dump.

---

## 8.4 Scheduling — how recurring tasks work

Hermes scheduling is a first-class **cron subsystem** (`cron` extra), not a heartbeat checklist. Three ways to drive it:

- **Natural language** — "every day at 9am, sweep these repos and send me a digest."
- **Cron expressions** — standard `* * * * *` syntax.
- **REST API** — `/api/jobs` for programmatic job management (part of the OpenAI-compatible API server).

```mermaid
sequenceDiagram
    participant U as You / API
    participant Sched as Cron scheduler
    participant Core as AIAgent (often a subagent)
    participant Tools
    participant Chan as Delivery channel
    U->>Sched: "every weekday 8am: morning brief"
    Note over Sched: job persisted
    Sched->>Core: fire at 08:00 (spawn run)
    Core->>Tools: gather (email, calendar, repos…)
    Tools-->>Core: data
    Core->>Core: compose brief
    Core->>Chan: deliver to Telegram/Slack/email
```

Jobs typically **spawn a fresh agent run** (frequently an isolated subagent) so a scheduled task doesn't interfere with your live conversation. Cron delivery is integrated into the gateway, so a job's output lands in whatever channel you choose.

### Heartbeat vs. cron — the philosophical difference

| | OpenClaw heartbeat | Hermes cron |
|--|--------------------|-------------|
| Trigger | Fixed timer wakes agent; it reads a checklist and decides | Specific jobs fire at specific times |
| Granularity | One checklist, evaluated each cycle | Many independent jobs |
| Mental model | "Wake up and look around" | "Do this specific thing at this specific time" |
| Best for | Ambient watchfulness (VIP email, imminent events) | Deterministic recurring deliverables (reports, sweeps) |

You can emulate one with the other, but the defaults reveal the philosophies: OpenClaw is **ambient/reactive**, Hermes is **task/deterministic**.

---

## 8.5 Autonomous workflows — how long-running agents operate

Putting it together, here's how a Hermes agent runs a genuinely long-lived, autonomous workflow (e.g. "maintain a living literature review and brief me weekly"):

```mermaid
flowchart TB
    Cron["Weekly cron job"] --> Spawn["Spawn orchestrator run"]
    Spawn --> Recall["Episodic recall (FTS5): what did we cover before?"]
    Recall --> Plan["Decompose: which sources to check"]
    Plan --> Sub1["Subagent: scan source A"]
    Plan --> Sub2["Subagent: scan source B"]
    Plan --> Sub3["Subagent: scan source C"]
    Sub1 & Sub2 & Sub3 --> Merge["Merge findings"]
    Merge --> Skill{"Reflection: reusable procedure?"}
    Skill -->|yes| NewSkill["Save/patch a 'lit-review-sweep' skill"]
    Merge --> Mem["Update MEMORY.md with new claims"]
    Merge --> Brief["Compose weekly brief"]
    Brief --> Deliver["Send to channel"]
    NewSkill --> Curator2["Curator keeps the library clean"]
```

The properties that make this *sustainable* over weeks:

- **Persistence** — SQLite means nothing is lost across restarts; the agent isn't tied to your laptop being on.
- **Bounded memory** — compression + Curator stop unbounded growth.
- **Isolation** — subagents keep parallel work from polluting the main thread.
- **Recoverability** — checkpoints/rollback and git-worktree isolation (documented features) let long tasks recover from mistakes.
- **Safety** — Smart Approvals (learns which commands are safe), PII/secret redaction, and `/stop` keep an always-on agent from doing damage.

> **The honest caveat (from the official site itself):** *"Self-hosting is powerful. It's also work."* A long-running autonomous agent means a VPS, API keys, model routing, security, and upkeep. The self-improvement loop reduces *cognitive* maintenance (it learns your workflows) but not *operational* maintenance.

---

## Key Takeaways

- **Procedural memory** = self-written, self-patched `SKILL.md` files in `~/.hermes/skills/`; it grows from doing the work. (Memoization for workflows.)
- **Reflection** is a concrete post-task check (triggers: 5+ tool calls, error recovery, correction, non-obvious win) that feeds *all four* memory layers.
- **Task optimization** happens at three scales: per-skill self-patching, cross-skill curation, and within-conversation compression.
- **Scheduling** is real cron (NL / cron expr / REST `/api/jobs`), usually spawning subagents — deterministic, vs OpenClaw's ambient heartbeat.
- **Long-running autonomy** is sustainable because of persistence (SQLite), bounded memory (compression + Curator), isolation (subagents), recoverability (checkpoints), and safety (approvals + redaction + `/stop`).

## Common Mistakes

- Believing every task becomes a skill — reflection gates it.
- Letting the skill library rot by not running/trusting the Curator.
- Using the heartbeat mental model for Hermes cron (they're different defaults for different jobs).
- Running long autonomous workflows without approvals/redaction/`/stop` — the operational risk scales with uptime.
- Assuming self-improvement removes ops burden. It removes *teaching* burden, not *infra* burden.

## Interview Questions

1. Define procedural vs. episodic vs. semantic memory and where Hermes stores each.
2. List reflection's triggers and the four destinations its outputs can go to.
3. Explain the three scales of task optimization and which component owns each.
4. Contrast heartbeat and cron philosophically, with a good use case for each.
5. What five properties make a multi-week autonomous Hermes workflow sustainable?

## Hands-On Exercises

1. **Force a skill to be born.** Run a ≥5-tool-call task, then inspect `~/.hermes/skills/` and read the generated `SKILL.md`.
2. **Watch it improve.** Change something the skill depends on, re-run, and observe the self-patch.
3. **Curate.** Create several overlapping skills, run `hermes curator`, and read its report (consolidations/archives).
4. **Schedule.** Set a daily NL cron job that delivers a brief to a channel; verify it spawns its own run.
5. **Stress autonomy.** Design a week-long workflow and write the approval gates + redaction settings you'd require before enabling it.

## Further Reading

- Curator, memory, cron, delegation, checkpoints feature docs — [docs](https://hermes-agent.nousresearch.com/docs/)
- `developer-guide/cron-internals.md`, `context-compression-and-caching.md`, `session-storage.md`

---

### Sources

- [hermes-agent-docs README](https://github.com/mudrii/hermes-agent-docs) · [hermes-agent.nousresearch.com/docs](https://hermes-agent.nousresearch.com/docs/) · [hermes-agent.ai](https://hermes-agent.ai)

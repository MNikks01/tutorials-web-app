# Claude Mastery — The Complete Practical Learning Resource

> A from-zero-to-production curriculum for working with Claude: Claude Code (CLI), the Claude Desktop app, the Claude API/Agent SDK, MCP, skills, commands, agents, hooks, memory, caching, and real project blueprints. Everything here is meant to be **read, copied, and adapted** — not just read once.

If you're new here, start with [Quick Start](#1-quick-start) below. If you already know what you're looking for, jump to the [Full Index](#5-full-index).

---

## Table of Contents

1. [Quick Start](#1-quick-start)
2. [How This Repo Is Organized (and Why)](#2-how-this-repo-is-organized-and-why)
3. [Learning Path](#3-learning-path)
4. [Masterclasses](#4-masterclasses)
5. [Full Index](#5-full-index)
6. [Reference Manual & Original Docs](#6-reference-manual--original-docs)
7. [Examples](#7-examples)
8. [Audit Report & Roadmap](#8-audit-report--roadmap)
9. [Conventions Used Throughout](#9-conventions-used-throughout)

---

## 1. Quick Start

| You are... | Start here |
|---|---|
| Brand new to Claude Code | [BEGINNER_GUIDE.md](BEGINNER_GUIDE.md) → then [LEARNING_PATH.md](LEARNING_PATH.md) Week 1 |
| Comfortable with Claude Code, want CLAUDE.md / skills / commands | [INTERMEDIATE_GUIDE.md](INTERMEDIATE_GUIDE.md) |
| Building agents, MCP servers, or multi-step workflows | [ADVANCED_GUIDE.md](ADVANCED_GUIDE.md) |
| Designing production multi-agent systems, memory, caching strategy | [EXPERT_GUIDE.md](EXPERT_GUIDE.md) |
| Looking for a specific topic (MCP, hooks, memory, etc.) | [Masterclasses](#4-masterclasses) below |
| Want to see it all wired together in a real project | [REAL_WORLD_PROJECTS.md](REAL_WORLD_PROJECTS.md) |
| Want the original single-file reference manual | [CLAUDE_MASTERY.md](CLAUDE_MASTERY.md) |

---

## 2. How This Repo Is Organized (and Why)

```
claude mastery/
├── README.md                      ← you are here: master index
├── AUDIT_REPORT.md                ← what existed, what was missing, what changed
├── LEARNING_PATH.md                ← 4-week structured progression
├── BEGINNER_GUIDE.md               ← Level 1
├── INTERMEDIATE_GUIDE.md           ← Level 2
├── ADVANCED_GUIDE.md               ← Level 3
├── EXPERT_GUIDE.md                 ← Level 4
│
├── *_MASTERCLASS.md                ← deep-dive references on one topic each
│   ├── MCP_MASTERCLASS.md
│   ├── CLAUDE_MD_MASTERCLASS.md
│   ├── CONTEXT_ENGINEERING.md
│   ├── MEMORY_SYSTEMS.md
│   ├── AGENTS_MASTERCLASS.md
│   ├── SKILLS_MASTERCLASS.md
│   ├── COMMANDS_MASTERCLASS.md
│   ├── HOOKS_MASTERCLASS.md
│   ├── CACHING_MASTERCLASS.md
│   ├── ARTIFACTS_MASTERCLASS.md
│   ├── CONNECTORS_MASTERCLASS.md
│   ├── PRODUCTION_PATTERNS.md
│   └── REAL_WORLD_PROJECTS.md
│
├── CLAUDE_MASTERY.md               ← original single-file manual (kept for continuity)
├── CLAUDE.md                        ← THIS repo's own root CLAUDE.md (a worked example)
│
├── docs/                            ← original split-by-section reference manual
│   ├── README.md                   ← index for docs/01–13 + appendix
│   ├── 01-architecture.md … 13-recommendations.md
│   ├── appendix-cheatsheet.md
│   └── *_MASTERCLASS.md            ← extended versions of 4 masterclasses (see note below)
│
├── examples/
│   ├── agent/                      ← runnable TypeScript reference agent
│   └── projects/
│       └── mern-app/               ← full scaffolded MERN app (Phase 7)
│
├── .claude/                         ← skills, commands, agents, hooks, memory (Phase 6)
│   ├── skills/                     ← 13 SKILL.md files
│   ├── commands/                   ← 14 slash command files
│   ├── agents/                     ← 8 sub-agent configs
│   ├── hooks/                      ← 8 hook scripts
│   ├── memory/                     ← decisions.md, gotchas.md, runs.jsonl (worked example)
│   └── settings.json               ← hook registration
│
├── mcp-servers/                     ← runnable MCP server example + integration map
│   └── custom-api-mcp/             ← full TypeScript MCP server (stdio, Zod-validated tools)
│
└── artifacts/                       ← templates + examples of durable docs (PRDs, runbooks, etc.)
    ├── README.md                    ← index of templates + worked examples
    └── templates/                   ← prd/architecture/runbook/postmortem templates
```

### Why each top-level piece exists

- **Top-level `*_GUIDE.md` (Beginner → Expert):** a *linear* path. Each guide assumes the previous one. This is for someone working through the material once, end to end.
- **Top-level `*_MASTERCLASS.md`:** a *reference* shelf. Each is self-contained and assumes you might arrive from a search or a cross-link, not from reading start to finish. Use these when you have a specific question ("how does prompt caching work?") rather than when learning generally.
- **`LEARNING_PATH.md`:** ties the guides and masterclasses together into a week-by-week plan with exercises and checkpoints — the recommended "syllabus" view.
- **`CLAUDE_MASTERY.md` + `docs/`:** the original reference manual that existed before this expansion. Kept because it's a good single-file version of the architecture/mental-model material (Sections 1–4 especially) and is still linked from elsewhere. New material lives at the top level rather than being squeezed into `docs/`'s numbering.
- **`CLAUDE.md` (repo root):** this repository *also* has its own CLAUDE.md, because a repo about Claude Code should demonstrate good CLAUDE.md practice on itself. See [Section 2 below](#root-claudemd) and [CLAUDE_MD_MASTERCLASS.md](CLAUDE_MD_MASTERCLASS.md).
- **`.claude/`:** the actual skills/commands/agents/hooks described in the masterclasses, as runnable files — not just code blocks in docs. All 13 skills, 14 commands, 8 agents, and 8 hooks (+ `settings.json`) are materialized here. `.claude/memory/` is a worked example of MEMORY_SYSTEMS.md's `decisions.md` / `gotchas.md` / `runs.jsonl` pattern, applied to this repo's own build history.
- **`mcp-servers/`:** a runnable MCP server (`custom-api-mcp/`) following MCP_MASTERCLASS.md §8, plus a map of how to build the other 10 integrations from the same template.
- **`examples/agent/`:** a working TypeScript implementation referenced throughout AGENTS_MASTERCLASS.md, MEMORY_SYSTEMS.md, and CACHING_MASTERCLASS.md — concepts you can actually run.
- **`examples/projects/mern-app/`:** a full scaffolded project from REAL_WORLD_PROJECTS.md §2 — runnable client/server, shared types, project-scoped `.claude/` (skills, commands, hooks, memory), and artifacts (PRD, architecture note) for a real feature (profile editing).
- **`artifacts/`:** the four templates from ARTIFACTS_MASTERCLASS.md §6 (`templates/`) as real files you can copy, plus an index (`README.md`) pointing to this repo's own filled-in PRD/architecture worked examples in `examples/projects/mern-app/artifacts/`.

### A note on `docs/*_MASTERCLASS.md`

During this expansion, two parallel passes produced masterclass content for Agents/Skills/Commands/Hooks: a more concise set at the top level (linked throughout this README and cross-referenced by the other masterclasses) and a longer, independently-written set inside `docs/`. Rather than discard either, **both are kept**:

- Top-level versions (`AGENTS_MASTERCLASS.md`, etc.) are the **canonical, cross-linked** versions — start here.
- `docs/AGENTS_MASTERCLASS.md`, `docs/SKILLS_MASTERCLASS.md`, `docs/COMMANDS_MASTERCLASS.md`, `docs/HOOKS_MASTERCLASS.md` are **extended supplementary material** with additional worked examples (e.g., a larger agent gallery, circuit-breaker/checkpoint patterns). Treat them as "if you want even more depth on this topic, there's a second pass here."

This is flagged as a consolidation opportunity in [AUDIT_REPORT.md](AUDIT_REPORT.md) — a future pass should merge the unique material from `docs/` into the top-level versions and retire the duplicates.

---

## 3. Learning Path

[LEARNING_PATH.md](LEARNING_PATH.md) is the master syllabus: a 4-week plan (Beginner / Intermediate / Advanced / Expert weeks), each with reading, exercises, and a checkpoint. It links out to:

| Week | Guide | Focus |
|---|---|---|
| 1 | [BEGINNER_GUIDE.md](BEGINNER_GUIDE.md) | What Claude Code is, basic workflows, first CLAUDE.md |
| 2 | [INTERMEDIATE_GUIDE.md](INTERMEDIATE_GUIDE.md) | Project structure, skills, commands, context management |
| 3 | [ADVANCED_GUIDE.md](ADVANCED_GUIDE.md) | MCP, agents, hooks, multi-file workflows |
| 4 | [EXPERT_GUIDE.md](EXPERT_GUIDE.md) | Multi-agent systems, memory, caching, production patterns |

---

## 4. Masterclasses

Each masterclass is self-contained and includes a table of contents, diagrams, code, and exercises. Suggested reading order (also the cross-link chain each doc's header/footer follows):

```mermaid
flowchart LR
    CLAUDEMD[CLAUDE_MD_MASTERCLASS] --> MCP[MCP_MASTERCLASS]
    MCP --> CTX[CONTEXT_ENGINEERING]
    CTX --> MEM[MEMORY_SYSTEMS]
    MEM --> AGENTS[AGENTS_MASTERCLASS]
    AGENTS --> SKILLS[SKILLS_MASTERCLASS]
    SKILLS --> CMDS[COMMANDS_MASTERCLASS]
    CMDS --> HOOKS[HOOKS_MASTERCLASS]
    HOOKS --> CACHE[CACHING_MASTERCLASS]
    CACHE --> ART[ARTIFACTS_MASTERCLASS]
    ART --> CONN[CONNECTORS_MASTERCLASS]
    CONN --> PROD[PRODUCTION_PATTERNS]
    PROD --> REAL[REAL_WORLD_PROJECTS]
```

| Masterclass | Covers |
|---|---|
| [CLAUDE_MD_MASTERCLASS.md](CLAUDE_MD_MASTERCLASS.md) | What CLAUDE.md is, scope/inheritance/merging across a monorepo, anti-patterns, production examples per layer (frontend/backend/mobile/infra/etc.) |
| [MCP_MASTERCLASS.md](MCP_MASTERCLASS.md) | MCP architecture (host/client/server), resources/tools/prompts, transports, security, integration examples |
| [CONTEXT_ENGINEERING.md](CONTEXT_ENGINEERING.md) | Context windows, compression, retrieval, caching, large-repo strategies |
| [MEMORY_SYSTEMS.md](MEMORY_SYSTEMS.md) | Memory taxonomy, project/agent/shared/external memory, the Memory Tool, building memory from scratch |
| [AGENTS_MASTERCLASS.md](AGENTS_MASTERCLASS.md) | Agent loop, single vs multi-agent, orchestration, 8 production agent examples |
| [SKILLS_MASTERCLASS.md](SKILLS_MASTERCLASS.md) | What skills are, anatomy, activation, the 13 example skills |
| [COMMANDS_MASTERCLASS.md](COMMANDS_MASTERCLASS.md) | Slash commands, arguments, the 14 example commands |
| [HOOKS_MASTERCLASS.md](HOOKS_MASTERCLASS.md) | Hook types, configuration, contract, 8 hook examples |
| [CACHING_MASTERCLASS.md](CACHING_MASTERCLASS.md) | Prompt/response/artifact/vector caching, cost & latency playbooks |
| [ARTIFACTS_MASTERCLASS.md](ARTIFACTS_MASTERCLASS.md) | Artifact lifecycle, versioning, templates (PRD, architecture, runbook, postmortem) |
| [CONNECTORS_MASTERCLASS.md](CONNECTORS_MASTERCLASS.md) | Connectors vs MCP vs APIs vs tools vs agents, decision framework |
| [PRODUCTION_PATTERNS.md](PRODUCTION_PATTERNS.md) | Reliability, observability, cost management, evals, deployment, incident response |
| [REAL_WORLD_PROJECTS.md](REAL_WORLD_PROJECTS.md) | 7 end-to-end project blueprints applying everything above |

---

## 5. Full Index

| File | Type | One-line description |
|---|---|---|
| [AUDIT_REPORT.md](AUDIT_REPORT.md) | Meta | Audit of the original repo: existing/missing/weak/duplicate/incorrect content |
| [LEARNING_PATH.md](LEARNING_PATH.md) | Guide | 4-week syllabus tying everything together |
| [BEGINNER_GUIDE.md](BEGINNER_GUIDE.md) | Guide | Level 1: fundamentals |
| [INTERMEDIATE_GUIDE.md](INTERMEDIATE_GUIDE.md) | Guide | Level 2: project structure, skills, commands |
| [ADVANCED_GUIDE.md](ADVANCED_GUIDE.md) | Guide | Level 3: MCP, agents, hooks |
| [EXPERT_GUIDE.md](EXPERT_GUIDE.md) | Guide | Level 4: multi-agent, memory, caching, production |
| [CLAUDE_MD_MASTERCLASS.md](CLAUDE_MD_MASTERCLASS.md) | Masterclass | CLAUDE.md deep dive |
| [MCP_MASTERCLASS.md](MCP_MASTERCLASS.md) | Masterclass | MCP deep dive |
| [CONTEXT_ENGINEERING.md](CONTEXT_ENGINEERING.md) | Masterclass | Context management |
| [MEMORY_SYSTEMS.md](MEMORY_SYSTEMS.md) | Masterclass | Memory architectures |
| [AGENTS_MASTERCLASS.md](AGENTS_MASTERCLASS.md) | Masterclass | Agent design & examples |
| [SKILLS_MASTERCLASS.md](SKILLS_MASTERCLASS.md) | Masterclass | Skills deep dive |
| [COMMANDS_MASTERCLASS.md](COMMANDS_MASTERCLASS.md) | Masterclass | Slash commands |
| [HOOKS_MASTERCLASS.md](HOOKS_MASTERCLASS.md) | Masterclass | Hooks deep dive |
| [CACHING_MASTERCLASS.md](CACHING_MASTERCLASS.md) | Masterclass | Caching strategies |
| [ARTIFACTS_MASTERCLASS.md](ARTIFACTS_MASTERCLASS.md) | Masterclass | Artifact lifecycle & templates |
| [CONNECTORS_MASTERCLASS.md](CONNECTORS_MASTERCLASS.md) | Masterclass | Connectors vs MCP vs tools vs agents |
| [PRODUCTION_PATTERNS.md](PRODUCTION_PATTERNS.md) | Masterclass | Production readiness |
| [REAL_WORLD_PROJECTS.md](REAL_WORLD_PROJECTS.md) | Masterclass | 7 project blueprints |
| [CLAUDE_MASTERY.md](CLAUDE_MASTERY.md) | Reference | Original single-file manual |
| [CLAUDE.md](CLAUDE.md) | Reference | This repo's own root CLAUDE.md |
| [docs/](docs/README.md) | Reference | Split-section version of CLAUDE_MASTERY.md + extended masterclasses |
| [examples/agent/](examples/agent/README.md) | Code | Runnable TypeScript reference agent |
| [examples/projects/mern-app/](examples/projects/mern-app/README.md) | Code | Full scaffolded MERN app — runnable client/server + project `.claude/` |
| [.claude/settings.json](.claude/settings.json) | Code | Hook registration; see `.claude/skills/`, `.claude/commands/`, `.claude/agents/`, `.claude/hooks/` |
| [.claude/memory/decisions.md](.claude/memory/decisions.md) | Code | Worked example of a project memory log (per MEMORY_SYSTEMS.md) |
| [artifacts/](artifacts/README.md) | Code | PRD/architecture/runbook/postmortem templates + worked examples |
| [mcp-servers/](mcp-servers/README.md) | Code | Runnable custom-api MCP server + integration map for the other 10 |

---

## 6. Reference Manual & Original Docs

[CLAUDE_MASTERY.md](CLAUDE_MASTERY.md) is a comprehensive single-file manual covering Claude's architecture and mental model, Claude Code internals, context engineering, token optimization, project structure, CLAUDE.md, building agents, working in existing codebases, prompt engineering, playbooks, common mistakes, and a roadmap.

[docs/](docs/README.md) is the same manual split into one file per section (`01-architecture.md` … `13-recommendations.md` + `appendix-cheatsheet.md`), plus the extended masterclass material described in [Section 2](#a-note-on-docsmasterclassmd) above.

**When to use which:** if you want one long read, use `CLAUDE_MASTERY.md`. If you want to link a specific section from your own project's CLAUDE.md (so Claude loads only that section on demand), link the relevant `docs/0X-*.md` file.

---

## 7. Examples

[examples/agent/](examples/agent/README.md) is a working TypeScript agent built on `@anthropic-ai/sdk`, demonstrating:

- A typed, validated tool-use loop (`src/agent.ts`, `src/tools.ts`)
- Prompt caching (`src/config.ts`)
- A simple RAG retriever (`src/rag.ts`)
- Short-term + persistent memory (`src/memory.ts`)
- An eval harness (`src/evals.ts`)
- Guardrails: iteration caps, token budgets, input validation (`src/guardrails.ts`)

It's referenced throughout AGENTS_MASTERCLASS.md, MEMORY_SYSTEMS.md, and CACHING_MASTERCLASS.md as "the reference implementation" — read the masterclass section, then look at the corresponding code here.

---

## 8. Audit Report & Roadmap

[AUDIT_REPORT.md](AUDIT_REPORT.md) documents the state of this repo before this expansion: what existed, what was missing, what was weak/outdated, and a prioritized roadmap. As of this expansion:

| Phase | Status |
|---|---|
| 1. Audit | ✅ Done — see AUDIT_REPORT.md |
| 2. Structure design | ✅ Done — this README |
| 3. Fundamentals docs | ✅ Covered across BEGINNER/INTERMEDIATE guides + masterclasses |
| 4. CLAUDE.md masterclass | ✅ CLAUDE_MD_MASTERCLASS.md |
| 5. `.claude/` deep dive | ✅ Documented in masterclasses; all runnable files materialized in `.claude/` |
| 6. Skills (13 examples) | ✅ SKILLS_MASTERCLASS.md + all 13 `.claude/skills/*/SKILL.md` files |
| 7. Commands (14 examples) | ✅ COMMANDS_MASTERCLASS.md + all 14 `.claude/commands/*.md` files |
| 8. Agent architecture (8 examples) | ✅ AGENTS_MASTERCLASS.md + all 8 `.claude/agents/*.md` configs |
| 9. MCP masterclass | ✅ MCP_MASTERCLASS.md + runnable `mcp-servers/custom-api-mcp/` |
| 10. Connectors | ✅ CONNECTORS_MASTERCLASS.md |
| 11. Hooks | ✅ HOOKS_MASTERCLASS.md + all 8 `.claude/hooks/*.sh`/`.py` scripts + `.claude/settings.json` |
| 12. Memory systems | ✅ MEMORY_SYSTEMS.md |
| 13. Context engineering | ✅ CONTEXT_ENGINEERING.md |
| 14. Caching | ✅ CACHING_MASTERCLASS.md |
| 15. Artifacts | ✅ ARTIFACTS_MASTERCLASS.md |
| 16. Real projects | ✅ REAL_WORLD_PROJECTS.md (7 blueprints) + `examples/projects/mern-app/` (full scaffold of §2) |
| 17. Missing-content iteration | ✅ See "Follow-ups" below for remaining lower-priority items |

### Follow-ups (next iteration)

1. Consolidate `docs/*_MASTERCLASS.md` extended content into the top-level masterclasses and retire the duplicates (see Section 2 note above).
2. Build out the remaining 10 MCP server integrations under `mcp-servers/` from the `custom-api-mcp/` template (see `mcp-servers/README.md` for the map).
3. Scaffold additional projects from REAL_WORLD_PROJECTS.md (§3–§10) following the `examples/projects/mern-app/` pattern.
4. Add CI wiring (GitHub Actions) that actually runs `.claude/hooks/run-affected-tests.py`-style checks against `examples/agent/` and `examples/projects/mern-app/`.

---

## 9. Conventions Used Throughout

- **Mermaid diagrams** for architecture, flows, and sequences — render on GitHub or any Mermaid-aware viewer.
- **Code examples in TypeScript** (matching `examples/agent/`), with bash for hooks/scripts.
- **Every masterclass ends with Exercises** — do them; the material is meant to be applied, not just read.
- **Cross-links** use relative paths from the file's own location — if you move a file, check its links.
- **"Production examples"** mean realistic, copy-adaptable content — not toy snippets — though you should still review before using in a real environment (especially security-related hooks and CLAUDE.md rules).

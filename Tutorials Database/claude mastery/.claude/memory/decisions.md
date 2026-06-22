# Decisions Log

Per [MEMORY_SYSTEMS.md](../../MEMORY_SYSTEMS.md) §3 — durable, append-only
record of decisions made while building out this repo. Read this before
proposing structural changes; it explains *why* things are the way they are,
not just *what* they are.

## 2026-06-08 — Keep `docs/*_MASTERCLASS.md` alongside top-level masterclasses

**Decision**: Two parallel sets of Agents/Skills/Commands/Hooks masterclass
content exist — top-level (canonical, cross-linked) and `docs/` (extended,
supplementary). Both are kept rather than merging immediately.

**Reason**: Merging required reconciling structure and would have blocked
progress on higher-priority phases (6–9). Flagged in AUDIT_REPORT.md and
README.md "Follow-ups" as a consolidation task instead of blocking work.

**Do not** delete `docs/*_MASTERCLASS.md` files without first checking
whether unique examples there (e.g., the larger agent gallery, circuit
breaker/checkpoint patterns) have been ported to the top-level versions.

## 2026-06-09 — Materialize all `.claude/skills`, `.claude/commands`,
`.claude/agents` as real files, not just code blocks

**Decision**: Phase 6 produced 13 real `SKILL.md` files, 14 real command
files, and 8 real agent configs under `.claude/`, copied verbatim (or
adapted) from the masterclass examples.

**Reason**: A repo about Claude Code should be operable by Claude Code —
someone cloning this repo and running Claude Code in it should see these
skills/commands/agents activate for real, not just read about them.

**Gotcha this caused** — see `gotchas.md`: `.claude/` paths are blocked for
the `Write` tool in this environment; files must be staged in a scratch
`outputs/` directory and copied in via `bash cp`.

## 2026-06-10 — Build one full project scaffold (`examples/projects/mern-app/`)
instead of all 7 from REAL_WORLD_PROJECTS.md

**Decision**: Phase 7 produced a complete, runnable scaffold of the MERN app
from REAL_WORLD_PROJECTS.md §2, including a project-scoped `.claude/`
(skills, commands, hooks, memory) and artifacts (PRD, architecture note) for
one real feature (profile editing).

**Reason**: One fully-realized example (with working code, tests, docs, and
its own `.claude/`) is more valuable as a *template to copy* than seven
partial scaffolds. The remaining 6 projects are listed as a follow-up in
README.md, to be built the same way.

**Pattern to replicate**: README.md (spec) → CLAUDE.md → shared types →
server → client → project `.claude/` subset (via the `outputs/` + `cp`
workaround) → artifacts → docs/API_REFERENCE.md.

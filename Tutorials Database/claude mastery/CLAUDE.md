# CLAUDE.md — Claude Mastery Repo

This file is loaded automatically by Claude Code at the start of every session in this repo. It exists to demonstrate good CLAUDE.md practice (see [CLAUDE_MD_MASTERCLASS.md](CLAUDE_MD_MASTERCLASS.md)) on a real, if unusual, project: a **documentation repository about Claude Code itself**.

## What this repo is

A learning resource: guides, masterclasses, and examples for using Claude Code, the Claude API/Agent SDK, and MCP. There is no application to build or run except the reference agent in `examples/agent/`.

## Structure (see [README.md](README.md) for the full map)

- Top-level `*_GUIDE.md` — linear, level-based guides (Beginner → Expert)
- Top-level `*_MASTERCLASS.md` — reference docs, one topic each
- `docs/` — original split-section manual + extended masterclass material
- `examples/agent/` — the only runnable code in this repo
- `.claude/` — skills/commands/hooks/agents referenced by the masterclasses, as real files
- `artifacts/` — templates and worked examples of PRDs, runbooks, etc.

## Working in this repo

### When asked to add or edit a doc

- **Match the existing format**: title, short blockquote summary, nav links (`[← Prev] · [Index](README.md) · [Next →]`), Table of Contents, numbered `##` sections, Mermaid diagrams where they clarify a flow, code in TypeScript (or bash for hooks), and an Exercises section at the end.
- **Update README.md** if you add a new top-level doc — add it to the Full Index table (Section 5) and, if it's a masterclass, the masterclass table (Section 4) and the Mermaid reading-order chain.
- **Cross-link, don't duplicate.** If a concept is already covered in another masterclass, link to it (`[See CACHING_MASTERCLASS.md §2](CACHING_MASTERCLASS.md#2-prompt-caching-api-level)`) rather than re-explaining.
- **Code examples must be realistic**, not pseudocode — they should compile/run conceptually against `@anthropic-ai/sdk` patterns shown in `examples/agent/`.

### When asked to work on `examples/agent/`

- This is real TypeScript. Run `npm install` then `npm run <script>` (check `package.json`) before assuming something works.
- Keep it dependency-light — it's meant to be read by learners, not a production app.
- Any new pattern demonstrated here should be referenced from the relevant masterclass (and vice versa — don't add a pattern to a masterclass without adding/pointing to a code example here if one would help).

### When asked to add skills/commands/hooks/agents to `.claude/`

- Follow the formats documented in SKILLS_MASTERCLASS.md, COMMANDS_MASTERCLASS.md, HOOKS_MASTERCLASS.md, AGENTS_MASTERCLASS.md respectively — these docs are the spec, `.claude/` is the implementation.
- Every new file under `.claude/` should be referenced from its corresponding masterclass (link to it, don't just describe it inline).

## Hard rules

- Never claim a feature exists in Claude Code / the API / MCP without it being something you're confident is accurate as of the documented knowledge cutoff. If unsure, say "verify against current docs at docs.claude.com" rather than asserting.
- Don't delete or rewrite `CLAUDE_MASTERY.md` or `docs/01-13` — they're kept for continuity and are linked from elsewhere. New material is additive.
- Keep `AUDIT_REPORT.md`'s "Follow-ups" list in README.md (Section 8) up to date as items are completed.

## Quick reference

| I want to... | Go to |
|---|---|
| Understand the overall structure | [README.md](README.md) |
| See what's done vs. still missing | [README.md §8](README.md#8-audit-report--roadmap) and [AUDIT_REPORT.md](AUDIT_REPORT.md) |
| Find a specific topic | [README.md §4 Masterclasses](README.md#4-masterclasses) |
| Run the example agent | `examples/agent/README.md` |

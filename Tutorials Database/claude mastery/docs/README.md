# The Claude Mastery Manual — Documentation

A complete reference for using Claude effectively as a software engineer, AI engineer, and technical founder.

This folder is the split-by-section version of the single-file [`../CLAUDE_MASTERY.md`](../CLAUDE_MASTERY.md). Read top to bottom for a course, or jump to a section as a reference.

## Sections

| # | Section | What it covers |
|---|---|---|
| 1 | [Architecture & Mental Model](01-architecture.md) | How Claude actually works: stateless function, context windows, attention, memory |
| 2 | [Claude Code Deep Dive](02-claude-code.md) | Repo scanning, file influence, execution & token flow |
| 3 | [Context Engineering](03-context-engineering.md) **(expanded)** | The highest-leverage skill — beginner→expert, with a budget model & failure taxonomy |
| 4 | [Token Optimization](04-token-optimization.md) | Where tokens go, what saves them, templates |
| 5 | [Project Structure](05-project-structure.md) | Ideal repo layout & which docs to keep |
| 6 | [Mastering CLAUDE.md](06-claude-md.md) | Purpose, structure, 5 full templates |
| 7 | [Building AI Agents](07-building-agents.md) | Architecture, tools, memory, RAG, multi-agent |
| 8 | [Existing Codebases](08-existing-codebases.md) | A repeatable analysis/refactor process |
| 9 | [Advanced Prompt Engineering](09-prompt-engineering.md) | Reusable templates per task type |
| 10 | [Workflow Playbooks](10-playbooks.md) | SaaS, MERN, agent, extension, mobile, MVP, prod |
| 11 | [Common Mistakes](11-common-mistakes.md) | Beginner → advanced, with fixes |
| 12 | [30-Day Roadmap](12-roadmap.md) | Day-by-day mastery plan |
| 13 | [Personal Recommendations](13-recommendations.md) | Tailored action plan |
| — | [Appendix: Cheat Sheet & Checklists](appendix-cheatsheet.md) | Pin this |

## Worked example

A complete, runnable reference AI agent (TypeScript + Anthropic SDK) lives in [`../examples/agent/`](../examples/agent/) — it turns Section 7's concepts into real code: typed/validated tools, prompt caching, a simple RAG retriever, short-term + persistent memory, an eval harness, and guardrails (iteration + token-budget caps, input validation, structured logging).

## How to use this

- **Templates and checklists are copy-paste assets.** Take them.
- **Diagrams are Mermaid** — view on GitHub or in a Mermaid-aware editor.
- Link this from your project's `CLAUDE.md` so Claude can read the relevant section on demand.

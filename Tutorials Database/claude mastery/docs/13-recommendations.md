# Section 13 — Personal Recommendations

[← 30-Day Roadmap](12-roadmap.md) · [Index](README.md) · [Appendix →](appendix-cheatsheet.md)

**Your profile:** 5y React, MERN, learning AI engineering, building agents + automation + startups, into DevOps/cloud.

---

## 13.1 How to use Claude daily

```mermaid
flowchart LR
    AM[Morning: plan day's tasks in Plan Mode] --> BUILD[Build: vertical slices, point-don't-paste]
    BUILD --> REVIEW[Review every diff + run tests]
    REVIEW --> DOC[Update CLAUDE.md/docs when conventions change]
    DOC --> PM[End of day: capture decisions as ADRs]
```

- **Per task, fresh session.** State goal + acceptance + files. Use Plan Mode for anything non-trivial.
- **Point to paths**, let Claude read. Reserve pasting for errors/specs/external APIs.
- **Always read the diff and run tests** before accepting.
- **Sub-agents** for repo-wide search and parallel research.

## 13.2 Skills to develop (priority order)
1. **Context engineering** — your highest-leverage skill ([§3](03-context-engineering.md)).
2. **Eval-driven agent development** — separates toy agents from real ones ([§7](07-building-agents.md)).
3. **RAG done right** — chunking, re-ranking, citations.
4. **DevOps with Claude** — IaC (Terraform), CI/CD, containerization; ask Claude to generate + you review.
5. **Spec-driven development** — write acceptance first; let it drive code.

## 13.3 Habits to build
- One CLAUDE.md per repo, kept tight and current.
- ADRs for non-obvious decisions.
- "Plan before code" for features; "test before fix" for bugs.
- Token hygiene: Grep-first, ranged reads, fresh sessions.
- Weekly: review eval scores + dependency updates.

## 13.4 Workflows to follow
- **Feature:** spec → Plan Mode → vertical slice → tests → review diff → merge.
- **Bug:** exact error → hypothesis → failing test → minimal fix.
- **Agent:** spec + evals → one tool at a time → guardrails → observe.
- **Onboarding a repo:** [§8](08-existing-codebases.md) analysis → generate CLAUDE.md + architecture.md.

## 13.5 Documents to maintain
| Doc | Purpose |
|---|---|
| `CLAUDE.md` (per repo) | Agent operating manual |
| `docs/architecture.md` | System map + diagram |
| `docs/conventions.md` | Idioms Claude should match |
| `docs/adr/*` | Why decisions were made |
| `docs/specs/*` | Acceptance-driven features |
| `prompts/*.md` | Your reusable prompt templates |
| `evals/*` (for agents) | Golden tasks to prevent regressions |

## 13.6 Tools to combine with Claude
- **Version control + CI:** GitHub + Actions (let Claude draft workflows; you gate).
- **Testing:** Vitest/Jest, Supertest, Playwright/RTL — the verification net that makes agentic editing safe.
- **AI stack:** Anthropic SDK with **prompt caching**, a vector DB (e.g., pgvector/Pinecone) for RAG, an eval harness.
- **DevOps/cloud:** Docker, Terraform, your cloud of choice; Claude generates IaC, you review.
- **Observability:** error monitoring + token/cost logging for agents.

## 13.7 Your 90-day action plan
```mermaid
flowchart LR
    M1[Month 1: Master context + Claude Code on MERN work] --> M2[Month 2: Ship one real AI agent with evals + RAG]
    M2 --> M3[Month 3: Add DevOps automation + productionize an MVP]
```
1. **Month 1:** Apply [§1–6](README.md) to your daily MERN work. Standardize CLAUDE.md + docs across your repos. Build token-hygiene habits.
2. **Month 2:** Build one production-quality agent ([§7](07-building-agents.md)): typed tools, memory/RAG, evals, guardrails. Treat evals as the deliverable. Start from [`../examples/agent/`](../examples/agent/).
3. **Month 3:** Automate your DevOps (CI/CD + IaC via Claude, reviewed by you). Productionize a startup MVP using the [§10.6 + 10.7](10-playbooks.md) playbooks.

---

[← 30-Day Roadmap](12-roadmap.md) · [Index](README.md) · [Appendix →](appendix-cheatsheet.md)

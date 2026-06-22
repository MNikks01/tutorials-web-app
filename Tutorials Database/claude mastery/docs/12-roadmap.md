# Section 12 — Claude Mastery Roadmap (30 Days)

[← Common Mistakes](11-common-mistakes.md) · [Index](README.md) · [Next: Personal Recommendations →](13-recommendations.md)

**Format:** ~30–60 min/day. Each day: objective + exercise. Weekly projects consolidate skills.

---

## Week 1 — Foundations & mental models
| Day | Objective | Exercise |
|---|---|---|
| 1 | Internalize stateless/window model | Run a long session; observe what it "forgets" after summarization. Note 3 examples. |
| 2 | Point vs. paste | Solve one task by pasting files, then again by pointing to paths. Compare token use/quality. |
| 3 | Tokenization intuition | Estimate tokens for a file; compare to actual. Practice trimming context 50%. |
| 4 | Prompt anatomy | Rewrite 5 vague prompts into Goal/Inputs/Constraints/Acceptance form. |
| 5 | CLAUDE.md basics | Write a tight CLAUDE.md for an existing project. |
| 6 | Plan Mode | Take a real feature; make Claude plan, critique, then implement. |
| 7 | **Project** | Small CLI/script end-to-end with a CLAUDE.md and one test. |

## Week 2 — Claude Code & codebases
| Day | Objective | Exercise |
|---|---|---|
| 8 | Repo analysis process | Run the [§8](08-existing-codebases.md) analysis prompt on an unfamiliar repo. |
| 9 | Generate architecture doc | Produce `docs/architecture.md` with a Mermaid diagram; verify against imports. |
| 10 | Debugging discipline | Fix a real bug using the debugging prompt; require a failing test first. |
| 11 | Safe refactor | Refactor a function behind characterization tests, small steps. |
| 12 | Grep-first habit | Solve a task using only search+ranged reads; avoid full-file reads. |
| 13 | Token audit | Review a session; list top 3 token sinks; redo it 40% cheaper. |
| 14 | **Project** | Onboard to an open-source repo; ship a documented small PR + CLAUDE.md draft. |

## Week 3 — Context & token mastery
| Day | Objective | Exercise |
|---|---|---|
| 15 | Context middle band | Solve a task under-context, over-context, and just-right; compare. |
| 16 | Doc structure | Convert a prose doc into scannable tables/bullets; measure clarity. |
| 17 | Sub-agents | Use a sub-agent for repo-wide search; observe main-thread token savings. |
| 18 | Prompt-cache mindset | Keep stable context stable across turns; note speed/cost effect. |
| 19 | Templates | Build your own task/feature/debug prompt templates file. |
| 20 | Spec-driven dev | Write `docs/specs/x.md`, then implement strictly to acceptance. |
| 21 | **Project** | Build a medium feature in a MERN/SaaS app spec→code→tests. |

## Week 4 — AI agents & integration
| Day | Objective | Exercise |
|---|---|---|
| 22 | Agent design | Spec an agent: goal, tools, autonomy, evals. |
| 23 | Tooling | Implement 2 typed, validated, logged tools (see [`../examples/agent/`](../examples/agent/)). |
| 24 | Evals | Write 5 golden-task evals; run them. |
| 25 | Memory/RAG | Add semantic retrieval; inject only top-k chunks with citations. |
| 26 | Multi-agent | Build orchestrator + researcher + reviewer for one task. |
| 27 | Guardrails | Add iteration/token caps + input validation; test failure modes. |
| 28 | Production maintenance | Practice incident flow: error → repro → regression test → fix. |
| 29 | Workflow integration | Wire Claude into your daily dev loop ([§13](13-recommendations.md)). |
| 30 | **Capstone** | Ship a small AI agent with tools, memory, evals, CLAUDE.md, and docs. |

**Experiments to repeat throughout:** A/B prompts; measure tokens before/after trims; compare planned vs. unplanned implementations; track eval scores.

---

[← Common Mistakes](11-common-mistakes.md) · [Index](README.md) · [Next: Personal Recommendations →](13-recommendations.md)

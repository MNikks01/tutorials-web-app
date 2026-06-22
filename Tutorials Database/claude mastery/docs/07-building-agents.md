# Section 7 — Building AI Agents with Claude

[← Mastering CLAUDE.md](06-claude-md.md) · [Index](README.md) · [Next: Existing Codebases →](08-existing-codebases.md)

> **Want code, not just concepts?** A complete, runnable reference implementation of everything in this section lives in [`../examples/agent/`](../examples/agent/) — typed/validated tools, prompt caching, RAG retrieval, short-term + persistent memory, an eval harness, and guardrails. Read this section for the *why*; read the example for the *how*.

---

## 7.1 Agent planning

Define before coding:
- **Goal & scope** (what it must/won't do).
- **Inputs/outputs** and success metrics (evals!).
- **Tools** it needs (the smallest set).
- **Autonomy level** (suggest vs. act; human-in-the-loop where stakes are high).
- **Failure policy** (retry, fallback, escalate).

## 7.2 Agent architecture (canonical loop)

```mermaid
flowchart TD
    IN[User/Trigger] --> PLAN[Plan: decide next action]
    PLAN --> ACT{Need a tool?}
    ACT -- yes --> TOOL[Call tool w/ validated args]
    TOOL --> OBS[Observe result]
    OBS --> PLAN
    ACT -- no --> ANS[Produce answer]
    ANS --> VERIFY[Self-check / eval]
    VERIFY --> OUT[Respond]
```

In the Anthropic API this is the **tool-use loop**: send messages + tool definitions → if `stop_reason` is `tool_use`, execute the tool and append a `tool_result` → repeat until `end_turn`. Use the SDK **tool runner** for the simple case; write a **manual loop** when you need guardrails (iteration caps, validation, human-in-the-loop) — see the worked example.

## 7.3 Tool usage (the core skill)

- Each tool = **typed schema + validation + side-effect policy + logging**.
- Keep tools **few, orthogonal, well-named**. Overlapping tools confuse selection.
- Make tools **idempotent** where possible; return structured results, not prose.
- **Never** pass raw model output to a shell/DB/HTTP call without validation.
- Write tool **descriptions that say *when* to call** the tool, not just what it does — recent Claude models reach for tools more conservatively, and trigger conditions in the description measurably improve call rate.

```mermaid
flowchart LR
    M[Model picks tool + args] --> V[Validate args against schema]
    V -- invalid --> E[Return typed error to model]
    V -- valid --> X[Execute side effect]
    X --> R[Return structured result]
    R --> M
```

## 7.4 Memory systems

| Type | Use | Mechanism |
|---|---|---|
| **Short-term** | Within a run | Conversation/window; summarize old turns |
| **Episodic** | "What happened before" | Store run transcripts/summaries, retrieve by recency/relevance |
| **Semantic** | Facts/knowledge | Vector store (RAG) over docs |
| **Persistent/profile** | User prefs, state | Key-value/DB, re-injected at start |

Rule: **store outside the window, retrieve the minimum back in.** Summarize aggressively. (The API also offers server-side **compaction** and a **memory tool** for long-running agents.)

## 7.5 Retrieval systems (RAG)

```mermaid
flowchart LR
    Q[Query] --> EMB[Embed query]
    EMB --> SEARCH[Vector search top-k]
    SEARCH --> RERANK[Re-rank / filter]
    RERANK --> CTX[Inject only top chunks]
    CTX --> LLM[Claude answers w/ citations]
```
- Chunk by meaning (sections), not fixed bytes. Store metadata (source, section) for citations.
- Retrieve **few high-relevance chunks**, not many mediocre ones (the [context middle band](03-context-engineering.md)).
- Always allow "I don't have that" to curb hallucination.

## 7.6 Multi-agent systems

```mermaid
flowchart TD
    ORCH[Orchestrator] --> A1[Researcher]
    ORCH --> A2[Coder]
    ORCH --> A3[Reviewer]
    A1 --> ORCH
    A2 --> ORCH
    A3 --> ORCH
    ORCH --> OUT[Synthesized result]
```
- Use when work **fans out** (parallel research) or needs **separation of concerns** (coder vs. reviewer).
- Each sub-agent has its **own window** → big reads don't pollute the orchestrator.
- Pass **summaries/structured results** between agents, not raw dumps.
- Cost: more agents = more tokens; justify with parallelism or quality gain.

## 7.7 Design patterns

| Pattern | When |
|---|---|
| Single ReAct agent | Simple tool-using tasks |
| Planner/Executor split | Long tasks needing upfront structure |
| Orchestrator + workers | Parallelizable or multi-skill tasks |
| Reflection/critic loop | Quality-critical output (code, writing) |
| Human-in-the-loop gate | High-stakes side effects |

## 7.8 Common mistakes

- Too many overlapping tools → poor selection.
- Stuffing all memory back into the window → cost + "lost in the middle."
- No evals → silent regressions; you can't tell if a change helped.
- Unbounded loops → cap iterations and token budget.
- Trusting model output as code/SQL/shell → injection/destruction risk.

## 7.9 Scaling strategies

- Add **evals first**, then scale capabilities against them.
- **Cache** stable system prompts/tool defs (prompt caching).
- Move heavy retrieval to sub-agents.
- Cap per-run **iteration + token budgets**; degrade gracefully.
- Observe everything (log tool calls, latencies, costs).

---

[← Mastering CLAUDE.md](06-claude-md.md) · [Index](README.md) · [Next: Existing Codebases →](08-existing-codebases.md)

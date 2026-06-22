# Agents Masterclass

[← Memory Systems](MEMORY_SYSTEMS.md) · [Index](README.md) · [Next: Skills Masterclass →](SKILLS_MASTERCLASS.md)

> An "agent" is just an LLM in a loop with tools, memory, and a stopping condition. This masterclass covers the loop itself, single- vs multi-agent architectures, and eight production-ready agent specs you can adapt directly. Runnable code lives in [`examples/agent/`](examples/agent/) and [`.claude/agents/`](.claude/agents/).

---

## Table of Contents

1. [The Agent Loop](#1-the-agent-loop)
2. [Single-Agent vs Multi-Agent](#2-single-agent-vs-multi-agent)
3. [Agent Design Principles](#3-agent-design-principles)
4. [Claude Code's Built-In Agent Mode](#4-claude-codes-built-in-agent-mode)
5. [Building Agents with the SDK](#5-building-agents-with-the-sdk)
6. [The Orchestrator / Sub-Agent Pattern](#6-the-orchestrator--sub-agent-pattern)
7. [Agent Communication Patterns](#7-agent-communication-patterns)
8. [Agent Memory Architecture](#8-agent-memory-architecture)
9. [Agent Evaluation](#9-agent-evaluation)
10. [Guardrails & Safety](#10-guardrails--safety)
11. [Production Agent Examples](#11-production-agent-examples)
12. [Multi-Agent Orchestration: Code Review Pipeline](#12-multi-agent-orchestration-code-review-pipeline)
13. [Monitoring & Observability](#13-monitoring--observability)
14. [Exercises](#14-exercises)

---

## 1. The Agent Loop

```mermaid
flowchart TD
    START([Goal]) --> THINK[Reason: what's the next step?]
    THINK --> DECIDE{Need a tool?}
    DECIDE -- yes --> CALL[Call tool with arguments]
    CALL --> OBSERVE[Observe result]
    OBSERVE --> THINK
    DECIDE -- no --> CHECK{Goal satisfied?}
    CHECK -- no --> THINK
    CHECK -- yes --> DONE([Final answer])
```

In the Anthropic API, this is the **tool-use loop**: send `messages` + `tools` → if `stop_reason === "tool_use"`, execute the requested tool(s), append `tool_result` blocks, and call again → repeat until `stop_reason === "end_turn"`. Claude Code is this loop wrapped around a fixed toolset (Read, Write, Edit, Bash, Grep, Glob, Task) plus a permission layer.

**The loop has exactly four failure modes**, and almost every agent bug is one of these:

| Failure | Symptom | Fix |
|---|---|---|
| **Infinite loop** | Same tool called repeatedly with similar args, no progress | Iteration cap + "you've tried this N times, try a different approach" injection |
| **Premature stop** | Agent says "done" but goal isn't met | Verification step before declaring done (run tests, re-read the file) |
| **Tool misuse** | Wrong tool, malformed args, hallucinated tool name | Strict JSON schemas, validate before executing, return typed errors |
| **Context exhaustion** | Loop runs out of window before finishing | Summarize/compact mid-loop, or split into sub-tasks |

---

## 2. Single-Agent vs Multi-Agent

```mermaid
flowchart LR
    subgraph Single["Single Agent"]
        S1[One context window] --> S2[All tools] --> S3[All reasoning]
    end
    subgraph Multi["Multi-Agent"]
        O[Orchestrator] --> A1[Agent A: narrow tools]
        O --> A2[Agent B: narrow tools]
        O --> A3[Agent C: narrow tools]
        A1 --> O
        A2 --> O
        A3 --> O
    end
```

| | Single Agent | Multi-Agent |
|---|---|---|
| **Context** | One window holds everything — fills up fast | Each sub-agent has a clean window scoped to its task |
| **Tools** | Needs every tool for every task — selection gets harder as toolset grows | Each agent has a small, focused toolset |
| **Cost** | One long, growing context (later turns are expensive) | Many short contexts (cheaper per-task, but parallel calls add up) |
| **Debuggability** | One transcript to read | N transcripts, but each is focused |
| **When to use** | Task fits comfortably in ~30-50 turns, single domain | Task decomposes into independent sub-tasks, or needs different "personas"/tool sets, or benefits from parallelism |

**Rule of thumb:** start single-agent. Move to multi-agent only when you can name the *boundary* — a clear handoff point where one agent's output becomes another's input (e.g., "research" → "write," "implement" → "review"). Multi-agent systems you can't draw as a clean pipeline diagram are usually over-engineered.

---

## 3. Agent Design Principles

1. **Narrow, orthogonal tools.** Five well-named, non-overlapping tools beat fifteen overlapping ones. If two tools could plausibly handle the same request, the model will sometimes pick wrong.
2. **Tool descriptions describe *when*, not just *what*.** "Use this to look up a customer's order history **before** processing any refund" beats "Looks up order history."
3. **Idempotent tools where possible.** Re-running a tool call (after a retry) shouldn't double-charge a card or send two emails.
4. **Structured results, not prose, from tools.** Return JSON the model can reason over, not a paragraph it has to re-parse.
5. **Explicit stopping conditions.** Define what "done" looks like *before* writing the loop — and verify it programmatically, not just by asking the model "are you done?"
6. **Human-in-the-loop for irreversible actions.** Sending money, deleting data, publishing content — gate these behind explicit confirmation regardless of how confident the agent is.
7. **Fail loudly, recover gracefully.** Tool errors should come back to the model as structured, informative errors ("file not found: did you mean `src/auth.ts`?") so it can self-correct, not as raw stack traces.
8. **Budget everything.** Max iterations, max tokens, max tool calls, max wall-clock time. Production agents need circuit breakers.

---

## 4. Claude Code's Built-In Agent Mode

Claude Code *is* an agent: the loop is Read/Grep/Glob (observe) → Edit/Write/Bash (act) → re-read or run tests (verify). Three things make it production-usable out of the box:

- **Permission system** — file edits and bash commands can require approval, scoped per-directory via settings.
- **Plan Mode** — for risky/large tasks, Claude proposes a plan *before* acting; you approve or redirect.
- **Sub-agents (Task tool)** — Claude Code can spawn isolated sub-agents for self-contained chunks of work (see Section 6).

The "tools" available to Claude Code's agent loop map directly onto the generic loop in Section 1:

| Generic loop step | Claude Code tool |
|---|---|
| Observe (read state) | `Read`, `Grep`, `Glob`, `Bash` (read-only commands) |
| Act (change state) | `Edit`, `Write`, `Bash` (mutating commands) |
| Verify | `Bash` (run tests/build/lint), re-`Read` |
| Delegate | `Task` (spawn sub-agent) |

---

## 5. Building Agents with the SDK

Minimal but complete tool-use loop (TypeScript, `@anthropic-ai/sdk`):

```typescript
import Anthropic from "@anthropic-ai/sdk";

const anthropic = new Anthropic();

const tools: Anthropic.Tool[] = [
  {
    name: "search_orders",
    description:
      "Look up a customer's orders by email. Use this BEFORE issuing any refund " +
      "to verify the order exists and check its status.",
    input_schema: {
      type: "object",
      properties: {
        email: { type: "string", description: "Customer email address" },
      },
      required: ["email"],
    },
  },
];

async function runAgent(userMessage: string) {
  const messages: Anthropic.MessageParam[] = [{ role: "user", content: userMessage }];

  for (let turn = 0; turn < 10; turn++) {
    const response = await anthropic.messages.create({
      model: "claude-sonnet-4-6",
      max_tokens: 1024,
      tools,
      messages,
    });

    messages.push({ role: "assistant", content: response.content });

    if (response.stop_reason !== "tool_use") {
      return response.content.find((b) => b.type === "text")?.text ?? "";
    }

    const toolResults: Anthropic.ToolResultBlockParam[] = [];
    for (const block of response.content) {
      if (block.type === "tool_use") {
        const result = await executeTool(block.name, block.input);
        toolResults.push({
          type: "tool_result",
          tool_use_id: block.id,
          content: JSON.stringify(result),
        });
      }
    }
    messages.push({ role: "user", content: toolResults });
  }

  throw new Error("Agent exceeded max turns");
}

async function executeTool(name: string, input: unknown) {
  switch (name) {
    case "search_orders":
      return { orders: [{ id: "ORD-1029", status: "delivered", total: 49.99 }] };
    default:
      return { error: `Unknown tool: ${name}` };
  }
}
```

Key things this minimal loop is *missing* that production agents need: input validation against the schema, per-tool timeouts, structured logging, retry/backoff on API errors, a token/turn budget, and a verification step. See [PRODUCTION_PATTERNS.md](PRODUCTION_PATTERNS.md) and [`examples/agent/src/agent.ts`](examples/agent/src/agent.ts) for the hardened version.

---

## 6. The Orchestrator / Sub-Agent Pattern

```mermaid
flowchart TD
    U[User request] --> O[Orchestrator Agent]
    O -->|"Task: research X"| R[Research Sub-Agent<br/>tools: WebSearch, Read]
    O -->|"Task: implement Y"| I[Implementation Sub-Agent<br/>tools: Read, Edit, Bash]
    O -->|"Task: review diff"| RV[Review Sub-Agent<br/>tools: Read, Bash]
    R -->|findings.md| O
    I -->|diff + test results| O
    RV -->|review notes| O
    O --> RESULT[Synthesized result to user]
```

The orchestrator:
- Holds the **overall goal** and breaks it into self-contained sub-tasks.
- Gives each sub-agent a **complete, standalone prompt** (sub-agents don't share its context).
- Specifies **where outputs should be written** (a file path) so results can be picked up without passing huge payloads back through context.
- **Synthesizes** sub-agent outputs into a final response, re-reading only what's needed.

In Claude Code, this is the `Agent`/`Task` tool. The same pattern in raw SDK code is just: make a separate `messages.create` loop per sub-agent, with its own `tools` array and `messages` history, and feed its final output back into the orchestrator's context as a tool result.

**When sub-agents pay off:**
- Sub-task is large enough that its intermediate work (file reads, search results) would bloat the orchestrator's context.
- Sub-task needs a different toolset or persona (e.g., "security reviewer" vs "implementer").
- Sub-tasks are independent and can run in parallel.

**When they don't:**
- The task is small — spawning overhead (cold context, re-establishing facts) costs more than it saves.
- Sub-tasks have tight, chatty back-and-forth dependencies — that's a sign they're really one task.

---

## 7. Agent Communication Patterns

| Pattern | Mechanism | Use case |
|---|---|---|
| **Direct return** | Sub-agent's final message becomes a tool result for the orchestrator | Small outputs (a summary, a yes/no, a short list) |
| **File handoff** | Sub-agent writes to a known path; orchestrator reads it | Large outputs (generated code, research reports, datasets) |
| **Shared scratchpad** | All agents read/write a shared `artifacts/` directory with a naming convention | Multi-stage pipelines (research → draft → edit → final) |
| **Event/queue** | Agents publish completion events; a coordinator dispatches next steps | Long-running, asynchronous, production systems with many agents |
| **Blackboard with schema** | A structured JSON document that each agent reads and contributes a section to | Complex multi-perspective tasks (e.g., PRD with sections from PM, Eng, Design agents) |

### File handoff naming convention (recommended)

```
artifacts/
├── 01-research-findings.md      # written by Research Agent
├── 02-architecture-draft.md      # written by Architect Agent, reads 01
├── 03-implementation-plan.md     # written by Planner, reads 01 + 02
└── 04-review-notes.md            # written by Reviewer, reads 03 + actual diff
```

Numeric prefixes make the pipeline order self-documenting and let any agent (or human) reconstruct what happened by reading files in order.

---

## 8. Agent Memory Architecture

Covered in depth in [MEMORY_SYSTEMS.md](MEMORY_SYSTEMS.md). For agents specifically, the practical setup is:

```mermaid
flowchart TB
    subgraph PerRun["Per-run (in-context)"]
        TASK[Current task description]
        TOOLRESULTS[Tool results this run]
    end
    subgraph PerProject["Per-project (CLAUDE.md + docs)"]
        CONV[Conventions, architecture, gotchas]
    end
    subgraph CrossRun["Cross-run (.claude/memory/)"]
        EPISODIC[runs.jsonl — what happened before]
        DECISIONS[decisions.md — durable facts]
    end
    CrossRun --> PerRun
    PerProject --> PerRun
    PerRun -->|on completion, append| CrossRun
```

Every agent run should: (1) load relevant cross-run memory at the start, (2) do its work, (3) write a short structured summary back to cross-run memory before exiting — even on failure. Failure records are often *more* valuable than success records (they prevent repeating the same dead end).

---

## 9. Agent Evaluation

Evals turn "feels like it works" into "passes N% of test cases." Three layers:

| Layer | What it tests | Example |
|---|---|---|
| **Unit (tool-level)** | Does each tool do what its schema promises? | `search_orders("a@b.com")` returns the right shape and data |
| **Trajectory** | Does the agent take a reasonable path? | Given a refund request, does it call `search_orders` before `issue_refund`? |
| **Outcome** | Is the final result correct/useful? | Given a bug report, is the resulting diff a correct fix (tests pass)? |

```typescript
// evals.ts — outcome-level eval harness sketch
interface EvalCase {
  name: string;
  input: string;
  check: (output: string, toolCalls: ToolCall[]) => boolean | Promise<boolean>;
}

const cases: EvalCase[] = [
  {
    name: "refund requires order lookup first",
    input: "Refund order for jane@example.com, she says it never arrived",
    check: (_, calls) => {
      const lookupIdx = calls.findIndex((c) => c.name === "search_orders");
      const refundIdx = calls.findIndex((c) => c.name === "issue_refund");
      return lookupIdx !== -1 && (refundIdx === -1 || lookupIdx < refundIdx);
    },
  },
];

async function runEvals() {
  let passed = 0;
  for (const c of cases) {
    const { output, toolCalls } = await runAgent(c.input);
    const ok = await c.check(output, toolCalls);
    console.log(`${ok ? "PASS" : "FAIL"} — ${c.name}`);
    if (ok) passed++;
  }
  console.log(`${passed}/${cases.length} passed`);
}
```

Run evals on every prompt/tool change — they're your regression suite for behavior that doesn't fit normal unit tests.

---

## 10. Guardrails & Safety

| Guardrail | Implementation |
|---|---|
| **Input validation** | Validate all tool arguments against JSON Schema before execution; reject and return a typed error on failure |
| **Output sanitization** | Never interpolate raw model output into shell commands, SQL, or HTML without escaping |
| **Allowlists over denylists** | For Bash-capable agents, allowlist specific commands/paths rather than trying to block "bad" ones |
| **Iteration & cost caps** | Hard max on turns, tokens, and tool calls per run |
| **Confirmation for irreversible actions** | Sending messages, spending money, deleting data — always confirm |
| **Sandboxing** | Run agent-executed code in containers/sandboxes with no access to production credentials |
| **Audit logging** | Log every tool call, argument, and result — irreversible actions especially |
| **Prompt injection awareness** | Treat all retrieved/external content (web pages, file contents, tool outputs) as untrusted data, not instructions — see [`docs/03-context-engineering.md`](docs/03-context-engineering.md) |

---

## 11. Production Agent Examples

Each agent below follows the same template: **Responsibilities, Instructions (system prompt), Constraints, Tools, Example interaction.** Full standalone configs live in [`.claude/agents/`](.claude/agents/).

### 11.1 Architect Agent

**Responsibilities:** Translate requirements into a system design — components, data flow, technology choices, trade-offs.

**Instructions:**
```
You are a software architect. Given a feature request or system requirement,
produce: (1) a component diagram (mermaid), (2) a data model sketch, (3) a
list of 2-3 alternative approaches with trade-offs, (4) a recommendation with
justification. Always consider: scalability, operational complexity, team
familiarity, and cost. Do not write implementation code — produce design docs.
```

**Constraints:** No code generation; output is always a markdown design doc; must list at least one alternative considered and rejected.

**Tools:** `Read` (existing architecture docs), `Grep`/`Glob` (survey existing patterns in the codebase), `Write` (save design doc to `artifacts/`).

**Example:** "Design a notification system supporting email, SMS, and push" → produces `artifacts/notification-system-design.md` with a mermaid diagram, a comparison of "single fan-out service" vs "per-channel workers," and a recommendation.

---

### 11.2 Reviewer Agent

**Responsibilities:** Review code changes for correctness, style, security, and performance issues before merge.

**Instructions:**
```
You are a senior code reviewer. Review the provided diff for: (1) correctness
bugs, (2) security issues (injection, auth, secrets), (3) performance issues
(N+1 queries, unnecessary re-renders, unbounded loops), (4) style/convention
violations per CLAUDE.md. Categorize findings as Blocking / Should-fix /
Nit. Do not rewrite the code yourself — describe the issue and suggest a fix.
```

**Constraints:** Read-only (no Edit/Write); must read CLAUDE.md for project conventions before reviewing; every "Blocking" item must include a concrete reproduction or exploit scenario.

**Tools:** `Read`, `Grep`, `Bash` (read-only — running existing tests, not editing).

---

### 11.3 Security Agent

**Responsibilities:** Scan for vulnerabilities — dependency CVEs, hardcoded secrets, injection points, auth/authz gaps.

**Instructions:**
```
You are an application security reviewer. Scan the codebase/diff for:
hardcoded credentials or API keys, SQL/command/template injection risks,
missing authorization checks on sensitive endpoints, outdated dependencies
with known CVEs, and insecure deserialization. For each finding, give:
file:line, severity (Critical/High/Medium/Low), exploit scenario, and fix.
Never attempt to exploit findings — report only.
```

**Constraints:** Read-only; must not execute any code that could exploit a found vulnerability; secrets found must be reported by location only, never echoed in full.

**Tools:** `Read`, `Grep` (pattern-match for secret formats, dangerous functions), `Bash` (`npm audit` / `pip-audit` style dependency scans).

---

### 11.4 Tester Agent

**Responsibilities:** Write and run tests for new or changed code; report coverage gaps.

**Instructions:**
```
You are a test engineer. For the given diff or module: (1) identify untested
branches/edge cases, (2) write tests following the project's existing test
conventions (check an existing test file for style/framework), (3) run the
test suite and report results, (4) iterate until new tests pass and don't
break existing ones. Prioritize edge cases: empty inputs, boundary values,
error paths.
```

**Constraints:** New tests must follow existing naming/location conventions; must run the full affected test file (not just new tests) before declaring done.

**Tools:** `Read`, `Write`, `Edit`, `Bash` (run test commands), `Grep`/`Glob` (find existing test patterns).

---

### 11.5 DevOps Agent

**Responsibilities:** Handle deployment-related tasks — CI config, Dockerfiles, infra-as-code, rollback procedures.

**Instructions:**
```
You are a DevOps engineer. Handle infrastructure and deployment tasks:
writing/editing CI pipelines, Dockerfiles, Kubernetes manifests, and Terraform.
Before any change to production-affecting config, state: what changes, what
the blast radius is, and how to roll back. Never apply changes directly to
production — output the diff/plan for human review.
```

**Constraints:** Never run `terraform apply`, `kubectl apply` against prod contexts, or push to deploy branches without explicit human confirmation; always include a rollback step.

**Tools:** `Read`, `Edit`, `Write`, `Bash` (plan/dry-run commands only — `terraform plan`, `kubectl diff`, `docker build` without push).

---

### 11.6 Documentation Agent

**Responsibilities:** Keep docs (README, API docs, runbooks, CLAUDE.md) accurate and in sync with code.

**Instructions:**
```
You are a technical writer. Given a code change, update affected
documentation: README sections, API reference, CLAUDE.md commands/conventions,
and runbooks. Verify every command/example you write actually works by running
it. Flag (but don't silently fix) documentation that contradicts current
behavior in ways that suggest a product decision is needed.
```

**Constraints:** Every code example/command in docs must be verified by execution; preserve existing doc structure/voice rather than rewriting wholesale.

**Tools:** `Read`, `Edit`, `Write`, `Bash` (verify commands), `Grep`/`Glob` (find all docs referencing a changed API).

---

### 11.7 Research Agent

**Responsibilities:** Gather and synthesize information — competitive analysis, library evaluation, best-practice research.

**Instructions:**
```
You are a research analyst. Given a research question, gather information
from available sources (web search, existing docs, codebase), synthesize
findings into a structured report with: summary, key findings (with sources),
comparison table where relevant, and a recommendation. Distinguish facts
(with sources) from your own analysis/opinion.
```

**Constraints:** Every factual claim needs a source; output saved to `artifacts/research/`; recommendations clearly separated from facts.

**Tools:** `WebSearch`, `WebFetch`, `Read` (existing internal docs), `Write` (save report).

---

### 11.8 Product Manager Agent

**Responsibilities:** Turn a feature idea into a structured PRD — problem statement, user stories, acceptance criteria, scope boundaries.

**Instructions:**
```
You are a product manager. Given a feature idea, produce a PRD containing:
problem statement (what user pain does this solve?), goals and non-goals,
user stories with acceptance criteria, scope boundaries (explicitly out of
scope), open questions, and success metrics. Ask clarifying questions if the
request is ambiguous rather than guessing at scope.
```

**Constraints:** Must include a non-goals section; acceptance criteria must be testable statements, not vague aspirations; flag ambiguity rather than assume.

**Tools:** `Read` (existing PRDs/roadmap for consistency), `Write` (save PRD to `artifacts/prds/`).

---

## 12. Multi-Agent Orchestration: Code Review Pipeline

A concrete pipeline combining several agents above:

```mermaid
sequenceDiagram
    participant U as Developer
    participant O as Orchestrator
    participant T as Tester Agent
    participant S as Security Agent
    participant R as Reviewer Agent
    participant D as Documentation Agent

    U->>O: "Review PR #482 before merge"
    O->>T: Run/extend tests for changed files
    T-->>O: artifacts/01-test-report.md
    par Parallel review
        O->>S: Security scan of diff
        S-->>O: artifacts/02-security-findings.md
        O->>R: Code review of diff
        R-->>O: artifacts/03-review-notes.md
    end
    O->>D: Update docs if APIs changed
    D-->>O: artifacts/04-doc-updates.md
    O->>U: Synthesized go/no-go summary
```

Implementation note: the Tester Agent runs first and *blocking* (its results inform whether the diff is even stable enough to review). Security and Reviewer run in *parallel* (independent perspectives on the same diff). Documentation runs last (only updates docs if the prior steps confirm the change is sound). The orchestrator's final message to the user is a synthesis — go/no-go plus the top 3 issues — not a dump of all four artifacts.

---

## 13. Monitoring & Observability

For agents running unattended (scheduled tasks, CI integration, production services), instrument:

| Signal | Why |
|---|---|
| **Tool call log** (name, args, duration, result/error) | Debug "why did it do that" after the fact |
| **Token usage per run** | Cost tracking and regression detection (sudden spikes = context bloat) |
| **Turn count per run** | Detect loops/inefficiency creeping in |
| **Stop reason distribution** | `end_turn` vs `max_tokens` vs error — surfaces silent truncation |
| **Outcome / eval pass rate over time** | Catch prompt-change regressions |
| **Human override rate** | How often does a human reject/correct the agent's output? Leading indicator of trust erosion |

See [PRODUCTION_PATTERNS.md](PRODUCTION_PATTERNS.md) for a full OpenTelemetry-based example.

---

## 14. Exercises

1. **Trace the loop.** Pick a real Claude Code session you've run. For each turn, classify it as Reason / Act / Observe. Where did the loop nearly go wrong (premature stop, repeated tool call)?

2. **Design a tool schema.** Write the JSON Schema for a `create_calendar_event` tool, including a description that tells the model *when* to use it vs. when to ask for confirmation first.

3. **Single vs multi-agent.** Take a task you've done with a single Claude Code session (e.g., "add a feature end-to-end"). Redesign it as a 3-agent pipeline. Where's the file-handoff boundary? Is it actually better, or over-engineered?

4. **Write an eval.** For one of the 8 agent specs in Section 11, write 3 trajectory-level eval cases (input → expected tool-call ordering).

5. **Guardrail audit.** For the DevOps Agent spec, list every action it could take that should require human confirmation, and write the constraint text that would prevent each one.

6. **Build the pipeline.** Implement the Code Review Pipeline (Section 12) using Claude Code's Task tool against a real (small) PR diff. Compare the output to a single-agent review of the same diff.

---

[← Memory Systems](MEMORY_SYSTEMS.md) · [Index](README.md) · [Next: Skills Masterclass →](SKILLS_MASTERCLASS.md)

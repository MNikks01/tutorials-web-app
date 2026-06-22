# Part 13 — Agent Systems

> An **agent** is an LLM in a loop with tools, memory, and the autonomy to decide its own next action toward a goal. This is where LLMs stop being chatbots and start *doing things*: writing and running code, browsing, calling APIs, orchestrating multi-step workflows. We cover the core loop, tool use, planning, multi-agent systems, and the major frameworks — with enough to build your own.

```mermaid
flowchart TB
    G[Goal] --> LLM[LLM brain]
    LLM -->|decides| ACT{Action}
    ACT -->|tool call| TOOLS[Tools: code, web, APIs, retrieval]
    ACT -->|final answer| DONE[Done]
    TOOLS --> OBS[Observation]
    OBS --> MEM[(Memory)]
    MEM --> LLM
    OBS --> LLM
```

---

## 13.1 What is an agent? (intuition)

A chatbot maps input → output once. An **agent** runs a *loop*: observe state → reason → choose an action (call a tool or answer) → get a result → repeat, until the goal is met. The LLM is the "brain"/controller; tools are its hands; memory (Part 12) is its notebook. The defining property is **autonomous, iterative tool use with feedback**.

The canonical loop is **ReAct** (Reason + Act, Part 11.7): the model alternates thinking and acting, conditioning each step on prior observations.

```python
def agent_loop(llm, tools, goal, max_steps=10):
    history = [f"Goal: {goal}"]
    for _ in range(max_steps):
        thought = llm.generate("\n".join(history) + "\nThink, then choose a tool or finish.")
        action, args = parse_action(thought)        # e.g. ("python", "2+2") or ("finish", answer)
        if action == "finish":
            return args
        observation = tools[action](args)            # execute the tool
        history += [f"Thought/Action: {thought}", f"Observation: {observation}"]
    return "Max steps reached."
```

That ~10-line loop is the heart of every agent framework. Everything else is robustness, structure, and ergonomics around it.

---

## 13.2 Tool use / function calling (the mechanics)

Modern models are **post-trained for tool use**: you describe available tools as a schema (name, description, JSON parameters); the model emits a structured **tool call**; your runtime executes it and returns the result; the model continues. This structured "function calling" is far more reliable than parsing free text.

```python
tools = [{
  "name": "get_weather",
  "description": "Get current weather for a city",
  "parameters": {"type": "object",
                 "properties": {"city": {"type": "string"}},
                 "required": ["city"]}
}]
# Model returns: {"tool": "get_weather", "args": {"city": "Paris"}}
# Runtime calls get_weather("Paris") -> "18°C, clear" -> feed back to model -> final answer
```

**Design principles for reliable tools:** clear names + descriptions (the model picks tools from these), strict JSON schemas (validate!), small focused tools over giant do-everything tools, informative error messages (the model can self-correct from them), idempotency where possible, and **guardrails** on dangerous actions (sandboxes for code, allowlists for shell/web, human approval for irreversible/financial actions). **MCP (Model Context Protocol)** is an emerging open standard for exposing tools/data to models uniformly.

```mermaid
flowchart LR
    LLM -->|tool call JSON| VAL[Validate schema]
    VAL --> SAND[Sandbox / guardrails]
    SAND --> EXE[Execute tool]
    EXE --> RES[Result or error]
    RES --> LLM
```

---

## 13.3 OpenAI-style vs Claude-style tool use

Both implement the same loop; differences are in interface and emphasis:
- **OpenAI-style:** "function calling" / Assistants & Agents SDK — model returns `tool_calls`; you run them and return outputs; supports parallel tool calls and a built-in code interpreter / file search.
- **Claude-style:** tool use via the Messages API with `tool_use`/`tool_result` blocks; strong emphasis on **agentic, long-horizon tool use** (coding agents, computer use), extended thinking interleaved with tool calls, and careful tool-design guidance. Claude is specifically trained for multi-step agentic workflows.

In practice you target both via a thin abstraction (or a framework). The *concepts*—schemas, the act/observe loop, guardrails—are identical.

---

## 13.4 Planning patterns

- **ReAct:** interleave reasoning and acting step by step. Simple, robust, the default.
- **Plan-and-execute:** make a full plan first, then execute steps (optionally re-planning). Better for long tasks; fewer LLM calls.
- **Reflection/self-critique:** after acting, evaluate and retry (Part 11.4) — crucial for reliability (e.g., run tests, read errors, fix).
- **Hierarchical:** a manager/orchestrator agent decomposes goals and delegates to worker agents (→ multi-agent).

---

## 13.5 Multi-agent systems

Decompose a problem across **specialized agents** that collaborate—often a manager/orchestrator plus workers (researcher, coder, critic, etc.). Benefits: separation of concerns, specialized prompts/tools per role, parallelism, and a built-in critic/reviewer improving quality. Costs: more LLM calls (latency/$), coordination complexity, error propagation, and harder debugging.

```mermaid
flowchart TB
    ORCH[Orchestrator / Manager] --> RES[Researcher agent<br/>web + retrieval]
    ORCH --> COD[Coder agent<br/>code interpreter]
    ORCH --> CRIT[Critic agent<br/>reviews & tests]
    RES --> ORCH
    COD --> ORCH
    CRIT --> ORCH
    ORCH --> OUT[Final deliverable]
```

Common topologies: **supervisor/orchestrator-worker** (most robust), **pipeline/sequential** (assembly line), **debate/critic** (agents critique each other to converge on quality), **blackboard** (shared memory all agents read/write). Heuristic: start with a single well-equipped agent; add agents only when a clear role boundary improves reliability. Many "multi-agent" wins come simply from a **generator + critic** pair.

---

## 13.6 Autonomous workflows
Stringing it together: a goal triggers planning → tool-using execution → reflection/verification → delivery, possibly over many minutes and dozens of steps, with memory persisting state. Real examples: coding agents (read repo → edit → run tests → iterate), research agents (search → read → synthesize → cite), data agents (query → analyze → chart → report), computer-use agents (control a browser/OS). **Reliability engineering** dominates: timeouts, step limits, ret/backoff, state checkpointing, human-in-the-loop approvals, observability/tracing, and cost caps.

---

## 13.7 Frameworks compared

| Framework | Model | Best for | Style | Notes |
|---|---|---|---|---|
| **LangGraph** | graph of nodes/edges, explicit state | complex, controllable, stateful workflows | low-level, explicit | from LangChain; durable state, cycles, human-in-loop; production-favored |
| **AutoGen** (Microsoft) | conversational multi-agent | research, multi-agent collaboration, code execution | agents that "chat" | flexible group chat; strong code-exec |
| **CrewAI** | role-based crews (role/goal/backstory) | quick multi-agent prototypes | high-level, opinionated | fast to start; less control |
| **OpenAI Agents SDK** | agents + handoffs + guardrails + tracing | OpenAI-centric production agents | lightweight, primitives | successor to Swarm; built-in tracing |
| **Claude Agent SDK** | tool loop + subagents + MCP | long-horizon agentic + coding/computer use | code-first | built for Claude's agentic strengths |

```mermaid
flowchart LR
    LL[LangGraph<br/>explicit graph + state] 
    AG[AutoGen<br/>conversational agents]
    CR[CrewAI<br/>role-based crews]
    OA[OpenAI Agents SDK<br/>handoffs + guardrails]
    CL[Claude Agent SDK<br/>tools + MCP + subagents]
    LL -.most control.-> PROD[Production]
    CR -.fastest start.-> PROTO[Prototype]
```

**Choosing:** LangGraph when you need explicit control, durable state, and complex branching/cycles in production. CrewAI to prototype a multi-role team fast. AutoGen for research-y multi-agent and code-heavy collaboration. The vendor SDKs (OpenAI/Claude) when you're committed to that model and want first-party tooling, tracing, and the best tool-use behavior. Frameworks change fast — learn the *primitives* (the loop, tool schemas, state, guardrails) and any framework is a weekend.

### Build-your-own (so frameworks aren't magic)
```python
class Agent:
    def __init__(self, llm, tools, system, memory=None, max_steps=12):
        self.llm, self.tools, self.system = llm, tools, system
        self.memory, self.max_steps = memory, max_steps
    def run(self, goal):
        msgs = [{"role": "system", "content": self.system},
                {"role": "user", "content": goal}]
        for _ in range(self.max_steps):
            resp = self.llm.chat(msgs, tools=self.tools)     # may return tool_calls
            if resp.tool_calls:
                for call in resp.tool_calls:
                    out = self.safe_exec(call)               # validate + sandbox + run
                    msgs.append({"role": "tool", "name": call.name, "content": out})
            else:
                return resp.content                          # final answer
        return "stopped: step limit"
    def safe_exec(self, call):
        try:
            return str(self.tools[call.name](**call.args))
        except Exception as e:
            return f"ERROR: {e}"                              # model self-corrects from this
```

---

## 13.8 Industry, mistakes, papers, exercises

**Industry usage.** Coding agents (Claude Code, Cursor, Copilot agents, SWE-agent) are the breakout production use. Enterprises deploy research/ops/support agents. Evaluation is hard and crucial: task-completion benchmarks like **SWE-bench** (real GitHub issues), **WebArena**, **GAIA**, **τ-bench**. Production agents lean heavily on observability (LangSmith, traces), guardrails, and human approval gates.

**Common mistakes.**
- No step/cost limits → runaway loops burning money.
- Vague tool descriptions → wrong tool selection.
- Unsandboxed code/shell/file/financial actions → security disaster. Sandbox everything; require approval for irreversible actions.
- Too many tools → the model gets confused; keep the toolset tight.
- Over-engineering multi-agent when one agent + good tools suffices.
- No error feedback to the model → can't self-correct.
- Not persisting state → can't resume long tasks.
- Trusting agent output without verification (tests, checks).

**Research papers / resources.**
- Yao et al. (2022), *ReAct*; Schick et al. (2023), *Toolformer*.
- Shinn et al. (2023), *Reflexion*; Wang et al. (2023), *Voyager* (skills/procedural memory).
- Park et al. (2023), *Generative Agents*; Hong et al. (2023), *MetaGPT*.
- Jimenez et al. (2023), *SWE-bench*; Yang et al. (2024), *SWE-agent*.
- Anthropic, *Building Effective Agents* (essential practical guide); MCP spec.
- Framework docs: LangGraph, AutoGen, CrewAI, OpenAI Agents SDK, Claude Agent SDK.

**Exercises.**
1. Build the §13.7 agent with calculator + web-search + code-exec tools; solve a multi-step task.
2. Add reflection: after each tool result, have the agent assess progress and re-plan.
3. Add sandboxing + step/cost limits + a human-approval gate for a "delete file" tool.
4. Build a generator+critic pair and show it beats a single agent on a coding task.
5. Reimplement the same agent in LangGraph; compare control/ergonomics to your hand-rolled loop.

**Mini projects.**
1. **Coding assistant** (Capstone 4, Part 18): repo-aware agent that reads code, edits, runs tests, iterates on a real issue.
2. **Research agent:** decomposes a question, searches, reads, synthesizes a cited report.
3. **Multi-agent product team:** PM + engineer + reviewer agents that turn a spec into tested code (Capstone 5).

**Interview questions.**
- "What distinguishes an agent from a chatbot?"
- "Explain the ReAct loop and why feeding tool errors back matters."
- "How does function calling / structured tool use work end to end?"
- "When does multi-agent help vs hurt? Give a concrete decision."
- "How do you make agents safe and reliable in production?"
- "Compare LangGraph, AutoGen, CrewAI, and the vendor SDKs."
- "How would you evaluate an agent? What does SWE-bench measure?"

**Next:** [Part 14 — Multimodal AI](./part-14-multimodal.md). Beyond text: vision, image/audio/video generation.

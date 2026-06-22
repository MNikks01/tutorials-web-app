# AI Agent Patterns

**15+ common agent architecture patterns with when to use them, trade-offs, and code skeletons.**

---

## Pattern Index

| # | Pattern | Complexity | Best For |
|---|---|---|---|
| 1 | ReAct | Low | General-purpose agents |
| 2 | Plan-and-Execute | Medium | Multi-step tasks |
| 3 | Reflection | Medium | Quality-critical outputs |
| 4 | Tool-Use | Low | API and data integration |
| 5 | Router | Medium | Multi-domain queries |
| 6 | Supervisor | Medium | Multi-agent orchestration |
| 7 | Hierarchical | High | Complex organizations |
| 8 | Swarm | High | Dynamic task distribution |
| 9 | Map-Reduce | Medium | Parallel processing |
| 10 | Critic | Medium | Output validation |
| 11 | Debate | Medium | Balanced analysis |
| 12 | Human-in-the-Loop | Medium | High-stakes decisions |
| 13 | Fallback Chain | Low | Reliability |
| 14 | Cache-First | Low | Cost and latency optimization |
| 15 | Streaming Pipeline | Medium | Real-time UX |
| 16 | Self-Correcting | Medium | Code and data tasks |
| 17 | Retrieval Agent | Medium | Knowledge-intensive tasks |

---

## Pattern 1: ReAct (Reasoning + Acting)

### When to Use
- General-purpose agent tasks
- When the agent needs to decide dynamically which tools to use
- Tasks requiring interleaved reasoning and action

### Architecture

```
                    ┌──────────────┐
                    │   User Input │
                    └──────┬───────┘
                           │
                    ┌──────▼───────┐
               ┌───>│    Think     │
               │    │  (Reason)    │
               │    └──────┬───────┘
               │           │
               │    ┌──────▼───────┐
               │    │  Decide:     │
               │    │  Tool or     │──── Done? ──> Final Answer
               │    │  Answer?     │
               │    └──────┬───────┘
               │           │ Tool
               │    ┌──────▼───────┐
               │    │     Act      │
               │    │ (Call Tool)  │
               │    └──────┬───────┘
               │           │
               │    ┌──────▼───────┐
               │    │   Observe    │
               └────┤  (Get Result)│
                    └──────────────┘
```

### Trade-offs

| Pro | Con |
|---|---|
| Simple to implement | Can get stuck in loops |
| Flexible -- works for many tasks | Token-heavy (reasoning visible) |
| Easy to debug (reasoning is visible) | No upfront planning |
| Well-supported by all frameworks | Sequential execution only |

### Code Skeleton (TypeScript)

```typescript
interface Tool {
  name: string;
  description: string;
  execute: (args: Record<string, unknown>) => Promise<string>;
}

async function reactAgent(
  query: string,
  tools: Tool[],
  maxIterations: number = 10
): Promise<string> {
  const messages = [
    { role: "system", content: buildSystemPrompt(tools) },
    { role: "user", content: query }
  ];

  for (let i = 0; i < maxIterations; i++) {
    const response = await llm.chat(messages, {
      tools: tools.map(t => ({
        name: t.name,
        description: t.description
      }))
    });

    if (response.toolCalls.length === 0) {
      return response.content; // Final answer
    }

    for (const call of response.toolCalls) {
      const tool = tools.find(t => t.name === call.name);
      const result = await tool.execute(call.arguments);
      messages.push({ role: "tool", content: result, toolCallId: call.id });
    }
  }

  return "Max iterations reached. Here's what I found so far...";
}
```

---

## Pattern 2: Plan-and-Execute

### When to Use
- Complex multi-step tasks that benefit from upfront planning
- Tasks where the order of steps matters
- When you need progress tracking

### Architecture

```
    ┌──────────────┐
    │   User Input │
    └──────┬───────┘
           │
    ┌──────▼───────┐
    │   Planner    │──── Creates step-by-step plan
    └──────┬───────┘
           │
    ┌──────▼───────────────────────────┐
    │           Plan                    │
    │  Step 1: Research competitors     │
    │  Step 2: Analyze pricing          │
    │  Step 3: Draft comparison         │
    │  Step 4: Review and finalize      │
    └──────┬───────────────────────────┘
           │
    ┌──────▼───────┐     ┌──────────┐
    │   Executor   │────>│  Step 1  │──── Result
    │              │     └──────────┘      │
    │              │     ┌──────────┐      │
    │              │────>│  Step 2  │──── Result
    │              │     └──────────┘      │
    │              │          ...          │
    └──────┬───────┘                      │
           │                              │
    ┌──────▼───────┐                      │
    │  Re-planner  │<─────────────────────┘
    │  (if needed) │
    └──────┬───────┘
           │
    ┌──────▼───────┐
    │ Final Output │
    └──────────────┘
```

### Trade-offs

| Pro | Con |
|---|---|
| Better for complex tasks | Higher initial latency (planning step) |
| Progress tracking is natural | Plans can become stale |
| Can re-plan on failure | More LLM calls (planner + executor) |
| User can review plan before execution | Over-planning for simple tasks |

### Code Skeleton (TypeScript)

```typescript
interface Step {
  id: number;
  description: string;
  status: "pending" | "in_progress" | "completed" | "failed";
  result?: string;
}

async function planAndExecute(query: string): Promise<string> {
  // Phase 1: Plan
  const plan: Step[] = await planner.createPlan(query);

  // Phase 2: Execute each step
  for (const step of plan) {
    step.status = "in_progress";
    try {
      step.result = await executor.executeStep(step, plan);
      step.status = "completed";
    } catch (error) {
      step.status = "failed";
      // Phase 3: Re-plan if needed
      const newPlan = await planner.replan(query, plan, error);
      plan.splice(step.id, plan.length, ...newPlan);
    }
  }

  // Phase 4: Synthesize results
  return await synthesizer.compile(query, plan);
}
```

---

## Pattern 3: Reflection

### When to Use
- When output quality is critical
- Writing, analysis, and creative tasks
- When you want self-improvement without human feedback

### Architecture

```
    ┌──────────────┐
    │   User Input │
    └──────┬───────┘
           │
    ┌──────▼───────┐
    │   Generator  │──── Produces initial output
    └──────┬───────┘
           │
    ┌──────▼───────┐
    │   Reflector  │──── Critiques the output
    │              │     against criteria
    └──────┬───────┘
           │
           ├──── Good enough? ──> Final Output
           │
    ┌──────▼───────┐
    │   Generator  │──── Revises based on critique
    │   (Revision) │
    └──────┬───────┘
           │
           └──── Back to Reflector (max N times)
```

### Trade-offs

| Pro | Con |
|---|---|
| Higher quality outputs | 2-3x cost (multiple LLM calls) |
| Self-improving without training | Diminishing returns after 2-3 iterations |
| Catches errors and hallucinations | Higher latency |
| Auditable improvement process | Reflector can be wrong too |

### Code Skeleton (TypeScript)

```typescript
async function reflectiveAgent(
  query: string,
  criteria: string[],
  maxReflections: number = 3
): Promise<string> {
  let output = await generator.generate(query);

  for (let i = 0; i < maxReflections; i++) {
    const critique = await reflector.reflect(query, output, criteria);

    if (critique.isAcceptable) {
      return output;
    }

    output = await generator.revise(query, output, critique.feedback);
  }

  return output;
}
```

---

## Pattern 4: Tool-Use

### When to Use
- When the agent needs to interact with external systems
- API integrations, database queries, file operations
- The foundation of most production agents

### Architecture

```
    ┌──────────────┐
    │   User Input │
    └──────┬───────┘
           │
    ┌──────▼───────┐     ┌─────────────────────────┐
    │     LLM      │────>│    Tool Definitions     │
    │              │     │  - search_web()          │
    │  Decides     │     │  - query_database()      │
    │  which tool  │     │  - send_email()          │
    │  to call     │     │  - read_file()           │
    └──────┬───────┘     └─────────────────────────┘
           │
    ┌──────▼───────┐
    │  Tool Router │──── Validates args, checks permissions
    └──────┬───────┘
           │
    ┌──────▼───────┐
    │  Tool Exec   │──── Executes with error handling
    └──────┬───────┘
           │
    ┌──────▼───────┐
    │  Result back  │──── LLM incorporates result
    │  to LLM       │
    └──────────────┘
```

### Trade-offs

| Pro | Con |
|---|---|
| Extends LLM beyond text generation | Tool descriptions are critical (hard to get right) |
| Grounds responses in real data | Security risks (tool access control needed) |
| Well-supported by all providers | Error handling complexity |
| Composable and extensible | LLM may misuse tools |

### Code Skeleton (TypeScript)

```typescript
const tools = [
  {
    name: "search_database",
    description: "Search the product database. Use when user asks about products, pricing, or availability.",
    parameters: {
      type: "object",
      properties: {
        query: { type: "string", description: "Search query" },
        limit: { type: "number", description: "Max results", default: 5 }
      },
      required: ["query"]
    },
    execute: async ({ query, limit }) => {
      const results = await db.search(query, limit);
      return JSON.stringify(results);
    }
  }
];

// LLM generates: { name: "search_database", arguments: { query: "red shoes", limit: 3 } }
// Your code executes the tool and returns results to the LLM
```

---

## Pattern 5: Router

### When to Use
- Multi-domain applications (support + sales + technical)
- When different queries need different handling strategies
- To reduce prompt complexity by specializing

### Architecture

```
    ┌──────────────┐
    │   User Input │
    └──────┬───────┘
           │
    ┌──────▼───────┐
    │    Router    │──── Classifies intent/topic
    │    Agent     │
    └──────┬───────┘
           │
    ┌──────┼──────────────┬──────────────┐
    │      │              │              │
    ▼      ▼              ▼              ▼
┌──────┐┌──────┐   ┌──────────┐   ┌──────────┐
│ Tech ││Sales │   │ Support  │   │ General  │
│Agent ││Agent │   │  Agent   │   │  Agent   │
└──┬───┘└──┬───┘   └────┬─────┘   └────┬─────┘
   │       │             │              │
   └───────┴─────────────┴──────────────┘
                    │
             ┌──────▼───────┐
             │   Response   │
             └──────────────┘
```

### Trade-offs

| Pro | Con |
|---|---|
| Each agent has focused, shorter prompts | Router misclassification causes wrong agent |
| Easy to add new domains | Extra LLM call for routing |
| Better quality per domain | More complex system to maintain |
| Independent scaling per domain | Handling cross-domain queries is hard |

### Code Skeleton (TypeScript)

```typescript
const routes = {
  technical: { agent: techAgent, description: "Technical questions, debugging, how-to" },
  billing: { agent: billingAgent, description: "Billing, payments, subscriptions" },
  sales: { agent: salesAgent, description: "Pricing, plans, feature comparison" },
  general: { agent: generalAgent, description: "Everything else" }
};

async function routerAgent(query: string): Promise<string> {
  const classification = await llm.classify(query, Object.keys(routes));
  const route = routes[classification] || routes.general;
  return await route.agent.handle(query);
}
```

---

## Pattern 6: Supervisor

### When to Use
- Coordinating multiple specialized agents
- Tasks that decompose into subtasks for different specialists
- When you need centralized control and error handling

### Architecture

```
    ┌──────────────┐
    │   User Input │
    └──────┬───────┘
           │
    ┌──────▼────────────────────────────┐
    │          Supervisor Agent          │
    │                                    │
    │  1. Decomposes task               │
    │  2. Assigns to workers            │
    │  3. Monitors progress             │
    │  4. Handles failures              │
    │  5. Aggregates results            │
    └──┬─────────┬─────────┬────────────┘
       │         │         │
       ▼         ▼         ▼
    ┌──────┐ ┌──────┐ ┌──────┐
    │Worker│ │Worker│ │Worker│
    │  A   │ │  B   │ │  C   │
    │      │ │      │ │      │
    │Rsrch │ │Write │ │Review│
    └──┬───┘ └──┬───┘ └──┬───┘
       │         │         │
       └─────────┴─────────┘
                 │
          ┌──────▼───────┐
          │  Supervisor  │──── Aggregates
          │  compiles    │
          └──────────────┘
```

### Trade-offs

| Pro | Con |
|---|---|
| Clear control flow | Supervisor is a single point of failure |
| Centralized error handling | Supervisor prompt can get complex |
| Easy to add/remove workers | Sequential coordination (unless parallelized) |
| Worker agents are simple and focused | Higher total token usage |

### Code Skeleton (TypeScript)

```typescript
class SupervisorAgent {
  private workers: Map<string, WorkerAgent>;

  async handle(task: string): Promise<string> {
    const plan = await this.decompose(task);
    const results: Record<string, string> = {};

    for (const subtask of plan) {
      const worker = this.workers.get(subtask.assignee);
      try {
        results[subtask.id] = await worker.execute(subtask, results);
      } catch (error) {
        results[subtask.id] = await this.handleFailure(subtask, error, results);
      }
    }

    return await this.aggregate(task, results);
  }

  private async handleFailure(subtask, error, context): Promise<string> {
    // Retry, reassign, or skip with explanation
  }
}
```

---

## Pattern 7: Hierarchical

### When to Use
- Large, complex organizations of agents
- When tasks have multiple levels of decomposition
- Enterprise workflows with clear authority chains

### Architecture

```
                    ┌──────────────┐
                    │   Director   │
                    │    Agent     │
                    └──────┬───────┘
                           │
              ┌────────────┼────────────┐
              │            │            │
       ┌──────▼──────┐ ┌──▼──────┐ ┌──▼──────────┐
       │  Manager A  │ │Manager B│ │  Manager C   │
       │  (Research) │ │(Writing)│ │  (Review)    │
       └──────┬──────┘ └──┬──────┘ └──┬───────────┘
              │           │           │
         ┌────┼────┐   ┌──┼──┐    ┌──┼──┐
         │    │    │   │     │    │     │
         ▼    ▼    ▼   ▼     ▼    ▼     ▼
        W1   W2   W3  W4    W5   W6    W7
```

### Trade-offs

| Pro | Con |
|---|---|
| Scales to complex problems | High complexity and cost |
| Clear delegation and responsibility | Deep hierarchies add latency |
| Managers can specialize in coordination | Harder to debug |
| Mirrors real-world organizational patterns | Communication overhead |

---

## Pattern 8: Swarm

### When to Use
- Tasks that benefit from dynamic, adaptive agent allocation
- When you don't know upfront how many agents are needed
- Exploration tasks, creative generation, testing

### Architecture

```
    ┌──────────────┐
    │   User Input │
    └──────┬───────┘
           │
    ┌──────▼───────┐
    │   Spawner    │──── Determines needed agents
    └──────┬───────┘
           │
    ┌──────▼─────────────────────────────────┐
    │              Agent Pool                 │
    │                                         │
    │   ┌────┐  ┌────┐  ┌────┐  ┌────┐      │
    │   │ A1 │  │ A2 │  │ A3 │  │ A4 │      │
    │   └──┬─┘  └──┬─┘  └──┬─┘  └──┬─┘      │
    │      │       │       │       │          │
    │      └───────┴───┬───┴───────┘          │
    │                  │                      │
    │   Agents can spawn more agents          │
    │   Agents can hand off to each other     │
    │   Pool grows/shrinks dynamically        │
    │                                         │
    └──────────────────┬──────────────────────┘
                       │
                ┌──────▼───────┐
                │  Aggregator  │
                └──────────────┘
```

### Trade-offs

| Pro | Con |
|---|---|
| Highly adaptive | Hard to predict cost |
| Handles unknown complexity | Requires careful resource limits |
| Agents can specialize on-the-fly | Debugging is difficult |
| Good for exploration | Can spiral out of control without limits |

### Code Skeleton (TypeScript)

```typescript
class SwarmOrchestrator {
  private agents: Agent[] = [];
  private maxAgents: number = 10;

  async handle(task: string): Promise<string> {
    const initial = await this.spawnAgent("coordinator", task);
    this.agents.push(initial);

    while (this.hasActiveAgents()) {
      for (const agent of this.activeAgents()) {
        const result = await agent.step();

        if (result.type === "spawn" && this.agents.length < this.maxAgents) {
          const child = await this.spawnAgent(result.role, result.subtask);
          this.agents.push(child);
        } else if (result.type === "handoff") {
          await this.handoff(agent, result.targetAgent, result.context);
        } else if (result.type === "complete") {
          agent.status = "done";
        }
      }
    }

    return this.aggregate(this.agents.map(a => a.result));
  }
}
```

---

## Pattern 9: Map-Reduce

### When to Use
- Processing large datasets or many documents
- Tasks that can be parallelized (analyze each item independently)
- Summarization over large content

### Architecture

```
    ┌──────────────┐
    │   User Input │
    │ (N documents)│
    └──────┬───────┘
           │
    ┌──────▼───────┐
    │   Splitter   │──── Divides work into chunks
    └──────┬───────┘
           │
    ┌──────┼──────────────┬──────────────┐
    │      │              │              │    MAP PHASE
    ▼      ▼              ▼              ▼    (parallel)
┌──────┐┌──────┐   ┌──────────┐   ┌──────────┐
│Map 1 ││Map 2 │   │  Map 3   │   │  Map N   │
│Doc A ││Doc B │   │  Doc C   │   │  Doc N   │
└──┬───┘└──┬───┘   └────┬─────┘   └────┬─────┘
   │       │             │              │
   └───────┴─────────────┴──────────────┘
                    │
             ┌──────▼───────┐               REDUCE PHASE
             │   Reducer    │──── Combines results
             │  (Summarize) │
             └──────┬───────┘
                    │
             ┌──────▼───────┐
             │ Final Output │
             └──────────────┘
```

### Trade-offs

| Pro | Con |
|---|---|
| Parallelizable (fast) | Reduce step can lose nuance |
| Handles arbitrary scale | Independent processing misses cross-doc patterns |
| Each map is independent (simple) | Reducer prompt can be complex with many inputs |
| Cost scales linearly with input | Need to handle map failures gracefully |

### Code Skeleton (TypeScript)

```typescript
async function mapReduce<T>(
  items: T[],
  mapFn: (item: T) => Promise<string>,
  reduceFn: (results: string[]) => Promise<string>,
  concurrency: number = 5
): Promise<string> {
  // Map phase: process items in parallel with concurrency limit
  const mapResults = await pMap(items, mapFn, { concurrency });

  // Reduce phase: combine results
  if (mapResults.length > 20) {
    // Hierarchical reduce for many results
    const chunks = chunkArray(mapResults, 10);
    const intermediateResults = await pMap(
      chunks,
      (chunk) => reduceFn(chunk),
      { concurrency: 3 }
    );
    return reduceFn(intermediateResults);
  }

  return reduceFn(mapResults);
}
```

---

## Pattern 10: Critic

### When to Use
- Output validation and quality assurance
- When you need a second opinion on LLM output
- Catching hallucinations, factual errors, or format issues

### Architecture

```
    ┌──────────────┐
    │   User Input │
    └──────┬───────┘
           │
    ┌──────▼───────┐
    │   Generator  │
    └──────┬───────┘
           │
    ┌──────▼───────┐         ┌──────────────┐
    │    Critic    │────────>│   Criteria   │
    │              │         │ - Accuracy   │
    │  Evaluates   │         │ - Relevance  │
    │  output      │         │ - Format     │
    │  against     │         │ - Safety     │
    │  criteria    │         │ - Sources    │
    └──────┬───────┘         └──────────────┘
           │
           ├──── Pass ──> Output to user
           │
           └──── Fail ──> Back to Generator with feedback
```

### Trade-offs

| Pro | Con |
|---|---|
| Catches errors before user sees them | Doubles cost (two LLM calls minimum) |
| Improves consistency | Critic can be wrong or overly strict |
| Can enforce business rules | Adds latency |
| Different model can provide diverse perspective | May suppress valid but unconventional responses |

### Code Skeleton (TypeScript)

```typescript
interface CriticResult {
  pass: boolean;
  score: number;
  issues: { category: string; description: string; severity: "low" | "medium" | "high" }[];
}

async function criticPattern(query: string, maxAttempts: number = 3): Promise<string> {
  for (let i = 0; i < maxAttempts; i++) {
    const output = i === 0
      ? await generator.generate(query)
      : await generator.revise(query, previousOutput, feedback);

    const critique: CriticResult = await critic.evaluate(query, output);

    if (critique.pass || critique.score > 0.85) {
      return output;
    }

    previousOutput = output;
    feedback = critique.issues;
  }

  return previousOutput; // Best effort after max attempts
}
```

---

## Pattern 11: Debate

### When to Use
- Nuanced topics with multiple valid perspectives
- When you want balanced analysis
- Decision-making where you need to consider trade-offs

### Architecture

```
    ┌──────────────┐
    │   Question   │
    └──────┬───────┘
           │
    ┌──────┼──────────────┐
    │      │              │
    ▼      │              ▼
┌──────┐   │        ┌──────────┐
│Pro   │   │        │  Con     │
│Agent │   │        │  Agent   │
│      │   │        │          │
│Makes │   │        │Makes     │
│case  │   │        │counter   │
│FOR   │   │        │case      │
└──┬───┘   │        └────┬─────┘
   │       │             │
   │   ┌───▼────┐        │
   └──>│  Judge │<────────┘
       │  Agent │
       │        │
       │Weighs  │
       │both    │
       │sides   │
       └───┬────┘
           │
    ┌──────▼───────┐
    │  Balanced    │
    │  Conclusion  │
    └──────────────┘
```

### Trade-offs

| Pro | Con |
|---|---|
| Surfaces multiple perspectives | 3x+ cost (two debaters + judge) |
| Reduces single-viewpoint bias | Can feel artificial on simple questions |
| Good for advisory/analysis tasks | Debate can be superficial without domain grounding |
| Users see the reasoning from both sides | Higher latency |

---

## Pattern 12: Human-in-the-Loop

### When to Use
- High-stakes decisions (financial, medical, legal)
- Actions with side effects (sending emails, modifying data)
- Building trust during early deployment
- Compliance requirements

### Architecture

```
    ┌──────────────┐
    │   User Input │
    └──────┬───────┘
           │
    ┌──────▼───────┐
    │    Agent     │
    │   Process    │
    └──────┬───────┘
           │
    ┌──────▼───────┐
    │  Risk Check  │
    │              │
    │ Low Risk?    │──── Yes ──> Execute automatically
    │              │
    │ High Risk?   │──── Yes ──┐
    └──────────────┘           │
                               │
                        ┌──────▼───────┐
                        │   Human      │
                        │   Review     │
                        │              │
                        │ Approve?     │──── Yes ──> Execute
                        │              │
                        │ Reject?      │──── Yes ──> Cancel + explain
                        │              │
                        │ Modify?      │──── Yes ──> Execute modified
                        └──────────────┘
```

### Trade-offs

| Pro | Con |
|---|---|
| Safety for high-risk actions | Adds latency (human response time) |
| Builds user trust | Not scalable for high-volume |
| Catches agent mistakes | Requires approval UI and workflow |
| Compliance-friendly | Human is now a bottleneck |

### Code Skeleton (TypeScript)

```typescript
enum RiskLevel { LOW = "low", MEDIUM = "medium", HIGH = "high" }

async function humanInTheLoop(action: AgentAction): Promise<ActionResult> {
  const risk = assessRisk(action);

  if (risk === RiskLevel.LOW) {
    return await executeAction(action);
  }

  // Request human approval
  const approval = await requestApproval({
    action: action.description,
    risk: risk,
    context: action.context,
    timeout: 300_000 // 5 minutes
  });

  switch (approval.decision) {
    case "approve":
      return await executeAction(action);
    case "reject":
      return { status: "rejected", reason: approval.reason };
    case "modify":
      return await executeAction(approval.modifiedAction);
    case "timeout":
      return { status: "timeout", fallback: "Action queued for review" };
  }
}
```

---

## Pattern 13: Fallback Chain

### When to Use
- When reliability is critical
- Multi-provider setups for resilience
- Graceful degradation under failure

### Architecture

```
    ┌──────────────┐
    │   User Input │
    └──────┬───────┘
           │
    ┌──────▼───────┐
    │  Primary     │──── Success ──> Return result
    │  (GPT-4o)    │
    │              │──── Fail
    └──────┬───────┘       │
           │               │
    ┌──────▼───────┐       │
    │  Secondary   │<──────┘
    │  (Claude)    │──── Success ──> Return result
    │              │
    │              │──── Fail
    └──────┬───────┘       │
           │               │
    ┌──────▼───────┐       │
    │  Tertiary    │<──────┘
    │  (Local LLM) │──── Success ──> Return result
    │              │
    │              │──── Fail
    └──────┬───────┘       │
           │               │
    ┌──────▼───────┐       │
    │   Static     │<──────┘
    │   Fallback   │──── "I'm unable to process this right now"
    └──────────────┘
```

### Trade-offs

| Pro | Con |
|---|---|
| High availability | Prompt compatibility across providers |
| Graceful degradation | Different models may behave differently |
| Cost optimization (cheaper fallbacks) | Need to maintain multiple integrations |
| Simple to implement | Fallback quality may be lower |

### Code Skeleton (TypeScript)

```typescript
const providers = [
  { name: "openai", model: "gpt-4o", priority: 1 },
  { name: "anthropic", model: "claude-sonnet", priority: 2 },
  { name: "local", model: "llama3", priority: 3 }
];

async function fallbackChain(messages: Message[]): Promise<string> {
  for (const provider of providers) {
    try {
      const result = await callProvider(provider, messages, { timeout: 30_000 });
      return result;
    } catch (error) {
      logger.warn(`Provider ${provider.name} failed: ${error.message}`);
      metrics.increment(`fallback.${provider.name}.failure`);
      continue;
    }
  }

  // All providers failed
  metrics.increment("fallback.all_failed");
  return "I'm temporarily unable to process your request. Please try again shortly.";
}
```

---

## Pattern 14: Cache-First

### When to Use
- High-traffic applications with repeated queries
- Cost reduction is a priority
- Latency-sensitive applications

### Architecture

```
    ┌──────────────┐
    │   User Input │
    └──────┬───────┘
           │
    ┌──────▼───────┐
    │  Exact Cache │──── Hit ──> Return cached result
    │  (hash key)  │
    └──────┬───────┘
           │ Miss
    ┌──────▼───────┐
    │  Semantic    │──── Hit (similarity > 0.95) ──> Return cached
    │  Cache       │
    │  (embedding) │
    └──────┬───────┘
           │ Miss
    ┌──────▼───────┐
    │  LLM Call    │──── Generate response
    └──────┬───────┘
           │
    ┌──────▼───────┐
    │  Store in    │──── Cache for future queries
    │  Cache       │
    └──────┬───────┘
           │
    ┌──────▼───────┐
    │   Response   │
    └──────────────┘
```

### Trade-offs

| Pro | Con |
|---|---|
| Dramatic cost reduction (30-60%) | Stale cache returns outdated info |
| Lower latency for cache hits | Semantic similarity threshold tuning |
| Reduces load on LLM APIs | Cache storage costs |
| Predictable cost at scale | Cache invalidation is hard |

### Code Skeleton (TypeScript)

```typescript
class CacheFirstAgent {
  private exactCache: Map<string, CachedResponse>;
  private semanticCache: VectorStore;

  async handle(query: string): Promise<string> {
    // Layer 1: Exact match
    const exactKey = hashQuery(query);
    const exactHit = this.exactCache.get(exactKey);
    if (exactHit && !isExpired(exactHit)) {
      metrics.increment("cache.exact_hit");
      return exactHit.response;
    }

    // Layer 2: Semantic match
    const embedding = await embed(query);
    const semanticHit = await this.semanticCache.search(embedding, {
      threshold: 0.95,
      limit: 1
    });
    if (semanticHit) {
      metrics.increment("cache.semantic_hit");
      return semanticHit.response;
    }

    // Layer 3: LLM call
    metrics.increment("cache.miss");
    const response = await this.agent.handle(query);

    // Store in both caches
    this.exactCache.set(exactKey, { response, timestamp: Date.now() });
    await this.semanticCache.upsert(embedding, { response, query });

    return response;
  }
}
```

---

## Pattern 15: Streaming Pipeline

### When to Use
- Chat interfaces where perceived latency matters
- Long-running tasks that benefit from progressive output
- When users need to see progress

### Architecture

```
    ┌──────────────┐
    │   User Input │
    └──────┬───────┘
           │
    ┌──────▼───────┐     ┌──────────────────────────┐
    │    Agent     │────>│  Status: "Searching..."   │──> User sees
    │   Process    │     └──────────────────────────┘    immediately
    │              │
    │  Step 1:     │     ┌──────────────────────────┐
    │  Search      │────>│  Status: "Found 5 docs"  │──> User sees
    │              │     └──────────────────────────┘
    │  Step 2:     │
    │  Analyze     │     ┌──────────────────────────┐
    │              │────>│  Status: "Analyzing..."   │──> User sees
    │  Step 3:     │     └──────────────────────────┘
    │  Generate    │
    │              │     ┌──────────────────────────┐
    │              │────>│  Streaming tokens...      │──> User sees
    └──────────────┘     │  "Based on my research..." │   token by
                         └──────────────────────────┘    token
```

### Trade-offs

| Pro | Con |
|---|---|
| Much better perceived latency | More complex client-side code |
| Users see progress (trust) | Harder to cache streamed responses |
| Can cancel mid-stream (save cost) | Error handling during stream is complex |
| Natural for chat UX | Some models don't support streaming well |

### Code Skeleton (TypeScript)

```typescript
async function* streamingAgent(query: string): AsyncGenerator<StreamEvent> {
  yield { type: "status", message: "Understanding your question..." };

  const plan = await planner.createPlan(query);
  yield { type: "plan", steps: plan.map(s => s.description) };

  for (const step of plan) {
    yield { type: "status", message: `Working on: ${step.description}` };

    if (step.requiresTool) {
      const result = await executeTool(step.tool, step.args);
      yield { type: "tool_result", tool: step.tool, summary: result.summary };
    }
  }

  yield { type: "status", message: "Composing response..." };

  const stream = await llm.streamChat(buildFinalPrompt(query, plan));
  for await (const token of stream) {
    yield { type: "token", content: token };
  }

  yield { type: "done" };
}
```

---

## Pattern 16: Self-Correcting

### When to Use
- Code generation and execution
- Data transformation tasks
- Any task where output can be programmatically validated

### Architecture

```
    ┌──────────────┐
    │   User Input │
    └──────┬───────┘
           │
    ┌──────▼───────┐
    │   Generate   │──── Produce initial output (code, data, etc.)
    └──────┬───────┘
           │
    ┌──────▼───────┐
    │   Validate   │──── Run tests, check constraints, execute
    └──────┬───────┘
           │
           ├──── Pass ──> Return output
           │
    ┌──────▼───────┐
    │   Diagnose   │──── Analyze error messages, test failures
    └──────┬───────┘
           │
    ┌──────▼───────┐
    │     Fix      │──── Generate corrected version
    └──────┬───────┘
           │
           └──── Back to Validate (max N attempts)
```

### Trade-offs

| Pro | Con |
|---|---|
| Handles trial-and-error tasks well | Multiple iterations = higher cost |
| Leverages concrete error feedback | Can get stuck on the same error |
| High success rate for code tasks | Requires programmatic validation |
| Self-improving within a session | Doesn't work for tasks without clear pass/fail |

---

## Pattern 17: Retrieval Agent (Agentic RAG)

### When to Use
- Knowledge-intensive tasks where simple RAG is insufficient
- When the agent needs to decide whether, what, and how to retrieve
- Multi-source retrieval with adaptive strategies

### Architecture

```
    ┌──────────────┐
    │   User Query │
    └──────┬───────┘
           │
    ┌──────▼───────┐
    │  Query       │──── Does this need retrieval?
    │  Analyzer    │
    └──────┬───────┘
           │
    ┌──────┼──────────────┬──────────────┐
    │      │              │              │
    ▼      ▼              ▼              ▼
┌──────┐┌────────┐  ┌──────────┐  ┌──────────┐
│Vector││Keyword │  │   Web    │  │   SQL    │
│Search││Search  │  │  Search  │  │  Query   │
└──┬───┘└──┬─────┘  └────┬─────┘  └────┬─────┘
   │       │              │              │
   └───────┴──────────────┴──────────────┘
                    │
             ┌──────▼───────┐
             │  Relevance   │──── Are results sufficient?
             │  Checker     │
             └──────┬───────┘
                    │
                    ├──── No ──> Reformulate query, try again
                    │
             ┌──────▼───────┐
             │   Generate   │──── Synthesize answer with citations
             │   with       │
             │   Sources    │
             └──────────────┘
```

### Trade-offs

| Pro | Con |
|---|---|
| Much higher recall than static RAG | More LLM calls (query analysis, relevance check) |
| Adapts retrieval strategy per query | Longer processing time |
| Multi-source synthesis | Complexity to implement and debug |
| Self-corrects on bad retrievals | Cost scales with retrieval iterations |

---

## Combining Patterns

Most production agents combine multiple patterns. Common combinations:

```
Customer Support Agent:
  Router + Tool-Use + Human-in-the-Loop + Fallback Chain

Research Agent:
  Plan-and-Execute + Map-Reduce + Reflection + Retrieval Agent

Code Assistant:
  ReAct + Self-Correcting + Streaming Pipeline

Content Pipeline:
  Supervisor + Map-Reduce + Critic + Cache-First

Enterprise Assistant:
  Router + Supervisor + Human-in-the-Loop + Cache-First + Fallback Chain
```

### Pattern Selection Decision Tree

```
Is the task simple and well-defined?
├── Yes --> ReAct or Tool-Use
└── No, it's complex
    ├── Can it be parallelized?
    │   ├── Yes --> Map-Reduce
    │   └── No --> Plan-and-Execute
    ├── Does it need multiple specialists?
    │   ├── Yes, with clear hierarchy --> Supervisor or Hierarchical
    │   └── Yes, dynamic --> Swarm
    ├── Is output quality critical?
    │   ├── Yes --> Add Reflection or Critic
    │   └── No --> Skip
    ├── Is it high-stakes?
    │   └── Yes --> Add Human-in-the-Loop
    ├── Is reliability critical?
    │   └── Yes --> Add Fallback Chain
    └── Is cost/latency important?
        └── Yes --> Add Cache-First
```

---

*These patterns are building blocks. The art of AI agent engineering is knowing which patterns to combine for your specific use case.*

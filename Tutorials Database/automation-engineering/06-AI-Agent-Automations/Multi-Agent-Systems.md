# Multi-Agent Systems

## Why Single Agents Aren't Enough

A single agent has fundamental limitations:
- **Context window overflow**: Complex tasks accumulate too much history
- **Role confusion**: An agent told to be both researcher and critic does neither well
- **No parallelism**: Sequential tool calls create long latency
- **Single point of failure**: One bad decision derails the whole task

Multi-agent systems solve these by splitting work across specialized agents that collaborate. Just like a team of humans — each expert in their domain — a well-designed multi-agent system produces better results than one generalist agent trying to do everything.

```
Single Agent (overloaded):
┌─────────────────────────────────────────┐
│  "You are a researcher, writer, editor, │
│   fact-checker, SEO expert, and project │
│   manager. Write me a blog post."       │
│                                         │
│   → Mediocre at everything              │
└─────────────────────────────────────────┘

Multi-Agent System:
┌──────────┐  ┌──────────┐  ┌──────────┐
│ Research │→ │  Writer  │→ │  Critic  │
│  Agent   │  │  Agent   │  │  Agent   │
└──────────┘  └──────────┘  └──────────┘
   Expert        Expert        Expert
   at one        at one        at one
   thing         thing         thing
```

---

## Core Orchestration Patterns

### Pattern 1: Supervisor / Worker

A supervisor agent coordinates a team of worker agents. The supervisor receives the high-level goal, decomposes it, assigns tasks to workers, and aggregates results.

```
┌──────────────────────────────────────────────────────┐
│                   SUPERVISOR PATTERN                  │
│                                                       │
│              ┌─────────────────┐                     │
│              │   SUPERVISOR    │                     │
│              │   AGENT         │                     │
│              │  (orchestrates) │                     │
│              └────────┬────────┘                     │
│                       │                              │
│          ┌────────────┼────────────┐                 │
│          ▼            ▼            ▼                 │
│   ┌────────────┐ ┌─────────┐ ┌─────────┐           │
│   │  Research  │ │  Write  │ │ Review  │           │
│   │  Worker    │ │  Worker │ │ Worker  │           │
│   └────────────┘ └─────────┘ └─────────┘           │
│                                                       │
│  Supervisor decides: which agent to call, in what    │
│  order, with what input, and when to stop            │
└──────────────────────────────────────────────────────┘
```

The supervisor prompt is the key:
```
You are a project manager coordinating a team of specialist agents.
Available workers:
- research_agent: Finds and summarizes information on any topic
- writer_agent: Creates written content given a brief and research
- review_agent: Checks content for quality, accuracy, and style

Your job:
1. Analyze the user's request
2. Create a plan (which agents to use, in what order)
3. Execute the plan step by step, passing results between agents
4. Aggregate the final output

Always think about what each agent needs as input before calling them.
```

### Pattern 2: Sequential Handoff (Pipeline)

Agents work in sequence, each passing their output as input to the next. Simple, predictable, great for linear processes.

```
┌──────────────────────────────────────────────────────┐
│                  SEQUENTIAL PIPELINE                  │
│                                                       │
│  Input                                               │
│    │                                                  │
│    ▼                                                  │
│  ┌─────────┐   result   ┌─────────┐   result        │
│  │ Agent 1 │──────────▶ │ Agent 2 │──────────▶ ...  │
│  │(Research)│           │ (Write) │                  │
│  └─────────┘           └─────────┘                   │
│                                          │            │
│                                          ▼            │
│                                    ┌─────────┐       │
│                                    │ Agent N │       │
│                                    │ (Review)│       │
│                                    └─────────┘       │
│                                          │            │
│                                          ▼            │
│                                       Output          │
└──────────────────────────────────────────────────────┘
```

Best for: content creation pipelines, data processing chains, document review workflows.

### Pattern 3: Parallel Execution

Multiple agents work simultaneously on different aspects of a problem. Results are aggregated afterward.

```
┌──────────────────────────────────────────────────────┐
│                   PARALLEL EXECUTION                  │
│                                                       │
│                      Input                           │
│                        │                             │
│           ┌────────────┼────────────┐               │
│           ▼            ▼            ▼               │
│     ┌──────────┐ ┌──────────┐ ┌──────────┐         │
│     │ Agent A  │ │ Agent B  │ │ Agent C  │         │
│     │(Topic 1) │ │(Topic 2) │ │(Topic 3) │         │
│     └──────────┘ └──────────┘ └──────────┘         │
│           │            │            │               │
│           └────────────┼────────────┘               │
│                        ▼                            │
│                  ┌──────────┐                        │
│                  │Aggregator│                        │
│                  │  Agent   │                        │
│                  └──────────┘                        │
│                        │                            │
│                        ▼                            │
│                     Output                          │
└──────────────────────────────────────────────────────┘
```

Best for: competitive analysis (research multiple companies simultaneously), content localization (translate to multiple languages in parallel), multi-source data aggregation.

### Pattern 4: Critic / Refinement Loop

An agent produces output, a critic evaluates it, and the original agent refines based on feedback. Loops until quality threshold is met.

```
┌──────────────────────────────────────────────────────┐
│                CRITIC / REFINEMENT LOOP               │
│                                                       │
│   Input ──▶ ┌─────────────┐                         │
│             │   Creator   │◀──── Feedback ─────┐    │
│             │   Agent     │                    │    │
│             └──────┬──────┘                    │    │
│                    │ Draft                      │    │
│                    ▼                            │    │
│             ┌─────────────┐                    │    │
│             │   Critic    │                    │    │
│             │   Agent     │                    │    │
│             └──────┬──────┘                    │    │
│                    │                            │    │
│             ┌──────┴──────┐                    │    │
│             │             │                    │    │
│          Approved?     Rejected?               │    │
│             │             │                    │    │
│             ▼             └────────────────────┘    │
│           Output                                     │
└──────────────────────────────────────────────────────┘
```

### Pattern 5: Crew / Team (Collaborative)

Agents communicate with each other directly — not just top-down. Any agent can address any other. Good for complex problem-solving where the solution path isn't known upfront.

```
┌──────────────────────────────────────────────────────┐
│                   CREW PATTERN                        │
│                                                       │
│   ┌──────────┐  ←→  ┌──────────┐                   │
│   │ Research │       │ Analyst  │                   │
│   │ Agent    │  ←→  │  Agent   │                   │
│   └──────────┘       └──────────┘                   │
│         ↕                  ↕                         │
│   ┌──────────┐  ←→  ┌──────────┐                   │
│   │  Writer  │       │  Fact   │                   │
│   │  Agent   │       │ Checker │                   │
│   └──────────┘       └──────────┘                   │
│                                                       │
│  Each agent can request help from any other agent    │
└──────────────────────────────────────────────────────┘
```

---

## Specialized Agent Roles

### The Researcher Agent

Specialized in finding, gathering, and structuring information.

```
System Prompt: Researcher

You are a specialist in finding accurate, current information.

Your capabilities:
- Web search (multiple queries per topic)
- Reading full web pages
- Wikipedia lookups
- Academic/news database queries

Your output format is always structured:
{
  "topic": "what was researched",
  "key_findings": ["finding 1", "finding 2", ...],
  "sources": ["url1", "url2", ...],
  "confidence": "high|medium|low",
  "gaps": ["what couldn't be confirmed"]
}

Do not interpret or editorialize. Gather facts only.
Never fabricate sources. If you can't find something, say so.
```

### The Writer Agent

Specialized in generating polished, audience-appropriate content.

```
System Prompt: Writer

You are a specialist in creating high-quality written content.

You will receive:
- A content brief (tone, audience, format, length)
- Research findings from the researcher agent
- Style guidelines

Your job is ONLY to write. Do not do additional research.
If the research is insufficient, say what's missing instead of guessing.

Always output in the requested format.
Match the tone precisely (formal/casual/technical/conversational).
```

### The Critic Agent

Specialized in finding problems, inconsistencies, and quality issues.

```
System Prompt: Critic

You are a specialist in quality review. Your job is to find problems.

Review the submitted content for:
1. Factual accuracy (flag any claims that seem uncertain)
2. Logical consistency (do arguments follow from evidence?)
3. Completeness (are there obvious gaps?)
4. Tone/style fit (does it match the brief?)
5. Clarity (are there confusing passages?)

Output format:
{
  "verdict": "approved|needs_revision|rejected",
  "score": 0-100,
  "issues": [
    {"severity": "critical|major|minor", "location": "...", "issue": "...", "suggestion": "..."}
  ],
  "strengths": ["what is working well"]
}

Be specific. "This is unclear" is not useful. "Paragraph 3 assumes the reader knows X, which isn't defined" is useful.
```

---

## Implementing Multi-Agent Systems in n8n

n8n doesn't have a native "multi-agent" node, but you can implement all the patterns using combinations of:
- AI Agent nodes (one per agent)
- Code nodes (for routing and aggregation)
- Sub-workflows (for modularity)
- HTTP Request nodes (for calling n8n APIs to trigger sub-workflows)

### Pattern: Sequential Handoff in n8n

```
[Trigger] → [Research Agent] → [Writer Agent] → [Critic Agent] → [Output]
```

Each agent is a separate AI Agent node. Pass data between them using n8n's standard data flow. The key is structuring the output of each agent so the next agent receives clean input.

```javascript
// Code node between Research Agent and Writer Agent
// Transform researcher output into writer brief

const researchOutput = $input.first().json.output;

// The research agent returns a structured JSON in its text
// Parse it out (or instruct the agent to output valid JSON)
let research;
try {
  // Try to extract JSON from the agent's output
  const jsonMatch = researchOutput.match(/\{[\s\S]*\}/);
  research = jsonMatch ? JSON.parse(jsonMatch[0]) : { raw: researchOutput };
} catch (e) {
  research = { raw: researchOutput };
}

// Build the writer's brief
return [{
  json: {
    // This becomes the "chatInput" for the Writer Agent
    chatInput: `Please write a 800-word blog post based on this research:

RESEARCH FINDINGS:
${JSON.stringify(research, null, 2)}

BRIEF:
- Audience: Technical developers
- Tone: Informative but engaging
- Format: Blog post with H2 headings
- Include: At least 3 specific examples from the research
- Do not include: Source URLs in the body (add as references at the end)`
  }
}];
```

### Pattern: Supervisor in n8n

The supervisor is an AI Agent node with a special system prompt and tools that call the other agents:

```javascript
// Code Tool: call_research_agent
// This is a tool available to the Supervisor agent
// The supervisor calls this when it needs research done

const topic = $input.first().json.topic;
const depth = $input.first().json.depth || 'standard'; // standard or deep

// Trigger the research sub-workflow via n8n webhook
const response = await $http.request({
  method: 'POST',
  url: process.env.N8N_RESEARCH_WORKFLOW_WEBHOOK,
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({
    topic: topic,
    depth: depth,
    maxSources: depth === 'deep' ? 10 : 5
  })
});

return [{
  json: {
    research_results: response.body,
    topic: topic
  }
}];
```

### Pattern: Parallel Execution in n8n

Use the Split in Batches node to fan out to multiple agents, then merge results:

```javascript
// Code node: Prepare parallel tasks
// Input: { topics: ["AI", "Blockchain", "Quantum Computing"] }

const topics = $input.first().json.topics;

// Return each topic as a separate item — n8n will process them in parallel
// if you connect to a node with "Execute Once for Each Item" disabled
return topics.map(topic => ({
  json: {
    chatInput: `Research this topic and provide a 200-word summary: ${topic}`,
    topic: topic
  }
}));
```

```javascript
// Code node: Aggregate parallel results
// This runs after all parallel agent executions complete

const results = $input.all();

const aggregated = results.map(item => ({
  topic: item.json.topic,
  summary: item.json.output
}));

// Now pass to a final synthesis agent or just format the output
return [{
  json: {
    all_summaries: aggregated,
    count: aggregated.length,
    topics: aggregated.map(r => r.topic)
  }
}];
```

---

## Complete Example: Content Marketing Pipeline

This multi-agent pipeline produces a full blog post:
1. **Planner Agent**: Breaks down the topic into an outline
2. **Research Agent**: Gathers facts for each section
3. **Writer Agent**: Writes the full post
4. **SEO Agent**: Optimizes for search
5. **Editor Agent**: Final polish and quality check

```
Architecture:
                    ┌──────────────────────────────────┐
Input Topic         │     CONTENT PIPELINE             │
     │              │                                  │
     ▼              │  ┌─────────┐                    │
┌─────────┐         │  │ Planner │ → Outline          │
│ Webhook │────────▶│  └─────────┘        │           │
└─────────┘         │                     ▼           │
                    │            ┌──────────────┐     │
                    │            │   Research   │     │
                    │            │   Agent      │     │
                    │            └──────┬───────┘     │
                    │                   │ Research     │
                    │                   ▼              │
                    │            ┌──────────────┐     │
                    │            │    Writer    │     │
                    │            │    Agent     │     │
                    │            └──────┬───────┘     │
                    │                   │ Draft        │
                    │          ┌────────┴────────┐    │
                    │          ▼                 ▼    │
                    │    ┌──────────┐    ┌──────────┐ │
                    │    │   SEO    │    │  Editor  │ │
                    │    │  Agent   │    │  Agent   │ │
                    │    └──────────┘    └──────────┘ │
                    │          │                 │    │
                    │          └────────┬────────┘    │
                    │                   ▼              │
                    │            ┌──────────────┐     │
                    │            │  Final Post  │     │
                    │            └──────────────┘     │
                    └──────────────────────────────────┘
```

### Planner Agent Prompt

```
You are a content strategist. Given a blog post topic, create a detailed outline.

Output exactly this JSON structure:
{
  "title": "Compelling SEO-optimized title",
  "target_audience": "Who this is for",
  "main_angle": "The unique perspective/hook",
  "sections": [
    {
      "heading": "H2 heading",
      "key_points": ["point 1", "point 2", "point 3"],
      "research_needed": "What facts/data we need for this section",
      "word_count_target": 150
    }
  ],
  "total_word_count": 800,
  "keywords": ["primary keyword", "secondary 1", "secondary 2"]
}
```

### SEO Agent Prompt

```
You are an SEO specialist. You receive a draft blog post and improve it for search.

Changes to make:
1. Ensure primary keyword appears in: title, first 100 words, at least 2 H2s
2. Add semantic keywords naturally (don't stuff)
3. Improve meta description (155 chars max, includes primary keyword)
4. Check internal linking opportunities (flag them, don't insert actual links)
5. Optimize H2/H3 structure for featured snippets

Output the full revised post, then append:
---SEO NOTES---
[What you changed and why]
[Keyword density: X%]
[Readability score estimate: X/100]
```

---

## Agent Communication: Passing State

The hardest part of multi-agent systems is managing shared state. Here's a pattern for a shared "workspace" that all agents can read and update:

```javascript
// Shared workspace pattern using a simple object
// passed through the workflow

// Initialize at workflow start
const workspace = {
  task_id: `task_${Date.now()}`,
  original_request: $input.first().json.request,
  status: 'started',
  agents_completed: [],
  artifacts: {}  // Each agent stores its output here
};

// Agent 1 output goes into workspace.artifacts.research
// Agent 2 reads workspace.artifacts.research and writes workspace.artifacts.draft
// etc.

// At each step:
const currentWorkspace = $input.first().json.workspace;
currentWorkspace.artifacts.research = researchOutput;
currentWorkspace.agents_completed.push('researcher');
currentWorkspace.status = 'research_complete';

return [{
  json: { workspace: currentWorkspace }
}];
```

---

## Common Mistakes

### Mistake 1: Too many agents
Start with 2-3 agents. Every agent adds latency and complexity. Ask: "Could one good agent handle this?"

### Mistake 2: Agents that don't trust each other
If Agent B second-guesses everything Agent A produced, you have an alignment problem in your prompts. Each agent should trust its inputs and focus on its specialty.

### Mistake 3: No error propagation
If Agent 2 fails, Agent 3 needs to know. Build error state into your workspace object and check it at each step.

### Mistake 4: Circular dependencies
Agent A waits for Agent B waits for Agent A. Map out your agent dependencies before building.

### Mistake 5: Inconsistent output formats
Each agent must output a consistent, parseable format. Use JSON with a defined schema. Validate it after each agent.

---

## Further Reading

- [CrewAI Documentation](https://docs.crewai.com/) — popular Python framework for multi-agent systems
- [AutoGen](https://microsoft.github.io/autogen/) — Microsoft's multi-agent framework
- [LangGraph](https://langchain-ai.github.io/langgraph/) — graph-based multi-agent orchestration
- [Agents as Microservices](https://www.anthropic.com/research/building-effective-agents) — Anthropic's guide

# Planning Agents

## Why Planning Matters

A reactive agent just does the next obvious thing. A planning agent thinks ahead: "What does success look like? What are the steps to get there? What could go wrong?"

Without planning, complex multi-step tasks fall apart:

```
Reactive Agent (no planning):
Task: "Write a content marketing campaign for our new product launch"
→ Immediately starts writing random content
→ Misses key audience considerations
→ Creates inconsistent messaging
→ Forgets to include CTAs
→ Results in a mess

Planning Agent:
Task: "Write a content marketing campaign for our new product launch"
→ Step 1: Research target audience and competitors
→ Step 2: Define core messaging and value props
→ Step 3: Create content calendar
→ Step 4: Write each content piece
→ Step 5: Review for consistency
→ Results in a coherent campaign
```

Planning is what separates agents that can handle genuinely complex tasks from agents that only work on simple, well-defined ones.

---

## Task Decomposition Strategies

### Top-Down Decomposition

Start with the goal, break it into sub-goals, break those into tasks, break those into steps.

```
Goal: Launch a new product feature
├── Sub-goal 1: Create marketing materials
│   ├── Task 1.1: Research target audience
│   ├── Task 1.2: Write landing page copy
│   └── Task 1.3: Create social media content
├── Sub-goal 2: Technical documentation
│   ├── Task 2.1: Write API docs
│   ├── Task 2.2: Create code examples
│   └── Task 2.3: Update changelog
└── Sub-goal 3: Internal enablement
    ├── Task 3.1: Train support team
    └── Task 3.2: Update sales deck
```

### Bottom-Up Decomposition

Identify the atomic tasks first, then group them into logical phases.

```
Atomic tasks (identified first):
- Write email subject lines
- Research competitor pricing
- Create feature comparison table
- Record demo video
- Write press release
- Update pricing page
- Train support team
- Schedule launch tweets

Grouped into phases:
Phase 1 (Pre-launch): research, comparison, pricing update
Phase 2 (Launch day): press release, tweets, email
Phase 3 (Post-launch): demo video, support training
```

### Constraint-Based Decomposition

Start with constraints (deadline, dependencies, resources) and work backward.

```
Constraint: Launch in 2 weeks
Dependency map:
  Landing page REQUIRES: copy + design + dev
  Email campaign REQUIRES: landing page URL + email list
  Social media REQUIRES: landing page URL + graphics

Therefore:
  Week 1: copy, design, dev (landing page)
  Week 2: email campaign, social media (depend on landing page)
```

---

## The Plan-and-Execute Pattern

The most reliable planning pattern. Two-phase: plan everything first, then execute step by step.

```
┌──────────────────────────────────────────────────────────────┐
│                  PLAN-AND-EXECUTE PATTERN                     │
│                                                              │
│  Phase 1: PLANNING                                           │
│  ┌─────────────────────────────────────────────────────┐    │
│  │  Input: High-level goal                             │    │
│  │                                                     │    │
│  │  Planner LLM:                                       │    │
│  │  1. Analyze the goal                                │    │
│  │  2. Identify required steps                         │    │
│  │  3. Determine dependencies                          │    │
│  │  4. Output: Ordered task list with details          │    │
│  └─────────────────────────────────────────────────────┘    │
│                          │                                   │
│                          ▼                                   │
│  Phase 2: EXECUTION                                          │
│  ┌─────────────────────────────────────────────────────┐    │
│  │  For each task in the plan:                         │    │
│  │  1. Read current task + all prior results           │    │
│  │  2. Executor LLM completes the task                 │    │
│  │  3. Validate result                                 │    │
│  │  4. If failed → replan or retry                     │    │
│  │  5. Store result for subsequent steps               │    │
│  └─────────────────────────────────────────────────────┘    │
│                          │                                   │
│                          ▼                                   │
│                   Final Output                               │
└──────────────────────────────────────────────────────────────┘
```

### Planner Prompt

```
You are a task planning specialist. Given a complex goal, create a detailed execution plan.

Goal: {goal}
Available tools: {tool_list}
Constraints: {constraints}

Create an execution plan as a JSON array of steps:
[
  {
    "step_id": 1,
    "title": "Short descriptive title",
    "description": "Detailed description of what to do",
    "requires_tools": ["tool_name_1", "tool_name_2"],
    "depends_on_steps": [],  // Array of step_ids this step needs first
    "expected_output": "Description of what this step should produce",
    "estimated_complexity": "low|medium|high",
    "can_parallelize": false  // Can this run at same time as other steps?
  }
]

Rules:
- Be specific. "Research" is not a step. "Search for competitor pricing using web_search with query 'Competitor X pricing 2024'" is.
- Identify all dependencies correctly
- Don't include steps that aren't necessary
- Aim for 3-8 steps for most tasks
```

### Executor Prompt

```
You are executing one step of a larger plan.

Overall Goal: {goal}
Current Step: {current_step}
Prior Results: {prior_results}

Execute this step using the available tools.
Focus only on this step — don't do extra work.
Output exactly what is described in "expected_output".

If you cannot complete this step, explain why and what information is missing.
```

---

## Self-Reflection and Self-Correction

A sophisticated planning agent checks its own work and corrects course when things go wrong.

```
┌──────────────────────────────────────────────────────────────┐
│                   SELF-REFLECTION LOOP                        │
│                                                              │
│  Execute step                                                │
│       │                                                      │
│       ▼                                                      │
│  ┌─────────────────────┐                                     │
│  │   REFLECT           │  "Did this step achieve its goal?"  │
│  │   (Critic LLM)      │  "Is the output complete?"         │
│  │                     │  "Are there errors or gaps?"        │
│  └──────┬──────────────┘                                     │
│         │                                                    │
│   ┌─────┴────────┐                                           │
│   │              │                                           │
│  Pass          Fail                                          │
│   │              │                                           │
│   ▼              ▼                                           │
│ Next step    ┌────────────────┐                              │
│              │  CORRECT       │                              │
│              │  Retry with    │                              │
│              │  different     │                              │
│              │  approach      │                              │
│              └────────────────┘                              │
└──────────────────────────────────────────────────────────────┘
```

```javascript
async function executeWithReflection(step, tools, maxRetries = 2) {
  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    // Execute the step
    const result = await executeStep(step, tools);

    // Reflect on the result
    const reflectionPrompt = `
Step goal: ${step.description}
Expected output: ${step.expected_output}
Actual output: ${JSON.stringify(result)}

Evaluate: Did this step successfully achieve its goal?
Respond with JSON:
{
  "success": true/false,
  "issues": ["issue 1", "issue 2"],  // Empty array if success
  "suggestion": "How to fix if failed"
}`;

    const reflection = await llm.complete(reflectionPrompt);
    const evaluation = JSON.parse(reflection);

    if (evaluation.success) {
      return { result, attempts: attempt + 1 };
    }

    if (attempt < maxRetries) {
      // Incorporate feedback into next attempt
      step = {
        ...step,
        description: `${step.description}\n\nPrevious attempt failed: ${evaluation.issues.join(', ')}\nTry: ${evaluation.suggestion}`
      };
      console.log(`Step failed, retrying with: ${evaluation.suggestion}`);
    }
  }

  throw new Error(`Step failed after ${maxRetries + 1} attempts`);
}
```

---

## ReAct Pattern Deep Dive

ReAct (Reason + Act) interleaves reasoning traces with actions. The agent explicitly writes out its thinking before every action.

```
ReAct trace for "Create a content calendar for our product launch":

Thought: I need to create a content calendar. First, I should understand the
         product, target audience, and launch date. Let me check if there's
         existing information.

Action: search_documents("product launch brief")
Observation: Found document: "Q2 Product Launch: Taskflow Pro"
             Launch date: March 15, 2025
             Target audience: SMB project managers
             Key features: AI task prioritization, Slack integration

Thought: I have the basics. Now I need to determine what content types would
         work best for this audience. SMB project managers likely use LinkedIn
         and read productivity blogs. Let me research what content works.

Action: web_search("B2B SaaS content marketing for SMB audience 2024")
Observation: LinkedIn posts get 3x engagement for B2B, email newsletters
             have highest conversion, blog posts drive long-term SEO...

Thought: Good. Now I can create a structured calendar. I'll plan 4 weeks:
         Week 1 (pre-launch awareness), Week 2 (feature spotlights),
         Week 3 (launch week), Week 4 (post-launch nurture).

Action: create_document("content_calendar")
        Content: [4-week calendar with specific posts, channels, dates]
Observation: Document created successfully

Thought: The calendar is created. Let me review it for completeness —
         does it cover all channels? Are there enough touchpoints?
         [Reviews content]
         I notice there's no email drip sequence. Let me add that.

Action: update_document("content_calendar", add_email_sequence=true)
Observation: Document updated

Thought: Now the calendar is complete. It covers LinkedIn, blog, email,
         and Twitter. All dates are specific. Ready to present.

Final Answer: I've created a 4-week content calendar...
```

### Implementing ReAct in n8n

The n8n AI Agent node implements ReAct by default when you use the "Tools Agent" type. The `returnIntermediateSteps: true` option exposes the full thought/action/observation trace.

To see it in action, add a Code node after your AI Agent:

```javascript
// Parse and display the ReAct trace
const intermediateSteps = $input.first().json.intermediateSteps || [];

const trace = intermediateSteps.map((step, i) => {
  return `Step ${i + 1}:
  Action: ${step.action.tool}(${JSON.stringify(step.action.toolInput)})
  Observation: ${JSON.stringify(step.observation).substring(0, 200)}...`;
}).join('\n\n');

return [{
  json: {
    final_output: $input.first().json.output,
    steps_taken: intermediateSteps.length,
    trace: trace
  }
}];
```

---

## Tree of Thought

For problems where the optimal path isn't obvious, explore multiple approaches simultaneously.

```
┌──────────────────────────────────────────────────────────────┐
│                    TREE OF THOUGHT                            │
│                                                              │
│                        Goal                                  │
│                         │                                    │
│              ┌──────────┼──────────┐                        │
│              ▼          ▼          ▼                        │
│          Approach A  Approach B  Approach C                  │
│              │          │          │                        │
│           Explore    Explore    Evaluate                     │
│              │          │       → Prune (dead end)          │
│           Sub-A      Sub-B                                   │
│              │          │                                    │
│           Evaluate   Evaluate                                │
│              │       → Best path identified                  │
│           Continue                                           │
│              │                                               │
│           Solution                                           │
└──────────────────────────────────────────────────────────────┘
```

Tree of Thought is expensive (multiple LLM calls per node) but dramatically improves results for complex reasoning tasks. Use it sparingly — for the "thinking" phase, not execution.

---

## Complete Example: Content Marketing Campaign Agent

This agent plans and executes a complete content marketing campaign.

### Architecture

```
[Campaign Brief Input]
         │
         ▼
[Planner Agent] ──→ Creates structured campaign plan
         │
         ▼
[Research Agent] ──→ Gathers audience insights, competitor analysis
         │
         ▼
[Strategy Agent] ──→ Defines messaging framework, channel strategy
         │
         ▼
[Content Agent x N] ──→ Writes each content piece (parallel)
         │
         ▼
[Review Agent] ──→ Checks consistency, quality, completeness
         │
         ▼
[Output: Complete Campaign Package]
```

### The Planner Agent System Prompt

```
You are a content marketing strategist creating a campaign execution plan.

Input received: {campaign_brief}

Create a detailed execution plan for this campaign.

Your plan must include:
1. Campaign goals (specific, measurable)
2. Target audience profile
3. Core messaging (1 primary, 2-3 supporting messages)
4. Content pieces needed (list each with: type, channel, goal, key messages, CTA)
5. Publication schedule (what goes out when)
6. Success metrics (how we'll know if it worked)

Output as structured JSON. Be specific about each content piece —
the content agent will receive your output as its brief.

Content piece format:
{
  "id": "unique-id",
  "type": "blog|linkedin|email|twitter|landing-page",
  "title": "Specific working title",
  "goal": "What this piece should achieve",
  "target_audience_segment": "Specific segment",
  "key_messages": ["message 1", "message 2"],
  "cta": "Specific call to action",
  "word_count": 500,
  "publish_date": "2025-03-15",
  "depends_on": []  // IDs of pieces that should be published first
}
```

### The Content Agent System Prompt

```
You are a content writer producing one piece of a larger campaign.

Campaign context:
- Product: {product_name}
- Campaign goal: {campaign_goal}
- Core messaging: {core_messaging}
- Brand voice: {brand_voice}

Your specific assignment:
{content_brief}

Guidelines:
- Stay strictly on message (use the key_messages provided)
- Match the brand voice exactly
- Include the specified CTA prominently
- Write for the specified audience segment
- Hit the target word count (±10%)
- Do NOT reference other campaign pieces (each piece must stand alone)

Output the complete content piece, ready to publish. No meta-commentary.
```

### n8n Implementation Code

```javascript
// Code Node: Campaign Orchestrator
// Runs after Planner Agent, dispatches to content agents

const campaignPlan = JSON.parse($input.first().json.output);
const contentPieces = campaignPlan.content_pieces;

// Sort by dependencies (pieces with no dependencies first)
function topologicalSort(pieces) {
  const sorted = [];
  const visited = new Set();

  function visit(piece) {
    if (visited.has(piece.id)) return;
    visited.add(piece.id);
    (piece.depends_on || []).forEach(depId => {
      const dep = pieces.find(p => p.id === depId);
      if (dep) visit(dep);
    });
    sorted.push(piece);
  }

  pieces.forEach(p => visit(p));
  return sorted;
}

const orderedPieces = topologicalSort(contentPieces);

// Prepare dispatch items for parallel content generation
// (pieces with no dependencies can be done in parallel)
const independentPieces = orderedPieces.filter(p =>
  !p.depends_on || p.depends_on.length === 0
);

return independentPieces.map(piece => ({
  json: {
    content_brief: piece,
    campaign_context: {
      product_name: campaignPlan.product_name,
      campaign_goal: campaignPlan.goals.primary,
      core_messaging: campaignPlan.messaging.primary,
      brand_voice: campaignPlan.brand_voice
    }
  }
}));
```

---

## Common Mistakes in Planning Agents

### Mistake 1: Plans that are too rigid
If step 3 fails, the whole plan breaks. Build in decision points:
```
After step 3: IF result meets quality bar → continue
              ELSE → replan steps 4-6 with available info
```

### Mistake 2: Not separating planning from execution
The planning LLM call should be separate from execution. Don't plan and execute in one call — you lose the ability to review the plan, parallelize execution, or replan on failure.

### Mistake 3: Underestimating dependencies
Always explicitly map what each step needs from previous steps. "Write the email campaign" needs the landing page URL, which needs the page to be published, which needs the copy approved.

### Mistake 4: No plan review step
Before executing, show the plan to a critic (or a human) to catch bad plans before you invest in execution.

---

## Further Reading

- [Plan-and-Solve Prompting](https://arxiv.org/abs/2305.04091) — academic paper on planning patterns
- [Tree of Thoughts](https://arxiv.org/abs/2305.10601) — original Tree of Thought paper
- [LangChain Plan-and-Execute](https://python.langchain.com/docs/modules/agents/agent_types/plan_and_execute) — reference implementation
- [ReAct Paper](https://arxiv.org/abs/2210.03629) — original ReAct research

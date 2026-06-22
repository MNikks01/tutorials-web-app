# Agentic Workflows

## What "Agentic" Actually Means

Most automation you've built so far is deterministic: trigger fires, data flows through nodes, output is produced. The path is fixed at design time. You decide every branch, every API call, every transformation.

An **agentic workflow** is different. The LLM decides what to do next based on what it observes. You give it a goal and a set of tools; it figures out the sequence of actions required to reach that goal. The path is determined at runtime.

This is a fundamental shift in how you think about automation:

```
Traditional Automation:
  Designer decides: "Step 1 → Step 2 → Step 3"
  Runtime executes the fixed plan

Agentic Automation:
  Designer defines: goal + available tools
  Runtime LLM decides: "I need to do A, then B, wait—B failed so try C instead"
```

The word "agent" comes from the Latin *agere* — to act. An agent perceives its environment and acts to change it toward some goal. What makes LLM-based agents powerful is that the "thinking" step — deciding what action to take next — is handled by a model that can reason about complex situations in natural language.

---

## The Agent Loop: Observe → Think → Act

Every agent, regardless of framework, runs some version of this loop:

```
┌──────────────────────────────────────────────────────┐
│                    AGENT LOOP                         │
│                                                       │
│   ┌─────────┐     ┌─────────┐     ┌─────────┐       │
│   │ OBSERVE │────▶│  THINK  │────▶│   ACT   │       │
│   └─────────┘     └─────────┘     └─────────┘       │
│        ▲                                  │          │
│        └──────────────────────────────────┘          │
│                                                       │
│   OBSERVE: Read environment, tool results, memory     │
│   THINK:   LLM reasons about what to do next          │
│   ACT:     Call a tool, write output, or STOP         │
└──────────────────────────────────────────────────────┘
```

Let's walk through what each step involves:

### Observe
The agent reads its current context:
- The original goal/task
- The conversation history (what has happened so far)
- Results from previous tool calls
- Any system instructions or constraints

This entire context is packaged into the LLM's prompt on each iteration.

### Think
The LLM processes the context and decides:
- Is the task complete? → Output final answer and STOP
- Do I need more information? → Call a tool to get it
- Did a previous step fail? → Try an alternative approach
- Am I stuck in a loop? → Acknowledge the problem and stop

This "thinking" is often made explicit through chain-of-thought prompting — the model writes out its reasoning before deciding what to do. In the ReAct pattern (covered below), this reasoning is called the "Thought" step.

### Act
The agent takes one of these actions:
- **Tool call**: Invoke a function (search, read file, call API, write to database)
- **Final answer**: Return the completed result and end the loop
- **Error/clarification**: Report that it cannot complete the task

After acting, the result feeds back into the Observe step and the loop continues.

---

## Tool Use: Giving the Agent Hands

An LLM alone can only process text. Tools give it the ability to interact with the real world:

```
┌─────────────────────────────────────────────────────────┐
│                   TOOL ECOSYSTEM                         │
│                                                         │
│  LLM Core                                               │
│  ┌─────────┐                                            │
│  │ Reason  │──▶ Tool Router                             │
│  │ & Plan  │         │                                  │
│  └─────────┘         ▼                                  │
│                ┌─────────────────────────────────────┐  │
│                │  web_search  │  read_url  │  write_  │  │
│                │              │            │  file    │  │
│                ├─────────────────────────────────────┤  │
│                │  send_email  │  query_db  │  calc    │  │
│                └─────────────────────────────────────┘  │
│                         │                               │
│                         ▼                               │
│                   Results returned                      │
│                   to LLM context                        │
└─────────────────────────────────────────────────────────┘
```

Tools are defined as structured schemas (JSON Schema) that tell the LLM:
- What the tool is called
- What it does (description — this is critical for the LLM to choose correctly)
- What parameters it takes
- What types those parameters are

```javascript
// Example tool definition for OpenAI function calling
{
  "name": "web_search",
  "description": "Search the web for current information. Use this when you need facts about recent events, specific URLs, or any information that might not be in your training data.",
  "parameters": {
    "type": "object",
    "properties": {
      "query": {
        "type": "string",
        "description": "The search query. Be specific — include key terms, dates if relevant, and context."
      },
      "num_results": {
        "type": "integer",
        "description": "Number of results to return (1-10). Default: 5",
        "default": 5
      }
    },
    "required": ["query"]
  }
}
```

The LLM doesn't actually execute the tool — it generates a structured call that says "call this tool with these arguments." Your code handles the actual execution and returns results.

---

## The ReAct Pattern: Reason + Act

ReAct (Reasoning + Acting) is the most widely used agentic pattern. It was introduced in a 2022 paper and has become the foundation for most production agent frameworks.

The key insight: interleave reasoning traces with actions. Force the model to write its "Thought" before each "Action."

```
ReAct Loop Structure:
─────────────────────────────────────────────
Thought: [LLM reasons about current state]
Action: [LLM calls a tool]
Observation: [Tool result returned]
Thought: [LLM reasons about the result]
Action: [LLM calls another tool or finishes]
Observation: [Tool result returned]
...
Thought: [LLM decides task is complete]
Final Answer: [Output]
─────────────────────────────────────────────
```

Real example — agent researching a topic:

```
Task: "Find the current CEO of Anthropic and their background"

Thought: I need to find who the current CEO of Anthropic is and their background.
         Let me search for this information.
Action: web_search("Anthropic CEO 2024")
Observation: Results mention Dario Amodei as CEO, co-founded Anthropic in 2021...

Thought: I have the CEO's name. Now I need more background information about Dario Amodei.
Action: web_search("Dario Amodei background career history")
Observation: Previously VP of Research at OpenAI, PhD in computational neuroscience...

Thought: I now have enough information to provide a complete answer.
Final Answer: The current CEO of Anthropic is Dario Amodei. He co-founded Anthropic
              in 2021 after leaving OpenAI where he was VP of Research. He holds a
              PhD in computational neuroscience from Princeton...
```

Why explicit reasoning matters:
1. **Debuggability**: You can see exactly why the agent did what it did
2. **Better decisions**: Making the model "think out loud" improves action quality
3. **Loop detection**: The model can notice "I've searched for this twice, let me try differently"

---

## Agents vs Traditional Automation: When to Use Each

This is the most important decision you'll make. Agents are powerful but come with tradeoffs.

```
┌────────────────────┬──────────────────────┬──────────────────────┐
│                    │  TRADITIONAL AUTO    │  AGENTIC WORKFLOW    │
├────────────────────┼──────────────────────┼──────────────────────┤
│ Path at runtime    │ Fixed (you decide)   │ Dynamic (LLM decides)│
│ Predictability     │ High                 │ Medium               │
│ Debuggability      │ Easy                 │ Harder               │
│ Cost per run       │ Low (no LLM call)    │ Higher (LLM calls)   │
│ Latency            │ Fast (<1s)           │ Slow (5-60s)         │
│ Handles edge cases │ Only if coded        │ Often automatically  │
│ Unstructured input │ Poor                 │ Excellent            │
│ Complex reasoning  │ Poor                 │ Excellent            │
└────────────────────┴──────────────────────┴──────────────────────┘
```

**Use traditional automation when:**
- The process is well-defined and doesn't change
- You need sub-second latency
- The same action happens every time
- You can enumerate all possible branches
- Cost/run must be minimal

**Use agents when:**
- The task requires judgment ("find the best option")
- Input is unstructured (emails, documents, user requests)
- The path to completion isn't known upfront
- You need to handle edge cases you can't anticipate
- The task involves multiple heterogeneous steps

**Red flags — don't reach for agents when:**
- A simple if/else would work
- The task is purely data transformation
- You need guaranteed consistency (use rules, not LLMs)
- You're parsing structured data with a known schema (use a parser)

---

## Implementation in n8n: The AI Agent Node

n8n has a native AI Agent node that implements the ReAct pattern. Here's how to configure it:

```
n8n AI Agent Node Architecture:

┌─────────────────────────────────────────────────────┐
│                  AI AGENT NODE                       │
│                                                      │
│  ┌──────────────┐    ┌───────────────────────────┐  │
│  │  Chat Model  │    │     System Prompt          │  │
│  │  (GPT-4o,   │    │  (Agent instructions,      │  │
│  │   Claude)   │    │   persona, constraints)    │  │
│  └──────────────┘    └───────────────────────────┘  │
│                                                      │
│  ┌──────────────────────────────────────────────┐   │
│  │                   TOOLS                      │   │
│  │  ┌──────────┐ ┌──────────┐ ┌──────────────┐ │   │
│  │  │ SerpAPI  │ │ HTTP Req │ │ Code Execute │ │   │
│  │  └──────────┘ └──────────┘ └──────────────┘ │   │
│  │  ┌──────────┐ ┌──────────┐                  │   │
│  │  │ Wikipedia│ │ Custom   │                  │   │
│  │  └──────────┘ └──────────┘                  │   │
│  └──────────────────────────────────────────────┘   │
│                                                      │
│  ┌──────────────────────────────────────────────┐   │
│  │                  MEMORY                      │   │
│  │  Window Buffer / Postgres / Vector Store      │   │
│  └──────────────────────────────────────────────┘   │
└─────────────────────────────────────────────────────┘
```

### Step-by-step n8n Agent Setup

**Step 1: Add the AI Agent node**
- In your workflow, add an "AI Agent" node
- Set Agent Type to "Tools Agent" (this uses ReAct)

**Step 2: Connect a Chat Model**
- Add an "OpenAI Chat Model" or "Anthropic Chat Model" sub-node
- Connect it to the AI Agent's "Model" input
- Set model to `gpt-4o` or `claude-3-5-sonnet-20241022`
- Temperature: 0 for consistent behavior, 0.3 for more creative

**Step 3: Write your system prompt**
The system prompt is where you define the agent's role and constraints:

```
You are a research assistant. Your job is to research topics thoroughly
and provide accurate, well-sourced summaries.

Guidelines:
- Always search for information before answering factual questions
- Use at least 2 sources for any factual claim
- If search results are unclear or contradictory, say so
- Cite your sources in the final answer
- If you cannot find reliable information, say so explicitly

Never make up facts. If you're unsure, search again.
```

**Step 4: Add tools**
Connect tool nodes to the "Tools" input:
- SerpAPI or Google Search tool for web search
- HTTP Request tool for calling specific APIs
- Wikipedia tool for encyclopedia lookups
- Code tool for calculations/transformations

**Step 5: Add memory (optional)**
Connect a memory node to the "Memory" input:
- Window Buffer Memory: remembers last N messages
- Postgres Chat Memory: persists across sessions

---

## Complete Example: Research Agent

Let's build a complete research agent that:
1. Takes a research question as input
2. Searches the web multiple times
3. Reads relevant pages
4. Synthesizes a comprehensive answer

### The Workflow Structure

```
[Webhook/Form] → [AI Agent] → [Format Output] → [Respond]
                     │
              ┌──────┼──────┐
         [Search] [ReadURL] [Wikipedia]
```

### Custom Tool: Deep Page Reader

The built-in tools are limited. Here's a custom Code node tool that reads a web page:

```javascript
// Tool: read_webpage
// Description: Reads the full text content of a web page URL.
// Use this after finding a relevant URL in search results to get the full content.

const url = $input.first().json.url;

try {
  const response = await $http.request({
    method: 'GET',
    url: url,
    headers: {
      'User-Agent': 'Mozilla/5.0 (compatible; ResearchBot/1.0)'
    },
    timeout: 10000
  });

  // Extract text content (strip HTML tags)
  const text = response.body
    .replace(/<script[^>]*>[\s\S]*?<\/script>/gi, '')
    .replace(/<style[^>]*>[\s\S]*?<\/style>/gi, '')
    .replace(/<[^>]+>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  // Limit to first 8000 chars to stay within context limits
  const truncated = text.length > 8000
    ? text.substring(0, 8000) + '\n\n[Content truncated for length]'
    : text;

  return [{
    json: {
      url: url,
      content: truncated,
      length: text.length
    }
  }];

} catch (error) {
  return [{
    json: {
      url: url,
      error: `Failed to read page: ${error.message}`,
      content: null
    }
  }];
}
```

### The Complete Agent System Prompt

```
You are a research assistant that produces accurate, detailed research reports.

# Your Process

## Phase 1: Planning
First, decompose the research question into 3-5 specific sub-questions that,
if answered, would fully address the main question.

## Phase 2: Research
For each sub-question:
1. Search for relevant information
2. Identify the 2-3 most relevant results
3. Read those pages in full using the read_webpage tool
4. Extract key facts, quotes, and data

## Phase 3: Synthesis
Combine all findings into a comprehensive answer:
- Lead with the direct answer to the main question
- Support with specific facts and data
- Note any conflicting information you found
- List all sources you used

# Output Format
Use this structure:

## Summary
[2-3 sentence direct answer]

## Detailed Findings
[Section per sub-question with evidence]

## Sources
[Numbered list of URLs you actually read]

## Confidence Level
[High/Medium/Low with explanation]
```

### Handling Agent Outputs

```javascript
// Node: Process Agent Output
// This runs after the AI Agent node

const agentOutput = $input.first().json.output;
const intermediateSteps = $input.first().json.intermediateSteps || [];

// Build a summary of what the agent did
const toolsUsed = intermediateSteps.map(step => ({
  tool: step.action.tool,
  input: step.action.toolInput,
  resultLength: JSON.stringify(step.observation).length
}));

const uniqueTools = [...new Set(toolsUsed.map(t => t.tool))];
const searchCount = toolsUsed.filter(t => t.tool === 'serp_api').length;
const readCount = toolsUsed.filter(t => t.tool === 'read_webpage').length;

return [{
  json: {
    research_output: agentOutput,
    metadata: {
      iterations: intermediateSteps.length,
      tools_used: uniqueTools,
      searches_performed: searchCount,
      pages_read: readCount,
      timestamp: new Date().toISOString()
    }
  }
}];
```

---

## Common Mistakes and How to Avoid Them

### Mistake 1: Vague tool descriptions
```javascript
// BAD — the LLM doesn't know when to use this
{ name: "search", description: "Search the web" }

// GOOD — specific about when and how to use it
{
  name: "web_search",
  description: "Search the web for current information, news, or facts you don't know with certainty. Use specific, targeted queries. If the first search doesn't answer the question, try rephrasing with different keywords."
}
```

### Mistake 2: No iteration limit
Always set `maxIterations`. Without it, a confused agent will loop forever and rack up API costs. Start with 10, increase only if needed.

### Mistake 3: Treating agent output as reliable
Agents hallucinate. Always validate critical outputs:
```javascript
// After agent node — validate before using output
const output = $input.first().json.output;

// Check for uncertainty markers
const uncertaintyPhrases = ["I think", "I believe", "I'm not sure", "might be"];
const hasUncertainty = uncertaintyPhrases.some(p => output.toLowerCase().includes(p));

if (hasUncertainty) {
  // Route to human review
}
```

### Mistake 4: System prompts that are too long or too short
- Too short: agent has no guidance and makes bad decisions
- Too long: agent gets confused by too many instructions
- Sweet spot: 200-500 words, focused on the specific use case

### Mistake 5: Not logging intermediate steps
Always enable `returnIntermediateSteps` in development. You need to see the agent's reasoning to debug problems.

---

## Best Practices

1. **Start simple**: Build with 2-3 tools first. Add more only when needed.
2. **Test with edge cases**: What happens with a vague query? An impossible task? A malicious input?
3. **Set hard limits**: Max iterations, max tokens, execution timeout
4. **Human-in-the-loop for high stakes**: If the agent's output triggers an irreversible action (send email, make purchase), route through a human approval step first
5. **Log everything**: Store every agent run with inputs, intermediate steps, and outputs for debugging
6. **Version your prompts**: Treat system prompts like code — version control them, test changes carefully

---

## Further Reading

- [ReAct: Synergizing Reasoning and Acting in Language Models](https://arxiv.org/abs/2210.03629) — the original paper
- [n8n AI Agent Documentation](https://docs.n8n.io/integrations/builtin/cluster-nodes/root-nodes/n8n-nodes-langchain.agent/) — official n8n docs
- [LangChain Agents](https://python.langchain.com/docs/modules/agents/) — reference implementation (concepts translate to n8n)
- [OpenAI Function Calling](https://platform.openai.com/docs/guides/function-calling) — how tool calling works at the API level
- [Anthropic Tool Use](https://docs.anthropic.com/en/docs/build-with-claude/tool-use) — Claude's implementation

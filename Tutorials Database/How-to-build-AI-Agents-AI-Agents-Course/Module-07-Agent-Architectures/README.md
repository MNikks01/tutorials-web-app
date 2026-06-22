# Module 7 -- Agent Architectures

> **Student:** Nikhil (MERN Stack Developer, 5+ years experience)
> **Prerequisites:** Module 1-6 (AI Foundations, LLM Fundamentals, Prompt Engineering, RAG, Tools and Function Calling, Memory)
> **Duration:** ~60 hours of study + projects
> **Goal:** Master the architectural patterns that determine how agents think, plan, act, and recover. This is where everything from previous modules comes together into systems that solve real problems.

---

## Why This Module Changes Everything

Every module before this gave you components: language understanding, prompt control, document
retrieval, tool execution, memory persistence. Components are not agents. An architecture is
what wires those components into a system that can actually accomplish goals.

Here is the reality:

- Without architecture, you have a chatbot that calls tools sometimes. It works for demos.
  It falls apart when tasks require more than one step, when the first approach fails, when
  the problem requires breaking down into sub-problems.
- With architecture, you have a system that reasons about what to do, executes a plan,
  detects when something went wrong, corrects itself, and delivers results. That is the
  difference between a toy and a product.
- Every production agent -- GitHub Copilot Workspace, Devin, Claude Artifacts, AutoGPT,
  BabyAGI, GPT Researcher -- is defined by its architecture. The model is the engine. The
  architecture is the car.

**The web dev analogy that makes this click:** Think about the difference between knowing
JavaScript, React, Node.js, and MongoDB individually versus knowing how to architect a full
production application. You can know every technology perfectly but still build a terrible
system if you do not understand MVC, microservices, event-driven architecture, or the
publisher-subscriber pattern. Agent architectures are the same -- they are design patterns
for AI systems. Just like you would never build a production web app as one giant function,
you would never build a production agent as one giant prompt.

This module is structured like learning web architecture. First you learn the individual
patterns (like learning MVC, then microservices, then event-driven). Then you learn when to
use which pattern. Then you learn how to combine them into hybrid systems that handle
real-world complexity. By the end, you will be able to look at any agent problem and know
exactly which architecture to reach for.

---

## Table of Contents

1. [What Makes an Architecture](#1-what-makes-an-architecture)
2. [ReAct -- Reasoning and Acting](#2-react----reasoning-and-acting)
3. [Plan-and-Execute](#3-plan-and-execute)
4. [Reflection and Self-Correction](#4-reflection-and-self-correction)
5. [Tool-Augmented Agents](#5-tool-augmented-agents)
6. [Autonomous Agents](#6-autonomous-agents)
7. [Goal-Driven Agents](#7-goal-driven-agents)
8. [Router Architecture](#8-router-architecture)
9. [Pipeline Architecture](#9-pipeline-architecture)
10. [Hybrid Architectures](#10-hybrid-architectures)
11. [Architecture Comparison Table](#11-architecture-comparison-table)
12. [Code Examples](#12-code-examples)
13. [Projects](#13-projects)
14. [Interview Questions](#14-interview-questions)
15. [Common Mistakes](#15-common-mistakes)
16. [Production Considerations](#16-production-considerations)
17. [Further Reading](#17-further-reading)

---

## 1. What Makes an Architecture

### The Agent Loop Anatomy

Every agent, regardless of how sophisticated it is, runs some variation of the same
fundamental loop. Understanding this loop is like understanding the event loop in Node.js --
once you see it, everything else makes sense.

```
+--------------------------------------------------+
|                  AGENT LOOP                      |
|                                                  |
|   +----------+                                   |
|   |  INPUT   | <-- User goal, observation,       |
|   +----+-----+     or environment signal         |
|        |                                         |
|        v                                         |
|   +----------+                                   |
|   | PERCEIVE | <-- Parse input, retrieve context, |
|   +----+-----+     read memory, understand state  |
|        |                                         |
|        v                                         |
|   +----------+                                   |
|   |  REASON  | <-- Decide what to do next,       |
|   +----+-----+     evaluate options, form plan    |
|        |                                         |
|        v                                         |
|   +----------+                                   |
|   |   ACT    | <-- Execute tool call, generate   |
|   +----+-----+     response, modify state         |
|        |                                         |
|        v                                         |
|   +----------+                                   |
|   | OBSERVE  | <-- Capture result, check success, |
|   +----+-----+     detect errors                  |
|        |                                         |
|        v                                         |
|   +----------+                                   |
|   | EVALUATE | <-- Is the goal met? Should I      |
|   +----+-----+     continue? Do I need to retry?  |
|        |                                         |
|        +----> DONE  (if goal is met)             |
|        |                                         |
|        +----> LOOP  (if more work needed)        |
|                                                  |
+--------------------------------------------------+
```

### The Perception-Reasoning-Action Cycle

This is the core cognitive loop, borrowed from cognitive science and robotics. Every
architecture implements this cycle differently:

**Perception:** The agent takes in information. This includes the user's message, but also
tool results from previous steps, memory retrieval, environment state, error messages. In
web dev terms, this is like the request processing middleware -- gathering all the context
needed before handling the request.

**Reasoning:** The agent decides what to do. This is the LLM call where the model evaluates
the current situation and picks a next action. Different architectures structure this
reasoning differently. ReAct does it step-by-step. Plan-and-Execute does it all upfront.
Reflection does it twice -- once to act, once to evaluate.

**Action:** The agent executes. This could be calling a tool, generating a response, updating
memory, or modifying its own plan. In web dev terms, this is the controller calling the
service layer.

### Control Flow Patterns

There are exactly four control flow patterns that every agent architecture is built from.
Everything else is a combination of these:

**Sequential:** Step A, then Step B, then Step C. Like Express middleware -- each handler
runs in order.

```
Input --> [Step A] --> [Step B] --> [Step C] --> Output
```

**Loop:** Repeat a step until a condition is met. Like a `while` loop or the Node.js event
loop itself.

```
Input --> [Process] --> Check --> Done? --> Yes --> Output
                          |
                          No
                          |
                          v
                       [Process] (again)
```

**Branch:** Route to different handlers based on a condition. Like an Express router or a
switch statement.

```
                  +-- Condition A --> [Handler A]
                  |
Input --> [Route] +-- Condition B --> [Handler B]
                  |
                  +-- Condition C --> [Handler C]
```

**Parallel:** Execute multiple steps simultaneously, then combine results. Like
`Promise.all` in JavaScript.

```
              +-- [Worker A] --+
              |                |
Input --> [Split] -- [Worker B] --+--> [Merge] --> Output
              |                |
              +-- [Worker C] --+
```

Every architecture in this module is built from these four primitives. ReAct is a loop.
Router is a branch. Pipeline is sequential. Plan-and-Execute is sequential with loops.
Hybrid architectures combine all four.

### What vs Why vs How

**What:** An architecture defines the control flow of an agent -- how it processes input,
makes decisions, takes actions, and evaluates results.

**Why:** Without architecture, agents are fragile. They cannot handle multi-step tasks,
recover from errors, or manage complexity. Architecture gives agents structure, just like
software architecture gives applications structure.

**How:** You implement architectures by combining the perception-reasoning-action cycle with
control flow patterns. The specific combination determines the agent's capabilities and
limitations.

### Tradeoffs in Architecture Selection

Every architecture trades off between these dimensions:

| Dimension    | Low End                          | High End                           |
|-------------|----------------------------------|------------------------------------|
| Complexity  | Simple to build and debug        | Complex, many moving parts         |
| Reliability | Works for simple tasks           | Handles edge cases and failures    |
| Cost        | Few LLM calls per task           | Many LLM calls per task            |
| Latency     | Fast response                   | Slow, multi-step processing        |
| Autonomy    | Needs human guidance             | Self-directed                      |
| Flexibility | One task type                    | Diverse task types                 |

There is no "best" architecture. There is only the right architecture for your specific
problem, constraints, and requirements.

---

## 2. ReAct -- Reasoning and Acting

### What Is ReAct

ReAct (Reasoning + Acting) is the foundational agent architecture. Published by Yao et al.
in 2022, it interleaves thinking and doing in a loop. The agent explicitly reasons about
what to do (Thought), takes an action (Action), and observes the result (Observation) before
deciding the next step.

**Web dev analogy:** ReAct is like debugging with `console.log`. You look at the state,
think about what to do, try something, look at the result, and repeat. It is the most
natural way to approach a problem when you do not know the solution upfront.

### The Thought/Action/Observation Loop

```
+----------------------------------------------------------+
|                    ReAct LOOP                            |
|                                                          |
|  User Question: "What is the population of the capital   |
|                  of the country that won the 2022 FIFA   |
|                  World Cup?"                             |
|                                                          |
|  Thought 1: I need to find out who won the 2022 FIFA     |
|             World Cup first.                             |
|  Action 1:  search("2022 FIFA World Cup winner")         |
|  Observation 1: Argentina won the 2022 FIFA World Cup.   |
|                                                          |
|  Thought 2: Now I need to find the capital of Argentina. |
|  Action 2:  search("capital of Argentina")               |
|  Observation 2: Buenos Aires is the capital.             |
|                                                          |
|  Thought 3: Now I need the population of Buenos Aires.   |
|  Action 3:  search("population of Buenos Aires")         |
|  Observation 3: Approximately 3.1 million (city proper). |
|                                                          |
|  Thought 4: I now have all the information needed.       |
|  Action 4:  respond("The population of Buenos Aires,     |
|             the capital of Argentina (2022 FIFA World    |
|             Cup winner), is approximately 3.1 million.") |
|                                                          |
+----------------------------------------------------------+
```

### Why ReAct Works

ReAct succeeds because it mirrors how humans solve problems:

1. **Explicit reasoning creates better decisions.** When you force the model to write out
   its thinking, it catches its own logical errors. This is the same reason rubber duck
   debugging works.

2. **Grounded actions prevent hallucination.** Instead of making up answers, the agent
   retrieves real information. Each action provides factual grounding.

3. **Incremental progress handles uncertainty.** The agent does not need to know the full
   path upfront. It discovers the path one step at a time, just like navigating an
   unfamiliar codebase.

### Implementation Details

The core implementation has three components: the prompt template, the parsing logic, and
the execution loop.

**The Prompt Template:**

```
You are a helpful assistant with access to the following tools:
{tool_descriptions}

To use a tool, respond with:
Thought: [your reasoning about what to do next]
Action: [tool_name]
Action Input: [input to the tool]

When you have enough information to answer, respond with:
Thought: [your reasoning]
Final Answer: [your response to the user]
```

**The Parsing Logic:**

The agent's output is plain text that you parse. You look for the `Action:` and
`Action Input:` lines, extract the tool name and input, execute the tool, and feed the
result back as an `Observation:`.

**The Execution Loop:**

```
while (not done) {
    1. Build prompt with conversation history
    2. Call LLM
    3. Parse response for Thought/Action or Final Answer
    4. If Final Answer -> return it, done
    5. If Action -> execute tool, get result
    6. Append Observation to history
    7. Continue loop
}
```

### When ReAct Works

- Questions that require 2-5 steps of tool use
- Information retrieval and synthesis tasks
- Tasks where the path to the answer is discoverable
- When each step's result informs the next step
- Debugging and investigation workflows

### When ReAct Fails

- Tasks requiring more than 7-10 steps (the context window fills up, reasoning degrades)
- Tasks requiring parallel execution (ReAct is strictly sequential)
- Tasks where planning upfront would be more efficient
- When the agent gets stuck in a loop, repeating the same action
- When the cost of each reasoning step matters (every step is a full LLM call)

### Architecture Diagram

```
                    +-------------------+
                    |    User Input     |
                    +--------+----------+
                             |
                             v
              +-----------------------------+
              |   Build Prompt with History |
              +-------------+---------------+
                            |
                            v
              +-----------------------------+
              |       Call LLM              |
              +-------------+---------------+
                            |
                   +--------+--------+
                   |                 |
                   v                 v
          +--------+------+  +------+--------+
          | Parse Action  |  | Parse Final   |
          | + Action Input|  | Answer        |
          +--------+------+  +------+--------+
                   |                 |
                   v                 |
          +--------+------+         |
          | Execute Tool  |         |
          +--------+------+         |
                   |                 |
                   v                 |
          +--------+------+         |
          | Format as     |         |
          | Observation   |         |
          +--------+------+         |
                   |                 |
                   v                 v
          +--------+------+  +------+--------+
          | Append to     |  | Return to     |
          | History       |  | User          |
          +--------+------+  +---------------+
                   |
                   +-----> (loop back to Build Prompt)
```

### Real-World Examples

**Customer Support Agent:** A ReAct agent receives a customer complaint. Thought: "I need to
look up this customer's account." Action: query CRM. Observation: customer has three open
tickets. Thought: "I should check their most recent ticket." Action: get ticket details.
Observation: they reported a billing error. Thought: "I need to verify the charge." And so on.

**Code Search Agent:** Given a bug report, the agent thinks about which file might contain
the bug, searches the codebase, reads the relevant code, identifies the issue, and suggests
a fix. Each step is grounded in actual code rather than hallucinated file paths.

---

## 3. Plan-and-Execute

### What Is Plan-and-Execute

Plan-and-Execute separates the thinking from the doing. First, the agent creates a complete
plan -- a list of steps to accomplish the goal. Then, it executes each step one at a time.
If a step fails, it can re-plan from the current state.

**Web dev analogy:** Plan-and-Execute is like writing a technical spec before coding. You
think through all the steps, then execute them. If you hit a snag during implementation, you
revise the spec and continue. Compare this to ReAct, which is like coding without a spec --
figuring it out as you go.

### How It Differs from ReAct

| Aspect           | ReAct                        | Plan-and-Execute               |
|-----------------|------------------------------|--------------------------------|
| Planning        | No upfront plan              | Full plan before execution     |
| Reasoning       | Every step                   | During planning, minimal during execution |
| Cost            | LLM call per step            | One big planning call + cheaper execution calls |
| Flexibility     | Adapts after every step      | Adapts only when re-planning   |
| Complex tasks   | Degrades after 5-7 steps     | Handles 10-20+ step tasks      |
| Parallelism     | None                         | Independent steps can be parallelized |

### Plan Generation

The planning step uses a structured prompt:

```
Given the following goal:
{user_goal}

Create a step-by-step plan to accomplish this goal.
Each step should be a single, concrete action.
Format your plan as a numbered list.
Consider dependencies between steps.
Identify which steps can be executed in parallel.
```

The plan output looks like:

```
1. Search for the user's repository on GitHub
2. Clone the repository locally
3. Analyze the project structure (depends on 2)
4. Identify the main configuration files (depends on 3)
5. Check for security vulnerabilities (depends on 3)
6. Check for outdated dependencies (depends on 3)
   [Steps 4, 5, 6 can run in parallel]
7. Generate a report combining all findings (depends on 4, 5, 6)
```

### Step Execution

Each step is executed by a simpler agent or even a direct tool call. The executor does not
need to reason about the big picture -- it just needs to complete one specific step.

```
+---------------------------------------------------------+
|               PLAN-AND-EXECUTE FLOW                     |
|                                                         |
|  +----------+                                           |
|  |  User    |                                           |
|  |  Goal    |                                           |
|  +----+-----+                                           |
|       |                                                 |
|       v                                                 |
|  +----+-----+     +---------------------------+         |
|  | PLANNER  | --> | Plan:                     |         |
|  | (LLM)    |     | 1. Search repo            |         |
|  +----------+     | 2. Clone repo             |         |
|                   | 3. Analyze structure      |         |
|                   | 4. Check security         |         |
|                   | 5. Generate report        |         |
|                   +-------------+-------------+         |
|                                 |                       |
|                                 v                       |
|                   +-------------+-------------+         |
|                   |   EXECUTOR (Step 1)       |         |
|                   |   Search repo             |         |
|                   +-------------+-------------+         |
|                                 |                       |
|                          Success / Failure              |
|                          /            \                 |
|                         v              v                |
|                   +-----+----+   +-----+------+        |
|                   | Continue |   | RE-PLANNER  |        |
|                   | Step 2   |   | Revise plan |        |
|                   +----------+   | from current|        |
|                                  | state       |        |
|                                  +-------------+        |
+---------------------------------------------------------+
```

### Re-Planning on Failure

This is where Plan-and-Execute shines over simple sequential execution. When a step fails,
the agent can re-plan with updated context:

```
Original Plan:
1. Search for user's repo "my-app" on GitHub  [DONE]
2. Clone the repository                       [FAILED - repo is private]
3. Analyze structure
4. Generate report

Re-Planning with context: "Repo is private, cannot clone directly"

Revised Plan:
1. [DONE] Search for repo
2. Ask user for GitHub access token            [NEW]
3. Clone with authentication                   [REVISED]
4. Analyze structure
5. Generate report
```

### Advantages Over ReAct for Complex Tasks

1. **Token efficiency.** The planner reasons once. Executors just follow instructions. In
   ReAct, every step includes full reasoning, which burns tokens.

2. **Better for long tasks.** ReAct degrades after 5-7 steps because the context window fills
   with Thought/Action/Observation history. Plan-and-Execute can handle 20+ steps because
   each executor works with a clean context.

3. **Parallelism.** Independent steps in the plan can be executed simultaneously with
   `Promise.all`. ReAct cannot do this -- it is strictly sequential.

4. **Transparency.** Users can see the plan before execution starts. They can approve,
   modify, or reject it. This is critical for production systems where user trust matters.

### When to Use Plan-and-Execute

- Tasks with more than 5 steps
- Tasks where you can identify all steps upfront
- Tasks with independent sub-tasks that can be parallelized
- When you want user approval before execution
- When token cost matters for long workflows
- Coding tasks, research tasks, data analysis pipelines

### When Not to Use

- Simple 1-3 step tasks (overhead of planning is not worth it)
- Highly dynamic tasks where the next step depends entirely on the previous result
- Interactive conversations where the user provides input at each step
- Time-critical tasks where planning latency is unacceptable

### Real-World Examples

**Coding Assistant:** User asks "Add authentication to my Express app." The planner breaks it
down: 1) Analyze existing project structure, 2) Check for existing auth middleware,
3) Install required packages, 4) Create user model, 5) Create auth routes, 6) Add middleware,
7) Update existing routes, 8) Write tests. Each step is executed by an executor that writes
specific code.

**Data Analysis Agent:** User asks "Analyze our Q4 sales data and create a report." Plan:
1) Load the data file, 2) Clean and validate data, 3) Calculate key metrics,
4) Generate visualizations, 5) Write summary, 6) Compile into report.

---

## 4. Reflection and Self-Correction

### What Is Reflection

Reflection is the pattern where an agent evaluates its own output before delivering it. The
agent generates a result, then uses a separate LLM call (or a different prompt) to critique
that result, identify problems, and iterate until the output meets quality standards.

**Web dev analogy:** Reflection is like having a code review step in your CI/CD pipeline.
You write the code (generation), then it goes through review (reflection), and if the
reviewer finds issues, it goes back for revision (correction). Just like you would never
ship code without review, a production agent should not deliver output without reflection.

### The Critic Pattern

The critic pattern uses two "personas" -- a generator and a critic:

```
+-----------------------------------------------------------+
|               REFLECTION CYCLE                            |
|                                                           |
|  +----------+                                             |
|  |  Input   |                                             |
|  +----+-----+                                             |
|       |                                                   |
|       v                                                   |
|  +----+-----+                                             |
|  |GENERATOR | --> Initial Output                          |
|  +----------+                                             |
|       |                                                   |
|       v                                                   |
|  +----+------+                                            |
|  |  CRITIC   | --> "The output has these issues:          |
|  |           |      1. Missing error handling             |
|  |           |      2. SQL injection vulnerability        |
|  |           |      3. No input validation"               |
|  +----+------+                                            |
|       |                                                   |
|       +----> Quality OK? ---> YES ---> Return Output      |
|       |                                                   |
|       +----> Quality BAD? --> REVISE                      |
|                  |                                        |
|                  v                                        |
|            +-----+------+                                 |
|            | GENERATOR  | --> Revised Output              |
|            | (with      |     (addresses critic's         |
|            | feedback)  |      concerns)                  |
|            +-----+------+                                 |
|                  |                                        |
|                  +----> Back to CRITIC                    |
|                                                           |
+-----------------------------------------------------------+
```

### Iterative Refinement

The key insight is that the critic's feedback becomes part of the generator's next prompt.
This creates a feedback loop that converges on better output:

**Iteration 1 -- Generate:**
```
Write a function that validates email addresses.

function validateEmail(email) {
    return email.includes('@');
}
```

**Iteration 1 -- Critique:**
```
Issues found:
1. Too simplistic - does not check for valid domain
2. No check for empty string
3. No check for multiple @ symbols
4. Does not match RFC 5322 standard
Quality: POOR - needs revision
```

**Iteration 2 -- Generate (with feedback):**
```
function validateEmail(email) {
    if (!email || typeof email !== 'string') return false;
    const regex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    return regex.test(email);
}
```

**Iteration 2 -- Critique:**
```
Improvements noted:
1. Handles null/undefined input
2. Type checking added
3. Uses regex pattern for basic structure validation
Remaining issues:
1. Does not handle edge cases like consecutive dots
Quality: ACCEPTABLE
```

### Self-Debugging

A powerful application of reflection is self-debugging. The agent writes code, runs it, and
if it fails, uses the error message to fix the code:

```
Generate Code --> Run Code --> Error?
                                |
                          Yes   |   No
                          |     |    |
                          v     |    v
                    Fix Code    | Return Result
                    (with error |
                     message)   |
                          |     |
                          +-----+
```

This is especially powerful because the error message provides exact feedback. The agent does
not need to guess what went wrong -- the runtime tells it.

### How to Implement the Critic

The critic can be implemented in several ways:

1. **Same model, different prompt.** Use the same LLM but with a critic system prompt. This
   is cheapest and works well for general quality checking.

2. **Different model.** Use a stronger model as the critic and a cheaper model as the
   generator. For example, generate with GPT-3.5 and critique with GPT-4.

3. **Rule-based critic.** Use deterministic checks -- linting, type checking, test execution.
   This is the most reliable critic because it does not hallucinate.

4. **Multi-critic panel.** Use multiple critics checking different aspects -- one for
   correctness, one for security, one for style. This is thorough but expensive.

### Tradeoffs

| Advantage                         | Disadvantage                       |
|-----------------------------------|------------------------------------|
| Catches errors before delivery    | Doubles (or more) LLM cost         |
| Improves output quality           | Adds latency per iteration         |
| Self-corrects without human input | Can over-iterate on minor issues   |
| Reduces hallucination             | Critic itself can be wrong         |
| Builds user trust                 | Diminishing returns after 2-3 iterations |

### When to Use Reflection

- Code generation (the compiler/runtime is a perfect critic)
- Content creation where quality matters
- Tasks where errors are costly (financial calculations, legal documents)
- When the agent needs to match a specific format or standard
- When you have a reliable way to evaluate quality

### When Not to Use

- Simple factual questions (no need to critique "What is 2+2?")
- Time-critical tasks where latency matters more than perfection
- Tasks where the first attempt is usually good enough
- When the cost of extra LLM calls outweighs the benefit

### Real-World Examples

**Code Generation Agent:** GitHub Copilot Workspace generates code, then runs tests. If
tests fail, it reads the error messages and revises the code. This is reflection with a
deterministic critic (the test suite).

**Writing Assistant:** An agent drafts a blog post, then critiques it for clarity, accuracy,
and engagement. It revises weak sections and re-evaluates. The final output is significantly
better than the first draft.

---

## 5. Tool-Augmented Agents

### What Are Tool-Augmented Agents

Tool-augmented agents dynamically select and use tools based on the task at hand. Unlike
agents with hardcoded tool usage, these agents evaluate which tools are relevant, choose the
best one, and compose multiple tools to accomplish complex goals.

**Web dev analogy:** This is like dependency injection in software architecture. Instead of
hardcoding which service to call, the agent evaluates the situation and picks the right
service at runtime. It is the difference between `const db = new PostgresDB()` and
`const db = DatabaseFactory.create(config.dbType)`.

### Tool Routing

Tool routing is the decision process where the agent selects which tool to use:

```
+-----------------------------------------------------------+
|              TOOL ROUTING FLOW                            |
|                                                           |
|  User: "What is the weather in Tokyo and convert          |
|         the temperature to Fahrenheit"                    |
|                                                           |
|  +----------+                                             |
|  | ANALYZER | --> Identifies sub-tasks:                   |
|  +----+-----+     1. Get weather (needs: weather_api)     |
|       |            2. Convert temp (needs: calculator)    |
|       v                                                   |
|  +----------+     Available Tools:                        |
|  | SELECTOR | --> [weather_api, calculator, search,       |
|  +----+-----+      email, calendar, code_exec]           |
|       |                                                   |
|       v            Selected: weather_api, calculator      |
|  +----+-----+                                             |
|  | EXECUTOR | --> 1. weather_api("Tokyo")                 |
|  +----+-----+     2. calculator("celsius_to_f(15)")       |
|       |                                                   |
|       v                                                   |
|  +----+-----+                                             |
|  | COMPOSER | --> "The weather in Tokyo is 15C (59F)"     |
|  +----------+                                             |
+-----------------------------------------------------------+
```

### Tool Composition

Tool composition is when the output of one tool becomes the input to another. This creates
powerful chains:

```
search("latest Node.js LTS version")
    --> "Node.js 22.x"
    --> code_exec("node --version")
    --> "v18.17.0"
    --> calculator("22 - 18")
    --> "4 major versions behind"
    --> response("You are 4 major versions behind. Consider upgrading.")
```

### Dynamic Tool Selection

The agent's prompt includes descriptions of all available tools. The LLM uses these
descriptions to decide which tool is appropriate:

```
Available tools:
- search: Search the web for current information
- calculator: Perform mathematical calculations
- code_executor: Run JavaScript/Python code
- database_query: Query a SQL database
- file_reader: Read files from the filesystem
- api_caller: Make HTTP requests to APIs

Given the user's request, decide which tool(s) to use and in what order.
```

The key insight is that tool descriptions act as a "menu" for the LLM. Better descriptions
lead to better tool selection. This is prompt engineering applied to tool documentation.

### When to Use Tool-Augmented Agents

- When the agent needs access to many tools (5+)
- When different queries require different tools
- When tool usage patterns are not predictable
- When you want to add new tools without changing the agent's core logic

### Tradeoffs

- More tools increase flexibility but also increase the chance of wrong tool selection
- Tool descriptions consume context window space
- Complex tool compositions can fail at any link in the chain
- The agent may try to use tools in unintended ways

### Real-World Examples

**Development Agent:** An agent with access to git, file system, package manager, linter,
test runner, and deployment tools. Given "fix the failing test in auth module," it reads the
test file, reads the source file, identifies the bug, edits the source, runs the test, and
commits the fix. Each step uses a different tool.

---

## 6. Autonomous Agents

### What Are Autonomous Agents

Autonomous agents operate with minimal human intervention. Given a high-level goal, they
independently decompose it into sub-tasks, execute those tasks, handle errors, and continue
until the goal is achieved or they determine it is unachievable.

**Web dev analogy:** An autonomous agent is like a CI/CD pipeline that also writes the code.
You give it a feature request, and it plans the implementation, writes the code, runs tests,
fixes failures, and deploys. You just define the goal and let it run.

### The AutoGPT-Style Loop

AutoGPT (2023) popularized the autonomous agent pattern. The core loop:

```
+-----------------------------------------------------------+
|            AUTONOMOUS AGENT LOOP                          |
|                                                           |
|  +----------+                                             |
|  |  GOAL    | "Build a web scraper for product prices"    |
|  +----+-----+                                             |
|       |                                                   |
|       v                                                   |
|  +----+------+                                            |
|  | THINK     | What should I do next to achieve           |
|  |           | this goal?                                 |
|  +----+------+                                            |
|       |                                                   |
|       v                                                   |
|  +----+------+                                            |
|  | PLAN      | 1. Research target website structure       |
|  |           | 2. Write scraper code                      |
|  |           | 3. Test on sample pages                    |
|  |           | 4. Handle edge cases                       |
|  +----+------+                                            |
|       |                                                   |
|       v                                                   |
|  +----+------+                                            |
|  | EXECUTE   | Run the current step                       |
|  +----+------+                                            |
|       |                                                   |
|       v                                                   |
|  +----+------+                                            |
|  | EVALUATE  | Did it work? Am I closer to the goal?      |
|  +----+------+                                            |
|       |                                                   |
|       +---> Goal Met? ---> YES ---> Done                  |
|       |                                                   |
|       +---> Stuck? -----> YES ---> Ask Human / Abort      |
|       |                                                   |
|       +---> Progress? --> YES ---> Continue Loop           |
|                                                           |
+-----------------------------------------------------------+
```

### When Autonomy Is Dangerous

Autonomous agents introduce risks that simpler architectures do not:

1. **Cost explosion.** Without limits, an autonomous agent can make hundreds of LLM calls
   trying to solve a problem, burning through API credits. Always set a maximum iteration
   count and a cost budget.

2. **Goal drift.** The agent may lose sight of the original goal and pursue tangential
   sub-goals. "Build a scraper" becomes "research optimal scraping libraries" becomes
   "compare every HTTP client in the ecosystem."

3. **Destructive actions.** An autonomous agent with file system or database access can
   delete data, overwrite files, or corrupt state. Always sandbox autonomous agents.

4. **Infinite loops.** Without proper termination conditions, the agent loops forever.
   The agent tries Action A, it fails, it tries Action A again, it fails again. Forever.

5. **Hallucinated progress.** The agent claims it completed a step when it actually did not.
   Without verification, the agent builds on a false foundation.

### Safety Guardrails

Every autonomous agent in production needs these guardrails:

```
Maximum iterations: 25          (hard stop)
Maximum cost: $2.00             (budget limit)
Maximum time: 10 minutes        (timeout)
Allowed actions: [read, write]  (no delete, no deploy)
Human checkpoint: every 5 steps (approval gate)
Abort conditions: 3 consecutive failures, same error repeated
```

### Tradeoffs

| Advantage                         | Disadvantage                       |
|-----------------------------------|------------------------------------|
| Handles complex, open-ended tasks | Expensive (many LLM calls)         |
| Minimal human intervention needed | Risk of goal drift                 |
| Can work on tasks for hours       | Can get stuck in loops             |
| Discovers creative solutions      | Hard to debug when things go wrong |
| Scales to ambitious goals         | Safety concerns with real-world actions |

### When to Use Autonomous Agents

- Research tasks where the scope is large but well-defined
- Code generation tasks with clear success criteria (tests pass)
- Data collection and analysis tasks
- When the user cannot be in the loop for every decision
- When the task would take a human hours and the agent can parallelize

### When Not to Use

- Tasks involving financial transactions or irreversible actions
- Tasks where getting it wrong has serious consequences
- When cost and latency must be tightly controlled
- When the success criteria are ambiguous
- When simpler architectures (ReAct, Plan-and-Execute) would suffice

### Real-World Examples

**Devin (Cognition Labs):** An autonomous coding agent that can take a GitHub issue, plan
the implementation, write code across multiple files, run tests, debug failures, and submit a
pull request. It operates with significant autonomy but has guardrails for cost and scope.

**GPT Researcher:** An autonomous research agent that takes a research question, searches
multiple sources, cross-references information, and produces a comprehensive report. It
operates in a loop until it has gathered sufficient evidence.

---

## 7. Goal-Driven Agents

### What Are Goal-Driven Agents

Goal-driven agents work with hierarchical goals. Instead of just executing tasks, they
decompose high-level goals into sub-goals, track progress toward each sub-goal, and
determine when a goal is complete. The key innovation is that goals form a tree, not a
flat list.

**Web dev analogy:** This is like breaking an epic into stories, stories into tasks, and
tasks into sub-tasks in Jira. Each level has its own completion criteria, and completing all
children completes the parent.

### Hierarchical Goal Decomposition

```
+-----------------------------------------------------------+
|          GOAL HIERARCHY                                   |
|                                                           |
|  Goal: "Build and deploy a user authentication system"    |
|  |                                                        |
|  +-- Sub-goal 1: "Design the auth architecture"          |
|  |   +-- Task 1.1: Research auth strategies (JWT, session)|
|  |   +-- Task 1.2: Choose database schema                |
|  |   +-- Task 1.3: Define API endpoints                  |
|  |                                                        |
|  +-- Sub-goal 2: "Implement the backend"                 |
|  |   +-- Task 2.1: Create user model                     |
|  |   +-- Task 2.2: Implement registration endpoint       |
|  |   +-- Task 2.3: Implement login endpoint              |
|  |   +-- Task 2.4: Implement token refresh               |
|  |   +-- Task 2.5: Add middleware                        |
|  |                                                        |
|  +-- Sub-goal 3: "Implement the frontend"                |
|  |   +-- Task 3.1: Create login form                     |
|  |   +-- Task 3.2: Create registration form              |
|  |   +-- Task 3.3: Handle token storage                  |
|  |   +-- Task 3.4: Add protected route handling          |
|  |                                                        |
|  +-- Sub-goal 4: "Test and deploy"                       |
|      +-- Task 4.1: Write unit tests                      |
|      +-- Task 4.2: Write integration tests               |
|      +-- Task 4.3: Deploy to staging                     |
|      +-- Task 4.4: Run smoke tests                       |
|      +-- Task 4.5: Deploy to production                  |
|                                                           |
+-----------------------------------------------------------+
```

### Sub-Goal Creation

The agent dynamically creates sub-goals based on the current state:

```
function decomposeGoal(goal, context) {
    // Use LLM to break down the goal
    const prompt = `
        Given this goal: ${goal.description}
        Current progress: ${goal.progress}
        Available capabilities: ${context.tools}
        
        Break this goal into 3-7 concrete sub-goals.
        Each sub-goal should be independently achievable.
        Sub-goals should be ordered by dependency.
    `;
    
    const subGoals = await llm.generate(prompt);
    return subGoals;
}
```

### Progress Tracking

Each goal and sub-goal has a status:

```
PENDING    --> Not started
IN_PROGRESS --> Currently being worked on
COMPLETED  --> Successfully finished
FAILED     --> Could not be completed
BLOCKED    --> Waiting on a dependency
SKIPPED    --> Determined to be unnecessary
```

The agent tracks progress and makes decisions based on the overall state:

```
Goal: "Build auth system"
  [COMPLETED] Design architecture
  [COMPLETED] Implement backend
  [IN_PROGRESS] Implement frontend
    [COMPLETED] Login form
    [COMPLETED] Registration form
    [IN_PROGRESS] Token storage    <-- currently working on this
    [PENDING] Protected routes
  [PENDING] Test and deploy

Progress: 55% complete (6/11 tasks done)
```

### Goal Completion Criteria

Every goal needs explicit completion criteria. Without them, the agent does not know when
to stop:

```
Goal: "Implement user registration"
Completion Criteria:
  - POST /api/auth/register endpoint exists
  - Accepts email and password in request body
  - Validates email format and password strength
  - Returns 201 with user object on success
  - Returns 400 with error details on validation failure
  - Returns 409 if email already exists
  - Password is hashed before storage
  - Unit tests pass for all cases
```

### When to Use Goal-Driven Agents

- Large, multi-phase projects
- Tasks that span multiple sessions
- When progress tracking and reporting are important
- When the user needs to see what has been done and what remains
- Project management and task automation

### Real-World Examples

**Project Management Agent:** Given "migrate our API from REST to GraphQL," the agent creates
a goal hierarchy covering schema design, resolver implementation, client updates, testing,
and deployment. It tracks progress, reports daily, and adjusts the plan based on blockers.

---

## 8. Router Architecture

### What Is the Router Architecture

The router architecture classifies incoming requests and routes them to specialized handlers.
Each handler is optimized for a specific type of task. The router itself is lightweight --
it only needs to understand what kind of request this is, not how to handle it.

**Web dev analogy:** This is literally Express routing. `app.get('/users', usersHandler)`,
`app.get('/products', productsHandler)`. The router matches the path, the handler does the
work. In agent terms, the "path" is the intent of the user's message, and the "handler" is
a specialized sub-agent.

### Architecture Diagram

```
+-----------------------------------------------------------+
|               ROUTER ARCHITECTURE                         |
|                                                           |
|  +----------+                                             |
|  |  Input   | "Help me debug this React component"       |
|  +----+-----+                                             |
|       |                                                   |
|       v                                                   |
|  +----+------+                                            |
|  | CLASSIFIER| --> Intent: "code_debugging"               |
|  | (LLM or   |    Confidence: 0.94                        |
|  |  rules)   |    Category: "react"                       |
|  +----+------+                                            |
|       |                                                   |
|       +-------+--------+--------+--------+                |
|       |       |        |        |        |                |
|       v       v        v        v        v                |
|  +----+--+ +--+---+ +-+----+ +-+----+ +-+------+        |
|  | Code  | | Q&A  | |Write | |Data  | |General |        |
|  | Debug | | Agent| |Agent | |Agent | |Chat    |        |
|  | Agent | |      | |      | |      | |        |        |
|  +----+--+ +------+ +------+ +------+ +--------+        |
|       |                                                   |
|       v                                                   |
|  +----+------+                                            |
|  | Response  |                                            |
|  | Formatter |                                            |
|  +-----------+                                            |
+-----------------------------------------------------------+
```

### Classification Strategies

The router needs to classify the input. There are several approaches:

**LLM-based classification:** Use a fast, cheap LLM to classify the intent. This is flexible
but adds latency.

```
Classify the following user message into one of these categories:
- code_debugging: User needs help fixing code
- code_generation: User wants new code written
- question_answering: User asks a factual question
- content_writing: User wants text content created
- data_analysis: User wants data processed

Message: "Why does my useEffect run twice in development?"
Category: code_debugging
```

**Embedding-based classification:** Embed the input and compare against category embeddings.
Fast and cheap, but less flexible for nuanced inputs.

**Rule-based classification:** Pattern matching with keywords. "debug", "error", "fix" route
to debugging. "write", "create", "generate" route to generation. Fast and predictable, but
brittle.

**Hybrid classification:** Use rules first (fast path), fall back to LLM for ambiguous
inputs (smart path).

### Fan-Out Patterns

Sometimes the router sends the input to multiple handlers simultaneously:

```
User: "Analyze this code for bugs and suggest improvements"

Router fans out to:
  [Bug Detection Agent]      --> finds 3 bugs
  [Code Quality Agent]       --> suggests 5 improvements
  [Security Review Agent]    --> finds 1 vulnerability

Aggregator combines all results into a unified response.
```

This is the agent equivalent of `Promise.all` -- parallel execution with result aggregation.

### When to Use the Router Architecture

- When you have distinct types of tasks that require different handling
- When you want to add new capabilities without modifying existing handlers
- When different tasks have very different cost/latency profiles
- When you want to use different models for different task types
- High-throughput systems where efficiency matters

### Tradeoffs

| Advantage                          | Disadvantage                        |
|------------------------------------|-------------------------------------|
| Clean separation of concerns       | Classification errors cascade       |
| Easy to add new handlers           | Overhead of classification step     |
| Each handler can be optimized      | Does not handle multi-intent well   |
| Scales to many task types          | Cross-category tasks fall through   |
| Different models per handler       | More infrastructure to maintain     |

### Real-World Examples

**Customer Support Bot:** Routes inquiries to billing, technical support, sales, or general
FAQ agents. Each agent has access to different knowledge bases and tools. The billing agent
can look up invoices. The tech support agent can query error logs.

**IDE Assistant:** Routes between code completion, documentation lookup, refactoring
suggestions, and test generation based on the user's current action and context.

---

## 9. Pipeline Architecture

### What Is the Pipeline Architecture

The pipeline architecture processes input through a sequence of stages. Each stage transforms
or enriches the data before passing it to the next stage. Unlike ReAct (which loops) or
Router (which branches), pipelines are strictly sequential with no looping.

**Web dev analogy:** This is exactly like Express middleware. Each middleware function receives
the request, modifies it, and passes it to `next()`. The order matters, and each stage builds
on the previous one.

```
app.use(authenticate);     // Stage 1: Check auth
app.use(validateInput);    // Stage 2: Validate
app.use(enrichWithContext); // Stage 3: Add context
app.use(processRequest);   // Stage 4: Handle request
app.use(formatResponse);   // Stage 5: Format output
```

### Architecture Diagram

```
+-----------------------------------------------------------+
|               PIPELINE ARCHITECTURE                       |
|                                                           |
|  +----------+                                             |
|  |  Raw     |                                             |
|  |  Input   |                                             |
|  +----+-----+                                             |
|       |                                                   |
|       v                                                   |
|  +----+--------+                                          |
|  | Stage 1:    | Input Validation & Parsing               |
|  | PREPROCESS  | - Validate format                        |
|  +----+--------+ - Extract key entities                   |
|       |           - Normalize text                        |
|       v                                                   |
|  +----+--------+                                          |
|  | Stage 2:    | Context Enrichment                       |
|  | ENRICH      | - Retrieve relevant memories             |
|  +----+--------+ - Fetch related documents                |
|       |           - Query knowledge base                  |
|       v                                                   |
|  +----+--------+                                          |
|  | Stage 3:    | Core Processing                          |
|  | PROCESS     | - LLM reasoning                          |
|  +----+--------+ - Tool execution                         |
|       |           - Generate initial response             |
|       v                                                   |
|  +----+--------+                                          |
|  | Stage 4:    | Quality Assurance                        |
|  | VALIDATE    | - Fact-check against sources             |
|  +----+--------+ - Check for hallucination                |
|       |           - Verify format compliance              |
|       v                                                   |
|  +----+--------+                                          |
|  | Stage 5:    | Output Formatting                        |
|  | FORMAT      | - Apply brand voice                      |
|  +----+--------+ - Add citations                          |
|       |           - Structure for delivery                |
|       v                                                   |
|  +----+--------+                                          |
|  |  Final      |                                          |
|  |  Output     |                                          |
|  +-------------+                                          |
+-----------------------------------------------------------+
```

### Assembly Line Pattern

Each stage has a single responsibility and a defined interface. Data flows through a
standardized envelope that each stage reads and writes to:

```typescript
interface PipelineContext {
    input: string;                    // Original input
    entities: string[];               // Extracted entities (Stage 1)
    memories: MemoryItem[];           // Retrieved memories (Stage 2)
    documents: Document[];            // Retrieved documents (Stage 2)
    reasoning: string;                // LLM reasoning (Stage 3)
    toolResults: ToolResult[];        // Tool outputs (Stage 3)
    draft: string;                    // Initial response (Stage 3)
    validationIssues: string[];       // Quality issues (Stage 4)
    finalResponse: string;            // Formatted output (Stage 5)
    metadata: {
        startTime: number;
        stageTimings: Record<string, number>;
        tokensUsed: number;
        cost: number;
    };
}
```

### When to Use the Pipeline Architecture

- When processing follows a predictable, linear sequence
- When each stage has a clear, independent responsibility
- Content processing (ingestion, transformation, validation, delivery)
- ETL-style data processing
- When you want to add/remove/reorder stages without affecting others
- When different stages can use different models or tools

### Tradeoffs

| Advantage                          | Disadvantage                        |
|------------------------------------|-------------------------------------|
| Clear, debuggable flow             | Cannot handle non-linear workflows  |
| Each stage is testable in isolation| Every input goes through all stages |
| Easy to add new stages             | No ability to loop or branch        |
| Predictable latency                | Later stages cannot influence earlier ones |
| Natural for data processing        | Overhead for simple tasks           |

### Real-World Examples

**Content Moderation Pipeline:** User input goes through: language detection, toxicity
scoring, PII detection, content classification, policy enforcement, and response generation.
Each stage is a specialized model or rule engine.

**Document Processing Pipeline:** A document goes through: OCR extraction, text cleaning,
entity extraction, summarization, classification, and storage. Each stage enriches the
document with new metadata.

---

## 10. Hybrid Architectures

### What Are Hybrid Architectures

Hybrid architectures combine multiple patterns to handle real-world complexity. No single
pattern is sufficient for production systems. Real agents use routers to classify, planners
to strategize, ReAct loops to execute, reflection to verify, and pipelines to process output.

**Web dev analogy:** Production web applications are hybrids too. You use MVC for structure,
middleware pipelines for request processing, event-driven patterns for real-time features,
pub/sub for microservice communication, and caching for performance. Nobody uses just one
pattern. Agent architectures are the same.

### Common Hybrid Combinations

**Router + ReAct + Reflection:**
```
Input --> Router --> [Simple Query Agent (direct answer)]
                 --> [Complex Query Agent (ReAct loop)]
                 --> [Code Agent (ReAct + Reflection)]
                 --> [Research Agent (Plan-Execute + ReAct)]
```

**Plan-Execute + ReAct + Reflection:**
```
Goal --> Planner --> Step 1 (ReAct executor)
                 --> Step 2 (ReAct executor)
                 --> Step 3 (ReAct executor)
                 --> Reflect on all outputs
                 --> Re-plan if needed
                 --> Continue execution
```

**Full Production Hybrid:**
```
+-----------------------------------------------------------+
|           PRODUCTION HYBRID ARCHITECTURE                  |
|                                                           |
|  +----------+                                             |
|  |  Input   |                                             |
|  +----+-----+                                             |
|       |                                                   |
|       v                                                   |
|  +----+--------+                                          |
|  | PIPELINE:   |                                          |
|  | Preprocess  | Validate, sanitize, extract intent       |
|  +----+--------+                                          |
|       |                                                   |
|       v                                                   |
|  +----+--------+                                          |
|  | ROUTER:     |                                          |
|  | Classify    | Determine task type and complexity       |
|  +----+--------+                                          |
|       |                                                   |
|       +--------+---------+---------+                      |
|       |        |         |         |                      |
|       v        v         v         v                      |
|   +---+---+ +--+----+ +-+-----+ +-+--------+            |
|   |Simple | |Medium | |Complex| |Autonomous|            |
|   |Direct | |ReAct  | |Plan + | |Goal +    |            |
|   |Answer | |Loop   | |Execute| |Plan +    |            |
|   +---+---+ +--+----+ +--+----+ |ReAct    |            |
|       |        |         |       +-+--------+            |
|       |        |         |         |                      |
|       +--------+---------+---------+                      |
|       |                                                   |
|       v                                                   |
|  +----+--------+                                          |
|  | REFLECTION: |                                          |
|  | Validate    | Check quality, accuracy, safety          |
|  +----+--------+                                          |
|       |                                                   |
|       +----> Quality OK? --> YES --> Format & Return      |
|       |                                                   |
|       +----> Quality BAD --> Retry with feedback          |
|                                                           |
|  +----+--------+                                          |
|  | PIPELINE:   |                                          |
|  | Postprocess | Format, add citations, log metrics       |
|  +-------------+                                          |
+-----------------------------------------------------------+
```

### How to Choose Which Patterns to Combine

Ask these questions:

1. **Does the task type vary?** If yes, you need a Router.
2. **Does the task have multiple steps?** If yes, you need Plan-and-Execute or ReAct.
3. **Is correctness critical?** If yes, you need Reflection.
4. **Is the processing always the same sequence?** If yes, use Pipeline stages.
5. **Does the task require long-running autonomy?** If yes, add Goal-Driven patterns.

### Real-World Production Systems

**Claude (Anthropic):** Uses a pipeline for input processing (safety checks, context
retrieval), routing for different task types (coding, analysis, creative writing), and
internal reflection for response quality.

**Cursor (Code Editor):** Routes between code completion, code generation, and code editing.
Uses Plan-and-Execute for multi-file changes. Uses Reflection to verify generated code
compiles and passes tests.

**ChatGPT with Plugins:** Routes to different plugins based on intent. Uses ReAct within
plugin execution. Uses a pipeline for response formatting.

### Tradeoffs of Hybrid Architectures

| Advantage                              | Disadvantage                        |
|----------------------------------------|-------------------------------------|
| Handles diverse, complex real-world tasks | Complex to build and maintain     |
| Optimal efficiency per task type       | Many components to debug            |
| Graceful degradation                   | Interactions between patterns can surprise |
| Can evolve incrementally               | Harder to reason about end-to-end   |
| Production-ready                       | Significant engineering investment  |

---

## 11. Architecture Comparison Table

| Pattern          | Complexity | Reliability | Cost per Task | Latency   | Autonomy | Best Use Case                                    |
|-----------------|-----------|-------------|---------------|-----------|----------|--------------------------------------------------|
| ReAct           | Low       | Medium      | Medium        | Medium    | Medium   | Multi-step Q&A, research, debugging              |
| Plan-Execute    | Medium    | High        | Medium-High   | High      | Medium   | Complex coding tasks, multi-file changes          |
| Reflection      | Low-Med   | High        | High (2x+)    | High      | Low      | Code generation, content creation, quality-critical|
| Tool-Augmented  | Medium    | Medium      | Medium        | Medium    | Medium   | Dynamic tool selection, diverse task handling      |
| Autonomous      | High      | Low-Med     | Very High     | Very High | Very High| Research, large coding projects, data collection  |
| Goal-Driven     | High      | Medium      | High          | Very High | High     | Multi-phase projects, long-running tasks           |
| Router          | Low       | High        | Low           | Low       | Low      | High-throughput, diverse input classification      |
| Pipeline        | Low       | High        | Medium        | Predictable| Low     | Content processing, ETL, moderation               |
| Hybrid          | Very High | Very High   | Varies        | Varies    | Varies   | Production systems, real products                  |

### Decision Flowchart

```
Is the task simple (1-2 steps)?
  YES --> Direct LLM call (no architecture needed)
  NO  --> Does the input type vary widely?
            YES --> Router Architecture
                    --> For each route, choose sub-architecture
            NO  --> Is it always the same processing sequence?
                      YES --> Pipeline Architecture
                      NO  --> Can you plan all steps upfront?
                                YES --> Plan-and-Execute
                                NO  --> ReAct Loop
                                        --> Add Reflection if quality matters
                                        --> Add Goal-Driven if task is large
                                        --> Add Autonomy if human cannot be in loop
```

---

## 12. Code Examples

### Beginner: Simple ReAct Agent from Scratch

This builds a complete ReAct agent with no frameworks. You will understand every line.

```typescript
// react-agent.ts
// A complete ReAct agent built from scratch -- no LangChain, no frameworks.
// This agent can answer questions using search and a calculator.

import OpenAI from "openai";

// ============================================================
// TYPES
// ============================================================

interface Tool {
    name: string;
    description: string;
    execute: (input: string) => Promise<string>;
}

interface AgentStep {
    thought: string;
    action?: string;
    actionInput?: string;
    observation?: string;
    finalAnswer?: string;
}

interface AgentResult {
    answer: string;
    steps: AgentStep[];
    totalTokens: number;
    totalCost: number;
}

// ============================================================
// TOOLS
// ============================================================

// Simulated search tool -- in production, use a real search API
const searchTool: Tool = {
    name: "search",
    description:
        "Search the web for current information. Input should be a search query string.",
    execute: async (input: string): Promise<string> => {
        // In production, call Google Search API, Brave Search, or Tavily
        // For this example, we simulate responses
        console.log(`  [Tool] Searching: "${input}"`);

        const mockResults: Record<string, string> = {
            "2022 FIFA World Cup winner":
                "Argentina won the 2022 FIFA World Cup, defeating France in the final.",
            "capital of Argentina":
                "Buenos Aires is the capital and largest city of Argentina.",
            "population of Buenos Aires":
                "Buenos Aires has a population of approximately 3.1 million in the city proper and 15.6 million in the metropolitan area.",
            "Node.js latest LTS version":
                "The current Node.js LTS version is 22.x (as of 2024).",
            "Express.js framework":
                "Express.js is a minimal and flexible Node.js web application framework.",
        };

        // Simple fuzzy matching
        const key = Object.keys(mockResults).find((k) =>
            input.toLowerCase().includes(k.toLowerCase()) ||
            k.toLowerCase().includes(input.toLowerCase())
        );

        return key
            ? mockResults[key]
            : `No results found for "${input}". Try a different search query.`;
    },
};

const calculatorTool: Tool = {
    name: "calculator",
    description:
        "Perform mathematical calculations. Input should be a mathematical expression like '2 + 2' or '15 * 3.14'.",
    execute: async (input: string): Promise<string> => {
        console.log(`  [Tool] Calculating: "${input}"`);
        try {
            // SECURITY NOTE: In production, use a proper math parser like mathjs.
            // eval is used here for simplicity only. Never use eval with untrusted input.
            const sanitized = input.replace(/[^0-9+\-*/().%\s]/g, "");
            const result = Function(`"use strict"; return (${sanitized})`)();
            return `${result}`;
        } catch (error) {
            return `Error calculating "${input}": ${(error as Error).message}`;
        }
    },
};

// ============================================================
// REACT AGENT
// ============================================================

class ReActAgent {
    private client: OpenAI;
    private tools: Map<string, Tool>;
    private maxIterations: number;
    private model: string;

    constructor(options: {
        apiKey: string;
        tools: Tool[];
        maxIterations?: number;
        model?: string;
    }) {
        this.client = new OpenAI({ apiKey: options.apiKey });
        this.tools = new Map(options.tools.map((t) => [t.name, t]));
        this.maxIterations = options.maxIterations ?? 10;
        this.model = options.model ?? "gpt-4o-mini";
    }

    private buildSystemPrompt(): string {
        const toolDescriptions = Array.from(this.tools.values())
            .map((t) => `- ${t.name}: ${t.description}`)
            .join("\n");

        return `You are a helpful assistant that answers questions by reasoning step-by-step and using tools when needed.

Available tools:
${toolDescriptions}

To use a tool, you MUST format your response EXACTLY like this:
Thought: [your reasoning about what to do next]
Action: [tool_name]
Action Input: [input to the tool]

When you have enough information to answer the question, respond with:
Thought: [your reasoning about why you can now answer]
Final Answer: [your complete answer to the user's question]

Rules:
1. Always start with a Thought.
2. Use tools to get real information -- do not make up facts.
3. After each Observation, reason about whether you have enough info.
4. Keep your thoughts concise and focused.
5. If a tool returns no useful results, try a different approach.`;
    }

    private parseResponse(text: string): AgentStep {
        const step: AgentStep = { thought: "" };

        // Extract Thought
        const thoughtMatch = text.match(/Thought:\s*(.*?)(?=\n(?:Action|Final Answer))/s);
        if (thoughtMatch) {
            step.thought = thoughtMatch[1].trim();
        }

        // Check for Final Answer
        const finalMatch = text.match(/Final Answer:\s*(.*)/s);
        if (finalMatch) {
            step.finalAnswer = finalMatch[1].trim();
            return step;
        }

        // Extract Action and Action Input
        const actionMatch = text.match(/Action:\s*(.*)/);
        const inputMatch = text.match(/Action Input:\s*(.*)/);

        if (actionMatch) step.action = actionMatch[1].trim();
        if (inputMatch) step.actionInput = inputMatch[1].trim();

        return step;
    }

    async run(question: string): Promise<AgentResult> {
        const steps: AgentStep[] = [];
        let totalTokens = 0;

        // Build the conversation history
        const messages: OpenAI.ChatCompletionMessageParam[] = [
            { role: "system", content: this.buildSystemPrompt() },
            { role: "user", content: question },
        ];

        console.log(`\nQuestion: ${question}\n${"=".repeat(60)}`);

        for (let i = 0; i < this.maxIterations; i++) {
            console.log(`\n--- Iteration ${i + 1} ---`);

            // Call the LLM
            const response = await this.client.chat.completions.create({
                model: this.model,
                messages,
                temperature: 0,
                max_tokens: 500,
            });

            const content = response.choices[0]?.message?.content ?? "";
            totalTokens += response.usage?.total_tokens ?? 0;

            console.log(`LLM Output:\n${content}`);

            // Parse the response
            const step = this.parseResponse(content);
            steps.push(step);

            // Check for Final Answer
            if (step.finalAnswer) {
                console.log(`\nFinal Answer: ${step.finalAnswer}`);
                const costPerToken = 0.00015 / 1000; // approximate
                return {
                    answer: step.finalAnswer,
                    steps,
                    totalTokens,
                    totalCost: totalTokens * costPerToken,
                };
            }

            // Execute the action
            if (step.action && step.actionInput) {
                const tool = this.tools.get(step.action);
                if (!tool) {
                    step.observation = `Error: Tool "${step.action}" not found. Available tools: ${Array.from(this.tools.keys()).join(", ")}`;
                } else {
                    step.observation = await tool.execute(step.actionInput);
                }

                console.log(`Observation: ${step.observation}`);

                // Add the LLM's response and the observation to the conversation
                messages.push({ role: "assistant", content });
                messages.push({
                    role: "user",
                    content: `Observation: ${step.observation}`,
                });
            } else {
                // The LLM did not produce a valid action or final answer.
                // Ask it to try again.
                messages.push({ role: "assistant", content });
                messages.push({
                    role: "user",
                    content:
                        "You must respond with either an Action or a Final Answer. Please try again.",
                });
            }
        }

        // Exceeded max iterations
        return {
            answer:
                "I was unable to find a complete answer within the allowed number of steps.",
            steps,
            totalTokens,
            totalCost: totalTokens * (0.00015 / 1000),
        };
    }
}

// ============================================================
// USAGE
// ============================================================

async function main() {
    const agent = new ReActAgent({
        apiKey: process.env.OPENAI_API_KEY!,
        tools: [searchTool, calculatorTool],
        maxIterations: 10,
        model: "gpt-4o-mini",
    });

    // Example 1: Multi-step question
    const result1 = await agent.run(
        "What is the population of the capital of the country that won the 2022 FIFA World Cup?"
    );
    console.log("\n=== Result ===");
    console.log(`Answer: ${result1.answer}`);
    console.log(`Steps taken: ${result1.steps.length}`);
    console.log(`Tokens used: ${result1.totalTokens}`);
    console.log(`Estimated cost: $${result1.totalCost.toFixed(4)}`);

    // Example 2: Calculation question
    const result2 = await agent.run(
        "If a Node.js server handles 150 requests per second, how many requests does it handle in a day?"
    );
    console.log("\n=== Result ===");
    console.log(`Answer: ${result2.answer}`);
    console.log(`Steps taken: ${result2.steps.length}`);
}

main().catch(console.error);
```

### Intermediate: Plan-and-Execute Agent

This agent creates a plan, executes each step, and re-plans when things go wrong.

```typescript
// plan-execute-agent.ts
// A Plan-and-Execute agent that breaks down complex tasks into steps,
// executes them, and re-plans when steps fail.

import OpenAI from "openai";

// ============================================================
// TYPES
// ============================================================

interface PlanStep {
    id: number;
    description: string;
    status: "pending" | "in_progress" | "completed" | "failed" | "skipped";
    result?: string;
    error?: string;
    dependencies: number[]; // IDs of steps this depends on
}

interface Plan {
    goal: string;
    steps: PlanStep[];
    currentStepIndex: number;
    version: number; // Incremented on re-plan
}

interface ExecutionContext {
    goal: string;
    completedSteps: { description: string; result: string }[];
    availableTools: string[];
}

// ============================================================
// PLANNER
// ============================================================

class Planner {
    private client: OpenAI;
    private model: string;

    constructor(client: OpenAI, model: string = "gpt-4o") {
        this.client = client;
        this.model = model;
    }

    async createPlan(goal: string, tools: string[]): Promise<Plan> {
        const response = await this.client.chat.completions.create({
            model: this.model,
            messages: [
                {
                    role: "system",
                    content: `You are a planning agent. Given a goal, create a step-by-step plan.

Rules:
1. Each step should be a single, concrete action.
2. Steps should be numbered sequentially.
3. Identify dependencies (which steps must complete before others).
4. Keep the plan to 3-8 steps (no more than necessary).
5. Each step should be achievable with the available tools.

Available tools: ${tools.join(", ")}

Respond in JSON format:
{
    "steps": [
        {
            "id": 1,
            "description": "What to do",
            "dependencies": []
        },
        {
            "id": 2,
            "description": "What to do next",
            "dependencies": [1]
        }
    ]
}`,
                },
                {
                    role: "user",
                    content: `Create a plan for: ${goal}`,
                },
            ],
            temperature: 0,
            response_format: { type: "json_object" },
        });

        const parsed = JSON.parse(response.choices[0]?.message?.content ?? "{}");

        return {
            goal,
            steps: parsed.steps.map((s: any) => ({
                ...s,
                status: "pending" as const,
            })),
            currentStepIndex: 0,
            version: 1,
        };
    }

    async replan(
        originalGoal: string,
        completedSteps: { description: string; result: string }[],
        failedStep: { description: string; error: string },
        remainingSteps: string[],
        tools: string[]
    ): Promise<PlanStep[]> {
        const response = await this.client.chat.completions.create({
            model: this.model,
            messages: [
                {
                    role: "system",
                    content: `You are a re-planning agent. A previous plan failed at one step.
Given what was already completed, the failure, and what remains,
create a revised plan for the remaining work.

Available tools: ${tools.join(", ")}

Respond in JSON format:
{
    "steps": [
        {
            "id": 1,
            "description": "Revised step",
            "dependencies": []
        }
    ]
}`,
                },
                {
                    role: "user",
                    content: `Original goal: ${originalGoal}

Completed steps:
${completedSteps.map((s, i) => `${i + 1}. ${s.description} -> Result: ${s.result}`).join("\n")}

Failed step: ${failedStep.description}
Error: ${failedStep.error}

Remaining steps that were planned:
${remainingSteps.map((s, i) => `${i + 1}. ${s}`).join("\n")}

Create a revised plan for the remaining work, accounting for the failure.`,
                },
            ],
            temperature: 0,
            response_format: { type: "json_object" },
        });

        const parsed = JSON.parse(response.choices[0]?.message?.content ?? "{}");
        return parsed.steps.map((s: any) => ({
            ...s,
            status: "pending" as const,
        }));
    }
}

// ============================================================
// EXECUTOR
// ============================================================

class StepExecutor {
    private client: OpenAI;
    private model: string;
    private tools: Map<string, (input: string) => Promise<string>>;

    constructor(
        client: OpenAI,
        tools: Map<string, (input: string) => Promise<string>>,
        model: string = "gpt-4o-mini"
    ) {
        this.client = client;
        this.tools = tools;
        this.model = model;
    }

    async executeStep(
        step: PlanStep,
        context: ExecutionContext
    ): Promise<{ success: boolean; result?: string; error?: string }> {
        console.log(`\n  Executing Step ${step.id}: ${step.description}`);

        try {
            const response = await this.client.chat.completions.create({
                model: this.model,
                messages: [
                    {
                        role: "system",
                        content: `You are a step executor. Execute the given step using available tools.

Available tools: ${Array.from(this.tools.keys()).join(", ")}

Previous step results:
${context.completedSteps.map((s) => `- ${s.description}: ${s.result}`).join("\n") || "None"}

To use a tool, respond with:
TOOL: [tool_name]
INPUT: [input]

If the step can be completed without tools, respond with:
RESULT: [your result]`,
                    },
                    {
                        role: "user",
                        content: `Execute this step: ${step.description}`,
                    },
                ],
                temperature: 0,
            });

            const content = response.choices[0]?.message?.content ?? "";

            // Check if the executor wants to use a tool
            const toolMatch = content.match(/TOOL:\s*(.*)/);
            const inputMatch = content.match(/INPUT:\s*(.*)/s);

            if (toolMatch && inputMatch) {
                const toolName = toolMatch[1].trim();
                const toolInput = inputMatch[1].trim();
                const tool = this.tools.get(toolName);

                if (!tool) {
                    return {
                        success: false,
                        error: `Tool "${toolName}" not found`,
                    };
                }

                const toolResult = await tool(toolInput);
                console.log(`  Tool result: ${toolResult.substring(0, 100)}...`);
                return { success: true, result: toolResult };
            }

            // Direct result
            const resultMatch = content.match(/RESULT:\s*(.*)/s);
            if (resultMatch) {
                return { success: true, result: resultMatch[1].trim() };
            }

            return { success: true, result: content };
        } catch (error) {
            return {
                success: false,
                error: (error as Error).message,
            };
        }
    }
}

// ============================================================
// PLAN-AND-EXECUTE AGENT
// ============================================================

class PlanAndExecuteAgent {
    private planner: Planner;
    private executor: StepExecutor;
    private client: OpenAI;
    private toolNames: string[];
    private maxReplans: number;

    constructor(options: {
        apiKey: string;
        tools: Map<string, (input: string) => Promise<string>>;
        model?: string;
        maxReplans?: number;
    }) {
        this.client = new OpenAI({ apiKey: options.apiKey });
        this.planner = new Planner(this.client, options.model ?? "gpt-4o");
        this.executor = new StepExecutor(
            this.client,
            options.tools,
            "gpt-4o-mini"
        );
        this.toolNames = Array.from(options.tools.keys());
        this.maxReplans = options.maxReplans ?? 3;
    }

    async run(goal: string): Promise<{
        success: boolean;
        results: { step: string; result: string }[];
        plan: Plan;
    }> {
        console.log(`\nGoal: ${goal}`);
        console.log("=".repeat(60));

        // Step 1: Create the plan
        console.log("\n--- Planning Phase ---");
        let plan = await this.planner.createPlan(goal, this.toolNames);

        console.log("Plan created:");
        plan.steps.forEach((s) => {
            console.log(`  ${s.id}. ${s.description} (depends on: ${s.dependencies.join(", ") || "none"})`);
        });

        // Step 2: Execute the plan
        console.log("\n--- Execution Phase ---");
        const results: { step: string; result: string }[] = [];
        let replanCount = 0;

        for (let i = 0; i < plan.steps.length; i++) {
            const step = plan.steps[i];

            // Check dependencies
            const depsComplete = step.dependencies.every(
                (depId) =>
                    plan.steps.find((s) => s.id === depId)?.status === "completed"
            );

            if (!depsComplete) {
                console.log(
                    `  Skipping Step ${step.id}: dependencies not met`
                );
                step.status = "skipped";
                continue;
            }

            step.status = "in_progress";

            const context: ExecutionContext = {
                goal,
                completedSteps: results,
                availableTools: this.toolNames,
            };

            const result = await this.executor.executeStep(step, context);

            if (result.success) {
                step.status = "completed";
                step.result = result.result;
                results.push({
                    step: step.description,
                    result: result.result ?? "",
                });
                console.log(`  Step ${step.id}: COMPLETED`);
            } else {
                step.status = "failed";
                step.error = result.error;
                console.log(`  Step ${step.id}: FAILED - ${result.error}`);

                // Re-plan if we have replans left
                if (replanCount < this.maxReplans) {
                    replanCount++;
                    console.log(`\n--- Re-planning (attempt ${replanCount}) ---`);

                    const remainingSteps = plan.steps
                        .slice(i + 1)
                        .map((s) => s.description);

                    const newSteps = await this.planner.replan(
                        goal,
                        results,
                        {
                            description: step.description,
                            error: result.error ?? "Unknown error",
                        },
                        remainingSteps,
                        this.toolNames
                    );

                    // Replace remaining steps with new plan
                    plan.steps = [
                        ...plan.steps.slice(0, i + 1),
                        ...newSteps,
                    ];
                    plan.version++;

                    console.log("Revised plan:");
                    plan.steps.forEach((s) => {
                        const status =
                            s.status === "completed"
                                ? "[DONE]"
                                : s.status === "failed"
                                  ? "[FAIL]"
                                  : "[TODO]";
                        console.log(`  ${status} ${s.description}`);
                    });
                }
            }
        }

        return {
            success: plan.steps.every(
                (s) => s.status === "completed" || s.status === "skipped"
            ),
            results,
            plan,
        };
    }
}

// ============================================================
// USAGE
// ============================================================

async function main() {
    const tools = new Map<string, (input: string) => Promise<string>>();

    tools.set("read_file", async (path: string) => {
        // Simulated file reading
        if (path.includes("package.json")) {
            return JSON.stringify({
                name: "my-app",
                dependencies: { express: "4.18.0", mongoose: "7.0.0" },
            });
        }
        return `Contents of ${path}`;
    });

    tools.set("write_file", async (input: string) => {
        const [path, ...content] = input.split("\n");
        console.log(`    Writing to ${path}: ${content.join("\n").substring(0, 50)}...`);
        return `File written: ${path}`;
    });

    tools.set("run_command", async (cmd: string) => {
        console.log(`    Running: ${cmd}`);
        if (cmd.includes("npm test")) return "All tests passed (12/12)";
        if (cmd.includes("npm install")) return "Packages installed successfully";
        return `Command executed: ${cmd}`;
    });

    tools.set("search", async (query: string) => {
        return `Search results for "${query}": Found relevant documentation and examples.`;
    });

    const agent = new PlanAndExecuteAgent({
        apiKey: process.env.OPENAI_API_KEY!,
        tools,
        model: "gpt-4o",
        maxReplans: 3,
    });

    const result = await agent.run(
        "Add input validation to the Express API endpoints in the project"
    );

    console.log("\n=== Final Result ===");
    console.log(`Success: ${result.success}`);
    console.log(`Plan version: ${result.plan.version}`);
    console.log("Steps completed:");
    result.results.forEach((r) => {
        console.log(`  - ${r.step}: ${r.result.substring(0, 80)}`);
    });
}

main().catch(console.error);
```

### Advanced: Self-Correcting Agent with Reflection

This agent generates output, critiques it, and iterates until quality is acceptable.

```typescript
// self-correcting-agent.ts
// An agent that generates code, evaluates it with a critic,
// and iterates until the output meets quality standards.

import OpenAI from "openai";

// ============================================================
// TYPES
// ============================================================

interface CriticFeedback {
    quality: "poor" | "acceptable" | "good" | "excellent";
    issues: string[];
    suggestions: string[];
    score: number; // 0-100
    passesThreshold: boolean;
}

interface GenerationAttempt {
    iteration: number;
    output: string;
    feedback: CriticFeedback;
    tokensUsed: number;
}

interface SelfCorrectingResult {
    finalOutput: string;
    iterations: number;
    attempts: GenerationAttempt[];
    totalTokens: number;
    converged: boolean;
}

// ============================================================
// GENERATOR
// ============================================================

class Generator {
    private client: OpenAI;
    private model: string;

    constructor(client: OpenAI, model: string = "gpt-4o-mini") {
        this.client = client;
        this.model = model;
    }

    async generate(
        task: string,
        previousFeedback?: CriticFeedback,
        previousOutput?: string
    ): Promise<{ output: string; tokensUsed: number }> {
        const messages: OpenAI.ChatCompletionMessageParam[] = [
            {
                role: "system",
                content: `You are an expert TypeScript/Node.js developer.
Generate high-quality, production-ready code.
Include error handling, input validation, TypeScript types, and comments.
Follow best practices for security and performance.`,
            },
        ];

        if (previousFeedback && previousOutput) {
            messages.push({
                role: "user",
                content: `Task: ${task}

Your previous attempt:
\`\`\`typescript
${previousOutput}
\`\`\`

The code reviewer found these issues:
${previousFeedback.issues.map((i) => `- ${i}`).join("\n")}

Suggestions for improvement:
${previousFeedback.suggestions.map((s) => `- ${s}`).join("\n")}

Please generate an improved version that addresses ALL the issues above.
Keep what was good, fix what was bad.`,
            });
        } else {
            messages.push({
                role: "user",
                content: `Task: ${task}\n\nGenerate the complete TypeScript code.`,
            });
        }

        const response = await this.client.chat.completions.create({
            model: this.model,
            messages,
            temperature: 0.2,
            max_tokens: 2000,
        });

        const content = response.choices[0]?.message?.content ?? "";
        const codeMatch = content.match(/```(?:typescript|ts)?\n([\s\S]*?)```/);
        const code = codeMatch ? codeMatch[1].trim() : content;

        return {
            output: code,
            tokensUsed: response.usage?.total_tokens ?? 0,
        };
    }
}

// ============================================================
// CRITIC
// ============================================================

class Critic {
    private client: OpenAI;
    private model: string;
    private qualityThreshold: number;

    constructor(
        client: OpenAI,
        model: string = "gpt-4o",
        qualityThreshold: number = 75
    ) {
        this.client = client;
        this.model = model;
        this.qualityThreshold = qualityThreshold;
    }

    async evaluate(
        task: string,
        code: string
    ): Promise<{ feedback: CriticFeedback; tokensUsed: number }> {
        const response = await this.client.chat.completions.create({
            model: this.model,
            messages: [
                {
                    role: "system",
                    content: `You are a senior code reviewer. Evaluate the given code rigorously.

Check for:
1. Correctness: Does it solve the task correctly?
2. Error handling: Are edge cases handled? Are errors caught and reported?
3. Security: Any injection vulnerabilities? Input validation?
4. TypeScript: Proper types? No 'any' where avoidable?
5. Performance: Any obvious inefficiencies?
6. Readability: Clear variable names? Useful comments?
7. Best practices: Follows Node.js/TypeScript conventions?

Respond in JSON:
{
    "quality": "poor|acceptable|good|excellent",
    "score": 0-100,
    "issues": ["issue 1", "issue 2"],
    "suggestions": ["suggestion 1", "suggestion 2"]
}

Be thorough but fair. Score meanings:
- 0-30: poor (major bugs, security issues, missing core functionality)
- 31-60: acceptable (works but has notable issues)
- 61-80: good (solid with minor improvements possible)
- 81-100: excellent (production-ready, well-crafted)`,
                },
                {
                    role: "user",
                    content: `Task: ${task}\n\nCode to review:\n\`\`\`typescript\n${code}\n\`\`\``,
                },
            ],
            temperature: 0,
            response_format: { type: "json_object" },
        });

        const parsed = JSON.parse(
            response.choices[0]?.message?.content ?? "{}"
        );

        return {
            feedback: {
                quality: parsed.quality ?? "poor",
                issues: parsed.issues ?? [],
                suggestions: parsed.suggestions ?? [],
                score: parsed.score ?? 0,
                passesThreshold: (parsed.score ?? 0) >= this.qualityThreshold,
            },
            tokensUsed: response.usage?.total_tokens ?? 0,
        };
    }
}

// ============================================================
// SELF-CORRECTING AGENT
// ============================================================

class SelfCorrectingAgent {
    private generator: Generator;
    private critic: Critic;
    private maxIterations: number;

    constructor(options: {
        apiKey: string;
        generatorModel?: string;
        criticModel?: string;
        qualityThreshold?: number;
        maxIterations?: number;
    }) {
        const client = new OpenAI({ apiKey: options.apiKey });
        this.generator = new Generator(
            client,
            options.generatorModel ?? "gpt-4o-mini"
        );
        this.critic = new Critic(
            client,
            options.criticModel ?? "gpt-4o",
            options.qualityThreshold ?? 75
        );
        this.maxIterations = options.maxIterations ?? 4;
    }

    async run(task: string): Promise<SelfCorrectingResult> {
        console.log(`\nTask: ${task}`);
        console.log("=".repeat(60));

        const attempts: GenerationAttempt[] = [];
        let totalTokens = 0;
        let previousFeedback: CriticFeedback | undefined;
        let previousOutput: string | undefined;
        let converged = false;

        for (let i = 0; i < this.maxIterations; i++) {
            console.log(`\n--- Iteration ${i + 1} ---`);

            // GENERATE
            console.log("Generating...");
            const generation = await this.generator.generate(
                task,
                previousFeedback,
                previousOutput
            );
            totalTokens += generation.tokensUsed;

            console.log(
                `Generated ${generation.output.split("\n").length} lines of code`
            );

            // CRITIQUE
            console.log("Evaluating...");
            const evaluation = await this.critic.evaluate(
                task,
                generation.output
            );
            totalTokens += evaluation.tokensUsed;

            const attempt: GenerationAttempt = {
                iteration: i + 1,
                output: generation.output,
                feedback: evaluation.feedback,
                tokensUsed: generation.tokensUsed + evaluation.tokensUsed,
            };
            attempts.push(attempt);

            console.log(`Quality: ${evaluation.feedback.quality} (${evaluation.feedback.score}/100)`);
            console.log(`Issues: ${evaluation.feedback.issues.length}`);
            evaluation.feedback.issues.forEach((issue) =>
                console.log(`  - ${issue}`)
            );

            // CHECK THRESHOLD
            if (evaluation.feedback.passesThreshold) {
                console.log(
                    `\nQuality threshold met at iteration ${i + 1}!`
                );
                converged = true;
                break;
            }

            // Prepare for next iteration
            previousFeedback = evaluation.feedback;
            previousOutput = generation.output;

            console.log("Below threshold, iterating...");
        }

        // Return the best attempt
        const bestAttempt = attempts.reduce((best, current) =>
            current.feedback.score > best.feedback.score ? current : best
        );

        return {
            finalOutput: bestAttempt.output,
            iterations: attempts.length,
            attempts,
            totalTokens,
            converged,
        };
    }
}

// ============================================================
// USAGE
// ============================================================

async function main() {
    const agent = new SelfCorrectingAgent({
        apiKey: process.env.OPENAI_API_KEY!,
        generatorModel: "gpt-4o-mini",   // Cheaper model generates
        criticModel: "gpt-4o",           // Stronger model critiques
        qualityThreshold: 75,
        maxIterations: 4,
    });

    const result = await agent.run(
        "Create a rate limiting middleware for Express.js that limits requests per IP address. " +
        "Support configurable window size and max requests. " +
        "Use a sliding window algorithm. Include TypeScript types."
    );

    console.log("\n=== Final Result ===");
    console.log(`Converged: ${result.converged}`);
    console.log(`Iterations: ${result.iterations}`);
    console.log(`Total tokens: ${result.totalTokens}`);
    console.log(`Score progression: ${result.attempts.map((a) => a.feedback.score).join(" -> ")}`);
    console.log(`\nFinal code:\n${result.finalOutput}`);
}

main().catch(console.error);
```

### Production: Hybrid Architecture (Router + ReAct + Reflection + Fallback)

This is a production-ready agent that combines multiple patterns.

```typescript
// hybrid-agent.ts
// A production hybrid agent combining Router, ReAct, Reflection, and Fallback.
// This is the kind of architecture used in real agent products.

import OpenAI from "openai";

// ============================================================
// TYPES
// ============================================================

type TaskComplexity = "simple" | "medium" | "complex";
type TaskCategory = "coding" | "research" | "analysis" | "general";

interface ClassificationResult {
    category: TaskCategory;
    complexity: TaskComplexity;
    confidence: number;
    reasoning: string;
}

interface AgentResponse {
    content: string;
    metadata: {
        architecture: string;
        steps: number;
        reflectionIterations: number;
        totalTokens: number;
        latencyMs: number;
        cost: number;
        fallbackUsed: boolean;
    };
}

interface ToolDefinition {
    name: string;
    description: string;
    execute: (input: string) => Promise<string>;
}

// ============================================================
// ROUTER: Classifies input and routes to the right handler
// ============================================================

class Router {
    private client: OpenAI;

    constructor(client: OpenAI) {
        this.client = client;
    }

    async classify(input: string): Promise<ClassificationResult> {
        const response = await this.client.chat.completions.create({
            model: "gpt-4o-mini", // Use cheap model for classification
            messages: [
                {
                    role: "system",
                    content: `Classify the user's request into a category and complexity level.

Categories:
- coding: Writing, debugging, or reviewing code
- research: Finding information, comparing options, investigating
- analysis: Analyzing data, documents, or situations
- general: Conversation, explanations, simple questions

Complexity:
- simple: Can be answered directly in one step
- medium: Requires 2-5 steps with tools
- complex: Requires planning, multiple tools, and verification

Respond in JSON:
{
    "category": "coding|research|analysis|general",
    "complexity": "simple|medium|complex",
    "confidence": 0.0-1.0,
    "reasoning": "Brief explanation"
}`,
                },
                { role: "user", content: input },
            ],
            temperature: 0,
            response_format: { type: "json_object" },
            max_tokens: 200,
        });

        return JSON.parse(response.choices[0]?.message?.content ?? "{}");
    }
}

// ============================================================
// DIRECT HANDLER: For simple tasks (no loop needed)
// ============================================================

class DirectHandler {
    private client: OpenAI;

    constructor(client: OpenAI) {
        this.client = client;
    }

    async handle(input: string): Promise<string> {
        const response = await this.client.chat.completions.create({
            model: "gpt-4o-mini",
            messages: [
                {
                    role: "system",
                    content:
                        "You are a helpful assistant. Answer concisely and accurately.",
                },
                { role: "user", content: input },
            ],
            temperature: 0.3,
        });

        return response.choices[0]?.message?.content ?? "";
    }
}

// ============================================================
// REACT HANDLER: For medium complexity tasks
// ============================================================

class ReActHandler {
    private client: OpenAI;
    private tools: Map<string, ToolDefinition>;
    private maxSteps: number;

    constructor(
        client: OpenAI,
        tools: Map<string, ToolDefinition>,
        maxSteps: number = 8
    ) {
        this.client = client;
        this.tools = tools;
        this.maxSteps = maxSteps;
    }

    async handle(
        input: string
    ): Promise<{ answer: string; steps: number; tokens: number }> {
        const toolDescriptions = Array.from(this.tools.values())
            .map((t) => `- ${t.name}: ${t.description}`)
            .join("\n");

        const messages: OpenAI.ChatCompletionMessageParam[] = [
            {
                role: "system",
                content: `You solve problems step-by-step using tools.

Available tools:
${toolDescriptions}

Format:
Thought: [reasoning]
Action: [tool_name]
Action Input: [input]

When done:
Thought: [reasoning]
Final Answer: [complete answer]`,
            },
            { role: "user", content: input },
        ];

        let steps = 0;
        let totalTokens = 0;

        for (let i = 0; i < this.maxSteps; i++) {
            const response = await this.client.chat.completions.create({
                model: "gpt-4o",
                messages,
                temperature: 0,
                max_tokens: 800,
            });

            const content = response.choices[0]?.message?.content ?? "";
            totalTokens += response.usage?.total_tokens ?? 0;
            steps++;

            // Check for final answer
            const finalMatch = content.match(/Final Answer:\s*([\s\S]*)/);
            if (finalMatch) {
                return {
                    answer: finalMatch[1].trim(),
                    steps,
                    tokens: totalTokens,
                };
            }

            // Extract and execute action
            const actionMatch = content.match(/Action:\s*(.*)/);
            const inputMatch = content.match(/Action Input:\s*(.*)/s);

            if (actionMatch && inputMatch) {
                const toolName = actionMatch[1].trim();
                const toolInput = inputMatch[1].trim();
                const tool = this.tools.get(toolName);

                let observation: string;
                if (tool) {
                    observation = await tool.execute(toolInput);
                } else {
                    observation = `Error: Unknown tool "${toolName}"`;
                }

                messages.push({ role: "assistant", content });
                messages.push({
                    role: "user",
                    content: `Observation: ${observation}`,
                });
            } else {
                messages.push({ role: "assistant", content });
                messages.push({
                    role: "user",
                    content: "Please provide an Action or Final Answer.",
                });
            }
        }

        return {
            answer: "Could not resolve within step limit.",
            steps,
            tokens: totalTokens,
        };
    }
}

// ============================================================
// REFLECTOR: Evaluates and improves output quality
// ============================================================

class Reflector {
    private client: OpenAI;
    private maxIterations: number;
    private threshold: number;

    constructor(
        client: OpenAI,
        maxIterations: number = 2,
        threshold: number = 70
    ) {
        this.client = client;
        this.maxIterations = maxIterations;
        this.threshold = threshold;
    }

    async reflect(
        task: string,
        output: string
    ): Promise<{
        improvedOutput: string;
        iterations: number;
        tokens: number;
    }> {
        let currentOutput = output;
        let totalTokens = 0;

        for (let i = 0; i < this.maxIterations; i++) {
            // Critique
            const critiqueResponse = await this.client.chat.completions.create({
                model: "gpt-4o",
                messages: [
                    {
                        role: "system",
                        content: `You are a quality evaluator. Rate the response quality.
Respond in JSON: { "score": 0-100, "issues": ["..."], "suggestions": ["..."] }`,
                    },
                    {
                        role: "user",
                        content: `Task: ${task}\n\nResponse:\n${currentOutput}`,
                    },
                ],
                temperature: 0,
                response_format: { type: "json_object" },
            });

            totalTokens += critiqueResponse.usage?.total_tokens ?? 0;

            const critique = JSON.parse(
                critiqueResponse.choices[0]?.message?.content ?? "{}"
            );

            if ((critique.score ?? 0) >= this.threshold) {
                return {
                    improvedOutput: currentOutput,
                    iterations: i + 1,
                    tokens: totalTokens,
                };
            }

            // Improve
            const improveResponse = await this.client.chat.completions.create({
                model: "gpt-4o",
                messages: [
                    {
                        role: "system",
                        content:
                            "Improve the response based on the feedback. Keep what is good, fix what is not.",
                    },
                    {
                        role: "user",
                        content: `Task: ${task}\n\nCurrent response:\n${currentOutput}\n\nIssues:\n${(critique.issues ?? []).join("\n")}\n\nSuggestions:\n${(critique.suggestions ?? []).join("\n")}`,
                    },
                ],
                temperature: 0.2,
            });

            totalTokens += improveResponse.usage?.total_tokens ?? 0;
            currentOutput =
                improveResponse.choices[0]?.message?.content ?? currentOutput;
        }

        return {
            improvedOutput: currentOutput,
            iterations: this.maxIterations,
            tokens: totalTokens,
        };
    }
}

// ============================================================
// HYBRID AGENT: Combines all patterns
// ============================================================

class HybridAgent {
    private client: OpenAI;
    private router: Router;
    private directHandler: DirectHandler;
    private reactHandler: ReActHandler;
    private reflector: Reflector;
    private costBudget: number;
    private timeoutMs: number;

    constructor(options: {
        apiKey: string;
        tools: ToolDefinition[];
        costBudget?: number;
        timeoutMs?: number;
    }) {
        this.client = new OpenAI({ apiKey: options.apiKey });
        this.router = new Router(this.client);
        this.directHandler = new DirectHandler(this.client);

        const toolMap = new Map(
            options.tools.map((t) => [t.name, t])
        );
        this.reactHandler = new ReActHandler(this.client, toolMap, 8);
        this.reflector = new Reflector(this.client, 2, 70);

        this.costBudget = options.costBudget ?? 0.50; // $0.50 max per request
        this.timeoutMs = options.timeoutMs ?? 60000; // 60 second timeout
    }

    async run(input: string): Promise<AgentResponse> {
        const startTime = Date.now();
        let totalTokens = 0;
        let fallbackUsed = false;

        try {
            // ===== PHASE 1: ROUTE =====
            console.log("\n[Router] Classifying input...");
            const classification = await this.router.classify(input);
            console.log(
                `[Router] Category: ${classification.category}, ` +
                `Complexity: ${classification.complexity}, ` +
                `Confidence: ${classification.confidence}`
            );

            let content: string;
            let steps = 0;
            let reflectionIterations = 0;
            let architecture: string;

            // ===== PHASE 2: EXECUTE (based on classification) =====
            if (
                classification.complexity === "simple" &&
                classification.confidence > 0.8
            ) {
                // Simple task: direct answer, no tools needed
                console.log("[Direct] Handling simple task...");
                content = await this.directHandler.handle(input);
                architecture = "direct";
                steps = 1;
            } else if (classification.complexity === "medium") {
                // Medium task: ReAct loop with tools
                console.log("[ReAct] Handling medium task...");
                const result = await this.reactHandler.handle(input);
                content = result.answer;
                steps = result.steps;
                totalTokens += result.tokens;
                architecture = "react";
            } else {
                // Complex task: ReAct + Reflection
                console.log("[ReAct+Reflect] Handling complex task...");
                const reactResult = await this.reactHandler.handle(input);
                content = reactResult.answer;
                steps = reactResult.steps;
                totalTokens += reactResult.tokens;

                // Reflect on the output
                console.log("[Reflector] Evaluating output quality...");
                const reflectionResult = await this.reflector.reflect(
                    input,
                    content
                );
                content = reflectionResult.improvedOutput;
                reflectionIterations = reflectionResult.iterations;
                totalTokens += reflectionResult.tokens;
                architecture = "react+reflection";
            }

            // ===== PHASE 3: RETURN =====
            const latencyMs = Date.now() - startTime;
            const estimatedCost = totalTokens * 0.00003; // rough estimate

            return {
                content,
                metadata: {
                    architecture,
                    steps,
                    reflectionIterations,
                    totalTokens,
                    latencyMs,
                    cost: estimatedCost,
                    fallbackUsed,
                },
            };
        } catch (error) {
            // ===== FALLBACK: If anything fails, use direct handler =====
            console.log("[Fallback] Primary path failed, using direct handler");
            fallbackUsed = true;

            const content = await this.directHandler.handle(
                input + "\n\n(Note: Please provide a helpful response based on your knowledge.)"
            );

            return {
                content,
                metadata: {
                    architecture: "fallback",
                    steps: 1,
                    reflectionIterations: 0,
                    totalTokens: 0,
                    latencyMs: Date.now() - startTime,
                    cost: 0,
                    fallbackUsed: true,
                },
            };
        }
    }
}

// ============================================================
// USAGE
// ============================================================

async function main() {
    const tools: ToolDefinition[] = [
        {
            name: "search",
            description: "Search the web for information",
            execute: async (query) => `Results for "${query}": relevant information found.`,
        },
        {
            name: "read_file",
            description: "Read a file from the filesystem",
            execute: async (path) => `Contents of ${path}: [file content here]`,
        },
        {
            name: "run_code",
            description: "Execute JavaScript/TypeScript code",
            execute: async (code) => `Code output: [execution result]`,
        },
        {
            name: "database_query",
            description: "Query a database with SQL",
            execute: async (sql) => `Query results: [data rows]`,
        },
    ];

    const agent = new HybridAgent({
        apiKey: process.env.OPENAI_API_KEY!,
        tools,
        costBudget: 0.50,
        timeoutMs: 60000,
    });

    // Simple task -> Direct handler
    console.log("\n" + "=".repeat(60));
    console.log("Test 1: Simple question");
    const r1 = await agent.run("What is the difference between let and const in JavaScript?");
    console.log(`\nArchitecture used: ${r1.metadata.architecture}`);
    console.log(`Response: ${r1.content.substring(0, 200)}...`);

    // Medium task -> ReAct
    console.log("\n" + "=".repeat(60));
    console.log("Test 2: Medium complexity");
    const r2 = await agent.run(
        "Find the current Node.js LTS version and tell me if Express 4.x is compatible with it"
    );
    console.log(`\nArchitecture used: ${r2.metadata.architecture}`);
    console.log(`Steps: ${r2.metadata.steps}`);
    console.log(`Response: ${r2.content.substring(0, 200)}...`);

    // Complex task -> ReAct + Reflection
    console.log("\n" + "=".repeat(60));
    console.log("Test 3: Complex task");
    const r3 = await agent.run(
        "Analyze the project's database queries for N+1 problems, " +
        "suggest optimizations with code examples, and estimate the performance improvement"
    );
    console.log(`\nArchitecture used: ${r3.metadata.architecture}`);
    console.log(`Steps: ${r3.metadata.steps}`);
    console.log(`Reflection iterations: ${r3.metadata.reflectionIterations}`);
    console.log(`Response: ${r3.content.substring(0, 200)}...`);
}

main().catch(console.error);
```

---

## 13. Projects

### Mini Project: ReAct Agent with Search and Calculator

**Objective:** Build a ReAct agent from scratch that can answer complex questions using
web search and mathematical calculations.

**Requirements:**
- Implement the full ReAct loop (Thought/Action/Observation)
- Support at least two tools: search and calculator
- Handle multi-step reasoning (questions requiring 2-5 tool calls)
- Include a maximum iteration limit
- Track and display token usage and cost
- Handle tool errors gracefully

**Steps:**
1. Set up a TypeScript project with the OpenAI SDK
2. Define the tool interface and implement search and calculator tools
3. Build the prompt template with tool descriptions
4. Implement the response parser (extract Thought, Action, Action Input, Final Answer)
5. Build the agent loop
6. Test with multi-step questions like:
   - "What is the GDP per capita of Japan multiplied by the population of Tokyo?"
   - "How many days between the release of Node.js 18 and Node.js 20?"
7. Add error handling for: tool not found, parsing failure, max iterations reached

**Evaluation criteria:**
- Agent correctly chains multiple tool calls
- Agent handles tool errors without crashing
- Agent respects max iteration limit
- Code is well-typed with TypeScript

**Stretch goals:**
- Add a third tool (e.g., weather API, date calculator)
- Implement streaming for real-time output of Thought/Action/Observation
- Add cost tracking with configurable budget limits

---

### Medium Project: Plan-and-Execute Coding Assistant

**Objective:** Build an agent that takes a coding task, breaks it into a plan, executes each
step, and can re-plan when steps fail.

**Requirements:**
- Separate planner (creates the plan) and executor (runs each step)
- Use a stronger model for planning, cheaper model for execution
- Support re-planning when a step fails (up to 3 re-plans)
- Tools: file reader, file writer, code runner, search
- Track plan versions and step statuses
- Show the user the plan before execution

**Steps:**
1. Build the Planner class that generates structured plans (JSON output)
2. Build the StepExecutor class that executes individual steps
3. Build the orchestrator that runs the plan and handles failures
4. Implement re-planning logic (pass failure context to the planner)
5. Test with tasks like:
   - "Add input validation to this Express endpoint" (provide sample code)
   - "Refactor this function to use async/await instead of callbacks"
   - "Add error handling and logging to this database module"
6. Test re-planning: introduce a deliberate failure (e.g., file not found) and verify
   the agent re-plans around it

**Evaluation criteria:**
- Plan is coherent and has correct step dependencies
- Executor handles each step independently
- Re-planning produces a viable alternative when a step fails
- Plan is displayed to the user before execution begins

**Stretch goals:**
- Add parallel execution for independent steps (use Promise.all)
- Implement user approval gate between planning and execution
- Add step-level cost tracking and total budget enforcement
- Create a progress bar that shows plan completion percentage

---

### Advanced Project: Autonomous Research Agent

**Objective:** Build an autonomous agent that can conduct comprehensive research on a topic.
Given a research question, it decomposes the question into sub-goals, searches for
information, cross-references sources, self-corrects when it finds contradictions, and
produces a structured research report.

**Requirements:**
- Goal decomposition: Break the research question into 3-7 sub-goals
- Progress tracking: Show completion status for each sub-goal
- Multi-source research: Search multiple sources and cross-reference
- Self-correction: Detect contradictions between sources and resolve them
- Quality reflection: Evaluate the report before delivering it
- Safety guardrails: Max iterations (25), max cost ($2), max time (10 min)
- Human checkpoint: After every 5 steps, summarize progress and ask if user wants to continue

**Architecture:**
```
Research Question
  --> Goal Decomposition (Plan-and-Execute)
    --> For each sub-goal:
      --> Search (ReAct loop)
      --> Validate findings (Reflection)
      --> Cross-reference with other sub-goals
    --> Compile Report (Pipeline)
      --> Stage 1: Organize findings by sub-goal
      --> Stage 2: Identify and resolve contradictions
      --> Stage 3: Generate narrative
      --> Stage 4: Add citations
      --> Stage 5: Quality review (Reflection)
    --> Return Report
```

**Steps:**
1. Build the GoalDecomposer that breaks questions into sub-goals with completion criteria
2. Build the Researcher (ReAct agent) that searches and collects information per sub-goal
3. Build the CrossReferencer that finds contradictions between findings
4. Build the ReportCompiler (pipeline) that structures findings into a report
5. Build the QualityReviewer (reflection) that evaluates the final report
6. Build the Orchestrator that ties everything together with guardrails
7. Test with research questions like:
   - "Compare the pros and cons of GraphQL vs REST for a new microservices architecture"
   - "What are the current best practices for handling authentication in single-page applications?"
   - "Analyze the tradeoffs between SQL and NoSQL databases for a high-traffic e-commerce platform"

**Evaluation criteria:**
- Sub-goals are relevant and complete
- Research covers multiple perspectives
- Contradictions are identified and addressed
- Final report is well-structured with citations
- Guardrails prevent runaway cost and time
- Human checkpoints work correctly

**Stretch goals:**
- Save intermediate state so research can be resumed if interrupted
- Generate a confidence score for each finding
- Produce a "dissenting views" section for controversial topics
- Export the report as Markdown with a table of contents

---

## 14. Interview Questions

### Question 1: What is the ReAct pattern and why does it outperform pure reasoning or pure acting approaches?

**Answer:** ReAct (Reasoning + Acting) interleaves explicit reasoning steps with tool-use
actions. Each cycle has three parts: Thought (the model reasons about what to do), Action
(the model calls a tool), and Observation (the tool result is fed back).

It outperforms pure reasoning (chain-of-thought alone) because reasoning without action
cannot access real-world information -- the model hallucinates facts instead of looking them
up. It outperforms pure acting (tool use without reasoning) because acting without reasoning
leads to irrelevant or redundant tool calls -- the model does not plan which tool to use or
evaluate whether the result is useful.

The key insight is that reasoning grounds the actions (prevents random tool calls) and
actions ground the reasoning (prevents hallucinated facts). They complement each other.

---

### Question 2: When would you choose Plan-and-Execute over ReAct?

**Answer:** Choose Plan-and-Execute when:
1. The task has more than 5 steps -- ReAct's context window fills up and reasoning degrades.
2. You can identify all steps upfront -- the task structure is predictable.
3. Some steps can be parallelized -- Plan-and-Execute enables `Promise.all` for independent
   steps, ReAct is strictly sequential.
4. Token cost matters -- planning once and executing with cheaper calls is more cost-effective
   than reasoning at every step.
5. User transparency is important -- showing the plan before execution builds trust.

Choose ReAct when steps depend heavily on previous results, when you cannot predict the path
upfront, or when the task is short (1-5 steps) where planning overhead is not justified.

---

### Question 3: How do you prevent an autonomous agent from entering an infinite loop?

**Answer:** Multiple layers of protection:
1. **Hard iteration limit.** Set a maximum number of loop iterations (e.g., 25). After
   hitting this limit, the agent must stop and return whatever it has.
2. **Cost budget.** Track cumulative API cost. If the agent exceeds a budget (e.g., $2),
   terminate.
3. **Time limit.** Set a wall-clock timeout (e.g., 10 minutes). Use `setTimeout` or
   `AbortController`.
4. **Repeated action detection.** Track the last N actions. If the agent repeats the same
   action with the same input 3 times, force it to try a different approach or stop.
5. **Progress detection.** After every K steps, evaluate whether the agent has made
   meaningful progress. If not, escalate to a human.
6. **Human checkpoints.** Every N steps, pause and ask the user if they want to continue.
   This is the most reliable safeguard.

---

### Question 4: Explain the reflection/self-correction pattern. When is it worth the extra cost?

**Answer:** The reflection pattern adds a critique step after generation. The agent produces
output, then a separate LLM call (the critic) evaluates the output for quality, correctness,
and completeness. If the output fails quality checks, the agent revises it using the
critic's feedback. This loop continues until quality is acceptable or max iterations is
reached.

It is worth the extra cost when:
1. The cost of delivering wrong output exceeds the cost of extra LLM calls (e.g., code that
   will be deployed, content that will be published).
2. You have a reliable critic (deterministic validation like running tests, linting, or
   type-checking is ideal).
3. The task has clear quality criteria that can be evaluated programmatically.

It is not worth it for simple factual queries, real-time responses, or when the first
attempt is usually sufficient.

---

### Question 5: How would you design a router architecture for a multi-purpose AI assistant?

**Answer:** The router has three components:

1. **Classifier.** Takes user input and classifies it by intent (coding, research, creative
   writing, data analysis) and complexity (simple, medium, complex). Use a fast, cheap model
   (GPT-4o-mini) or embedding-based classification for speed.

2. **Handler registry.** A map of intent -> handler. Each handler is a specialized agent
   optimized for its task type. The coding handler has code tools and a coding system prompt.
   The research handler has search tools and a research prompt. Different handlers can use
   different models.

3. **Fallback handler.** When classification confidence is below a threshold or when a
   handler fails, route to a general-purpose handler. This ensures the system always produces
   a response.

The architecture scales horizontally -- adding a new capability means adding a new handler
and updating the classifier, without modifying existing handlers.

---

### Question 6: What are the tradeoffs between using the same LLM as both generator and critic in a reflection loop?

**Answer:**

**Same model (e.g., GPT-4o for both):**
- Pro: Simpler infrastructure, single API integration
- Pro: The model understands its own output style
- Con: Shared blind spots -- if the generator makes a mistake the model does not understand,
  the critic will not catch it either
- Con: More expensive per iteration

**Different models (e.g., GPT-4o-mini generates, GPT-4o critiques):**
- Pro: Cost-effective -- cheap generation, expensive critique only when needed
- Pro: The critic may catch errors the generator's model class cannot
- Con: Style mismatch -- the critic evaluates in a different "mindset"
- Con: More complex infrastructure, two model integrations

**Deterministic critic (linter, test suite, type checker):**
- Pro: No hallucination in the critique -- errors are real
- Pro: Zero additional LLM cost for critique
- Pro: Perfectly reproducible
- Con: Limited to what the tool can check (a linter cannot evaluate business logic)
- Con: Cannot provide nuanced suggestions

Best practice: use deterministic critics where possible (run the code, check types), and
supplement with an LLM critic for aspects that cannot be checked deterministically.

---

### Question 7: How would you implement a hybrid architecture for a production coding assistant?

**Answer:** The system would use four patterns:

1. **Pipeline** for input processing: parse the request, detect language, check for code
   blocks, retrieve relevant files from the project context.

2. **Router** for task classification: is this a code generation, debugging, explanation,
   or refactoring task? Route to the specialized handler.

3. **ReAct** or **Plan-and-Execute** for execution: simple tasks (explain this code) go to
   a direct handler. Medium tasks (fix this bug) use ReAct. Complex tasks (add authentication
   to the project) use Plan-and-Execute.

4. **Reflection** for quality: after generating code, run the linter (deterministic critic),
   type checker (deterministic), and optionally an LLM critic. If the code fails any check,
   iterate with the error feedback.

5. **Fallback** for resilience: if any component fails, fall back to a simpler approach.
   If Plan-and-Execute crashes, try ReAct. If ReAct crashes, try direct generation. Always
   return something useful.

---

### Question 8: What is goal decomposition and how does it differ from planning?

**Answer:** Goal decomposition creates a hierarchy: a high-level goal is broken into
sub-goals, and sub-goals are broken into tasks. Each level has its own completion criteria.
The hierarchy can be multiple levels deep.

Planning creates a flat sequence of steps. It answers "what steps do I take?" but does not
create hierarchical structure.

The key difference is that goal decomposition is recursive and persistent. A plan is executed
and discarded. A goal tree is maintained across the entire task lifecycle. Sub-goals can be
re-decomposed. Progress is tracked at every level. This makes goal decomposition better for
long-running, multi-phase tasks where the agent needs to maintain high-level context while
executing low-level steps.

---

### Question 9: How do you handle tool failures in a ReAct agent without getting stuck?

**Answer:** Three strategies:

1. **Retry with modification.** If a tool fails, do not retry with the same input. Modify
   the input based on the error message. "File not found: /src/app.ts" -> try "/src/App.tsx".

2. **Alternative tool.** If the primary tool fails, switch to an alternative. If the search
   API is down, fall back to cached knowledge. If the file reader fails, try a different
   path resolution.

3. **Graceful degradation.** If a step cannot be completed, acknowledge it and proceed with
   what is available. "I could not retrieve the latest pricing data, but based on the cached
   data from yesterday, here is the analysis."

Implementation: track consecutive failures. After 2 failures on the same step, try an
alternative approach. After 3 total failures, skip the step and note it as incomplete.

---

### Question 10: Explain the pipeline architecture. When is it better than ReAct?

**Answer:** The pipeline architecture processes input through a fixed sequence of stages.
Each stage transforms or enriches the data: preprocess, enrich, process, validate, format.
Like Express middleware, each stage is independent and has a defined interface.

Pipeline is better than ReAct when:
1. The processing sequence is always the same (every input goes through the same stages)
2. You want deterministic, predictable behavior (no looping, no branching)
3. Each stage is independently testable and deployable
4. You need to add/remove stages without affecting the rest
5. Processing is primarily enrichment (each stage adds information)

ReAct is better when the processing path is dynamic, when you need looping, or when the
next step depends entirely on the result of the current step.

---

### Question 11: How do you estimate and control cost in a multi-step agent system?

**Answer:** Cost control operates at three levels:

1. **Per-call tracking.** Track tokens used for every LLM call. Maintain a running total.
   Most APIs return `usage.total_tokens` in the response.

2. **Budget enforcement.** Before each LLM call, check if the cumulative cost would exceed
   the budget. If so, terminate gracefully with whatever results are available.

3. **Architectural optimization.** Use cheap models for classification and simple execution
   (GPT-4o-mini at ~$0.15/1M tokens). Use expensive models only for planning and critique
   (GPT-4o at ~$5/1M tokens). Route simple tasks to direct handlers that use one LLM call
   instead of a full ReAct loop.

Formula: `cost = (input_tokens * input_price + output_tokens * output_price)` summed across
all calls. For a ReAct agent with 5 steps using GPT-4o, typical cost is $0.02-0.10. For a
complex hybrid with reflection, expect $0.10-0.50.

---

### Question 12: What makes a production agent different from a prototype agent?

**Answer:** Ten differences:

1. **Error handling.** Prototype: crashes. Production: gracefully degrades with fallbacks.
2. **Cost control.** Prototype: unlimited. Production: budget per request, per user, per day.
3. **Observability.** Prototype: console.log. Production: structured logging, tracing, metrics.
4. **Timeouts.** Prototype: runs forever. Production: hard timeouts with partial results.
5. **Rate limiting.** Prototype: none. Production: per-user, per-endpoint rate limits.
6. **Caching.** Prototype: none. Production: cache repeated queries, tool results, embeddings.
7. **Testing.** Prototype: manual. Production: automated eval suites, regression tests.
8. **Security.** Prototype: trusts all input. Production: sanitizes, validates, sandboxes.
9. **Human-in-the-loop.** Prototype: fully automated. Production: escalation paths, approval gates.
10. **Monitoring.** Prototype: no monitoring. Production: alerts on cost spikes, error rates,
    latency degradation.

---

## 15. Common Mistakes

### Mistake 1: Using ReAct for Everything

**The mistake:** Developers learn ReAct and use it for every task, even when a direct LLM
call or a simple pipeline would suffice. A single-step question like "What is Express.js?"
does not need a Thought/Action/Observation loop.

**Why it happens:** ReAct is the first agent pattern most people learn. It feels powerful.
There is a temptation to use it everywhere.

**The fix:** Use a router to classify complexity. Simple tasks get a direct handler. Only
medium and complex tasks get full agent loops. This reduces cost by 80% or more for the
simple tasks that make up 60-70% of typical traffic.

---

### Mistake 2: No Maximum Iteration Limit

**The mistake:** Building an agent loop with no termination condition other than "the LLM
says Final Answer." If the model gets confused, it loops indefinitely, burning through your
API budget.

**Why it happens:** During development, the happy path always works. Edge cases that cause
infinite loops only appear in production.

**The fix:** Always set a hard maximum iteration count. Always set a cost budget. Always set
a wall-clock timeout. These are not optional. They are as mandatory as error handling in a
web server. Default to 10 iterations, $0.50, and 60 seconds. Adjust based on your use case.

---

### Mistake 3: No Fallback Strategy

**The mistake:** When the primary architecture fails (API error, timeout, budget exceeded),
the agent returns nothing or crashes.

**Why it happens:** Developers focus on the happy path and assume the infrastructure is
reliable.

**The fix:** Every architecture needs a fallback. If Plan-and-Execute fails, try ReAct. If
ReAct fails, try a direct LLM call. If the direct call fails, return a helpful error message.
The user should always get something useful, even if it is "I encountered an error while
researching this. Here is what I found before the error occurred."

---

### Mistake 4: Not Tracking Cost per Request

**The mistake:** Deploying an agent to production without per-request cost tracking. A single
bad query triggers a complex agent loop that costs $5 instead of $0.05. You do not notice
until the monthly bill arrives.

**Why it happens:** Cost tracking is boring infrastructure work. It is easy to skip during
the "let's build something cool" phase.

**The fix:** Track tokens and cost for every LLM call. Aggregate per request. Set alerts
for requests that exceed cost thresholds. Log expensive requests for analysis. This is
table stakes for production agents.

---

### Mistake 5: Reflection Without a Good Critic

**The mistake:** Implementing the reflection pattern with a vague critic that says "this looks
good" for everything, or a harsh critic that finds issues in perfect output, causing infinite
revision loops.

**Why it happens:** Building a good critic is harder than building a good generator.
Evaluation is harder than generation.

**The fix:** Use deterministic critics wherever possible: run the code, check types, validate
JSON schema, run tests. Supplement with LLM critics only for aspects that require judgment.
Set a clear quality threshold (e.g., score >= 75 out of 100) and a maximum number of revision
iterations (2-3). Test the critic independently before integrating it.

---

### Mistake 6: Overcomplicating the Architecture

**The mistake:** Building a full hybrid architecture (Router + Plan-Execute + ReAct +
Reflection + Goal Decomposition) for an agent that only needs to answer simple questions
with occasional tool use.

**Why it happens:** After learning all the patterns, there is a temptation to use all of them.
Architecture astronauting is real.

**The fix:** Start with the simplest architecture that solves your problem. If a ReAct loop
handles 90% of your use cases, start there. Add a router when you see distinct task types.
Add reflection when quality issues appear. Add Plan-and-Execute when tasks get longer.
Evolve the architecture based on real problems, not theoretical elegance.

---

### Mistake 7: Ignoring the Context Window Limit

**The mistake:** Building a ReAct agent that accumulates Thought/Action/Observation history
without managing context window size. After 10+ steps, the context is full, the model starts
dropping earlier steps from its attention, and reasoning quality plummets.

**Why it happens:** During testing with 3-5 step tasks, the context window is never a problem.
It only surfaces with longer tasks.

**The fix:** Implement context management. Summarize older steps instead of keeping full
history. Keep only the last 5-7 full steps and summarize earlier ones as "Previously, I
searched for X and found Y." Alternatively, switch to Plan-and-Execute for long tasks where
each executor gets a clean context.

---

## 16. Production Considerations

### Loop Limits

Every agent loop must have these limits configured:

```typescript
interface AgentLimits {
    maxIterations: number;       // Hard stop after this many iterations (default: 15)
    maxTokens: number;           // Maximum total tokens across all calls (default: 50000)
    maxCostUsd: number;          // Maximum cost in USD (default: 0.50)
    maxTimeMs: number;           // Wall-clock timeout (default: 60000)
    maxConsecutiveErrors: number; // Stop after N errors in a row (default: 3)
    maxRepeatedActions: number;  // Stop if same action repeated N times (default: 2)
}
```

These are not suggestions. They are requirements. An agent without limits is a bug waiting
to happen.

### Cost Control Strategies

1. **Model tiering.** Use cheap models (GPT-4o-mini, Claude Haiku) for classification,
   simple execution, and embedding. Use expensive models (GPT-4o, Claude Opus) only for
   planning and complex reasoning.

2. **Caching.** Cache tool results for repeated queries. Cache embedding vectors. Cache
   classification results for similar inputs. A Redis cache in front of your agent can
   reduce costs by 40-60%.

3. **Early termination.** If the agent has a high-confidence answer after 2 steps, do not
   continue for 5 more steps. Return early when possible.

4. **Budget allocation.** Allocate cost budgets per user, per request, and per day. Alert
   when budgets are exceeded.

### Timeout Strategies

```typescript
async function withTimeout<T>(
    promise: Promise<T>,
    timeoutMs: number,
    fallback: T
): Promise<T> {
    const timeout = new Promise<T>((_, reject) =>
        setTimeout(() => reject(new Error("Timeout")), timeoutMs)
    );

    try {
        return await Promise.race([promise, timeout]);
    } catch (error) {
        if ((error as Error).message === "Timeout") {
            console.log("Agent timed out, returning partial results");
            return fallback;
        }
        throw error;
    }
}
```

Use timeouts at multiple levels:
- Per LLM call: 30 seconds (model inference timeout)
- Per tool call: 10 seconds (external API timeout)
- Per step: 45 seconds (total time for one step)
- Per request: 120 seconds (total time for the entire agent run)

### Human-in-the-Loop Escape Hatches

Production agents need multiple ways for humans to intervene:

1. **Approval gates.** Before executing destructive or expensive actions, pause and ask.
   "I am about to modify 15 files. Proceed?"

2. **Progress checkpoints.** Every N steps, report progress and ask if the user wants to
   continue. "I have completed 3 of 7 sub-goals. Continue?"

3. **Confidence thresholds.** When the agent's confidence is below a threshold, escalate.
   "I am not confident in this answer (65% confidence). Would you like me to try a different
   approach or should I connect you with a human expert?"

4. **Error escalation.** After consecutive failures, involve a human. "I have been unable
   to complete this step after 3 attempts. Here is what I tried and what went wrong."

5. **Manual override.** The user can always interrupt the agent, modify the plan, skip steps,
   or abort entirely.

### Observability

Production agents need structured logging:

```typescript
interface AgentLog {
    requestId: string;
    timestamp: string;
    userId: string;
    input: string;
    architecture: string;
    steps: {
        stepNumber: number;
        type: "thought" | "action" | "observation" | "reflection";
        content: string;
        tokensUsed: number;
        latencyMs: number;
        model: string;
    }[];
    output: string;
    metrics: {
        totalTokens: number;
        totalCost: number;
        totalLatencyMs: number;
        stepsCount: number;
        reflectionCount: number;
        errorsCount: number;
        fallbackUsed: boolean;
    };
}
```

Log every step, every tool call, every LLM call. In production, you will debug agent
behavior by reading these logs. Without them, you are debugging blindfolded.

### Testing Agent Architectures

Agents are hard to test because their behavior is non-deterministic. Strategies:

1. **Deterministic tool mocks.** Replace real tools with mocks that return predictable
   results. This lets you test the agent's reasoning in isolation.

2. **Eval suites.** Create a set of 50-100 test cases with expected outputs. Run the agent
   against them regularly. Track pass rate over time.

3. **Scenario tests.** Test specific scenarios: "What happens when the search tool returns
   no results?", "What happens when the agent exceeds the iteration limit?", "What happens
   when re-planning is triggered?"

4. **Cost regression tests.** Track the average cost per test case. Alert when a code change
   causes cost to increase significantly.

5. **Latency tests.** Measure end-to-end latency per test case. Set SLAs and alert on
   violations.

### Security Considerations

1. **Input sanitization.** Sanitize user input before passing it to the agent. Prevent
   prompt injection attacks that could make the agent take unintended actions.

2. **Tool sandboxing.** Limit what tools can do. A code execution tool should run in a
   sandboxed environment. A file system tool should be restricted to specific directories.

3. **Output filtering.** Check agent output for sensitive information (API keys, passwords,
   PII) before returning it to the user.

4. **Action whitelisting.** Instead of blacklisting dangerous actions, whitelist allowed
   actions. The agent can only do what is explicitly permitted.

5. **Audit logging.** Log every action the agent takes. In regulated environments, this is
   a compliance requirement.

---

## 17. Further Reading

### Papers
- "ReAct: Synergizing Reasoning and Acting in Language Models" (Yao et al., 2022)
- "Plan-and-Solve Prompting" (Wang et al., 2023)
- "Reflexion: Language Agents with Verbal Reinforcement Learning" (Shinn et al., 2023)
- "Toolformer: Language Models Can Teach Themselves to Use Tools" (Schick et al., 2023)
- "AutoGPT: An Autonomous GPT-4 Experiment" (Significant Gravitas, 2023)
- "Chain-of-Thought Prompting Elicits Reasoning in Large Language Models" (Wei et al., 2022)

### Frameworks and Libraries
- LangChain (JavaScript/Python) -- the most popular agent framework
- LangGraph -- graph-based agent workflows from LangChain
- CrewAI -- multi-agent orchestration framework
- AutoGen (Microsoft) -- multi-agent conversation framework
- Semantic Kernel (Microsoft) -- AI orchestration for enterprise

### Open Source Agents to Study
- AutoGPT -- the original autonomous agent
- BabyAGI -- minimalist task-driven agent
- GPT Researcher -- autonomous research agent
- MetaGPT -- multi-agent software company simulation
- OpenDevin -- autonomous coding agent

### Production Agent Products to Analyze
- GitHub Copilot Workspace -- Plan-and-Execute for coding
- Cursor -- hybrid architecture for code editing
- Devin (Cognition Labs) -- autonomous software engineer
- Claude Artifacts -- generation with reflection
- ChatGPT with Code Interpreter -- ReAct with code execution

---

**End of Module 7.**

Next module: Module 8 -- Multi-Agent Systems (when agents collaborate, delegate, and compete).

# Module 8 -- Multi-Agent Systems

> **Student:** Nikhil (MERN Stack Developer, 5+ years experience)
> **Prerequisites:** Module 1-7 (AI Foundations, LLMs, Prompt Engineering, RAG, Tools, Memory, Agent Architectures)
> **Duration:** ~65 hours of study + projects
> **Goal:** Master the design, coordination, and production deployment of multi-agent systems -- where multiple specialized agents collaborate, delegate, and compete to solve problems no single agent can handle alone.

---

## Why This Module Changes Everything

Module 7 taught you how a single agent thinks, plans, acts, and recovers. That is powerful.
But single agents hit a ceiling. They have limited context windows. They lose focus on long
tasks. They cannot be expert at everything. They become slow and expensive when loaded with
too many tools. Production systems that scale need something more.

Here is the reality:

- A single agent with 50 tools and a massive system prompt spends more tokens deciding which
  tool to use than actually doing work. It is like a single Express route handler that handles
  every endpoint in your application -- technically possible, architecturally disastrous.
- Multi-agent systems split responsibility. One agent researches. Another writes. A third
  reviews. Each agent has a focused system prompt, a small toolset, and a clear mandate.
  The result is faster, cheaper, and higher quality than one agent doing everything.
- Every serious production system uses multiple agents. GitHub Copilot Workspace uses a
  planner agent, a code generation agent, and a validation agent. Devin uses a coordinator,
  a coder, a browser agent, and a terminal agent. ChatGPT's deep research uses a dispatcher
  agent, multiple researcher agents, and a synthesis agent. Multi-agent is not the future --
  it is the present.

**The web dev analogy that makes this click:** Think about the evolution from monolithic
applications to microservices. A monolith works fine until your app needs to scale, until
different parts need different deployment strategies, until one team cannot own everything.
Microservices split a monolith into focused, independent services that communicate through
well-defined interfaces. Multi-agent systems do the same thing for AI. Each agent is a
microservice. The communication protocol is the API contract. The supervisor is the API
gateway. You already understand this architecture -- you are about to apply it to AI.

This module starts with why multi-agent beats single-agent (and when it does not). Then you
learn the coordination patterns -- supervisor, hierarchical, peer, swarm, pipeline, debate.
Then you learn how to handle the hard problems: state management across agents, error
propagation, cost explosion, and debugging. By the end, you will build production multi-agent
systems the same way you build production microservice architectures.

---

## Table of Contents

1. [Why Multi-Agent](#1-why-multi-agent)
2. [Communication Patterns](#2-communication-patterns)
3. [Supervisor Pattern](#3-supervisor-pattern)
4. [Hierarchical Agents](#4-hierarchical-agents)
5. [Collaborative/Peer Agents](#5-collaborativepeer-agents)
6. [Swarm Pattern](#6-swarm-pattern)
7. [Sequential Pipeline](#7-sequential-pipeline)
8. [Debate/Adversarial Pattern](#8-debateadversarial-pattern)
9. [Agent Handoffs](#9-agent-handoffs)
10. [Production Multi-Agent Systems](#10-production-multi-agent-systems)
11. [Code Examples](#11-code-examples)
12. [Projects](#12-projects)
13. [Interview Questions](#13-interview-questions)
14. [Common Mistakes](#14-common-mistakes)
15. [Production Considerations](#15-production-considerations)
16. [Further Reading](#16-further-reading)

---

## 1. Why Multi-Agent

### What

A multi-agent system is a collection of two or more agents that coordinate to accomplish
tasks. Each agent has its own system prompt, tools, memory, and reasoning loop. They
communicate through defined protocols -- passing messages, sharing state, or triggering each
other through events.

Think of it as the difference between a solo developer building an entire application versus
a team of specialists. The solo developer can build everything, but slowly, and the quality
varies across domains they are less experienced in. The team has a frontend specialist, a
backend specialist, a DevOps engineer, and a QA lead. Each one does less, but does it better.
The system as a whole produces superior results.

### Why

Single agents hit hard limits:

**Context Window Saturation.** When you give one agent a 20-tool system prompt with RAG
context, conversation history, and task instructions, you have burned 60-70% of your context
window before the agent even starts reasoning. The model's attention degrades. It starts
ignoring tools. It forgets instructions from earlier in the prompt. This is not theoretical --
it is the number one reason production agents with large toolsets underperform. Splitting into
multiple agents with 5-7 tools each keeps every agent operating in its optimal context range.

**Specialization vs Generalization.** An LLM prompted as "you are an expert code reviewer who
finds bugs, security issues, and performance problems" dramatically outperforms the same LLM
prompted as "you are a general assistant that can review code, write documentation, manage
projects, and handle customer support." Narrow system prompts produce better outputs. This is
the prompt engineering principle from Module 3 applied at the system level.

**Reliability Through Redundancy.** If your single agent fails, everything fails. If one agent
in a multi-agent system fails, the supervisor can retry with that agent, route to a different
agent, or gracefully degrade. This is the same resilience pattern you use with microservices
-- a circuit breaker for AI.

**Cost Optimization.** Different tasks need different models. Your research agent can use a
fast, cheap model (GPT-4o-mini, Claude Haiku) for web searches and data extraction. Your
analysis agent uses a more capable model (GPT-4o, Claude Sonnet) for reasoning. Your final
synthesis agent uses the most capable model (o1, Claude Opus) for the high-stakes output.
A single agent is stuck on one model for everything.

**Parallelism.** A single agent processes sequentially -- one thought, one action, one
observation at a time. Multiple agents can work in parallel. Your research agent searches
three sources simultaneously while your data agent queries the database and your context
agent retrieves relevant documents. This is `Promise.all` for AI.

### When Single Agent Is Better

Multi-agent is not always the answer:

- **Simple tasks.** If the task can be done in 1-3 steps with 3-5 tools, a single agent is
  simpler, cheaper, and faster. Do not build a microservice architecture for a todo app.
- **Low latency requirements.** Agent-to-agent communication adds latency. If you need
  sub-second responses, a single agent is faster.
- **Limited budget.** Each agent call costs money. A supervisor routing to 3 workers means
  at minimum 4 LLM calls where a single agent might need 1-2.
- **Tight coupling.** If every step depends heavily on the full context of every previous
  step, splitting into agents means passing enormous context between them, which defeats
  the purpose.

### The Decision Framework

```
Should I use multi-agent?

1. Does the task require expertise in multiple domains?
   No  --> Single agent
   Yes --> Continue

2. Does my tool count exceed 10-15?
   No  --> Single agent probably fine
   Yes --> Multi-agent helps

3. Can sub-tasks run in parallel?
   No  --> Pipeline might work, but consider single agent
   Yes --> Multi-agent with parallel execution

4. Do I need different models for different sub-tasks?
   No  --> Single agent is simpler
   Yes --> Multi-agent enables cost optimization

5. Does failure in one area need to be isolated?
   No  --> Single agent is fine
   Yes --> Multi-agent provides fault isolation
```

### Architecture Overview

```
+----------------------------------------------------------------+
|                    MULTI-AGENT SYSTEM                           |
|                                                                |
|   +------------------+                                         |
|   |   USER REQUEST   |                                         |
|   +--------+---------+                                         |
|            |                                                   |
|            v                                                   |
|   +------------------+                                         |
|   |    COORDINATOR   |  <-- Routes, delegates, aggregates      |
|   +--------+---------+                                         |
|            |                                                   |
|     +------+------+------+                                     |
|     |             |      |                                     |
|     v             v      v                                     |
|  +-------+  +--------+  +--------+                             |
|  |Agent A|  |Agent B |  |Agent C |                             |
|  |Research|  |Analysis|  |Writing |                             |
|  |Tools:  |  |Tools:  |  |Tools:  |                            |
|  |- search|  |- calc  |  |- format|                            |
|  |- scrape|  |- chart |  |- save  |                            |
|  +---+----+  +---+----+  +---+----+                            |
|      |           |           |                                 |
|      v           v           v                                 |
|   +------+   +------+   +------+                               |
|   |Result|   |Result|   |Result|                               |
|   +---+--+   +---+--+   +---+--+                               |
|       |          |           |                                 |
|       +----------+-----------+                                 |
|                  |                                              |
|                  v                                              |
|          +-------+--------+                                    |
|          | FINAL RESPONSE |                                    |
|          +----------------+                                    |
+----------------------------------------------------------------+
```

### Tradeoffs

| Dimension | Single Agent | Multi-Agent |
|-----------|-------------|-------------|
| Complexity | Simple to build | Complex coordination |
| Cost per request | Lower (1-2 calls) | Higher (4+ calls) |
| Latency | Lower | Higher (coordination overhead) |
| Specialization | Limited | High (focused agents) |
| Scalability | Limited | Scales with agent count |
| Fault tolerance | Single point of failure | Isolated failures |
| Debugging | Straightforward | Challenging (distributed) |
| Context efficiency | Wastes context on unused tools | Each agent uses context well |

### Real-World Examples

**ChatGPT Deep Research:** A dispatcher agent analyzes the query, spawns multiple research
agents that search different sources in parallel, a synthesis agent combines findings, and
a writing agent produces the final report. Each research agent has a simple loop: search,
read, extract, return. The synthesis agent has the harder job of deduplication and coherence.

**Devin (Cognition):** A planning agent breaks down coding tasks. A coding agent writes code.
A browser agent navigates documentation. A terminal agent runs commands. A reviewer agent
checks code quality. The planning agent orchestrates all of them, re-planning when something
fails.

**AutoGen (Microsoft):** A framework specifically designed for multi-agent conversations.
Agents are defined with roles and capabilities. They communicate through a group chat
abstraction. The framework handles turn-taking, message routing, and termination conditions.

---

## 2. Communication Patterns

### What

Communication patterns define how agents exchange information. This is the most critical
design decision in multi-agent systems -- get it wrong and your agents talk past each other,
duplicate work, or deadlock waiting for messages that never arrive.

Just like choosing between REST, GraphQL, and gRPC for your microservices determines how your
services interact, choosing a communication pattern for your agents determines how they
collaborate.

### Why

Agents need to share information to coordinate. But unstructured communication leads to
chaos. If agents can send arbitrary messages to each other at any time, you get the AI
equivalent of a group chat with no moderator -- noise, confusion, and nothing gets done.

Structured communication patterns solve specific coordination problems:

- **Message passing** solves "how do agents send work to each other"
- **Shared state** solves "how do agents coordinate on data"
- **Blackboard** solves "how do agents contribute to a shared problem"
- **Event-driven** solves "how do agents react to things that happen"
- **Structured handoffs** solves "how do agents transfer ownership of a conversation"

### Communication Pattern 1: Message Passing

Agents send discrete messages to each other. Each message has a sender, a recipient, and
a payload. This is the simplest pattern -- like HTTP requests between microservices.

```
+----------+    message     +----------+
| Agent A  | ------------> | Agent B  |
|          | <------------ |          |
+----------+    response    +----------+

Message Format:
{
  from: "researcher",
  to: "writer",
  type: "research_complete",
  payload: {
    topic: "AI agents",
    findings: [...],
    sources: [...]
  }
}
```

**When to use:** Direct agent-to-agent communication where one agent produces output that
another consumes. Like an API call between two microservices.

**Tradeoff:** Simple and explicit, but requires agents to know about each other. Adding a new
agent means updating routing logic in existing agents.

### Communication Pattern 2: Shared State

All agents read from and write to a shared state store. Agents do not communicate directly --
they coordinate through the state. This is like using Redis as a shared cache between your
microservices.

```
+----------+                           +----------+
| Agent A  | ---write--->              | Agent B  |
|          |            +----------+   |          |
+----------+            |  SHARED  |   +----------+
                        |  STATE   |
+----------+            |          |   +----------+
| Agent C  | <--read--- | - tasks  |   | Agent D  |
|          |            | - results|   |          |
+----------+            | - status |   +----------+
                        +----------+
                             ^
                             |
                        ---read/write---
```

**When to use:** When multiple agents need to coordinate on evolving data. Like a database
that multiple services query and update.

**Tradeoff:** Agents are decoupled (they do not know about each other), but you need conflict
resolution when two agents update the same state simultaneously. This is the same challenge
as database concurrency.

### Communication Pattern 3: Blackboard

A shared workspace where agents post partial solutions. Any agent can read the blackboard,
work on a piece of the problem, and post their contribution back. A controller decides when
the problem is solved.

```
+----------------------------------------------------+
|                   BLACKBOARD                        |
|                                                    |
|  Problem: "Analyze competitor landscape"           |
|                                                    |
|  Contributions:                                    |
|    [Researcher]: Found 5 competitors               |
|    [Analyst]: Compared pricing models              |
|    [Researcher]: Found 2 more from patent search   |
|    [Analyst]: Updated comparison with new entries   |
|    [Writer]: Draft executive summary               |
|    [Reviewer]: Flagged missing market size data    |
|    [Researcher]: Added market size estimates       |
|    [Writer]: Updated summary with market data      |
|                                                    |
|  Status: COMPLETE                                  |
+----------------------------------------------------+
     ^          ^          ^          ^
     |          |          |          |
 +------+  +------+  +------+  +------+
 |Rsrchr|  |Analyst|  |Writer|  |Revwr |
 +------+  +------+  +------+  +------+
```

**When to use:** Complex problems where the solution emerges from multiple perspectives. When
you cannot predict upfront which agents need to contribute or in what order. Like a wiki that
multiple team members edit.

**Tradeoff:** Very flexible and supports emergent behavior, but harder to control. Agents
might do redundant work. Termination conditions can be tricky -- how do you know when the
blackboard has "enough" contributions?

### Communication Pattern 4: Event-Driven

Agents publish events and subscribe to events they care about. No direct coupling between
agents. This is the publisher-subscriber pattern you already know from Node.js EventEmitter
or message queues like RabbitMQ.

```
+------------------+
|   EVENT BUS      |
|                  |
|  Topics:         |
|  - research.done |         +----------+
|  - analysis.done | ------> | Agent B  |  (subscribed to research.done)
|  - error.occurred|         +----------+
|  - review.needed |
+------------------+         +----------+
       ^                     | Agent C  |  (subscribed to analysis.done)
       |                     +----------+
 +----------+
 | Agent A  |  (publishes research.done)
 +----------+
```

**When to use:** When agents need loose coupling. When you want to add new agents without
modifying existing ones. When the workflow is reactive -- things happen in response to events,
not in a predetermined sequence. This is your default choice for large, evolving systems.

**Tradeoff:** Very decoupled and extensible, but harder to trace execution flow. Debugging
event-driven systems is notoriously difficult -- the same challenge you face with pub/sub in
web apps.

### Communication Pattern 5: Structured Handoffs

One agent explicitly transfers control and context to another agent. The handing-off agent
packages up its state, the conversation history, and any relevant context, then passes it
to the receiving agent. This is the pattern used by OpenAI's Agents SDK.

```
+----------+     handoff      +----------+
| Agent A  | --------------> | Agent B  |
| (triage) |                 | (billing)|
+----------+                 +----------+

Handoff Payload:
{
  from_agent: "triage",
  to_agent: "billing",
  reason: "Customer asking about invoice",
  conversation_history: [...],
  extracted_context: {
    customer_id: "cust_123",
    issue_type: "billing_inquiry",
    sentiment: "frustrated"
  }
}
```

**When to use:** Customer service systems where different agents handle different types of
requests. When the conversation needs to flow naturally between specialists. When you want
the user to experience a seamless interaction even though multiple agents are involved.

**Tradeoff:** Clean user experience and explicit context transfer, but requires careful
design of what context to pass. Too much context wastes tokens. Too little context means the
receiving agent is missing critical information.

### How to Choose

| Pattern | Coupling | Complexity | Best For |
|---------|----------|------------|----------|
| Message Passing | Tight | Low | Simple 2-3 agent systems |
| Shared State | Medium | Medium | Data-centric coordination |
| Blackboard | Low | Medium | Emergent problem-solving |
| Event-Driven | Very Low | High | Large, evolving systems |
| Structured Handoffs | Medium | Medium | Conversational agents |

---

## 3. Supervisor Pattern

### What

The supervisor pattern places one orchestrator agent at the top. The supervisor receives the
user's request, decides which worker agents to invoke, dispatches tasks, collects results,
and synthesizes the final response. Worker agents never talk to each other -- all
communication flows through the supervisor.

This is the most common multi-agent pattern in production. It is the equivalent of an
Express.js router that dispatches requests to controller functions, or an API gateway that
routes requests to microservices.

### Why

The supervisor pattern solves the coordination problem through centralized control:

- **Clear routing logic.** The supervisor decides which agent handles what. There is no
  ambiguity about who is responsible for what.
- **Result aggregation.** The supervisor combines outputs from multiple workers into a
  coherent response. Workers do not need to know about each other's outputs.
- **Error handling.** When a worker fails, the supervisor can retry, fall back to a different
  worker, or return a partial result. All error handling logic lives in one place.
- **Cost control.** The supervisor tracks how many workers have been called and can enforce
  budgets. You prevent cost explosion by limiting the supervisor's delegation.

### How

```
                    +-------------------+
                    |    SUPERVISOR     |
                    |                   |
                    | System Prompt:    |
                    | "You coordinate   |
                    |  research tasks.  |
                    |  Decide which     |
                    |  worker to use    |
                    |  based on the     |
                    |  user's request." |
                    +--------+----------+
                             |
              +--------------+--------------+
              |              |              |
              v              v              v
      +-------+---+  +------+----+  +------+------+
      | RESEARCHER |  | ANALYST   |  | WRITER      |
      |            |  |           |  |             |
      | Tools:     |  | Tools:    |  | Tools:      |
      | - web_search|  | - calculate|  | - format   |
      | - scrape   |  | - chart   |  | - save_file |
      | - summarize|  | - compare |  | - publish   |
      +-------+----+  +------+----+  +------+------+
              |              |              |
              v              v              v
         +---------+   +----------+   +----------+
         | findings|   | analysis |   |  report  |
         +---------+   +----------+   +----------+
              |              |              |
              +--------------+--------------+
                             |
                             v
                    +--------+---------+
                    |  SUPERVISOR      |
                    |  aggregates and  |
                    |  returns final   |
                    |  response        |
                    +------------------+
```

### Architecture

The supervisor runs a loop:

1. Receive user request
2. Analyze request to determine which workers are needed
3. For each needed worker:
   a. Format the task for that worker
   b. Invoke the worker
   c. Collect the result
4. Aggregate results from all workers
5. Format and return the final response

The supervisor itself is an agent with a special system prompt and tools. Its "tools" are
the worker agents. When the supervisor "calls a tool," it is actually invoking another agent.

```
Supervisor's Tool Definitions:
{
  tools: [
    {
      name: "call_researcher",
      description: "Invoke the research agent to find information on a topic",
      parameters: {
        query: "What to research",
        depth: "How thorough (quick / standard / deep)"
      }
    },
    {
      name: "call_analyst",
      description: "Invoke the analysis agent to analyze data",
      parameters: {
        data: "Data to analyze",
        analysis_type: "Type of analysis (comparison / trend / summary)"
      }
    },
    {
      name: "call_writer",
      description: "Invoke the writing agent to produce content",
      parameters: {
        content: "Source material",
        format: "Output format (report / email / summary)",
        tone: "Writing tone (formal / casual / technical)"
      }
    }
  ]
}
```

### Tradeoffs

**Advantages:**
- Simple to understand and debug -- all decisions flow through one point
- Easy to add new workers without changing other workers
- Centralized error handling and cost control
- The supervisor has full visibility into the entire system

**Disadvantages:**
- The supervisor is a single point of failure
- The supervisor's context window fills up as it manages more workers
- All communication goes through the supervisor, which adds latency
- The supervisor needs to understand every worker's capabilities -- as you add workers,
  the supervisor's system prompt grows

**Web dev analogy:** This is your Express app with a router and controllers. The router
(supervisor) dispatches to controllers (workers). Controllers do not call each other. The
router collects responses. It works beautifully until your router file is 3000 lines long
and handles 200 routes -- then you need hierarchical routing.

---

## 4. Hierarchical Agents

### What

Hierarchical agents extend the supervisor pattern into a tree structure. A top-level
supervisor delegates to mid-level supervisors, who delegate to specialized workers. This
creates layers of management, each responsible for a different scope of work.

This is the microservice architecture taken to its logical conclusion. You have an API
gateway (top supervisor), domain services (mid-level supervisors), and individual handlers
(workers). Or in organizational terms: CEO, VPs, managers, individual contributors.

### Why

The supervisor pattern breaks down when you have too many workers. A supervisor with 15
workers needs a system prompt that describes all 15, and the LLM struggles to route correctly
when there are too many options. Hierarchical agents solve this by grouping workers under
domain-specific supervisors.

The same way you would never have 50 microservices all directly called by one API gateway --
you would group them into domains (user service, order service, payment service) each with
their own internal routing.

### How

```
                        +------------------+
                        |   CEO AGENT      |
                        |   (Top-Level     |
                        |    Supervisor)   |
                        +--------+---------+
                                 |
              +------------------+------------------+
              |                  |                  |
              v                  v                  v
     +--------+-------+ +-------+--------+ +-------+--------+
     | RESEARCH       | | ENGINEERING    | | CONTENT        |
     | SUPERVISOR     | | SUPERVISOR     | | SUPERVISOR     |
     +--------+-------+ +-------+--------+ +-------+--------+
              |                  |                  |
        +-----+-----+     +-----+-----+      +-----+-----+
        |     |     |     |     |     |      |     |     |
        v     v     v     v     v     v      v     v     v
      +---+ +---+ +---+ +---+ +---+ +---+ +---+ +---+ +---+
      |Web| |API| |DB | |FE | |BE | |QA | |Wrt| |Edt| |SEO|
      |Src| |Src| |Src| |Dev| |Dev| |   | |   | |   | |   |
      +---+ +---+ +---+ +---+ +---+ +---+ +---+ +---+ +---+
```

### Architecture

Each level in the hierarchy has a specific responsibility:

**Top-Level Supervisor:**
- Receives the user request
- Breaks it into domain-level tasks
- Delegates to domain supervisors
- Aggregates cross-domain results
- Handles cross-domain dependencies

**Mid-Level Supervisors:**
- Receive domain-specific tasks from the top supervisor
- Break them into worker-level tasks
- Manage their pool of workers
- Handle domain-specific error recovery
- Return aggregated domain results to the top supervisor

**Workers:**
- Receive focused tasks from their supervisor
- Execute using their specialized tools
- Return results to their supervisor
- Have no knowledge of the broader system

### Tradeoffs

**Advantages:**
- Scales to large numbers of agents (each supervisor manages 3-7 direct reports)
- Each supervisor has a manageable scope
- Domain-specific error handling at each level
- Mirrors organizational structures that humans understand

**Disadvantages:**
- More LLM calls means higher cost and latency
- Information loss at each level -- the top supervisor's summary of a task might lose
  nuance that a worker needed
- Complex to debug -- an error 3 levels deep requires tracing through the full hierarchy
- Over-engineering risk -- most problems do not need more than 2 levels

### When to Use

- 10+ specialized agents that naturally group into domains
- Tasks that span multiple domains (e.g., "launch a new product" touches engineering,
  marketing, content, and analytics)
- Teams building agent systems that mirror their organizational structure
- Systems that need to scale the number of agents over time

---

## 5. Collaborative/Peer Agents

### What

Peer agents work together as equals. There is no supervisor -- agents communicate directly
with each other, negotiate, and reach consensus. Each agent has its own perspective and
expertise, and the group produces a result through collaboration.

This is the difference between a company with a strict hierarchy and a flat organization or
a committee. No one agent is in charge. Decisions emerge from group interaction.

### Why

Some problems are not well-suited to top-down delegation. Creative tasks, complex analysis,
and situations where there is no clear "right answer" benefit from multiple perspectives
debating and refining each other's ideas.

**When top-down fails:**
- "Write a marketing strategy" -- a supervisor can delegate research and writing, but the
  strategic decisions benefit from multiple agents arguing different approaches
- "Review this architecture" -- different agents notice different issues. A security agent,
  a performance agent, and a maintainability agent each bring a unique lens
- "Make a recommendation" -- having agents with different biases (cost-conscious vs
  quality-focused vs speed-focused) produces more balanced recommendations

### How

```
+----------+        +----------+
| Agent A  | <----> | Agent B  |
| (Optimist|        | (Skeptic)|
+----+-----+        +-----+---+
     |    \          /     |
     |     \        /      |
     |      v      v       |
     |   +----------+      |
     |   | Agent C  |      |
     |   | (Pragmat)|      |
     |   +----------+      |
     |        |             |
     +--------+-------------+
              |
              v
     +--------+--------+
     |   CONSENSUS      |
     |   (Group output) |
     +------------------+
```

### Consensus Mechanisms

**Round-Robin Discussion:** Each agent takes a turn responding to the previous agent's
output. After N rounds, the last agent synthesizes.

```
Round 1: Agent A proposes approach
Round 2: Agent B critiques and offers alternative
Round 3: Agent C evaluates both and proposes synthesis
Round 4: Agent A refines based on B and C's input
Round 5: Final synthesis by designated agent
```

**Voting:** Each agent evaluates options and votes. The option with the most votes wins.
Useful when agents need to choose between discrete alternatives.

**Weighted Consensus:** Like voting, but each agent's vote is weighted by its domain
expertise. The security agent's vote counts more on security decisions. The performance
agent's vote counts more on performance decisions.

### Tradeoffs

**Advantages:**
- Multiple perspectives produce higher quality outputs for complex tasks
- No single point of failure -- if one agent fails, others continue
- Better for creative and analytical tasks where there is no single right answer
- Agents can catch each other's mistakes

**Disadvantages:**
- Hard to control -- agents might argue endlessly without converging
- Expensive -- N agents doing N rounds means N squared LLM calls
- Unpredictable -- you cannot guarantee the output quality or direction
- Needs strong termination conditions to prevent infinite loops

---

## 6. Swarm Pattern

### What

The swarm pattern uses many simple agents that follow basic rules. No central control, no
hierarchy, no explicit communication protocol. Complex behavior emerges from simple
interactions, the same way a flock of birds creates mesmerizing patterns from three simple
rules: stay close, do not collide, match speed.

This is the most decentralized multi-agent pattern. Each agent is simple -- maybe just a
single prompt with a single tool. But hundreds of them working together produce results that
no single complex agent could achieve.

### Why

Some problems are embarrassingly parallel. Crawling 1000 web pages. Processing 10000
documents. Scanning a codebase for 50 different types of issues. These tasks do not need
sophisticated coordination -- they need many simple workers executing independently.

The swarm pattern shines when:
- The task decomposes into many identical sub-tasks
- Sub-tasks are independent (no dependencies between them)
- You need horizontal scaling
- Individual results are aggregated simply (count, merge, filter)

### How

```
+-------------------+
|   TASK QUEUE      |
|                   |
|  [task1] [task2]  |
|  [task3] [task4]  |
|  [task5] [task6]  |
|  [task7] [task8]  |
+--------+----------+
         |
    +----+----+----+----+----+----+
    |    |    |    |    |    |    |
    v    v    v    v    v    v    v
  +--+ +--+ +--+ +--+ +--+ +--+ +--+
  |W1| |W2| |W3| |W4| |W5| |W6| |W7|
  +--+ +--+ +--+ +--+ +--+ +--+ +--+
    |    |    |    |    |    |    |
    v    v    v    v    v    v    v
+---+----+----+----+----+----+---+
|         RESULT COLLECTOR        |
|  Aggregate, filter, merge       |
+---------------------------------+
```

### Architecture

A swarm has three components:

1. **Task Queue:** Holds all the work items. Workers pull from this queue.
2. **Workers:** Simple agents that take a task, process it, and return a result.
   All workers are identical -- same prompt, same tools, same logic.
3. **Collector:** Aggregates results from all workers. Handles deduplication,
   conflict resolution, and final synthesis.

### OpenAI Swarm Framework

OpenAI's Swarm framework implements a lightweight version of this pattern. Agents are defined
with instructions and functions. Handoffs between agents happen through function returns.
The framework handles the execution loop.

Key concepts from OpenAI Swarm:
- **Agents** are defined with instructions (system prompt) and functions (tools)
- **Handoffs** happen when an agent's function returns another agent
- **Context variables** are shared state passed to all agents
- The framework runs the loop: call agent, execute functions, handle handoffs

### Tradeoffs

**Advantages:**
- Massively parallel -- limited only by API rate limits and budget
- Simple individual agents are reliable
- Easy to scale horizontally
- Failure of individual workers does not affect the system

**Disadvantages:**
- Only works for decomposable, independent tasks
- Aggregation can be the bottleneck
- No coordination between workers -- if two workers need to collaborate, swarm is wrong
- Cost scales linearly with task count

---

## 7. Sequential Pipeline

### What

Agents arranged in a linear sequence. Each agent receives input from the previous agent,
processes it, adds value, and passes the output to the next agent. This is an assembly line
for AI -- each station has a specialized worker.

You already know this pattern from Express middleware, Unix pipes (`cat file | grep error |
sort | uniq`), or ETL pipelines. Each stage transforms the data and passes it along.

### Why

Many real-world tasks naturally decompose into ordered stages:

- **Content creation:** Research -> Outline -> Draft -> Edit -> Format -> Publish
- **Data analysis:** Collect -> Clean -> Analyze -> Visualize -> Report
- **Code generation:** Requirements -> Design -> Code -> Test -> Review -> Deploy
- **Customer support:** Classify -> Route -> Handle -> Follow-up -> Survey

Each stage requires different expertise. The research agent is great at finding information
but terrible at writing prose. The editing agent is great at polishing text but should not
be making structural changes. The pipeline lets each agent do what it does best.

### How

```
+--------+    +--------+    +---------+    +--------+    +--------+
| STAGE 1|    | STAGE 2|    | STAGE 3 |    | STAGE 4|    | STAGE 5|
|        |    |        |    |         |    |        |    |        |
|Collect |--->|Clean   |--->|Analyze  |--->|Visualze|--->|Report  |
|        |    |        |    |         |    |        |    |        |
|Tools:  |    |Tools:  |    |Tools:   |    |Tools:  |    |Tools:  |
|- scrape|    |- parse |    |- stats  |    |- chart |    |- format|
|- search|    |- valid |    |- compare|    |- graph |    |- export|
+--------+    +--------+    +---------+    +--------+    +--------+

Data flows left to right.
Each stage only sees the output of the previous stage.
No backward communication.
```

### Pipeline with Quality Gates

A more robust version adds quality checks between stages. If a stage's output does not meet
quality criteria, it is sent back for revision.

```
+--------+    +------+    +--------+    +------+    +---------+
| STAGE 1|--->| GATE |--->| STAGE 2|--->| GATE |--->| STAGE 3 |
+--------+    +--+---+    +--------+    +--+---+    +---------+
                 |                         |
                 | FAIL                    | FAIL
                 |                         |
                 v                         v
              +--+---+                  +--+---+
              |REVISE|                  |REVISE|
              +------+                  +------+
```

### Architecture

The pipeline is the simplest multi-agent architecture to implement:

```
interface PipelineStage {
  name: string;
  agent: Agent;
  inputSchema: Schema;
  outputSchema: Schema;
  qualityCheck?: (output: any) => boolean;
  maxRetries?: number;
}

Pipeline execution:
1. Initialize with ordered list of stages
2. Pass user input to Stage 1
3. Stage 1 processes, output becomes Stage 2 input
4. If quality gate exists, check output:
   a. Pass: continue to next stage
   b. Fail: retry stage (up to maxRetries)
   c. Max retries exceeded: abort or skip
5. Continue until last stage
6. Return final stage output
```

### Tradeoffs

**Advantages:**
- Simple to understand, implement, and debug
- Each stage is independently testable
- Easy to insert, remove, or reorder stages
- Clear data flow -- no ambiguity about what happens when

**Disadvantages:**
- Strictly sequential -- no parallelism possible
- A failure in any stage blocks everything downstream
- The pipeline is only as good as its weakest stage
- No feedback loops (without quality gates) -- errors compound
- Each stage adds latency

### Real-World Example

**Content Pipeline:**
```
User: "Write a blog post about AI agents"

Stage 1 - Researcher:
  Input: "AI agents"
  Output: { findings: [...], sources: [...], key_points: [...] }

Stage 2 - Outliner:
  Input: { findings, sources, key_points }
  Output: { title, sections: [{ heading, bullet_points }], word_count_target }

Stage 3 - Writer:
  Input: { title, sections, findings }
  Output: { draft: "...", word_count: 1500 }

Stage 4 - Editor:
  Input: { draft }
  Output: { edited_draft: "...", changes_made: [...], quality_score: 8.5 }

Stage 5 - Formatter:
  Input: { edited_draft }
  Output: { html: "...", metadata: { title, description, tags } }
```

---

## 8. Debate/Adversarial Pattern

### What

Two or more agents argue opposing positions on a question. A judge agent evaluates the
arguments and selects the strongest position or synthesizes the best elements from each side.
This forces deeper reasoning by making agents defend their positions against challenges.

This is adversarial collaboration applied to AI -- the same principle behind peer review in
science, cross-examination in law, and red team/blue team in security.

### Why

LLMs have a well-known problem: they are confidently wrong. A single agent asked "Should we
use MongoDB or PostgreSQL for this project?" will pick one and write a convincing argument
for it. But it will not stress-test its own reasoning. It will not consider the strongest
counterarguments. It will not acknowledge the scenarios where its recommendation fails.

The debate pattern fixes this by forcing agents to attack each other's reasoning:

- Agent A argues for MongoDB
- Agent B argues for PostgreSQL
- Agent A must respond to B's strongest points
- Agent B must respond to A's strongest points
- A judge evaluates both sides and makes a decision

The result is a more thorough, balanced, and nuanced analysis than any single agent produces.

### How

```
+------------------+
|  QUESTION/TOPIC  |
+--------+---------+
         |
    +----+----+
    |         |
    v         v
+---+----+ +--+-----+
|AGENT A | |AGENT B  |
|(Pro)   | |(Con)    |
+---+----+ +--+-----+
    |         |
    v         v
+---+----+ +--+-----+       Round 1: Opening arguments
|Opening | |Opening  |
|argument| |argument |
+---+----+ +--+-----+
    |         |
    +----+----+
         |
    +----+----+
    |         |
    v         v
+---+----+ +--+-----+       Round 2: Rebuttals
|Rebutt  | |Rebutt   |      (each agent sees other's argument)
|of B    | |of A     |
+---+----+ +--+-----+
    |         |
    +----+----+
         |
    +----+----+
    |         |
    v         v
+---+----+ +--+-----+       Round 3: Final arguments
|Final   | |Final    |
|argument| |argument |
+---+----+ +--+-----+
    |         |
    +----+----+
         |
         v
+--------+---------+
|   JUDGE AGENT    |
|                  |
|  Evaluates both  |
|  sides, selects  |
|  winner or       |
|  synthesizes     |
+------------------+
```

### Architecture Variants

**Two-Agent Debate:** Classic debate. One agent argues for, one against. Judge decides.

**Multi-Agent Panel:** 3-5 agents each represent a different perspective. A moderator
manages turn-taking. A judge synthesizes.

**Self-Debate:** A single agent is prompted to argue both sides sequentially. Cheaper but
less effective than separate agents because the model tends to favor its first position.

**Iterative Refinement:** Instead of opposition, agents critique and improve each other's
work. Agent A produces a draft. Agent B identifies weaknesses. Agent A revises. Agent B
re-evaluates. This continues until quality criteria are met.

### Tradeoffs

**Advantages:**
- Produces higher quality reasoning than single-agent approaches
- Surfaces counterarguments and edge cases that single agents miss
- Natural fit for recommendation and decision-making tasks
- The judge can produce balanced, nuanced conclusions

**Disadvantages:**
- Expensive -- each round multiplies the token cost
- Slow -- sequential rounds cannot be parallelized
- Agents can devolve into repetition if not well-prompted
- The judge is still a single agent that can be biased
- Overkill for straightforward questions

---

## 9. Agent Handoffs

### What

Agent handoffs are the mechanism by which one agent transfers control of a conversation or
task to another agent. The handing-off agent packages up relevant context and the receiving
agent picks up seamlessly. From the user's perspective, it feels like one continuous
interaction even though different agents are handling different parts.

This is the pattern used in customer support systems where you are transferred from a
general support agent to a billing specialist or a technical expert. It is also the core
mechanism in OpenAI's Agents SDK.

### Why

Handoffs solve a specific problem: long conversations that span multiple domains. A customer
starts by asking about their account (account agent), then asks about a charge (billing
agent), then wants to upgrade their plan (sales agent). Each agent is specialized, but the
conversation needs to flow naturally.

The alternative is one agent that handles everything -- which means a massive system prompt,
dozens of tools, and degrading performance as the conversation grows. Handoffs let you keep
agents focused while maintaining conversational continuity.

### How

```
User: "I need help with my account"
         |
         v
+--------+--------+
|  TRIAGE AGENT   |   Analyzes intent, routes to specialist
|                 |
| "Customer wants |
|  account help"  |
+--------+--------+
         |
         | handoff(to: "account_agent",
         |   context: { customer_id, intent: "account_help" })
         v
+--------+--------+
| ACCOUNT AGENT   |   Handles account-specific queries
|                 |
| "Your account   |
|  is in good     |
|  standing..."   |
+--------+--------+
         |
User: "Actually, can you explain this charge?"
         |
         | handoff(to: "billing_agent",
         |   context: { customer_id, charge_id, previous_context })
         v
+--------+--------+
| BILLING AGENT   |   Handles billing-specific queries
|                 |
| "That charge is |
|  for your Pro   |
|  subscription." |
+--------+--------+
```

### Handoff Flow

```
+------------------------------------------------------------------+
|                    HANDOFF PROTOCOL                               |
|                                                                  |
|  1. Current agent detects need for handoff                       |
|     (user asks something outside its domain)                     |
|                                                                  |
|  2. Current agent calls handoff function:                        |
|     {                                                            |
|       target_agent: "billing",                                   |
|       reason: "Customer asking about charges",                   |
|       context: {                                                 |
|         customer_id: "cust_123",                                 |
|         conversation_summary: "Customer verified identity...",   |
|         key_entities: { plan: "Pro", account_age: "2 years" },   |
|         sentiment: "neutral",                                    |
|         unresolved_questions: ["explain Nov charge"]             |
|       }                                                          |
|     }                                                            |
|                                                                  |
|  3. Orchestrator activates target agent with context             |
|                                                                  |
|  4. Target agent processes context and continues conversation    |
|                                                                  |
|  5. If target agent needs to hand back:                          |
|     handoff(target: "triage", reason: "billing resolved")        |
+------------------------------------------------------------------+
```

### OpenAI Agents SDK Handoff Pattern

The OpenAI Agents SDK makes handoffs a first-class concept. An agent can define handoffs in
its configuration, and the SDK handles the transfer automatically.

```
Conceptual structure (OpenAI Agents SDK style):

Triage Agent:
  instructions: "Route customers to the right specialist"
  handoffs: [billing_agent, account_agent, technical_agent]

Billing Agent:
  instructions: "Handle billing inquiries"
  tools: [lookup_charges, process_refund, update_payment]
  handoffs: [triage_agent]  // can hand back

Account Agent:
  instructions: "Handle account management"
  tools: [get_account, update_account, reset_password]
  handoffs: [triage_agent]

Technical Agent:
  instructions: "Handle technical issues"
  tools: [check_status, run_diagnostics, create_ticket]
  handoffs: [triage_agent]
```

### Context Packaging

The most critical part of handoffs is deciding what context to transfer. Too much context
wastes tokens and confuses the receiving agent. Too little context means the user has to
repeat themselves.

**Minimal Context (fast, cheap):**
```
{
  customer_id: "cust_123",
  intent: "billing_inquiry",
  last_message: "Can you explain this charge?"
}
```

**Summary Context (balanced):**
```
{
  customer_id: "cust_123",
  conversation_summary: "Customer Nikhil verified identity. Asked about account
    status (good standing). Now asking about a charge on Nov 15.",
  key_entities: { charge_id: "ch_456", amount: 99.00 },
  sentiment: "neutral"
}
```

**Full Context (comprehensive, expensive):**
```
{
  customer_id: "cust_123",
  full_conversation_history: [...],  // all messages
  all_tool_results: [...],           // everything previous agents found
  agent_reasoning: [...],            // internal thoughts
  extracted_entities: {...}
}
```

### Tradeoffs

**Advantages:**
- Seamless user experience across agent boundaries
- Each agent stays focused and specialized
- Natural fit for conversational systems
- Well-supported by modern frameworks (OpenAI Agents SDK)

**Disadvantages:**
- Context loss at handoff boundaries if not designed carefully
- Debugging requires tracing across agent boundaries
- Users may notice personality/style shifts between agents
- Circular handoffs (A -> B -> A -> B) can waste tokens

---

## 10. Production Multi-Agent Systems

### What

Production multi-agent systems are systems deployed to serve real users at scale. They
combine the patterns above with production engineering: state management, error propagation,
cost control, observability, and graceful degradation. This is where the rubber meets the
road -- where your beautiful multi-agent architecture meets the chaos of the real world.

### Why

Multi-agent systems in production face challenges that never appear in development:

- **Cost explosion.** A supervisor that calls 5 workers, each of which uses 3 tool calls,
  is 20+ LLM calls per user request. At $0.01-0.10 per call, that is $0.20-2.00 per
  request. With 10000 daily users, you are spending $2000-20000 per day.
- **Cascading failures.** Worker agent 2 fails, but agent 3 depends on agent 2's output.
  Without proper error handling, the entire system fails instead of gracefully degrading.
- **State consistency.** Three agents all updating the same document simultaneously. Which
  updates win? How do you prevent conflicts?
- **Debugging nightmares.** A user reports a bad output. Which of the 5 agents caused it?
  What was the state at each point? What were the intermediate outputs?

### State Management

```
+-------------------------------------------------------------+
|                    STATE STORE                                |
|                                                              |
|  Session State:                                              |
|  {                                                           |
|    session_id: "sess_abc",                                   |
|    status: "in_progress",                                    |
|    created_at: "2025-01-15T10:30:00Z",                      |
|    user_request: "Analyze our Q4 performance",               |
|    budget: { max_cost: 0.50, spent: 0.23, remaining: 0.27 },|
|    agents: {                                                 |
|      supervisor: { status: "waiting", calls: 3 },            |
|      researcher: { status: "complete", calls: 5 },           |
|      analyst: { status: "running", calls: 2 },               |
|      writer: { status: "pending", calls: 0 }                |
|    },                                                        |
|    artifacts: [                                              |
|      { type: "research", agent: "researcher", data: {...} }, |
|      { type: "analysis", agent: "analyst", data: {...} }     |
|    ],                                                        |
|    errors: [                                                 |
|      { agent: "researcher", error: "rate_limit", retry: 2 } |
|    ]                                                         |
|  }                                                           |
+-------------------------------------------------------------+
```

### Error Propagation

```
Error Handling Hierarchy:

Level 1: Agent-Level Recovery
  Agent retries its own failures (API timeouts, parse errors)
  Max retries: 3
  Backoff: exponential

Level 2: Supervisor Recovery
  Supervisor detects worker failure
  Options:
    a. Retry the same worker
    b. Try a different worker (fallback)
    c. Skip the worker and continue with partial results
    d. Abort and return error to user

Level 3: System-Level Recovery
  Circuit breaker trips after N failures
  Graceful degradation mode:
    - Reduce worker count
    - Use simpler models
    - Cache previous results

Level 4: User Notification
  "I completed the research and analysis, but the visualization
   agent is currently unavailable. Here are your results without
   charts. I can try the visualization again later."
```

### Cost Budget System

```
+----------------------------------------------------------+
|                 COST BUDGET MANAGER                        |
|                                                           |
|  Request Budget: $0.50                                    |
|                                                           |
|  Allocation:                                              |
|  +------------------+----------+----------+----------+    |
|  | Agent            | Budget   | Spent    | Status   |    |
|  +------------------+----------+----------+----------+    |
|  | Supervisor       | $0.05    | $0.03    | OK       |    |
|  | Researcher       | $0.15    | $0.15    | MAXED    |    |
|  | Analyst          | $0.15    | $0.08    | OK       |    |
|  | Writer           | $0.15    | $0.00    | PENDING  |    |
|  +------------------+----------+----------+----------+    |
|                                                           |
|  Rules:                                                   |
|  - Agent exceeds budget: stop agent, use partial results  |
|  - Total budget 80% spent: switch all agents to cheaper   |
|    models                                                 |
|  - Total budget exceeded: abort with best-effort response |
+----------------------------------------------------------+
```

### Observability

Every production multi-agent system needs tracing. You need to see:

1. The full execution path: which agents ran, in what order, with what inputs
2. Token usage per agent per call
3. Latency per agent and total
4. Error rates per agent
5. Quality metrics (if available)

```
Trace Example:

[2025-01-15T10:30:00Z] SESSION sess_abc STARTED
  User: "Analyze our Q4 performance"

[2025-01-15T10:30:01Z] SUPERVISOR started
  Model: gpt-4o | Tokens: 450 in, 120 out | Cost: $0.008
  Decision: invoke researcher, then analyst, then writer

[2025-01-15T10:30:02Z] RESEARCHER started
  Model: gpt-4o-mini | Tokens: 300 in, 800 out | Cost: $0.002
  Tool calls: web_search("Q4 2024 performance metrics")
  Result: 5 data points found

[2025-01-15T10:30:05Z] RESEARCHER completed (3.2s)

[2025-01-15T10:30:05Z] ANALYST started
  Model: gpt-4o | Tokens: 1200 in, 600 out | Cost: $0.025
  Tool calls: calculate_trends(data), compare_quarters(Q3, Q4)
  Result: 3 insights generated

[2025-01-15T10:30:09Z] ANALYST completed (4.1s)

[2025-01-15T10:30:09Z] WRITER started
  Model: gpt-4o | Tokens: 2000 in, 1500 out | Cost: $0.045
  Result: 800-word analysis report

[2025-01-15T10:30:15Z] WRITER completed (5.8s)

[2025-01-15T10:30:15Z] SUPERVISOR aggregating results
  Model: gpt-4o | Tokens: 3000 in, 200 out | Cost: $0.042
  Result: Final formatted response

[2025-01-15T10:30:16Z] SESSION sess_abc COMPLETED
  Total time: 16.2s | Total cost: $0.122 | Total tokens: 7170
  Agents used: 4 | Tool calls: 3 | Errors: 0
```

### Tradeoffs

**Building vs Buying:**
- **Build:** Full control, custom patterns, but months of engineering work
- **Framework (LangGraph, CrewAI, AutoGen):** Faster development, community patterns, but
  framework lock-in and abstractions that may not fit your use case
- **Platform (OpenAI Agents SDK):** Simplest integration, managed infrastructure, but
  vendor lock-in and less control

---

## 11. Code Examples

### Beginner: Two-Agent System -- Researcher + Writer

A supervisor agent coordinates a researcher and a writer. The researcher finds information,
the writer produces polished content.

```typescript
// multi-agent-basic.ts
// Two-agent system: Researcher + Writer with Supervisor

import OpenAI from "openai";

const openai = new OpenAI();

// ============================================================
// Type Definitions
// ============================================================

interface AgentConfig {
  name: string;
  model: string;
  systemPrompt: string;
  tools: OpenAI.Chat.Completions.ChatCompletionTool[];
}

interface AgentResult {
  agent: string;
  output: string;
  tokensUsed: number;
  duration: number;
}

interface ToolHandler {
  [key: string]: (args: Record<string, any>) => Promise<string>;
}

// ============================================================
// Tool Implementations
// ============================================================

// Simulated tools -- replace with real implementations

async function webSearch(query: string): Promise<string> {
  // In production, this would call a search API like Tavily or SerpAPI
  console.log(`  [Tool] Searching: "${query}"`);

  // Simulated search results
  const results: Record<string, string> = {
    default: `Search results for "${query}":
1. Recent advancements show significant progress in the field.
2. Industry experts predict continued growth through 2025.
3. Key challenges include scalability and cost management.
4. Leading companies are investing heavily in research.
5. Open-source contributions are accelerating development.`,
  };

  return results.default;
}

async function scrapeUrl(url: string): Promise<string> {
  console.log(`  [Tool] Scraping: ${url}`);
  return `Content from ${url}: Detailed article discussing key trends,
challenges, and opportunities. Includes data points and expert quotes.`;
}

async function formatMarkdown(content: string, format: string): Promise<string> {
  console.log(`  [Tool] Formatting as ${format}`);
  return content; // In production, apply actual formatting
}

async function saveFile(filename: string, content: string): Promise<string> {
  console.log(`  [Tool] Saving: ${filename}`);
  // In production: fs.writeFileSync(filename, content)
  return `File saved: ${filename}`;
}

// ============================================================
// Agent Definitions
// ============================================================

const researcherConfig: AgentConfig = {
  name: "researcher",
  model: "gpt-4o-mini", // Cheaper model for research
  systemPrompt: `You are a research specialist. Your job is to find accurate,
relevant information on any topic. 

Rules:
- Always use the web_search tool to find information
- Search multiple angles: general overview, recent news, expert opinions
- Return structured findings with sources
- Be thorough but concise
- Do NOT make up information -- only report what you find`,
  tools: [
    {
      type: "function",
      function: {
        name: "web_search",
        description: "Search the web for information",
        parameters: {
          type: "object",
          properties: {
            query: {
              type: "string",
              description: "Search query",
            },
          },
          required: ["query"],
        },
      },
    },
    {
      type: "function",
      function: {
        name: "scrape_url",
        description: "Extract content from a URL",
        parameters: {
          type: "object",
          properties: {
            url: {
              type: "string",
              description: "URL to scrape",
            },
          },
          required: ["url"],
        },
      },
    },
  ],
};

const writerConfig: AgentConfig = {
  name: "writer",
  model: "gpt-4o", // Better model for writing quality
  systemPrompt: `You are a professional content writer. Your job is to take
research findings and produce polished, engaging content.

Rules:
- Write in a clear, engaging style
- Structure content with headings and sections
- Include key data points and insights from the research
- Cite sources when available
- Use the format_output tool to structure your final output
- Target the specified word count and format`,
  tools: [
    {
      type: "function",
      function: {
        name: "format_output",
        description: "Format content into the desired output format",
        parameters: {
          type: "object",
          properties: {
            content: {
              type: "string",
              description: "Content to format",
            },
            format: {
              type: "string",
              enum: ["blog_post", "report", "summary", "email"],
              description: "Output format",
            },
          },
          required: ["content", "format"],
        },
      },
    },
    {
      type: "function",
      function: {
        name: "save_file",
        description: "Save content to a file",
        parameters: {
          type: "object",
          properties: {
            filename: {
              type: "string",
              description: "Filename to save to",
            },
            content: {
              type: "string",
              description: "Content to save",
            },
          },
          required: ["filename", "content"],
        },
      },
    },
  ],
};

// ============================================================
// Agent Runner
// ============================================================

const toolHandlers: ToolHandler = {
  web_search: async (args) => webSearch(args.query),
  scrape_url: async (args) => scrapeUrl(args.url),
  format_output: async (args) => formatMarkdown(args.content, args.format),
  save_file: async (args) => saveFile(args.filename, args.content),
};

async function runAgent(
  config: AgentConfig,
  userMessage: string,
  maxIterations: number = 5
): Promise<AgentResult> {
  const startTime = Date.now();
  let totalTokens = 0;

  const messages: OpenAI.Chat.Completions.ChatCompletionMessageParam[] = [
    { role: "system", content: config.systemPrompt },
    { role: "user", content: userMessage },
  ];

  console.log(`\n--- ${config.name.toUpperCase()} AGENT STARTED ---`);

  for (let i = 0; i < maxIterations; i++) {
    const response = await openai.chat.completions.create({
      model: config.model,
      messages,
      tools: config.tools.length > 0 ? config.tools : undefined,
    });

    const choice = response.choices[0];
    const message = choice.message;
    totalTokens += response.usage?.total_tokens ?? 0;

    messages.push(message);

    // If the model wants to call tools
    if (message.tool_calls && message.tool_calls.length > 0) {
      for (const toolCall of message.tool_calls) {
        const handler = toolHandlers[toolCall.function.name];
        if (!handler) {
          throw new Error(`Unknown tool: ${toolCall.function.name}`);
        }

        const args = JSON.parse(toolCall.function.arguments);
        const result = await handler(args);

        messages.push({
          role: "tool",
          tool_call_id: toolCall.id,
          content: result,
        });

        console.log(`  [${config.name}] Called ${toolCall.function.name}`);
      }
    }

    // If the model is done (no more tool calls)
    if (choice.finish_reason === "stop") {
      const output = message.content ?? "";
      const duration = Date.now() - startTime;

      console.log(`--- ${config.name.toUpperCase()} AGENT COMPLETED ---`);
      console.log(`  Tokens: ${totalTokens} | Time: ${duration}ms`);

      return {
        agent: config.name,
        output,
        tokensUsed: totalTokens,
        duration,
      };
    }
  }

  throw new Error(`${config.name} exceeded max iterations`);
}

// ============================================================
// Supervisor
// ============================================================

async function supervisor(userRequest: string): Promise<string> {
  console.log("=== SUPERVISOR: Analyzing request ===");
  console.log(`Request: "${userRequest}"`);

  // Step 1: Run researcher
  const researchResult = await runAgent(
    researcherConfig,
    `Research the following topic thoroughly. Return structured findings.
    
Topic: ${userRequest}`
  );

  // Step 2: Run writer with research results
  const writerResult = await runAgent(
    writerConfig,
    `Using the following research, write a polished blog post.
    
Research Findings:
${researchResult.output}

Requirements:
- Format: blog post
- Tone: professional but accessible
- Include key data points
- 500-800 words`
  );

  // Step 3: Aggregate metrics
  const totalTokens = researchResult.tokensUsed + writerResult.tokensUsed;
  const totalTime = researchResult.duration + writerResult.duration;

  console.log("\n=== SUPERVISOR: Execution Summary ===");
  console.log(`Total tokens: ${totalTokens}`);
  console.log(`Total time: ${totalTime}ms`);
  console.log(`Agents used: researcher, writer`);

  return writerResult.output;
}

// ============================================================
// Main
// ============================================================

async function main() {
  const result = await supervisor(
    "The current state of AI agents in software development"
  );

  console.log("\n=== FINAL OUTPUT ===");
  console.log(result);
}

main().catch(console.error);
```

### Intermediate: Three-Agent Pipeline

A data pipeline where three agents work in series: collector, analyzer, and report generator.

```typescript
// multi-agent-pipeline.ts
// Three-agent pipeline: Collector -> Analyzer -> Reporter

import OpenAI from "openai";

const openai = new OpenAI();

// ============================================================
// Types
// ============================================================

interface PipelineStage {
  name: string;
  model: string;
  systemPrompt: string;
  tools: OpenAI.Chat.Completions.ChatCompletionTool[];
  qualityCheck?: (output: string) => QualityResult;
  maxRetries: number;
}

interface QualityResult {
  passed: boolean;
  reason?: string;
  score: number;
}

interface PipelineResult {
  stages: StageResult[];
  finalOutput: string;
  totalTokens: number;
  totalDuration: number;
  totalCost: number;
}

interface StageResult {
  stage: string;
  output: string;
  tokens: number;
  duration: number;
  cost: number;
  retries: number;
  qualityScore: number;
}

// ============================================================
// Cost Tracking
// ============================================================

const MODEL_COSTS: Record<string, { input: number; output: number }> = {
  "gpt-4o-mini": { input: 0.00015, output: 0.0006 }, // per 1K tokens
  "gpt-4o": { input: 0.0025, output: 0.01 },
};

function estimateCost(
  model: string,
  inputTokens: number,
  outputTokens: number
): number {
  const costs = MODEL_COSTS[model] ?? MODEL_COSTS["gpt-4o"];
  return (
    (inputTokens / 1000) * costs.input + (outputTokens / 1000) * costs.output
  );
}

// ============================================================
// Tool Implementations
// ============================================================

async function queryDatabase(query: string): Promise<string> {
  console.log(`  [Tool] DB Query: ${query}`);
  // Simulated database results
  return JSON.stringify({
    total_revenue: 1250000,
    customers: 3400,
    churn_rate: 0.05,
    avg_order_value: 367.65,
    top_products: [
      { name: "Enterprise Plan", revenue: 500000, growth: 0.15 },
      { name: "Pro Plan", revenue: 400000, growth: 0.08 },
      { name: "Starter Plan", revenue: 350000, growth: -0.02 },
    ],
    monthly_trend: [
      { month: "Oct", revenue: 380000 },
      { month: "Nov", revenue: 420000 },
      { month: "Dec", revenue: 450000 },
    ],
  });
}

async function calculateStatistics(data: string): Promise<string> {
  console.log(`  [Tool] Calculating statistics`);
  const parsed = JSON.parse(data);
  return JSON.stringify({
    revenue_growth: "10.5% QoQ",
    customer_lifetime_value: 2450,
    revenue_per_customer: 367.65,
    churn_impact: -62500,
    projected_q1: 1380000,
    trend: "upward",
    confidence: 0.85,
  });
}

async function compareMetrics(
  current: string,
  previous: string
): Promise<string> {
  console.log(`  [Tool] Comparing metrics`);
  return JSON.stringify({
    revenue_change: "+12%",
    customer_change: "+8%",
    churn_change: "-2%",
    areas_improved: ["Enterprise sales", "Customer retention"],
    areas_declined: ["Starter plan adoption"],
    overall_assessment: "Strong improvement with one area of concern",
  });
}

async function generateChart(
  data: string,
  chartType: string
): Promise<string> {
  console.log(`  [Tool] Generating ${chartType} chart`);
  return `[Chart: ${chartType} visualization of provided data]`;
}

async function formatReport(
  content: string,
  template: string
): Promise<string> {
  console.log(`  [Tool] Formatting report as ${template}`);
  return content;
}

// ============================================================
// Tool Handlers
// ============================================================

const toolHandlers: Record<string, (args: any) => Promise<string>> = {
  query_database: async (args) => queryDatabase(args.query),
  calculate_statistics: async (args) => calculateStatistics(args.data),
  compare_metrics: async (args) =>
    compareMetrics(args.current_period, args.previous_period),
  generate_chart: async (args) =>
    generateChart(args.data, args.chart_type),
  format_report: async (args) =>
    formatReport(args.content, args.template),
};

// ============================================================
// Pipeline Stages
// ============================================================

const stages: PipelineStage[] = [
  {
    name: "data_collector",
    model: "gpt-4o-mini",
    systemPrompt: `You are a data collection specialist. Your job is to gather
all relevant data for analysis.

Rules:
- Use query_database to fetch the required data
- Make multiple queries if needed to get a complete picture
- Structure the collected data as JSON
- Always include: revenue data, customer metrics, product breakdown, trends
- Return ONLY the structured data, no commentary`,
    tools: [
      {
        type: "function",
        function: {
          name: "query_database",
          description: "Query the analytics database",
          parameters: {
            type: "object",
            properties: {
              query: {
                type: "string",
                description:
                  "Natural language query for the database",
              },
            },
            required: ["query"],
          },
        },
      },
    ],
    qualityCheck: (output: string): QualityResult => {
      // Check that output contains expected data fields
      const hasRevenue = output.includes("revenue");
      const hasCustomers = output.includes("customer");
      const hasTrends = output.includes("trend") || output.includes("month");

      const score = [hasRevenue, hasCustomers, hasTrends].filter(Boolean)
        .length / 3;

      return {
        passed: score >= 0.66,
        reason: score < 0.66 ? "Missing required data fields" : undefined,
        score: score * 10,
      };
    },
    maxRetries: 2,
  },
  {
    name: "analyzer",
    model: "gpt-4o",
    systemPrompt: `You are a data analyst. Your job is to analyze raw data and
produce insights.

Rules:
- Use calculate_statistics for numerical analysis
- Use compare_metrics for period-over-period comparisons
- Identify trends, anomalies, and actionable insights
- Structure your analysis as:
  1. Key Metrics Summary
  2. Trends and Patterns
  3. Areas of Concern
  4. Opportunities
  5. Recommendations
- Support every insight with data`,
    tools: [
      {
        type: "function",
        function: {
          name: "calculate_statistics",
          description: "Calculate statistical measures on data",
          parameters: {
            type: "object",
            properties: {
              data: {
                type: "string",
                description: "JSON data to analyze",
              },
            },
            required: ["data"],
          },
        },
      },
      {
        type: "function",
        function: {
          name: "compare_metrics",
          description: "Compare metrics between two periods",
          parameters: {
            type: "object",
            properties: {
              current_period: {
                type: "string",
                description: "Current period data (JSON)",
              },
              previous_period: {
                type: "string",
                description: "Previous period data (JSON)",
              },
            },
            required: ["current_period", "previous_period"],
          },
        },
      },
    ],
    qualityCheck: (output: string): QualityResult => {
      const hasInsights =
        output.includes("insight") || output.includes("finding");
      const hasRecommendations =
        output.includes("recommend") || output.includes("suggest");
      const hasData =
        output.includes("%") || output.includes("$") || output.includes("growth");

      const score = [hasInsights, hasRecommendations, hasData].filter(Boolean)
        .length / 3;

      return {
        passed: score >= 0.66,
        reason: score < 0.66
          ? "Analysis lacks insights or recommendations"
          : undefined,
        score: score * 10,
      };
    },
    maxRetries: 2,
  },
  {
    name: "report_generator",
    model: "gpt-4o",
    systemPrompt: `You are a report writer. Your job is to take analysis and
produce a polished, executive-ready report.

Rules:
- Write in clear, professional language
- Lead with the most important findings
- Include an executive summary at the top
- Use bullet points for key metrics
- End with clear, actionable recommendations
- Keep it concise: 400-600 words
- Use the format_report tool to apply formatting`,
    tools: [
      {
        type: "function",
        function: {
          name: "generate_chart",
          description: "Generate a chart visualization",
          parameters: {
            type: "object",
            properties: {
              data: {
                type: "string",
                description: "Data for the chart (JSON)",
              },
              chart_type: {
                type: "string",
                enum: ["bar", "line", "pie", "table"],
                description: "Type of chart",
              },
            },
            required: ["data", "chart_type"],
          },
        },
      },
      {
        type: "function",
        function: {
          name: "format_report",
          description: "Format the report using a template",
          parameters: {
            type: "object",
            properties: {
              content: {
                type: "string",
                description: "Report content",
              },
              template: {
                type: "string",
                enum: ["executive", "detailed", "dashboard"],
                description: "Report template",
              },
            },
            required: ["content", "template"],
          },
        },
      },
    ],
    maxRetries: 1,
  },
];

// ============================================================
// Pipeline Runner
// ============================================================

async function runStage(
  stage: PipelineStage,
  input: string
): Promise<StageResult> {
  const startTime = Date.now();
  let totalTokens = 0;
  let retries = 0;

  console.log(`\n${"=".repeat(50)}`);
  console.log(`STAGE: ${stage.name.toUpperCase()}`);
  console.log(`Model: ${stage.model}`);
  console.log(`${"=".repeat(50)}`);

  while (retries <= stage.maxRetries) {
    const messages: OpenAI.Chat.Completions.ChatCompletionMessageParam[] = [
      { role: "system", content: stage.systemPrompt },
      {
        role: "user",
        content:
          retries > 0
            ? `Previous attempt did not meet quality standards. Please try again with more detail.\n\nInput:\n${input}`
            : input,
      },
    ];

    let output = "";
    let stageTokens = 0;

    // Agent loop
    for (let i = 0; i < 10; i++) {
      const response = await openai.chat.completions.create({
        model: stage.model,
        messages,
        tools: stage.tools.length > 0 ? stage.tools : undefined,
      });

      const choice = response.choices[0];
      const message = choice.message;
      stageTokens += response.usage?.total_tokens ?? 0;
      messages.push(message);

      if (message.tool_calls && message.tool_calls.length > 0) {
        for (const toolCall of message.tool_calls) {
          const handler = toolHandlers[toolCall.function.name];
          const args = JSON.parse(toolCall.function.arguments);
          const result = await handler(args);

          messages.push({
            role: "tool",
            tool_call_id: toolCall.id,
            content: result,
          });

          console.log(`  Called: ${toolCall.function.name}`);
        }
      }

      if (choice.finish_reason === "stop") {
        output = message.content ?? "";
        break;
      }
    }

    totalTokens += stageTokens;

    // Quality check
    if (stage.qualityCheck) {
      const quality = stage.qualityCheck(output);
      console.log(`  Quality score: ${quality.score}/10`);

      if (!quality.passed && retries < stage.maxRetries) {
        console.log(`  Quality check FAILED: ${quality.reason}`);
        console.log(`  Retrying... (${retries + 1}/${stage.maxRetries})`);
        retries++;
        continue;
      }

      const duration = Date.now() - startTime;
      const inputTokens = Math.floor(totalTokens * 0.6);
      const outputTokens = totalTokens - inputTokens;

      return {
        stage: stage.name,
        output,
        tokens: totalTokens,
        duration,
        cost: estimateCost(stage.model, inputTokens, outputTokens),
        retries,
        qualityScore: quality.score,
      };
    }

    const duration = Date.now() - startTime;
    const inputTokens = Math.floor(totalTokens * 0.6);
    const outputTokens = totalTokens - inputTokens;

    return {
      stage: stage.name,
      output,
      tokens: totalTokens,
      duration,
      cost: estimateCost(stage.model, inputTokens, outputTokens),
      retries,
      qualityScore: 10,
    };
  }

  throw new Error(`Stage ${stage.name} failed after ${retries} retries`);
}

async function runPipeline(userRequest: string): Promise<PipelineResult> {
  console.log("=== PIPELINE STARTED ===");
  console.log(`Request: "${userRequest}"`);

  const stageResults: StageResult[] = [];
  let currentInput = userRequest;

  for (const stage of stages) {
    const result = await runStage(stage, currentInput);
    stageResults.push(result);

    // Output of this stage becomes input of next stage
    currentInput = result.output;
  }

  const totalTokens = stageResults.reduce((sum, r) => sum + r.tokens, 0);
  const totalDuration = stageResults.reduce((sum, r) => sum + r.duration, 0);
  const totalCost = stageResults.reduce((sum, r) => sum + r.cost, 0);

  console.log("\n=== PIPELINE COMPLETE ===");
  console.log(`Total tokens: ${totalTokens}`);
  console.log(`Total time: ${totalDuration}ms`);
  console.log(`Total cost: $${totalCost.toFixed(4)}`);
  console.log("Stage breakdown:");
  for (const result of stageResults) {
    console.log(
      `  ${result.stage}: ${result.tokens} tokens, ${result.duration}ms, $${result.cost.toFixed(4)}, quality: ${result.qualityScore}/10`
    );
  }

  return {
    stages: stageResults,
    finalOutput: stageResults[stageResults.length - 1].output,
    totalTokens,
    totalDuration,
    totalCost,
  };
}

// ============================================================
// Main
// ============================================================

async function main() {
  const result = await runPipeline(
    "Analyze Q4 2024 business performance and provide executive summary"
  );

  console.log("\n=== FINAL REPORT ===");
  console.log(result.finalOutput);
}

main().catch(console.error);
```

### Advanced: Hierarchical Multi-Agent System

A hierarchical system with a top-level supervisor, sub-supervisors for different domains,
and specialized workers.

```typescript
// multi-agent-hierarchical.ts
// Hierarchical system: CEO -> Department Heads -> Workers

import OpenAI from "openai";

const openai = new OpenAI();

// ============================================================
// Types
// ============================================================

interface Agent {
  name: string;
  role: string;
  model: string;
  systemPrompt: string;
  tools: OpenAI.Chat.Completions.ChatCompletionTool[];
  children?: Agent[];
}

interface ExecutionTrace {
  agent: string;
  role: string;
  action: string;
  input: string;
  output: string;
  tokens: number;
  duration: number;
  cost: number;
  children: ExecutionTrace[];
}

interface BudgetManager {
  maxBudget: number;
  spent: number;
  allocations: Map<string, { budget: number; spent: number }>;
  canSpend(agent: string, estimatedCost: number): boolean;
  recordSpend(agent: string, cost: number): void;
  getRemainingBudget(): number;
}

// ============================================================
// Budget Manager
// ============================================================

function createBudgetManager(maxBudget: number): BudgetManager {
  return {
    maxBudget,
    spent: 0,
    allocations: new Map(),

    canSpend(agent: string, estimatedCost: number): boolean {
      if (this.spent + estimatedCost > this.maxBudget) {
        console.log(
          `  [Budget] BLOCKED: ${agent} wants $${estimatedCost.toFixed(4)} ` +
            `but only $${(this.maxBudget - this.spent).toFixed(4)} remains`
        );
        return false;
      }
      return true;
    },

    recordSpend(agent: string, cost: number): void {
      this.spent += cost;
      const allocation = this.allocations.get(agent) ?? {
        budget: 0,
        spent: 0,
      };
      allocation.spent += cost;
      this.allocations.set(agent, allocation);
      console.log(
        `  [Budget] ${agent}: $${cost.toFixed(4)} | Total: $${this.spent.toFixed(4)}/${this.maxBudget.toFixed(2)}`
      );
    },

    getRemainingBudget(): number {
      return this.maxBudget - this.spent;
    },
  };
}

// ============================================================
// Agent Hierarchy Definition
// ============================================================

function buildAgentHierarchy(): Agent {
  // Workers
  const webResearcher: Agent = {
    name: "web_researcher",
    role: "worker",
    model: "gpt-4o-mini",
    systemPrompt: `You are a web researcher. Search for information on the given topic.
Return structured findings as JSON with: key_points, sources, data_points.`,
    tools: [
      {
        type: "function",
        function: {
          name: "web_search",
          description: "Search the web",
          parameters: {
            type: "object",
            properties: {
              query: { type: "string", description: "Search query" },
            },
            required: ["query"],
          },
        },
      },
    ],
  };

  const marketAnalyst: Agent = {
    name: "market_analyst",
    role: "worker",
    model: "gpt-4o",
    systemPrompt: `You are a market analyst. Analyze market data and trends.
Return analysis as JSON with: market_size, growth_rate, competitors, opportunities, threats.`,
    tools: [
      {
        type: "function",
        function: {
          name: "analyze_market",
          description: "Run market analysis",
          parameters: {
            type: "object",
            properties: {
              market: { type: "string", description: "Market to analyze" },
              metrics: {
                type: "array",
                items: { type: "string" },
                description: "Metrics to analyze",
              },
            },
            required: ["market"],
          },
        },
      },
    ],
  };

  const frontendDev: Agent = {
    name: "frontend_developer",
    role: "worker",
    model: "gpt-4o",
    systemPrompt: `You are a frontend developer specializing in React/Next.js.
Provide technical specifications, component architecture, and implementation plans.`,
    tools: [],
  };

  const backendDev: Agent = {
    name: "backend_developer",
    role: "worker",
    model: "gpt-4o",
    systemPrompt: `You are a backend developer specializing in Node.js/Express.
Design APIs, database schemas, and system architecture.`,
    tools: [],
  };

  const contentWriter: Agent = {
    name: "content_writer",
    role: "worker",
    model: "gpt-4o",
    systemPrompt: `You are a content writer. Write marketing copy, blog posts,
and product descriptions. Output polished, engaging content.`,
    tools: [],
  };

  const seoSpecialist: Agent = {
    name: "seo_specialist",
    role: "worker",
    model: "gpt-4o-mini",
    systemPrompt: `You are an SEO specialist. Analyze content for SEO, suggest
keywords, and optimize for search engines.`,
    tools: [],
  };

  // Mid-level supervisors
  const researchHead: Agent = {
    name: "research_head",
    role: "supervisor",
    model: "gpt-4o",
    systemPrompt: `You manage a research team. Given a research task:
1. Break it into sub-tasks for your team members
2. Your team: web_researcher (finds information), market_analyst (analyzes markets)
3. Delegate by calling delegate_to_worker with the worker name and task
4. Synthesize their findings into a comprehensive research brief
5. Return the brief as your final output`,
    tools: [
      {
        type: "function",
        function: {
          name: "delegate_to_worker",
          description: "Delegate a task to a worker on your team",
          parameters: {
            type: "object",
            properties: {
              worker: {
                type: "string",
                enum: ["web_researcher", "market_analyst"],
                description: "Which worker to delegate to",
              },
              task: {
                type: "string",
                description: "Task description for the worker",
              },
            },
            required: ["worker", "task"],
          },
        },
      },
    ],
    children: [webResearcher, marketAnalyst],
  };

  const engineeringHead: Agent = {
    name: "engineering_head",
    role: "supervisor",
    model: "gpt-4o",
    systemPrompt: `You manage an engineering team. Given an engineering task:
1. Break it into frontend and backend sub-tasks
2. Your team: frontend_developer (React/Next.js), backend_developer (Node.js)
3. Delegate by calling delegate_to_worker
4. Combine their outputs into a complete technical plan
5. Return the plan as your final output`,
    tools: [
      {
        type: "function",
        function: {
          name: "delegate_to_worker",
          description: "Delegate a task to a worker on your team",
          parameters: {
            type: "object",
            properties: {
              worker: {
                type: "string",
                enum: ["frontend_developer", "backend_developer"],
                description: "Which worker to delegate to",
              },
              task: {
                type: "string",
                description: "Task description for the worker",
              },
            },
            required: ["worker", "task"],
          },
        },
      },
    ],
    children: [frontendDev, backendDev],
  };

  const marketingHead: Agent = {
    name: "marketing_head",
    role: "supervisor",
    model: "gpt-4o",
    systemPrompt: `You manage a marketing team. Given a marketing task:
1. Break it into content and SEO sub-tasks
2. Your team: content_writer (writes copy), seo_specialist (optimizes for search)
3. Delegate by calling delegate_to_worker
4. Combine their outputs into a marketing plan
5. Return the plan as your final output`,
    tools: [
      {
        type: "function",
        function: {
          name: "delegate_to_worker",
          description: "Delegate a task to a worker on your team",
          parameters: {
            type: "object",
            properties: {
              worker: {
                type: "string",
                enum: ["content_writer", "seo_specialist"],
                description: "Which worker to delegate to",
              },
              task: {
                type: "string",
                description: "Task description for the worker",
              },
            },
            required: ["worker", "task"],
          },
        },
      },
    ],
    children: [contentWriter, seoSpecialist],
  };

  // Top-level CEO
  const ceo: Agent = {
    name: "ceo",
    role: "top_supervisor",
    model: "gpt-4o",
    systemPrompt: `You are the CEO agent coordinating a product launch. You manage three departments:

1. research_head - Market research and competitive analysis
2. engineering_head - Technical planning and architecture
3. marketing_head - Content creation and SEO strategy

For each task:
1. Analyze the request
2. Determine which departments need to be involved
3. Delegate by calling delegate_to_department with the department name and task
4. Wait for all delegated tasks to complete
5. Synthesize all department outputs into a coherent final plan
6. Return the executive summary

Be strategic about delegation. Not every task needs every department.`,
    tools: [
      {
        type: "function",
        function: {
          name: "delegate_to_department",
          description: "Delegate a task to a department head",
          parameters: {
            type: "object",
            properties: {
              department: {
                type: "string",
                enum: [
                  "research_head",
                  "engineering_head",
                  "marketing_head",
                ],
                description: "Which department to delegate to",
              },
              task: {
                type: "string",
                description: "Task for the department",
              },
            },
            required: ["department", "task"],
          },
        },
      },
    ],
    children: [researchHead, engineeringHead, marketingHead],
  };

  return ceo;
}

// ============================================================
// Hierarchical Execution Engine
// ============================================================

async function executeAgent(
  agent: Agent,
  task: string,
  budget: BudgetManager,
  depth: number = 0
): Promise<ExecutionTrace> {
  const indent = "  ".repeat(depth);
  const startTime = Date.now();
  const childTraces: ExecutionTrace[] = [];

  console.log(`${indent}[${agent.name}] Starting (${agent.role})`);

  // Check budget before proceeding
  if (!budget.canSpend(agent.name, 0.01)) {
    return {
      agent: agent.name,
      role: agent.role,
      action: "budget_exceeded",
      input: task,
      output: "Budget exceeded. Returning best-effort result.",
      tokens: 0,
      duration: 0,
      cost: 0,
      children: [],
    };
  }

  const messages: OpenAI.Chat.Completions.ChatCompletionMessageParam[] = [
    { role: "system", content: agent.systemPrompt },
    { role: "user", content: task },
  ];

  let finalOutput = "";
  let totalTokens = 0;

  // Agent loop
  for (let i = 0; i < 10; i++) {
    const response = await openai.chat.completions.create({
      model: agent.model,
      messages,
      tools: agent.tools.length > 0 ? agent.tools : undefined,
    });

    const choice = response.choices[0];
    const message = choice.message;
    totalTokens += response.usage?.total_tokens ?? 0;
    messages.push(message);

    // Handle delegation tool calls
    if (message.tool_calls && message.tool_calls.length > 0) {
      for (const toolCall of message.tool_calls) {
        const args = JSON.parse(toolCall.function.arguments);
        const fnName = toolCall.function.name;

        if (
          fnName === "delegate_to_department" ||
          fnName === "delegate_to_worker"
        ) {
          const targetName = args.department ?? args.worker;
          const targetAgent = agent.children?.find(
            (c) => c.name === targetName
          );

          if (targetAgent) {
            console.log(
              `${indent}  Delegating to ${targetName}: "${args.task.substring(0, 60)}..."`
            );

            const childTrace = await executeAgent(
              targetAgent,
              args.task,
              budget,
              depth + 1
            );
            childTraces.push(childTrace);

            messages.push({
              role: "tool",
              tool_call_id: toolCall.id,
              content: childTrace.output,
            });
          } else {
            messages.push({
              role: "tool",
              tool_call_id: toolCall.id,
              content: `Error: Agent ${targetName} not found`,
            });
          }
        } else {
          // Handle regular tools (web_search, analyze_market, etc.)
          const result = await handleTool(fnName, args);
          messages.push({
            role: "tool",
            tool_call_id: toolCall.id,
            content: result,
          });
        }
      }
    }

    if (choice.finish_reason === "stop") {
      finalOutput = message.content ?? "";
      break;
    }
  }

  const duration = Date.now() - startTime;
  const inputTokens = Math.floor(totalTokens * 0.6);
  const outputTokens = totalTokens - inputTokens;
  const cost = estimateCost(agent.model, inputTokens, outputTokens);
  budget.recordSpend(agent.name, cost);

  console.log(`${indent}[${agent.name}] Complete (${duration}ms, $${cost.toFixed(4)})`);

  return {
    agent: agent.name,
    role: agent.role,
    action: "completed",
    input: task,
    output: finalOutput,
    tokens: totalTokens,
    duration,
    cost,
    children: childTraces,
  };
}

function estimateCost(
  model: string,
  inputTokens: number,
  outputTokens: number
): number {
  const costs: Record<string, { input: number; output: number }> = {
    "gpt-4o-mini": { input: 0.00015, output: 0.0006 },
    "gpt-4o": { input: 0.0025, output: 0.01 },
  };
  const c = costs[model] ?? costs["gpt-4o"];
  return (inputTokens / 1000) * c.input + (outputTokens / 1000) * c.output;
}

async function handleTool(name: string, args: any): Promise<string> {
  console.log(`    [Tool] ${name}`);
  // Simulated tool responses
  switch (name) {
    case "web_search":
      return `Results for "${args.query}": Key findings about market trends, competitors, and opportunities.`;
    case "analyze_market":
      return JSON.stringify({
        market: args.market,
        size: "$5.2B",
        growth: "12% CAGR",
        competitors: 15,
        opportunity: "High",
      });
    default:
      return `Tool ${name} executed with args: ${JSON.stringify(args)}`;
  }
}

// ============================================================
// Execution Trace Printer
// ============================================================

function printTrace(trace: ExecutionTrace, depth: number = 0): void {
  const indent = "  ".repeat(depth);
  console.log(
    `${indent}${trace.agent} (${trace.role}) - ${trace.tokens} tokens, ` +
      `${trace.duration}ms, $${trace.cost.toFixed(4)}`
  );
  for (const child of trace.children) {
    printTrace(child, depth + 1);
  }
}

// ============================================================
// Main
// ============================================================

async function main() {
  const hierarchy = buildAgentHierarchy();
  const budget = createBudgetManager(1.0); // $1.00 budget

  console.log("=== HIERARCHICAL MULTI-AGENT SYSTEM ===\n");

  const trace = await executeAgent(
    hierarchy,
    `We are launching a new AI-powered code review tool for small development teams.
I need:
1. Market research on the competitive landscape
2. Technical architecture for an MVP
3. Marketing strategy for launch

Provide a comprehensive launch plan.`,
    budget
  );

  console.log("\n=== EXECUTION TRACE ===");
  printTrace(trace);

  console.log("\n=== BUDGET SUMMARY ===");
  console.log(`Total spent: $${budget.spent.toFixed(4)} / $${budget.maxBudget}`);
  for (const [agent, alloc] of budget.allocations) {
    console.log(`  ${agent}: $${alloc.spent.toFixed(4)}`);
  }

  console.log("\n=== FINAL OUTPUT ===");
  console.log(trace.output);
}

main().catch(console.error);
```

### Production: Full Multi-Agent Platform

A production-grade system with dynamic agent spawning, comprehensive state management,
error recovery, and cost budgets.

```typescript
// multi-agent-production.ts
// Production multi-agent platform with full observability

import OpenAI from "openai";
import { EventEmitter } from "events";

const openai = new OpenAI();

// ============================================================
// Core Types
// ============================================================

type AgentStatus =
  | "idle"
  | "running"
  | "completed"
  | "failed"
  | "budget_exceeded"
  | "cancelled";

interface AgentDefinition {
  id: string;
  name: string;
  model: string;
  systemPrompt: string;
  tools: OpenAI.Chat.Completions.ChatCompletionTool[];
  maxIterations: number;
  budgetLimit: number; // Max cost in dollars for this agent
  timeoutMs: number;
  retryPolicy: RetryPolicy;
  fallbackAgent?: string; // ID of fallback agent if this one fails
}

interface RetryPolicy {
  maxRetries: number;
  backoffMs: number;
  backoffMultiplier: number;
  retryableErrors: string[];
}

interface AgentState {
  id: string;
  definition: AgentDefinition;
  status: AgentStatus;
  messages: OpenAI.Chat.Completions.ChatCompletionMessageParam[];
  result?: string;
  error?: string;
  metrics: AgentMetrics;
  startedAt?: Date;
  completedAt?: Date;
}

interface AgentMetrics {
  totalTokens: number;
  inputTokens: number;
  outputTokens: number;
  totalCost: number;
  iterations: number;
  toolCalls: number;
  retries: number;
  duration: number;
}

interface SessionState {
  sessionId: string;
  status: "running" | "completed" | "failed" | "cancelled";
  userRequest: string;
  agents: Map<string, AgentState>;
  events: SessionEvent[];
  budget: SessionBudget;
  createdAt: Date;
  completedAt?: Date;
}

interface SessionBudget {
  maxCost: number;
  totalSpent: number;
  agentSpending: Map<string, number>;
  warningThreshold: number; // Percentage (e.g., 0.8 for 80%)
  warningTriggered: boolean;
}

interface SessionEvent {
  timestamp: Date;
  type: string;
  agent?: string;
  data: Record<string, any>;
}

// ============================================================
// Event Bus for Agent Communication
// ============================================================

class AgentEventBus extends EventEmitter {
  private events: SessionEvent[] = [];

  emit(event: string, ...args: any[]): boolean {
    const sessionEvent: SessionEvent = {
      timestamp: new Date(),
      type: event,
      data: args[0] ?? {},
    };
    this.events.push(sessionEvent);
    return super.emit(event, ...args);
  }

  getEvents(): SessionEvent[] {
    return [...this.events];
  }

  getEventsByType(type: string): SessionEvent[] {
    return this.events.filter((e) => e.type === type);
  }
}

// ============================================================
// Agent Registry (Dynamic Agent Spawning)
// ============================================================

class AgentRegistry {
  private definitions: Map<string, AgentDefinition> = new Map();
  private templates: Map<string, Omit<AgentDefinition, "id" | "name">> =
    new Map();

  registerDefinition(def: AgentDefinition): void {
    this.definitions.set(def.id, def);
  }

  registerTemplate(
    name: string,
    template: Omit<AgentDefinition, "id" | "name">
  ): void {
    this.templates.set(name, template);
  }

  getDefinition(id: string): AgentDefinition | undefined {
    return this.definitions.get(id);
  }

  // Dynamic agent creation from template
  spawnFromTemplate(
    templateName: string,
    overrides: Partial<AgentDefinition> = {}
  ): AgentDefinition {
    const template = this.templates.get(templateName);
    if (!template) {
      throw new Error(`Template not found: ${templateName}`);
    }

    const id = `${templateName}_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
    const def: AgentDefinition = {
      ...template,
      id,
      name: overrides.name ?? `${templateName}_instance`,
      ...overrides,
    };

    this.definitions.set(id, def);
    return def;
  }
}

// ============================================================
// Circuit Breaker
// ============================================================

class CircuitBreaker {
  private failures: Map<string, number> = new Map();
  private lastFailure: Map<string, Date> = new Map();
  private state: Map<string, "closed" | "open" | "half-open"> = new Map();

  private threshold: number;
  private resetTimeMs: number;

  constructor(threshold: number = 3, resetTimeMs: number = 30000) {
    this.threshold = threshold;
    this.resetTimeMs = resetTimeMs;
  }

  canExecute(agentId: string): boolean {
    const state = this.state.get(agentId) ?? "closed";

    if (state === "closed") return true;

    if (state === "open") {
      const lastFail = this.lastFailure.get(agentId);
      if (lastFail && Date.now() - lastFail.getTime() > this.resetTimeMs) {
        this.state.set(agentId, "half-open");
        return true; // Allow one test request
      }
      return false;
    }

    // half-open: allow one request
    return true;
  }

  recordSuccess(agentId: string): void {
    this.failures.set(agentId, 0);
    this.state.set(agentId, "closed");
  }

  recordFailure(agentId: string): void {
    const count = (this.failures.get(agentId) ?? 0) + 1;
    this.failures.set(agentId, count);
    this.lastFailure.set(agentId, new Date());

    if (count >= this.threshold) {
      this.state.set(agentId, "open");
      console.log(
        `  [CircuitBreaker] OPEN for ${agentId} after ${count} failures`
      );
    }
  }

  getState(agentId: string): string {
    return this.state.get(agentId) ?? "closed";
  }
}

// ============================================================
// Multi-Agent Orchestrator
// ============================================================

class MultiAgentOrchestrator {
  private registry: AgentRegistry;
  private eventBus: AgentEventBus;
  private circuitBreaker: CircuitBreaker;
  private session: SessionState;
  private toolHandlers: Map<string, (args: any) => Promise<string>>;

  constructor(
    sessionId: string,
    userRequest: string,
    maxBudget: number = 1.0
  ) {
    this.registry = new AgentRegistry();
    this.eventBus = new AgentEventBus();
    this.circuitBreaker = new CircuitBreaker();
    this.toolHandlers = new Map();

    this.session = {
      sessionId,
      status: "running",
      userRequest,
      agents: new Map(),
      events: [],
      budget: {
        maxCost: maxBudget,
        totalSpent: 0,
        agentSpending: new Map(),
        warningThreshold: 0.8,
        warningTriggered: false,
      },
      createdAt: new Date(),
    };

    this.setupDefaultTools();
    this.setupEventListeners();
  }

  private setupDefaultTools(): void {
    this.toolHandlers.set("web_search", async (args) => {
      return `Search results for "${args.query}": Relevant findings and data points.`;
    });
    this.toolHandlers.set("analyze_data", async (args) => {
      return `Analysis of data: Key insights and trends identified.`;
    });
    this.toolHandlers.set("write_content", async (args) => {
      return `Content generated for: ${args.topic}`;
    });
    this.toolHandlers.set("save_artifact", async (args) => {
      this.eventBus.emit("artifact.saved", {
        name: args.name,
        type: args.type,
      });
      return `Artifact saved: ${args.name}`;
    });
  }

  private setupEventListeners(): void {
    this.eventBus.on("agent.started", (data) => {
      console.log(`  [Event] Agent started: ${data.agentId}`);
    });
    this.eventBus.on("agent.completed", (data) => {
      console.log(
        `  [Event] Agent completed: ${data.agentId} ($${data.cost?.toFixed(4)})`
      );
    });
    this.eventBus.on("agent.failed", (data) => {
      console.log(
        `  [Event] Agent failed: ${data.agentId} - ${data.error}`
      );
    });
    this.eventBus.on("budget.warning", (data) => {
      console.log(
        `  [Event] Budget warning: ${(data.percentUsed * 100).toFixed(0)}% used`
      );
    });
    this.eventBus.on("budget.exceeded", (data) => {
      console.log(`  [Event] Budget EXCEEDED`);
    });
  }

  registerAgent(def: AgentDefinition): void {
    this.registry.registerDefinition(def);
  }

  registerToolHandler(
    name: string,
    handler: (args: any) => Promise<string>
  ): void {
    this.toolHandlers.set(name, handler);
  }

  // Execute a single agent with full error handling and budget tracking
  async executeAgent(
    agentId: string,
    task: string
  ): Promise<AgentState> {
    const definition = this.registry.getDefinition(agentId);
    if (!definition) {
      throw new Error(`Agent not found: ${agentId}`);
    }

    // Circuit breaker check
    if (!this.circuitBreaker.canExecute(agentId)) {
      console.log(`  [${agentId}] Circuit breaker OPEN -- skipping`);

      if (definition.fallbackAgent) {
        console.log(`  [${agentId}] Falling back to ${definition.fallbackAgent}`);
        return this.executeAgent(definition.fallbackAgent, task);
      }

      const state: AgentState = {
        id: agentId,
        definition,
        status: "failed",
        messages: [],
        error: "Circuit breaker open",
        metrics: emptyMetrics(),
      };
      this.session.agents.set(agentId, state);
      return state;
    }

    // Budget check
    if (this.session.budget.totalSpent >= this.session.budget.maxCost) {
      this.eventBus.emit("budget.exceeded", {
        agentId,
        totalSpent: this.session.budget.totalSpent,
      });
      const state: AgentState = {
        id: agentId,
        definition,
        status: "budget_exceeded",
        messages: [],
        error: "Session budget exceeded",
        metrics: emptyMetrics(),
      };
      this.session.agents.set(agentId, state);
      return state;
    }

    const state: AgentState = {
      id: agentId,
      definition,
      status: "running",
      messages: [
        { role: "system", content: definition.systemPrompt },
        { role: "user", content: task },
      ],
      metrics: emptyMetrics(),
      startedAt: new Date(),
    };

    this.session.agents.set(agentId, state);
    this.eventBus.emit("agent.started", { agentId });

    let retries = 0;

    while (retries <= definition.retryPolicy.maxRetries) {
      try {
        await this.runAgentLoop(state);
        state.status = "completed";
        state.completedAt = new Date();
        state.metrics.duration =
          state.completedAt.getTime() - (state.startedAt?.getTime() ?? 0);

        this.circuitBreaker.recordSuccess(agentId);
        this.eventBus.emit("agent.completed", {
          agentId,
          cost: state.metrics.totalCost,
          tokens: state.metrics.totalTokens,
        });

        return state;
      } catch (error: any) {
        retries++;
        state.metrics.retries = retries;

        const isRetryable = definition.retryPolicy.retryableErrors.some((e) =>
          error.message?.includes(e)
        );

        if (!isRetryable || retries > definition.retryPolicy.maxRetries) {
          state.status = "failed";
          state.error = error.message;
          state.completedAt = new Date();

          this.circuitBreaker.recordFailure(agentId);
          this.eventBus.emit("agent.failed", {
            agentId,
            error: error.message,
            retries,
          });

          // Try fallback agent
          if (definition.fallbackAgent) {
            console.log(
              `  [${agentId}] Failing over to ${definition.fallbackAgent}`
            );
            return this.executeAgent(definition.fallbackAgent, task);
          }

          return state;
        }

        const backoff =
          definition.retryPolicy.backoffMs *
          Math.pow(definition.retryPolicy.backoffMultiplier, retries - 1);
        console.log(
          `  [${agentId}] Retry ${retries}/${definition.retryPolicy.maxRetries} in ${backoff}ms`
        );
        await sleep(backoff);
      }
    }

    return state;
  }

  private async runAgentLoop(state: AgentState): Promise<void> {
    const { definition } = state;

    for (let i = 0; i < definition.maxIterations; i++) {
      state.metrics.iterations++;

      // Budget check per iteration
      if (state.metrics.totalCost >= definition.budgetLimit) {
        state.error = `Agent budget limit reached ($${definition.budgetLimit})`;
        break;
      }

      const response = await openai.chat.completions.create({
        model: definition.model,
        messages: state.messages,
        tools: definition.tools.length > 0 ? definition.tools : undefined,
      });

      const choice = response.choices[0];
      const message = choice.message;

      // Track token usage
      const usage = response.usage;
      if (usage) {
        state.metrics.inputTokens += usage.prompt_tokens;
        state.metrics.outputTokens += usage.completion_tokens;
        state.metrics.totalTokens += usage.total_tokens;
      }

      // Calculate cost
      const cost = this.calculateCost(
        definition.model,
        usage?.prompt_tokens ?? 0,
        usage?.completion_tokens ?? 0
      );
      state.metrics.totalCost += cost;
      this.recordCost(definition.id, cost);

      state.messages.push(message);

      // Handle tool calls
      if (message.tool_calls && message.tool_calls.length > 0) {
        for (const toolCall of message.tool_calls) {
          state.metrics.toolCalls++;

          const handler = this.toolHandlers.get(toolCall.function.name);
          if (!handler) {
            state.messages.push({
              role: "tool",
              tool_call_id: toolCall.id,
              content: `Error: Unknown tool ${toolCall.function.name}`,
            });
            continue;
          }

          try {
            const args = JSON.parse(toolCall.function.arguments);
            const result = await handler(args);

            state.messages.push({
              role: "tool",
              tool_call_id: toolCall.id,
              content: result,
            });
          } catch (error: any) {
            state.messages.push({
              role: "tool",
              tool_call_id: toolCall.id,
              content: `Error executing tool: ${error.message}`,
            });
          }
        }
      }

      // Check if done
      if (choice.finish_reason === "stop") {
        state.result = message.content ?? "";
        return;
      }
    }
  }

  private calculateCost(
    model: string,
    inputTokens: number,
    outputTokens: number
  ): number {
    const costs: Record<string, { input: number; output: number }> = {
      "gpt-4o-mini": { input: 0.00015, output: 0.0006 },
      "gpt-4o": { input: 0.0025, output: 0.01 },
    };
    const c = costs[model] ?? costs["gpt-4o"];
    return (
      (inputTokens / 1000) * c.input + (outputTokens / 1000) * c.output
    );
  }

  private recordCost(agentId: string, cost: number): void {
    this.session.budget.totalSpent += cost;
    const agentSpend =
      (this.session.budget.agentSpending.get(agentId) ?? 0) + cost;
    this.session.budget.agentSpending.set(agentId, agentSpend);

    // Check warning threshold
    const percentUsed =
      this.session.budget.totalSpent / this.session.budget.maxCost;
    if (
      percentUsed >= this.session.budget.warningThreshold &&
      !this.session.budget.warningTriggered
    ) {
      this.session.budget.warningTriggered = true;
      this.eventBus.emit("budget.warning", { percentUsed });
    }
  }

  // Execute multiple agents in parallel
  async executeParallel(
    tasks: Array<{ agentId: string; task: string }>
  ): Promise<AgentState[]> {
    return Promise.all(
      tasks.map(({ agentId, task }) => this.executeAgent(agentId, task))
    );
  }

  // Execute agents as a pipeline (series)
  async executePipeline(
    agentIds: string[],
    initialTask: string
  ): Promise<AgentState[]> {
    const results: AgentState[] = [];
    let currentInput = initialTask;

    for (const agentId of agentIds) {
      const state = await this.executeAgent(agentId, currentInput);
      results.push(state);

      if (state.status !== "completed") {
        console.log(
          `  Pipeline stopped at ${agentId}: ${state.status}`
        );
        break;
      }

      currentInput = state.result ?? "";
    }

    return results;
  }

  // Get session summary
  getSummary(): Record<string, any> {
    const agents: Record<string, any> = {};
    for (const [id, state] of this.session.agents) {
      agents[id] = {
        status: state.status,
        tokens: state.metrics.totalTokens,
        cost: `$${state.metrics.totalCost.toFixed(4)}`,
        duration: `${state.metrics.duration}ms`,
        toolCalls: state.metrics.toolCalls,
        retries: state.metrics.retries,
      };
    }

    return {
      sessionId: this.session.sessionId,
      status: this.session.status,
      budget: {
        max: `$${this.session.budget.maxCost.toFixed(2)}`,
        spent: `$${this.session.budget.totalSpent.toFixed(4)}`,
        remaining: `$${(this.session.budget.maxCost - this.session.budget.totalSpent).toFixed(4)}`,
      },
      agents,
      eventCount: this.eventBus.getEvents().length,
    };
  }
}

// ============================================================
// Helpers
// ============================================================

function emptyMetrics(): AgentMetrics {
  return {
    totalTokens: 0,
    inputTokens: 0,
    outputTokens: 0,
    totalCost: 0,
    iterations: 0,
    toolCalls: 0,
    retries: 0,
    duration: 0,
  };
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

// ============================================================
// Main: Running the Production System
// ============================================================

async function main() {
  const orchestrator = new MultiAgentOrchestrator(
    `session_${Date.now()}`,
    "Build a comprehensive market analysis for an AI code review tool",
    2.0 // $2 budget
  );

  // Register agents
  const defaultRetry: RetryPolicy = {
    maxRetries: 2,
    backoffMs: 1000,
    backoffMultiplier: 2,
    retryableErrors: ["rate_limit", "timeout", "503"],
  };

  orchestrator.registerAgent({
    id: "researcher",
    name: "Research Agent",
    model: "gpt-4o-mini",
    systemPrompt: `You are a market research agent. Research the given topic using web_search.
Return structured findings as JSON.`,
    tools: [
      {
        type: "function",
        function: {
          name: "web_search",
          description: "Search the web for information",
          parameters: {
            type: "object",
            properties: {
              query: { type: "string", description: "Search query" },
            },
            required: ["query"],
          },
        },
      },
    ],
    maxIterations: 5,
    budgetLimit: 0.3,
    timeoutMs: 30000,
    retryPolicy: defaultRetry,
  });

  orchestrator.registerAgent({
    id: "analyst",
    name: "Analysis Agent",
    model: "gpt-4o",
    systemPrompt: `You are a data analyst. Analyze research data and produce insights.
Use analyze_data for quantitative analysis. Return structured analysis.`,
    tools: [
      {
        type: "function",
        function: {
          name: "analyze_data",
          description: "Analyze data and produce insights",
          parameters: {
            type: "object",
            properties: {
              data: { type: "string", description: "Data to analyze" },
              analysis_type: {
                type: "string",
                enum: ["trend", "comparison", "forecast"],
              },
            },
            required: ["data"],
          },
        },
      },
    ],
    maxIterations: 5,
    budgetLimit: 0.5,
    timeoutMs: 30000,
    retryPolicy: defaultRetry,
  });

  orchestrator.registerAgent({
    id: "writer",
    name: "Report Writer",
    model: "gpt-4o",
    systemPrompt: `You are a report writer. Take analysis data and produce a polished
executive report. Use save_artifact to save the final report.`,
    tools: [
      {
        type: "function",
        function: {
          name: "save_artifact",
          description: "Save an artifact (report, analysis, etc.)",
          parameters: {
            type: "object",
            properties: {
              name: { type: "string", description: "Artifact name" },
              type: {
                type: "string",
                enum: ["report", "analysis", "data"],
              },
              content: { type: "string", description: "Content to save" },
            },
            required: ["name", "type", "content"],
          },
        },
      },
    ],
    maxIterations: 5,
    budgetLimit: 0.5,
    timeoutMs: 30000,
    retryPolicy: defaultRetry,
  });

  console.log("=== PRODUCTION MULTI-AGENT SYSTEM ===\n");

  // Execute as pipeline: research -> analyze -> write
  const results = await orchestrator.executePipeline(
    ["researcher", "analyst", "writer"],
    "Analyze the market for AI-powered code review tools. Focus on competitors, market size, growth trends, and opportunities for a new entrant."
  );

  // Print summary
  console.log("\n=== SESSION SUMMARY ===");
  console.log(JSON.stringify(orchestrator.getSummary(), null, 2));

  // Print final output
  const finalAgent = results[results.length - 1];
  if (finalAgent.status === "completed") {
    console.log("\n=== FINAL REPORT ===");
    console.log(finalAgent.result);
  } else {
    console.log("\n=== PIPELINE FAILED ===");
    console.log(`Failed at: ${finalAgent.id}`);
    console.log(`Error: ${finalAgent.error}`);
  }
}

main().catch(console.error);
```

---

## 12. Projects

### Mini Project: Research + Writing Agent Pair

**Objective:** Build a two-agent system where a researcher gathers information and a writer
produces polished content, coordinated by a simple supervisor.

**Requirements:**
1. Researcher agent with web search capabilities (use Tavily or SerpAPI)
2. Writer agent that takes research and produces blog posts
3. Supervisor that coordinates the two agents
4. Basic error handling (retry on failure)
5. Token/cost tracking

**Steps:**
1. Set up the project with TypeScript and the OpenAI SDK
2. Implement the researcher agent with search tools
3. Implement the writer agent with formatting tools
4. Build the supervisor that orchestrates both
5. Add retry logic for API failures
6. Add cost tracking and reporting

**Expected output:** Given a topic, the system researches it and produces a blog post with
sources cited.

**Evaluation criteria:**
- Research quality: does the agent find relevant information?
- Writing quality: is the blog post well-structured and engaging?
- Error handling: what happens when the search API fails?
- Cost tracking: does the system report accurate costs?

---

### Medium Project: Content Creation Pipeline

**Objective:** Build a five-stage content pipeline: Research -> Outline -> Draft -> Edit ->
Publish.

**Requirements:**
1. Five specialized agents, each with focused system prompts
2. Quality gates between stages (if quality is below threshold, retry)
3. Different models for different stages (mini for research, full for writing)
4. Pipeline state management (can resume from where it stopped)
5. Cost budgets per stage and total
6. Detailed execution trace logging

**Steps:**
1. Design the pipeline stages with input/output schemas
2. Implement each stage as a standalone agent
3. Build quality gate functions for each stage boundary
4. Implement the pipeline runner with retry and resume logic
5. Add cost budgets with per-stage limits
6. Build a trace logger that records every decision and tool call
7. Test with multiple content types (blog post, report, email newsletter)

**Expected output:** A complete content pipeline that takes a topic and produces publish-ready
content with full execution trace.

**Evaluation criteria:**
- Pipeline reliability: does it handle stage failures gracefully?
- Quality gates: do they catch low-quality outputs?
- Cost control: does it stay within budget?
- Trace quality: can you debug an issue from the trace alone?

---

### Advanced Project: Startup Copilot

**Objective:** Build a hierarchical multi-agent system that simulates a startup team. A CEO
agent manages Product, Engineering, Marketing, and Sales department heads, each of whom
manages specialized workers.

**Requirements:**
1. Hierarchical agent structure (3 levels: CEO, department heads, workers)
2. At least 10 total agents across the hierarchy
3. Dynamic agent spawning (the CEO can spin up new workers as needed)
4. Shared state store for cross-department coordination
5. Event-driven communication for async updates
6. Cost budgets per department with rollup to total
7. Circuit breaker for failing agents
8. Comprehensive observability (traces, metrics, cost dashboard)
9. Graceful degradation (if a department is over budget, skip it)

**Steps:**
1. Design the agent hierarchy and communication patterns
2. Implement the agent registry with template-based spawning
3. Build the event bus for cross-department communication
4. Implement the shared state store
5. Build the CEO agent with department-level delegation
6. Build each department head with worker-level delegation
7. Implement all worker agents with specialized tools
8. Add circuit breakers and fallback agents
9. Build the cost budget system with department-level allocation
10. Add tracing and metrics collection
11. Build a dashboard view of system state
12. Test with complex tasks that span all departments

**Example tasks to test:**
- "Plan the launch of a new AI-powered code review SaaS product"
- "Respond to a competitor who just launched a similar product at half our price"
- "Prepare for a Series A fundraise: deck, metrics, and talking points"

**Evaluation criteria:**
- Does the hierarchy delegate effectively?
- Does the system handle partial failures?
- Is the cost within budget?
- Can you trace a bad output back to the agent that caused it?
- Does dynamic agent spawning work correctly?

---

## 13. Interview Questions

### Question 1: When would you choose multi-agent over single-agent?

**Answer:** Choose multi-agent when the task requires expertise in multiple domains (research,
analysis, writing), when your tool count exceeds 10-15, when sub-tasks can run in parallel,
when you need different models for cost optimization, or when you need fault isolation.
Choose single-agent when the task is simple (1-3 steps), latency is critical, budget is
tight, or every step requires full context from all previous steps.

---

### Question 2: Explain the supervisor pattern and its limitations.

**Answer:** The supervisor pattern uses one orchestrator agent that receives user requests,
delegates to specialized worker agents, collects their results, and synthesizes a final
response. Workers never communicate directly -- all communication flows through the
supervisor. Like an Express router dispatching to controllers.

Limitations: The supervisor is a single point of failure. Its context window fills up as it
manages more workers. All communication adds latency through the supervisor hop. As you add
workers, the supervisor's system prompt grows, degrading routing accuracy. For systems with
15+ workers, hierarchical agents solve these problems by adding mid-level supervisors.

---

### Question 3: How do you prevent cost explosion in multi-agent systems?

**Answer:** Four strategies:

1. **Per-agent budgets:** Each agent has a maximum cost. When exceeded, the agent stops and
   returns its best partial result.
2. **Session budgets:** Total budget for the entire request. When a percentage threshold is
   hit (e.g., 80%), switch all agents to cheaper models.
3. **Model tiering:** Use cheap models (GPT-4o-mini, Claude Haiku) for simple tasks like
   search and extraction. Use expensive models only for high-stakes reasoning.
4. **Agent call limits:** Cap the number of agents a supervisor can invoke per request.
   This prevents recursive agent spawning from spiraling.

---

### Question 4: Compare message passing, shared state, and event-driven communication.

**Answer:** Message passing is direct agent-to-agent communication, like HTTP between
microservices. Simple but tightly coupled -- agents must know about each other.

Shared state uses a central store that all agents read/write. Agents are decoupled but
need conflict resolution for concurrent updates. Like using Redis between microservices.

Event-driven uses pub/sub -- agents emit events and subscribe to events they care about.
Very decoupled and extensible but harder to trace and debug. Like RabbitMQ or Kafka.

Choose message passing for 2-3 agent systems, shared state for data-centric coordination,
and event-driven for large evolving systems where you want to add agents without modifying
existing ones.

---

### Question 5: What is the blackboard pattern and when would you use it?

**Answer:** The blackboard pattern uses a shared workspace where agents post partial
solutions to a problem. Any agent can read the blackboard, work on a piece, and post back.
A controller decides when the problem is solved.

Use it when the solution emerges from multiple perspectives, when you cannot predict which
agents need to contribute or in what order, and when agents may need to iterate on each
other's contributions. Example: competitive analysis where a researcher finds competitors,
an analyst compares pricing, the researcher finds more competitors, the analyst updates
comparisons, and a writer synthesizes -- all contributing to the same evolving document.

---

### Question 6: How do you debug a failing multi-agent system?

**Answer:** You need comprehensive tracing. Every agent call should log: the agent ID, input,
output, tokens used, cost, duration, tool calls made, and any errors. The session-level trace
should show the full execution tree -- which agents ran, in what order, what they produced.

Practical steps:
1. Build structured logging from day one -- do not retrofit it
2. Give each session a unique ID that propagates to all agent calls
3. Log intermediate outputs, not just final results
4. Use a trace viewer that shows the execution tree (like Jaeger for microservices)
5. Add assertions on intermediate outputs to catch problems early
6. In development, log full message histories. In production, log summaries.

---

### Question 7: Explain agent handoffs and context packaging strategies.

**Answer:** Agent handoffs transfer control and context from one agent to another. The key
challenge is context packaging -- deciding what to pass to the receiving agent.

Three strategies:
- **Minimal context:** Just the entity IDs and intent. Fast and cheap, but the receiving
  agent may lack critical information.
- **Summary context:** A natural language summary of the conversation plus key entities.
  Balanced approach. Most common in production.
- **Full context:** Complete conversation history and all tool results. Comprehensive but
  expensive and may exceed context windows.

In practice, use summary context with the ability to fetch full history on demand. This is
the same pattern as microservices passing correlation IDs with the ability to look up full
request traces.

---

### Question 8: What is the swarm pattern and how does it differ from supervisor?

**Answer:** The swarm pattern uses many identical simple agents that pull from a task queue
and work independently. No central coordinator, no agent-to-agent communication. Results are
aggregated at the end.

Versus supervisor: the supervisor makes routing decisions and coordinates. Swarm agents do
not need coordination because their tasks are independent. Supervisor is for tasks that need
different specialists. Swarm is for tasks that are embarrassingly parallel -- like processing
10000 documents or crawling 1000 URLs.

Key tradeoff: swarm gives maximum parallelism but only works for decomposable, independent
tasks. Supervisor handles complex dependencies but bottlenecks at the coordinator.

---

### Question 9: How do you handle partial failures in multi-agent pipelines?

**Answer:** Five strategies:

1. **Retry with backoff:** Retry the failed stage with exponential backoff. Works for
   transient errors (rate limits, timeouts).
2. **Fallback agents:** If the primary agent fails, route to a backup agent (possibly using
   a different model or simplified prompt).
3. **Skip and continue:** Skip the failed stage and continue with the best available data.
   Works when stages are optional (e.g., skip visualization if the chart agent fails).
4. **Graceful degradation:** Return a partial result with a note about what is missing.
   "Here is the analysis, but visualizations are temporarily unavailable."
5. **Circuit breaker:** After N failures, stop trying that agent and use fallbacks. Prevents
   wasting budget on a consistently failing agent.

---

### Question 10: Compare the debate pattern with single-agent chain-of-thought.

**Answer:** Chain-of-thought has one agent reason through a problem step by step. The debate
pattern has multiple agents argue opposing positions, with a judge synthesizing.

Debate produces higher quality reasoning for decisions and recommendations because agents are
forced to address counterarguments. A single agent doing chain-of-thought tends to confirm
its initial instinct. Two agents debating surface edge cases and trade-offs that a single
agent misses.

Tradeoff: debate costs 5-10x more (multiple agents, multiple rounds) and takes 3-5x longer.
Use debate for high-stakes decisions where quality matters more than speed/cost. Use
chain-of-thought for routine tasks where good-enough reasoning is sufficient.

---

### Question 11: How would you version and deploy agents independently?

**Answer:** Treat each agent like a microservice:

1. **Version the system prompt:** Store prompts in version control with semantic versioning.
   Each prompt change gets a new version.
2. **A/B test agents:** Run two versions of the same agent in parallel, route a percentage
   of traffic to each, measure quality metrics.
3. **Independent deployment:** Each agent can be updated without redeploying others. The
   supervisor routes by agent ID, which maps to the current version.
4. **Rollback capability:** If a new agent version performs worse, rollback to the previous
   version. This requires keeping previous prompt versions available.
5. **Compatibility contracts:** Define the input/output schema for each agent. As long as
   the schema is satisfied, agents can be updated independently.

---

### Question 12: Design a multi-agent system for a code review platform.

**Answer:** Architecture:

- **Triage Agent** (GPT-4o-mini): Analyzes the diff, classifies change type (feature, bugfix,
  refactor), determines which specialist agents to invoke.
- **Security Agent** (GPT-4o): Scans for SQL injection, XSS, SSRF, secrets in code,
  authentication bypasses. Has tools to check dependency CVEs.
- **Performance Agent** (GPT-4o): Identifies N+1 queries, missing indexes, memory leaks,
  inefficient algorithms, unnecessary re-renders.
- **Style Agent** (GPT-4o-mini): Checks coding style, naming conventions, documentation
  quality, test coverage.
- **Logic Agent** (GPT-4o): Analyzes business logic correctness, edge cases, error handling,
  race conditions.
- **Synthesis Agent** (GPT-4o): Combines all review findings into a coherent review with
  severity ratings and actionable suggestions.

Communication: Supervisor pattern. Triage agent routes to specialists in parallel. Synthesis
agent combines results. Total cost per review: $0.05-0.15 depending on diff size.

---

### Question 13: What are the tradeoffs between framework-based and custom multi-agent systems?

**Answer:**

**Frameworks (LangGraph, CrewAI, AutoGen):**
- Pros: Faster development, community patterns, built-in coordination primitives, less
  boilerplate
- Cons: Abstraction mismatch (the framework's model may not fit your problem), framework
  lock-in, debugging through framework layers, performance overhead, dependency risk

**Custom:**
- Pros: Full control over coordination, debugging, and optimization. No unnecessary
  abstractions. Can optimize for your specific use case.
- Cons: More development time, must build coordination primitives from scratch, no community
  patterns to lean on.

**Recommendation:** Start custom for production systems where you need full control and
observability. Use frameworks for prototyping and exploration. The coordinator loop is 100-200
lines of code -- the framework overhead is rarely worth the abstraction cost for production.

---

## 14. Common Mistakes

### Mistake 1: Building Multi-Agent When Single-Agent Suffices

**The mistake:** Developers reach for multi-agent because it sounds sophisticated, not because
the problem requires it. A simple Q&A agent with 5 tools does not need a supervisor, two
workers, and an aggregator.

**Why it happens:** Multi-agent is intellectually appealing. Architecture discussions are more
fun than prompt engineering. It feels like "real engineering."

**The fix:** Start with a single agent. Only add agents when you hit concrete limits: context
window saturation, tool count over 10-15, or tasks that naturally decompose into independent
parallel work. Multi-agent is a scaling solution, not a starting point.

---

### Mistake 2: Not Defining Clear Agent Boundaries

**The mistake:** Creating agents with overlapping responsibilities. The "research agent" also
does some analysis. The "analysis agent" also does some writing. When responsibilities
overlap, agents produce conflicting outputs and the supervisor cannot reconcile them.

**Why it happens:** In web dev terms, this is the same mistake as having two microservices
that both own the same database table. Responsibility boundaries were not clearly drawn.

**The fix:** Each agent should have a single clear responsibility described in one sentence.
If you cannot describe an agent's job in one sentence, it is doing too much. Test boundary
clarity by asking: "If I removed this agent, would any other agent's job change?" If yes,
the responsibilities overlap.

---

### Mistake 3: Passing Too Much Context Between Agents

**The mistake:** Sending the entire conversation history, all tool results, and full reasoning
traces to every agent. This wastes tokens, fills context windows, and confuses agents with
irrelevant information.

**Why it happens:** Fear of information loss. Developers worry that the receiving agent will
miss something important, so they pass everything "just in case."

**The fix:** Pass structured summaries, not raw histories. Each agent should receive only the
information it needs for its specific task. Design explicit context schemas for each handoff
point. In web dev terms: your API endpoints do not return the entire database -- they return
the specific data the client needs.

---

### Mistake 4: No Cost Controls

**The mistake:** Deploying a multi-agent system without per-agent or per-session cost limits.
A recursive supervisor spawns workers, which spawn more workers, burning through API credits.

**Why it happens:** In development, costs are invisible (small volumes). In production with
real users, a single runaway session can cost hundreds of dollars.

**The fix:** Implement cost budgets at three levels:
1. Per-agent: maximum cost for a single agent execution
2. Per-session: maximum cost for the entire user request
3. System-level: maximum daily/monthly spend with circuit breakers

---

### Mistake 5: Ignoring Agent Communication Overhead

**The mistake:** Treating agent-to-agent communication as free. Each message between agents is
an LLM call. A supervisor that checks in with 5 workers twice each has made 10 additional LLM
calls just for coordination.

**Why it happens:** The mental model of "agents talking to each other" feels lightweight. But
each "conversation turn" is a full LLM inference.

**The fix:** Minimize coordination calls. Use batch delegation (send all tasks at once) rather
than sequential delegation. Use structured output schemas so agents produce parseable results
without follow-up clarification calls. Design agents to be self-sufficient -- they should
produce complete outputs without needing back-and-forth.

---

### Mistake 6: No Observability from Day One

**The mistake:** Building the multi-agent system first, then trying to add logging and tracing
after deployment. By then, the system is too complex to instrument retroactively.

**Why it happens:** Observability feels like overhead during development. "We will add logging
later" is the most common lie in software engineering.

**The fix:** Build tracing into the core execution loop from the start. Every agent call
should log: agent ID, input summary, output summary, tokens, cost, duration, errors. Every
session should have a unique ID that propagates to all agent calls. This is the same
discipline as structured logging in microservices -- it costs 30 minutes upfront and saves
weeks of debugging later.

---

### Mistake 7: Synchronous-Only Agent Execution

**The mistake:** Running all agents sequentially when some could run in parallel. A supervisor
that calls a researcher, waits for it to finish, then calls an analyst, waits, then calls a
writer -- when the researcher and analyst could have run simultaneously.

**Why it happens:** Sequential is simpler to implement and reason about. Parallel execution
requires handling concurrent results and potential conflicts.

**The fix:** Identify which agent tasks are independent (no dependency between them) and run
those in parallel with `Promise.all`. Only sequence agents that depend on each other's
output. This is the same optimization you make with concurrent API calls in Express handlers.

---

## 15. Production Considerations

### Cost Control Across Agents

Multi-agent systems multiply costs. A single agent makes 2-5 LLM calls per request. A
supervisor with 3 workers makes 8-15 calls. A hierarchical system with sub-supervisors
can make 20-50 calls. At scale, this gets expensive fast.

**Cost control strategies:**

1. **Model tiering:** Use the cheapest model that works for each agent's task.
   - Research/extraction: GPT-4o-mini, Claude Haiku ($0.001-0.005 per call)
   - Analysis/reasoning: GPT-4o, Claude Sonnet ($0.01-0.05 per call)
   - Critical synthesis: GPT-4 Turbo, Claude Opus ($0.05-0.15 per call)

2. **Caching:** Cache agent outputs for identical or similar inputs. If a user asks about the
   same topic twice, reuse the research agent's output. Use semantic similarity for cache
   matching.

3. **Early termination:** If the supervisor determines that the answer is simple, skip
   unnecessary workers. Not every request needs all agents.

4. **Budget-aware model selection:** When the budget is 80% spent, switch remaining agents
   to cheaper models. Better to get a complete answer from a cheaper model than an incomplete
   answer from an expensive one.

### Debugging Multi-Agent Flows

Debugging multi-agent systems is like debugging distributed microservices. You need:

1. **Distributed tracing:** Each session gets a trace ID. Every agent call includes the trace
   ID. You can reconstruct the full execution tree from the trace.

2. **Intermediate output inspection:** Store every agent's output, not just the final result.
   When a user reports a bad output, you need to see which agent produced the bad intermediate
   result that propagated.

3. **Replay capability:** Store enough state to replay a session. When debugging, you want to
   re-run the same inputs through the same agents and see if the bug reproduces.

4. **Agent-level metrics:** Track per-agent success rates, average quality scores, cost per
   call, and error rates. An agent with a 70% success rate needs prompt improvement.

### State Consistency

When multiple agents update shared state concurrently, you need consistency guarantees:

1. **Optimistic locking:** Each state update includes a version number. If two agents try to
   update simultaneously, the second one gets a version conflict and retries.

2. **Event sourcing:** Instead of updating state directly, agents emit events. The state is
   reconstructed from the event stream. This gives you a complete audit trail.

3. **Agent-scoped state:** Each agent only writes to its own section of the state. A merge
   function combines agent outputs. This eliminates write conflicts.

### Agent Versioning

In production, you will iterate on agent prompts and tool sets. You need:

1. **Prompt version control:** Every system prompt change gets a version. A/B test new
   versions before full rollout.

2. **Backward compatibility:** When updating an agent's output schema, ensure the downstream
   agents can handle both old and new formats during the transition.

3. **Gradual rollout:** Route 5% of traffic to the new agent version, monitor quality
   metrics, then gradually increase. This is canary deployment for AI.

4. **Rollback:** If a new version performs worse, rollback instantly. Keep the previous
   version's prompt and configuration available.

### Scaling Considerations

```
+-------------------------------------------------------------+
|             SCALING MULTI-AGENT SYSTEMS                       |
|                                                              |
|  User Volume      Architecture Impact                        |
|  ============     ======================================     |
|  < 100/day        Single process, synchronous execution      |
|  100-1000/day     Queue-based, async agent execution         |
|  1000-10000/day   Worker pools, connection pooling, caching  |
|  10000+/day       Distributed execution, auto-scaling,       |
|                   result caching, model load balancing        |
+-------------------------------------------------------------+
```

---

## 16. Further Reading

### Frameworks and SDKs
- **OpenAI Agents SDK** -- First-party multi-agent framework with handoffs and guardrails
- **LangGraph** -- Graph-based agent orchestration from the LangChain team
- **CrewAI** -- Role-based multi-agent framework focused on agent collaboration
- **AutoGen (Microsoft)** -- Multi-agent conversational framework
- **OpenAI Swarm** -- Lightweight multi-agent framework (experimental)

### Papers
- "Communicative Agents for Software Development" (ChatDev, 2023) -- multi-agent coding
- "AutoGen: Enabling Next-Gen LLM Applications" (Microsoft, 2023) -- multi-agent conversations
- "AgentVerse: Facilitating Multi-Agent Collaboration" (2023) -- collaborative agent research
- "MetaGPT: Meta Programming for A Multi-Agent Collaborative Framework" (2023)

### Production Examples
- **Devin** -- Multi-agent AI software engineer
- **GitHub Copilot Workspace** -- Multi-agent code generation
- **ChatGPT Deep Research** -- Multi-agent research system
- **Cursor** -- Multi-agent code editing with planning and execution agents

### Node.js/TypeScript Resources
- OpenAI Node.js SDK documentation -- tool calling, structured outputs
- Anthropic TypeScript SDK -- multi-turn conversations with tool use
- Vercel AI SDK -- streaming multi-agent responses
- LangChain.js -- JavaScript agent framework

---

## Summary

Multi-agent systems are the microservices of AI. They solve the same problems --
specialization, scalability, fault tolerance, independent deployment -- using the same
patterns you already know from web development. The supervisor is your API gateway. The
pipeline is your middleware chain. The event bus is your message queue. Agent handoffs are
your service-to-service API calls.

The key decisions are:
1. **When to go multi-agent:** Only when single-agent hits concrete limits
2. **Which topology:** Supervisor for most cases, hierarchical for large systems, pipeline
   for sequential tasks, debate for high-stakes decisions
3. **How agents communicate:** Message passing for simple systems, event-driven for complex
   ones, handoffs for conversational flows
4. **How to control costs:** Budget per agent, per session, and per system. Model tiering.
   Caching. Early termination.
5. **How to observe and debug:** Distributed tracing, intermediate output logging, replay
   capability, per-agent metrics.

Start simple. One supervisor, two workers. Get that working reliably in production with full
observability. Then scale the architecture as complexity demands. The patterns in this module
give you the tools to handle whatever scale you reach.

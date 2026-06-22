# Module 10 -- Agent Frameworks

> **Student:** Nikhil (MERN Stack Developer, 5+ years experience)
> **Prerequisites:** Module 1-9 (AI Foundations, LLMs, Prompt Engineering, RAG, Tools, Memory, Agent Architectures, Multi-Agent Systems, MCP)
> **Duration:** ~70 hours of study + projects
> **Goal:** Master every major agent framework in the 2026 ecosystem. Understand what each framework does, how it works internally, when to use it, when to avoid it, and how to migrate between them. Make the right framework decision for any project from day one.

---

## Why This Module Changes Everything

You now know how to build agents from scratch. You understand ReAct loops, multi-agent
coordination, RAG pipelines, tool calling, memory, and MCP. You can wire all of that together
with raw TypeScript and API calls. So why do frameworks exist?

Here is the reality:

- Building production agents from scratch means solving the same problems every team before
  you has already solved. State management, checkpointing, streaming, error recovery,
  human-in-the-loop, observability, retries, rate limiting -- every production agent needs
  these. Writing them from scratch every time is like writing your own HTTP server instead
  of using Express.
- Frameworks encode best practices. LangGraph encodes the graph-based orchestration pattern
  you learned in Module 7. CrewAI encodes the multi-agent coordination you learned in Module
  8. LlamaIndex encodes the RAG pipeline you learned in Module 4. These are not black boxes --
  they are implementations of patterns you already understand.
- But frameworks also carry costs. Abstraction layers hide what is happening. Version churn
  breaks your code. Vendor lock-in limits your options. Over-engineering simple problems with
  complex frameworks wastes time and money. The wrong framework choice can set a project back
  months.

**The web dev analogy that makes this click:** Think about the JavaScript framework landscape
you already navigated. React, Angular, Vue, Svelte, Next.js, Remix, Astro -- each solves the
same fundamental problem (building UIs) with different philosophies, tradeoffs, and ecosystems.
You would never use Angular for a static landing page or vanilla JavaScript for a complex
dashboard. The right choice depends on team size, project scope, performance requirements, and
ecosystem needs. Agent frameworks are exactly the same. LangGraph is the Next.js of agents --
opinionated, powerful, production-ready. CrewAI is the Create React App -- fast to start,
harder to customize. OpenAI Agents SDK is like Remix -- clean, focused, tied to its platform.
This module gives you the judgment to pick correctly every time.

By mid-2026, the framework landscape has matured significantly:
- LangGraph has emerged as the production standard with 40M+ monthly downloads
- CrewAI dominates rapid prototyping with 25M+ GitHub stars
- OpenAI Agents SDK replaced the Assistants API as OpenAI's official agent framework
- PydanticAI brought type safety to agent development
- Mastra emerged as the TypeScript-native choice for JS/TS developers
- AutoGen (now AG2) continues to lead in research-oriented multi-agent systems
- LlamaIndex remains the gold standard for RAG-first agent design
- LangChain evolved from the default choice to the utility layer underneath LangGraph

This module is structured as a deep comparison. For each framework, you will learn what it is,
how it works, what it is good at, what it is bad at, and when to use it. Then you will build
the same agent across multiple frameworks to feel the differences firsthand. By the end, you
will make framework decisions the way you make web framework decisions -- with confidence,
nuance, and practical experience.

---

## Table of Contents

1. [The Framework Landscape](#1-the-framework-landscape)
2. [LangChain](#2-langchain)
3. [LangGraph](#3-langgraph)
4. [LlamaIndex](#4-llamaindex)
5. [CrewAI](#5-crewai)
6. [AutoGen (AG2)](#6-autogen-ag2)
7. [OpenAI Agents SDK](#7-openai-agents-sdk)
8. [PydanticAI](#8-pydanticai)
9. [Mastra](#9-mastra)
10. [Framework Selection Guide](#10-framework-selection-guide)
11. [Comparison Table](#11-comparison-table)
12. [Code Examples](#12-code-examples)
13. [Projects](#13-projects)
14. [Interview Questions](#14-interview-questions)
15. [Common Mistakes](#15-common-mistakes)
16. [Production Considerations](#16-production-considerations)
17. [Further Reading](#17-further-reading)

---

## 1. The Framework Landscape

### Why Frameworks Exist

Agent frameworks exist for the same reason web frameworks exist: the gap between "I can build
this" and "I can build this reliably, quickly, and maintainably" is enormous. You can build a
REST API with raw Node.js `http.createServer`. You can also build it with Express. Both work.
One takes ten times longer and produces something ten times harder to maintain.

Agent frameworks solve recurring problems:

```
PROBLEMS EVERY PRODUCTION AGENT FACES

+-------------------+----------------------------------------+
| Problem           | What you build from scratch            |
+-------------------+----------------------------------------+
| State management  | Custom state store, serialization,     |
|                   | hydration, conflict resolution         |
+-------------------+----------------------------------------+
| Checkpointing     | Custom snapshot logic, resume from     |
|                   | failure, replay support                |
+-------------------+----------------------------------------+
| Streaming         | Token-by-token delivery, backpressure, |
|                   | client disconnect handling             |
+-------------------+----------------------------------------+
| Error recovery    | Retry logic, fallback chains, graceful |
|                   | degradation, dead letter queues        |
+-------------------+----------------------------------------+
| Human-in-the-loop | Pause execution, present options,      |
|                   | resume with input, timeout handling    |
+-------------------+----------------------------------------+
| Observability     | Tracing, logging, cost tracking, span  |
|                   | correlation, dashboard integration     |
+-------------------+----------------------------------------+
| Multi-model       | Provider abstraction, fallback models, |
|                   | model-specific parameter mapping       |
+-------------------+----------------------------------------+
| Testing           | Mock LLM responses, deterministic      |
|                   | replay, integration test harnesses     |
+-------------------+----------------------------------------+
```

A framework gives you all of this out of the box. The question is never "should I use a
framework?" -- it is "which framework fits my problem?"

### Build vs. Buy: The Decision

Before evaluating specific frameworks, answer this question: should you use a framework at all?

**When to go frameworkless:**
- Simple single-turn agents (chatbots with a few tools)
- Highly custom orchestration that no framework supports
- Performance-critical systems where framework overhead matters
- Learning -- build from scratch first, then use frameworks
- When your team already has production agent infrastructure

**When to use a framework:**
- Multi-step agents with complex state management
- Production systems that need checkpointing and recovery
- Teams that need to ship quickly and iterate
- Projects that need observability, streaming, or human-in-the-loop
- When the framework's patterns match your problem

**The Express analogy:** You would not use Express for a one-line health check endpoint. You
would not avoid Express for a 50-endpoint REST API. The decision is about complexity, team
size, and maintenance burden. Same with agent frameworks.

### Framework Evaluation Criteria

When evaluating any framework, score it on these dimensions:

```
FRAMEWORK EVALUATION MATRIX

1. Learning Curve        How long from install to production?
2. Abstraction Level     How much does it hide? Too much = debugging hell.
3. Flexibility           Can you escape the framework when needed?
4. Production Readiness  Checkpointing, streaming, error recovery, scaling?
5. Multi-Agent Support   Built-in patterns for agent coordination?
6. RAG Integration       How well does it handle retrieval-augmented generation?
7. MCP Support           Does it support Model Context Protocol natively?
8. Observability         Tracing, logging, cost tracking built in?
9. Community/Ecosystem   Documentation, examples, third-party integrations?
10. Vendor Lock-in       How tied are you to one LLM provider?
```

Keep these criteria in mind as we examine each framework. No framework scores 10/10 on
everything. The best framework is the one that scores highest on the dimensions that matter
most for your specific project.

---

## 2. LangChain

### What It Is

LangChain is the oldest and most widely known agent framework. Launched in late 2022, it was
the first framework most developers encountered when building LLM applications. It provides
a modular set of components -- models, prompts, chains, agents, memory, retrievers -- that
you compose into LLM-powered applications.

### Philosophy

LangChain's core philosophy is composability through abstraction. Every component implements
a standard interface (the Runnable interface in LCEL -- LangChain Expression Language), and
components can be chained together like Unix pipes. Input flows in, gets transformed at each
step, output flows out.

```
LANGCHAIN ARCHITECTURE

+----------------------------------------------------------+
|                    LangChain Ecosystem                    |
|                                                          |
|  +-------------------+  +-------------------+            |
|  |   LangChain Core  |  |  LangChain        |            |
|  |                   |  |  Community         |            |
|  |  - LCEL           |  |                   |            |
|  |  - Runnables      |  |  - 700+ integr.   |            |
|  |  - Prompt Templ.  |  |  - Vector stores  |            |
|  |  - Output Parsers |  |  - Embeddings     |            |
|  |  - Chat Models    |  |  - Document ldrs  |            |
|  +--------+----------+  +--------+----------+            |
|           |                       |                       |
|           v                       v                       |
|  +-------------------------------------------+           |
|  |           LCEL (Expression Language)       |           |
|  |                                            |           |
|  |   prompt | model | parser                  |           |
|  |                                            |           |
|  |   Input --> Transform --> Transform --> Out |           |
|  +-------------------------------------------+           |
|                         |                                 |
|                         v                                 |
|  +-------------------------------------------+           |
|  |              LangGraph                     |           |
|  |    (Complex orchestration layer)           |           |
|  +-------------------------------------------+           |
|                         |                                 |
|                         v                                 |
|  +-------------------------------------------+           |
|  |            LangSmith                       |           |
|  |    (Observability and evaluation)          |           |
|  +-------------------------------------------+           |
+----------------------------------------------------------+
```

### How LCEL Works

LCEL (LangChain Expression Language) is LangChain's pipe-based composition system. If you
know Unix pipes or RxJS, you already understand the mental model:

```
// Conceptual LCEL chain (pseudocode)
const chain = prompt | model | outputParser;

// Is equivalent to:
// 1. Format the prompt template with input variables
// 2. Send the formatted prompt to the model
// 3. Parse the model's output into structured data

// Each component implements the Runnable interface:
// - invoke(input): Run synchronously
// - stream(input): Stream output tokens
// - batch(inputs): Process multiple inputs
// - pipe(next): Chain to next component
```

### Strengths

1. **Massive ecosystem.** 700+ integrations. If a tool, vector store, or model exists,
   LangChain probably has a connector. This is like npm for AI -- you rarely need to build
   an integration from scratch.

2. **Excellent documentation.** Thousands of examples, tutorials, cookbooks, and community
   guides. The most documented framework in the ecosystem.

3. **Provider abstraction.** Switch between OpenAI, Anthropic, Google, local models, and
   dozens of others by changing one line. No vendor lock-in at the model layer.

4. **LCEL composability.** Chain components together with a clean pipe syntax. Streaming,
   batching, and async come free with the Runnable interface.

5. **Community size.** The largest community of any agent framework. Stack Overflow answers,
   Discord help, blog posts -- problems have usually been solved before.

### Weaknesses

1. **Over-abstraction.** LangChain wraps everything in abstractions. A simple API call goes
   through multiple layers: ChatModel -> BaseChatModel -> Runnable -> RunnableSequence. When
   something breaks, you are debugging through five layers of abstraction instead of reading
   a single API call. This is the most common criticism.

2. **Rapid API churn.** LangChain has gone through multiple major rewrites. Code from six
   months ago often does not work today. The migration from chains to LCEL to LangGraph broke
   countless projects. This is like the Angular 1 to Angular 2 transition -- painful and
   trust-eroding.

3. **Performance overhead.** Every abstraction layer adds latency. For simple use cases,
   LangChain adds measurable overhead compared to direct API calls. In latency-sensitive
   applications, this matters.

4. **Complexity for simple tasks.** Using LangChain for a simple chatbot is like using
   Kubernetes for a single-container app. The boilerplate exceeds the business logic.

5. **Agent system is legacy.** LangChain's built-in agent system (AgentExecutor) is
   effectively deprecated in favor of LangGraph. The framework itself recommends against using
   its own agent abstraction for anything complex.

### When to Use LangChain

- You need a quick prototype that integrates many different services
- You want provider-agnostic model access (switch models without code changes)
- You are building a simple chain (prompt -> model -> parser) without complex orchestration
- You need a specific integration that only LangChain has
- Your team already knows LangChain and has existing LangChain code

### When NOT to Use LangChain

- You are building complex agents (use LangGraph instead)
- You need maximum performance and minimal latency
- You want to understand exactly what your code does (abstractions hide too much)
- You are building a simple single-model application (direct API calls are cleaner)
- You are starting a new project from scratch (LangGraph is the better starting point)

---

## 3. LangGraph

### What It Is

LangGraph is a graph-based agent orchestration framework built on top of LangChain. It models
agent workflows as directed graphs where nodes are computation steps and edges are transitions
between them. Released in early 2024, it has become the de facto standard for production agent
development by mid-2026.

### Philosophy

LangGraph's philosophy is explicit control flow. Instead of hiding the agent loop behind an
abstraction (like LangChain's AgentExecutor), LangGraph makes you define exactly how your
agent moves between states. Every decision point is a node. Every transition is an edge. The
entire flow is visible as a graph.

This is the same philosophy behind state machines and workflow engines. If you have used XState
for frontend state management or a workflow engine like Temporal, you already think in graphs.

### Architecture

```
LANGGRAPH STATE GRAPH

                    +------------------+
                    |   START          |
                    +--------+---------+
                             |
                             v
                    +--------+---------+
                    |   Agent Node     |
                    |                  |
                    |  - Receives state|
                    |  - Calls LLM     |
                    |  - Decides next  |
                    +--------+---------+
                             |
                    +--------+---------+
                    |  Conditional     |
                    |  Edge            |
                    |                  |
                    |  if tool_calls:  |
                    |    -> tools      |
                    |  else:           |
                    |    -> end        |
                    +---+----------+---+
                        |          |
              +---------+          +---------+
              |                              |
              v                              v
    +---------+---------+          +---------+---------+
    |   Tool Node       |          |   END             |
    |                   |          +-------------------+
    |  - Execute tools  |
    |  - Return results |
    |  - Update state   |
    +---------+---------+
              |
              |  (loops back)
              +-----------------------------> Agent Node
```

The key concepts:

1. **State.** A typed object that flows through the graph. Every node reads from state and
   writes to state. State is the single source of truth for the entire agent execution.

2. **Nodes.** Functions that take state as input and return state updates. A node might call
   an LLM, execute a tool, transform data, or make a routing decision. Nodes are where
   computation happens.

3. **Edges.** Connections between nodes that define control flow. Edges can be unconditional
   (always go from A to B) or conditional (go to B if X, go to C if Y). Conditional edges
   are how you implement decision logic.

4. **Checkpointing.** LangGraph can save the complete state at every step. If the agent
   crashes, it resumes from the last checkpoint. If a human needs to approve something, the
   agent pauses, saves state, and resumes when approval arrives. This is the killer feature
   for production.

5. **Human-in-the-loop.** Built-in support for pausing execution, presenting options to a
   human, and resuming with their input. This is implemented through the interrupt mechanism
   and checkpointing.

### Why LangGraph is THE Production Choice

LangGraph dominates production for the same reason Express dominates Node.js servers -- it
hits the sweet spot between control and convenience:

- **Explicit is better than implicit.** You can see the entire agent flow as a graph. No
  hidden magic. When something goes wrong, you trace through nodes and edges, not abstraction
  layers.

- **Checkpointing enables real-world agents.** Production agents must handle failures,
  timeouts, and human approval. Without checkpointing, a failure at step 47 means restarting
  from step 1. LangGraph resumes from step 46.

- **Streaming is first-class.** Stream individual tokens, tool calls, state updates, or
  custom events. The frontend gets real-time updates about what the agent is doing.

- **LangSmith integration.** Every node execution, LLM call, and state transition is
  automatically traced. You get production observability without writing a single line of
  instrumentation code.

- **Subgraphs enable multi-agent.** A node in one graph can contain an entire other graph.
  This is how you compose multi-agent systems -- each agent is a subgraph within a
  supervisor graph.

### Strengths

1. **Production-ready.** Checkpointing, streaming, error recovery, human-in-the-loop, and
   observability are built in. No other framework matches this combination.

2. **Visual debuggability.** The graph structure makes it trivial to visualize and debug
   agent flows. LangSmith renders the actual execution path through the graph.

3. **Flexible orchestration.** Any agent architecture from Module 7 (ReAct, plan-and-execute,
   reflection, router) can be implemented as a LangGraph graph. The framework does not
   constrain your architecture.

4. **State management.** Typed state with reducers, channels, and conflict resolution.
   State management in LangGraph is as thoughtful as Redux in React.

5. **Multi-agent composition.** Subgraphs, command-based handoffs, and shared state make
   multi-agent systems clean and maintainable.

### Weaknesses

1. **Learning curve.** The graph mental model takes time to internalize. Developers
   expecting a simple "call LLM, get response" interface find LangGraph overwhelming at first.

2. **Boilerplate for simple cases.** A simple ReAct agent requires defining state, nodes,
   edges, and a graph builder. Direct API calls accomplish the same thing in fewer lines for
   simple use cases.

3. **LangChain dependency.** LangGraph builds on LangChain primitives. You inherit some of
   LangChain's abstraction complexity even if you are not using LangChain directly.

4. **LangSmith coupling.** While LangGraph works without LangSmith, the best observability
   experience requires the paid LangSmith platform. Open-source alternatives exist but are
   not as polished.

5. **Python-first.** The Python SDK is more mature and feature-complete than the TypeScript
   SDK. TypeScript support has improved significantly but some features lag behind.

### When to Use LangGraph

- Any production agent that needs reliability and observability
- Agents that require human-in-the-loop approval flows
- Complex multi-step workflows with branching logic
- Multi-agent systems that need coordination and state sharing
- Long-running agents that must survive failures and restarts

### When NOT to Use LangGraph

- Simple chatbots or single-turn agents (overkill)
- Quick prototypes where development speed matters more than production readiness
- Projects where the team cannot invest time in learning the graph model
- Extremely latency-sensitive applications where framework overhead is unacceptable
- When you need a framework that works equally well in Python and TypeScript

---

## 4. LlamaIndex

### What It Is

LlamaIndex is a data framework for building LLM applications. While other frameworks focus
on agent orchestration, LlamaIndex focuses on connecting LLMs to data. It provides the best
tools for ingesting, indexing, and querying data -- making it the natural choice for
RAG-heavy applications.

### Philosophy

LlamaIndex's philosophy is data-first. The framework is built around the idea that most
LLM applications need to work with external data, and the quality of your data pipeline
determines the quality of your application. Everything in LlamaIndex -- indices, query
engines, retrievers, response synthesizers -- is designed to make data retrieval as
accurate and efficient as possible.

### Architecture

```
LLAMAINDEX DATA PIPELINE

+----------------------------------------------------------+
|                    LlamaIndex                             |
|                                                          |
|  +------------------+     +------------------+           |
|  |  Data Connectors |     |  Index Types     |           |
|  |                  |     |                  |           |
|  |  - PDF Loader    |     |  - VectorStore   |           |
|  |  - Web Scraper   |     |  - List Index    |           |
|  |  - DB Connector  |     |  - Tree Index    |           |
|  |  - API Loader    |     |  - KG Index      |           |
|  |  - Notion        |     |  - SQL Index     |           |
|  +--------+---------+     +--------+---------+           |
|           |                         |                     |
|           v                         v                     |
|  +--------+---------+     +--------+---------+           |
|  |  Node Parser     |     |  Query Engine    |           |
|  |                  |     |                  |           |
|  |  - Sentence      |     |  - RetrieverQE   |           |
|  |  - Token         |     |  - CitationQE    |           |
|  |  - Semantic      |     |  - SubQuestion   |           |
|  |  - Hierarchical  |     |  - Router QE     |           |
|  +------------------+     +------------------+           |
|                                     |                     |
|                                     v                     |
|                           +--------+---------+           |
|                           |  Response Synth  |           |
|                           |                  |           |
|                           |  - Refine        |           |
|                           |  - Compact       |           |
|                           |  - Tree Summ.    |           |
|                           |  - Accumulate    |           |
|                           +------------------+           |
+----------------------------------------------------------+
```

### Index Types Explained

LlamaIndex's core innovation is its index abstraction. Different index types optimize for
different query patterns:

- **VectorStoreIndex.** The most common. Embeds documents into vectors, stores them in a
  vector database, retrieves by similarity. This is the standard RAG pattern from Module 4.

- **SummaryIndex (List).** Stores all documents in a simple list. Queries go through every
  document. Slow but thorough. Good for small document sets where you need comprehensive
  answers.

- **TreeIndex.** Builds a tree of summaries. Leaf nodes are document chunks, parent nodes
  are summaries of children. Queries traverse the tree from root to relevant leaves. Good
  for hierarchical documents.

- **KnowledgeGraphIndex.** Extracts entities and relationships from documents, builds a
  knowledge graph. Queries traverse the graph to find connected information. Good for
  complex domains with entity relationships.

- **SQLIndex.** Converts natural language queries to SQL. Good for structured data in
  relational databases.

### Strengths

1. **Best-in-class RAG.** No framework does retrieval-augmented generation better. The
   combination of data connectors, node parsers, index types, and query engines gives you
   more control over your RAG pipeline than any other framework.

2. **Data connectors.** 160+ data connectors out of the box. PDF, Word, Notion, Slack,
   databases, APIs, web scrapers -- if data lives somewhere, LlamaIndex can ingest it.

3. **Advanced retrieval.** Sub-question decomposition, recursive retrieval, fusion retrieval,
   auto-merging retrieval -- LlamaIndex implements retrieval strategies that other frameworks
   do not even offer.

4. **Query engines.** Multiple query engine types for different use cases. Citation engines
   track sources. Router engines pick the best index. Sub-question engines decompose complex
   queries.

5. **LlamaParse.** The best document parser in the ecosystem. Handles complex PDFs, tables,
   images, and multi-modal documents with high accuracy.

### Weaknesses

1. **Agent orchestration is secondary.** LlamaIndex has agent capabilities, but they are not
   as sophisticated as LangGraph or CrewAI. If your primary need is complex agent workflows,
   LlamaIndex is not the best choice.

2. **Narrow focus.** Excellent for RAG, limited for everything else. If your agent does not
   need heavy data retrieval, most of LlamaIndex's power goes unused.

3. **Complexity for simple RAG.** A basic "embed documents and query" use case requires
   understanding indices, node parsers, query engines, and response synthesizers. Direct
   vector store queries are simpler for basic needs.

4. **TypeScript SDK maturity.** Like most AI frameworks, the Python SDK is more complete.
   The TypeScript SDK has improved but lacks some advanced features.

5. **Integration overhead.** Using LlamaIndex alongside another orchestration framework
   (like LangGraph) requires bridging two abstraction systems. The integration is possible
   but adds complexity.

### When to Use LlamaIndex

- RAG-first applications where retrieval quality is critical
- Applications that need to ingest and query many different data sources
- Document Q&A systems, research assistants, knowledge bases
- When you need advanced retrieval strategies (sub-question, recursive, fusion)
- When you are working with complex document formats (PDFs with tables, images)

### When NOT to Use LlamaIndex

- Agents that do not need RAG or data retrieval
- Complex multi-step agent workflows (use LangGraph)
- Multi-agent systems (use CrewAI or LangGraph)
- Simple chatbots without knowledge base needs
- When you want a general-purpose agent framework

---

## 5. CrewAI

### What It Is

CrewAI is a multi-agent framework built around the metaphor of a team (crew) of specialized
agents working together. Each agent has a role, a goal, and a backstory. Agents are assigned
tasks, and the crew coordinates their execution. It is the fastest way to prototype
multi-agent systems.

### Philosophy

CrewAI's philosophy is role-based collaboration. Instead of thinking about graphs, nodes,
and state machines, you think about people. Who is on your team? What does each person do?
What tasks need to be done? How does work flow between team members? If you have ever managed
a development team, you already think in CrewAI's mental model.

### Architecture

```
CREWAI TOPOLOGY

+----------------------------------------------------------+
|                       CREW                                |
|                                                          |
|  +------------------+   +------------------+             |
|  |  Agent: Researcher|   |  Agent: Writer   |             |
|  |                  |   |                  |             |
|  |  Role: Research  |   |  Role: Writing   |             |
|  |  Goal: Find facts|   |  Goal: Draft doc |             |
|  |  Backstory: "You |   |  Backstory: "You |             |
|  |   are a senior   |   |   are an expert  |             |
|  |   researcher..." |   |   technical..."  |             |
|  |                  |   |                  |             |
|  |  Tools:          |   |  Tools:          |             |
|  |  - WebSearch     |   |  - FileWrite     |             |
|  |  - PDFReader     |   |  - Formatter     |             |
|  +--------+---------+   +--------+---------+             |
|           |                       ^                       |
|           |  output               | input                 |
|           v                       |                       |
|  +--------+---------+   +--------+---------+             |
|  |  Task: Research  |-->|  Task: Write     |             |
|  |                  |   |                  |             |
|  |  Description:    |   |  Description:    |             |
|  |  "Research the   |   |  "Write a comp-  |             |
|  |   latest trends" |   |   rehensive..."  |             |
|  |                  |   |                  |             |
|  |  Expected Output:|   |  Expected Output:|             |
|  |  "A detailed     |   |  "A polished     |             |
|  |   report..."     |   |   article..."    |             |
|  +------------------+   +------------------+             |
|                                                          |
|  Process: Sequential | Hierarchical                      |
+----------------------------------------------------------+
```

### Key Concepts

1. **Agent.** Defined by role, goal, backstory, and tools. The backstory is injected into the
   system prompt. This is persona-based prompt engineering (Module 3) packaged as a framework
   feature.

2. **Task.** A unit of work assigned to an agent. Defined by description, expected output,
   and the assigned agent. Tasks can depend on other tasks, creating execution order.

3. **Crew.** The container that holds agents and tasks. Defines the execution process
   (sequential or hierarchical) and manages the overall workflow.

4. **Process.** How tasks flow through agents. Sequential means one after another.
   Hierarchical means a manager agent delegates to worker agents. The process determines
   coordination strategy.

### Strengths

1. **Fastest time-to-prototype.** Define agents with natural language descriptions, assign
   tasks, run the crew. You can have a working multi-agent system in under 50 lines of code.
   No other framework matches this speed.

2. **Intuitive mental model.** The team/crew metaphor maps directly to how people think about
   dividing work. Non-technical stakeholders can understand and contribute to agent design
   by thinking about team composition.

3. **Built-in collaboration patterns.** Delegation, task handoff, and context sharing between
   agents work out of the box. The framework handles the coordination protocol.

4. **Good defaults.** CrewAI makes sensible choices about memory, tool usage, and output
   formatting. You get reasonable behavior without configuring every detail.

5. **Active development.** Regular releases, growing ecosystem, and responsive maintainers.
   The framework is improving rapidly.

### Weaknesses

1. **Limited production features.** Checkpointing, streaming, and error recovery are not as
   mature as LangGraph. CrewAI is excellent for prototyping but requires significant work to
   make production-ready.

2. **Opaque execution.** It is hard to see exactly what happens during crew execution. The
   agents negotiate and delegate behind the scenes, and debugging unexpected behavior requires
   reading verbose logs.

3. **Non-deterministic.** Because agents use natural language to coordinate, the same crew
   can produce different results on different runs. This is inherent to the approach but
   makes testing and reliability harder.

4. **Limited customization.** When you need behavior that does not fit the crew/agent/task
   model, you fight the framework. The abstraction is clean but rigid.

5. **Cost control.** Agents chatting with each other to coordinate generates many LLM calls.
   A crew with four agents working on a complex task can easily make 30 to 50 LLM calls, most
   of which are coordination overhead rather than useful work.

### When to Use CrewAI

- Rapid prototyping of multi-agent workflows
- Use cases that map naturally to team collaboration (research + write + review)
- When non-technical stakeholders need to understand the agent architecture
- Internal tools where reliability requirements are moderate
- Hackathons, demos, and proof-of-concept projects

### When NOT to Use CrewAI

- Production systems that need guaranteed reliability and deterministic behavior
- Latency-sensitive applications (too many inter-agent LLM calls)
- When you need fine-grained control over execution flow
- Cost-sensitive applications (agent coordination burns tokens)
- When you need checkpointing, streaming, or human-in-the-loop

---

## 6. AutoGen (AG2)

### What It Is

AutoGen, now rebranded as AG2, is Microsoft's multi-agent framework built around the concept
of conversational agents. Agents communicate by sending messages to each other, and complex
behaviors emerge from these conversations. It is particularly strong in code generation and
execution scenarios.

### Philosophy

AutoGen's philosophy is conversation-driven coordination. Every interaction between agents
is a conversation. A user talks to an assistant. The assistant talks to a code executor. The
code executor talks back with results. Complex multi-agent behaviors emerge from structured
conversations rather than explicit orchestration graphs.

This is fundamentally different from LangGraph (explicit graph) and CrewAI (role assignment).
AutoGen says: define agents, put them in a group chat, and let them figure out the
coordination through conversation.

### Architecture

```
AUTOGEN CONVERSATION FLOW

+----------------------------------------------------------+
|                    GROUP CHAT                              |
|                                                          |
|  +------------------+                                    |
|  |  GroupChatManager|   Manages turn-taking, decides     |
|  |                  |   who speaks next based on          |
|  |  - Round robin   |   conversation context              |
|  |  - Auto (LLM)    |                                    |
|  |  - Manual        |                                    |
|  +--------+---------+                                    |
|           |                                              |
|           v                                              |
|  +------------------+  +------------------+              |
|  | ConversableAgent |  | ConversableAgent |              |
|  | "Planner"        |  | "Coder"          |              |
|  |                  |  |                  |              |
|  | System: "You     |  | System: "You     |              |
|  |  plan solutions" |  |  write Python"   |              |
|  +--------+---------+  +--------+---------+              |
|           |                      |                       |
|           |     messages         |                       |
|           +<-------------------->+                       |
|           |                      |                       |
|           v                      v                       |
|  +------------------+  +------------------+              |
|  | ConversableAgent |  | UserProxyAgent   |              |
|  | "Reviewer"       |  | "Executor"       |              |
|  |                  |  |                  |              |
|  | System: "You     |  | - Code execution |              |
|  |  review code"    |  | - Human input    |              |
|  +------------------+  | - Tool use       |              |
|                        +------------------+              |
+----------------------------------------------------------+
```

### Key Concepts

1. **ConversableAgent.** The base agent type. Can send and receive messages, generate
   responses using an LLM, and execute code. Every agent in AutoGen is conversable.

2. **UserProxyAgent.** An agent that acts as a proxy for a human user. Can execute code
   in a sandboxed environment, request human input, and use tools.

3. **GroupChat.** A container for multiple agents that manages turn-taking. The
   GroupChatManager decides which agent speaks next based on the conversation state.

4. **Code Execution.** AutoGen has built-in sandboxed code execution via Docker containers.
   Agents can write Python code, execute it, see the results, and iterate. This is AutoGen's
   killer feature for code-generation use cases.

5. **Nested Conversations.** Agents can trigger sub-conversations with other agents mid-turn.
   This enables hierarchical delegation without explicit orchestration.

### Strengths

1. **Best code execution.** Sandboxed code execution via Docker is built in and battle-tested.
   Agents can write, run, and debug code iteratively. No other framework does this as well.

2. **Flexible coordination.** The conversation-based approach handles dynamic coordination
   patterns that rigid graphs cannot. Agents can decide at runtime who to talk to about what.

3. **Research-oriented.** Excellent for research agents, data analysis, and scientific
   computing where iterative code execution is central.

4. **Human-in-the-loop.** The UserProxyAgent makes it natural to inject human decisions into
   agent conversations. The human is just another participant in the chat.

5. **Microsoft backing.** Active development, strong research team, regular papers and
   improvements. Long-term viability is not a concern.

### Weaknesses

1. **Unpredictable conversations.** When agents chat freely, conversations can go off-track.
   Agents may argue, loop, or produce irrelevant output. Controlling conversation flow
   requires careful prompt engineering.

2. **Debugging difficulty.** Debugging a multi-agent conversation is harder than debugging a
   graph or a sequential pipeline. You are reading chat transcripts, not tracing execution
   paths.

3. **Token consumption.** Agents exchanging messages means every agent sees every previous
   message. In a group chat with four agents and a long conversation, context windows fill
   up quickly and costs escalate.

4. **Limited production features.** Checkpointing, streaming, and deployment tooling lag
   behind LangGraph. AutoGen is better for research than production.

5. **Rebranding confusion.** The AutoGen to AG2 transition has fragmented documentation,
   packages, and community knowledge. Some examples reference the old API, others the new.

### When to Use AutoGen (AG2)

- Code generation and execution workflows (write code, run it, fix errors, iterate)
- Research and data analysis agents that need iterative computation
- Use cases that benefit from flexible, conversation-based coordination
- When you want agents to dynamically decide coordination strategy
- Academic and research projects

### When NOT to Use AutoGen (AG2)

- Production systems that need deterministic, reliable behavior
- Applications where you need fine-grained control over every step
- Cost-sensitive applications (conversation-based coordination is expensive)
- Projects that need strong TypeScript support (Python-first framework)
- When you need production-grade streaming and checkpointing

---

## 7. OpenAI Agents SDK

### What It Is

The OpenAI Agents SDK (formerly Swarm, then Assistants API, then the Agents SDK) is OpenAI's
official framework for building agents. Released in early 2025, it provides a lightweight,
opinionated framework for building agents with handoffs, guardrails, and tracing. It is
designed to work best with OpenAI models but supports other providers through custom model
adapters.

### Philosophy

OpenAI Agents SDK's philosophy is minimal abstraction. Unlike LangChain's heavy abstraction
layers or LangGraph's graph formalism, the Agents SDK is intentionally thin. An agent is a
system prompt plus tools plus handoff targets. That is it. The framework handles the loop
(call model, execute tools, repeat) and gets out of your way.

### Architecture

```
OPENAI AGENTS SDK FLOW

+----------------------------------------------------------+
|                    Runner                                  |
|                                                          |
|  +------------------+                                    |
|  |  Triage Agent    |   system_prompt: "Route queries"   |
|  |                  |   tools: []                        |
|  |  Handoffs:       |   handoffs: [sales, support, eng]  |
|  |  - Sales Agent   |                                    |
|  |  - Support Agent |                                    |
|  |  - Eng Agent     |                                    |
|  +---+---------+----+                                    |
|      |         |    \                                    |
|      v         v     v                                   |
|  +--------+ +--------+ +--------+                        |
|  | Sales  | |Support | |  Eng   |                        |
|  | Agent  | | Agent  | | Agent  |                        |
|  |        | |        | |        |                        |
|  | Tools: | | Tools: | | Tools: |                        |
|  | -CRM   | | -Ticket| | -GitHub|                        |
|  | -Quote | | -KB    | | -JIRA  |                        |
|  +--------+ +--------+ +--------+                        |
|                                                          |
|  Guardrails (run in parallel with agent):                |
|  +--------------------------------------------------+   |
|  | - InputGuardrail: Block prompt injection          |   |
|  | - OutputGuardrail: Block PII in responses         |   |
|  +--------------------------------------------------+   |
|                                                          |
|  Tracing:                                                |
|  +--------------------------------------------------+   |
|  | - Automatic span creation for every agent run     |   |
|  | - Custom span support for your own logic          |   |
|  | - Export to any OpenTelemetry backend              |   |
|  +--------------------------------------------------+   |
+----------------------------------------------------------+
```

### Key Concepts

1. **Agent.** Defined by a name, system prompt (called "instructions"), tools, and handoff
   targets. That is the entire API surface. No graph definitions, no state schemas, no
   node configurations.

2. **Handoffs.** The mechanism for transferring a conversation from one agent to another.
   When a triage agent determines a query is about sales, it hands off to the sales agent.
   The conversation context transfers with it. This is the Agents SDK's multi-agent pattern.

3. **Guardrails.** Functions that run in parallel with the agent to validate inputs and
   outputs. Input guardrails can block prompt injection. Output guardrails can redact PII.
   Guardrails execute concurrently -- they do not add latency to the main agent loop.

4. **Tracing.** Automatic observability for every agent run. Every LLM call, tool execution,
   and handoff is traced with spans. Traces export to OpenAI's dashboard or any
   OpenTelemetry-compatible backend.

5. **Runner.** The execution engine that manages the agent loop. Call `Runner.run()` with an
   agent and input, and it handles the tool-call loop, handoffs, guardrails, and tracing
   automatically.

### Strengths

1. **Simplicity.** The smallest API surface of any framework. An agent is defined in five
   lines. The mental model fits in your head. If you find LangGraph overwhelming, the
   Agents SDK will feel refreshing.

2. **Handoff pattern.** The cleanest implementation of agent handoffs in any framework.
   Multi-agent routing that takes 100 lines in LangGraph takes 20 lines in the Agents SDK.

3. **Built-in guardrails.** No other framework has guardrails as a first-class concept.
   Running safety checks in parallel with the agent is elegant and practical.

4. **Tracing.** Automatic, zero-config observability. Every agent run is traced without any
   instrumentation code. This is what LangSmith provides for LangGraph, but built into the
   framework itself.

5. **Clean Python.** The codebase is small, readable, and well-documented. You can read the
   entire framework source in an afternoon. When something goes wrong, you can understand why.

### Weaknesses

1. **OpenAI coupling.** While the SDK supports other providers through model adapters, it is
   designed for OpenAI models. Features like structured outputs, tool use syntax, and response
   format rely on OpenAI-specific capabilities. Switching to Anthropic or Google requires
   adapter work.

2. **No checkpointing.** The SDK does not persist state between runs. If the agent crashes
   mid-execution, you start over. For long-running agents, this is a significant limitation
   compared to LangGraph.

3. **No streaming of intermediate steps.** You get the final response streamed, but you
   cannot stream intermediate state updates, tool call progress, or node transitions like
   LangGraph can.

4. **Limited orchestration.** The handoff pattern is powerful for routing but limited for
   complex workflows. If you need conditional loops, parallel execution, or graph-based
   orchestration, the SDK does not support it natively.

5. **No state management.** Beyond conversation history, there is no built-in state
   management. Complex agents that need to track progress, accumulate results, or manage
   workflow state must implement this themselves.

### When to Use OpenAI Agents SDK

- Simple to moderately complex agents that primarily use OpenAI models
- Multi-agent systems based on routing and delegation (triage -> specialist)
- When development speed and simplicity matter more than production features
- Applications that need built-in guardrails and safety checks
- When your team wants a framework they can fully understand in a day

### When NOT to Use OpenAI Agents SDK

- Production systems that need checkpointing and crash recovery
- Complex orchestration with conditional loops, parallel execution, or graph flows
- When you need provider independence (using Anthropic, Google, or local models)
- Long-running agents that must survive failures
- When you need streaming of intermediate agent state

---

## 8. PydanticAI

### What It Is

PydanticAI is an agent framework built by the creators of Pydantic -- the most popular
Python validation library. It brings Pydantic's philosophy of type safety, validation, and
developer experience to agent development. If you value TypeScript's type system, you will
appreciate PydanticAI's approach even though it is Python-only.

### Philosophy

PydanticAI's philosophy is type-safe agent development. Every input, output, tool parameter,
and dependency is typed and validated. The framework uses Python's type system and Pydantic
models to catch errors at development time rather than runtime. This is the same philosophy
that makes TypeScript better than JavaScript for large projects -- types prevent bugs.

### Architecture

```
PYDANTICAI AGENT STRUCTURE

+----------------------------------------------------------+
|                    PydanticAI Agent                        |
|                                                          |
|  +--------------------------------------------------+   |
|  |  Agent[DependencyType, ResultType]                |   |
|  |                                                    |   |
|  |  - Model: "openai:gpt-4o" | "anthropic:claude"   |   |
|  |  - System Prompt: str | callable                  |   |
|  |  - Result Type: BaseModel (validated)             |   |
|  |  - Dependencies: Injected context                 |   |
|  +--------------------------------------------------+   |
|                         |                                 |
|                         v                                 |
|  +--------------------------------------------------+   |
|  |  Tools (type-safe, validated)                     |   |
|  |                                                    |   |
|  |  @agent.tool                                      |   |
|  |  async def search(ctx: RunContext[Deps],          |   |
|  |                   query: str) -> str:             |   |
|  |      db = ctx.deps.database  # injected           |   |
|  |      return await db.search(query)                |   |
|  +--------------------------------------------------+   |
|                         |                                 |
|                         v                                 |
|  +--------------------------------------------------+   |
|  |  Dependency Injection                             |   |
|  |                                                    |   |
|  |  @dataclass                                       |   |
|  |  class Deps:                                      |   |
|  |      database: Database                           |   |
|  |      user: User                                   |   |
|  |      config: Config                               |   |
|  |                                                    |   |
|  |  result = await agent.run("query",                |   |
|  |      deps=Deps(db=db, user=user, config=cfg))     |   |
|  +--------------------------------------------------+   |
+----------------------------------------------------------+
```

### Key Concepts

1. **Typed Agents.** Agents are parameterized by dependency type and result type:
   `Agent[MyDeps, MyResult]`. The framework enforces these types at every boundary.

2. **Dependency Injection.** Tools receive dependencies through a typed context object
   rather than globals or closures. This makes tools testable, reusable, and explicit about
   their requirements. If you know Angular's DI or NestJS's providers, this is the same
   pattern.

3. **Result Validation.** Agent outputs are validated against Pydantic models. If the LLM
   returns JSON that does not match the expected schema, PydanticAI automatically retries
   with validation error feedback. No more hoping the LLM returns the right format.

4. **Model Agnostic.** Clean provider abstraction. Switch between OpenAI, Anthropic, Google,
   Groq, Mistral, and Ollama with a string change. No adapter code needed.

5. **Testing Support.** Built-in test utilities including mock models, deterministic
   responses, and test dependencies. Testing agents in PydanticAI is as clean as testing
   Express routes with supertest.

### Strengths

1. **Type safety.** Catches more errors at development time than any other framework.
   If you have experienced the pain of runtime type errors in LangChain, PydanticAI's
   compile-time validation is a relief.

2. **Dependency injection.** The cleanest DI system in any agent framework. Tools are
   decoupled from their dependencies, making them testable and reusable.

3. **Result validation with retries.** Automatic retry when LLM output does not match the
   expected schema. The retry includes the validation error, helping the LLM self-correct.

4. **Testing ergonomics.** The best testing story in the agent framework space. Mock models,
   deterministic responses, and dependency injection make unit testing agents straightforward.

5. **Clean, readable code.** PydanticAI code reads like well-typed Python. No framework magic,
   no hidden state, no mysterious abstractions. The source code is small and readable.

### Weaknesses

1. **Python only.** No TypeScript SDK. For MERN developers, this means learning PydanticAI
   concepts requires working in Python. The patterns are transferable, but the framework
   itself is not available in your primary language.

2. **Limited orchestration.** PydanticAI does not have built-in support for complex workflows,
   graphs, or multi-agent coordination. It is focused on making single agents excellent, not
   on orchestrating multiple agents.

3. **Young framework.** Smaller community and ecosystem compared to LangChain or LangGraph.
   Fewer integrations, fewer examples, fewer Stack Overflow answers.

4. **No checkpointing.** Like the OpenAI Agents SDK, PydanticAI does not persist state
   between steps. Long-running agents must implement their own persistence.

5. **Single agent focus.** Multi-agent patterns require manual implementation. There is no
   built-in crew, group chat, or agent handoff mechanism.

### When to Use PydanticAI

- When type safety and validation are priorities
- Python projects that value clean architecture and testability
- When you need reliable structured output from agents
- Applications where dependency injection improves code organization
- Teams that already use Pydantic and want consistency

### When NOT to Use PydanticAI

- TypeScript/JavaScript projects (Python only)
- Complex multi-agent orchestration
- Long-running agents that need checkpointing
- When you need a large ecosystem of pre-built integrations
- When you need production features like streaming intermediate steps

---

## 9. Mastra

### What It Is

Mastra is a TypeScript-native agent framework designed specifically for JavaScript/TypeScript
developers. It provides workflows, agents, RAG, and integrations with a developer experience
that feels natural to anyone who has built Node.js applications. For MERN developers, Mastra
is the framework that speaks your language.

### Philosophy

Mastra's philosophy is TypeScript-first, not TypeScript-also. While other frameworks add
TypeScript support as an afterthought (LangGraph, LlamaIndex) or do not support it at all
(PydanticAI, AutoGen), Mastra is built from the ground up for the TypeScript ecosystem. It
uses TypeScript patterns -- decorators, generics, async/await, Zod schemas -- and integrates
with TypeScript tools -- npm, Vitest, Zod, Drizzle.

### Architecture

```
MASTRA ARCHITECTURE

+----------------------------------------------------------+
|                    Mastra Framework                        |
|                                                          |
|  +------------------+   +------------------+             |
|  |  Agents          |   |  Workflows       |             |
|  |                  |   |                  |             |
|  |  - System prompt |   |  - Step-based    |             |
|  |  - Tools (Zod)   |   |  - Branching     |             |
|  |  - Model config  |   |  - Conditions    |             |
|  |  - Memory        |   |  - Typed I/O     |             |
|  +--------+---------+   +--------+---------+             |
|           |                       |                       |
|           v                       v                       |
|  +--------------------------------------------------+   |
|  |  Tool System                                      |   |
|  |                                                    |   |
|  |  const tool = createTool({                        |   |
|  |    id: "search",                                  |   |
|  |    description: "Search the web",                 |   |
|  |    inputSchema: z.object({                        |   |
|  |      query: z.string()                            |   |
|  |    }),                                            |   |
|  |    execute: async ({ query }) => {...}             |   |
|  |  });                                              |   |
|  +--------------------------------------------------+   |
|                         |                                 |
|                         v                                 |
|  +--------------------------------------------------+   |
|  |  Integrations                                     |   |
|  |                                                    |   |
|  |  - 50+ pre-built (GitHub, Slack, Notion, etc.)    |   |
|  |  - MCP client support                             |   |
|  |  - RAG with built-in vector store support         |   |
|  |  - Syncs for data pipeline management             |   |
|  +--------------------------------------------------+   |
+----------------------------------------------------------+
```

### Key Concepts

1. **Agents.** Defined with system prompts, tools, and model configuration. Tools use Zod
   schemas for input validation -- the same pattern you already use in tRPC, Hono, or
   Next.js API routes.

2. **Workflows.** Step-based orchestration with typed inputs and outputs. Each step is a
   function that receives typed input and produces typed output. Steps can branch, loop,
   and run in parallel. This is Mastra's answer to LangGraph's graph model.

3. **Tools.** Created with `createTool` using Zod schemas for type-safe input validation.
   The developer experience is identical to defining tRPC procedures or Hono route handlers.

4. **Syncs.** Data pipeline primitives for syncing external data into your agent's knowledge
   base. Like cron jobs for data ingestion with built-in deduplication and incremental sync.

5. **MCP Client.** Built-in MCP client support. Connect to any MCP server and use its tools
   directly in Mastra agents. This is important because the TypeScript MCP SDK is the
   reference implementation.

### Strengths

1. **TypeScript native.** The only major framework built for TypeScript from the ground up.
   Zod schemas, async/await, npm packages, TypeScript generics -- everything is idiomatic
   TypeScript. For MERN developers, this is home.

2. **Familiar patterns.** If you know Express/Hono routing, tRPC procedures, or Next.js API
   routes, Mastra's patterns feel immediately familiar. The learning curve is the shortest
   of any framework for JS/TS developers.

3. **Good DX.** CLI tools, development server, hot reload, and documentation designed by
   people who understand JavaScript developer experience.

4. **MCP support.** First-class MCP client support means you can leverage the growing MCP
   server ecosystem directly.

5. **Workflow engine.** Step-based workflows with branching and conditions provide structured
   orchestration without requiring graph theory knowledge.

### Weaknesses

1. **Smaller ecosystem.** Fewer integrations, examples, and community resources than
   LangChain or LangGraph. The framework is newer and growing.

2. **Less battle-tested.** Fewer production deployments at scale compared to LangGraph. Edge
   cases and performance at scale are less well documented.

3. **Limited multi-agent.** Multi-agent patterns are not as developed as CrewAI or LangGraph.
   You can build multi-agent systems, but the framework does not provide high-level
   coordination primitives.

4. **Checkpointing maturity.** Workflow persistence and resume-from-failure are available but
   not as mature as LangGraph's checkpointing system.

5. **Model support breadth.** While major providers are supported, the range of model
   integrations is narrower than LangChain's 700+ connectors.

### When to Use Mastra

- TypeScript/JavaScript projects where you want a native framework
- MERN stack teams that want familiar patterns (Zod, async/await, npm)
- When you need MCP client support in a TypeScript framework
- Medium-complexity agents with workflow orchestration needs
- When developer experience and time-to-productivity matter most

### When NOT to Use Mastra

- When you need the most battle-tested production framework (use LangGraph)
- Complex multi-agent coordination (use CrewAI or LangGraph)
- When you need the broadest ecosystem of integrations (use LangChain)
- Python-only teams
- When long-term framework stability is critical (newer framework)

---

## 10. Framework Selection Guide

### The Decision Tree

Use this decision tree to narrow down your framework choice:

```
FRAMEWORK DECISION TREE

                        START
                          |
                          v
                  Is it a simple agent?
                  (single model, few tools,
                   no complex orchestration)
                     /           \
                   YES            NO
                   /               \
                  v                 v
          Is TypeScript         Do you need
          your language?        multi-agent?
            /      \              /       \
          YES       NO          YES        NO
          /          \          /            \
         v            v        v              v
    Direct API    Direct API   |         Is RAG the
    calls or      calls or     |         primary focus?
    Mastra        PydanticAI   |           /      \
                               |         YES       NO
                               v          |         |
                        What matters      v         v
                        most?          LlamaIndex  LangGraph
                       /    |    \      + LangGraph
                      /     |     \
                     v      v      v
                  Speed  Control  Research
                  to     and      and code
                  proto  prod     execution
                    |      |         |
                    v      v         v
                 CrewAI  LangGraph  AutoGen
                         (best      (AG2)
                          overall)

    SPECIAL CASES:
    - Need guardrails + OpenAI? --> OpenAI Agents SDK
    - Need type safety in Python? --> PydanticAI
    - Need JS/TS native? --> Mastra
    - Need maximum integrations? --> LangChain (as utility layer)
```

### Decision Matrix by Use Case

**Customer support agent:**
- Best: LangGraph (checkpointing for long conversations, human-in-the-loop for escalation)
- Runner-up: OpenAI Agents SDK (handoffs between specialist agents)
- Avoid: AutoGen (overkill), CrewAI (wrong pattern)

**Research assistant:**
- Best: LlamaIndex + LangGraph (best RAG + best orchestration)
- Runner-up: AutoGen/AG2 (iterative research with code execution)
- Avoid: OpenAI Agents SDK (limited orchestration for multi-step research)

**Code generation system:**
- Best: AutoGen/AG2 (built-in sandboxed code execution)
- Runner-up: LangGraph (explicit control over generate-test-fix loop)
- Avoid: CrewAI (agents chatting about code is wasteful)

**Content pipeline (research -> write -> edit -> publish):**
- Best: CrewAI (natural team metaphor, fast prototyping)
- Runner-up: LangGraph (more control, better for production)
- Avoid: PydanticAI (single agent focus, no built-in coordination)

**Internal tool with moderate reliability needs:**
- Best: Mastra (TypeScript native, good DX, workflows)
- Runner-up: OpenAI Agents SDK (simple, fast to build)
- Avoid: LangGraph (over-engineering for internal tools)

**Enterprise production system:**
- Best: LangGraph (checkpointing, observability, battle-tested)
- Only choice: LangGraph
- Seriously: LangGraph

### The Migration Path

Most projects follow this pattern:

```
TYPICAL FRAMEWORK JOURNEY

Phase 1: Prototype
+------------------+
| Direct API calls |   "Let me see if this agent idea works"
| or CrewAI        |   Focus: Speed, not reliability
+------------------+
        |
        v
Phase 2: Validation
+------------------+
| OpenAI Agents SDK|   "The idea works, let me build it properly"
| or Mastra        |   Focus: Clean code, some structure
+------------------+
        |
        v
Phase 3: Production
+------------------+
| LangGraph        |   "This needs to be reliable and observable"
|                  |   Focus: Checkpointing, streaming, monitoring
+------------------+
        |
        v
Phase 4: Scale
+------------------+
| LangGraph +      |   "This needs to handle 10K concurrent users"
| Custom infra     |   Focus: Performance, cost, infrastructure
+------------------+
```

---

## 11. Comparison Table

```
+------------------+------------+------------+------------+------------+------------+------------+------------+------------+
|                  | LangChain  | LangGraph  | LlamaIndex | CrewAI     | AutoGen    | OpenAI SDK | PydanticAI | Mastra     |
+------------------+------------+------------+------------+------------+------------+------------+------------+------------+
| Language         | Python, TS | Python, TS | Python, TS | Python     | Python     | Python     | Python     | TypeScript |
+------------------+------------+------------+------------+------------+------------+------------+------------+------------+
| Learning Curve   | Medium     | High       | Medium     | Low        | Medium     | Low        | Low-Med    | Low        |
+------------------+------------+------------+------------+------------+------------+------------+------------+------------+
| Prod Readiness   | Medium     | High       | Medium     | Low-Med    | Low        | Medium     | Medium     | Medium     |
+------------------+------------+------------+------------+------------+------------+------------+------------+------------+
| Multi-Agent      | Basic      | Excellent  | Basic      | Excellent  | Excellent  | Good       | None       | Basic      |
+------------------+------------+------------+------------+------------+------------+------------+------------+------------+
| RAG Support      | Good       | Good       | Excellent  | Basic      | Basic      | Basic      | Basic      | Good       |
+------------------+------------+------------+------------+------------+------------+------------+------------+------------+
| MCP Support      | Plugin     | Plugin     | Plugin     | Plugin     | None       | None       | None       | Native     |
+------------------+------------+------------+------------+------------+------------+------------+------------+------------+
| Streaming        | Good       | Excellent  | Basic      | None       | None       | Basic      | Basic      | Good       |
+------------------+------------+------------+------------+------------+------------+------------+------------+------------+
| Observability    | LangSmith  | LangSmith  | Basic      | Basic      | Basic      | Built-in   | Logfire    | Basic      |
+------------------+------------+------------+------------+------------+------------+------------+------------+------------+
| Checkpointing    | None       | Excellent  | None       | None       | None       | None       | None       | Basic      |
+------------------+------------+------------+------------+------------+------------+------------+------------+------------+
| Community        | Largest    | Large      | Large      | Growing    | Medium     | Medium     | Small      | Small      |
+------------------+------------+------------+------------+------------+------------+------------+------------+------------+
| Vendor Lock-in   | None       | Low        | None       | None       | None       | High       | None       | None       |
+------------------+------------+------------+------------+------------+------------+------------+------------+------------+
| Best For         | Utility    | Production | RAG apps   | Prototypes | Research   | Simple     | Type-safe  | TS/JS      |
|                  | layer      | agents     |            |            | code exec  | agents     | agents     | agents     |
+------------------+------------+------------+------------+------------+------------+------------+------------+------------+
| Primary Pattern  | Chains     | Graphs     | Indices    | Crews      | GroupChat  | Handoffs   | DI agents  | Workflows  |
+------------------+------------+------------+------------+------------+------------+------------+------------+------------+
```

### Reading the Table

No framework wins every category. The right reading is:
- Need production reliability? LangGraph is the only "Excellent" in checkpointing.
- Need RAG? LlamaIndex is the only "Excellent" in RAG support.
- Need TypeScript native? Mastra is the only TypeScript-first option.
- Need fast prototyping? CrewAI and OpenAI Agents SDK have the lowest learning curves.
- Need type safety? PydanticAI is purpose-built for it.
- Need code execution? AutoGen is purpose-built for it.
- Need everything? LangGraph + LlamaIndex covers the most ground.

---

## 12. Code Examples

### Beginner: Same Agent in LangChain vs OpenAI Agents SDK

This example builds the same simple agent -- a weather assistant with one tool -- in two
different frameworks. The goal is to feel the difference in developer experience.

**Conceptual LangChain approach (TypeScript):**

```typescript
// langchain-weather-agent.ts
// LangChain approach: Model + Tools + Prompt composed with LCEL

import { ChatOpenAI } from "@langchain/openai";
import { ChatPromptTemplate } from "@langchain/core/prompts";
import { DynamicStructuredTool } from "@langchain/core/tools";
import { AgentExecutor, createOpenAIFunctionsAgent } from "langchain/agents";
import { z } from "zod";

// Step 1: Define the tool with Zod schema
const weatherTool = new DynamicStructuredTool({
  name: "get_weather",
  description: "Get current weather for a city",
  schema: z.object({
    city: z.string().describe("The city name"),
  }),
  func: async ({ city }) => {
    // In production: call a real weather API
    const mockWeather: Record<string, string> = {
      "new york": "72F, partly cloudy",
      london: "58F, rainy",
      tokyo: "80F, humid",
    };
    return (
      mockWeather[city.toLowerCase()] ||
      `Weather data not available for ${city}`
    );
  },
});

// Step 2: Create the model
const model = new ChatOpenAI({
  modelName: "gpt-4o",
  temperature: 0,
});

// Step 3: Create the prompt template
const prompt = ChatPromptTemplate.fromMessages([
  ["system", "You are a helpful weather assistant. Use the weather tool to answer questions about weather."],
  ["human", "{input}"],
  ["placeholder", "{agent_scratchpad}"],
]);

// Step 4: Create the agent
const agent = await createOpenAIFunctionsAgent({
  llm: model,
  tools: [weatherTool],
  prompt,
});

// Step 5: Create the executor (runs the agent loop)
const executor = new AgentExecutor({
  agent,
  tools: [weatherTool],
  verbose: true,
});

// Step 6: Run the agent
const result = await executor.invoke({
  input: "What is the weather in Tokyo?",
});

console.log(result.output);
// Output: "The weather in Tokyo is 80F and humid."

// ---- WHAT HAPPENED UNDER THE HOOD ----
//
// 1. ChatPromptTemplate formatted the system + user message
// 2. createOpenAIFunctionsAgent wired the tool schemas into the model call
// 3. AgentExecutor ran the loop:
//    a. Called the model with the prompt and tool definitions
//    b. Model returned a tool_call for get_weather({city: "Tokyo"})
//    c. Executor ran the tool, got "80F, humid"
//    d. Executor sent the tool result back to the model
//    e. Model generated the final text response
//    f. Executor returned the output
//
// Total abstractions involved: DynamicStructuredTool, ChatOpenAI, 
// ChatPromptTemplate, createOpenAIFunctionsAgent, AgentExecutor
// That is 5 abstractions for a simple tool call.
```

**Conceptual OpenAI Agents SDK approach (Python, explained for TS devs):**

```python
# openai-agents-weather.py
# OpenAI Agents SDK approach: Agent + Tool + Runner. That's it.

from agents import Agent, Runner, function_tool

# Step 1: Define the tool (decorator-based, minimal boilerplate)
@function_tool
def get_weather(city: str) -> str:
    """Get current weather for a city."""
    mock_weather = {
        "new york": "72F, partly cloudy",
        "london": "58F, rainy",
        "tokyo": "80F, humid",
    }
    return mock_weather.get(city.lower(), f"Weather data not available for {city}")

# Step 2: Define the agent (name + instructions + tools)
weather_agent = Agent(
    name="Weather Assistant",
    instructions="You are a helpful weather assistant. Use the weather tool to answer questions.",
    tools=[get_weather],
)

# Step 3: Run the agent
result = await Runner.run(weather_agent, "What is the weather in Tokyo?")
print(result.final_output)
# Output: "The weather in Tokyo is 80F and humid."

# ---- COMPARISON ----
#
# LangChain: 6 steps, 5 imports, 5 abstractions, ~40 lines
# Agents SDK: 3 steps, 2 imports, 2 abstractions, ~20 lines
#
# Both do the same thing. The difference is how much framework
# you have to understand to get there.
#
# LangChain's strength: if you need to swap the model to Anthropic,
# change one line. If you need to add LCEL chains, the infrastructure
# is there. The abstraction overhead pays off at scale.
#
# Agents SDK's strength: if you just need an agent that works,
# you're done in 20 lines. No graph theory, no LCEL, no executor
# patterns. The simplicity pays off in development speed.
```

### Intermediate: RAG Agent in LangGraph with State Management

This example builds a RAG agent in LangGraph that retrieves documents, evaluates relevance,
and either answers from context or falls back to web search.

```typescript
// langgraph-rag-agent.ts
// A RAG agent with state management, relevance checking, and fallback

import { ChatOpenAI } from "@langchain/openai";
import { StateGraph, Annotation, END, START } from "@langchain/langgraph";
import { MemorySaver } from "@langchain/langgraph";
import { z } from "zod";

// Step 1: Define the state schema
// In LangGraph, state is a typed object that flows through every node.
// Think of it like Redux state -- every node reads from it and writes to it.

const AgentState = Annotation.Root({
  // The user's original question
  question: Annotation<string>,

  // Retrieved documents from the vector store
  documents: Annotation<Array<{ content: string; source: string; score: number }>>,

  // Whether retrieved documents are relevant enough
  documentsRelevant: Annotation<boolean>,

  // The generated answer
  answer: Annotation<string>,

  // Which path the agent took (for observability)
  path: Annotation<string>,

  // Conversation thread ID (for checkpointing)
  threadId: Annotation<string>,
});

// Step 2: Define the nodes (each node is a function that takes state and returns updates)

// Node 1: Retrieve documents from vector store
async function retrieveDocuments(state: typeof AgentState.State) {
  console.log("--- RETRIEVE NODE ---");
  console.log(`Searching for: ${state.question}`);

  // In production: query your vector store (Pinecone, Weaviate, pgvector, etc.)
  // This mock simulates the retrieval step
  const mockDocuments = [
    {
      content: "LangGraph uses a graph-based model where nodes are computation steps and edges are transitions.",
      source: "langgraph-docs.md",
      score: 0.92,
    },
    {
      content: "Checkpointing in LangGraph saves state at every step, enabling crash recovery.",
      source: "langgraph-production.md",
      score: 0.87,
    },
    {
      content: "LangGraph supports human-in-the-loop through the interrupt mechanism.",
      source: "langgraph-hitl.md",
      score: 0.84,
    },
  ];

  return { documents: mockDocuments };
}

// Node 2: Evaluate document relevance
async function evaluateRelevance(state: typeof AgentState.State) {
  console.log("--- RELEVANCE CHECK NODE ---");

  const model = new ChatOpenAI({ modelName: "gpt-4o-mini", temperature: 0 });

  const response = await model.invoke([
    {
      role: "system",
      content: `You are a relevance evaluator. Given a question and retrieved documents,
        determine if the documents contain enough information to answer the question.
        Respond with ONLY "relevant" or "not_relevant".`,
    },
    {
      role: "user",
      content: `Question: ${state.question}
        
        Documents:
        ${state.documents.map((d) => d.content).join("\n\n")}
        
        Are these documents relevant enough to answer the question?`,
    },
  ]);

  const isRelevant = response.content.toString().toLowerCase().includes("relevant")
    && !response.content.toString().toLowerCase().includes("not_relevant");

  console.log(`Documents relevant: ${isRelevant}`);

  return { documentsRelevant: isRelevant };
}

// Node 3a: Generate answer from retrieved documents
async function generateFromDocs(state: typeof AgentState.State) {
  console.log("--- GENERATE FROM DOCS NODE ---");

  const model = new ChatOpenAI({ modelName: "gpt-4o", temperature: 0 });

  const response = await model.invoke([
    {
      role: "system",
      content: `You are a helpful assistant. Answer the question using ONLY the provided
        context. Cite your sources. If the context doesn't fully answer the question,
        say what you can and note what's missing.`,
    },
    {
      role: "user",
      content: `Question: ${state.question}
        
        Context:
        ${state.documents.map((d) => `[${d.source}]: ${d.content}`).join("\n\n")}`,
    },
  ]);

  return {
    answer: response.content as string,
    path: "rag_retrieval",
  };
}

// Node 3b: Fallback to web search when documents are not relevant
async function webSearchFallback(state: typeof AgentState.State) {
  console.log("--- WEB SEARCH FALLBACK NODE ---");

  const model = new ChatOpenAI({ modelName: "gpt-4o", temperature: 0 });

  // In production: call a real search API (Tavily, Serper, Brave, etc.)
  const mockSearchResults = `Based on web search: LangGraph is a library for building 
    stateful, multi-actor applications with LLMs. It extends LangChain with cyclic 
    graph support for complex agent workflows.`;

  const response = await model.invoke([
    {
      role: "system",
      content: `You are a helpful assistant. The local knowledge base didn't have 
        relevant information, so we searched the web. Answer using the search results.`,
    },
    {
      role: "user",
      content: `Question: ${state.question}
        
        Web search results: ${mockSearchResults}`,
    },
  ]);

  return {
    answer: response.content as string,
    path: "web_search_fallback",
  };
}

// Step 3: Define the routing function (conditional edge)
function routeAfterRelevanceCheck(
  state: typeof AgentState.State
): "generate_from_docs" | "web_search" {
  // This is the conditional edge -- it decides which node to go to next
  // based on the current state. Like a router middleware in Express.
  if (state.documentsRelevant) {
    return "generate_from_docs";
  }
  return "web_search";
}

// Step 4: Build the graph
const graph = new StateGraph(AgentState)
  // Add nodes
  .addNode("retrieve", retrieveDocuments)
  .addNode("evaluate_relevance", evaluateRelevance)
  .addNode("generate_from_docs", generateFromDocs)
  .addNode("web_search", webSearchFallback)

  // Add edges
  .addEdge(START, "retrieve")
  .addEdge("retrieve", "evaluate_relevance")

  // Conditional edge: route based on relevance
  .addConditionalEdges("evaluate_relevance", routeAfterRelevanceCheck, {
    generate_from_docs: "generate_from_docs",
    web_search: "web_search",
  })

  // Both generation paths lead to END
  .addEdge("generate_from_docs", END)
  .addEdge("web_search", END);

// Step 5: Compile with checkpointing
const checkpointer = new MemorySaver(); // In production: use PostgresSaver or RedisSaver
const app = graph.compile({ checkpointer });

// Step 6: Run the agent
const result = await app.invoke(
  { question: "How does LangGraph handle crash recovery?" },
  { configurable: { thread_id: "user-123-session-456" } }
);

console.log(`\nAnswer: ${result.answer}`);
console.log(`Path taken: ${result.path}`);

// ---- WHAT THIS DEMONSTRATES ----
//
// 1. STATE MANAGEMENT: Every node reads/writes typed state.
//    The state flows through the graph like Redux state through reducers.
//
// 2. CONDITIONAL ROUTING: The relevance check determines the path.
//    This is the graph-based equivalent of if/else in a ReAct loop.
//
// 3. CHECKPOINTING: MemorySaver persists state at every node.
//    If the agent crashes at "generate_from_docs", it resumes from
//    "evaluate_relevance" without re-running retrieval.
//
// 4. OBSERVABILITY: Every node logs what it's doing. With LangSmith,
//    you'd see the entire graph execution as a trace.
//
// 5. FALLBACK PATTERN: When RAG retrieval fails, the agent falls back
//    to web search. This is a production pattern -- always have a fallback.
//
// The graph looks like:
//
//   START -> retrieve -> evaluate_relevance --[relevant]--> generate_from_docs -> END
//                                           \
//                                            --[not relevant]--> web_search -> END
```

### Advanced: Multi-Agent in CrewAI vs LangGraph

This example builds the same multi-agent system -- a research and writing pipeline -- in both
CrewAI and LangGraph. The goal is to feel how each framework approaches multi-agent
coordination differently.

**CrewAI approach (Python, explained for TS devs):**

```python
# crewai-research-pipeline.py
# CrewAI: Define agents as team members, assign tasks, run the crew

from crewai import Agent, Task, Crew, Process

# Step 1: Define agents (think: team members with job descriptions)

researcher = Agent(
    role="Senior Research Analyst",
    goal="Find comprehensive, accurate information about the given topic",
    backstory="""You are a senior research analyst at a top consulting firm.
    You have 15 years of experience analyzing technology trends. You are known
    for your thoroughness and ability to find non-obvious insights. You always
    verify information from multiple sources before reporting.""",
    tools=[web_search_tool, pdf_reader_tool],  # assume these are defined
    verbose=True,
    allow_delegation=False,
)

writer = Agent(
    role="Technical Writer",
    goal="Transform research into clear, engaging technical content",
    backstory="""You are an award-winning technical writer who has written for
    major tech publications. You excel at making complex topics accessible
    without dumbing them down. You always structure content with clear headings,
    examples, and actionable takeaways.""",
    tools=[file_writer_tool],
    verbose=True,
    allow_delegation=False,
)

editor = Agent(
    role="Senior Editor",
    goal="Ensure content is accurate, well-structured, and publication-ready",
    backstory="""You are a senior editor with a keen eye for detail. You check
    facts, improve clarity, fix logical gaps, and ensure the final output meets
    professional standards. You are constructively critical.""",
    tools=[],
    verbose=True,
    allow_delegation=True,  # Can ask researcher for clarification
)

# Step 2: Define tasks (think: tickets assigned to team members)

research_task = Task(
    description="""Research the current state of AI agent frameworks in 2026.
    Focus on: LangGraph, CrewAI, AutoGen, OpenAI Agents SDK.
    For each framework, find:
    1. Key features and architecture
    2. Production adoption and case studies
    3. Strengths and weaknesses
    4. Community sentiment and trajectory
    
    Provide specific data points, not just opinions.""",
    expected_output="""A detailed research report with sections for each framework,
    including specific metrics, quotes from users, and comparative analysis.
    At least 2000 words with citations.""",
    agent=researcher,
)

writing_task = Task(
    description="""Using the research report, write a comprehensive comparison
    article titled "AI Agent Frameworks in 2026: A Practitioner's Guide".
    
    Requirements:
    - Clear introduction explaining why framework choice matters
    - Section for each framework with pros, cons, and use cases
    - Comparison table
    - Decision guide for different scenarios
    - Code snippets showing each framework's approach
    - Conclusion with recommendations""",
    expected_output="""A publication-ready article of 3000+ words with proper
    formatting, code examples, and actionable recommendations.""",
    agent=writer,
    context=[research_task],  # Writer receives researcher's output
)

editing_task = Task(
    description="""Review and edit the article for:
    1. Factual accuracy -- verify all claims against the research
    2. Clarity -- ensure every section is understandable to a mid-level developer
    3. Structure -- check logical flow between sections
    4. Completeness -- identify any gaps in the comparison
    5. Tone -- professional but accessible, not marketing fluff
    
    Make edits directly. If you find factual issues, delegate to the
    researcher for verification.""",
    expected_output="""The final, edited article ready for publication.
    Include a brief editor's note listing the changes made.""",
    agent=editor,
    context=[research_task, writing_task],
)

# Step 3: Assemble and run the crew

crew = Crew(
    agents=[researcher, writer, editor],
    tasks=[research_task, writing_task, editing_task],
    process=Process.sequential,  # Tasks run in order
    verbose=True,
)

result = crew.kickoff()
print(result)

# ---- CREWAI OBSERVATIONS ----
#
# What's great:
# - 60 lines for a complete multi-agent pipeline
# - The team metaphor is intuitive: researcher -> writer -> editor
# - Backstories naturally become system prompts
# - Task context (output from one task feeds into the next) is automatic
# - allow_delegation lets the editor ask the researcher for clarification
#
# What's concerning:
# - No checkpointing. If the writer crashes, restart from the researcher.
# - No streaming. You wait for the entire crew to finish.
# - Non-deterministic. Run it twice, get different results.
# - Hard to debug. What exactly did each agent do? Read the verbose logs.
# - Token-expensive. Each agent gets the full context of previous tasks,
#   and backstory narratives add tokens to every LLM call.
```

**LangGraph approach (TypeScript):**

```typescript
// langgraph-research-pipeline.ts
// LangGraph: Define the same pipeline as an explicit state graph

import { ChatOpenAI } from "@langchain/openai";
import { StateGraph, Annotation, END, START } from "@langchain/langgraph";
import { MemorySaver } from "@langchain/langgraph";

// Step 1: Define shared state
const PipelineState = Annotation.Root({
  topic: Annotation<string>,
  researchReport: Annotation<string>,
  article: Annotation<string>,
  editedArticle: Annotation<string>,
  editorFeedback: Annotation<string>,
  needsRevision: Annotation<boolean>,
  revisionCount: Annotation<number>,
  currentPhase: Annotation<string>,
});

// Step 2: Define nodes

async function research(state: typeof PipelineState.State) {
  console.log(`--- RESEARCH NODE (Phase: ${state.currentPhase || "initial"}) ---`);

  const model = new ChatOpenAI({ modelName: "gpt-4o", temperature: 0.3 });

  const response = await model.invoke([
    {
      role: "system",
      content: `You are a senior research analyst at a top consulting firm.
        You have 15 years of experience analyzing technology trends. Your job is
        to produce comprehensive, fact-based research reports. Include specific
        data points, not just opinions.`,
    },
    {
      role: "user",
      content: `Research the following topic thoroughly: ${state.topic}
        
        For each relevant framework/technology, cover:
        1. Key features and architecture
        2. Production adoption (with specific numbers where possible)
        3. Strengths and weaknesses
        4. Community sentiment
        
        ${state.editorFeedback ? `The editor has requested additional research on: ${state.editorFeedback}` : ""}`,
    },
  ]);

  return {
    researchReport: response.content as string,
    currentPhase: "research_complete",
  };
}

async function write(state: typeof PipelineState.State) {
  console.log("--- WRITE NODE ---");

  const model = new ChatOpenAI({ modelName: "gpt-4o", temperature: 0.4 });

  const response = await model.invoke([
    {
      role: "system",
      content: `You are an award-winning technical writer. Transform research
        into clear, engaging technical content. Use headings, examples, and
        actionable takeaways. Write for mid-level developers.`,
    },
    {
      role: "user",
      content: `Using this research, write a comprehensive comparison article:
        
        Research Report:
        ${state.researchReport}
        
        Requirements:
        - Clear introduction
        - Section for each framework with pros, cons, use cases
        - Comparison table
        - Decision guide
        - Conclusion with recommendations`,
    },
  ]);

  return {
    article: response.content as string,
    currentPhase: "writing_complete",
  };
}

async function edit(state: typeof PipelineState.State) {
  console.log(`--- EDIT NODE (Revision ${state.revisionCount || 0}) ---`);

  const model = new ChatOpenAI({ modelName: "gpt-4o", temperature: 0.2 });

  const response = await model.invoke([
    {
      role: "system",
      content: `You are a senior editor. Review the article and respond in this
        exact JSON format:
        {
          "editedArticle": "the full edited article text",
          "feedback": "specific feedback and changes made",
          "needsMoreResearch": false,
          "researchQuestions": ""
        }
        
        Set needsMoreResearch to true ONLY if there are factual claims that
        cannot be verified from the provided research. Limit to 2 revision
        rounds maximum.`,
    },
    {
      role: "user",
      content: `Review this article against the original research:
        
        Research: ${state.researchReport}
        
        Article: ${state.article}`,
    },
  ]);

  // Parse the editor's structured response
  let parsed;
  try {
    parsed = JSON.parse(response.content as string);
  } catch {
    // If parsing fails, treat as approved
    parsed = {
      editedArticle: state.article,
      feedback: "Approved as-is",
      needsMoreResearch: false,
    };
  }

  return {
    editedArticle: parsed.editedArticle,
    editorFeedback: parsed.researchQuestions || "",
    needsRevision: parsed.needsMoreResearch && (state.revisionCount || 0) < 2,
    revisionCount: (state.revisionCount || 0) + 1,
    currentPhase: "editing_complete",
  };
}

// Step 3: Define routing
function routeAfterEdit(state: typeof PipelineState.State): "research" | typeof END {
  // If the editor flagged issues and we haven't exceeded revision limit
  if (state.needsRevision) {
    console.log("Editor requested revisions -- sending back to research");
    return "research";
  }
  console.log("Editor approved -- pipeline complete");
  return END;
}

// Step 4: Build the graph
const graph = new StateGraph(PipelineState)
  .addNode("research", research)
  .addNode("write", write)
  .addNode("edit", edit)
  .addEdge(START, "research")
  .addEdge("research", "write")
  .addEdge("write", "edit")
  .addConditionalEdges("edit", routeAfterEdit, {
    research: "research",
    [END]: END,
  });

const checkpointer = new MemorySaver();
const app = graph.compile({ checkpointer });

// Step 5: Run with streaming
const stream = await app.stream(
  { topic: "AI Agent Frameworks in 2026", revisionCount: 0 },
  { configurable: { thread_id: "article-draft-001" } }
);

// Stream node-by-node updates
for await (const event of stream) {
  const nodeName = Object.keys(event)[0];
  console.log(`\n=== Completed: ${nodeName} ===`);
  console.log(`Current phase: ${event[nodeName].currentPhase}`);
}

// ---- LANGGRAPH OBSERVATIONS ----
//
// What's different from CrewAI:
// - Explicit state: every piece of data has a typed field
// - Explicit flow: the graph defines exactly what happens and when
// - Conditional loops: editor can send work back to researcher
// - Checkpointing: crash at any node, resume from the last checkpoint
// - Streaming: get updates as each node completes
// - Deterministic routing: the path through the graph is inspectable
//
// What's more work:
// - ~120 lines vs CrewAI's ~60 lines
// - State schema definition is boilerplate that CrewAI handles implicitly
// - No "backstory" magic -- you write the system prompts yourself
// - Graph construction requires understanding nodes, edges, and routing
//
// When it's worth the extra work:
// - Production systems where you need crash recovery
// - Workflows where the editor feedback loop must be capped at N iterations
// - When you need to stream progress to a frontend
// - When you need to inspect exactly what happened and why
```

### Production: Full LangGraph Agent with Checkpointing, Streaming, Error Recovery

This example builds a production-grade customer support agent that handles conversation
state, tool errors, human escalation, and streaming.

```typescript
// production-support-agent.ts
// A production customer support agent with all the bells and whistles

import { ChatOpenAI } from "@langchain/openai";
import {
  StateGraph,
  Annotation,
  END,
  START,
  interrupt,
} from "@langchain/langgraph";
import { MemorySaver } from "@langchain/langgraph";
import { z } from "zod";

// ======================================
// STATE DEFINITION
// ======================================

const SupportState = Annotation.Root({
  // Conversation
  messages: Annotation<Array<{ role: string; content: string }>>({
    reducer: (current, update) => [...current, ...update],
    default: () => [],
  }),

  // Customer context
  customerId: Annotation<string>,
  customerTier: Annotation<string>,
  orderHistory: Annotation<Array<{ id: string; status: string; total: number }>>,

  // Agent state
  intent: Annotation<string>,
  sentiment: Annotation<string>,
  confidence: Annotation<number>,
  requiresHuman: Annotation<boolean>,
  escalationReason: Annotation<string>,

  // Tool execution tracking
  toolCallsThisSession: Annotation<number>,
  lastToolError: Annotation<string>,
  retryCount: Annotation<number>,
});

// ======================================
// TOOLS
// ======================================

async function lookupCustomer(customerId: string) {
  // In production: query your customer database
  return {
    id: customerId,
    name: "Alex Johnson",
    tier: "premium",
    accountAge: "3 years",
    orders: [
      { id: "ORD-7891", status: "delivered", total: 149.99 },
      { id: "ORD-7923", status: "shipped", total: 89.50 },
      { id: "ORD-7945", status: "processing", total: 299.00 },
    ],
  };
}

async function checkOrderStatus(orderId: string) {
  // In production: query your order management system
  const statuses: Record<string, object> = {
    "ORD-7891": { status: "delivered", delivery_date: "2026-06-10", carrier: "FedEx" },
    "ORD-7923": { status: "shipped", eta: "2026-06-16", tracking: "FX123456789" },
    "ORD-7945": { status: "processing", estimated_ship: "2026-06-15" },
  };
  return statuses[orderId] || { error: "Order not found" };
}

async function initiateRefund(orderId: string, reason: string) {
  // In production: call your payment processor
  // This is a sensitive operation -- requires human approval for premium customers
  return { refundId: "REF-001", status: "pending_approval", amount: 149.99 };
}

// ======================================
// NODES
// ======================================

async function classifyIntent(state: typeof SupportState.State) {
  const model = new ChatOpenAI({ modelName: "gpt-4o-mini", temperature: 0 });
  const lastMessage = state.messages[state.messages.length - 1];

  const response = await model.invoke([
    {
      role: "system",
      content: `Classify the customer's intent into one of:
        - order_status: asking about an order
        - refund: requesting a refund
        - general: general question
        - complaint: expressing dissatisfaction
        
        Also assess sentiment (positive, neutral, negative, angry) and
        confidence (0.0 to 1.0).
        
        Respond as JSON: {"intent": "...", "sentiment": "...", "confidence": 0.0}`,
    },
    { role: "user", content: lastMessage.content },
  ]);

  let parsed;
  try {
    parsed = JSON.parse(response.content as string);
  } catch {
    parsed = { intent: "general", sentiment: "neutral", confidence: 0.5 };
  }

  return {
    intent: parsed.intent,
    sentiment: parsed.sentiment,
    confidence: parsed.confidence,
    // Auto-escalate angry customers on premium tier
    requiresHuman: parsed.sentiment === "angry" && state.customerTier === "premium",
    escalationReason:
      parsed.sentiment === "angry" ? "Angry premium customer" : "",
  };
}

async function handleOrderStatus(state: typeof SupportState.State) {
  const model = new ChatOpenAI({ modelName: "gpt-4o", temperature: 0.3 });

  // Extract order ID from conversation
  const extractResponse = await model.invoke([
    {
      role: "system",
      content: 'Extract the order ID from the conversation. Return just the ID or "unknown".',
    },
    ...state.messages.map((m) => ({ role: m.role as "user" | "assistant", content: m.content })),
  ]);

  const orderId = extractResponse.content as string;
  let orderInfo;

  try {
    orderInfo = await checkOrderStatus(orderId.trim());
  } catch (error) {
    return {
      lastToolError: `Failed to check order status: ${error}`,
      retryCount: (state.retryCount || 0) + 1,
      messages: [
        {
          role: "assistant",
          content: "I'm having trouble looking up that order. Let me try again.",
        },
      ],
    };
  }

  const response = await model.invoke([
    {
      role: "system",
      content: `You are a helpful customer support agent. Provide the order status
        information clearly and offer to help with anything else.`,
    },
    {
      role: "user",
      content: `Order info: ${JSON.stringify(orderInfo)}. Respond to the customer.`,
    },
  ]);

  return {
    messages: [{ role: "assistant", content: response.content as string }],
    toolCallsThisSession: (state.toolCallsThisSession || 0) + 1,
  };
}

async function handleRefund(state: typeof SupportState.State) {
  // Refunds for premium customers require human approval
  if (state.customerTier === "premium") {
    // INTERRUPT: Pause execution and wait for human approval
    // This is LangGraph's killer feature for production agents.
    // The state is checkpointed, the agent pauses, and a human
    // can review and approve/deny before the agent continues.

    const approval = interrupt({
      question: "Premium customer requesting refund. Approve?",
      customerContext: {
        id: state.customerId,
        tier: state.customerTier,
        orderHistory: state.orderHistory,
      },
    });

    // After human resumes the agent with their decision:
    if (approval === "denied") {
      return {
        messages: [
          {
            role: "assistant",
            content:
              "I've escalated your refund request to our team. They'll review it and get back to you within 24 hours.",
          },
        ],
      };
    }
  }

  // Process the refund
  const refundResult = await initiateRefund("ORD-7891", "customer_request");

  return {
    messages: [
      {
        role: "assistant",
        content: `Your refund has been initiated (Reference: ${refundResult.refundId}). You'll receive ${refundResult.amount} back to your original payment method within 5-7 business days.`,
      },
    ],
    toolCallsThisSession: (state.toolCallsThisSession || 0) + 1,
  };
}

async function handleGeneral(state: typeof SupportState.State) {
  const model = new ChatOpenAI({ modelName: "gpt-4o", temperature: 0.5 });

  const response = await model.invoke([
    {
      role: "system",
      content: `You are a helpful, friendly customer support agent. Answer the 
        customer's question. If you don't know the answer, offer to connect them 
        with a specialist.`,
    },
    ...state.messages.map((m) => ({ role: m.role as "user" | "assistant", content: m.content })),
  ]);

  return {
    messages: [{ role: "assistant", content: response.content as string }],
  };
}

async function humanEscalation(state: typeof SupportState.State) {
  return {
    messages: [
      {
        role: "assistant",
        content: `I understand your frustration, and I want to make sure you get the best help possible. I'm connecting you with a senior support specialist who can assist you directly. They'll have full context of our conversation. Please hold for a moment.`,
      },
    ],
  };
}

// Error recovery node
async function handleError(state: typeof SupportState.State) {
  if ((state.retryCount || 0) >= 3) {
    return {
      messages: [
        {
          role: "assistant",
          content:
            "I apologize, but I'm experiencing technical difficulties. Let me connect you with a human agent who can help.",
        },
      ],
      requiresHuman: true,
      escalationReason: "Repeated tool failures",
    };
  }

  return {
    messages: [
      {
        role: "assistant",
        content: "Let me try that again for you.",
      },
    ],
  };
}

// ======================================
// ROUTING
// ======================================

function routeByIntent(state: typeof SupportState.State): string {
  // First check if we need human escalation
  if (state.requiresHuman) return "human_escalation";

  // Then check for errors
  if (state.lastToolError && (state.retryCount || 0) < 3) return "error_recovery";

  // Route by intent
  switch (state.intent) {
    case "order_status":
      return "handle_order";
    case "refund":
      return "handle_refund";
    case "complaint":
      return "human_escalation";
    default:
      return "handle_general";
  }
}

// ======================================
// GRAPH
// ======================================

const supportGraph = new StateGraph(SupportState)
  .addNode("classify", classifyIntent)
  .addNode("handle_order", handleOrderStatus)
  .addNode("handle_refund", handleRefund)
  .addNode("handle_general", handleGeneral)
  .addNode("human_escalation", humanEscalation)
  .addNode("error_recovery", handleError)
  .addEdge(START, "classify")
  .addConditionalEdges("classify", routeByIntent, {
    handle_order: "handle_order",
    handle_refund: "handle_refund",
    handle_general: "handle_general",
    human_escalation: "human_escalation",
    error_recovery: "error_recovery",
  })
  .addEdge("handle_order", END)
  .addEdge("handle_refund", END)
  .addEdge("handle_general", END)
  .addEdge("human_escalation", END)
  .addConditionalEdges(
    "error_recovery",
    (state) => (state.requiresHuman ? "human_escalation" : "classify"),
    {
      human_escalation: "human_escalation",
      classify: "classify",
    }
  );

const checkpointer = new MemorySaver();
const supportAgent = supportGraph.compile({ checkpointer });

// ======================================
// USAGE WITH STREAMING
// ======================================

async function handleCustomerMessage(
  customerId: string,
  message: string,
  threadId: string
) {
  // Look up customer context
  const customer = await lookupCustomer(customerId);

  // Stream the agent's response
  const stream = await supportAgent.stream(
    {
      messages: [{ role: "user", content: message }],
      customerId: customer.id,
      customerTier: customer.tier,
      orderHistory: customer.orders,
    },
    {
      configurable: { thread_id: threadId },
      streamMode: "updates", // Stream node-by-node updates
    }
  );

  // Process streamed updates
  for await (const event of stream) {
    const nodeName = Object.keys(event)[0];
    const nodeOutput = event[nodeName];

    console.log(`[${nodeName}] completed`);

    // Send to frontend via WebSocket, SSE, etc.
    if (nodeOutput.messages) {
      const lastMessage = nodeOutput.messages[nodeOutput.messages.length - 1];
      if (lastMessage.role === "assistant") {
        // Push to client: { type: 'message', content: lastMessage.content }
        console.log(`Agent: ${lastMessage.content}`);
      }
    }
  }
}

// Example usage:
await handleCustomerMessage(
  "CUST-123",
  "Where is my order ORD-7923?",
  "support-thread-001"
);

// ---- PRODUCTION FEATURES DEMONSTRATED ----
//
// 1. CHECKPOINTING: Every state transition is saved. The customer can
//    close the browser and come back -- the conversation continues from
//    where they left off.
//
// 2. HUMAN-IN-THE-LOOP: Premium customer refunds pause for human approval.
//    The agent state is frozen, a human reviews and approves, and the
//    agent resumes exactly where it stopped.
//
// 3. ERROR RECOVERY: Tool failures trigger a retry loop with a maximum
//    retry count. After 3 failures, auto-escalate to a human.
//
// 4. STREAMING: Node-by-node updates are streamed to the frontend.
//    The customer sees real-time progress, not a loading spinner.
//
// 5. INTENT CLASSIFICATION: A fast, cheap model (gpt-4o-mini) classifies
//    intent before routing to specialized handlers. This saves cost
//    by using expensive models only for complex tasks.
//
// 6. SENTIMENT-BASED ESCALATION: Angry premium customers are
//    automatically escalated. The agent doesn't try to handle
//    situations that need a human touch.
//
// This is what production agents look like. Not a single ReAct loop,
// but a graph with routing, error handling, human approval, streaming,
// and state persistence.
```

---

## 13. Projects

### Mini Project: Same Chatbot in 3 Frameworks

**Goal:** Build the same Q&A chatbot in three different frameworks to compare developer
experience, boilerplate, and capability tradeoffs.

**Requirements:**
- A chatbot that answers questions about a knowledge base (use any set of documents)
- RAG-based retrieval with at least one vector store integration
- At least two tools (search documents, get document metadata)
- Conversation memory (remember previous messages in the session)

**Build it in:**
1. Direct API calls (no framework -- raw OpenAI or Anthropic SDK)
2. LangChain/LangGraph
3. Mastra (if working in TypeScript) or OpenAI Agents SDK

**Deliverables:**
- Three working implementations
- A comparison document covering:
  - Lines of code for each implementation
  - Time to build each (track this honestly)
  - What was easy and what was frustrating in each
  - Which would you choose for production and why
  - Which would you choose for a hackathon and why

**Evaluation criteria:**
- All three implementations produce equivalent answers
- Comparison is honest and specific (not "LangChain is bad because internet says so")
- You can articulate when each approach is the right choice

### Medium Project: Production RAG Agent in LangGraph

**Goal:** Build a production-quality RAG agent using LangGraph with all the features a
production deployment needs.

**Requirements:**
- Document ingestion pipeline (at least 3 document types: PDF, Markdown, web pages)
- Vector store integration (Pinecone, Weaviate, pgvector, or Chroma)
- LangGraph state graph with the following nodes:
  - Query understanding (classify query type, extract entities)
  - Retrieval (search vector store with appropriate strategy)
  - Relevance evaluation (grade retrieved documents)
  - Answer generation (synthesize answer from relevant documents)
  - Fallback (web search when knowledge base lacks information)
  - Citation (track and format source citations)
- Checkpointing with PostgresSaver or RedisSaver (not MemorySaver)
- Streaming responses to a simple frontend (Next.js, Express + SSE, or similar)
- Error recovery with retry logic and graceful degradation
- Observability (at minimum: logging every node execution with timing)

**Architecture:**

```
PRODUCTION RAG AGENT GRAPH

START --> query_understanding --> retrieve --> evaluate_relevance
                                                    |
                                          +---------+---------+
                                          |                   |
                                          v                   v
                                    [relevant]          [not_relevant]
                                          |                   |
                                          v                   v
                                     generate            web_search
                                          |                   |
                                          v                   v
                                       cite              generate_from_web
                                          |                   |
                                          v                   v
                                         END                 END
```

**Deliverables:**
- Working LangGraph agent with all specified nodes
- Document ingestion pipeline (can be a separate script)
- Simple frontend showing streaming responses and citations
- Architecture diagram of your graph
- Production checklist covering: What would you add before deploying to real users?

**Evaluation criteria:**
- Agent correctly answers questions from the knowledge base
- Fallback to web search works when knowledge base lacks information
- Checkpointing works (crash the agent mid-execution, restart, verify it resumes)
- Streaming works end-to-end from LangGraph to the frontend
- Error recovery is tested (simulate tool failures, verify graceful handling)

### Advanced Project: Framework Migration from Prototype to Production

**Goal:** Experience the real-world journey of migrating an agent from a prototyping
framework to a production framework.

**Phase 1: Prototype in CrewAI (or OpenAI Agents SDK)**
Build a multi-agent research assistant using CrewAI:
- Research agent: searches the web and reads documents
- Analysis agent: synthesizes information and identifies patterns
- Writer agent: produces a formatted report
- Reviewer agent: checks for accuracy and completeness

Get it working end-to-end. Measure: time to build, token cost per run, output quality.

**Phase 2: Identify Production Gaps**
Try to add production features to your CrewAI prototype:
- Checkpointing (what happens when the crew crashes mid-execution?)
- Streaming (can you stream intermediate results to a frontend?)
- Human-in-the-loop (can you pause for human review before publishing?)
- Cost controls (can you limit total tokens per run?)
- Error recovery (what happens when a tool call fails?)

Document what is possible, what is difficult, and what is impossible.

**Phase 3: Migrate to LangGraph**
Rebuild the same system in LangGraph:
- Each CrewAI agent becomes a node or subgraph
- Task dependencies become edges
- Agent coordination becomes explicit state management
- Add all the production features that were missing

**Phase 4: Compare and Document**
Write a migration guide covering:
- Architecture mapping (CrewAI concepts -> LangGraph concepts)
- What was preserved in migration (agent logic, tool definitions)
- What was added (state management, checkpointing, streaming)
- What was lost (simplicity, speed of development)
- Lines of code comparison
- Token cost comparison (CrewAI's coordination overhead vs LangGraph's efficiency)
- When you would start with CrewAI vs starting with LangGraph

**Evaluation criteria:**
- Both implementations produce equivalent output quality
- LangGraph version has working checkpointing, streaming, and error recovery
- Migration guide is specific and actionable (not generic advice)
- Cost comparison includes actual token counts, not estimates

---

## 14. Interview Questions

### Conceptual Questions

**1. Why do agent frameworks exist? When should you not use one?**

Frameworks exist to solve recurring production problems: state management, checkpointing,
streaming, error recovery, human-in-the-loop, and observability. You should not use a
framework for simple agents (direct API calls are cleaner), for learning (build from
scratch first to understand what frameworks do), or when the framework's patterns do not
match your problem (forcing a graph model onto a simple sequential flow adds complexity
without benefit).

**2. Explain the difference between LangChain and LangGraph. Why did LangGraph emerge?**

LangChain is a utility library for composing LLM components (models, prompts, chains,
parsers). LangGraph is an orchestration framework for building stateful agent workflows
as directed graphs. LangGraph emerged because LangChain's AgentExecutor was too opaque
for production -- it hid the agent loop behind abstractions, making it hard to debug,
checkpoint, or customize. LangGraph makes the flow explicit: every node, edge, and state
transition is visible and controllable. The analogy is jQuery vs React -- jQuery manipulates
the DOM imperatively, React manages it declaratively with a state model. LangChain chains
operations imperatively, LangGraph manages them declaratively as a graph.

**3. What is checkpointing and why is it critical for production agents?**

Checkpointing is saving the complete agent state at every step of execution so the agent
can resume from the last saved point if it fails, times out, or needs human input. Without
checkpointing, a failure at step 47 of 50 means re-running all 47 steps from scratch --
wasting time, money, and producing potentially different results. Checkpointing enables
three critical capabilities: crash recovery (resume after failures), human-in-the-loop
(pause for approval, resume later), and conversation continuity (user closes browser and
returns). LangGraph is the only major framework with mature checkpointing as of mid-2026.

**4. Compare CrewAI's role-based approach to LangGraph's graph-based approach for
multi-agent systems. When would you choose each?**

CrewAI models multi-agent systems as teams of people: each agent has a role, goal, and
backstory. Tasks are assigned to agents, and coordination happens through natural language.
LangGraph models multi-agent systems as computation graphs: each agent is a node, and
transitions are explicit edges with conditional routing.

Choose CrewAI when: prototyping quickly, the team metaphor fits naturally (research ->
write -> review), non-technical stakeholders need to understand the system, and production
reliability requirements are moderate.

Choose LangGraph when: building for production, you need checkpointing and streaming,
coordination logic is complex (conditional loops, parallel execution), you need
deterministic behavior, and you need fine-grained cost control.

**5. What is the N+M problem that MCP solves, and how does framework MCP support
affect your framework choice?**

The N+M problem is that without MCP, N AI clients times M tools requires N*M custom
integrations. MCP standardizes the interface so each client and each tool only needs one
integration (N+M total). For framework selection, MCP support matters because it determines
how easily your agent can leverage the growing ecosystem of MCP servers. Mastra has native
MCP client support. LangChain and LangGraph support MCP through plugins. CrewAI and
AutoGen have community-contributed MCP integrations. The OpenAI Agents SDK and PydanticAI
do not have native MCP support, requiring manual integration.

**6. You are building an agent that needs to process 1000 documents, generate analysis
for each, and produce a summary report. Which framework and architecture?**

This is a batch processing pipeline, not a conversational agent. The key requirements are:
parallelism (process documents concurrently), fault tolerance (one failure should not
kill the entire job), progress tracking (know which documents are done), and cost
management (1000 LLM calls adds up).

Best choice: LangGraph. Define a graph with nodes for document processing, analysis, and
summarization. Use LangGraph's map-reduce pattern to process documents in parallel.
Checkpointing ensures that if the job fails at document 743, it resumes from 742.

Alternative: A custom pipeline with direct API calls and your own job queue (Bull, BullMQ)
might be simpler if you do not need the graph model. Sometimes the best framework is no
framework.

Avoid: CrewAI (not designed for batch processing), AutoGen (conversation model does not
fit), OpenAI Agents SDK (no batch support).

### Architecture and Design Questions

**7. Design a multi-agent customer support system. Which framework would you use
and why? How would you handle escalation to human agents?**

Framework: LangGraph. Reasoning:
- Checkpointing is essential -- support conversations span hours or days
- Human-in-the-loop via interrupt() handles escalation natively
- State graph makes routing logic explicit and debuggable
- Streaming lets the customer see real-time progress

Architecture:
- Triage node: classify intent and sentiment (fast, cheap model)
- Routing edge: direct to appropriate handler based on classification
- Handler nodes: order status, refund, billing, general inquiry
- Escalation node: triggered by angry sentiment, complex issues, or agent uncertainty
- Human-in-the-loop: interrupt() pauses the agent, presents context to human agent,
  resumes with human decision

Escalation handling:
1. Automatic escalation triggers: angry sentiment + premium customer, 3+ failed tool
   calls, customer explicitly asks for a human, confidence score below threshold
2. The interrupt() mechanism saves full conversation state
3. Human agent sees the conversation history, classification, and recommended action
4. Human can approve/modify the agent's recommendation or take over entirely
5. After human input, the agent can resume autonomously or stay in human mode

**8. How would you evaluate whether to migrate from LangChain to LangGraph for an
existing production application?**

Evaluation framework:
1. **Pain inventory**: List specific production issues (crashes without recovery, no
   streaming, debugging is hard, state management is ad-hoc). If you have fewer than 3
   serious issues, migration may not be worth it.

2. **Feature gap analysis**: What does LangGraph offer that you need? Checkpointing?
   Human-in-the-loop? Streaming? If you only need one feature, maybe add it without
   migrating the entire framework.

3. **Migration cost**: Map your LangChain chains to LangGraph nodes. Each chain step
   becomes a node. Chain composition becomes edges. Agent loops become conditional edges.
   Estimate the engineering effort.

4. **Risk assessment**: What breaks during migration? Test coverage, deployment pipeline,
   monitoring, team knowledge. A migration with inadequate test coverage is dangerous.

5. **Incremental path**: Can you migrate one component at a time? Use LangGraph for new
   features while keeping existing LangChain code? Gradual migration is almost always
   better than big-bang rewrites.

Decision rule: Migrate if production pain is significant AND migration can be done
incrementally AND the team has capacity for the learning curve.

**9. Explain the tradeoff between framework abstraction level and debuggability.
Give examples from at least three frameworks.**

High abstraction (hides more, easier to start, harder to debug):
- CrewAI: Agents negotiate via natural language behind the scenes. When an agent makes
  a wrong decision, you read conversation logs to understand why. Debugging is reading
  chat transcripts.
- LangChain: LCEL chains compose multiple transformations. When output is wrong, you
  trace through Runnable -> RunnableSequence -> BaseChatModel -> ChatOpenAI. Five
  abstraction layers between your code and the API call.

Medium abstraction (balanced):
- LangGraph: The graph model is an abstraction, but every node and edge is explicit.
  When something goes wrong, you know which node failed and what state it had. Debugging
  is following a path through a visible graph.
- OpenAI Agents SDK: Minimal abstraction. Agent is a system prompt + tools. When something
  goes wrong, you read the trace. The framework is small enough to read entirely.

Low abstraction (nothing hidden, more work, easy to debug):
- Direct API calls: No framework means no mystery. When something goes wrong, you read
  your code. But you also have no checkpointing, no streaming infrastructure, no error
  recovery -- you built it all yourself, and your bugs are your own.

The sweet spot for most production applications is medium abstraction -- enough to save
development time, little enough to maintain debuggability. LangGraph hits this sweet spot
for complex agents. OpenAI Agents SDK hits it for simple agents.

**10. You need to build an agent that works with both TypeScript and Python teams.
How do you choose a framework?**

The challenge is that no framework is equally mature in both languages. Options:

Option A: LangGraph. Both TypeScript and Python SDKs exist. The Python SDK is more mature,
but the TypeScript SDK covers core functionality. Teams share the same graph model and
concepts. Risk: TypeScript team hits missing features.

Option B: Framework-agnostic architecture. Define your agent architecture (graph, state
schema, node contracts) as a specification. Python team implements with LangGraph or
PydanticAI. TypeScript team implements with Mastra or direct API calls. Shared contract,
different implementations. Risk: Divergent behavior between implementations.

Option C: API-first. Build the agent as a service with a REST/gRPC API. The implementation
language does not matter to consumers. Both teams integrate with the agent API rather than
the framework directly. Risk: Added network hop, service management overhead.

Best choice depends on context: If both teams build agents, Option A (shared framework).
If one team builds agents and the other consumes, Option C (API-first). If teams work
independently, Option B (shared contract).

**11. How do you handle framework version upgrades in production? What is your
strategy for managing breaking changes?**

Strategy:
1. **Pin versions**: Never use latest. Pin exact versions in package.json or
   requirements.txt. Update deliberately, not accidentally.

2. **Read changelogs**: Before upgrading, read the changelog for breaking changes.
   LangChain is notorious for breaking changes between minor versions. LangGraph is
   more stable but still evolving.

3. **Integration tests**: Have tests that exercise your agent end-to-end with expected
   inputs and outputs. Run these before and after upgrading. If output changes, investigate.

4. **Abstraction layer**: Wrap framework-specific code in your own interfaces. If LangGraph
   changes its API, you update your wrapper, not every file that uses LangGraph. This is the
   same pattern as wrapping a database driver -- decouple your code from the dependency.

5. **Staged rollout**: Upgrade in staging first. Run for a week. Compare outputs to
   production. Only promote to production if no regressions.

6. **Fallback plan**: If the upgrade breaks something in production, have a rollback
   plan. Container image rollback, feature flags, or blue-green deployment.

**12. Compare the observability capabilities of LangGraph (LangSmith), OpenAI Agents
SDK (built-in tracing), and PydanticAI (Logfire). What would you choose for a
production deployment?**

LangSmith (LangGraph):
- Most comprehensive. Traces every node execution, LLM call, tool invocation, and state
  transition automatically.
- Includes evaluation tools for measuring agent quality over time.
- Drawback: Proprietary SaaS. Data leaves your infrastructure. Pricing scales with traces.
- Best for: Teams that want the best observability and can accept a SaaS dependency.

OpenAI Agents SDK Tracing:
- Automatic span creation for every agent run.
- Exports to any OpenTelemetry backend (Datadog, Grafana, Honeycomb, etc.).
- Drawback: Less rich metadata than LangSmith. No built-in evaluation.
- Best for: Teams that already have an OpenTelemetry stack and want framework-native tracing.

PydanticAI Logfire:
- Built by the Pydantic team. Deep integration with PydanticAI's type system.
- Shows validated vs. failed outputs, retry attempts, and type mismatches.
- Drawback: Newest, smallest community, Python only.
- Best for: Teams using PydanticAI that want type-aware observability.

For production, the choice depends on your existing infrastructure. If you already use
Datadog or Grafana, choose a framework that exports to OpenTelemetry (Agents SDK or add
custom exporters to LangGraph). If you are starting fresh and using LangGraph, LangSmith
is the fastest path to observability. The worst choice is no observability at all.

### Scenario-Based Questions

**13. Your team built a CrewAI prototype that works great in demos but fails
unpredictably in production. The CTO wants it fixed in 2 weeks. What do you do?**

Week 1: Stabilize without migrating.
1. Add comprehensive logging to every agent interaction. You cannot fix what you cannot see.
2. Identify the top 3 failure modes from logs (likely: agent loops, tool failures, context
   window overflow).
3. Add retry logic around tool calls with exponential backoff.
4. Add token counting and circuit breakers (kill the crew if total tokens exceed threshold).
5. Add input validation before the crew starts (reject malformed inputs early).
6. Pin the model version (model updates can change behavior).

Week 2: Evaluate and plan.
1. Run the stabilized version for 3-5 days. Measure failure rate, token cost, latency.
2. If failure rate is now acceptable (<5%), ship it with monitoring and plan a LangGraph
   migration for the next quarter.
3. If failure rate is still high, identify which specific failures LangGraph would solve
   (checkpointing for crashes, deterministic routing for loops, state management for
   context overflow).
4. Present the CTO with data: "Stabilization reduced failures from X% to Y%. Full
   reliability requires migration to LangGraph, estimated at Z weeks."

Never promise a framework migration in 2 weeks. Framework migrations always take longer
than estimated because the hard part is not the code -- it is understanding every edge
case the old system handled.

**14. You are evaluating frameworks for a startup that will build multiple AI products.
How do you choose a framework that works across products?**

Start with LangGraph as the platform framework. Reasoning:
1. It handles the widest range of use cases (simple agents to complex multi-agent systems).
2. Checkpointing, streaming, and observability are needs every production product will have.
3. The graph model is flexible enough for different agent architectures.
4. The team learns one framework that scales across products.

Add specialized frameworks where needed:
- LlamaIndex for products that are RAG-heavy (document Q&A, knowledge bases).
- Mastra for products where TypeScript DX matters more than production features.
- Direct API calls for simple products that do not need a framework.

Avoid framework diversity for its own sake. Every framework the team knows is a maintenance
burden. Three products on three frameworks means three learning curves, three upgrade paths,
three sets of expertise. Standardize on one primary framework and add others only when the
primary framework genuinely cannot handle the use case.

---

## 15. Common Mistakes

### Mistake 1: Choosing a Framework Before Understanding the Problem

**The mistake:** Starting with "we should use LangGraph" instead of "what does our agent
need to do?" This leads to over-engineering simple problems or under-engineering complex ones.

**The fix:** List your agent's requirements first: Does it need checkpointing? Streaming?
Multi-agent coordination? Human-in-the-loop? How many tools? What is the expected
conversation length? Then match requirements to frameworks. A simple chatbot with three
tools does not need LangGraph. A complex multi-step workflow does not work without it.

### Mistake 2: Using CrewAI for Production Without Adding Reliability

**The mistake:** Deploying a CrewAI prototype to production because "it works in testing."
CrewAI is excellent for prototyping but lacks production essentials: checkpointing, streaming,
error recovery, and deterministic behavior.

**The fix:** Use CrewAI for validation and prototyping. When the concept is proven, migrate
to LangGraph for production. Or add your own reliability layer on top of CrewAI: retry logic,
token budgets, output validation, and monitoring. Budget the engineering time for these
additions upfront.

### Mistake 3: Over-Abstracting with LangChain

**The mistake:** Using LangChain abstractions for everything, including cases where direct
API calls are simpler. A common pattern is wrapping a single OpenAI API call in a
ChatOpenAI -> ChatPromptTemplate -> AgentExecutor chain that adds complexity without benefit.

**The fix:** Ask: "What does this abstraction give me that a direct API call does not?" If
the answer is nothing (or just "consistency with the rest of our codebase"), use the direct
API call. Use LangChain when you genuinely need its features: model swapping, LCEL
composition, or ecosystem integrations. Do not use it as a default.

### Mistake 4: Ignoring Token Costs in Multi-Agent Frameworks

**The mistake:** Building a CrewAI crew or AutoGen group chat with five agents and not
tracking token consumption. Each agent-to-agent message includes the full conversation
history. A five-agent crew working on a complex task can consume 500K+ tokens per run at
costs of several dollars.

**The fix:** Add token tracking from day one. Set token budgets per agent and per crew run.
Use cheaper models (gpt-4o-mini, Claude Haiku) for coordination and classification. Reserve
expensive models for final generation. Monitor cost per run as a core metric alongside
quality and latency.

### Mistake 5: Not Testing Framework Upgrades Before Deploying

**The mistake:** Running `npm update` or `pip install --upgrade` on a framework and
deploying without testing. LangChain and LangGraph are still evolving and regularly
introduce breaking changes in minor versions.

**The fix:** Pin exact versions. Test upgrades in a staging environment. Have integration
tests that verify agent behavior (not just that it does not crash, but that it produces
correct outputs). Read the changelog before upgrading. If a major version changes the API,
evaluate whether the migration is worth the effort or whether staying on the current version
is acceptable.

### Mistake 6: Building Multi-Agent When Single-Agent Suffices

**The mistake:** Using CrewAI or LangGraph subgraphs to create a multi-agent system for
a task that a single well-prompted agent can handle. Multi-agent adds coordination
overhead, token cost, latency, and complexity. If a single agent with the right tools
can do the job, adding more agents makes it worse, not better.

**The fix:** Start with a single agent. Add tools until the tool list exceeds 15-20 or the
system prompt exceeds the model's effective context. Only then split into multiple agents.
The threshold for multi-agent is: "this agent is doing too many things and its performance
is degrading because of it." Not: "multi-agent sounds cool."

### Mistake 7: Ignoring Framework Lock-in Until Migration Time

**The mistake:** Building deeply on a framework without creating any abstraction boundary.
Every file imports framework-specific types. Every function signature includes framework
objects. When you need to migrate (and you will eventually), every file must change.

**The fix:** Wrap framework-specific code in your own interfaces. Your business logic should
not import LangGraph types directly. Instead, create your own Agent interface, your own
State type, your own Tool definition format. Your wrapper translates these into framework-
specific types. When you migrate frameworks, you update the wrapper, not the business logic.
This is the repository pattern applied to agent frameworks.

---

## 16. Production Considerations

### Framework-Specific Deployment

**LangGraph in Production:**
- Deploy as a LangGraph Platform service or self-hosted with Docker
- Use PostgresSaver for checkpointing (not MemorySaver -- that is in-memory only)
- Configure Redis for caching frequently accessed state
- Set up LangSmith for traces, or export to your own OpenTelemetry backend
- Implement health checks that verify the graph compiles and connects to checkpointer
- Monitor: node execution time, total tokens per run, checkpoint size, error rate per node

**CrewAI in Production (if you must):**
- Wrap crew execution in a try/catch with comprehensive error reporting
- Add token budgets: kill the crew if total consumption exceeds threshold
- Implement output validation: verify the crew's final output matches expected schema
- Log every agent interaction for post-hoc debugging
- Run crews in isolated processes to prevent memory leaks from affecting other services
- Consider: Is this actually ready for production, or should you migrate to LangGraph?

**OpenAI Agents SDK in Production:**
- Implement your own state persistence (the SDK does not provide it)
- Use the built-in tracing and export to your observability stack
- Set up guardrails for every production agent (input validation, output sanitization)
- Monitor handoff patterns: are customers being routed correctly?
- Have a fallback for when OpenAI's API is down (the SDK is tightly coupled to OpenAI)

### Cost Management Across Frameworks

```
COST COMPARISON (approximate, per complex task execution)

+------------------+----------+------------------+---------------------+
| Framework        | LLM Calls| Overhead Calls   | Relative Cost       |
+------------------+----------+------------------+---------------------+
| Direct API       | 3-5      | 0                | 1x (baseline)       |
+------------------+----------+------------------+---------------------+
| LangGraph        | 4-7      | 1-2 (routing)    | 1.2-1.5x            |
+------------------+----------+------------------+---------------------+
| OpenAI SDK       | 3-6      | 0-1 (handoffs)   | 1.1-1.3x            |
+------------------+----------+------------------+---------------------+
| CrewAI           | 8-15     | 5-10 (coord.)    | 2-4x                |
+------------------+----------+------------------+---------------------+
| AutoGen          | 10-20    | 5-15 (chat)      | 3-5x                |
+------------------+----------+------------------+---------------------+
| LlamaIndex       | 3-5      | 1-3 (indexing)   | 1.2-1.5x            |
+------------------+----------+------------------+---------------------+

Note: These are rough estimates. Actual costs depend heavily on the
specific task, model used, and configuration. Measure your own costs.
```

### Monitoring and Alerting

Every production agent deployment should monitor:

1. **Latency:** P50, P95, P99 response times per node and end-to-end
2. **Token consumption:** Per run, per user, per day. Alert on spikes.
3. **Error rate:** Per node type. A spike in tool errors may indicate an API outage.
4. **Checkpoint size:** Growing checkpoints may indicate state management issues.
5. **Human escalation rate:** If this climbs, the agent may be degrading.
6. **User satisfaction:** CSAT scores, conversation completion rates, retry rates.

### Security Considerations

Framework-specific security concerns:

- **LangChain/LangGraph:** Prompt injection through document content in RAG. Validate
  retrieved documents before injecting into prompts.
- **CrewAI:** Agents can be prompt-injected through tool outputs. One compromised tool
  can influence all agents in the crew.
- **AutoGen/AG2:** Code execution is the biggest risk. Always use Docker sandboxing.
  Never execute LLM-generated code in the host environment.
- **OpenAI Agents SDK:** Guardrails are your defense. Use them for every production agent.
  But guardrails are probabilistic -- they catch most attacks, not all.
- **All frameworks:** Never put secrets in system prompts. Never let the LLM see API keys.
  Validate all tool inputs before execution. Rate-limit tool calls per session.

---

## 17. Further Reading

### Framework Documentation
- LangGraph: https://langchain-ai.github.io/langgraph/
- LangChain: https://js.langchain.com/ (TypeScript) and https://python.langchain.com/
- LlamaIndex: https://docs.llamaindex.ai/
- CrewAI: https://docs.crewai.com/
- AutoGen/AG2: https://ag2.ai/
- OpenAI Agents SDK: https://openai.github.io/openai-agents-python/
- PydanticAI: https://ai.pydantic.dev/
- Mastra: https://mastra.ai/docs

### Comparative Resources
- "Building Effective Agents" by Anthropic -- framework-agnostic best practices
- LangChain vs LangGraph migration guide (official LangChain documentation)
- "Choosing the Right Agent Framework" series on the LangChain blog
- Framework benchmarks on GitHub (search "agent-framework-benchmark")

### Production Deployment
- LangGraph Platform documentation (deployment, scaling, monitoring)
- LangSmith documentation (tracing, evaluation, testing)
- "Production AI Agents" patterns from major cloud providers (AWS, GCP, Azure)

### Community
- LangChain Discord (largest agent framework community)
- CrewAI Discord (fastest growing community)
- r/LangChain and r/LocalLLaMA subreddits
- Agent framework channels on AI-focused Discords (Latent Space, AI Engineer)

---

**Module 10 is complete.** You now understand every major agent framework in the 2026
ecosystem -- what each does, how each works, when to use each, and when to avoid each.
More importantly, you know how to evaluate new frameworks as they emerge (and they will --
the landscape changes every few months).

The key insight from this module: **frameworks are tools, not religions.** The right
framework is the one that solves your specific problem with the least overhead. Sometimes
that is LangGraph. Sometimes that is direct API calls. Sometimes it is CrewAI for a
prototype that you will rebuild in LangGraph later. The judgment to make that call
correctly is worth more than expertise in any single framework.

**Next Module:** Module 11 -- Evaluation and Testing -- where you learn how to measure
whether your agents actually work, regardless of which framework you built them with.

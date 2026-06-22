# Learning Roadmap

**How To Build AI Agents That Actually Work**

A structured path from "I know web development" to "I build production AI agent systems."

---

## Visual Roadmap

```
                    HOW TO BUILD AI AGENTS THAT ACTUALLY WORK
                    ==========================================

    Week 1-2              Week 3-5              Week 6-8
    ┌─────────────┐       ┌─────────────┐       ┌─────────────┐
    │  PHASE 1    │       │  PHASE 2    │       │  PHASE 3    │
    │ FOUNDATIONS  │──────>│ CORE AGENT  │──────>│   AGENT     │
    │             │       │   SKILLS    │       │ARCHITECTURE │
    │ M1: LLMs    │       │ M4: Tools   │       │ M7: Multi-  │
    │ M2: Prompts │       │ M5: Memory  │       │     Agent   │
    │ M3: First   │       │ M6: RAG     │       │ M8: Planning│
    │     Agent   │       │             │       │ M9: Comms   │
    └─────────────┘       └─────────────┘       └─────────────┘
          │                     │                     │
          ▼                     ▼                     ▼
    ┌─ CHECKPOINT ─┐     ┌─ CHECKPOINT ─┐     ┌─ CHECKPOINT ─┐
    │ Build a basic │     │ Agent with   │     │ Multi-agent  │
    │ agent from    │     │ tools, memory│     │ system that  │
    │ scratch       │     │ and RAG      │     │ collaborates │
    └───────────────┘     └──────────────┘     └──────────────┘

    Week 9-11             Week 12-14            Week 15-17
    ┌─────────────┐       ┌─────────────┐       ┌─────────────┐
    │  PHASE 4    │       │  PHASE 5    │       │  PHASE 6    │
    │ FRAMEWORKS  │──────>│ PRODUCTION  │──────>│  SCALE &    │
    │ & QUALITY   │       │ ENGINEERING │       │  BUSINESS   │
    │             │       │             │       │             │
    │ M10: Frame- │       │ M13: Deploy │       │ M16: Cost   │
    │      works  │       │ M14: Observe│       │      Eng.   │
    │ M11: Eval   │       │ M15: Perf   │       │ M17: AI     │
    │ M12: Safety │       │             │       │     Products│
    └─────────────┘       └─────────────┘       └─────────────┘
          │                     │                     │
          ▼                     ▼                     ▼
    ┌─ CHECKPOINT ─┐     ┌─ CHECKPOINT ─┐     ┌─ CHECKPOINT ─┐
    │ Evaluated    │     │ Deployed     │     │ Cost-optimized│
    │ agent with   │     │ agent with   │     │ AI product   │
    │ guardrails   │     │ monitoring   │     │ with UX      │
    └───────────────┘     └──────────────┘     └──────────────┘

                        Week 18-22
                    ┌─────────────────┐
                    │     PHASE 7     │
                    │    CAPSTONE     │
                    │                 │
                    │  M18: Full      │
                    │  Production     │
                    │  Agent System   │
                    └────────┬────────┘
                             │
                             ▼
                    ┌─────────────────┐
                    │   AI ENGINEER   │
                    │   READY FOR     │
                    │   PRODUCTION    │
                    └─────────────────┘
```

---

## Phase 1: Foundations (Weeks 1-2)

**Goal:** Understand how LLMs work, write effective prompts, and build your first agent from scratch.

### Module 1: LLM Foundations for Agent Developers

**Time Estimate:** 5-7 hours

**What You Will Learn:**
- How transformer models generate text (intuition, not math)
- Tokenization and why it matters for cost and performance
- Temperature, top-p, and other generation parameters
- Model comparison: GPT-4o vs Claude 3.5 Sonnet vs open-source
- The context window: what it is, why it matters, how to manage it
- API basics: authentication, rate limits, error handling

**Key Deliverable:** A model selection decision matrix you can use for any project.

**Skills Acquired:**
- [ ] Can explain how LLMs generate tokens
- [ ] Can calculate token costs for a given task
- [ ] Can choose the right model for a given use case
- [ ] Can make API calls to OpenAI and Anthropic

### Module 2: Prompt Engineering That Scales

**Time Estimate:** 6-8 hours

**What You Will Learn:**
- Systematic prompt design (not guesswork)
- Few-shot, chain-of-thought, and structured output prompting
- Prompt templates and variable injection
- Version control for prompts
- Automated prompt testing and regression detection
- System prompts vs user prompts: architectural implications

**Key Deliverable:** A reusable prompt library with automated tests.

**Skills Acquired:**
- [ ] Can write prompts that produce consistent, structured output
- [ ] Can test prompts systematically
- [ ] Can version and manage prompts as code
- [ ] Can debug prompt failures methodically

### Module 3: Your First AI Agent

**Time Estimate:** 8-10 hours

**What You Will Learn:**
- What makes something an "agent" vs a "chain" vs a "chatbot"
- The agent loop: perceive, reason, act, observe
- Building an agent from scratch with zero frameworks
- Parsing LLM output into structured actions
- Error recovery and retry logic
- When to stop: exit conditions and loop detection

**Key Deliverable:** A working agent that can research topics and write summaries, built without any framework.

**Skills Acquired:**
- [ ] Can implement the core agent loop from scratch
- [ ] Can parse LLM outputs into executable actions
- [ ] Can handle agent failures gracefully
- [ ] Understand the agent abstraction deeply enough to debug any framework

### Phase 1 Milestone

> **Checkpoint:** You can build a basic AI agent from scratch using only an LLM API, with proper error handling and structured output. You understand the fundamentals well enough to learn any framework quickly.

---

## Phase 2: Core Agent Skills (Weeks 3-5)

**Goal:** Give your agents superpowers -- tools, memory, and knowledge retrieval.

### Module 4: Tool Use and Function Calling

**Time Estimate:** 8-10 hours

**What You Will Learn:**
- OpenAI function calling and Anthropic tool use
- Designing tool interfaces that LLMs can use reliably
- Tool validation, error handling, and sandboxing
- Building tool registries and dynamic tool loading
- Chaining tool calls for complex workflows
- Security considerations: what tools should agents never have

**Key Deliverable:** An agent with 10+ tools that can interact with APIs, databases, and the file system.

**Skills Acquired:**
- [ ] Can define tool schemas that LLMs use correctly
- [ ] Can build secure tool execution pipelines
- [ ] Can chain tools for multi-step workflows
- [ ] Can handle tool failures without crashing the agent

### Module 5: Memory Systems

**Time Estimate:** 8-10 hours

**What You Will Learn:**
- Short-term memory: conversation context management
- Long-term memory: persistent storage and retrieval
- Episodic memory: learning from past interactions
- Working memory: active task context
- Memory compression and summarization
- Memory architectures: when to use what

**Key Deliverable:** A memory system with short-term, long-term, and episodic memory that persists across sessions.

**Skills Acquired:**
- [ ] Can implement conversation memory with context window management
- [ ] Can build persistent memory with vector storage
- [ ] Can implement memory retrieval that actually improves agent performance
- [ ] Can manage memory costs (storage and retrieval tokens)

### Module 6: Retrieval-Augmented Generation (RAG)

**Time Estimate:** 10-12 hours

**What You Will Learn:**
- Document ingestion and chunking strategies
- Embedding models: selection, fine-tuning, and cost
- Vector databases: Pinecone, ChromaDB, pgvector
- Retrieval strategies: similarity search, hybrid search, reranking
- RAG evaluation: precision, recall, faithfulness
- Advanced RAG: recursive retrieval, query decomposition, self-RAG
- Production RAG: caching, incremental updates, monitoring

**Key Deliverable:** A production RAG pipeline that can answer questions from a large document corpus with measurable accuracy.

**Skills Acquired:**
- [ ] Can build an end-to-end RAG pipeline
- [ ] Can evaluate RAG quality with metrics
- [ ] Can optimize chunking and retrieval for specific use cases
- [ ] Can deploy a RAG system that handles updates and scale

### Phase 2 Milestone

> **Checkpoint:** You can build agents with tools, persistent memory, and knowledge retrieval. Your agents can interact with external systems, remember past conversations, and answer questions from large document sets.

---

## Phase 3: Agent Architecture (Weeks 6-8)

**Goal:** Design and build systems where multiple agents work together on complex tasks.

### Module 7: Multi-Agent Systems

**Time Estimate:** 10-12 hours

**What You Will Learn:**
- Single agent vs multi-agent: when and why
- Agent roles: manager, worker, critic, specialist
- Orchestration patterns: sequential, parallel, hierarchical
- Task delegation and result aggregation
- Conflict resolution when agents disagree
- Shared state and resource management

**Key Deliverable:** A multi-agent system where a manager agent delegates tasks to specialist agents and synthesizes their outputs.

**Skills Acquired:**
- [ ] Can design multi-agent architectures for complex problems
- [ ] Can implement agent orchestration patterns
- [ ] Can handle inter-agent conflicts and failures
- [ ] Can evaluate when multi-agent adds value vs over-engineering

### Module 8: Planning and Reasoning

**Time Estimate:** 8-10 hours

**What You Will Learn:**
- Task decomposition: breaking complex goals into steps
- Plan generation and validation
- ReAct (Reasoning + Acting) pattern
- Tree-of-thought and graph-based reasoning
- Self-reflection and plan revision
- Handling ambiguity and incomplete information

**Key Deliverable:** An agent that can take a complex, multi-step task, create a plan, execute it, and revise the plan when things go wrong.

**Skills Acquired:**
- [ ] Can implement planning agents that decompose complex tasks
- [ ] Can build self-correcting agents that revise plans on failure
- [ ] Can evaluate planning quality and reasoning depth
- [ ] Can choose the right reasoning pattern for a given problem

### Module 9: Agent Communication Protocols

**Time Estimate:** 6-8 hours

**What You Will Learn:**
- Structured messaging between agents
- The Model Context Protocol (MCP): architecture and usage
- Agent handoff patterns: when and how to transfer control
- Shared context and state synchronization
- Protocol design: schemas, validation, versioning
- Integration with external systems via standardized protocols

**Key Deliverable:** A multi-agent system using MCP for structured communication with clean handoffs between agents.

**Skills Acquired:**
- [ ] Can implement structured agent-to-agent communication
- [ ] Can use MCP to connect agents to external tools and services
- [ ] Can design communication protocols for agent systems
- [ ] Can handle protocol versioning and backward compatibility

### Phase 3 Milestone

> **Checkpoint:** You can design and build multi-agent systems with planning, reasoning, and structured communication. Your agents can collaborate on complex tasks, recover from failures, and communicate via standardized protocols.

---

## Phase 4: Frameworks and Quality (Weeks 9-11)

**Goal:** Master the major frameworks, build evaluation pipelines, and implement safety guardrails.

### Module 10: Agent Frameworks Deep Dive

**Time Estimate:** 10-12 hours

**What You Will Learn:**
- LangChain and LangChain.js: chains, agents, and tools
- LangGraph: stateful, graph-based agent workflows
- CrewAI: role-based multi-agent orchestration
- AutoGen: conversational agent teams
- Vercel AI SDK: streaming and UI integration
- Framework comparison: strengths, weaknesses, and when to go frameworkless

**Key Deliverable:** The same agent system built in three different frameworks, with a comparison analysis.

**Skills Acquired:**
- [ ] Can build agents with LangChain, LangGraph, CrewAI, and AutoGen
- [ ] Can evaluate which framework fits a given use case
- [ ] Can migrate between frameworks when needed
- [ ] Can identify when a framework is adding complexity without value

### Module 11: Evaluation and Testing

**Time Estimate:** 8-10 hours

**What You Will Learn:**
- Why AI testing is fundamentally different from traditional testing
- Eval datasets: creation, curation, and maintenance
- Automated evaluation metrics: relevance, faithfulness, coherence
- LLM-as-judge evaluation patterns
- Regression testing for non-deterministic systems
- A/B testing agent behaviors
- Continuous evaluation in production

**Key Deliverable:** An automated eval pipeline that tests agent quality on every code change.

**Skills Acquired:**
- [ ] Can create meaningful eval datasets for agent systems
- [ ] Can implement automated quality gates in CI/CD
- [ ] Can detect and debug agent regressions
- [ ] Can measure agent quality with reproducible metrics

### Module 12: Safety, Guardrails, and Alignment

**Time Estimate:** 6-8 hours

**What You Will Learn:**
- Input validation: prompt injection, jailbreaking, data poisoning
- Output filtering: harmful content, PII leakage, hallucination detection
- Constitutional AI patterns for self-governing agents
- Rate limiting and abuse prevention
- Audit logging and compliance
- Human-in-the-loop patterns for high-stakes decisions

**Key Deliverable:** A guardrail system that validates inputs, filters outputs, and logs decisions for audit.

**Skills Acquired:**
- [ ] Can implement input validation that blocks prompt injection
- [ ] Can build output filters that catch harmful or incorrect content
- [ ] Can design human-in-the-loop workflows for sensitive actions
- [ ] Can audit agent decisions for compliance

### Phase 4 Milestone

> **Checkpoint:** You can build agents with any major framework, test them systematically, and protect them with production-grade safety guardrails. You know when to use a framework and when to build from scratch.

---

## Phase 5: Production Engineering (Weeks 12-14)

**Goal:** Deploy, monitor, and optimize agent systems in production environments.

### Module 13: Deployment and Infrastructure

**Time Estimate:** 8-10 hours

**What You Will Learn:**
- Containerizing agent systems with Docker
- Serverless deployment: AWS Lambda, Vercel Edge Functions
- Queue-based architectures for long-running agent tasks
- Database setup: PostgreSQL for state, Redis for caching, vector DB for RAG
- Environment management: dev, staging, production
- Scaling strategies: horizontal scaling, load balancing, auto-scaling
- Infrastructure as code for agent deployments

**Key Deliverable:** A fully containerized agent system deployed to a cloud environment with CI/CD.

**Skills Acquired:**
- [ ] Can containerize and deploy agent systems
- [ ] Can design infrastructure for long-running agent tasks
- [ ] Can implement CI/CD for agent deployments
- [ ] Can scale agent systems based on load

### Module 14: Observability and Debugging

**Time Estimate:** 8-10 hours

**What You Will Learn:**
- Tracing: following a request through a multi-agent system
- Structured logging for non-deterministic systems
- Monitoring dashboards: latency, cost, quality, errors
- Debugging strategies for non-reproducible issues
- LangSmith and Helicone for LLM observability
- Alerting and incident response for agent systems
- Replay and time-travel debugging

**Key Deliverable:** A monitoring dashboard that tracks agent performance, cost, and quality in real time.

**Skills Acquired:**
- [ ] Can trace requests through complex agent systems
- [ ] Can build monitoring dashboards for agent metrics
- [ ] Can debug non-deterministic agent failures
- [ ] Can set up alerting for agent quality degradation

### Module 15: Performance Optimization

**Time Estimate:** 6-8 hours

**What You Will Learn:**
- Latency profiling: where time goes in agent systems
- Streaming responses for better UX
- Caching strategies: prompt caching, response caching, embedding caching
- Batch processing for throughput optimization
- Parallel tool execution
- Model distillation: using smaller models where possible
- Edge deployment for latency-sensitive applications

**Key Deliverable:** An optimized agent system with measured latency improvements and caching.

**Skills Acquired:**
- [ ] Can profile and optimize agent latency
- [ ] Can implement effective caching strategies
- [ ] Can stream agent responses for real-time UX
- [ ] Can choose between latency and cost trade-offs

### Phase 5 Milestone

> **Checkpoint:** You can deploy agent systems to production with full observability, debug non-deterministic issues, and optimize for performance. Your agents run reliably at scale with proper monitoring and alerting.

---

## Phase 6: Scale and Business (Weeks 15-17)

**Goal:** Build cost-effective AI products that users trust and will pay for.

### Module 16: Cost Engineering for AI Systems

**Time Estimate:** 6-8 hours

**What You Will Learn:**
- Token economics: understanding and predicting costs
- Model routing: using the cheapest model that works for each task
- Semantic caching: avoiding redundant API calls
- Cost budgets and hard limits per user/task
- Cost monitoring and anomaly detection
- Open-source models: when they make economic sense
- Build vs buy analysis for AI components

**Key Deliverable:** A cost optimization layer that routes requests to the optimal model and implements semantic caching.

**Skills Acquired:**
- [ ] Can predict and control AI system costs
- [ ] Can implement model routing for cost optimization
- [ ] Can build semantic caching layers
- [ ] Can make informed build-vs-buy decisions for AI components

### Module 17: Building AI Products

**Time Estimate:** 8-10 hours

**What You Will Learn:**
- UX patterns for AI-powered products
- Managing user expectations and building trust
- Feedback loops: using user signals to improve agents
- Graceful degradation when the AI fails
- A/B testing AI features
- Pricing strategies for AI products
- Legal and ethical considerations
- The AI product development lifecycle

**Key Deliverable:** A complete AI product specification with UX mockups, feedback loops, and a pricing model.

**Skills Acquired:**
- [ ] Can design UX that builds user trust in AI systems
- [ ] Can implement feedback loops that improve agent quality
- [ ] Can handle AI failures gracefully in user-facing products
- [ ] Can develop a pricing strategy that accounts for AI costs

### Phase 6 Milestone

> **Checkpoint:** You can build AI products that are cost-effective, user-friendly, and commercially viable. You understand the business side of AI engineering, not just the technical side.

---

## Phase 7: Capstone (Weeks 18-22)

**Goal:** Build and deploy a complete, production-grade multi-agent system.

### Module 18: Capstone -- Production Agent System

**Time Estimate:** 40-60 hours

**What You Will Build:**

Choose one of the following capstone projects (or propose your own):

#### Capstone Option A: AI-Powered Code Review System
A multi-agent system that reviews pull requests, checking for bugs, security issues, performance problems, and style violations. Includes a dashboard for review history and team analytics.

#### Capstone Option B: Autonomous Research Assistant
A multi-agent research system that can take a research question, search multiple sources, synthesize findings, fact-check claims, and produce a structured report with citations.

#### Capstone Option C: Customer Support Agent Platform
A production support system with routing, escalation, knowledge base integration, sentiment analysis, and human-in-the-loop handoff for complex cases.

#### Capstone Option D: AI Content Pipeline
A multi-agent content creation system that generates, edits, fact-checks, and optimizes content for different platforms, with approval workflows and scheduling.

#### Capstone Option E: Data Analysis Agent
An agent that can connect to databases, understand schemas, generate and execute queries, create visualizations, and explain findings in natural language.

#### Capstone Option F: Personal Productivity Agent
A multi-agent system that manages tasks, schedules, emails, and documents, learning from user preferences over time.

#### Capstone Option G: AI Development Assistant
A coding assistant that understands your codebase, can generate code, write tests, debug issues, and explain complex code -- built as a VS Code extension or CLI tool.

**Each Capstone Must Include:**

| Requirement | Description |
|---|---|
| Multi-agent architecture | At least 3 cooperating agents |
| Tool integration | At least 5 external tools/APIs |
| Memory system | Persistent memory across sessions |
| RAG component | Knowledge retrieval from documents |
| Evaluation suite | Automated quality tests |
| Safety guardrails | Input validation and output filtering |
| Deployment | Containerized and deployable |
| Monitoring | Observability dashboard |
| Documentation | Architecture docs and user guide |
| Cost analysis | Per-task cost breakdown |

### Phase 7 Milestone

> **Checkpoint:** You have designed, built, deployed, and documented a complete production-grade multi-agent system. You are ready to build AI agent systems professionally.

---

## Time-Based Plans

### 30-Day Plan (Intensive)

By day 30 you should have completed Phases 1 and 2.

```
Week 1:  Module 1 (LLM Foundations) + Module 2 (Prompt Engineering)
Week 2:  Module 3 (First Agent) + Module 4 (Tool Use)
Week 3:  Module 5 (Memory) + Module 6 (RAG)
Week 4:  Review, consolidate, build a portfolio piece from Phase 2 capstone
```

**30-Day Outcome:**
- You can build agents with tools, memory, and RAG
- You have 3+ runnable projects in your portfolio
- You understand the core abstractions deeply enough to evaluate any framework
- **You are employable as a junior AI engineer**

---

### 60-Day Plan (Steady)

By day 60 you should have completed Phases 1 through 4.

```
Week 1-2:   Phase 1 -- Foundations
Week 3-4:   Phase 2 -- Core Agent Skills
Week 5-6:   Phase 3 -- Agent Architecture
Week 7-8:   Phase 4 -- Frameworks and Quality
Week 8:     Portfolio review and consolidation
```

**60-Day Outcome:**
- You can design and build multi-agent systems
- You can evaluate and use any major agent framework
- You have automated eval pipelines and safety guardrails
- You have 6+ portfolio projects
- **You are competitive for mid-level AI engineering roles**

---

### 90-Day Plan (Balanced)

By day 90 you should have completed Phases 1 through 6.

```
Week 1-2:    Phase 1 -- Foundations
Week 3-5:    Phase 2 -- Core Agent Skills
Week 6-8:    Phase 3 -- Agent Architecture
Week 9-10:   Phase 4 -- Frameworks and Quality
Week 11-12:  Phase 5 -- Production Engineering
Week 13:     Phase 6 -- Scale and Business
```

**90-Day Outcome:**
- You can build, deploy, and monitor production agent systems
- You understand cost optimization and AI product design
- You have production-deployed projects in your portfolio
- **You are competitive for senior AI engineering roles**

---

### 6-Month Plan (With Capstone)

```
Month 1:     Phases 1-2 (Foundations + Core Skills)
Month 2:     Phase 3 (Agent Architecture)
Month 3:     Phases 4-5 (Frameworks + Production)
Month 4:     Phase 6 (Scale + Business)
Month 5-6:   Phase 7 (Capstone project)
```

**6-Month Outcome:**
- You have a complete, deployed capstone project
- You have deep expertise across the full AI agent stack
- You have a comprehensive portfolio
- **You are ready to lead AI engineering projects**

---

### 1-Year Plan (Mastery)

```
Month 1-2:     Phases 1-3 (take your time, go deep)
Month 3-4:     Phases 4-5 (with extra exploration of frameworks)
Month 5:       Phase 6 (with real product experimentation)
Month 6-8:     Phase 7 Capstone (build something ambitious)
Month 9-10:    Contribute to open-source agent projects
Month 11-12:   Write about what you learned, mentor others, build in public
```

**1-Year Outcome:**
- Deep expertise in AI agent engineering
- Open-source contributions on your profile
- Published writing establishing your expertise
- A network in the AI engineering community
- **You are a recognized AI engineering practitioner**

---

## Skill Progression Map

```
Level 0: Web Developer
  "I can build full-stack apps but have never used an LLM API"
    │
    ├── Complete Phase 1
    ▼
Level 1: LLM Developer
  "I can use LLMs effectively in applications"
    │
    ├── Complete Phase 2
    ▼
Level 2: Agent Developer
  "I can build AI agents with tools, memory, and RAG"
    │
    ├── Complete Phase 3
    ▼
Level 3: Agent Architect
  "I can design multi-agent systems with planning and communication"
    │
    ├── Complete Phase 4
    ▼
Level 4: AI Engineer
  "I can build, test, and secure production agent systems"
    │
    ├── Complete Phase 5-6
    ▼
Level 5: Senior AI Engineer
  "I can deploy, monitor, optimize, and price AI products"
    │
    ├── Complete Phase 7
    ▼
Level 6: AI Engineering Lead
  "I can design and deliver complete AI agent systems end to end"
```

---

## Weekly Check-In Template

Use this template at the end of each week to track your progress:

```markdown
## Week [X] Check-In

### What I Completed
- [ ] Module/section completed
- [ ] Exercises finished
- [ ] Capstone progress

### What I Learned
- Key concept 1
- Key concept 2

### What Confused Me
- Question 1
- Question 2

### What I Built
- Project/exercise description
- Link to code

### Next Week Plan
- Module/section to start
- Specific goals

### Time Spent
- Reading: X hours
- Coding: X hours
- Total: X hours
```

---

## Recommended Learning Habits

1. **Code every concept.** Do not just read. Type the examples yourself, modify them, break them, fix them.

2. **Build before you framework.** Always try the from-scratch version before reaching for a library.

3. **Keep a learning journal.** Write down what surprised you, what confused you, and what clicked.

4. **Set a budget.** Decide your monthly API spend before you start. Use cheaper models for practice.

5. **Ship something every phase.** Each phase should produce a working project you can show someone.

6. **Teach what you learn.** Write a blog post, explain it to a colleague, or record a short video. Teaching is the best way to find gaps in your understanding.

7. **Read the source code.** When a framework does something magical, read its source. The magic always has a mechanism.

8. **Measure everything.** Cost, latency, quality -- if you are not measuring it, you are guessing.

---

*This roadmap is a guide, not a prison. Adjust the pace to your schedule. The important thing is forward progress, not perfect adherence to a timeline.*

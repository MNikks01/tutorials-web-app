# Projects

**Complete project listing for the AI Agents course -- mini projects, module projects, and capstones.**

---

## Project Difficulty Scale

| Rating | Meaning | Typical Time |
|---|---|---|
| Beginner | Guided implementation, mostly following instructions | 2-4 hours |
| Intermediate | Some design decisions required, moderate complexity | 4-8 hours |
| Advanced | Significant architecture decisions, production concerns | 8-16 hours |
| Expert | Full system design, multi-component, production-ready | 16-40 hours |

## Portfolio Value Scale

| Rating | Meaning |
|---|---|
| Low | Good for learning, not distinctive on a resume |
| Medium | Shows competence, worth mentioning in interviews |
| High | Demonstrates real skills, strong portfolio piece |
| Very High | Impressive standalone project, conversation starter |

---

## Phase 1: Foundations (Modules 1-3)

### Module 1: LLM Foundations for Agent Developers

| # | Project | Difficulty | Time | Skills Practiced | Portfolio Value |
|---|---|---|---|---|---|
| 1.1 | **Token Economics Calculator** -- Build a CLI tool that estimates cost for any prompt across multiple models (GPT-4o, Claude, Gemini). Takes a prompt file, calculates tokens, and outputs a cost comparison table. | Beginner | 2-3h | API basics, tokenization, cost analysis | Low |
| 1.2 | **Model Comparison Benchmark** -- Build an automated benchmark that sends the same set of 20 prompts to 3+ models and compares latency, cost, and output quality using simple heuristics. | Intermediate | 4-6h | API calls, async programming, data collection | Medium |
| 1.3 | **Model Selection Decision Engine** -- Build an interactive tool that recommends the best model for a given task based on requirements (latency, cost, accuracy, context length). Uses a scoring matrix. | Intermediate | 4-6h | Decision frameworks, CLI design, model knowledge | Medium |

### Module 2: Prompt Engineering That Scales

| # | Project | Difficulty | Time | Skills Practiced | Portfolio Value |
|---|---|---|---|---|---|
| 2.1 | **Prompt Template Library** -- Build a version-controlled prompt library with variable interpolation, A/B testing support, and performance tracking. | Intermediate | 4-6h | Template engines, testing, version control | Medium |
| 2.2 | **Automated Prompt Optimizer** -- Build a system that takes a prompt and task description, generates variations, tests them against evaluation criteria, and returns the best-performing version. | Advanced | 8-12h | Prompt engineering, evaluation, optimization | High |
| 2.3 | **Prompt Injection Defense Lab** -- Build a suite of prompt injection attacks and defenses. Test various protection strategies and measure their effectiveness. | Intermediate | 4-6h | Security, adversarial testing, input validation | High |

### Module 3: Your First AI Agent

| # | Project | Difficulty | Time | Skills Practiced | Portfolio Value |
|---|---|---|---|---|---|
| 3.1 | **Bare-Metal Agent Loop** -- Build a complete ReAct agent from scratch with no frameworks. Implement the observe-think-act loop, tool calling, and conversation management. | Intermediate | 6-8h | Agent architecture, async loops, state management | High |
| 3.2 | **Research Assistant Agent** -- Build an agent that takes a research question, searches the web, reads articles, takes notes, and produces a structured research report. | Advanced | 8-12h | Multi-step reasoning, tool use, output formatting | High |
| 3.3 | **Personal Task Manager Agent** -- An agent that manages a todo list through natural language, with persistence, priority management, and natural language queries. | Intermediate | 5-7h | State persistence, NL understanding, CRUD operations | Medium |

---

## Phase 2: Core Agent Skills (Modules 4-6)

### Module 4: Tool Use and Function Calling

| # | Project | Difficulty | Time | Skills Practiced | Portfolio Value |
|---|---|---|---|---|---|
| 4.1 | **Universal API Agent** -- Build an agent that can call any REST API given an OpenAPI spec. Dynamically generates tool definitions from the spec and handles authentication. | Advanced | 8-12h | OpenAPI parsing, dynamic tool generation, auth | Very High |
| 4.2 | **File System Agent** -- An agent that can navigate, read, write, search, and organize files based on natural language instructions, with safety guardrails. | Intermediate | 5-7h | File system operations, safety constraints, tool design | Medium |
| 4.3 | **Database Query Agent** -- An agent that converts natural language to SQL, executes queries, and presents results. Includes query validation and injection prevention. | Advanced | 8-10h | SQL generation, security, data presentation | High |

### Module 5: Memory Systems

| # | Project | Difficulty | Time | Skills Practiced | Portfolio Value |
|---|---|---|---|---|---|
| 5.1 | **Conversation Memory Manager** -- Implement sliding window, summary, and hybrid memory strategies. Benchmark each on a standard conversation dataset for quality and cost. | Intermediate | 5-7h | Memory architectures, summarization, benchmarking | Medium |
| 5.2 | **Long-Term Memory System** -- Build a persistent memory system using vector storage that lets an agent remember facts across sessions, with forgetting curves and relevance decay. | Advanced | 8-12h | Vector databases, embedding, memory retrieval | High |
| 5.3 | **Episodic Memory Agent** -- An agent that remembers past interactions as "episodes" and can recall relevant past experiences when handling new situations. | Advanced | 10-14h | Episodic memory, similarity search, context management | Very High |

### Module 6: Retrieval-Augmented Generation (RAG)

| # | Project | Difficulty | Time | Skills Practiced | Portfolio Value |
|---|---|---|---|---|---|
| 6.1 | **Basic RAG Pipeline** -- Build a complete RAG system: document ingestion, chunking, embedding, retrieval, and generation. Support PDF, Markdown, and HTML sources. | Intermediate | 6-8h | Document processing, embeddings, vector search | Medium |
| 6.2 | **Advanced RAG with Reranking** -- Extend the basic pipeline with hybrid search (keyword + semantic), reranking, query expansion, and citation tracking. | Advanced | 8-12h | Hybrid search, reranking, query transformation | High |
| 6.3 | **Agentic RAG System** -- Build a RAG system where the agent decides when to retrieve, what to retrieve, and whether the retrieved context is sufficient. Implements self-correction. | Advanced | 10-14h | Agentic retrieval, self-reflection, adaptive strategies | Very High |

---

## Phase 3: Agent Architecture (Modules 7-9)

### Module 7: Multi-Agent Systems

| # | Project | Difficulty | Time | Skills Practiced | Portfolio Value |
|---|---|---|---|---|---|
| 7.1 | **Two-Agent Debate System** -- Build two agents that debate a topic, with a judge agent that evaluates arguments and declares a winner. | Intermediate | 5-7h | Multi-agent communication, evaluation, structured output | Medium |
| 7.2 | **Agent Team: Content Pipeline** -- A team of agents (researcher, writer, editor, fact-checker) that collaboratively produce a blog post from a topic. | Advanced | 10-14h | Agent orchestration, handoffs, quality control | High |
| 7.3 | **Dynamic Agent Swarm** -- Build a system that dynamically spawns specialized agents based on task requirements, with a supervisor that manages delegation and aggregation. | Expert | 14-20h | Dynamic spawning, load balancing, error recovery | Very High |

### Module 8: Planning and Reasoning

| # | Project | Difficulty | Time | Skills Practiced | Portfolio Value |
|---|---|---|---|---|---|
| 8.1 | **Plan-and-Execute Agent** -- Build an agent that creates a plan before acting, tracks progress, and can re-plan when steps fail. | Intermediate | 6-8h | Planning algorithms, state tracking, replanning | High |
| 8.2 | **Tree of Thoughts Solver** -- Implement the Tree of Thoughts pattern for solving complex problems that require exploring multiple solution paths. | Advanced | 8-12h | Search algorithms, backtracking, evaluation | High |
| 8.3 | **Self-Correcting Code Agent** -- An agent that writes code, runs tests, analyzes failures, and iteratively fixes bugs until all tests pass. | Advanced | 10-14h | Code generation, test execution, iterative refinement | Very High |

### Module 9: Agent Communication Protocols

| # | Project | Difficulty | Time | Skills Practiced | Portfolio Value |
|---|---|---|---|---|---|
| 9.1 | **MCP Server Implementation** -- Build a Model Context Protocol server that exposes a set of tools and resources for any MCP-compatible client. | Intermediate | 5-7h | Protocol implementation, server design, tool exposure | High |
| 9.2 | **MCP Client with Tool Discovery** -- Build an MCP client that discovers available servers, inspects their capabilities, and dynamically integrates their tools. | Advanced | 8-10h | Protocol clients, service discovery, dynamic integration | High |
| 9.3 | **Agent Handoff System** -- Build a customer service system where specialized agents hand off conversations based on topic, with full context transfer. | Advanced | 10-14h | Handoff protocols, context management, routing | Very High |

---

## Phase 4: Frameworks and Quality (Modules 10-12)

### Module 10: Agent Frameworks Deep Dive

| # | Project | Difficulty | Time | Skills Practiced | Portfolio Value |
|---|---|---|---|---|---|
| 10.1 | **Framework Comparison: Same Agent, 4 Frameworks** -- Build the same agent (research assistant) in LangGraph, CrewAI, AutoGen, and raw code. Compare DX, performance, and complexity. | Advanced | 12-16h | Multiple frameworks, comparative analysis | Very High |
| 10.2 | **LangGraph Stateful Workflow** -- Build a complex multi-step workflow with branching, cycles, human-in-the-loop, and persistence using LangGraph. | Intermediate | 6-8h | LangGraph, state machines, persistence | High |
| 10.3 | **Custom Micro-Framework** -- Design and build a minimal agent framework tailored to your specific use case. Document design decisions. | Expert | 14-20h | Framework design, API design, abstraction | Very High |

### Module 11: Evaluation and Testing

| # | Project | Difficulty | Time | Skills Practiced | Portfolio Value |
|---|---|---|---|---|---|
| 11.1 | **Agent Eval Pipeline** -- Build an automated evaluation pipeline that runs a test suite against an agent and produces a quality report with metrics. | Intermediate | 6-8h | Evaluation metrics, test automation, reporting | High |
| 11.2 | **LLM-as-Judge Evaluator** -- Build a system that uses LLMs to evaluate other LLM outputs, with calibration, bias detection, and inter-rater reliability. | Advanced | 8-12h | LLM evaluation, statistical analysis, calibration | High |
| 11.3 | **Regression Testing for Agents** -- Build a CI/CD-integrated regression testing system that catches quality regressions when prompts, models, or tools change. | Advanced | 10-14h | CI/CD, regression detection, alerting | Very High |

### Module 12: Safety, Guardrails, and Alignment

| # | Project | Difficulty | Time | Skills Practiced | Portfolio Value |
|---|---|---|---|---|---|
| 12.1 | **Input/Output Guardrails System** -- Build a middleware layer that validates inputs (prompt injection, PII, toxicity) and outputs (hallucination, off-topic, unsafe content). | Intermediate | 6-8h | Input validation, content filtering, middleware | High |
| 12.2 | **Constitutional AI Implementation** -- Implement a self-critique system where an agent evaluates its own outputs against a set of principles and revises them. | Advanced | 8-10h | Self-critique, principle-based evaluation | High |
| 12.3 | **Red Team Testing Suite** -- Build a comprehensive adversarial testing suite that probes an agent for prompt injection, jailbreaking, data exfiltration, and other attacks. | Advanced | 10-14h | Security testing, adversarial attacks, defense | Very High |

---

## Phase 5: Production Engineering (Modules 13-15)

### Module 13: Deployment and Infrastructure

| # | Project | Difficulty | Time | Skills Practiced | Portfolio Value |
|---|---|---|---|---|---|
| 13.1 | **Containerized Agent Deployment** -- Dockerize an agent with proper health checks, graceful shutdown, environment configuration, and multi-stage builds. | Intermediate | 5-7h | Docker, deployment, configuration | Medium |
| 13.2 | **Serverless Agent API** -- Deploy an agent as a serverless function with API Gateway, cold start optimization, and proper timeout handling. | Intermediate | 6-8h | Serverless, API design, cold starts | Medium |
| 13.3 | **Agent Deployment Pipeline** -- Build a complete CI/CD pipeline that tests, evaluates, and deploys agents with canary releases and automatic rollback. | Advanced | 10-14h | CI/CD, canary deployment, rollback strategies | Very High |

### Module 14: Observability and Debugging

| # | Project | Difficulty | Time | Skills Practiced | Portfolio Value |
|---|---|---|---|---|---|
| 14.1 | **Agent Tracing System** -- Build a tracing system that captures every LLM call, tool invocation, and decision point in an agent run, with a viewer UI. | Advanced | 8-12h | Distributed tracing, visualization, logging | High |
| 14.2 | **Monitoring Dashboard** -- Build a real-time monitoring dashboard showing agent performance, error rates, cost, latency, and user satisfaction. | Advanced | 10-14h | Dashboards, metrics, real-time data | High |
| 14.3 | **Automated Anomaly Detection** -- Build a system that detects unusual agent behavior (cost spikes, latency changes, quality drops) and alerts automatically. | Expert | 12-16h | Anomaly detection, alerting, statistical methods | Very High |

### Module 15: Performance Optimization

| # | Project | Difficulty | Time | Skills Practiced | Portfolio Value |
|---|---|---|---|---|---|
| 15.1 | **Semantic Cache Layer** -- Build a caching system that identifies semantically similar queries and returns cached responses, with TTL and invalidation. | Advanced | 8-10h | Semantic similarity, caching, cache invalidation | High |
| 15.2 | **Streaming Agent Pipeline** -- Build an agent that streams responses in real-time, with intermediate status updates, partial results, and cancellation support. | Intermediate | 6-8h | Streaming, SSE/WebSocket, progressive rendering | Medium |
| 15.3 | **Model Router** -- Build an intelligent router that directs queries to different models based on complexity, cost, and latency requirements. | Advanced | 8-12h | Routing logic, model selection, cost optimization | Very High |

---

## Phase 6: Scale and Business (Modules 16-17)

### Module 16: Cost Engineering for AI Systems

| # | Project | Difficulty | Time | Skills Practiced | Portfolio Value |
|---|---|---|---|---|---|
| 16.1 | **Token Budget Manager** -- Build a system that enforces per-user, per-task, and per-day token budgets with graceful degradation when limits are hit. | Intermediate | 5-7h | Rate limiting, budget management, degradation | Medium |
| 16.2 | **Cost Optimization Analyzer** -- Build a tool that analyzes an agent's usage patterns and recommends optimizations (model swaps, caching, prompt reduction). | Advanced | 8-12h | Cost analysis, optimization, reporting | High |
| 16.3 | **Multi-Tier Inference Pipeline** -- Build a pipeline that routes through increasingly powerful (and expensive) models only when cheaper models cannot handle the task. | Advanced | 10-14h | Cascade routing, quality detection, cost optimization | Very High |

### Module 17: Building AI Products

| # | Project | Difficulty | Time | Skills Practiced | Portfolio Value |
|---|---|---|---|---|---|
| 17.1 | **Agent Chat UI** -- Build a production-quality chat interface with streaming, tool use visualization, error handling, and feedback collection. | Intermediate | 6-8h | Frontend development, streaming UI, UX | Medium |
| 17.2 | **Feedback Loop System** -- Build a system that collects user feedback (thumbs up/down, corrections), stores it, and uses it to improve agent performance. | Advanced | 8-10h | Feedback collection, data pipeline, improvement loops | High |
| 17.3 | **AI Product Analytics** -- Build analytics tracking for an AI product: task completion rates, user satisfaction, cost-per-task, and retention metrics. | Advanced | 8-12h | Analytics, metrics design, data visualization | High |

---

## Capstone Projects (Module 18)

Choose one (or more) of these capstone projects. Each is designed to be a portfolio-worthy, production-grade system.

### Capstone 1: Production Customer Support Agent

**Description:** Build a multi-channel customer support agent that handles tickets via chat and email, integrates with a knowledge base, escalates to humans when needed, and learns from resolved tickets.

| Attribute | Details |
|---|---|
| Difficulty | Expert |
| Time | 30-40 hours |
| Key Skills | RAG, multi-agent, handoffs, memory, production deployment |
| Architecture | Triage agent + specialist agents + escalation + feedback loop |
| Deliverables | Deployed system, monitoring dashboard, documentation, demo video |
| Portfolio Value | Very High -- directly maps to real business needs |

### Capstone 2: Autonomous Code Review Agent

**Description:** Build an agent that reviews pull requests, identifies bugs, security issues, performance problems, and style violations. Integrates with GitHub, posts review comments, and learns from accepted/rejected suggestions.

| Attribute | Details |
|---|---|
| Difficulty | Expert |
| Time | 30-40 hours |
| Key Skills | Code analysis, tool use, GitHub API, evaluation, feedback loops |
| Architecture | PR ingestion + multi-pass analysis + comment generation + learning |
| Deliverables | GitHub App, evaluation metrics, demo on real repos |
| Portfolio Value | Very High -- every engineering team wants this |

### Capstone 3: Research and Report Generation System

**Description:** Build a system that takes a research topic, searches multiple sources (web, academic papers, databases), synthesizes findings, and produces a structured report with citations. Includes fact-checking and source verification.

| Attribute | Details |
|---|---|
| Difficulty | Expert |
| Time | 25-35 hours |
| Key Skills | Multi-agent, RAG, web search, summarization, report generation |
| Architecture | Planner + searchers + synthesizer + fact-checker + formatter |
| Deliverables | Report generator, sample reports, evaluation against human-written reports |
| Portfolio Value | Very High -- demonstrates complex orchestration |

### Capstone 4: Personal Finance Agent

**Description:** Build an agent that connects to financial data sources, categorizes transactions, identifies spending patterns, generates budgets, and provides personalized savings recommendations. Includes natural language querying of financial data.

| Attribute | Details |
|---|---|
| Difficulty | Expert |
| Time | 25-35 hours |
| Key Skills | Data analysis, tool use, RAG, security, personalization |
| Architecture | Data ingestion + analysis agents + recommendation engine + chat interface |
| Deliverables | Working application, security audit, privacy documentation |
| Portfolio Value | Very High -- combines AI with practical utility |

### Capstone 5: Multi-Agent DevOps Assistant

**Description:** Build a DevOps assistant that monitors infrastructure, diagnoses issues, suggests fixes, and can execute approved remediation actions. Integrates with cloud APIs, logging systems, and alerting tools.

| Attribute | Details |
|---|---|
| Difficulty | Expert |
| Time | 30-40 hours |
| Key Skills | Cloud APIs, multi-agent, tool use, safety guardrails, monitoring |
| Architecture | Monitor agents + diagnostic agent + remediation agent + approval workflow |
| Deliverables | Deployed system, runbook, incident response demo |
| Portfolio Value | Very High -- demonstrates production engineering maturity |

### Capstone 6: AI-Powered Content Pipeline

**Description:** Build a content creation pipeline that generates, edits, fact-checks, optimizes for SEO, and publishes blog posts. Includes a human approval workflow, A/B testing of headlines, and performance tracking.

| Attribute | Details |
|---|---|
| Difficulty | Advanced |
| Time | 20-30 hours |
| Key Skills | Multi-agent, content generation, evaluation, workflow orchestration |
| Architecture | Ideation + writing + editing + SEO + publishing + analytics agents |
| Deliverables | Pipeline with UI, sample content, quality metrics |
| Portfolio Value | High -- shows end-to-end product thinking |

### Capstone 7: Domain-Specific Knowledge Agent

**Description:** Build a comprehensive knowledge agent for a specific domain (legal, medical, technical documentation). Includes document ingestion, multi-format RAG, expert-level Q&A, and confidence-calibrated responses with source attribution.

| Attribute | Details |
|---|---|
| Difficulty | Expert |
| Time | 25-35 hours |
| Key Skills | Advanced RAG, domain expertise, evaluation, confidence calibration |
| Architecture | Document pipeline + multi-strategy retrieval + answer generation + calibration |
| Deliverables | Working domain agent, evaluation against domain experts, documentation |
| Portfolio Value | Very High -- demonstrates depth in a vertical |

---

## Project Summary

### By Difficulty

| Difficulty | Count | Total Estimated Hours |
|---|---|---|
| Beginner | 1 | 2-3 |
| Intermediate | 20 | 100-140 |
| Advanced | 24 | 200-300 |
| Expert | 10 | 180-280 |
| **Total** | **55** | **482-723** |

### By Phase

| Phase | Module Projects | Capstone Options |
|---|---|---|
| Phase 1: Foundations | 9 projects | -- |
| Phase 2: Core Skills | 9 projects | -- |
| Phase 3: Architecture | 9 projects | -- |
| Phase 4: Frameworks & Quality | 9 projects | -- |
| Phase 5: Production | 9 projects | -- |
| Phase 6: Scale & Business | 6 projects | -- |
| Capstone | -- | 7 projects |

### Top Portfolio Projects (Best Return on Time)

1. **Framework Comparison (10.1)** -- Shows breadth and critical thinking
2. **Agentic RAG System (6.3)** -- Core skill every AI team needs
3. **Agent Handoff System (9.3)** -- Production-relevant pattern
4. **Red Team Testing Suite (12.3)** -- Security expertise is rare and valued
5. **Model Router (15.3)** -- Shows cost-consciousness and system design
6. **Capstone 2: Code Review Agent** -- Immediately useful, impressive demo
7. **Capstone 1: Customer Support Agent** -- Maps directly to business value

---

*Start with the module projects sequentially. Pick the capstone that aligns with your career goals.*

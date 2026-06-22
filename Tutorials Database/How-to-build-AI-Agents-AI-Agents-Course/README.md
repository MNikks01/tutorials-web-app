# How To Build AI Agents That Actually Work

**A production-grade course for experienced developers who want to build AI agents that ship, scale, and survive contact with real users.**

---

## Quick Stats

| Metric | Count |
|---|---|
| Modules | 18 |
| Capstone Projects | 7 |
| Code Examples | 200+ |
| Estimated Duration | 18-22 weeks |
| Difficulty Level | Intermediate to Advanced |
| Production Patterns | 50+ |
| Real-World Case Studies | 30+ |

---

## Who This Course Is For

This course is built for **experienced web developers** making the transition to AI engineering. You should be the kind of developer who:

- Has 3+ years of production experience with JavaScript/TypeScript or Python
- Knows how to build and deploy full-stack applications (MERN, Next.js, or similar)
- Understands REST APIs, databases, authentication, and deployment
- Wants to go beyond "call the OpenAI API" tutorials and build real agent systems
- Is tired of toy demos that fall apart the moment you try to use them in production
- Wants to understand *why* things work, not just copy-paste boilerplate

**You do NOT need:**
- A machine learning background
- A PhD in anything
- Prior experience with LLMs or prompt engineering (we cover it from the ground up)
- A GPU or expensive hardware

---

## What You Will Learn

### Foundation Layer

| # | Module | What You Will Build |
|---|---|---|
| 1 | **LLM Foundations for Agent Developers** | Mental models for how LLMs actually work, token economics, model selection framework |
| 2 | **Prompt Engineering That Scales** | Production prompt templates, systematic testing, version-controlled prompt libraries |
| 3 | **Your First AI Agent** | A complete agent from scratch -- no frameworks, pure understanding |

### Core Agent Skills

| # | Module | What You Will Build |
|---|---|---|
| 4 | **Tool Use and Function Calling** | Agents that interact with APIs, databases, file systems, and external services |
| 5 | **Memory Systems** | Short-term, long-term, and episodic memory architectures for stateful agents |
| 6 | **Retrieval-Augmented Generation (RAG)** | Production RAG pipelines with chunking strategies, reranking, and hybrid search |

### Agent Architecture

| # | Module | What You Will Build |
|---|---|---|
| 7 | **Multi-Agent Systems** | Orchestrated agent teams with delegation, communication, and conflict resolution |
| 8 | **Planning and Reasoning** | Agents that decompose complex tasks, reason about trade-offs, and self-correct |
| 9 | **Agent Communication Protocols** | Structured inter-agent messaging, handoffs, and the Model Context Protocol (MCP) |

### Frameworks and Quality

| # | Module | What You Will Build |
|---|---|---|
| 10 | **Agent Frameworks Deep Dive** | LangChain, LangGraph, CrewAI, AutoGen -- when to use what (and when to use none) |
| 11 | **Evaluation and Testing** | Automated eval pipelines, regression testing, benchmarking, and quality gates |
| 12 | **Safety, Guardrails, and Alignment** | Input validation, output filtering, constitutional AI patterns, abuse prevention |

### Production Engineering

| # | Module | What You Will Build |
|---|---|---|
| 13 | **Deployment and Infrastructure** | Containerized agent deployments, scaling strategies, cost optimization |
| 14 | **Observability and Debugging** | Tracing, logging, monitoring dashboards, and debugging non-deterministic systems |
| 15 | **Performance Optimization** | Latency reduction, caching strategies, streaming, and batch processing |

### Scale and Business

| # | Module | What You Will Build |
|---|---|---|
| 16 | **Cost Engineering for AI Systems** | Token budgets, model routing, caching layers, and cost-per-task optimization |
| 17 | **Building AI Products** | From agent to product -- UX patterns, user trust, feedback loops, and monetization |

### Capstone

| # | Module | What You Will Build |
|---|---|---|
| 18 | **Capstone: Production Agent System** | A complete, deployable multi-agent system solving a real business problem |

---

## Prerequisites

### Required

- **JavaScript/TypeScript**: Comfortable writing async code, working with APIs, handling errors
- **Node.js**: Can build and deploy backend services
- **Git**: Standard version control workflow
- **Command Line**: Comfortable in a terminal
- **API Basics**: Understand HTTP, REST, JSON, authentication

### Helpful But Not Required

- **Python**: Some modules include Python examples (we provide TypeScript equivalents)
- **Docker**: Used in deployment modules (we teach what you need)
- **Cloud Platforms**: AWS/GCP/Azure familiarity helps in production modules
- **SQL**: Basic queries for database-backed agent memory

---

## Tech Stack

### Primary Languages
- **TypeScript / Node.js** -- Primary language for all modules
- **Python** -- Secondary language for ML-adjacent tools and some framework examples

### LLM Providers
- OpenAI (GPT-4o, GPT-4o-mini)
- Anthropic (Claude 3.5 Sonnet, Claude 3 Opus)
- Open-source models via Ollama (Llama 3, Mistral)

### Frameworks and Libraries
- **LangChain / LangChain.js** -- Agent orchestration
- **LangGraph** -- Stateful agent workflows
- **CrewAI** -- Multi-agent coordination
- **Vercel AI SDK** -- Streaming and UI integration
- **OpenAI SDK** -- Direct API access
- **Anthropic SDK** -- Direct API access

### Infrastructure
- **Vector Databases**: Pinecone, ChromaDB, pgvector
- **Databases**: PostgreSQL, Redis, MongoDB
- **Deployment**: Docker, Vercel, AWS Lambda
- **Monitoring**: LangSmith, Helicone, custom dashboards

### Development Tools
- **Testing**: Vitest, custom eval frameworks
- **CI/CD**: GitHub Actions
- **Documentation**: Markdown, Docusaurus

---

## How To Use This Course

### Linear Path (Recommended for First Pass)

Work through the modules in order. Each module builds on concepts from previous ones. The course is designed so that Module N assumes you have completed Modules 1 through N-1.

```
Module 1 --> Module 2 --> Module 3 --> ... --> Module 18
```

### Skip-Ahead Path (For Experienced AI Developers)

If you already have LLM experience, use this guide:

| Your Experience Level | Start At |
|---|---|
| Never used an LLM API | Module 1 |
| Built basic LLM apps, no agents | Module 3 |
| Built simple agents, want production skills | Module 7 |
| Built agents, need deployment/ops | Module 13 |
| Want to evaluate frameworks | Module 10 |

### Each Module Contains

```
module-XX-topic/
  README.md              # Module overview, learning objectives, time estimate
  lessons/               # Concept explanations with inline code
  code/                  # Runnable code examples
  exercises/             # Hands-on practice problems
  solutions/             # Reference solutions
  capstone/              # End-of-module project (where applicable)
  resources.md           # Further reading, papers, talks
```

### Recommended Weekly Schedule

| Day | Activity | Time |
|---|---|---|
| Monday | Read lesson content, run examples | 2-3 hours |
| Tuesday | Work through exercises | 2-3 hours |
| Wednesday | Build capstone project | 2-3 hours |
| Thursday | Extend capstone, explore resources | 1-2 hours |
| Friday | Review, take notes, prepare for next module | 1 hour |

---

## Course Philosophy

### Production-Grade, Not Toy Examples

Every code example in this course is written to the standard you would expect in a production codebase:

- **Error handling** is never skipped
- **Types** are always defined
- **Edge cases** are always discussed
- **Cost implications** are always mentioned
- **Failure modes** are always addressed

### Understand, Then Abstract

We build things from scratch before introducing frameworks. You will implement your own agent loop, your own memory system, and your own RAG pipeline before touching LangChain or CrewAI. This means when something breaks in production (and it will), you understand what is happening underneath the abstraction.

### Opinionated But Honest

This course takes clear positions on tools, patterns, and approaches. When we recommend something, we explain why. When there are legitimate alternatives, we say so. When something is overhyped, we say that too.

### Cost-Conscious

AI is expensive. Every module includes cost analysis. You will learn to build systems that are not just functional but economically viable. We teach model routing, caching, and optimization from the start -- not as an afterthought.

### The 80/20 of AI Engineering

80% of building production AI agents is software engineering. The remaining 20% is understanding LLMs well enough to use them effectively. This course spends time on both, but never pretends that prompt engineering alone will save you.

---

## Getting Started

### 1. Clone the Repository

```bash
git clone https://github.com/your-username/ai-agents-course.git
cd ai-agents-course
```

### 2. Set Up Your Environment

```bash
# Install Node.js dependencies
npm install

# Copy environment template
cp .env.example .env

# Add your API keys to .env
# OPENAI_API_KEY=sk-...
# ANTHROPIC_API_KEY=sk-ant-...
```

### 3. Verify Your Setup

```bash
npm run verify-setup
```

### 4. Start with Module 1

```bash
cd module-01-llm-foundations
cat README.md
```

---

## Estimated Costs

Building AI agents requires API calls. Here is a rough cost breakdown:

| Phase | Estimated API Cost |
|---|---|
| Modules 1-3 (Foundations) | $5-10 |
| Modules 4-6 (Core Skills) | $10-20 |
| Modules 7-9 (Architecture) | $15-25 |
| Modules 10-12 (Frameworks) | $10-15 |
| Modules 13-15 (Production) | $10-20 |
| Modules 16-17 (Scale) | $5-10 |
| Module 18 (Capstone) | $20-40 |
| **Total** | **$75-140** |

We use cheaper models (GPT-4o-mini, Claude 3.5 Sonnet) wherever possible and provide strategies to minimize costs throughout.

---

## Support and Community

- **Issues**: Use GitHub Issues for bugs or questions about code
- **Discussions**: Use GitHub Discussions for general questions and sharing your projects
- **Updates**: Star the repo to get notified of new content and updates

---

## License

This course content is provided for personal educational use. See [LICENSE](LICENSE) for details.

---

*Built for developers who want to build AI agents that work in the real world, not just in demos.*

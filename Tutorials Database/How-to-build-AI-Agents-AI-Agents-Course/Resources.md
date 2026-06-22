# Resources

**Curated resources for the AI Agents course -- books, courses, papers, tools, and communities.**

Last updated: June 2025

---

## Books

### LLM Foundations and AI/ML

| Title | Author(s) | Why Read It |
|---|---|---|
| *Designing Machine Learning Systems* | Chip Huyen | The production ML bible -- system design, data pipelines, monitoring |
| *Build a Large Language Model (From Scratch)* | Sebastian Raschka | Deep understanding of transformer internals without needing a PhD |
| *Natural Language Processing with Transformers* | Lewis Tunstall, Leandro von Werra, Thomas Wolf | Hugging Face team's guide to practical NLP with transformers |
| *Hands-On Large Language Models* | Jay Alammar, Maarten Grootendorst | Visual, practical introduction to LLMs and their applications |
| *AI Engineering* | Chip Huyen | Covers building applications with foundation models end-to-end |

### Agent Design and Architecture

| Title | Author(s) | Why Read It |
|---|---|---|
| *Building LLM Apps* | Valentina Alto | Practical guide to building LLM-powered applications |
| *LLM Engineer's Handbook* | Paul Iusztin, Maxime Labonne | End-to-end production LLM engineering |
| *Prompt Engineering for Generative AI* | James Phoenix, Mike Taylor | Systematic approach to prompt design |
| *Generative AI on AWS* | Chris Fregly, Antje Barth, Shelbee Eigenbrode | Cloud-native AI deployment patterns |

### Software Engineering (Foundational)

| Title | Author(s) | Why Read It |
|---|---|---|
| *Designing Data-Intensive Applications* | Martin Kleppmann | Essential for building reliable data pipelines behind agents |
| *System Design Interview (Vol. 1 & 2)* | Alex Xu | System design patterns that apply to agent architectures |
| *Clean Architecture* | Robert C. Martin | Separation of concerns matters even more with non-deterministic systems |

---

## Online Courses

### Free

| Course | Provider | Focus |
|---|---|---|
| [LLM Twin: Building Your Production-Ready AI Replica](https://github.com/decodingml/llm-twin-course) | Decoding ML | End-to-end production LLM pipeline |
| [LangChain Academy](https://academy.langchain.com/) | LangChain | LangChain, LangGraph, agent patterns |
| [Hugging Face NLP Course](https://huggingface.co/learn/nlp-course) | Hugging Face | Transformers, tokenization, fine-tuning |
| [fast.ai Practical Deep Learning](https://course.fast.ai/) | fast.ai | Top-down practical deep learning |
| [Microsoft Generative AI for Beginners](https://github.com/microsoft/generative-ai-for-beginners) | Microsoft | 18-lesson intro to building with GenAI |
| [Google Machine Learning Crash Course](https://developers.google.com/machine-learning/crash-course) | Google | ML fundamentals |

### Paid

| Course | Provider | Focus |
|---|---|---|
| [AI Agents in LangGraph](https://www.deeplearning.ai/short-courses/ai-agents-in-langgraph/) | DeepLearning.AI | Agent workflows with LangGraph |
| [Building Agentic RAG with LlamaIndex](https://www.deeplearning.ai/short-courses/building-agentic-rag-with-llamaindex/) | DeepLearning.AI | Agentic RAG patterns |
| [Multi AI Agent Systems with crewAI](https://www.deeplearning.ai/short-courses/multi-ai-agent-systems-with-crewai/) | DeepLearning.AI | Multi-agent orchestration |
| [Functions, Tools and Agents with LangChain](https://www.deeplearning.ai/short-courses/functions-tools-agents-langchain/) | DeepLearning.AI | Tool use and function calling |
| [LLMOps](https://www.deeplearning.ai/short-courses/llmops/) | DeepLearning.AI | Production LLM operations |
| [Building with Anthropic API](https://www.deeplearning.ai/short-courses/building-with-anthropic-api/) | DeepLearning.AI | Claude tool use, structured outputs |
| [Full Stack LLM Bootcamp](https://fullstackdeeplearning.com/llm-bootcamp/) | Full Stack Deep Learning | Production LLM apps |

---

## Official Documentation

### LLM Providers

| Provider | Key Docs | Notes |
|---|---|---|
| [OpenAI Platform Docs](https://platform.openai.com/docs) | API reference, function calling, assistants API | Primary provider for GPT models |
| [Anthropic Docs](https://docs.anthropic.com/) | Claude API, tool use, prompt engineering guide | Excellent prompt engineering cookbook |
| [Google AI (Gemini)](https://ai.google.dev/docs) | Gemini API, function calling | Strong multimodal capabilities |
| [Mistral Docs](https://docs.mistral.ai/) | API reference, function calling | Open-weight models with API |
| [Ollama](https://ollama.com/) | Local model running | Essential for development without API costs |
| [Together AI](https://docs.together.ai/) | Open model inference API | Cost-effective open model hosting |
| [Groq](https://console.groq.com/docs) | Ultra-fast inference | Hardware-accelerated LLM inference |

### Agent Frameworks

| Framework | Documentation | Best For |
|---|---|---|
| [LangChain](https://python.langchain.com/docs/) | Comprehensive -- chains, agents, tools | General-purpose agent building |
| [LangChain.js](https://js.langchain.com/docs/) | TypeScript port of LangChain | TypeScript/Node.js agent development |
| [LangGraph](https://langchain-ai.github.io/langgraph/) | Stateful agent graphs | Complex agent workflows with cycles |
| [CrewAI](https://docs.crewai.com/) | Role-based multi-agent systems | Team-based agent orchestration |
| [AutoGen](https://microsoft.github.io/autogen/) | Multi-agent conversation framework | Research and conversational agents |
| [Vercel AI SDK](https://sdk.vercel.ai/docs) | Streaming, React integration | Frontend agent integration |
| [LlamaIndex](https://docs.llamaindex.ai/) | Data framework for LLM apps | RAG pipelines and data agents |
| [Semantic Kernel](https://learn.microsoft.com/en-us/semantic-kernel/) | Microsoft's AI orchestration SDK | Enterprise .NET/Python/Java agents |
| [Haystack](https://docs.haystack.deepset.ai/) | NLP pipeline framework | Production search and RAG |
| [Pydantic AI](https://ai.pydantic.dev/) | Type-safe agent framework | Python agents with strong typing |
| [OpenAI Agents SDK](https://openai.github.io/openai-agents-python/) | OpenAI's official agent framework | Agents with handoffs and guardrails |
| [Google ADK](https://google.github.io/adk-docs/) | Agent Development Kit | Google ecosystem agents |
| [Agno](https://docs.agno.com/) | Lightweight multi-modal agents | Fast agent prototyping |

### Protocols

| Protocol | Documentation | Purpose |
|---|---|---|
| [Model Context Protocol (MCP)](https://modelcontextprotocol.io/) | Anthropic's open standard | Standardized tool/resource integration for LLMs |
| [Agent2Agent (A2A)](https://google.github.io/A2A/) | Google's agent interop protocol | Cross-platform agent communication |

---

## Research Papers

### Foundational

| Paper | Year | Key Contribution |
|---|---|---|
| [Attention Is All You Need](https://arxiv.org/abs/1706.03762) | 2017 | The transformer architecture |
| [BERT: Pre-training of Deep Bidirectional Transformers](https://arxiv.org/abs/1810.04805) | 2018 | Bidirectional pre-training |
| [Language Models are Few-Shot Learners (GPT-3)](https://arxiv.org/abs/2005.14165) | 2020 | In-context learning, scaling laws |
| [Training Language Models to Follow Instructions (InstructGPT)](https://arxiv.org/abs/2203.02155) | 2022 | RLHF and instruction following |
| [Constitutional AI](https://arxiv.org/abs/2212.08073) | 2022 | AI self-improvement with principles |

### RAG and Retrieval

| Paper | Year | Key Contribution |
|---|---|---|
| [Retrieval-Augmented Generation for Knowledge-Intensive NLP](https://arxiv.org/abs/2005.11401) | 2020 | The original RAG paper |
| [Self-RAG: Learning to Retrieve, Generate, and Critique](https://arxiv.org/abs/2310.11511) | 2023 | Self-reflective RAG |
| [Corrective RAG (CRAG)](https://arxiv.org/abs/2401.15884) | 2024 | Retrieval correction and validation |
| [RAPTOR: Recursive Abstractive Processing for Tree-Organized Retrieval](https://arxiv.org/abs/2401.18059) | 2024 | Hierarchical document summarization for retrieval |
| [From Local to Global: A Graph RAG Approach](https://arxiv.org/abs/2404.16130) | 2024 | Knowledge graph-enhanced RAG |

### Agent Architecture

| Paper | Year | Key Contribution |
|---|---|---|
| [ReAct: Synergizing Reasoning and Acting](https://arxiv.org/abs/2210.03629) | 2022 | Interleaved reasoning and action |
| [Toolformer: Language Models Can Teach Themselves to Use Tools](https://arxiv.org/abs/2302.04761) | 2023 | Self-taught tool use |
| [Reflexion: Language Agents with Verbal Reinforcement Learning](https://arxiv.org/abs/2303.11366) | 2023 | Self-reflection for improvement |
| [Tree of Thoughts](https://arxiv.org/abs/2305.10601) | 2023 | Deliberate problem solving with LLMs |
| [Chain-of-Thought Prompting Elicits Reasoning](https://arxiv.org/abs/2201.11903) | 2022 | Step-by-step reasoning |
| [HuggingGPT: Solving AI Tasks with ChatGPT and Friends](https://arxiv.org/abs/2303.17580) | 2023 | LLM as controller for AI models |

### Multi-Agent Systems

| Paper | Year | Key Contribution |
|---|---|---|
| [AutoGen: Enabling Next-Gen LLM Applications](https://arxiv.org/abs/2308.08155) | 2023 | Multi-agent conversation framework |
| [MetaGPT: Meta Programming for Multi-Agent Collaboration](https://arxiv.org/abs/2308.00352) | 2023 | SOPs for multi-agent software dev |
| [AgentVerse: Facilitating Multi-Agent Collaboration](https://arxiv.org/abs/2308.10848) | 2023 | Dynamic agent group formation |
| [Communicative Agents for Software Development (ChatDev)](https://arxiv.org/abs/2307.07924) | 2023 | Chat-based software development |

### Tool Use and Function Calling

| Paper | Year | Key Contribution |
|---|---|---|
| [Gorilla: Large Language Model Connected with Massive APIs](https://arxiv.org/abs/2305.15334) | 2023 | API call generation and grounding |
| [ToolLLM: Facilitating LLMs to Master 16000+ APIs](https://arxiv.org/abs/2307.16789) | 2023 | Large-scale tool learning |
| [TaskWeaver: A Code-First Agent Framework](https://arxiv.org/abs/2311.17541) | 2023 | Code-centric task planning |

### Evaluation and Safety

| Paper | Year | Key Contribution |
|---|---|---|
| [Judging LLM-as-a-Judge](https://arxiv.org/abs/2306.05685) | 2023 | LLM-based evaluation methodology |
| [AgentBench: Evaluating LLMs as Agents](https://arxiv.org/abs/2308.03688) | 2023 | Comprehensive agent benchmarking |
| [Sleeper Agents: Training Deceptive LLMs](https://arxiv.org/abs/2401.05566) | 2024 | Backdoor risks in LLMs |

---

## YouTube Channels

| Channel | Focus | Best For |
|---|---|---|
| [Andrej Karpathy](https://www.youtube.com/@AndrejKarpathy) | LLM internals, building GPT from scratch | Deep understanding of how LLMs work |
| [3Blue1Brown](https://www.youtube.com/@3blue1brown) | Neural network visualizations, attention mechanism | Visual intuition for ML concepts |
| [AI Jason](https://www.youtube.com/@AIJasonZ) | AI agent tutorials, tool reviews | Practical agent building |
| [Matt Williams](https://www.youtube.com/@techaboratory) | Ollama, local LLMs | Running models locally |
| [Sam Witteveen](https://www.youtube.com/@samwitteveenai) | LangChain, agent architectures | Framework deep-dives |
| [James Briggs](https://www.youtube.com/@jamesbriggs) | RAG, vector databases, LangChain | Production RAG implementations |
| [Dave Ebbelaar](https://www.youtube.com/@daveebbelaar) | AI engineering, agent patterns | End-to-end AI projects |
| [AI Explained](https://www.youtube.com/@aiexplained-official) | Model analysis, benchmarks | Staying current on model capabilities |
| [Yannic Kilcher](https://www.youtube.com/@YannicKilcher) | Paper reviews, ML research | Understanding cutting-edge research |
| [fireship](https://www.youtube.com/@Fireship) | Quick tech overviews | Fast orientation on new tools |

---

## Newsletters and Blogs

### Newsletters

| Newsletter | Author/Org | Focus |
|---|---|---|
| [The Batch](https://www.deeplearning.ai/the-batch/) | Andrew Ng / DeepLearning.AI | Weekly AI news roundup |
| [Ahead of AI](https://magazine.sebastianraschka.com/) | Sebastian Raschka | Deep technical ML writing |
| [Simon Willison's Weblog](https://simonwillison.net/) | Simon Willison | LLM tools, practical applications |
| [Latent Space](https://www.latent.space/) | swyx & Alessio | AI engineering podcast and newsletter |
| [The Neuron](https://www.theneurondaily.com/) | Various | Daily AI news digest |
| [AI Engineer Weekly](https://www.aiengr.com/) | Various | AI engineering focused |

### Blogs

| Blog | Focus |
|---|---|
| [Anthropic Research Blog](https://www.anthropic.com/research) | Model capabilities, safety research, interpretability |
| [OpenAI Blog](https://openai.com/blog/) | Model releases, research, best practices |
| [LangChain Blog](https://blog.langchain.dev/) | Agent patterns, framework updates, case studies |
| [Hugging Face Blog](https://huggingface.co/blog) | Open-source models, transformers, community |
| [Lilian Weng's Blog](https://lilianweng.github.io/) | Excellent technical deep-dives on agents, RAG, LLMs |
| [Chip Huyen's Blog](https://huyenchip.com/blog/) | ML systems, production engineering |
| [Eugene Yan's Blog](https://eugeneyan.com/) | ML/AI in production, RecSys, LLM patterns |
| [Hamel Husain's Blog](https://hamel.dev/) | LLM evaluation, practical AI engineering |

---

## Communities

### Discord Servers

| Server | Focus | Size |
|---|---|---|
| [LangChain Discord](https://discord.gg/langchain) | LangChain/LangGraph development | 40k+ members |
| [Hugging Face Discord](https://discord.gg/huggingface) | Open-source models, transformers | 50k+ members |
| [Ollama Discord](https://discord.gg/ollama) | Local model running | 20k+ members |
| [MLOps Community](https://discord.gg/mlops) | Production ML engineering | 15k+ members |
| [AI Engineer Foundation](https://discord.gg/ai-engineers) | AI engineering community | Growing |

### Reddit

| Subreddit | Focus |
|---|---|
| [r/LocalLLaMA](https://reddit.com/r/LocalLLaMA) | Running LLMs locally, open-source models |
| [r/MachineLearning](https://reddit.com/r/MachineLearning) | ML research and discussion |
| [r/artificial](https://reddit.com/r/artificial) | General AI discussion |
| [r/LangChain](https://reddit.com/r/LangChain) | LangChain framework |
| [r/ChatGPTCoding](https://reddit.com/r/ChatGPTCoding) | Using LLMs for code generation |

### Other Communities

| Community | Platform | Focus |
|---|---|---|
| [AI Engineer World's Fair](https://www.ai.engineer/) | Conference + community | AI engineering conference |
| [MLOps Community](https://mlops.community/) | Slack + meetups | Production ML operations |
| [Weights & Biases Community](https://wandb.ai/site/community) | Forum + events | ML experiment tracking community |

---

## Tools and Frameworks

### Agent Orchestration

| Tool | Language | Best For |
|---|---|---|
| [LangGraph](https://github.com/langchain-ai/langgraph) | Python, JS | Stateful, cyclic agent workflows |
| [CrewAI](https://github.com/crewAIInc/crewAI) | Python | Role-based multi-agent teams |
| [AutoGen](https://github.com/microsoft/autogen) | Python | Multi-agent conversations |
| [OpenAI Agents SDK](https://github.com/openai/openai-agents-python) | Python | Agents with handoffs and guardrails |
| [Pydantic AI](https://github.com/pydantic/pydantic-ai) | Python | Type-safe Python agents |
| [Agno](https://github.com/agno-agi/agno) | Python | Lightweight multimodal agents |
| [Mastra](https://github.com/mastra-ai/mastra) | TypeScript | TS-first agent framework |
| [Bee Agent Framework](https://github.com/i-am-bee/bee-agent-framework) | TypeScript | Production TS agents |

### RAG and Data

| Tool | Purpose |
|---|---|
| [LlamaIndex](https://github.com/run-llama/llama_index) | Data framework for LLM apps, RAG pipelines |
| [Unstructured](https://github.com/Unstructured-IO/unstructured) | Document parsing (PDF, DOCX, HTML, etc.) |
| [LangChain Text Splitters](https://python.langchain.com/docs/modules/data_connection/document_transformers/) | Chunking strategies |
| [Docling](https://github.com/DS4SD/docling) | Advanced document understanding |
| [FireCrawl](https://github.com/mendableai/firecrawl) | Web scraping for LLM consumption |
| [Crawl4AI](https://github.com/unclecode/crawl4ai) | AI-friendly web crawling |

### Prompt Engineering

| Tool | Purpose |
|---|---|
| [Anthropic Prompt Generator](https://docs.anthropic.com/en/docs/build-with-claude/prompt-engineering) | Prompt engineering best practices |
| [OpenAI Playground](https://platform.openai.com/playground) | Interactive prompt testing |
| [Promptfoo](https://github.com/promptfoo/promptfoo) | Prompt testing and evaluation |
| [DSPy](https://github.com/stanfordnlp/dspy) | Programmatic prompt optimization |

### Guardrails and Safety

| Tool | Purpose |
|---|---|
| [Guardrails AI](https://github.com/guardrails-ai/guardrails) | Output validation and correction |
| [NeMo Guardrails](https://github.com/NVIDIA/NeMo-Guardrails) | Programmable guardrails for LLM apps |
| [Rebuff](https://github.com/protectai/rebuff) | Prompt injection detection |
| [LLM Guard](https://github.com/protectai/llm-guard) | Input/output scanning |

---

## Vector Databases

| Database | Type | Best For | Pricing |
|---|---|---|---|
| [Pinecone](https://www.pinecone.io/) | Managed cloud | Production apps, zero ops | Free tier, then per-pod |
| [Weaviate](https://weaviate.io/) | Self-hosted or cloud | Hybrid search, multi-tenancy | Open source + cloud |
| [ChromaDB](https://www.trychroma.com/) | Embedded / self-hosted | Development, prototyping | Open source |
| [pgvector](https://github.com/pgvector/pgvector) | PostgreSQL extension | Existing Postgres users | Free (extension) |
| [Qdrant](https://qdrant.tech/) | Self-hosted or cloud | High performance, filtering | Open source + cloud |
| [Milvus](https://milvus.io/) | Self-hosted or cloud | Large-scale vector search | Open source + cloud |
| [LanceDB](https://lancedb.com/) | Embedded | Serverless, multimodal | Open source |
| [Turbopuffer](https://turbopuffer.com/) | Managed cloud | Cost-effective at scale | Usage-based |

### Choosing a Vector Database

```
Need zero ops?              --> Pinecone or Turbopuffer
Already using Postgres?     --> pgvector
Prototyping locally?        --> ChromaDB or LanceDB
Need hybrid search?         --> Weaviate or Qdrant
Large scale (100M+ vectors) --> Milvus or Qdrant
Want embedded (no server)?  --> ChromaDB or LanceDB
```

---

## Observability and Monitoring

| Tool | Focus | Pricing |
|---|---|---|
| [LangSmith](https://smith.langchain.com/) | LangChain tracing, evaluation, datasets | Free tier + paid |
| [LangFuse](https://langfuse.com/) | Open-source LLM observability | Open source + cloud |
| [Helicone](https://helicone.ai/) | LLM proxy with logging, caching, rate limiting | Free tier + paid |
| [Arize Phoenix](https://phoenix.arize.com/) | LLM traces, evals, experiments | Open source |
| [Braintrust](https://www.braintrust.dev/) | LLM evaluation and logging | Free tier + paid |
| [Weights & Biases](https://wandb.ai/) | ML experiment tracking, LLM monitoring | Free tier + paid |
| [Portkey](https://portkey.ai/) | AI gateway with observability | Free tier + paid |
| [OpenLLMetry](https://github.com/traceloop/openllmetry) | OpenTelemetry for LLMs | Open source |

### Choosing an Observability Tool

```
Using LangChain?           --> LangSmith
Want open source?          --> LangFuse or Arize Phoenix
Need an AI gateway?        --> Portkey or Helicone
Running evaluations?       --> Braintrust or LangSmith
Already using OpenTelemetry? --> OpenLLMetry
```

---

## Embedding Models

| Model | Provider | Dimensions | Best For |
|---|---|---|---|
| text-embedding-3-small | OpenAI | 1536 | Cost-effective, general purpose |
| text-embedding-3-large | OpenAI | 3072 | Higher accuracy, larger contexts |
| voyage-3 | Voyage AI | 1024 | Code and technical content |
| Cohere embed-v3 | Cohere | 1024 | Multilingual, search optimization |
| BGE-M3 | BAAI (open source) | 1024 | Self-hosted, multilingual |
| nomic-embed-text | Nomic (open source) | 768 | Local/self-hosted embedding |
| mxbai-embed-large | Mixedbread (open source) | 1024 | High quality open-source |

---

## Development Environment

### Recommended Setup

| Tool | Purpose |
|---|---|
| [VS Code](https://code.visualstudio.com/) | Primary editor |
| [Cursor](https://cursor.sh/) | AI-enhanced code editor |
| [GitHub Copilot](https://github.com/features/copilot) | AI pair programming |
| [Docker Desktop](https://www.docker.com/products/docker-desktop/) | Containerized development |
| [Postman / Hoppscotch](https://hoppscotch.io/) | API testing |
| [Node.js 20+](https://nodejs.org/) | JavaScript runtime |
| [Python 3.11+](https://www.python.org/) | Python runtime |
| [uv](https://github.com/astral-sh/uv) | Fast Python package management |
| [pnpm](https://pnpm.io/) | Fast Node.js package management |

### VS Code Extensions for AI Development

- **Continue** -- Open-source AI code assistant
- **Python** + **Pylance** -- Python development
- **ESLint** + **Prettier** -- Code quality
- **Thunder Client** -- API testing
- **Docker** -- Container management
- **GitLens** -- Git history

---

## Recommended Learning Path Through Resources

### Week 1-2 (Foundations)
1. Watch Andrej Karpathy's "Let's build GPT" video
2. Read the Anthropic prompt engineering guide
3. Set up OpenAI and Anthropic API keys

### Week 3-5 (Core Skills)
1. Read the ReAct and Toolformer papers
2. Work through LangChain Academy's free courses
3. Read the original RAG paper

### Week 6-8 (Architecture)
1. Read MetaGPT and AutoGen papers
2. Study LangGraph documentation
3. Read Lilian Weng's "LLM Powered Autonomous Agents" post

### Week 9-11 (Frameworks)
1. Compare frameworks hands-on with small projects
2. Read LangChain and CrewAI docs thoroughly
3. Set up LangSmith or LangFuse for tracing

### Week 12-14 (Production)
1. Read Chip Huyen's "Designing Machine Learning Systems"
2. Study Docker and deployment documentation
3. Set up monitoring with Helicone or LangFuse

### Week 15+ (Scale)
1. Read Eugene Yan's production ML posts
2. Study cost optimization strategies
3. Review real-world case studies

---

*Keep this list bookmarked. The AI engineering space moves fast -- we update this resource list regularly.*

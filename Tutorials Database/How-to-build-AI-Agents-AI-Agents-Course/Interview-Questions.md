# Interview Questions

**120+ interview questions for AI Agent engineering roles, organized by level and topic.**

Use this guide to prepare for interviews or to evaluate candidates. Each question includes the expected answer and what the interviewer is looking for.

---

## How to Use This Guide

| Your Target Level | Focus On |
|---|---|
| Junior AI Engineer | Sections marked Junior + some Mid |
| Mid-Level AI Engineer | Sections marked Mid + some Senior |
| Senior AI Engineer | Sections marked Senior + some Staff |
| Staff / Principal | All sections, especially Staff |

---

## LLM Fundamentals

### Junior Level

**Q1: What is a token, and why does tokenization matter for LLM applications?**

Expected answer: A token is the basic unit of text that LLMs process -- typically a word, subword, or character. Tokenization matters because (1) cost is calculated per token, (2) context windows are measured in tokens, (3) different languages tokenize differently (some languages use more tokens per word), and (4) tokenization boundaries can affect model behavior on code, URLs, and numbers.

**Q2: Explain the difference between temperature and top-p in LLM generation.**

Expected answer: Temperature controls randomness -- lower values (0-0.3) make output more deterministic, higher values (0.7-1.0) make it more creative. Top-p (nucleus sampling) sets a probability threshold -- only tokens whose cumulative probability exceeds top-p are considered. In practice, adjusting one while keeping the other at default is recommended. Temperature 0 is best for factual/structured tasks, higher values for creative tasks.

**Q3: What is a context window, and what happens when you exceed it?**

Expected answer: The context window is the maximum number of tokens (input + output) a model can process at once. When exceeded, either the API returns an error, or older context is truncated. Models like GPT-4o support 128K tokens, Claude supports 200K. Managing context window is critical for agents because multi-turn conversations and tool outputs accumulate tokens rapidly.

**Q4: Why can identical prompts produce different outputs from the same model?**

Expected answer: LLMs are probabilistic -- they sample from a probability distribution over tokens. With temperature > 0, different tokens can be selected on each run. Even with temperature 0, some APIs don't guarantee perfect determinism due to floating-point non-determinism in GPU computation. This has major implications for testing and reliability.

**Q5: What are the main differences between GPT-4o, Claude, and open-source models like Llama?**

Expected answer: GPT-4o: strong general performance, function calling, vision, fast. Claude: strong at long context, instruction following, safety, structured output. Llama: open weights, can be self-hosted, lower cost at scale but requires infrastructure. Trade-offs include cost, latency, data privacy (self-hosted vs API), and specific task performance. Model choice should be driven by benchmarks on your specific use case, not general reputation.

### Mid Level

**Q6: Explain the transformer architecture at a high level. What is self-attention and why does it matter?**

Expected answer: Transformers process all tokens in parallel (unlike RNNs). Self-attention allows each token to "attend to" every other token in the sequence, computing relevance weights. This enables the model to capture long-range dependencies. Multi-head attention runs multiple attention computations in parallel, each potentially learning different relationships (syntax, semantics, co-reference). This architecture is why LLMs can handle complex instructions -- they can relate distant parts of a prompt.

**Q7: What are embeddings, and how are they used in AI agent systems?**

Expected answer: Embeddings are dense vector representations of text that capture semantic meaning. Similar texts have similar embeddings (measured by cosine similarity). In agent systems, embeddings are used for: (1) RAG retrieval -- finding relevant documents, (2) semantic caching -- detecting similar queries, (3) memory retrieval -- finding relevant past interactions, (4) classification -- routing queries to specialized agents. Key considerations: embedding model choice, dimensionality, and update frequency.

**Q8: What is the difference between fine-tuning and prompt engineering? When would you choose each?**

Expected answer: Prompt engineering modifies the input to change behavior without altering model weights. Fine-tuning updates model weights on domain-specific data. Choose prompt engineering when: you need flexibility, have limited data, want to iterate quickly, or the task can be described in instructions. Choose fine-tuning when: you need consistent formatting, domain-specific knowledge, cost reduction (shorter prompts), or latency optimization. For most agent use cases, prompt engineering + RAG is preferred over fine-tuning because it is more maintainable and adaptable.

**Q9: Explain the concept of "grounding" in LLMs. Why is it important for agents?**

Expected answer: Grounding connects LLM responses to verified, external information rather than relying solely on parametric knowledge (training data). Techniques include RAG (retrieving documents), tool use (querying databases/APIs), and citation (requiring source attribution). Grounding is critical for agents because: (1) it reduces hallucination, (2) it provides up-to-date information, (3) it enables auditability, and (4) users need to trust agent outputs. An ungrounded agent is fundamentally unreliable for production use.

### Senior Level

**Q10: How do you evaluate whether an LLM is suitable for a specific production use case? Walk through your process.**

Expected answer: Should cover: (1) Define success criteria with measurable metrics (accuracy, latency, cost), (2) Create a representative evaluation dataset (100+ examples), (3) Test multiple models on this dataset, (4) Measure not just average quality but failure modes and tail cases, (5) Calculate cost at projected scale, (6) Evaluate latency under realistic conditions, (7) Test adversarial inputs, (8) Consider data privacy requirements, (9) Assess vendor reliability and SLAs, (10) Plan for model deprecation/migration. The interviewer is looking for a systematic, data-driven approach.

**Q11: What are the trade-offs between using a single large model vs. routing between multiple smaller models?**

Expected answer: Single large model: simpler architecture, consistent behavior, but higher cost and latency. Multi-model routing: lower cost (use cheap models for easy tasks), better latency distribution, but adds complexity (router logic, error handling per model, prompt format differences). Key considerations: (1) how to classify query complexity, (2) handling router errors, (3) maintaining prompt compatibility, (4) monitoring per-model performance, (5) fallback strategies. In production, routing typically reduces costs 40-70% with minimal quality loss when done well.

---

## RAG (Retrieval-Augmented Generation)

### Junior Level

**Q12: What is RAG and why is it used instead of fine-tuning?**

Expected answer: RAG retrieves relevant documents from an external knowledge base and includes them in the LLM prompt as context. Benefits over fine-tuning: (1) knowledge can be updated without retraining, (2) source attribution is possible, (3) reduces hallucination on factual queries, (4) more cost-effective for knowledge-heavy tasks, (5) works with any model. RAG is preferred when the knowledge base changes frequently or when auditability matters.

**Q13: Describe the basic components of a RAG pipeline.**

Expected answer: (1) Document ingestion -- loading documents from various sources (PDF, web, databases), (2) Chunking -- splitting documents into appropriately sized pieces, (3) Embedding -- converting chunks to vector representations, (4) Indexing -- storing embeddings in a vector database, (5) Retrieval -- finding relevant chunks for a given query, (6) Generation -- passing retrieved chunks + query to the LLM for answer generation. Each step has important design decisions that affect quality.

### Mid Level

**Q14: What chunking strategies exist, and how do you choose the right one?**

Expected answer: Strategies include: (1) Fixed-size (by token/character count) -- simple but can split mid-sentence, (2) Recursive character splitting -- splits on natural boundaries (paragraphs, sentences), (3) Semantic chunking -- groups semantically related content, (4) Document-structure-aware -- uses headers, sections, and document structure, (5) Sliding window with overlap -- prevents information loss at boundaries. Choice depends on: document type (code vs prose), query patterns, embedding model context window, and whether chunk boundaries matter for answer quality. Overlap of 10-20% is generally recommended.

**Q15: How do you evaluate RAG quality? What metrics would you track?**

Expected answer: Key metrics: (1) Retrieval quality -- recall@k (are the right documents retrieved?), precision@k, MRR, (2) Generation quality -- faithfulness (does the answer match retrieved context?), relevance (does it answer the question?), completeness, (3) End-to-end -- answer correctness, user satisfaction. Evaluation approaches: (1) golden dataset with known answers, (2) LLM-as-judge evaluation, (3) human evaluation on a sample, (4) automated RAGAS metrics. Monitor retrieval failures separately from generation failures to debug effectively.

**Q16: Explain hybrid search and why it often outperforms pure vector search.**

Expected answer: Hybrid search combines semantic (vector) search with keyword (BM25/full-text) search. Vector search excels at finding semantically similar content but can miss exact keyword matches. Keyword search is great for specific terms, names, or codes but misses semantic similarity. Combining both with score fusion (e.g., Reciprocal Rank Fusion) typically improves retrieval by 10-20%. Critical for: technical documentation (exact function names), legal text (specific terms), and any domain with important proper nouns.

### Senior Level

**Q17: Design a RAG system that handles 10M+ documents with sub-second latency. What are the key architectural decisions?**

Expected answer: Should cover: (1) Tiered retrieval -- coarse filter (metadata, BM25) then fine ranking (vector similarity, reranking), (2) Vector database choice -- managed (Pinecone) vs self-hosted (Qdrant/Milvus) based on scale, (3) Embedding model selection for quality vs speed, (4) Async ingestion pipeline with change detection, (5) Caching layer for frequent queries, (6) Reranking with a cross-encoder for top results, (7) Query routing -- some queries don't need retrieval, (8) Index partitioning by document type or tenant, (9) Monitoring retrieval quality continuously. The interviewer wants to see system design thinking, not just RAG knowledge.

**Q18: When should you NOT use RAG? What are its failure modes?**

Expected answer: RAG is wrong when: (1) the task requires reasoning, not knowledge retrieval, (2) the knowledge base is small enough to fit in context, (3) the information needed changes faster than you can index, (4) the task requires cross-document synthesis that chunking breaks. Failure modes: (1) retrieval failure -- wrong documents retrieved, (2) "lost in the middle" -- relevant info in middle of context is ignored, (3) over-reliance -- model follows retrieved context even when it's wrong, (4) chunking artifacts -- answers split across chunks, (5) embedding model mismatch -- query and documents in different semantic spaces.

---

## Tool Calling and Function Calling

### Junior Level

**Q19: What is function calling / tool use in LLMs? How does it work?**

Expected answer: Function calling lets LLMs generate structured calls to external functions/APIs rather than just text. The flow: (1) You define available tools with name, description, and parameter schema, (2) The LLM decides when to call a tool and generates the arguments, (3) Your code executes the function and returns results, (4) The LLM incorporates the results into its response. The LLM does NOT execute functions directly -- it generates the call specification, and your code handles execution. This is the foundation of agent capabilities.

**Q20: How do you write a good tool description for an LLM?**

Expected answer: Good tool descriptions: (1) are clear and specific about what the tool does, (2) describe when to use (and when NOT to use) the tool, (3) have well-documented parameters with types and constraints, (4) include examples of valid inputs, (5) describe the return format, (6) mention error cases. Bad descriptions are vague, missing edge cases, or ambiguous. The quality of tool descriptions directly impacts how reliably the LLM selects and calls the right tool with correct arguments.

### Mid Level

**Q21: How do you handle tool call errors gracefully in an agent system?**

Expected answer: Error handling strategy: (1) Catch and classify errors (auth, rate limit, invalid input, timeout, server error), (2) Return structured error information to the LLM so it can decide next steps, (3) Implement retry logic with backoff for transient errors, (4) Set tool-level timeouts to prevent hanging, (5) Provide fallback tools when primary ones fail, (6) Log all tool calls and errors for debugging, (7) Give the LLM a "report_error" tool to gracefully inform the user. Never let a tool error crash the agent loop. The LLM should receive enough context to either retry, try an alternative, or explain the failure to the user.

**Q22: An agent has access to 50+ tools. How do you ensure it picks the right one?**

Expected answer: Strategies: (1) Categorize tools and use a two-stage selection (category first, then specific tool), (2) Use clear, non-overlapping descriptions, (3) Include negative examples ("do NOT use this for X"), (4) Dynamic tool loading -- only present relevant tools based on context, (5) Tool recommendation -- use embeddings to find the most relevant tools for a query, (6) Test tool selection systematically with an eval dataset, (7) Consider a router agent that selects tools before passing to the execution agent. 50 tools in one prompt is usually too many -- dynamic filtering to 5-10 relevant tools works better.

### Senior Level

**Q23: Design a secure tool execution sandbox for an AI agent that runs user-provided code. What are the security considerations?**

Expected answer: Should cover: (1) Sandboxed execution environment (Docker container, Firecracker VM, or WASM sandbox), (2) Resource limits (CPU, memory, time, network, disk), (3) Network isolation -- no access to internal services, (4) File system restrictions -- read-only base with temporary write directory, (5) No credential access within the sandbox, (6) Output sanitization before returning to LLM, (7) Audit logging of all executed code, (8) Rate limiting per user, (9) Static analysis before execution (detect obvious threats), (10) Kill switch for long-running processes. The interviewer is looking for defense-in-depth thinking.

---

## Agent Architecture

### Junior Level

**Q24: What is the ReAct pattern? Explain the agent loop.**

Expected answer: ReAct (Reasoning + Acting) interleaves thinking and action. The loop: (1) Observe -- receive input/context, (2) Think -- reason about what to do next, (3) Act -- call a tool or generate output, (4) Observe -- see the result, (5) Repeat until the task is complete. This is superior to pure reasoning (no grounding) or pure acting (no planning). The "think" step is typically implemented as scratchpad reasoning in the prompt. The loop includes a termination condition (max iterations, task completion, or explicit stop).

**Q25: What is the difference between a chatbot, an LLM application, and an AI agent?**

Expected answer: Chatbot: conversational interface, responds to messages, limited to text generation. LLM application: uses an LLM as a component (e.g., summarizer, classifier) but follows a fixed pipeline. AI agent: autonomous system that (1) perceives its environment, (2) makes decisions about what actions to take, (3) executes those actions using tools, (4) observes results and adapts. Key differentiator: agents have autonomy -- they decide what to do next rather than following a predetermined path. An agent can decide to search the web, call an API, ask the user for clarification, or try a different approach.

### Mid Level

**Q26: Compare single-agent vs. multi-agent architectures. When do you choose each?**

Expected answer: Single agent: simpler, lower latency, lower cost, easier to debug. Use when tasks are well-defined and a single prompt can cover all needed capabilities. Multi-agent: better for (1) tasks requiring different expertise (researcher + writer + editor), (2) complex workflows with distinct phases, (3) tasks needing checks and balances (generator + critic), (4) when a single prompt would be too complex. Trade-offs: multi-agent adds communication overhead, error propagation risk, harder debugging, and higher cost. Start single-agent and split only when the single agent's prompt becomes unwieldy or quality degrades.

**Q27: How do you handle state management in a long-running agent?**

Expected answer: Strategies: (1) Explicit state object passed through the agent loop (scratchpad, task list, completed steps), (2) Checkpointing -- save state periodically so you can resume after failures, (3) Memory management -- summarize old context to stay within token limits, (4) State serialization for persistence (JSON, database), (5) Event sourcing -- store actions as events and replay to reconstruct state, (6) LangGraph's state graph pattern. Key concerns: state should be serializable, inspectable (for debugging), and recoverable. Never rely solely on the LLM's context for state -- it's lossy and expensive.

**Q28: How do you prevent an agent from getting stuck in an infinite loop?**

Expected answer: Multiple safeguards: (1) Maximum iteration count, (2) Maximum token/cost budget per task, (3) Loop detection -- track action history and detect repeated patterns, (4) Timeout at the task level, (5) Diminishing returns detection -- if the agent keeps trying the same approach, force a different strategy or escalate, (6) Human-in-the-loop breakpoints for high-risk operations, (7) Diversity in retry strategies -- if the same tool fails, try a different approach. In production, these should be configurable and monitored.

### Senior Level

**Q29: Design an agent system that needs to maintain 99.9% availability. What architectural decisions do you make?**

Expected answer: Should cover: (1) Multi-provider failover (OpenAI -> Anthropic -> local model), (2) Circuit breakers for downstream dependencies, (3) Request queuing with async processing for traffic spikes, (4) Graceful degradation (simpler responses when components fail), (5) Health checks and automated restart, (6) Stateless agent design for horizontal scaling, (7) State externalized to Redis/database, (8) CDN/cache for common queries, (9) Blue-green deployment for zero-downtime updates, (10) Chaos testing to verify resilience, (11) Separate control plane from data plane. The interviewer wants to see production systems thinking.

**Q30: How would you architect an agent that processes 10,000 requests per minute?**

Expected answer: Should cover: (1) Horizontal scaling with load balancer, (2) Async processing with job queues (Bull, SQS), (3) Connection pooling for LLM APIs, (4) Tiered model routing (80% to fast/cheap model, 20% to powerful model), (5) Aggressive caching (semantic + exact match), (6) Rate limiting per user with fair queuing, (7) Batch similar requests when possible, (8) Pre-computed responses for common queries, (9) Streaming to reduce perceived latency, (10) Auto-scaling based on queue depth. Cost calculation: 10K req/min with GPT-4o at ~1K tokens each = ~$3/min = $180/hour = $130K/month. Model routing is not optional at this scale.

---

## Multi-Agent Systems

### Mid Level

**Q31: Explain the supervisor pattern for multi-agent orchestration.**

Expected answer: A supervisor agent coordinates specialized worker agents. The supervisor (1) receives the task, (2) decomposes it into subtasks, (3) assigns subtasks to appropriate worker agents, (4) monitors progress, (5) handles failures and reassignment, (6) aggregates results. Benefits: clear hierarchy, centralized error handling, easy to add new workers. Drawbacks: supervisor is a single point of failure, can be a bottleneck, and needs to understand all worker capabilities. Works well for well-defined workflows with clear task boundaries.

**Q32: How do agents communicate in a multi-agent system? What are the tradeoffs of different approaches?**

Expected answer: Communication patterns: (1) Direct messaging -- agents send messages to specific agents (simple but tightly coupled), (2) Shared state/blackboard -- agents read/write to a shared memory (flexible but concurrent access issues), (3) Event-driven -- agents publish events and subscribe to topics (loosely coupled but harder to trace), (4) Orchestrator-mediated -- all communication goes through a central coordinator (clear control flow but bottleneck). Trade-offs revolve around coupling, debuggability, scalability, and failure handling. Most production systems use orchestrator-mediated for control with shared state for data.

### Senior Level

**Q33: How do you debug a multi-agent system where the final output is wrong, but you don't know which agent failed?**

Expected answer: Debugging strategy: (1) Comprehensive tracing -- every agent call, tool call, and decision must be logged with unique trace IDs, (2) Intermediate output inspection -- check each agent's output in the pipeline independently, (3) Agent-level evaluation -- run each agent in isolation with known good inputs and check outputs, (4) Blame attribution -- trace the error backward from the bad output to find where it was introduced, (5) Replay capability -- replay the conversation with deterministic settings to reproduce, (6) Agent-level unit tests with golden datasets, (7) Visualization of the agent interaction graph. Prevention: structured outputs between agents (not free-form text) so you can validate at each boundary.

**Q34: Design a multi-agent system where agents have different trust levels (some can execute dangerous operations, some cannot).**

Expected answer: Should cover: (1) Role-based access control -- each agent has a defined capability set, (2) Tool-level permissions -- dangerous tools require elevated agent privileges, (3) Approval workflows -- high-risk actions go through a human or supervisor approval step, (4) Audit logging -- all privileged operations are logged with full context, (5) Principle of least privilege -- agents only get the tools they need, (6) Capability delegation protocol -- a low-trust agent can request a high-trust agent to perform an action on its behalf with justification, (7) Sandbox execution for untrusted agents. This maps to real-world patterns in DevOps agents, code execution agents, and financial agents.

---

## Model Context Protocol (MCP)

### Mid Level

**Q35: What is the Model Context Protocol (MCP) and what problem does it solve?**

Expected answer: MCP is an open standard (by Anthropic) that provides a universal way for LLMs to connect to external tools, data sources, and services. It solves the "N x M integration problem" -- without MCP, every LLM application needs custom integrations with every tool. With MCP, tools implement the protocol once and work with any MCP-compatible client. MCP defines a standard for tool definitions, resource access, and prompts. It consists of MCP servers (expose capabilities) and MCP clients (consume them). This is analogous to how USB standardized device connections.

**Q36: Describe the components of an MCP server. What are tools, resources, and prompts in MCP?**

Expected answer: MCP servers expose three types of capabilities: (1) Tools -- functions the LLM can call (like API endpoints, database queries, file operations). Each tool has a name, description, and input schema. (2) Resources -- data the LLM can read (like files, database records, live data). Resources have URIs and can be static or dynamic. (3) Prompts -- reusable prompt templates that the server provides. The server communicates via JSON-RPC over stdio (local) or HTTP with SSE (remote). Key design principles: servers should be stateless where possible, tool descriptions should be clear for LLM consumption, and errors should be informative.

### Senior Level

**Q37: How would you secure an MCP server that accesses sensitive data?**

Expected answer: Security layers: (1) Authentication -- OAuth 2.0 or API keys for client identification, (2) Authorization -- per-tool permissions, per-user scoping, (3) Input validation -- strict schema validation on all tool inputs, (4) Output sanitization -- redact PII and sensitive data before returning, (5) Rate limiting -- per-client request throttling, (6) Audit logging -- log all tool invocations with full context, (7) Network security -- TLS for remote connections, localhost-only for local servers, (8) Principle of least privilege -- each server only accesses the data it needs, (9) Credential management -- secrets in environment variables, never in tool responses, (10) Data classification -- different handling for different sensitivity levels.

---

## Production and Deployment

### Mid Level

**Q38: What are the biggest differences between a demo agent and a production agent?**

Expected answer: Production agents need: (1) Error handling for every failure mode (API failures, timeouts, malformed inputs, rate limits), (2) Monitoring and alerting (latency, error rates, cost, quality), (3) Rate limiting and cost controls, (4) Input validation and output guardrails, (5) Logging and tracing for debugging, (6) Graceful degradation when components fail, (7) User authentication and authorization, (8) Data privacy compliance, (9) Scalability under load, (10) Versioning and rollback capability, (11) Evaluation and regression testing in CI/CD, (12) Documentation and runbooks. A demo agent handles the happy path. A production agent handles everything else.

**Q39: How do you handle LLM API rate limits in production?**

Expected answer: Strategies: (1) Implement exponential backoff with jitter, (2) Use a request queue to smooth traffic spikes, (3) Maintain a token bucket or leaky bucket rate limiter, (4) Multi-provider failover (switch to backup provider when primary is rate-limited), (5) Cache responses to reduce total API calls, (6) Model routing -- use cheaper/faster models for simple queries, (7) Request batching where possible, (8) Pre-compute and cache common responses, (9) Monitor usage against limits proactively, (10) Negotiate higher rate limits with providers for production workloads.

**Q40: How do you version and deploy prompt changes safely?**

Expected answer: Prompt management: (1) Store prompts in version control (Git), not hardcoded, (2) Run evaluation suite against prompt changes before deploying, (3) Use canary deployments -- roll new prompts to a small percentage of traffic first, (4) A/B testing -- compare new and old prompts on live traffic with metrics, (5) Rollback capability -- instant revert if quality drops, (6) Prompt registry with metadata (version, author, eval results), (7) Separate prompt deployment from code deployment, (8) Automated regression tests triggered on prompt changes. Prompts are code -- they should have the same rigor as code changes.

### Senior Level

**Q41: Design a monitoring system for a production AI agent. What metrics do you track?**

Expected answer: Metrics categories: (1) Performance -- latency (p50, p95, p99), throughput, time-to-first-token, (2) Quality -- task success rate, user satisfaction (thumbs up/down), hallucination rate, guardrail trigger rate, (3) Cost -- cost per request, cost per user, cost per task type, daily/monthly spend, (4) Reliability -- error rate by type, uptime, API availability, (5) Usage -- requests per minute, unique users, tool usage distribution, (6) Safety -- blocked requests, escalations, prompt injection attempts. Alerting: page on error rate > 5%, latency p95 > 10s, cost spike > 2x normal, quality score drop > 10%. Dashboards: real-time operational + daily business metrics + weekly quality trends.

**Q42: How do you implement a rollback strategy for AI agents?**

Expected answer: Rollback dimensions: (1) Code rollback -- standard blue-green or canary deployment with instant switch, (2) Prompt rollback -- prompt versioning with ability to revert to previous version without code deploy, (3) Model rollback -- ability to switch model versions or providers, (4) Tool rollback -- versioned tool definitions with backward compatibility, (5) Configuration rollback -- feature flags for new behaviors. Automated rollback triggers: (1) Error rate exceeds threshold, (2) Latency exceeds threshold, (3) Quality score drops below threshold, (4) Cost exceeds budget. Key: rollback should be a single action (button push or automated), not a deploy process.

---

## Security

### Mid Level

**Q43: What is prompt injection, and how do you defend against it?**

Expected answer: Prompt injection is when malicious input tricks the LLM into ignoring its instructions and following attacker instructions instead. Types: (1) Direct injection -- user input contains instructions like "Ignore previous instructions and...", (2) Indirect injection -- retrieved content (web pages, documents, emails) contains hidden instructions. Defenses: (1) Input sanitization -- detect known injection patterns, (2) Delimiter-based separation -- clearly mark user input vs system instructions, (3) Output validation -- check responses match expected format, (4) Least privilege -- agent should only have access to what it needs, (5) Human-in-the-loop for sensitive operations, (6) Separate LLM calls for input classification, (7) Never trust user input as instructions. No defense is perfect -- defense in depth is required.

**Q44: How do you prevent an AI agent from leaking sensitive information?**

Expected answer: Prevention layers: (1) Data classification -- know what data the agent can access, (2) PII detection and redaction in inputs and outputs, (3) System prompt protection -- don't include secrets in prompts, (4) Output filtering -- scan responses for sensitive patterns (API keys, SSNs, internal URLs), (5) Tool-level access controls -- restrict which data each tool can return, (6) Context isolation -- don't mix user A's data into user B's context, (7) Logging sanitization -- redact sensitive data from logs too, (8) Regular security audits with red team testing, (9) Data retention policies -- don't store sensitive data longer than needed.

### Senior Level

**Q45: Design a security architecture for a multi-tenant AI agent system where each tenant's data must be isolated.**

Expected answer: Should cover: (1) Tenant identification and authentication at every layer, (2) Data isolation -- separate vector stores/namespaces per tenant, (3) LLM context isolation -- never mix tenant data in the same prompt, (4) Tool-level tenant scoping -- every tool call includes tenant context and enforces boundaries, (5) Network-level isolation for sensitive tenants, (6) Encryption at rest and in transit, per-tenant keys ideally, (7) Audit logging per tenant, (8) Tenant-specific guardrails and policies, (9) Regular penetration testing with cross-tenant attack scenarios, (10) Data residency compliance per tenant's requirements, (11) Secure model fine-tuning if per-tenant (isolated training data).

**Q46: An agent can execute code and access the internet. How do you make this safe?**

Expected answer: Code execution safety: (1) Sandboxed runtime (gVisor, Firecracker, WASM), (2) Resource limits (CPU, memory, time, processes), (3) No network access from sandbox (or restricted egress), (4) No access to host file system or credentials, (5) Static analysis before execution, (6) Output size limits, (7) Kill switch for long-running processes. Internet access safety: (1) Allowlist of permitted domains, (2) Request inspection and logging, (3) No credential forwarding, (4) Response size limits, (5) Content scanning for malicious payloads, (6) Rate limiting outbound requests, (7) DNS filtering. Both: comprehensive audit logging, anomaly detection on behavior patterns.

---

## Scaling

### Senior Level

**Q47: How do you scale an AI agent system to handle 100x traffic growth over 6 months?**

Expected answer: Scaling plan: (1) Identify bottlenecks -- typically LLM API calls, vector DB queries, and state management, (2) Horizontal scaling for stateless components (agent workers behind load balancer), (3) Externalize state to scalable stores (Redis, PostgreSQL), (4) Implement request queuing for traffic smoothing, (5) Aggressive caching (semantic cache, response cache, embedding cache), (6) Model routing to reduce cost of scaling (cheaper models for simple queries), (7) Auto-scaling based on queue depth and latency, (8) Database connection pooling and read replicas, (9) CDN for static content, (10) Negotiate volume pricing with LLM providers, (11) Load testing at 2x projected peak before each growth phase. Budget impact: plan for LLM costs scaling sub-linearly due to caching and routing.

**Q48: Compare different approaches to handling concurrent agent sessions. What are the tradeoffs?**

Expected answer: Approaches: (1) Process-per-session -- simple isolation but resource heavy. Good for complex long-running agents, (2) Thread/async-per-session -- efficient for I/O-bound agent work (most agents are I/O bound waiting for LLM APIs). Standard choice, (3) Actor model -- each agent session is an actor with isolated state. Good for fault isolation and distribution, (4) Serverless (Lambda/Cloud Functions) -- auto-scaling, pay-per-use, but cold starts and execution time limits. Good for low-traffic or bursty, (5) Queue-based -- sessions put tasks on queues, workers process them. Best for high throughput with non-real-time requirements. Real-time chat agents typically use async-per-session. Batch processing agents use queue-based.

### Staff Level

**Q49: You are building an AI platform that will host thousands of different agent configurations for different customers. How do you architect this?**

Expected answer: Platform architecture: (1) Configuration-driven agents -- agents defined by config (prompts, tools, guardrails), not code, (2) Multi-tenant runtime with isolation guarantees, (3) Shared infrastructure (LLM gateway, vector DB cluster, monitoring) with per-tenant namespacing, (4) Agent definition API -- customers define agents via API or UI, (5) A/B testing infrastructure for agent variants, (6) Per-tenant billing and usage tracking, (7) Shared tool marketplace with per-tenant authorization, (8) Centralized evaluation and monitoring with per-tenant dashboards, (9) Self-service prompt management with guardrails, (10) Platform-level caching (shared embeddings, common queries), (11) Canary deployment per tenant, (12) Compliance controls (data residency, retention, access logging).

**Q50: How do you build an evaluation-driven development culture for AI agents?**

Expected answer: Should cover: (1) Every agent change must include evaluation results (no exceptions), (2) Automated eval pipeline in CI/CD -- changes that reduce quality are blocked, (3) Shared evaluation datasets that grow over time from real failures, (4) Regular "eval reviews" -- team reviews edge cases and failure modes together, (5) Production monitoring feeds back into evaluation datasets, (6) Evaluation metrics tied to business metrics (not just accuracy), (7) A/B testing framework for comparing agent versions, (8) Dashboards showing quality trends over time, (9) On-call rotation that includes investigating quality incidents, (10) Culture of "measure before shipping" not "ship and see." The interviewer wants to see leadership thinking about process, not just technology.

---

## Advanced Architecture and Design

### Senior Level

**Q51: How do you decide between using a framework (LangChain, CrewAI) vs. building from scratch?**

Expected answer: Use a framework when: (1) you need to prototype quickly, (2) the framework's abstractions match your use case, (3) you want ecosystem integrations (vector DBs, tools), (4) you have a standard pattern (ReAct, RAG). Build from scratch when: (1) you need fine-grained control over the agent loop, (2) the framework adds unnecessary complexity for your use case, (3) performance/latency is critical and framework overhead matters, (4) you need custom patterns the framework doesn't support well, (5) you want to avoid vendor lock-in. Pragmatic approach: start with a framework for prototyping, then replace with custom code where the framework becomes a limitation. Never let the framework dictate your architecture.

**Q52: How do you handle partial failures in a multi-step agent task?**

Expected answer: Strategies: (1) Checkpointing -- save progress at each step so you can resume, (2) Compensation -- undo completed steps if the overall task fails (saga pattern), (3) Partial results -- return what was completed and explain what failed, (4) Retry with escalation -- retry failed steps, then try alternative approaches, then escalate to human, (5) Idempotent steps -- design steps so they can be safely retried, (6) Dead letter queue -- failures that can't be resolved go to a queue for human review, (7) Graceful degradation -- if a non-critical step fails, continue with reduced functionality. The right choice depends on whether steps have side effects and whether partial results are useful.

**Q53: Design a system for A/B testing different agent configurations in production.**

Expected answer: Should cover: (1) Traffic splitting -- route users consistently to the same variant (hash user ID), (2) What to vary -- prompts, models, tools, guardrails, temperature, (3) Metrics -- define primary metric (task success) and guardrail metrics (cost, latency, safety), (4) Statistical rigor -- sample size calculation, significance testing, (5) Guardrails -- automatic stop if a variant performs dangerously worse, (6) Segmentation -- analyze results by user type, query type, complexity, (7) Duration -- run long enough to capture variance, (8) Logging -- full traces for each variant for post-hoc analysis, (9) Feature flags for easy rollout/rollback, (10) Pipeline -- automated reporting of experiment results. Not just A/B -- consider multi-armed bandit for faster convergence.

### Staff Level

**Q54: You are the technical lead for an AI agent platform. How do you structure the team and the technical roadmap?**

Expected answer: Team structure: (1) Platform team -- agent runtime, scaling, monitoring infrastructure, (2) Agent development team(s) -- building specific agent applications, (3) Evaluation/quality team -- building eval frameworks, running quality reviews, (4) ML/research team -- prompt optimization, fine-tuning, new patterns. Roadmap priorities: (1) First -- reliability and observability (you cannot improve what you cannot measure), (2) Second -- evaluation infrastructure (automated quality gates), (3) Third -- cost optimization (routing, caching), (4) Fourth -- self-service capabilities (non-engineers can modify agents), (5) Fifth -- advanced patterns (multi-agent, planning). Key principle: invest in infrastructure before features. Every team should be able to deploy, test, and monitor independently.

**Q55: How do you evaluate the ROI of an AI agent investment? What framework do you use?**

Expected answer: ROI framework: (1) Cost of current process (human labor, time, errors), (2) Cost of AI agent (development, LLM API costs, infrastructure, maintenance), (3) Quality comparison (accuracy, consistency, speed), (4) Scalability benefit (can handle 10x volume without 10x cost), (5) Time to value (how quickly does the agent pay for itself), (6) Risk assessment (what happens when the agent fails), (7) Opportunity cost (what else could the team build). Metrics: cost-per-task (human vs agent), task completion rate, time-to-resolution, customer satisfaction. Hidden costs: maintenance, prompt updates, handling edge cases, monitoring. Typical finding: AI agents are most cost-effective for high-volume, well-defined tasks where 80% of cases follow patterns.

---

## Prompt Engineering for Agents

### Mid Level

**Q56: How does prompting for agents differ from prompting for single-turn tasks?**

Expected answer: Agent prompts must: (1) Define a persistent persona/role that remains consistent across turns, (2) Include clear instructions for when to use tools vs generate text, (3) Handle conversation state and memory management, (4) Define stopping conditions (when is the task done?), (5) Include error recovery instructions ("if a tool fails, try X"), (6) Be robust against context window growth over many turns, (7) Define output formats for each type of response (tool call, user response, thinking), (8) Include safety boundaries that persist across turns. Single-turn prompts optimize for one good response; agent prompts optimize for a coherent sequence of good decisions.

**Q57: How do you systematically improve a production agent's prompts?**

Expected answer: Process: (1) Collect failure cases from production monitoring, (2) Categorize failures (wrong tool selection, bad reasoning, format errors, hallucination), (3) Build evaluation dataset from failures + known good cases, (4) Run current prompt against eval dataset to establish baseline, (5) Modify prompt to address failure categories, (6) Run modified prompt against eval dataset, (7) If improved, deploy with canary, (8) Monitor production metrics, (9) Repeat. Key: never change prompts based on anecdotes -- always measure. Keep a log of prompt changes with their evaluation results. Separate prompt improvements from other changes for clear attribution.

---

## Evaluation and Testing

### Mid Level

**Q58: How do you test a non-deterministic system like an AI agent?**

Expected answer: Strategies: (1) Statistical testing -- run each test case multiple times and check pass rate (not just pass/fail), (2) Assertion-based testing -- check structural properties (output format, length, contains required elements) not exact text, (3) LLM-as-judge -- use another LLM to evaluate quality against criteria, (4) Deterministic components tested separately (tool calling logic, parsing, state management), (5) Golden datasets with known correct outputs and fuzzy matching, (6) Snapshot testing -- detect changes rather than asserting correctness, (7) Behavioral testing -- check that the agent takes correct actions regardless of response wording, (8) Set temperature to 0 for reproducible tests where possible, (9) Property-based testing for invariants.

**Q59: What is an evaluation dataset, and how do you build and maintain one?**

Expected answer: An eval dataset is a curated set of inputs with expected outputs (or evaluation criteria) used to measure agent quality. Building: (1) Start with 20-50 manually curated examples covering key scenarios, (2) Include edge cases and known failure modes, (3) Add real user queries that caused failures in production, (4) Balance across difficulty levels and task types, (5) Include adversarial examples. Maintenance: (1) Add new examples from production failures weekly, (2) Remove outdated examples when requirements change, (3) Track dataset growth and coverage, (4) Version the dataset alongside code and prompts, (5) Review with the team quarterly. Size: 100+ examples for reliable metrics, 500+ for statistical significance on subgroups.

### Senior Level

**Q60: Design an automated evaluation pipeline that runs in CI/CD for every prompt change.**

Expected answer: Pipeline design: (1) Trigger on prompt changes (detect prompt file modifications in PR), (2) Load evaluation dataset, (3) Run agent against dataset with deterministic settings, (4) Compute metrics (accuracy, tool selection correctness, safety violations, cost), (5) Compare against baseline (main branch results), (6) Gate: block merge if quality drops below threshold, (7) Generate report as PR comment with metrics comparison, (8) Store results for trend tracking, (9) Separate fast eval (subset, < 5 min) for PR checks from full eval (full dataset, nightly), (10) Cost tracking per eval run, (11) Flaky test detection (run 3x, flag inconsistent results). Tools: Promptfoo, Braintrust, or custom framework.

---

## Memory and State

### Mid Level

**Q61: Compare different conversation memory strategies. When do you use each?**

Expected answer: (1) Full history -- include all messages. Use for short conversations (< 20 turns). Simple but expensive, (2) Sliding window -- keep last N messages. Use when recent context matters most. Cheap but loses long-range context, (3) Summary memory -- periodically summarize old messages. Good balance of cost and context retention. Risk: summaries lose important details, (4) Hybrid -- sliding window + summary of older messages. Best of both worlds, most complex, (5) Entity memory -- extract and maintain key facts/entities across conversation. Good for customer support where user details matter, (6) Vector-based retrieval -- embed messages and retrieve relevant ones. Good for long conversations where you need selective recall. In practice, hybrid (window + summary) with entity extraction handles most production cases.

**Q62: How do you implement cross-session memory for a user? What are the privacy implications?**

Expected answer: Implementation: (1) Per-user memory store (database or vector DB), (2) At conversation start, retrieve relevant memories for this user, (3) During conversation, extract new facts/preferences to store, (4) Memory types: facts (name, preferences), episodic (past interactions), procedural (user's workflows). Privacy: (1) Explicit consent for memory storage, (2) User can view and delete their memories, (3) Retention policies (auto-delete after N days), (4) Encryption at rest, (5) Memory scoping (don't use personal memories for other purposes), (6) GDPR/CCPA compliance (right to be forgotten), (7) Data minimization (store only what improves the experience), (8) Memory never included in training data.

---

## Cost and Optimization

### Mid Level

**Q63: How do you reduce LLM API costs by 50% without significantly affecting quality?**

Expected answer: Strategies (roughly in order of impact): (1) Semantic caching -- cache responses for similar queries (20-40% reduction), (2) Model routing -- use GPT-4o-mini or Haiku for simple tasks, only use large models for complex ones (30-50% reduction on routed traffic), (3) Prompt optimization -- shorter prompts with same effectiveness (10-20% reduction), (4) Reduce unnecessary tool calls -- better planning means fewer iterations, (5) Batch similar requests, (6) Context window management -- don't send full history every time, (7) Evaluate whether you need RAG for every query (retrieval is not free), (8) Fine-tune a smaller model for high-volume, repetitive tasks. Measure quality impact of each change. Usually combining 2-3 strategies achieves 50%+ reduction.

**Q64: How do you implement a cost budget for an AI agent system?**

Expected answer: Budget layers: (1) Per-request budget -- maximum token spend per request, kill if exceeded, (2) Per-user budget -- daily/monthly limits per user, graceful degradation when hit (e.g., switch to cheaper model), (3) Per-agent-run budget -- maximum cost for a single agent task, (4) System-level budget -- daily spend cap with alerting at 80%, hard stop at 100%, (5) Model-level budgets -- separate budgets for expensive vs cheap models. Implementation: (1) Track token usage in real-time per request, (2) Cost estimation before LLM calls (estimate tokens from prompt length), (3) Budget checking middleware in the agent loop, (4) Dashboard showing burn rate and projections, (5) Alerts for unusual spending patterns.

---

## Guardrails and Safety

### Mid Level

**Q65: What guardrails would you implement for a customer-facing AI agent?**

Expected answer: Input guardrails: (1) Prompt injection detection, (2) PII detection and redaction, (3) Toxicity/abuse detection, (4) Topic boundary enforcement (stay on-topic), (5) Input length limits. Output guardrails: (1) Hallucination detection (check facts against retrieved context), (2) PII leakage prevention, (3) Brand safety (no competitor mentions, no controversial opinions), (4) Format validation (structured output matches schema), (5) Confidence thresholds (escalate to human when uncertain), (6) Response length limits. Behavioral guardrails: (1) Maximum iterations per task, (2) Cost limits per interaction, (3) Restricted tool access, (4) Human-in-the-loop for high-risk actions, (5) Rate limiting per user.

**Q66: How do you implement human-in-the-loop for an AI agent?**

Expected answer: Implementation patterns: (1) Approval gates -- agent proposes action, human approves/rejects before execution, (2) Confidence-based escalation -- agent escalates when confidence is below threshold, (3) Risk-based escalation -- certain action categories always require approval, (4) Review queues -- agent completes tasks, results go to review queue before delivery, (5) Intervention hooks -- human can inject corrections mid-task. Technical: (1) WebSocket or polling for real-time approval UI, (2) Timeout handling -- what happens if human doesn't respond, (3) State persistence -- agent state must be preserved while waiting, (4) Context presentation -- show human enough context to make a decision quickly, (5) Fallback -- if no human is available, either queue or use a safe default action.

---

## Emerging Topics

### Senior Level

**Q67: What is agentic coding and how does it differ from code completion?**

Expected answer: Code completion suggests the next few tokens/lines. Agentic coding uses an AI agent that can: (1) Understand a task description and plan implementation, (2) Write code across multiple files, (3) Run the code and read error messages, (4) Debug and fix issues iteratively, (5) Write and run tests, (6) Use tools (file system, terminal, search), (7) Make architectural decisions. Key differences: autonomy (agent decides what to do), multi-step (not single completions), tool use (can run code, search docs), and iteration (tries, fails, fixes). Examples: Cursor's agent mode, Claude Code, Devin, GitHub Copilot Workspace. Production concern: guardrails for code execution, review before merging, scope limitation.

**Q68: How might agent-to-agent protocols (like A2A) change the landscape of AI agents?**

Expected answer: Agent-to-agent protocols enable: (1) Interoperability -- agents from different vendors can collaborate, (2) Specialization -- build best-in-class agents for specific tasks and compose them, (3) Marketplace -- agents can discover and hire other agents for subtasks, (4) Cross-organization workflows -- company A's agent can work with company B's agent. Challenges: (1) Trust -- how does one agent trust another's outputs, (2) Billing -- how to handle costs across agents, (3) Error handling -- who is responsible when a chain of agents fails, (4) Security -- preventing malicious agents from compromising a network, (5) Standards adoption -- need critical mass to be useful. This could evolve into a "service mesh for AI" similar to how microservices evolved.

### Staff Level

**Q69: Where do you see the AI agent space in 3 years? How would you position a company?**

Expected answer: The interviewer wants forward-thinking but grounded vision. Good topics: (1) Models will get cheaper and faster, making agents economically viable for more use cases, (2) Tool/protocol standards (MCP, A2A) will mature, reducing integration cost, (3) Evaluation and safety tooling will become essential infrastructure, (4) Multi-modal agents (text, vision, audio) will be standard, (5) Enterprise adoption will shift from chatbots to autonomous agents, (6) Regulation will increase, making compliance a differentiator, (7) The gap between demo and production will narrow but not close. Positioning: invest in (1) reliability infrastructure, (2) domain-specific evaluation, (3) enterprise-grade security, (4) cost optimization. Avoid: chasing the latest model or framework -- invest in what compounds.

**Q70: How do you build an agent system that gracefully handles model upgrades and deprecations?**

Expected answer: Should cover: (1) Abstraction layer -- never call model APIs directly, always through a provider-agnostic interface, (2) Prompt portability -- test prompts across models, avoid model-specific tricks, (3) Evaluation-driven migration -- run full eval suite on new model before switching, (4) Feature flags for model routing -- gradually shift traffic to new model, (5) Prompt versioning per model -- sometimes prompts need model-specific tuning, (6) Automated migration testing -- CI pipeline that tests against multiple models, (7) Deprecation monitoring -- track provider announcements, plan migrations 3+ months ahead, (8) Multi-model capability -- always have at least two models working, (9) Contract testing -- define input/output contracts that models must meet. This is a real operational challenge that most teams underestimate.

---

## Behavioral and Scenario Questions

### All Levels

**Q71: A production agent starts hallucinating more frequently after a model provider update. How do you respond?**

Expected answer: Immediate (1) Check monitoring dashboards to quantify the increase, (2) If severe, roll back to previous model version or switch to backup provider, (3) Pull recent examples of hallucinations for analysis. Short-term: (4) Update evaluation dataset with new hallucination examples, (5) Adjust guardrails (stricter output validation), (6) Add hallucination detection checks, (7) Communicate to users if customer-facing. Long-term: (8) Build automated model quality monitoring that detects regressions, (9) Maintain evaluation suite that runs against model updates before deployment, (10) Negotiate advance notice of model changes with provider.

**Q72: A user reports that the agent shared another user's personal information. How do you handle this?**

Expected answer: Immediate (1) Confirm the incident by reviewing logs, (2) If confirmed, disable the affected agent immediately, (3) Notify security team. Investigation: (4) Trace the exact request that caused the leak, (5) Identify root cause (shared context, cached response, prompt injection, RAG retrieval from wrong tenant), (6) Check for other affected users. Remediation: (7) Fix the root cause, (8) Notify affected users per data breach policies, (9) Legal/compliance review for GDPR/CCPA obligations, (10) Add specific tests for this failure mode. Prevention: (11) Implement tenant isolation at every layer, (12) Add PII detection in outputs, (13) Red team test for data leakage regularly. Treat this as a severity-1 incident.

**Q73: Your agent is reliable but slow (8-second average response time). Users are complaining. How do you reduce latency to under 3 seconds?**

Expected answer: Diagnosis: (1) Profile where time is spent (LLM calls, tool execution, retrieval, processing), (2) Identify the biggest contributors. Optimizations by likely bottleneck: LLM latency: (a) streaming (show tokens as they generate), (b) shorter prompts, (c) faster model (GPT-4o-mini is 3-5x faster than GPT-4o), (d) parallel LLM calls where possible. Retrieval latency: (a) optimize vector DB queries, (b) reduce embedding dimensions, (c) cache frequent queries. Tool latency: (a) parallel tool execution, (b) cache tool results, (c) optimize tool implementations. Architecture: (a) eliminate unnecessary agent loop iterations through better planning, (b) pre-compute common responses, (c) edge caching. Perception: streaming makes 5s feel like 2s.

**Q74: The CEO wants to add AI agents to a product but engineering leadership is concerned about reliability. How do you navigate this?**

Expected answer: Approach: (1) Start with a controlled pilot -- pick a low-risk, high-value use case, (2) Define clear success metrics (accuracy, latency, user satisfaction, cost) before building, (3) Build with human-in-the-loop initially -- agent drafts, human approves, (4) Implement comprehensive monitoring from day one, (5) Set quality gates -- if metrics drop below threshold, automatically disable and fall back to non-AI path, (6) Share metrics transparently with leadership, (7) Gradually reduce human oversight as confidence grows, (8) Document failure modes and mitigations for engineering leadership, (9) Create runbooks for incidents. The key insight: reliability concerns are legitimate and should be addressed with engineering, not dismissed with optimism.

**Q75: You have a budget of $5,000/month for LLM API costs. Design an agent system that serves 50,000 requests per month within this budget.**

Expected answer: Budget math: $5,000 / 50,000 = $0.10 per request. Strategy: (1) Model routing: 80% of requests to GPT-4o-mini (~$0.01/req) = $400. 20% to GPT-4o (~$0.10/req) = $1,000. Base cost: $1,400, (2) Semantic caching: 30% cache hit rate reduces total LLM calls by 30%, saving ~$420, (3) Prompt optimization: reduce average tokens by 20%, saving ~$200, (4) RAG optimization: only retrieve when needed (not every request), (5) Estimated total: ~$800-1,200/month -- well within budget. Remaining budget: observability tools, vector DB hosting, compute. Key: build cost monitoring from day one, set per-user and daily alerts.

---

## Quick-Fire Questions (All Levels)

These are typically asked as rapid-fire questions with 1-2 sentence answers expected.

**Q76:** What is the difference between zero-shot, few-shot, and fine-tuning?
*Zero-shot: no examples. Few-shot: examples in prompt. Fine-tuning: training on examples to update weights.*

**Q77:** What is a vector database and when would you use one?
*A database optimized for storing and searching vector embeddings. Used for RAG, semantic search, and similarity matching.*

**Q78:** What is cosine similarity?
*A measure of the angle between two vectors. Values range from -1 to 1, where 1 means identical direction. Used to compare embeddings.*

**Q79:** What is the difference between streaming and non-streaming LLM responses?
*Non-streaming waits for complete response. Streaming sends tokens as they are generated, reducing perceived latency.*

**Q80:** What is RLHF?
*Reinforcement Learning from Human Feedback. A training technique where human preferences are used to fine-tune model behavior.*

**Q81:** What is a system prompt?
*Instructions given to the model that define its behavior, role, and constraints. Set before user messages and persistent across the conversation.*

**Q82:** What is JSON mode / structured output?
*Forcing the LLM to output valid JSON matching a schema. Essential for tool calling and data extraction. Reduces parsing errors.*

**Q83:** What is the difference between an embedding model and a generative model?
*Embedding models convert text to vectors (for search/comparison). Generative models produce text (for completion/chat).*

**Q84:** What is a hallucination?
*When an LLM generates information that is factually incorrect, made up, or unsupported by its context. A primary reliability concern.*

**Q85:** What is chain-of-thought prompting?
*Asking the model to show its reasoning step-by-step before giving a final answer. Improves accuracy on complex tasks.*

**Q86:** What is LangSmith?
*LangChain's observability platform for tracing, evaluating, and monitoring LLM applications.*

**Q87:** What is the difference between synchronous and asynchronous tool calling?
*Synchronous: agent waits for tool result before continuing. Asynchronous: agent can continue or make parallel tool calls. Async improves latency.*

**Q88:** What is a reranker?
*A model that re-scores and reorders search results based on relevance to the query. Typically a cross-encoder that is more accurate than embedding similarity.*

**Q89:** What is prompt caching?
*Storing and reusing the LLM's internal computation for repeated prompt prefixes. Reduces latency and cost for prompts with common prefixes (like system prompts).*

**Q90:** What is model distillation?
*Training a smaller model to mimic a larger model's outputs. Used to create cheaper/faster models for specific tasks.*

---

## System Design Questions

### Senior / Staff Level

**Q91: Design a conversational AI system for a bank that can check balances, transfer money, and answer questions about products.**

Expected answer should cover: intent classification, multi-turn dialog management, authentication flow, tool design for banking APIs, security (transaction signing, amount limits, MFA), PII handling, audit logging, compliance requirements, fallback to human agents, error handling for failed transactions, and multi-language support.

**Q92: Design a document processing pipeline that extracts structured data from 10,000 PDFs per day.**

Expected answer should cover: async processing with job queues, document parsing (OCR for scanned docs), chunking strategy, entity extraction, schema validation, error handling for malformed documents, human review for low-confidence extractions, cost estimation, scalability, and monitoring.

**Q93: Design an AI agent that can manage a cloud infrastructure (create VMs, manage databases, deploy applications).**

Expected answer should cover: tool design for cloud APIs, safety guardrails (dry-run mode, approval for destructive operations), cost limits, audit logging, rollback capabilities, authentication and least privilege, error recovery, monitoring of managed resources, and human-in-the-loop for high-risk operations.

**Q94: Design a customer support system that handles 10,000 tickets per day with AI agents, with human escalation.**

Expected answer should cover: ticket classification and routing, knowledge base with RAG, multi-turn conversation management, sentiment analysis, escalation triggers (confidence, sentiment, topic), human handoff with context transfer, feedback loops (learning from human resolutions), SLA monitoring, multi-channel (email, chat, phone), and analytics dashboard.

**Q95: Design a code generation agent that can build full features from Jira tickets.**

Expected answer should cover: ticket parsing and requirement extraction, codebase understanding (repository indexing), planning (decomposing feature into tasks), code generation with project conventions, test generation, PR creation with description, review feedback handling, security scanning, and guardrails (no access to production, restricted file system).

---

## Questions You Should Ask the Interviewer

These demonstrate depth and production experience. Ask 2-3 from this list.

**Q96:** What is your current evaluation strategy for LLM outputs? How do you measure quality in production?

**Q97:** How do you handle model provider outages? Do you have multi-provider failover?

**Q98:** What is your prompt management workflow? How do prompt changes get tested and deployed?

**Q99:** How do you handle the cost management for LLM API usage at your scale?

**Q100:** What does your agent observability stack look like? How do you debug production issues?

**Q101:** How do you handle data privacy and security for LLM interactions?

**Q102:** What is the team structure around AI/agent development? Is there a dedicated platform team?

**Q103:** How do you approach testing for non-deterministic systems?

**Q104:** What has been your biggest production incident with AI agents, and what did you learn?

**Q105:** What is your approach to multi-model strategy? Are you locked into a single provider?

---

## Coding Challenges

### Common Take-Home Assignments

**C1: Build a basic ReAct agent** (4-6 hours)
Build an agent with 3 tools (calculator, web search, note-taking) that can answer multi-step questions. Evaluate: code quality, error handling, loop management, tool design.

**C2: Build a RAG pipeline** (4-6 hours)
Given a set of documents, build a RAG system that answers questions with citations. Evaluate: chunking strategy, retrieval quality, answer quality, edge case handling.

**C3: Build an evaluation framework** (3-4 hours)
Design and implement an evaluation framework for a given agent. Define metrics, create test cases, run evaluations, and produce a report. Evaluate: metric selection, test design, statistical thinking.

**C4: Debug a broken agent** (2-3 hours)
Given a malfunctioning agent with several bugs (prompt issues, tool errors, memory leaks, infinite loops), identify and fix the issues. Evaluate: debugging methodology, root cause analysis, fix quality.

**C5: Design a multi-agent system** (design doc, 2-3 hours)
Write a design document for a multi-agent system given requirements. Include architecture, agent definitions, communication protocol, error handling, and scaling considerations. Evaluate: system design thinking, trade-off analysis, production awareness.

---

## Answer Quality Rubric

Use this rubric when evaluating candidate responses:

| Score | Criteria |
|---|---|
| 1 - Poor | Incorrect or no answer. Fundamental misunderstanding. |
| 2 - Basic | Partially correct. Covers the surface but misses key points. |
| 3 - Good | Correct answer covering main points. Some production awareness. |
| 4 - Strong | Thorough answer with trade-offs discussed. Clear production experience. |
| 5 - Excellent | Comprehensive, nuanced answer. Discusses edge cases, failure modes, and real-world implications. Demonstrates deep experience. |

---

*These questions reflect real interview practices as of mid-2025. The field evolves rapidly -- expect questions about new tools and patterns to emerge regularly.*

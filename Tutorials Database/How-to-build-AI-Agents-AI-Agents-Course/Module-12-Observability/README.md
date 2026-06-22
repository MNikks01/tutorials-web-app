# Module 12 -- Observability & Debugging

> **Student:** Nikhil (MERN Stack Developer, 5+ years experience)
> **Prerequisites:** Module 1-11 (AI Foundations through Evaluation)
> **Duration:** ~50 hours of study + projects
> **Goal:** Build the ability to see inside running AI agents -- trace every decision, log every interaction, measure every cost, and debug failures that would be invisible without proper instrumentation. Observability is the difference between "the agent broke and I have no idea why" and "I can see exactly which step failed, why, and how to fix it."

---

## Why This Module Changes Everything

You have spent eleven modules building increasingly sophisticated AI agents. You can build RAG
pipelines, orchestrate multi-agent systems, and evaluate quality with automated metrics. But
here is a question that should terrify you:

**When your agent fails in production at 3 AM, can you figure out why?**

Not eventually. Not after hours of guessing. Can you pull up a trace, see exactly which LLM
call returned garbage, which tool call timed out, which retrieval step returned irrelevant
documents, and which reasoning step went off the rails? Can you see how much that failed
request cost you? Can you replay it locally to reproduce the bug?

If the answer is no, you are building blind.

Here is the reality of AI observability in 2026:

- **Traditional monitoring is necessary but insufficient.** Your Express.js health checks and
  Datadog dashboards tell you that the server is up and the API responded in 200ms. They tell
  you nothing about whether the LLM hallucinated, whether the agent chose the wrong tool, or
  whether the retrieval step pulled documents from the wrong collection. AI agents fail in ways
  that return 200 OK.
- **Non-determinism makes debugging exponentially harder.** When your Express route handler
  returns the wrong data, you read the code, find the bug, write a test. When your agent
  returns wrong data, the code might be perfectly correct -- the LLM just decided to interpret
  the prompt differently this time. You cannot debug non-deterministic systems with
  deterministic tools.
- **Cost is a first-class metric.** In web development, a slow database query costs you
  latency. In AI, a poorly constructed prompt costs you real money -- every unnecessary token
  in your prompt, every retry loop, every verbose system message is burning cash. Without
  cost observability, you have no idea that your agent is spending $0.50 per request when it
  should spend $0.05.
- **Multi-step reasoning creates invisible failure modes.** Your agent chains five LLM calls,
  three tool invocations, and two retrieval steps. The final answer is wrong. Which step
  introduced the error? Without tracing, you are staring at an input and an output with no
  visibility into the nine intermediate steps.

**The web dev analogy that makes this click:** Think about debugging a complex Express.js
application before you had proper logging and APM tools. You would add `console.log` statements,
deploy, check the logs, add more `console.log` statements, deploy again. It was miserable. Then
tools like Datadog, New Relic, and structured logging transformed the experience. You could see
every request, every database query, every external API call, every error -- all correlated by
request ID. AI observability tools do the same thing for agents, but they also capture the
things unique to AI: prompts, completions, token counts, costs, embedding distances, retrieval
scores, and reasoning chains.

This module teaches you to build observability into your agents from day one, not bolt it on
after your first production incident. By the end, every agent you build will be fully
instrumented -- and you will never again stare at a wrong answer wondering what happened.

---

## Table of Contents

1. [Why AI Observability is Different](#1-why-ai-observability-is-different)
2. [Tracing](#2-tracing)
3. [Logging](#3-logging)
4. [Monitoring and Alerting](#4-monitoring-and-alerting)
5. [Debugging Agents](#5-debugging-agents)
6. [LangSmith](#6-langsmith)
7. [Helicone](#7-helicone)
8. [OpenTelemetry for AI](#8-opentelemetry-for-ai)
9. [Arize Phoenix](#9-arize-phoenix)
10. [Building Custom Observability](#10-building-custom-observability)
11. [Code Examples](#11-code-examples)
12. [Projects](#12-projects)
13. [Interview Questions](#13-interview-questions)
14. [Common Mistakes](#14-common-mistakes)
15. [Production Considerations](#15-production-considerations)
16. [Further Reading](#16-further-reading)

---

## 1. Why AI Observability is Different

### The Observability Gap

Traditional application monitoring answers questions like: Is the server up? How fast are
responses? Are there errors? These are necessary for AI agents too, but they are not sufficient.
AI agents introduce an entirely new category of questions:

```
TRADITIONAL APP OBSERVABILITY vs AI AGENT OBSERVABILITY

Traditional App Questions:              AI Agent Questions:
-------------------------------         ------------------------------------
Is the server responding?               Did the LLM hallucinate?
What is the p99 latency?                Which reasoning step went wrong?
Are there 500 errors?                   Why did the agent choose tool A over B?
Is the database connected?              How many tokens did this request consume?
What is the request throughput?         How much did this request cost?
Is memory usage normal?                 Did retrieval return relevant documents?
Are downstream services healthy?        Is the prompt causing the error or the model?
                                        Did the agent loop instead of terminating?
                                        Are embeddings drifting from the training set?
                                        Is the system prompt being followed?
```

The fundamental difference is that traditional apps are deterministic. Given the same input, the
same code produces the same output. If the output is wrong, the code is wrong. AI agents are
non-deterministic. Given the same input, the same code can produce different outputs. The code
might be correct while the output is wrong. This means you need observability not just for the
infrastructure layer, but for the reasoning layer.

### The Five Pillars of AI Observability

AI observability extends traditional observability with five pillars specific to AI workloads:

```
THE FIVE PILLARS OF AI OBSERVABILITY

  +------------------------------------------------------------------+
  |                     AI OBSERVABILITY STACK                        |
  +------------------------------------------------------------------+
  |                                                                    |
  |  1. TRACING          Follow a request through every step           |
  |     |                 LLM calls, tool calls, retrieval,            |
  |     |                 reasoning chains, sub-agent delegation       |
  |     |                                                              |
  |  2. LOGGING           Structured records of every interaction      |
  |     |                 Prompts, completions, errors, decisions       |
  |     |                 Token counts, latencies, costs               |
  |     |                                                              |
  |  3. METRICS           Quantitative measurements over time          |
  |     |                 Latency distributions, error rates,           |
  |     |                 cost per request, token usage trends          |
  |     |                                                              |
  |  4. EVALUATION        Quality assessment of outputs                |
  |     |                 Hallucination rate, relevance scores,         |
  |     |                 correctness, tool accuracy                   |
  |     |                                                              |
  |  5. COST TRACKING     Financial observability                      |
  |                       Per-request cost, per-user cost,             |
  |                       budget alerts, optimization signals          |
  |                                                                    |
  +------------------------------------------------------------------+
  |  INFRASTRUCTURE: Traditional monitoring (uptime, CPU, memory, etc) |
  +------------------------------------------------------------------+
```

### Why "Just Use Datadog" Is Not Enough

If you already have Datadog, New Relic, or Grafana in your stack, you might think you can
extend them for AI observability. You can -- partially. Traditional APM tools handle the
infrastructure layer well. But they were not designed for:

- **Prompt/completion capture:** APM tools trace HTTP requests, not the content of LLM
  interactions. You need to capture the actual prompts and completions to debug AI issues.
- **Token accounting:** APM tools measure bytes and milliseconds, not tokens. Tokens are the
  unit of cost in AI, and you need per-request, per-model, per-feature token tracking.
- **Semantic analysis:** When a traditional API returns wrong data, the trace shows you the
  database query that returned wrong results. When an LLM returns wrong data, you need to
  analyze the semantic relationship between the prompt, the context, and the output.
- **Multi-step reasoning visibility:** APM tools show you spans for HTTP calls and database
  queries. AI agents need spans for reasoning steps, tool selection decisions, and
  intermediate outputs that never leave the application.
- **Evaluation integration:** Traditional monitoring tells you the system is healthy. AI
  observability needs to tell you the outputs are correct -- which requires integration with
  evaluation frameworks.

The practical approach is to layer AI-specific observability on top of your existing
infrastructure monitoring. You do not replace Datadog -- you complement it with tools designed
for AI workloads.

### Non-Determinism and the Observability Challenge

The non-deterministic nature of LLMs creates specific observability challenges that do not
exist in traditional software:

**The Same Input Problem:** The same user query can produce different outputs on different
runs. This means you cannot simply "reproduce the bug" by sending the same input. You need to
capture the complete context: the prompt, the model, the temperature setting, the system
prompt version, the retrieved documents, and ideally the random seed.

**The Invisible Reasoning Problem:** An LLM's reasoning is opaque. You see the input and the
output, but not the intermediate reasoning. Chain-of-thought prompting makes some reasoning
visible, but the model's actual decision process remains a black box. Observability tools help
you build a picture of what happened from the outside, even though you cannot see inside the
model.

**The Cascading Error Problem:** In a multi-step agent, an error in step 2 might not manifest
until step 5. The LLM might produce a subtly wrong intermediate result that looks correct but
causes a downstream failure. Without tracing every step and logging every intermediate output,
you will attribute the error to step 5 when the real cause is in step 2.

**The Cost Explosion Problem:** A retry loop or a verbose prompt can multiply costs by 10x
without any visible error. The request succeeds, the output is correct, but you just spent
$5 instead of $0.50. Without cost observability, you will not catch these issues until your
monthly bill arrives.

---

## 2. Tracing

### What Traces Mean for AI Agents

In traditional distributed systems, a trace follows a request through multiple services. In
AI agents, a trace follows a request through multiple reasoning steps, LLM calls, tool
invocations, and retrieval operations -- often within a single process.

A trace is a tree of spans. Each span represents a unit of work with a start time, end time,
and metadata. For AI agents, spans typically include:

```
ANATOMY OF AN AI AGENT TRACE

Trace: "Answer user question about Q3 revenue"
Trace ID: abc-123-def-456
Total Duration: 4.2s
Total Cost: $0.0847
Total Tokens: 3,241

+-- [ROOT SPAN] Agent Execution (4.2s)
|   |
|   +-- [SPAN] Planning (0.3s)
|   |   Model: gpt-4o | Tokens: 342 | Cost: $0.0034
|   |   Input: "What was our Q3 revenue by product line?"
|   |   Output: "I need to: 1) Query the database, 2) Calculate totals, 3) Format response"
|   |
|   +-- [SPAN] Tool Call: database_query (1.8s)
|   |   |   Tool: sql_query
|   |   |   Input: "SELECT product_line, SUM(revenue) FROM sales WHERE quarter='Q3' GROUP BY..."
|   |   |   Output: [{product: "Enterprise", revenue: 2400000}, ...]
|   |   |   Status: SUCCESS
|   |   |
|   |   +-- [SPAN] SQL Execution (1.6s)
|   |       Database: analytics-replica
|   |       Rows returned: 4
|   |
|   +-- [SPAN] Tool Call: calculator (0.1s)
|   |   Tool: calculate
|   |   Input: "2400000 + 1800000 + 950000 + 350000"
|   |   Output: "5500000"
|   |   Status: SUCCESS
|   |
|   +-- [SPAN] Response Generation (1.8s)
|       Model: gpt-4o | Tokens: 1,847 | Cost: $0.0421
|       Input: [system prompt + tool results + user question]
|       Output: "Q3 revenue by product line: Enterprise: $2.4M..."
|       Finish Reason: stop
```

### Span Types for AI Workloads

AI observability defines several semantic span types that do not exist in traditional tracing:

**LLM Span:** Represents a call to a language model. Captures:
- Model name and version
- Input messages (system, user, assistant, tool)
- Output message and finish reason
- Token counts (prompt tokens, completion tokens, total)
- Cost (calculated from token counts and model pricing)
- Temperature and other generation parameters
- Latency (time to first token and total generation time)

**Tool Span:** Represents a tool or function call. Captures:
- Tool name and description
- Input parameters
- Output result
- Status (success, failure, timeout)
- Latency
- Whether the tool call was initiated by the LLM or by application logic

**Retrieval Span:** Represents a retrieval operation (vector search, keyword search, etc.).
Captures:
- Query text or embedding
- Number of results returned
- Relevance scores of top results
- Source collection or index
- Latency
- Whether any results were filtered or re-ranked

**Embedding Span:** Represents an embedding generation call. Captures:
- Model name
- Input text (or text length)
- Output dimensions
- Token count and cost
- Latency

**Chain/Agent Span:** Represents a higher-level orchestration step. Captures:
- Chain or agent type (ReAct, Plan-and-Execute, etc.)
- Number of iterations or steps
- Intermediate outputs
- Decision points (why this tool, why this action)
- Total cost and token aggregation for all child spans

### Trace IDs and Correlation

Every trace needs a unique identifier that follows the request through all spans. In AI
agents, trace correlation is critical because a single user request might trigger:

- Multiple LLM calls across different steps
- Tool calls to external services
- Retrieval operations against vector databases
- Sub-agent delegations in multi-agent systems
- Retry loops on failures

Without a trace ID correlating all these operations, you cannot reconstruct what happened
during a request. The trace ID should:

1. Be generated at the entry point (API handler, chat interface, etc.)
2. Be passed to every function, tool call, and sub-agent
3. Be included in all log messages
4. Be stored with every metric data point
5. Be queryable in your observability platform

```
TRACE ID PROPAGATION IN A MULTI-AGENT SYSTEM

User Request (trace_id: tr-001)
    |
    v
[Orchestrator Agent] (span_id: sp-001, parent: none)
    |
    +---> [Research Agent] (span_id: sp-002, parent: sp-001)
    |         |
    |         +---> LLM Call (span_id: sp-003, parent: sp-002)
    |         +---> Web Search Tool (span_id: sp-004, parent: sp-002)
    |         +---> LLM Call (span_id: sp-005, parent: sp-002)
    |
    +---> [Analysis Agent] (span_id: sp-006, parent: sp-001)
    |         |
    |         +---> LLM Call (span_id: sp-007, parent: sp-006)
    |         +---> Calculator Tool (span_id: sp-008, parent: sp-006)
    |
    +---> [Writer Agent] (span_id: sp-009, parent: sp-001)
              |
              +---> LLM Call (span_id: sp-010, parent: sp-009)

All 10 spans share trace_id: tr-001
Any span can be found by querying the trace ID
Parent-child relationships reconstruct the execution tree
```

### Distributed Tracing Across Multi-Agent Systems

When agents run in separate processes or services, trace propagation follows the same patterns
as traditional distributed tracing. The trace context (trace ID, parent span ID, and trace
flags) must be propagated across process boundaries via headers, message metadata, or shared
storage.

For multi-agent systems using message queues or event buses, the trace context should be
included in message metadata. For systems using HTTP between agents, use the W3C Trace Context
standard (`traceparent` header). For systems using shared memory or databases, store the trace
context alongside the task data.

The key principle: no matter how your agents communicate, the trace ID must survive the
boundary crossing. If it does not, you get fragmented traces that cannot be correlated, and
debugging multi-agent failures becomes nearly impossible.

---

## 3. Logging

### Structured Logging for AI

Unstructured logging (`console.log("Got response:", response)`) is useless for AI debugging at
scale. You need structured logging -- every log entry is a JSON object with consistent fields
that can be queried, filtered, and aggregated.

Here is what structured logging looks like for AI agents:

```
UNSTRUCTURED (useless at scale):
"Processing user query: What is the revenue?"
"LLM returned response, tokens: 245"
"Tool call completed"

STRUCTURED (queryable, filterable, useful):
{
  "timestamp": "2026-06-14T10:23:45.123Z",
  "level": "info",
  "traceId": "tr-abc-123",
  "spanId": "sp-def-456",
  "event": "llm.completion",
  "model": "gpt-4o",
  "promptTokens": 1234,
  "completionTokens": 245,
  "totalTokens": 1479,
  "cost": 0.0221,
  "latencyMs": 1847,
  "finishReason": "stop",
  "temperature": 0.1,
  "userId": "user-789",
  "agentId": "research-agent",
  "step": "response_generation"
}
```

### What to Log

For AI agents, you need to log significantly more than traditional applications. Here is a
comprehensive list organized by category:

**Every LLM Call:**
- Model name, version, provider
- Full prompt (system message, user message, assistant messages, tool messages)
- Full completion text
- Token counts (prompt, completion, total)
- Calculated cost
- Latency (time to first token, total generation time)
- Temperature, max_tokens, and other parameters
- Finish reason (stop, length, tool_calls, content_filter)
- Request ID from the provider (for support tickets)

**Every Tool Call:**
- Tool name and description
- Input parameters (sanitized for PII)
- Output result (truncated if large)
- Status (success, failure, timeout, error)
- Latency
- Error message and stack trace (on failure)
- Whether the call was retried

**Every Retrieval Operation:**
- Query text
- Number of results requested vs returned
- Top-k relevance scores
- Source collection or index
- Any filters applied
- Latency
- Whether results were re-ranked

**Agent Decisions:**
- Selected action or tool (and why, if available from chain-of-thought)
- Rejected alternatives (if the agent considered multiple options)
- Iteration count in loops
- Termination reason (task complete, max iterations, error, timeout)

**Errors and Exceptions:**
- Error type and message
- Stack trace
- Input that caused the error
- Retry count and strategy
- Whether the error was recovered from

### Log Levels for AI

Standard log levels apply to AI agents, but the semantics shift slightly:

- **DEBUG:** Full prompt/completion text, embedding vectors, intermediate reasoning steps.
  Never enable in production due to cost and PII concerns. Use for local debugging only.
- **INFO:** LLM call metadata (model, tokens, cost, latency), tool call summaries, agent
  step completions. This is your default production level.
- **WARN:** High latency (above p95 threshold), high token usage (above budget threshold),
  retrieval returning zero results, LLM returning unexpected finish reason, approaching rate
  limits.
- **ERROR:** Tool call failures, LLM API errors, parsing failures (LLM returned invalid
  JSON), agent loop detection (exceeded max iterations), cost budget exceeded.
- **FATAL:** Complete agent failure, unable to connect to LLM provider, critical configuration
  error, data corruption detected.

### PII Redaction

AI logs are especially sensitive because they contain the full text of user interactions.
Prompts and completions can contain names, email addresses, phone numbers, financial
information, medical information, and any other data users share with the agent.

You must redact PII before logging. The strategies are:

1. **Regex-based redaction:** Fast, catches common patterns (emails, phone numbers, SSNs,
   credit card numbers). Misses uncommon formats and context-dependent PII (names, addresses).
2. **NER-based redaction:** Use a Named Entity Recognition model to detect and redact names,
   organizations, locations, and other entities. More accurate than regex, but slower and
   more expensive.
3. **Hash-based pseudonymization:** Replace PII with deterministic hashes. Allows correlation
   across logs (same email always hashes to the same value) without exposing the actual data.
4. **Field-level encryption:** Encrypt PII fields in logs. Authorized users can decrypt for
   debugging. Most secure, but adds complexity.

The practical approach for most teams: use regex-based redaction for common patterns, add
NER-based redaction for sensitive applications (healthcare, finance), and never log full
prompt/completion text in production without redaction.

```
PII REDACTION PIPELINE

Raw Log Entry:
{
  "prompt": "My name is John Smith, email john@example.com, SSN 123-45-6789",
  "completion": "Hello John! I found your account with email john@example.com..."
}

            |
            v
    [Regex Redaction Layer]
    - Email pattern: john@example.com -> [EMAIL_REDACTED]
    - SSN pattern: 123-45-6789 -> [SSN_REDACTED]
            |
            v
    [NER Redaction Layer]
    - Person name: "John Smith" -> [PERSON_REDACTED]
    - Person name: "John" -> [PERSON_REDACTED]
            |
            v

Redacted Log Entry:
{
  "prompt": "My name is [PERSON_REDACTED], email [EMAIL_REDACTED], SSN [SSN_REDACTED]",
  "completion": "Hello [PERSON_REDACTED]! I found your account with email [EMAIL_REDACTED]..."
}
```

---

## 4. Monitoring and Alerting

### Key Metrics for AI Agents

AI agents require metrics beyond traditional application monitoring. Here are the essential
metrics organized by category:

**Latency Metrics:**
- **End-to-end latency (p50, p95, p99):** Total time from user request to response. For
  agents with multiple steps, this can range from 2 seconds to 2 minutes.
- **Time to first token (TTFT):** How long before the user sees the first token of a streaming
  response. Critical for perceived performance.
- **LLM call latency:** Per-model, per-step latency. Helps identify which model or step is
  the bottleneck.
- **Tool call latency:** Per-tool latency. A slow database query or API call can dominate
  total latency.
- **Retrieval latency:** Time spent in vector search and re-ranking.

**Cost Metrics:**
- **Cost per request:** Total LLM cost for a single user request. Should be broken down by
  model and step.
- **Cost per user per day/month:** Aggregate cost by user. Identifies power users and potential
  abuse.
- **Cost per feature:** Which agent features cost the most? Helps prioritize optimization.
- **Token usage by model:** Track prompt vs completion tokens separately. Prompt tokens are
  often the bigger cost driver.
- **Cost trend:** Daily/weekly cost trend. Alerts on sudden increases.

**Quality Metrics:**
- **Error rate:** Percentage of requests that fail completely (LLM API errors, tool failures,
  parse errors).
- **Hallucination rate:** Percentage of responses flagged as hallucinated by automated
  evaluation (from Module 11).
- **Tool accuracy:** Percentage of tool calls that succeed and return useful results.
- **Retrieval relevance:** Average relevance score of retrieved documents.
- **User satisfaction:** Thumbs up/down, explicit ratings, or inferred from follow-up behavior.

**Operational Metrics:**
- **Token throughput:** Tokens per second processed by the system.
- **Rate limit utilization:** How close to provider rate limits. Alert before hitting them.
- **Cache hit rate:** For response caching or semantic caching systems.
- **Agent loop rate:** How often agents exceed maximum iterations (indicates stuck agents).
- **Retry rate:** How often LLM calls or tool calls need retries.

### Dashboard Design

A well-designed observability dashboard gives you immediate visibility into your AI agent's
health, cost, and quality:

```
AI AGENT OBSERVABILITY DASHBOARD LAYOUT

+-------------------------------------------------------------------+
|  OVERVIEW                                                Time: 24h |
|  Requests: 14,523  |  Errors: 23 (0.16%)  |  Avg Cost: $0.042    |
|  p50 Latency: 2.1s |  p95: 5.8s           |  p99: 12.4s          |
+-------------------------------------------------------------------+

+-----------------------------+  +----------------------------------+
|  REQUEST VOLUME (time)      |  |  COST BREAKDOWN (pie)            |
|  ____                       |  |                                  |
|  |  \    /\                 |  |  gpt-4o:       62%  ($384.20)    |
|  |   \  /  \___             |  |  gpt-4o-mini:  24%  ($148.80)    |
|  |    \/       \____        |  |  embeddings:    8%  ($49.60)     |
|  |                  \_      |  |  claude-sonnet:  6%  ($37.20)    |
|  +~~~~~~~~~~~~~~~~~~~~~~~~~~|  +----------------------------------+

+-----------------------------+  +----------------------------------+
|  LATENCY DISTRIBUTION       |  |  ERROR BREAKDOWN (bar)           |
|                             |  |                                  |
|  p50 ===                    |  |  Rate Limit  ||||||||  (12)      |
|  p95 ========               |  |  Timeout     |||||    (8)        |
|  p99 =============          |  |  Parse Error  ||      (2)        |
|                             |  |  Tool Fail    |       (1)        |
|  [Goal: p95 < 5s]          |  |                                  |
+-----------------------------+  +----------------------------------+

+-----------------------------+  +----------------------------------+
|  TOKEN USAGE TREND (area)   |  |  TOP EXPENSIVE REQUESTS          |
|                             |  |                                  |
|   ___      ___              |  |  1. tr-abc: $2.34 (12k tokens)   |
|  /   \    /   \___          |  |  2. tr-def: $1.87 (9k tokens)    |
| /     \__/        \         |  |  3. tr-ghi: $1.23 (7k tokens)    |
|  [prompt] [completion]      |  |  [click to view trace]           |
+-----------------------------+  +----------------------------------+
```

### Alert Design

Alerts for AI agents should cover four categories:

**Availability Alerts:**
- LLM provider API errors exceed threshold (e.g., >5% error rate for 5 minutes)
- Agent health check failures
- Tool service unavailability

**Performance Alerts:**
- p95 latency exceeds SLA (e.g., >10 seconds for 5 minutes)
- Time to first token exceeds threshold
- Token throughput drops below baseline

**Cost Alerts:**
- Hourly cost exceeds budget (e.g., >$50/hour)
- Single request cost exceeds threshold (e.g., >$5 per request -- indicates a loop)
- Daily cost trend significantly above forecast
- Specific user cost exceeds threshold (potential abuse)

**Quality Alerts:**
- Hallucination rate exceeds threshold (requires online evaluation)
- Tool failure rate spikes
- Agent loop rate increases (agents hitting max iterations)
- Retrieval returning zero results above baseline

```
ALERT FLOW FOR AI AGENTS

  [Metric Collection]
        |
        v
  [Threshold Evaluation]
        |
  +-----+-----+
  |           |
  v           v
[WARN]     [CRITICAL]
  |           |
  v           v
[Slack]    [PagerDuty + Slack]
  |           |
  v           v
[Dashboard]  [Auto-mitigation?]
              |
        +-----+-----+
        |           |
        v           v
   [Fallback     [Rate
    Model]        Limit]

Examples:
- WARN: p95 latency > 8s for 5 min  -> Slack notification
- CRITICAL: Error rate > 10% for 2 min -> PagerDuty + auto-fallback to cheaper model
- WARN: Hourly cost > $40 -> Slack notification
- CRITICAL: Single request > $10 -> Kill request + PagerDuty (likely agent loop)
```

---

## 5. Debugging Agents

### Why Agent Debugging is Uniquely Hard

Debugging AI agents is fundamentally different from debugging traditional software. Here are
the unique challenges:

**Non-reproducibility:** Running the same input through the same agent often produces different
outputs. Even with temperature=0, model behavior can vary between API calls due to batching
effects, model updates, and other factors. This means you cannot simply "reproduce the bug" --
you need to capture the complete execution context.

**The "Why Did It Do That?" Problem:** When a traditional function returns the wrong value, you
can trace through the code logic. When an LLM produces wrong output, you cannot trace through
the model's reasoning -- it is a black box. You can only examine the inputs (prompt, context,
few-shot examples) and outputs (completion) and infer what went wrong.

**Multi-step error propagation:** An agent might make a subtle error in step 2 that cascades
through steps 3, 4, and 5, producing a completely wrong final answer. Without per-step logging,
you will assume the error is in the final step.

**Tool interaction complexity:** The agent might call the right tool with the wrong parameters,
the wrong tool with the right parameters, or the right tool at the wrong time. Each scenario
requires different debugging approaches.

### The Debugging Workflow

Here is a systematic workflow for debugging agent failures:

```
AGENT DEBUGGING WORKFLOW

1. IDENTIFY THE FAILURE
   |
   +-- User report: "The agent gave me wrong revenue numbers"
   +-- Alert: Hallucination rate spike detected
   +-- Eval regression: Tool accuracy dropped from 95% to 80%
   |
   v
2. FIND THE TRACE
   |
   +-- Look up the request by user ID, timestamp, or trace ID
   +-- Find the specific trace in your observability platform
   |
   v
3. EXAMINE THE TRACE WATERFALL
   |
   +-- Identify all spans (LLM calls, tool calls, retrieval)
   +-- Check each span's input and output
   +-- Find the first span where the output diverges from expected
   |
   v
4. ISOLATE THE FAILING STEP
   |
   +-- Is it an LLM call? -> Examine prompt, check for missing context
   +-- Is it a tool call? -> Check parameters, check tool response
   +-- Is it retrieval?  -> Check query, check returned documents
   +-- Is it orchestration? -> Check routing logic, check conditions
   |
   v
5. REPRODUCE LOCALLY
   |
   +-- Extract the exact prompt from the trace
   +-- Replay the LLM call with the same parameters
   +-- If reproducible: iterate on the fix
   +-- If not reproducible: analyze the distribution of outputs
   |
   v
6. FIX AND VERIFY
   |
   +-- Fix the prompt, tool, retrieval, or orchestration logic
   +-- Run evaluation suite to check fix does not regress other cases
   +-- Deploy with enhanced monitoring on the fixed component
```

### Trace Replay

Trace replay is the most powerful debugging technique for AI agents. The idea is simple:
capture the complete context of a request (every prompt, every tool result, every retrieval
result) and replay it locally to reproduce the exact behavior.

Effective trace replay requires capturing:
- The complete prompt template and all variable substitutions
- The retrieved documents (with their relevance scores)
- The tool call results (the actual data returned)
- The model version and parameters (temperature, max_tokens, etc.)
- The system prompt version (which may change between deployments)

With all of this captured, you can reconstruct the exact input to each LLM call and replay it.
The output might differ due to non-determinism, but you can at least see what the model was
given and evaluate whether the input was correct.

### Prompt Debugging

Many agent failures are prompt failures. Common prompt issues and how to spot them:

**Missing context:** The prompt does not include information the LLM needs to answer correctly.
Look for: correct answer exists in your data, but the retrieval step did not include it in the
context, or the context was truncated to fit the token limit.

**Conflicting instructions:** The system prompt says one thing, the few-shot examples show
another. Look for: inconsistent behavior depending on which part of the prompt the model
"follows."

**Ambiguous instructions:** The prompt does not specify what to do in edge cases. Look for:
the model makes arbitrary choices when the input is ambiguous (e.g., "summarize" without
specifying length, format, or audience).

**Prompt injection via user input:** The user's input overrides the system prompt instructions.
Look for: the agent behaving as if the system prompt does not exist, especially when the user
input contains directive language.

**Token limit overflow:** The prompt exceeds the context window, causing truncation. Look for:
responses that ignore information that was at the beginning of a long prompt (most models
truncate from the beginning when the context is exceeded at the API level, though many APIs
return an error instead).

### Tool Call Inspection

When an agent calls tools incorrectly, the debugging approach depends on the failure mode:

- **Wrong tool selected:** The agent chose to search the web when it should have queried the
  database. Check the tool descriptions in the prompt -- are they clear enough for the model
  to distinguish between tools?
- **Wrong parameters:** The agent called the right tool with wrong arguments (e.g., wrong date
  format, wrong column name). Check parameter descriptions and add examples.
- **Missing tool call:** The agent answered from its training data instead of calling a tool.
  Check whether the prompt instructs the model to always use tools for certain queries.
- **Unnecessary tool calls:** The agent called tools when it did not need to, wasting latency
  and cost. Check whether the prompt is too aggressive about requiring tool use.
- **Tool call loops:** The agent calls the same tool repeatedly with the same parameters. Add
  loop detection and maximum iteration limits.

---

## 6. LangSmith

### Overview

LangSmith is LangChain's observability and evaluation platform. It provides tracing, datasets,
evaluation, and a prompt hub for LLM applications. While it originated as a companion to the
LangChain framework, it works with any LLM application that uses the LangSmith SDK.

### Core Features

**Tracing:** LangSmith automatically traces every LLM call, tool call, retrieval operation, and
chain execution. Traces are displayed as interactive waterfall diagrams in the web UI. You can
click into any span to see the full input, output, token counts, latency, and cost.

**Datasets:** Create and manage test datasets for evaluation. Each dataset is a collection of
input/output pairs that you can run evaluations against. Datasets can be built manually, from
production traces (click "Add to dataset" on any trace), or from code.

**Evaluation:** Run automated evaluations against datasets. LangSmith provides built-in
evaluators (correctness, relevance, harmfulness) and supports custom evaluators. Results are
displayed as runs with per-example scores, and you can compare runs to detect regressions.

**Hub:** A repository for prompt templates. Version-controlled, with the ability to test prompts
against datasets before deploying them. Useful for teams where multiple people iterate on
prompts.

**Monitoring:** Production dashboards showing trace volume, latency, error rate, token usage,
and cost over time. Supports filtering by tags, metadata, and custom attributes.

### Setup

LangSmith setup requires an API key and environment configuration:

```bash
# Install the LangSmith SDK
npm install langsmith

# Set environment variables
export LANGCHAIN_TRACING_V2=true
export LANGCHAIN_API_KEY=your-api-key
export LANGCHAIN_PROJECT=my-agent-project
```

For non-LangChain applications, you use the LangSmith SDK directly to create traces:

```typescript
import { Client } from "langsmith";
import { traceable } from "langsmith/traceable";

const client = new Client();

// Wrap any async function to make it traceable
const myAgentStep = traceable(async (input: string) => {
  // Your LLM call here
  const result = await callLLM(input);
  return result;
}, { name: "agent_step", tags: ["production"] });
```

### When to Use LangSmith

LangSmith is the right choice when:
- You are already using LangChain/LangGraph and want zero-config tracing
- You need integrated evaluation with datasets and scoring
- You want a managed platform without self-hosting infrastructure
- Your team needs a prompt management workflow

LangSmith is not the right choice when:
- You need to self-host everything (LangSmith is cloud-only, though a self-hosted option
  exists for enterprise)
- You need deep integration with existing Prometheus/Grafana infrastructure
- Cost is a primary concern and you have high trace volume (LangSmith charges per trace)
- You need real-time streaming trace analysis (LangSmith traces are available after completion)

### Pricing Considerations

LangSmith's free tier includes a limited number of traces per month. Paid plans charge per
trace. For high-volume production applications, this cost can be significant. Calculate your
expected trace volume and compare with alternatives before committing. Consider sampling in
production -- trace 10-20% of requests instead of 100% to reduce costs while maintaining
visibility.

---

## 7. Helicone

### Overview

Helicone takes a fundamentally different approach to LLM observability: it operates as a proxy.
Instead of adding an SDK to your application, you point your LLM API calls through Helicone's
proxy, and it automatically logs every request and response.

### How the Proxy Model Works

```
WITHOUT HELICONE:
Your App  ------>  OpenAI API
                   (no logging)

WITH HELICONE:
Your App  ------>  Helicone Proxy  ------>  OpenAI API
                   (logs everything)
                   (caches responses)
                   (rate limits)
                   (tracks cost)
```

The proxy model has a significant advantage: zero code changes. You change the base URL of
your OpenAI client from `https://api.openai.com` to `https://oai.helicone.ai` and add a
Helicone API key header. Every request is automatically logged with full prompt/completion
capture, token counts, latency, and cost.

```typescript
import OpenAI from "openai";

// Before Helicone - standard OpenAI client
const openai = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY,
});

// After Helicone - only change baseURL and add header
const openai = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY,
  baseURL: "https://oai.helicone.ai/v1",
  defaultHeaders: {
    "Helicone-Auth": `Bearer ${process.env.HELICONE_API_KEY}`,
  },
});

// All existing code works unchanged - every call is now logged
```

### Core Features

**Request Logging:** Every LLM request is logged with full details -- prompt, completion, model,
tokens, cost, latency, status code, and headers. Searchable and filterable in the web UI.

**Caching:** Helicone can cache identical requests and return cached responses, reducing cost
and latency. Configurable cache policies (exact match, semantic similarity). Useful for
development and testing.

**Rate Limiting:** Configure rate limits per user, per API key, or per custom attribute. Prevents
individual users from consuming excessive resources.

**Cost Tracking:** Automatic cost calculation based on model pricing. Dashboards showing cost
by model, by user, by feature, and over time. Budget alerts.

**Custom Properties:** Add custom metadata to requests via headers (e.g., `Helicone-Property-UserId`,
`Helicone-Property-Feature`). Enables filtering and grouping by any dimension you define.

**User Tracking:** Track costs and usage per user. Identify power users, detect abuse, and
implement per-user quotas.

### When to Use Helicone

Helicone is the right choice when:
- You want observability with minimal code changes
- Cost tracking and budget management are primary concerns
- You need request caching to reduce costs in development
- You want per-user usage tracking and rate limiting
- Your application makes direct LLM API calls (not through a framework that abstracts them)

Helicone is not the right choice when:
- You need deep agent-level tracing (multi-step, tool calls, retrieval) -- Helicone sees
  individual LLM requests, not the agent orchestration around them
- You cannot route traffic through a proxy (network restrictions, data residency requirements)
- You need self-hosted deployment (Helicone offers cloud and self-hosted options, but the
  self-hosted option requires more setup)
- You need evaluation and dataset management (Helicone focuses on observability, not evaluation)

### Helicone vs LangSmith

The key difference: LangSmith gives you deep agent-level tracing (seeing the entire execution
tree of an agent), while Helicone gives you broad request-level observability (seeing every
LLM API call across your entire infrastructure). Many teams use both -- Helicone for cost
tracking and rate limiting, LangSmith for agent debugging and evaluation.

---

## 8. OpenTelemetry for AI

### Why OpenTelemetry Matters

OpenTelemetry (OTel) is the industry standard for observability instrumentation. If you are
running production infrastructure, you likely already use OTel for tracing and metrics. The
question is: can you extend your existing OTel setup for AI workloads?

The answer is yes, and this is often the best approach for teams with existing observability
infrastructure. Instead of adding a separate AI-specific observability platform, you extend
your OTel instrumentation to capture AI-specific spans and metrics. This means your AI traces
appear alongside your traditional traces in Jaeger, Grafana Tempo, or Datadog -- giving you
a unified view of your entire system.

### Semantic Conventions for AI

The OpenTelemetry community has developed semantic conventions for LLM workloads (as of 2026,
these are stabilizing). The conventions define standard attribute names for LLM spans:

```
OPENTELEMETRY SEMANTIC CONVENTIONS FOR LLM SPANS

Span Name: "llm.chat.completions" or "llm.embeddings"

Standard Attributes:
  gen_ai.system           = "openai" | "anthropic" | "google" | ...
  gen_ai.request.model    = "gpt-4o"
  gen_ai.response.model   = "gpt-4o-2024-08-06"

  gen_ai.usage.input_tokens    = 1234
  gen_ai.usage.output_tokens   = 245
  gen_ai.usage.total_tokens    = 1479

  gen_ai.request.temperature      = 0.1
  gen_ai.request.max_tokens       = 2048
  gen_ai.response.finish_reasons  = ["stop"]

  gen_ai.prompt     = "..." (optional, can be redacted)
  gen_ai.completion = "..." (optional, can be redacted)

Custom Attributes (extend for your needs):
  ai.cost.total          = 0.0221
  ai.agent.name          = "research-agent"
  ai.agent.step          = "planning"
  ai.tool.name           = "database_query"
  ai.retrieval.num_docs  = 5
  ai.retrieval.avg_score = 0.87
```

### Custom Spans for Agent Orchestration

Beyond individual LLM calls, you need to create custom spans for agent-level operations. OTel's
API makes this straightforward:

```typescript
import { trace, SpanKind, SpanStatusCode } from "@opentelemetry/api";

const tracer = trace.getTracer("ai-agent", "1.0.0");

async function runAgent(input: string) {
  return tracer.startActiveSpan("agent.execution", async (rootSpan) => {
    rootSpan.setAttribute("ai.agent.name", "research-agent");
    rootSpan.setAttribute("ai.agent.input", input);

    // Planning step - creates a child span automatically
    const plan = await tracer.startActiveSpan("agent.planning", async (planSpan) => {
      const result = await callLLM(planningPrompt);
      planSpan.setAttribute("gen_ai.usage.total_tokens", result.tokens);
      planSpan.setAttribute("ai.cost.total", result.cost);
      planSpan.end();
      return result;
    });

    // Tool execution - another child span
    const toolResult = await tracer.startActiveSpan("agent.tool_call", async (toolSpan) => {
      toolSpan.setAttribute("ai.tool.name", "database_query");
      const result = await executeTool(plan.tool, plan.params);
      toolSpan.setAttribute("ai.tool.status", "success");
      toolSpan.end();
      return result;
    });

    rootSpan.setAttribute("ai.agent.total_cost", totalCost);
    rootSpan.setStatus({ code: SpanStatusCode.OK });
    rootSpan.end();
    return finalResult;
  });
}
```

### Integration with Existing Infrastructure

The biggest advantage of OTel for AI observability is integration. Your AI agent traces appear
in the same Jaeger/Tempo/Datadog instance as your web server traces, database traces, and
microservice traces. This means:

- You can trace a user request from the web frontend, through your API server, into the AI
  agent, through LLM calls and tool invocations, and back -- all in a single trace.
- Your existing alerting infrastructure (Prometheus Alertmanager, PagerDuty) works for AI
  metrics without additional setup.
- Your team uses the same tools they already know instead of learning a new platform.

The trade-off is that OTel gives you raw building blocks, not AI-specific features. You will
not get automatic cost calculation, prompt/completion viewers, or evaluation integration out of
the box. You build those on top of the raw trace and metric data.

```
OTEL INTEGRATION ARCHITECTURE

+-----------------------------+
|  Your AI Agent Application  |
|  (instrumented with OTel)   |
+-----------+-----------------+
            |
            v
+-----------------------------+
|  OTel Collector             |
|  (receives, processes,      |
|   exports telemetry data)   |
+-----------+-----------------+
            |
   +--------+--------+
   |                 |
   v                 v
+----------+  +-----------+
| Jaeger / |  | Prometheus|
| Tempo    |  |           |
| (traces) |  | (metrics) |
+----------+  +-----------+
   |                 |
   v                 v
+----------+  +-----------+
| Grafana  |  | Grafana   |
| (trace   |  | (metric   |
|  viewer) |  |  dashboards|
+----------+  |  + alerts) |
              +-----------+
```

---

## 9. Arize Phoenix

### Overview

Arize Phoenix is an open-source observability platform specifically designed for LLM
applications. Unlike LangSmith (commercial, managed) and Helicone (proxy-based), Phoenix runs
locally or self-hosted and provides deep analysis capabilities including embedding drift
detection, retrieval analysis, and LLM evaluation.

### Core Features

**Tracing:** Phoenix provides a trace viewer for LLM applications. It captures LLM calls, tool
calls, retrieval operations, and agent steps. The trace viewer shows a waterfall diagram with
full input/output details for each span.

**Embedding Analysis:** Phoenix can visualize and analyze embedding spaces. This is critical for
RAG systems -- you can see whether your document embeddings cluster meaningfully, whether query
embeddings land near relevant documents, and whether embedding distributions drift over time.

**Retrieval Analysis:** For RAG applications, Phoenix provides specific retrieval metrics:
- Retrieval relevance scores over time
- Query/document embedding distance distributions
- Zero-result rate
- Retrieval latency trends

**LLM Evaluation:** Phoenix integrates with evaluation frameworks to score LLM outputs inline
with traces. You can see evaluation scores (relevance, faithfulness, correctness) directly on
the trace, making it easy to identify which traces have quality issues.

**Open Source:** Phoenix is fully open-source (Apache 2.0 license). You can run it locally
during development (`pip install arize-phoenix` and `phoenix serve`) and self-host it in
production. No vendor lock-in, no per-trace pricing.

### When to Use Arize Phoenix

Phoenix is the right choice when:
- You need open-source, self-hosted observability with no per-trace costs
- Embedding analysis and drift detection are important (RAG-heavy applications)
- You want to run observability locally during development
- You need retrieval-specific analysis tools
- Your compliance requirements mandate self-hosted data storage

Phoenix is not the right choice when:
- You want zero-config setup with a managed platform
- You need proxy-based features (caching, rate limiting) -- use Helicone
- You want integrated prompt management -- use LangSmith
- You do not want to manage infrastructure for self-hosting

### Phoenix vs Other Tools

```
OBSERVABILITY TOOL COMPARISON

Feature              | LangSmith | Helicone | OTel+Grafana | Phoenix
---------------------|-----------|----------|--------------|--------
Deployment           | Managed   | Managed  | Self-hosted  | Self-hosted
Agent Tracing        | Deep      | Basic    | Custom       | Deep
Cost Tracking        | Yes       | Best     | Custom       | Yes
Embedding Analysis   | No        | No       | No           | Best
Retrieval Analysis   | Basic     | No       | Custom       | Best
Evaluation           | Best      | No       | No           | Good
Prompt Management    | Yes       | No       | No           | No
Caching/Rate Limit   | No        | Yes      | No           | No
Code Changes Needed  | Moderate  | Minimal  | Significant  | Moderate
Pricing              | Per-trace | Per-req  | Infra only   | Free/OSS
LangChain Integration| Native    | None     | Manual       | Good
Existing Infra Reuse | No        | No       | Best         | Partial
```

---

## 10. Building Custom Observability

### When Off-the-Shelf Is Not Enough

Sometimes the available tools do not fit your specific needs. Common reasons to build custom
observability:

- **Existing infrastructure:** You already have Prometheus, Grafana, and ELK and want to extend
  them rather than add another platform.
- **Custom metrics:** You need metrics specific to your domain (e.g., "order accuracy" for an
  e-commerce agent, "diagnosis correctness" for a medical agent).
- **Cost control:** You have high volume and need to avoid per-trace/per-request pricing.
- **Data residency:** You cannot send trace data to external platforms due to regulatory
  requirements.
- **Integration depth:** You want observability deeply integrated into your agent framework
  rather than bolted on.

### Architecture for Custom Observability

A custom observability stack for AI agents typically looks like this:

```
CUSTOM AI OBSERVABILITY ARCHITECTURE

+----------------------------------------------+
|          YOUR AI AGENT APPLICATION            |
|                                               |
|  +------------------+  +------------------+   |
|  | Tracing Middleware|  | Metrics Middleware|  |
|  | (wraps LLM calls,|  | (counters, histo-|  |
|  |  tool calls,     |  |  grams, gauges)  |  |
|  |  retrieval)      |  |                  |  |
|  +--------+---------+  +--------+---------+  |
|           |                      |            |
+----------------------------------------------+
            |                      |
            v                      v
     +------+------+       +------+------+
     | Log Pipeline |       | Metrics    |
     | (Winston/    |       | Endpoint   |
     |  Pino ->     |       | (Prometheus|
     |  ELK/Loki)  |       |  /metrics) |
     +------+------+       +------+------+
            |                      |
            v                      v
     +------+------+       +------+------+
     | Elasticsearch|       | Prometheus  |
     | or Loki     |       |             |
     +------+------+       +------+------+
            |                      |
            v                      v
     +------+------+       +------+------+
     | Kibana or   |       | Grafana     |
     | Grafana     |       | (dashboards |
     | (log search)|       |  + alerts)  |
     +------+------+       +------+------+
```

### Prometheus Metrics for AI

Prometheus is the standard for metrics collection in modern infrastructure. For AI agents, you
define custom metrics using the standard Prometheus metric types:

- **Counter:** Total LLM calls, total tokens consumed, total errors, total tool calls. Counters
  only go up -- use `rate()` in queries to get per-second rates.
- **Histogram:** Latency distributions (LLM call latency, tool call latency, end-to-end latency).
  Histograms give you p50, p95, p99 percentiles.
- **Gauge:** Current active requests, current cache size, current rate limit utilization. Gauges
  can go up and down.

Key labels (dimensions) for AI metrics:
- `model`: The LLM model name (gpt-4o, claude-sonnet, etc.)
- `agent`: The agent name or type (research-agent, support-agent, etc.)
- `step`: The agent step (planning, tool_call, response_generation, etc.)
- `tool`: The tool name (database_query, web_search, etc.)
- `status`: Success, failure, timeout, etc.
- `user_tier`: Free, paid, enterprise (for per-tier analysis)

### Grafana Dashboard for AI Agents

With Prometheus metrics and Grafana dashboards, you can build visualizations tailored to your
specific agent:

**Row 1 -- Overview:** Total requests, error rate, average cost, p95 latency (stat panels).
**Row 2 -- Latency:** Latency distribution heatmap, latency by step (stacked bar), latency
trend over time (time series).
**Row 3 -- Cost:** Cost per request trend, cost by model (pie), cost by feature (bar),
cumulative daily cost (time series with budget line).
**Row 4 -- Tokens:** Token usage by model and type (prompt vs completion), token trend over
time, top token-consuming endpoints.
**Row 5 -- Quality:** Error rate by type, tool failure rate, agent loop rate, cache hit rate.

---

## 11. Code Examples

### Beginner: Structured Logging for an AI Agent with Winston

This example adds structured logging to a basic AI agent. Every LLM call, tool call, and
agent decision is logged as a structured JSON object with consistent fields.

```typescript
// structured-agent-logger.ts
// Adds structured logging to an AI agent using Winston
// Captures: LLM calls, tool calls, errors, costs, latencies

import winston from "winston";
import OpenAI from "openai";
import { v4 as uuidv4 } from "uuid";

// ─── Logger Configuration ───────────────────────────────────────────────────

// Custom format that adds AI-specific fields
const aiLogFormat = winston.format.combine(
  winston.format.timestamp({ format: "YYYY-MM-DDTHH:mm:ss.SSSZ" }),
  winston.format.errors({ stack: true }),
  winston.format.json()
);

const logger = winston.createLogger({
  level: process.env.LOG_LEVEL || "info",
  format: aiLogFormat,
  defaultMeta: {
    service: "ai-agent",
    environment: process.env.NODE_ENV || "development",
    version: process.env.APP_VERSION || "1.0.0",
  },
  transports: [
    // Console for development
    new winston.transports.Console({
      format: winston.format.combine(
        winston.format.colorize(),
        winston.format.simple()
      ),
    }),
    // File for production (JSON format for log aggregation)
    new winston.transports.File({
      filename: "logs/agent-errors.log",
      level: "error",
      maxsize: 10 * 1024 * 1024, // 10MB
      maxFiles: 5,
    }),
    new winston.transports.File({
      filename: "logs/agent-combined.log",
      maxsize: 50 * 1024 * 1024, // 50MB
      maxFiles: 10,
    }),
  ],
});

// ─── PII Redaction ──────────────────────────────────────────────────────────

const PII_PATTERNS: Array<{ pattern: RegExp; replacement: string }> = [
  { pattern: /\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/gi, replacement: "[EMAIL_REDACTED]" },
  { pattern: /\b\d{3}[-.]?\d{2}[-.]?\d{4}\b/g, replacement: "[SSN_REDACTED]" },
  { pattern: /\b\d{4}[-\s]?\d{4}[-\s]?\d{4}[-\s]?\d{4}\b/g, replacement: "[CC_REDACTED]" },
  { pattern: /\b\d{10,11}\b/g, replacement: "[PHONE_REDACTED]" },
];

function redactPII(text: string): string {
  let redacted = text;
  for (const { pattern, replacement } of PII_PATTERNS) {
    redacted = redacted.replace(pattern, replacement);
  }
  return redacted;
}

// ─── Cost Calculation ───────────────────────────────────────────────────────

// Prices per 1M tokens (as of 2026 -- update these regularly)
const MODEL_PRICING: Record<string, { input: number; output: number }> = {
  "gpt-4o": { input: 2.50, output: 10.00 },
  "gpt-4o-mini": { input: 0.15, output: 0.60 },
  "gpt-4.1": { input: 2.00, output: 8.00 },
  "gpt-4.1-mini": { input: 0.40, output: 1.60 },
  "gpt-4.1-nano": { input: 0.10, output: 0.40 },
  "claude-sonnet-4-20250514": { input: 3.00, output: 15.00 },
  "claude-haiku-4-20250514": { input: 0.80, output: 4.00 },
};

function calculateCost(
  model: string,
  promptTokens: number,
  completionTokens: number
): number {
  const pricing = MODEL_PRICING[model];
  if (!pricing) return 0;
  return (
    (promptTokens / 1_000_000) * pricing.input +
    (completionTokens / 1_000_000) * pricing.output
  );
}

// ─── Logged OpenAI Wrapper ──────────────────────────────────────────────────

interface AgentContext {
  traceId: string;
  userId?: string;
  agentName: string;
  step: string;
}

const openai = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });

async function loggedChatCompletion(
  messages: OpenAI.ChatCompletionMessageParam[],
  context: AgentContext,
  options: { model?: string; temperature?: number; maxTokens?: number } = {}
): Promise<OpenAI.ChatCompletion> {
  const model = options.model || "gpt-4o-mini";
  const startTime = Date.now();
  const spanId = uuidv4();

  logger.info("LLM call started", {
    event: "llm.call.start",
    traceId: context.traceId,
    spanId,
    userId: context.userId,
    agentName: context.agentName,
    step: context.step,
    model,
    temperature: options.temperature ?? 0.1,
    maxTokens: options.maxTokens,
    messageCount: messages.length,
    // Log a redacted summary of messages, not full content at INFO level
    systemPromptLength: messages.find((m) => m.role === "system")
      ? JSON.stringify(messages.find((m) => m.role === "system")).length
      : 0,
  });

  // Full prompt logging at DEBUG level only (never in production)
  logger.debug("LLM call full prompt", {
    event: "llm.call.prompt",
    traceId: context.traceId,
    spanId,
    messages: messages.map((m) => ({
      role: m.role,
      content: redactPII(typeof m.content === "string" ? m.content : JSON.stringify(m.content)),
    })),
  });

  try {
    const response = await openai.chat.completions.create({
      model,
      messages,
      temperature: options.temperature ?? 0.1,
      max_tokens: options.maxTokens,
    });

    const latencyMs = Date.now() - startTime;
    const usage = response.usage;
    const cost = usage
      ? calculateCost(model, usage.prompt_tokens, usage.completion_tokens)
      : 0;

    logger.info("LLM call completed", {
      event: "llm.call.complete",
      traceId: context.traceId,
      spanId,
      userId: context.userId,
      agentName: context.agentName,
      step: context.step,
      model: response.model,
      latencyMs,
      promptTokens: usage?.prompt_tokens,
      completionTokens: usage?.completion_tokens,
      totalTokens: usage?.total_tokens,
      cost: Math.round(cost * 1_000_000) / 1_000_000, // Round to 6 decimal places
      finishReason: response.choices[0]?.finish_reason,
    });

    // Log completion text at DEBUG level only
    logger.debug("LLM call full response", {
      event: "llm.call.response",
      traceId: context.traceId,
      spanId,
      completion: redactPII(response.choices[0]?.message?.content || ""),
    });

    // Warn on high cost or token usage
    if (cost > 0.10) {
      logger.warn("High cost LLM call detected", {
        event: "llm.call.high_cost",
        traceId: context.traceId,
        spanId,
        cost,
        totalTokens: usage?.total_tokens,
        model,
        step: context.step,
      });
    }

    if (latencyMs > 10000) {
      logger.warn("Slow LLM call detected", {
        event: "llm.call.slow",
        traceId: context.traceId,
        spanId,
        latencyMs,
        model,
        step: context.step,
      });
    }

    return response;
  } catch (error) {
    const latencyMs = Date.now() - startTime;

    logger.error("LLM call failed", {
      event: "llm.call.error",
      traceId: context.traceId,
      spanId,
      userId: context.userId,
      agentName: context.agentName,
      step: context.step,
      model,
      latencyMs,
      errorType: error instanceof Error ? error.constructor.name : "UnknownError",
      errorMessage: error instanceof Error ? error.message : String(error),
      // Include rate limit info if available
      ...(error instanceof OpenAI.RateLimitError && {
        rateLimitType: "rate_limit",
        retryAfter: error.headers?.["retry-after"],
      }),
    });

    throw error;
  }
}

// ─── Logged Tool Execution ──────────────────────────────────────────────────

interface ToolDefinition {
  name: string;
  description: string;
  execute: (params: Record<string, unknown>) => Promise<unknown>;
}

async function loggedToolCall(
  tool: ToolDefinition,
  params: Record<string, unknown>,
  context: AgentContext
): Promise<unknown> {
  const spanId = uuidv4();
  const startTime = Date.now();

  logger.info("Tool call started", {
    event: "tool.call.start",
    traceId: context.traceId,
    spanId,
    agentName: context.agentName,
    step: context.step,
    toolName: tool.name,
    params: redactPII(JSON.stringify(params)),
  });

  try {
    const result = await tool.execute(params);
    const latencyMs = Date.now() - startTime;

    logger.info("Tool call completed", {
      event: "tool.call.complete",
      traceId: context.traceId,
      spanId,
      toolName: tool.name,
      latencyMs,
      resultSize: JSON.stringify(result).length,
      status: "success",
    });

    return result;
  } catch (error) {
    const latencyMs = Date.now() - startTime;

    logger.error("Tool call failed", {
      event: "tool.call.error",
      traceId: context.traceId,
      spanId,
      toolName: tool.name,
      latencyMs,
      status: "error",
      errorType: error instanceof Error ? error.constructor.name : "UnknownError",
      errorMessage: error instanceof Error ? error.message : String(error),
      errorStack: error instanceof Error ? error.stack : undefined,
    });

    throw error;
  }
}

// ─── Example Agent Using the Logged Wrappers ────────────────────────────────

interface AgentResponse {
  answer: string;
  traceId: string;
  totalCost: number;
  totalTokens: number;
  totalLatencyMs: number;
}

async function runAgent(
  userQuery: string,
  userId?: string
): Promise<AgentResponse> {
  const traceId = uuidv4();
  const startTime = Date.now();
  let totalCost = 0;
  let totalTokens = 0;

  const context: AgentContext = {
    traceId,
    userId,
    agentName: "support-agent",
    step: "initialization",
  };

  logger.info("Agent execution started", {
    event: "agent.start",
    traceId,
    userId,
    agentName: "support-agent",
    queryLength: userQuery.length,
  });

  try {
    // Step 1: Planning
    context.step = "planning";
    const planResponse = await loggedChatCompletion(
      [
        {
          role: "system",
          content:
            "You are a planning agent. Given a user query, decide what tools to use. Respond with JSON: {\"plan\": [{\"tool\": \"search\" | \"calculate\" | \"none\", \"reason\": \"...\"}]}",
        },
        { role: "user", content: userQuery },
      ],
      context,
      { model: "gpt-4o-mini", temperature: 0 }
    );

    totalTokens += planResponse.usage?.total_tokens || 0;
    totalCost += calculateCost(
      "gpt-4o-mini",
      planResponse.usage?.prompt_tokens || 0,
      planResponse.usage?.completion_tokens || 0
    );

    // Step 2: Execute tools based on plan
    context.step = "tool_execution";
    const toolResults: string[] = [];

    // Simplified tool execution for demonstration
    const searchTool: ToolDefinition = {
      name: "knowledge_search",
      description: "Search the knowledge base",
      execute: async (params) => {
        // Simulate a knowledge base search
        return { results: [`Result for: ${params.query}`] };
      },
    };

    const searchResult = await loggedToolCall(
      searchTool,
      { query: userQuery },
      context
    );
    toolResults.push(JSON.stringify(searchResult));

    // Step 3: Generate response
    context.step = "response_generation";
    const responseCompletion = await loggedChatCompletion(
      [
        {
          role: "system",
          content: "Answer the user's question based on the provided context.",
        },
        {
          role: "user",
          content: `Question: ${userQuery}\n\nContext: ${toolResults.join("\n")}`,
        },
      ],
      context,
      { model: "gpt-4o-mini" }
    );

    totalTokens += responseCompletion.usage?.total_tokens || 0;
    totalCost += calculateCost(
      "gpt-4o-mini",
      responseCompletion.usage?.prompt_tokens || 0,
      responseCompletion.usage?.completion_tokens || 0
    );

    const totalLatencyMs = Date.now() - startTime;
    const answer = responseCompletion.choices[0]?.message?.content || "No response generated.";

    logger.info("Agent execution completed", {
      event: "agent.complete",
      traceId,
      userId,
      agentName: "support-agent",
      totalLatencyMs,
      totalCost: Math.round(totalCost * 1_000_000) / 1_000_000,
      totalTokens,
      stepsCompleted: 3,
      status: "success",
    });

    return { answer, traceId, totalCost, totalTokens, totalLatencyMs };
  } catch (error) {
    const totalLatencyMs = Date.now() - startTime;

    logger.error("Agent execution failed", {
      event: "agent.error",
      traceId,
      userId,
      agentName: "support-agent",
      totalLatencyMs,
      totalCost: Math.round(totalCost * 1_000_000) / 1_000_000,
      totalTokens,
      step: context.step,
      errorType: error instanceof Error ? error.constructor.name : "UnknownError",
      errorMessage: error instanceof Error ? error.message : String(error),
    });

    throw error;
  }
}

// ─── Usage ──────────────────────────────────────────────────────────────────

async function main() {
  const result = await runAgent("What are the shipping policies?", "user-123");
  console.log(`Answer: ${result.answer}`);
  console.log(`Trace ID: ${result.traceId}`);
  console.log(`Cost: $${result.totalCost.toFixed(6)}`);
  console.log(`Tokens: ${result.totalTokens}`);
  console.log(`Latency: ${result.totalLatencyMs}ms`);
}

main().catch(console.error);
```

**What this teaches you:**
- How to create a structured logging setup for AI agents using Winston
- How to wrap LLM calls and tool calls with consistent logging
- How to calculate and track costs per request
- How to redact PII before logging
- How to use trace IDs to correlate all logs for a single request
- How to set appropriate log levels (DEBUG for full prompts, INFO for metadata, WARN for
  anomalies, ERROR for failures)

---

### Intermediate: OpenTelemetry Tracing for an Agent with Custom LLM Spans

This example shows how to add OpenTelemetry tracing to an AI agent, creating custom spans for
LLM calls, tool calls, and agent orchestration that integrate with your existing OTel
infrastructure.

```typescript
// otel-agent-tracing.ts
// Full OpenTelemetry instrumentation for an AI agent
// Creates proper parent-child span relationships
// Exports to Jaeger, Grafana Tempo, or any OTel-compatible backend

import { NodeSDK } from "@opentelemetry/sdk-node";
import { OTLPTraceExporter } from "@opentelemetry/exporter-trace-otlp-http";
import { OTLPMetricExporter } from "@opentelemetry/exporter-metrics-otlp-http";
import { PeriodicExportingMetricReader } from "@opentelemetry/sdk-metrics";
import {
  trace,
  context,
  SpanKind,
  SpanStatusCode,
  Span,
  Attributes,
} from "@opentelemetry/api";
import { Resource } from "@opentelemetry/resources";
import {
  ATTR_SERVICE_NAME,
  ATTR_SERVICE_VERSION,
} from "@opentelemetry/semantic-conventions";
import OpenAI from "openai";

// ─── OTel SDK Initialization ────────────────────────────────────────────────

const sdk = new NodeSDK({
  resource: new Resource({
    [ATTR_SERVICE_NAME]: "ai-agent-service",
    [ATTR_SERVICE_VERSION]: "1.0.0",
    "deployment.environment": process.env.NODE_ENV || "development",
  }),
  traceExporter: new OTLPTraceExporter({
    url: process.env.OTEL_EXPORTER_OTLP_ENDPOINT || "http://localhost:4318/v1/traces",
  }),
  metricReader: new PeriodicExportingMetricReader({
    exporter: new OTLPMetricExporter({
      url: process.env.OTEL_EXPORTER_OTLP_ENDPOINT || "http://localhost:4318/v1/metrics",
    }),
    exportIntervalMillis: 15000,
  }),
});

sdk.start();

// Graceful shutdown
process.on("SIGTERM", async () => {
  await sdk.shutdown();
  process.exit(0);
});

// ─── Tracer and Meter ───────────────────────────────────────────────────────

const tracer = trace.getTracer("ai-agent", "1.0.0");
const openai = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });

// Model pricing for cost calculation (per 1M tokens)
const MODEL_PRICING: Record<string, { input: number; output: number }> = {
  "gpt-4o": { input: 2.50, output: 10.00 },
  "gpt-4o-mini": { input: 0.15, output: 0.60 },
  "gpt-4.1-mini": { input: 0.40, output: 1.60 },
};

function calculateCost(model: string, inputTokens: number, outputTokens: number): number {
  const pricing = MODEL_PRICING[model] || MODEL_PRICING["gpt-4o-mini"];
  return (inputTokens / 1_000_000) * pricing.input + (outputTokens / 1_000_000) * pricing.output;
}

// ─── Instrumented LLM Call ──────────────────────────────────────────────────

interface LLMCallOptions {
  model?: string;
  temperature?: number;
  maxTokens?: number;
  spanName?: string;
  agentName?: string;
  step?: string;
}

async function tracedLLMCall(
  messages: OpenAI.ChatCompletionMessageParam[],
  options: LLMCallOptions = {}
): Promise<OpenAI.ChatCompletion> {
  const model = options.model || "gpt-4o-mini";
  const spanName = options.spanName || "llm.chat.completions";

  return tracer.startActiveSpan(
    spanName,
    {
      kind: SpanKind.CLIENT,
      attributes: {
        // Standard OTel GenAI semantic conventions
        "gen_ai.system": "openai",
        "gen_ai.request.model": model,
        "gen_ai.request.temperature": options.temperature ?? 0.1,
        "gen_ai.request.max_tokens": options.maxTokens || 0,
        // Custom AI agent attributes
        "ai.agent.name": options.agentName || "default",
        "ai.agent.step": options.step || "unknown",
        "ai.messages.count": messages.length,
      },
    },
    async (span: Span) => {
      const startTime = Date.now();

      try {
        const response = await openai.chat.completions.create({
          model,
          messages,
          temperature: options.temperature ?? 0.1,
          max_tokens: options.maxTokens,
        });

        const latencyMs = Date.now() - startTime;
        const usage = response.usage;
        const cost = usage
          ? calculateCost(model, usage.prompt_tokens, usage.completion_tokens)
          : 0;

        // Set response attributes
        span.setAttributes({
          "gen_ai.response.model": response.model,
          "gen_ai.usage.input_tokens": usage?.prompt_tokens || 0,
          "gen_ai.usage.output_tokens": usage?.completion_tokens || 0,
          "gen_ai.usage.total_tokens": usage?.total_tokens || 0,
          "gen_ai.response.finish_reasons": response.choices.map(
            (c) => c.finish_reason
          ),
          "ai.cost.total": cost,
          "ai.latency_ms": latencyMs,
        });

        span.setStatus({ code: SpanStatusCode.OK });
        span.end();
        return response;
      } catch (error) {
        const latencyMs = Date.now() - startTime;

        span.setAttributes({
          "ai.latency_ms": latencyMs,
          "ai.error.type": error instanceof Error ? error.constructor.name : "UnknownError",
          "ai.error.message": error instanceof Error ? error.message : String(error),
        });

        span.setStatus({
          code: SpanStatusCode.ERROR,
          message: error instanceof Error ? error.message : "LLM call failed",
        });
        span.recordException(error as Error);
        span.end();
        throw error;
      }
    }
  );
}

// ─── Instrumented Tool Call ─────────────────────────────────────────────────

async function tracedToolCall<T>(
  toolName: string,
  params: Record<string, unknown>,
  executeFn: () => Promise<T>,
  agentContext?: { agentName?: string; step?: string }
): Promise<T> {
  return tracer.startActiveSpan(
    `tool.${toolName}`,
    {
      kind: SpanKind.INTERNAL,
      attributes: {
        "ai.tool.name": toolName,
        "ai.tool.params": JSON.stringify(params),
        "ai.agent.name": agentContext?.agentName || "default",
        "ai.agent.step": agentContext?.step || "tool_execution",
      },
    },
    async (span: Span) => {
      const startTime = Date.now();

      try {
        const result = await executeFn();
        const latencyMs = Date.now() - startTime;

        span.setAttributes({
          "ai.tool.status": "success",
          "ai.tool.result_size": JSON.stringify(result).length,
          "ai.latency_ms": latencyMs,
        });

        span.setStatus({ code: SpanStatusCode.OK });
        span.end();
        return result;
      } catch (error) {
        const latencyMs = Date.now() - startTime;

        span.setAttributes({
          "ai.tool.status": "error",
          "ai.latency_ms": latencyMs,
        });

        span.setStatus({
          code: SpanStatusCode.ERROR,
          message: error instanceof Error ? error.message : "Tool call failed",
        });
        span.recordException(error as Error);
        span.end();
        throw error;
      }
    }
  );
}

// ─── Instrumented Retrieval ─────────────────────────────────────────────────

interface RetrievalResult {
  documents: Array<{ content: string; score: number; source: string }>;
  queryTimeMs: number;
}

async function tracedRetrieval(
  query: string,
  collection: string,
  topK: number,
  retrieveFn: () => Promise<RetrievalResult>
): Promise<RetrievalResult> {
  return tracer.startActiveSpan(
    "retrieval.vector_search",
    {
      kind: SpanKind.CLIENT,
      attributes: {
        "ai.retrieval.query_length": query.length,
        "ai.retrieval.collection": collection,
        "ai.retrieval.top_k": topK,
      },
    },
    async (span: Span) => {
      try {
        const result = await retrieveFn();

        const scores = result.documents.map((d) => d.score);
        span.setAttributes({
          "ai.retrieval.num_results": result.documents.length,
          "ai.retrieval.avg_score":
            scores.length > 0
              ? scores.reduce((a, b) => a + b, 0) / scores.length
              : 0,
          "ai.retrieval.max_score": scores.length > 0 ? Math.max(...scores) : 0,
          "ai.retrieval.min_score": scores.length > 0 ? Math.min(...scores) : 0,
          "ai.retrieval.query_time_ms": result.queryTimeMs,
        });

        span.setStatus({ code: SpanStatusCode.OK });
        span.end();
        return result;
      } catch (error) {
        span.setStatus({
          code: SpanStatusCode.ERROR,
          message: error instanceof Error ? error.message : "Retrieval failed",
        });
        span.recordException(error as Error);
        span.end();
        throw error;
      }
    }
  );
}

// ─── Full Agent with Tracing ────────────────────────────────────────────────

async function runTracedAgent(userQuery: string, userId: string): Promise<string> {
  return tracer.startActiveSpan(
    "agent.execution",
    {
      kind: SpanKind.SERVER,
      attributes: {
        "ai.agent.name": "research-agent",
        "ai.agent.input_length": userQuery.length,
        "ai.user.id": userId,
      },
    },
    async (rootSpan: Span) => {
      let totalCost = 0;
      let totalTokens = 0;

      try {
        // Step 1: Planning
        const planResponse = await tracedLLMCall(
          [
            {
              role: "system",
              content: `You are a planning agent. Analyze the query and produce a plan.
Respond with JSON: {"needsSearch": true/false, "searchQuery": "...", "reasoning": "..."}`,
            },
            { role: "user", content: userQuery },
          ],
          {
            model: "gpt-4o-mini",
            temperature: 0,
            spanName: "llm.planning",
            agentName: "research-agent",
            step: "planning",
          }
        );

        totalTokens += planResponse.usage?.total_tokens || 0;
        totalCost += calculateCost(
          "gpt-4o-mini",
          planResponse.usage?.prompt_tokens || 0,
          planResponse.usage?.completion_tokens || 0
        );

        const planText = planResponse.choices[0]?.message?.content || "{}";
        let plan: { needsSearch: boolean; searchQuery: string };
        try {
          plan = JSON.parse(planText);
        } catch {
          plan = { needsSearch: false, searchQuery: "" };
        }

        // Step 2: Tool execution (if needed)
        let toolContext = "";
        if (plan.needsSearch) {
          const searchResult = await tracedToolCall(
            "knowledge_search",
            { query: plan.searchQuery },
            async () => {
              // Simulated search
              return {
                results: [
                  `Information about "${plan.searchQuery}" from the knowledge base.`,
                ],
              };
            },
            { agentName: "research-agent", step: "search" }
          );
          toolContext = JSON.stringify(searchResult);
        }

        // Step 3: Response generation
        const responseCompletion = await tracedLLMCall(
          [
            {
              role: "system",
              content: "You are a helpful assistant. Answer based on the provided context.",
            },
            {
              role: "user",
              content: toolContext
                ? `Context: ${toolContext}\n\nQuestion: ${userQuery}`
                : userQuery,
            },
          ],
          {
            model: "gpt-4o-mini",
            spanName: "llm.response_generation",
            agentName: "research-agent",
            step: "response_generation",
          }
        );

        totalTokens += responseCompletion.usage?.total_tokens || 0;
        totalCost += calculateCost(
          "gpt-4o-mini",
          responseCompletion.usage?.prompt_tokens || 0,
          responseCompletion.usage?.completion_tokens || 0
        );

        const answer = responseCompletion.choices[0]?.message?.content || "No answer generated.";

        // Set final span attributes
        rootSpan.setAttributes({
          "ai.agent.total_cost": totalCost,
          "ai.agent.total_tokens": totalTokens,
          "ai.agent.steps_completed": plan.needsSearch ? 3 : 2,
          "ai.agent.used_tools": plan.needsSearch,
        });

        rootSpan.setStatus({ code: SpanStatusCode.OK });
        rootSpan.end();
        return answer;
      } catch (error) {
        rootSpan.setAttributes({
          "ai.agent.total_cost": totalCost,
          "ai.agent.total_tokens": totalTokens,
          "ai.agent.error": true,
        });

        rootSpan.setStatus({
          code: SpanStatusCode.ERROR,
          message: error instanceof Error ? error.message : "Agent failed",
        });
        rootSpan.recordException(error as Error);
        rootSpan.end();
        throw error;
      }
    }
  );
}

// ─── Usage ──────────────────────────────────────────────────────────────────

async function main() {
  console.log("Starting traced agent...");
  console.log("Traces will be exported to:", process.env.OTEL_EXPORTER_OTLP_ENDPOINT || "http://localhost:4318");

  const answer = await runTracedAgent(
    "What are the best practices for error handling in Node.js?",
    "user-456"
  );
  console.log("Answer:", answer);

  // Give the SDK time to flush traces
  await new Promise((resolve) => setTimeout(resolve, 5000));
  await sdk.shutdown();
}

main().catch(console.error);
```

**What this teaches you:**
- How to initialize the OpenTelemetry SDK for Node.js with trace and metric exporters
- How to create custom spans for LLM calls following GenAI semantic conventions
- How to create parent-child span relationships that form a proper trace tree
- How to instrument tool calls and retrieval operations as separate spans
- How to attach AI-specific attributes (cost, tokens, model) to OTel spans
- How to integrate with any OTel-compatible backend (Jaeger, Grafana Tempo, Datadog)

---

### Advanced: Full Observability Middleware

This example builds a complete observability middleware that wraps any AI agent with tracing,
logging, metrics, and cost tracking. It is designed to be dropped into any existing agent
without modifying the agent's core logic.

```typescript
// observability-middleware.ts
// Drop-in observability middleware for any AI agent
// Provides: tracing, structured logging, Prometheus metrics, cost tracking, PII redaction

import { Registry, Counter, Histogram, Gauge, collectDefaultMetrics } from "prom-client";
import winston from "winston";
import { v4 as uuidv4 } from "uuid";
import { EventEmitter } from "events";

// ─── Types ──────────────────────────────────────────────────────────────────

interface LLMCallEvent {
  type: "llm_call";
  traceId: string;
  spanId: string;
  parentSpanId?: string;
  model: string;
  promptTokens: number;
  completionTokens: number;
  totalTokens: number;
  cost: number;
  latencyMs: number;
  finishReason: string;
  status: "success" | "error";
  error?: string;
  agentName: string;
  step: string;
  userId?: string;
}

interface ToolCallEvent {
  type: "tool_call";
  traceId: string;
  spanId: string;
  parentSpanId?: string;
  toolName: string;
  latencyMs: number;
  status: "success" | "error";
  error?: string;
  agentName: string;
  step: string;
}

interface AgentEvent {
  type: "agent_start" | "agent_complete" | "agent_error";
  traceId: string;
  agentName: string;
  totalCost?: number;
  totalTokens?: number;
  totalLatencyMs?: number;
  stepsCompleted?: number;
  userId?: string;
  error?: string;
}

type ObservabilityEvent = LLMCallEvent | ToolCallEvent | AgentEvent;

// ─── PII Redaction Engine ───────────────────────────────────────────────────

class PIIRedactor {
  private patterns: Array<{ regex: RegExp; replacement: string }> = [
    { regex: /\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/gi, replacement: "[EMAIL]" },
    { regex: /\b\d{3}[-.]?\d{2}[-.]?\d{4}\b/g, replacement: "[SSN]" },
    { regex: /\b\d{4}[-\s]?\d{4}[-\s]?\d{4}[-\s]?\d{4}\b/g, replacement: "[CARD]" },
    { regex: /\b\d{3}[-.]?\d{3}[-.]?\d{4}\b/g, replacement: "[PHONE]" },
    { regex: /\b(?:\d{1,3}\.){3}\d{1,3}\b/g, replacement: "[IP]" },
  ];

  redact(text: string): string {
    let result = text;
    for (const { regex, replacement } of this.patterns) {
      result = result.replace(regex, replacement);
    }
    return result;
  }

  addPattern(regex: RegExp, replacement: string): void {
    this.patterns.push({ regex, replacement });
  }
}

// ─── Cost Calculator ────────────────────────────────────────────────────────

class CostCalculator {
  private pricing: Map<string, { input: number; output: number }> = new Map([
    ["gpt-4o", { input: 2.50, output: 10.00 }],
    ["gpt-4o-mini", { input: 0.15, output: 0.60 }],
    ["gpt-4.1", { input: 2.00, output: 8.00 }],
    ["gpt-4.1-mini", { input: 0.40, output: 1.60 }],
    ["gpt-4.1-nano", { input: 0.10, output: 0.40 }],
    ["claude-sonnet-4-20250514", { input: 3.00, output: 15.00 }],
    ["claude-haiku-4-20250514", { input: 0.80, output: 4.00 }],
    ["text-embedding-3-small", { input: 0.02, output: 0 }],
    ["text-embedding-3-large", { input: 0.13, output: 0 }],
  ]);

  calculate(model: string, inputTokens: number, outputTokens: number): number {
    const price = this.pricing.get(model);
    if (!price) {
      // Try prefix matching for versioned model names
      for (const [key, value] of this.pricing.entries()) {
        if (model.startsWith(key)) {
          return (inputTokens / 1_000_000) * value.input +
                 (outputTokens / 1_000_000) * value.output;
        }
      }
      return 0; // Unknown model
    }
    return (inputTokens / 1_000_000) * price.input +
           (outputTokens / 1_000_000) * price.output;
  }

  updatePricing(model: string, inputPer1M: number, outputPer1M: number): void {
    this.pricing.set(model, { input: inputPer1M, output: outputPer1M });
  }
}

// ─── Prometheus Metrics ─────────────────────────────────────────────────────

class AIMetrics {
  public readonly registry: Registry;

  // LLM metrics
  public readonly llmCallsTotal: Counter;
  public readonly llmTokensTotal: Counter;
  public readonly llmCostTotal: Counter;
  public readonly llmLatency: Histogram;
  public readonly llmErrorsTotal: Counter;

  // Tool metrics
  public readonly toolCallsTotal: Counter;
  public readonly toolLatency: Histogram;
  public readonly toolErrorsTotal: Counter;

  // Agent metrics
  public readonly agentRequestsTotal: Counter;
  public readonly agentLatency: Histogram;
  public readonly agentCostPerRequest: Histogram;
  public readonly agentTokensPerRequest: Histogram;
  public readonly agentErrorsTotal: Counter;
  public readonly agentActiveRequests: Gauge;

  constructor() {
    this.registry = new Registry();
    collectDefaultMetrics({ register: this.registry });

    // LLM call metrics
    this.llmCallsTotal = new Counter({
      name: "ai_llm_calls_total",
      help: "Total number of LLM API calls",
      labelNames: ["model", "agent", "step", "status"],
      registers: [this.registry],
    });

    this.llmTokensTotal = new Counter({
      name: "ai_llm_tokens_total",
      help: "Total tokens consumed",
      labelNames: ["model", "agent", "type"], // type: prompt | completion
      registers: [this.registry],
    });

    this.llmCostTotal = new Counter({
      name: "ai_llm_cost_dollars_total",
      help: "Total cost in dollars",
      labelNames: ["model", "agent"],
      registers: [this.registry],
    });

    this.llmLatency = new Histogram({
      name: "ai_llm_latency_seconds",
      help: "LLM call latency in seconds",
      labelNames: ["model", "agent", "step"],
      buckets: [0.1, 0.25, 0.5, 1, 2.5, 5, 10, 25, 60],
      registers: [this.registry],
    });

    this.llmErrorsTotal = new Counter({
      name: "ai_llm_errors_total",
      help: "Total LLM call errors",
      labelNames: ["model", "agent", "error_type"],
      registers: [this.registry],
    });

    // Tool call metrics
    this.toolCallsTotal = new Counter({
      name: "ai_tool_calls_total",
      help: "Total tool calls",
      labelNames: ["tool", "agent", "status"],
      registers: [this.registry],
    });

    this.toolLatency = new Histogram({
      name: "ai_tool_latency_seconds",
      help: "Tool call latency in seconds",
      labelNames: ["tool", "agent"],
      buckets: [0.01, 0.05, 0.1, 0.25, 0.5, 1, 2.5, 5, 10],
      registers: [this.registry],
    });

    this.toolErrorsTotal = new Counter({
      name: "ai_tool_errors_total",
      help: "Total tool call errors",
      labelNames: ["tool", "agent", "error_type"],
      registers: [this.registry],
    });

    // Agent-level metrics
    this.agentRequestsTotal = new Counter({
      name: "ai_agent_requests_total",
      help: "Total agent requests",
      labelNames: ["agent", "status"],
      registers: [this.registry],
    });

    this.agentLatency = new Histogram({
      name: "ai_agent_latency_seconds",
      help: "End-to-end agent latency in seconds",
      labelNames: ["agent"],
      buckets: [0.5, 1, 2.5, 5, 10, 25, 60, 120],
      registers: [this.registry],
    });

    this.agentCostPerRequest = new Histogram({
      name: "ai_agent_cost_per_request_dollars",
      help: "Cost per agent request in dollars",
      labelNames: ["agent"],
      buckets: [0.001, 0.005, 0.01, 0.05, 0.1, 0.5, 1, 5],
      registers: [this.registry],
    });

    this.agentTokensPerRequest = new Histogram({
      name: "ai_agent_tokens_per_request",
      help: "Total tokens per agent request",
      labelNames: ["agent"],
      buckets: [100, 500, 1000, 2500, 5000, 10000, 25000, 50000],
      registers: [this.registry],
    });

    this.agentErrorsTotal = new Counter({
      name: "ai_agent_errors_total",
      help: "Total agent errors",
      labelNames: ["agent", "error_type"],
      registers: [this.registry],
    });

    this.agentActiveRequests = new Gauge({
      name: "ai_agent_active_requests",
      help: "Currently active agent requests",
      labelNames: ["agent"],
      registers: [this.registry],
    });
  }
}

// ─── Observability Middleware ────────────────────────────────────────────────

export class ObservabilityMiddleware extends EventEmitter {
  private logger: winston.Logger;
  private metrics: AIMetrics;
  private costCalculator: CostCalculator;
  private piiRedactor: PIIRedactor;

  constructor(options: {
    serviceName?: string;
    logLevel?: string;
    enableConsole?: boolean;
    logFilePath?: string;
  } = {}) {
    super();

    this.costCalculator = new CostCalculator();
    this.piiRedactor = new PIIRedactor();
    this.metrics = new AIMetrics();

    // Configure logger
    const transports: winston.transport[] = [];

    if (options.enableConsole !== false) {
      transports.push(
        new winston.transports.Console({
          format: winston.format.combine(
            winston.format.colorize(),
            winston.format.simple()
          ),
        })
      );
    }

    if (options.logFilePath) {
      transports.push(
        new winston.transports.File({
          filename: options.logFilePath,
          maxsize: 50 * 1024 * 1024,
          maxFiles: 10,
        })
      );
    }

    this.logger = winston.createLogger({
      level: options.logLevel || "info",
      format: winston.format.combine(
        winston.format.timestamp(),
        winston.format.json()
      ),
      defaultMeta: {
        service: options.serviceName || "ai-agent",
      },
      transports,
    });

    // Listen for events and process them
    this.on("event", (event: ObservabilityEvent) => {
      this.processEvent(event);
    });
  }

  // ─── Public API ─────────────────────────────────────────────────────────

  /**
   * Create a traced execution context for an agent run.
   * Returns helper functions for recording LLM calls, tool calls, etc.
   */
  createTrace(agentName: string, userId?: string) {
    const traceId = uuidv4();
    const startTime = Date.now();
    let totalCost = 0;
    let totalTokens = 0;
    let stepsCompleted = 0;

    // Emit agent start event
    this.emit("event", {
      type: "agent_start",
      traceId,
      agentName,
      userId,
    } as AgentEvent);

    this.metrics.agentActiveRequests.inc({ agent: agentName });

    return {
      traceId,

      /**
       * Record an LLM call
       */
      recordLLMCall: (data: {
        model: string;
        promptTokens: number;
        completionTokens: number;
        latencyMs: number;
        finishReason: string;
        step: string;
        status: "success" | "error";
        error?: string;
        parentSpanId?: string;
      }) => {
        const cost = this.costCalculator.calculate(
          data.model,
          data.promptTokens,
          data.completionTokens
        );
        totalCost += cost;
        totalTokens += data.promptTokens + data.completionTokens;
        stepsCompleted++;

        this.emit("event", {
          type: "llm_call",
          traceId,
          spanId: uuidv4(),
          parentSpanId: data.parentSpanId,
          model: data.model,
          promptTokens: data.promptTokens,
          completionTokens: data.completionTokens,
          totalTokens: data.promptTokens + data.completionTokens,
          cost,
          latencyMs: data.latencyMs,
          finishReason: data.finishReason,
          status: data.status,
          error: data.error,
          agentName,
          step: data.step,
          userId,
        } as LLMCallEvent);
      },

      /**
       * Record a tool call
       */
      recordToolCall: (data: {
        toolName: string;
        latencyMs: number;
        status: "success" | "error";
        error?: string;
        parentSpanId?: string;
      }) => {
        stepsCompleted++;

        this.emit("event", {
          type: "tool_call",
          traceId,
          spanId: uuidv4(),
          parentSpanId: data.parentSpanId,
          toolName: data.toolName,
          latencyMs: data.latencyMs,
          status: data.status,
          error: data.error,
          agentName,
          step: "tool_execution",
        } as ToolCallEvent);
      },

      /**
       * Complete the trace successfully
       */
      complete: () => {
        const totalLatencyMs = Date.now() - startTime;
        this.metrics.agentActiveRequests.dec({ agent: agentName });

        this.emit("event", {
          type: "agent_complete",
          traceId,
          agentName,
          totalCost,
          totalTokens,
          totalLatencyMs,
          stepsCompleted,
          userId,
        } as AgentEvent);

        return { traceId, totalCost, totalTokens, totalLatencyMs };
      },

      /**
       * Complete the trace with an error
       */
      error: (error: Error) => {
        const totalLatencyMs = Date.now() - startTime;
        this.metrics.agentActiveRequests.dec({ agent: agentName });

        this.emit("event", {
          type: "agent_error",
          traceId,
          agentName,
          totalCost,
          totalTokens,
          totalLatencyMs,
          stepsCompleted,
          userId,
          error: error.message,
        } as AgentEvent);

        return { traceId, totalCost, totalTokens, totalLatencyMs };
      },
    };
  }

  /**
   * Get the Prometheus metrics registry (for /metrics endpoint)
   */
  getMetricsRegistry(): Registry {
    return this.metrics.registry;
  }

  /**
   * Get metrics as a string for the /metrics endpoint
   */
  async getMetricsString(): Promise<string> {
    return this.metrics.registry.metrics();
  }

  // ─── Internal Event Processing ──────────────────────────────────────────

  private processEvent(event: ObservabilityEvent): void {
    switch (event.type) {
      case "llm_call":
        this.processLLMCallEvent(event);
        break;
      case "tool_call":
        this.processToolCallEvent(event);
        break;
      case "agent_start":
        this.processAgentStartEvent(event);
        break;
      case "agent_complete":
        this.processAgentCompleteEvent(event);
        break;
      case "agent_error":
        this.processAgentErrorEvent(event);
        break;
    }
  }

  private processLLMCallEvent(event: LLMCallEvent): void {
    // Log
    this.logger.info("LLM call", {
      event: "llm.call",
      traceId: event.traceId,
      spanId: event.spanId,
      model: event.model,
      promptTokens: event.promptTokens,
      completionTokens: event.completionTokens,
      cost: event.cost,
      latencyMs: event.latencyMs,
      finishReason: event.finishReason,
      status: event.status,
      agent: event.agentName,
      step: event.step,
    });

    // Metrics
    this.metrics.llmCallsTotal.inc({
      model: event.model,
      agent: event.agentName,
      step: event.step,
      status: event.status,
    });

    this.metrics.llmTokensTotal.inc(
      { model: event.model, agent: event.agentName, type: "prompt" },
      event.promptTokens
    );
    this.metrics.llmTokensTotal.inc(
      { model: event.model, agent: event.agentName, type: "completion" },
      event.completionTokens
    );

    this.metrics.llmCostTotal.inc(
      { model: event.model, agent: event.agentName },
      event.cost
    );

    this.metrics.llmLatency.observe(
      { model: event.model, agent: event.agentName, step: event.step },
      event.latencyMs / 1000
    );

    if (event.status === "error") {
      this.metrics.llmErrorsTotal.inc({
        model: event.model,
        agent: event.agentName,
        error_type: event.error || "unknown",
      });
    }

    // Warn on high cost
    if (event.cost > 0.10) {
      this.logger.warn("High cost LLM call", {
        event: "llm.high_cost",
        traceId: event.traceId,
        cost: event.cost,
        model: event.model,
        totalTokens: event.totalTokens,
      });
    }
  }

  private processToolCallEvent(event: ToolCallEvent): void {
    this.logger.info("Tool call", {
      event: "tool.call",
      traceId: event.traceId,
      spanId: event.spanId,
      tool: event.toolName,
      latencyMs: event.latencyMs,
      status: event.status,
      agent: event.agentName,
    });

    this.metrics.toolCallsTotal.inc({
      tool: event.toolName,
      agent: event.agentName,
      status: event.status,
    });

    this.metrics.toolLatency.observe(
      { tool: event.toolName, agent: event.agentName },
      event.latencyMs / 1000
    );

    if (event.status === "error") {
      this.metrics.toolErrorsTotal.inc({
        tool: event.toolName,
        agent: event.agentName,
        error_type: event.error || "unknown",
      });
    }
  }

  private processAgentStartEvent(event: AgentEvent): void {
    this.logger.info("Agent started", {
      event: "agent.start",
      traceId: event.traceId,
      agent: event.agentName,
      userId: event.userId,
    });
  }

  private processAgentCompleteEvent(event: AgentEvent): void {
    this.logger.info("Agent completed", {
      event: "agent.complete",
      traceId: event.traceId,
      agent: event.agentName,
      totalCost: event.totalCost,
      totalTokens: event.totalTokens,
      totalLatencyMs: event.totalLatencyMs,
      stepsCompleted: event.stepsCompleted,
      userId: event.userId,
    });

    this.metrics.agentRequestsTotal.inc({
      agent: event.agentName,
      status: "success",
    });

    this.metrics.agentLatency.observe(
      { agent: event.agentName },
      (event.totalLatencyMs || 0) / 1000
    );

    this.metrics.agentCostPerRequest.observe(
      { agent: event.agentName },
      event.totalCost || 0
    );

    this.metrics.agentTokensPerRequest.observe(
      { agent: event.agentName },
      event.totalTokens || 0
    );
  }

  private processAgentErrorEvent(event: AgentEvent): void {
    this.logger.error("Agent failed", {
      event: "agent.error",
      traceId: event.traceId,
      agent: event.agentName,
      totalCost: event.totalCost,
      totalTokens: event.totalTokens,
      totalLatencyMs: event.totalLatencyMs,
      error: event.error,
      userId: event.userId,
    });

    this.metrics.agentRequestsTotal.inc({
      agent: event.agentName,
      status: "error",
    });

    this.metrics.agentErrorsTotal.inc({
      agent: event.agentName,
      error_type: event.error || "unknown",
    });

    if (event.totalLatencyMs) {
      this.metrics.agentLatency.observe(
        { agent: event.agentName },
        event.totalLatencyMs / 1000
      );
    }
  }
}

// ─── Express Integration ────────────────────────────────────────────────────

import express from "express";

function createMetricsServer(middleware: ObservabilityMiddleware, port: number = 9090) {
  const app = express();

  app.get("/metrics", async (_req, res) => {
    try {
      const metrics = await middleware.getMetricsString();
      res.set("Content-Type", "text/plain");
      res.send(metrics);
    } catch (error) {
      res.status(500).send("Error collecting metrics");
    }
  });

  app.get("/health", (_req, res) => {
    res.json({ status: "healthy", timestamp: new Date().toISOString() });
  });

  app.listen(port, () => {
    console.log(`Metrics server running on http://localhost:${port}/metrics`);
  });

  return app;
}

// ─── Usage Example ──────────────────────────────────────────────────────────

async function main() {
  // Initialize the observability middleware
  const obs = new ObservabilityMiddleware({
    serviceName: "my-ai-agent",
    logLevel: "info",
    enableConsole: true,
    logFilePath: "logs/agent.log",
  });

  // Start metrics server for Prometheus scraping
  createMetricsServer(obs, 9090);

  // Create a trace for an agent run
  const trace = obs.createTrace("support-agent", "user-123");

  // Simulate an LLM call
  const llmStart = Date.now();
  // ... actual LLM call here ...
  trace.recordLLMCall({
    model: "gpt-4o-mini",
    promptTokens: 500,
    completionTokens: 150,
    latencyMs: Date.now() - llmStart + 800, // Simulated
    finishReason: "stop",
    step: "planning",
    status: "success",
  });

  // Simulate a tool call
  const toolStart = Date.now();
  // ... actual tool call here ...
  trace.recordToolCall({
    toolName: "database_query",
    latencyMs: Date.now() - toolStart + 200, // Simulated
    status: "success",
  });

  // Simulate another LLM call
  trace.recordLLMCall({
    model: "gpt-4o-mini",
    promptTokens: 800,
    completionTokens: 250,
    latencyMs: 1200,
    finishReason: "stop",
    step: "response_generation",
    status: "success",
  });

  // Complete the trace
  const result = trace.complete();
  console.log("Trace completed:", result);
}

main().catch(console.error);
```

**What this teaches you:**
- How to build a reusable observability middleware that separates concerns from agent logic
- How to define Prometheus metrics (counters, histograms, gauges) for AI workloads
- How to use an event-driven architecture for observability (the middleware listens for events
  rather than being called directly)
- How to expose a `/metrics` endpoint for Prometheus scraping
- How to combine structured logging, metrics, and cost tracking in a single system
- How to handle PII redaction as a cross-cutting concern

---

### Production: Complete Observability Stack

This production-grade example brings everything together: OpenTelemetry tracing, Prometheus
metrics, structured logging, PII redaction, cost tracking, alerting rules, and a Grafana
dashboard configuration.

```typescript
// production-observability.ts
// Production-grade observability stack for AI agents
// Includes: OTel tracing, Prometheus metrics, structured logging,
//           PII redaction, cost tracking, budget alerts, trace replay

import { NodeSDK } from "@opentelemetry/sdk-node";
import { OTLPTraceExporter } from "@opentelemetry/exporter-trace-otlp-http";
import {
  trace,
  SpanKind,
  SpanStatusCode,
  Span,
  context as otelContext,
  propagation,
} from "@opentelemetry/api";
import { Resource } from "@opentelemetry/resources";
import { ATTR_SERVICE_NAME, ATTR_SERVICE_VERSION } from "@opentelemetry/semantic-conventions";
import { Registry, Counter, Histogram, Gauge } from "prom-client";
import winston from "winston";
import express, { Request, Response, NextFunction } from "express";
import { v4 as uuidv4 } from "uuid";
import OpenAI from "openai";

// ─── Configuration ──────────────────────────────────────────────────────────

interface ObservabilityConfig {
  serviceName: string;
  serviceVersion: string;
  environment: string;
  otelEndpoint: string;
  logLevel: string;
  costAlertThresholdPerRequest: number; // dollars
  costAlertThresholdPerHour: number;    // dollars
  latencyAlertThresholdMs: number;
  enablePIIRedaction: boolean;
  enableTraceReplay: boolean;
  sampleRate: number; // 0.0 to 1.0, percentage of requests to trace
}

const defaultConfig: ObservabilityConfig = {
  serviceName: "ai-agent-service",
  serviceVersion: "1.0.0",
  environment: process.env.NODE_ENV || "development",
  otelEndpoint: process.env.OTEL_ENDPOINT || "http://localhost:4318",
  logLevel: process.env.LOG_LEVEL || "info",
  costAlertThresholdPerRequest: 1.0,
  costAlertThresholdPerHour: 100.0,
  latencyAlertThresholdMs: 30000,
  enablePIIRedaction: true,
  enableTraceReplay: true,
  sampleRate: 1.0,
};

// ─── PII Redaction (Production Grade) ───────────────────────────────────────

class ProductionPIIRedactor {
  private static readonly PATTERNS: ReadonlyArray<{ regex: RegExp; label: string }> = [
    { regex: /\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/gi, label: "EMAIL" },
    { regex: /\b\d{3}[-.]?\d{2}[-.]?\d{4}\b/g, label: "SSN" },
    { regex: /\b\d{4}[-\s]?\d{4}[-\s]?\d{4}[-\s]?\d{4}\b/g, label: "CARD" },
    { regex: /\b\d{3}[-.]?\d{3}[-.]?\d{4}\b/g, label: "PHONE" },
    { regex: /\b(?:\d{1,3}\.){3}\d{1,3}\b/g, label: "IP" },
    // API keys and tokens (common patterns)
    { regex: /\b(?:sk|pk|api|key|token|secret)[-_][a-zA-Z0-9]{20,}\b/gi, label: "API_KEY" },
    // JWT tokens
    { regex: /\beyJ[a-zA-Z0-9_-]*\.eyJ[a-zA-Z0-9_-]*\.[a-zA-Z0-9_-]*/g, label: "JWT" },
  ];

  static redact(text: string): string {
    let result = text;
    for (const { regex, label } of this.PATTERNS) {
      result = result.replace(regex, `[${label}_REDACTED]`);
    }
    return result;
  }

  static redactObject(obj: Record<string, unknown>): Record<string, unknown> {
    const redacted: Record<string, unknown> = {};
    for (const [key, value] of Object.entries(obj)) {
      if (typeof value === "string") {
        redacted[key] = this.redact(value);
      } else if (typeof value === "object" && value !== null) {
        redacted[key] = this.redactObject(value as Record<string, unknown>);
      } else {
        redacted[key] = value;
      }
    }
    return redacted;
  }
}

// ─── Cost Tracker with Budget Alerts ────────────────────────────────────────

class CostTracker {
  private hourlyCosts: Map<string, number> = new Map(); // hour -> cost
  private config: ObservabilityConfig;
  private logger: winston.Logger;

  // Model pricing per 1M tokens
  private static readonly PRICING: Record<string, { input: number; output: number }> = {
    "gpt-4o": { input: 2.50, output: 10.00 },
    "gpt-4o-mini": { input: 0.15, output: 0.60 },
    "gpt-4.1": { input: 2.00, output: 8.00 },
    "gpt-4.1-mini": { input: 0.40, output: 1.60 },
    "gpt-4.1-nano": { input: 0.10, output: 0.40 },
    "claude-sonnet-4-20250514": { input: 3.00, output: 15.00 },
    "claude-haiku-4-20250514": { input: 0.80, output: 4.00 },
  };

  constructor(config: ObservabilityConfig, logger: winston.Logger) {
    this.config = config;
    this.logger = logger;

    // Clean up old hourly data every hour
    setInterval(() => this.cleanupOldHours(), 3600 * 1000);
  }

  calculate(model: string, inputTokens: number, outputTokens: number): number {
    // Try exact match first, then prefix match
    let pricing = CostTracker.PRICING[model];
    if (!pricing) {
      for (const [key, value] of Object.entries(CostTracker.PRICING)) {
        if (model.startsWith(key)) {
          pricing = value;
          break;
        }
      }
    }
    if (!pricing) return 0;

    return (inputTokens / 1_000_000) * pricing.input +
           (outputTokens / 1_000_000) * pricing.output;
  }

  recordCost(cost: number, traceId: string, agentName: string): void {
    // Track hourly costs
    const hourKey = new Date().toISOString().slice(0, 13); // "2026-06-14T10"
    const currentHourlyCost = (this.hourlyCosts.get(hourKey) || 0) + cost;
    this.hourlyCosts.set(hourKey, currentHourlyCost);

    // Alert on per-request cost
    if (cost > this.config.costAlertThresholdPerRequest) {
      this.logger.error("COST ALERT: High cost request detected", {
        event: "alert.cost.per_request",
        traceId,
        agentName,
        cost,
        threshold: this.config.costAlertThresholdPerRequest,
        severity: "critical",
      });
    }

    // Alert on hourly cost
    if (currentHourlyCost > this.config.costAlertThresholdPerHour) {
      this.logger.error("COST ALERT: Hourly budget exceeded", {
        event: "alert.cost.hourly",
        hourKey,
        hourlyCost: currentHourlyCost,
        threshold: this.config.costAlertThresholdPerHour,
        severity: "critical",
      });
    }
  }

  private cleanupOldHours(): void {
    const cutoff = new Date(Date.now() - 48 * 3600 * 1000).toISOString().slice(0, 13);
    for (const key of this.hourlyCosts.keys()) {
      if (key < cutoff) {
        this.hourlyCosts.delete(key);
      }
    }
  }
}

// ─── Trace Replay Store ─────────────────────────────────────────────────────

interface TraceReplayEntry {
  traceId: string;
  timestamp: string;
  agentName: string;
  userId?: string;
  steps: Array<{
    spanId: string;
    type: "llm" | "tool" | "retrieval";
    name: string;
    input: unknown;
    output: unknown;
    model?: string;
    temperature?: number;
    latencyMs: number;
    cost?: number;
    status: string;
  }>;
}

class TraceReplayStore {
  private traces: Map<string, TraceReplayEntry> = new Map();
  private maxTraces: number = 10000;

  startTrace(traceId: string, agentName: string, userId?: string): void {
    this.traces.set(traceId, {
      traceId,
      timestamp: new Date().toISOString(),
      agentName,
      userId,
      steps: [],
    });

    // Evict old traces if we exceed the limit
    if (this.traces.size > this.maxTraces) {
      const oldestKey = this.traces.keys().next().value;
      if (oldestKey) this.traces.delete(oldestKey);
    }
  }

  addStep(traceId: string, step: TraceReplayEntry["steps"][0]): void {
    const entry = this.traces.get(traceId);
    if (entry) {
      entry.steps.push(step);
    }
  }

  getTrace(traceId: string): TraceReplayEntry | undefined {
    return this.traces.get(traceId);
  }

  searchTraces(filter: {
    agentName?: string;
    userId?: string;
    minCost?: number;
    status?: string;
    limit?: number;
  }): TraceReplayEntry[] {
    let results = Array.from(this.traces.values());

    if (filter.agentName) {
      results = results.filter((t) => t.agentName === filter.agentName);
    }
    if (filter.userId) {
      results = results.filter((t) => t.userId === filter.userId);
    }
    if (filter.minCost) {
      results = results.filter((t) => {
        const totalCost = t.steps.reduce((sum, s) => sum + (s.cost || 0), 0);
        return totalCost >= (filter.minCost || 0);
      });
    }

    return results.slice(-(filter.limit || 100));
  }
}

// ─── Production Observability Stack ─────────────────────────────────────────

export class ProductionObservability {
  private config: ObservabilityConfig;
  private logger: winston.Logger;
  private metrics: {
    registry: Registry;
    llmCalls: Counter;
    llmTokens: Counter;
    llmCost: Counter;
    llmLatency: Histogram;
    llmErrors: Counter;
    toolCalls: Counter;
    toolLatency: Histogram;
    toolErrors: Counter;
    agentRequests: Counter;
    agentLatency: Histogram;
    agentCost: Histogram;
    agentActive: Gauge;
    agentLoops: Counter;
  };
  private costTracker: CostTracker;
  private replayStore: TraceReplayStore;
  private tracer: ReturnType<typeof trace.getTracer>;

  constructor(config: Partial<ObservabilityConfig> = {}) {
    this.config = { ...defaultConfig, ...config };

    // Initialize logger
    this.logger = winston.createLogger({
      level: this.config.logLevel,
      format: winston.format.combine(
        winston.format.timestamp(),
        winston.format.errors({ stack: true }),
        winston.format.json()
      ),
      defaultMeta: {
        service: this.config.serviceName,
        version: this.config.serviceVersion,
        environment: this.config.environment,
      },
      transports: [
        new winston.transports.Console({
          format:
            this.config.environment === "development"
              ? winston.format.combine(winston.format.colorize(), winston.format.simple())
              : winston.format.json(),
        }),
        new winston.transports.File({
          filename: "logs/agent-errors.log",
          level: "error",
          maxsize: 10 * 1024 * 1024,
          maxFiles: 5,
        }),
        new winston.transports.File({
          filename: "logs/agent.log",
          maxsize: 50 * 1024 * 1024,
          maxFiles: 10,
        }),
      ],
    });

    // Initialize OTel tracer
    this.tracer = trace.getTracer(this.config.serviceName, this.config.serviceVersion);

    // Initialize Prometheus metrics
    const registry = new Registry();
    this.metrics = {
      registry,
      llmCalls: new Counter({
        name: "ai_llm_calls_total",
        help: "Total LLM API calls",
        labelNames: ["model", "agent", "step", "status", "finish_reason"],
        registers: [registry],
      }),
      llmTokens: new Counter({
        name: "ai_llm_tokens_total",
        help: "Total tokens consumed",
        labelNames: ["model", "agent", "token_type"],
        registers: [registry],
      }),
      llmCost: new Counter({
        name: "ai_llm_cost_dollars_total",
        help: "Total LLM cost in dollars",
        labelNames: ["model", "agent"],
        registers: [registry],
      }),
      llmLatency: new Histogram({
        name: "ai_llm_call_duration_seconds",
        help: "LLM call duration",
        labelNames: ["model", "agent", "step"],
        buckets: [0.1, 0.25, 0.5, 1, 2, 5, 10, 30, 60],
        registers: [registry],
      }),
      llmErrors: new Counter({
        name: "ai_llm_errors_total",
        help: "Total LLM errors",
        labelNames: ["model", "agent", "error_type"],
        registers: [registry],
      }),
      toolCalls: new Counter({
        name: "ai_tool_calls_total",
        help: "Total tool calls",
        labelNames: ["tool", "agent", "status"],
        registers: [registry],
      }),
      toolLatency: new Histogram({
        name: "ai_tool_call_duration_seconds",
        help: "Tool call duration",
        labelNames: ["tool", "agent"],
        buckets: [0.01, 0.05, 0.1, 0.5, 1, 5, 10, 30],
        registers: [registry],
      }),
      toolErrors: new Counter({
        name: "ai_tool_errors_total",
        help: "Total tool errors",
        labelNames: ["tool", "agent", "error_type"],
        registers: [registry],
      }),
      agentRequests: new Counter({
        name: "ai_agent_requests_total",
        help: "Total agent requests",
        labelNames: ["agent", "status"],
        registers: [registry],
      }),
      agentLatency: new Histogram({
        name: "ai_agent_duration_seconds",
        help: "Agent end-to-end duration",
        labelNames: ["agent"],
        buckets: [0.5, 1, 2, 5, 10, 30, 60, 120, 300],
        registers: [registry],
      }),
      agentCost: new Histogram({
        name: "ai_agent_cost_per_request_dollars",
        help: "Agent cost per request",
        labelNames: ["agent"],
        buckets: [0.001, 0.005, 0.01, 0.05, 0.1, 0.5, 1, 5, 10],
        registers: [registry],
      }),
      agentActive: new Gauge({
        name: "ai_agent_active_requests",
        help: "Active agent requests",
        labelNames: ["agent"],
        registers: [registry],
      }),
      agentLoops: new Counter({
        name: "ai_agent_loops_total",
        help: "Agent loop detections (max iterations reached)",
        labelNames: ["agent"],
        registers: [registry],
      }),
    };

    // Initialize cost tracker and replay store
    this.costTracker = new CostTracker(this.config, this.logger);
    this.replayStore = new TraceReplayStore();
  }

  // ─── Create Instrumented Agent Context ────────────────────────────────

  instrument(agentName: string, userId?: string) {
    const traceId = uuidv4();
    const startTime = Date.now();
    let totalCost = 0;
    let totalTokens = 0;
    let stepCount = 0;

    this.metrics.agentActive.inc({ agent: agentName });

    if (this.config.enableTraceReplay) {
      this.replayStore.startTrace(traceId, agentName, userId);
    }

    this.logger.info("Agent execution started", {
      event: "agent.start",
      traceId,
      agent: agentName,
      userId,
    });

    const self = this;

    return {
      traceId,

      async llmCall(
        messages: OpenAI.ChatCompletionMessageParam[],
        options: {
          model?: string;
          temperature?: number;
          maxTokens?: number;
          step?: string;
          client?: OpenAI;
        } = {}
      ): Promise<OpenAI.ChatCompletion> {
        const model = options.model || "gpt-4o-mini";
        const step = options.step || "llm_call";
        const spanId = uuidv4();
        const callStart = Date.now();
        const client = options.client || new OpenAI();

        return self.tracer.startActiveSpan(
          `llm.${step}`,
          { kind: SpanKind.CLIENT },
          async (span: Span) => {
            span.setAttributes({
              "gen_ai.system": "openai",
              "gen_ai.request.model": model,
              "gen_ai.request.temperature": options.temperature ?? 0.1,
              "ai.agent.name": agentName,
              "ai.agent.step": step,
              "ai.trace_id": traceId,
            });

            try {
              const response = await client.chat.completions.create({
                model,
                messages,
                temperature: options.temperature ?? 0.1,
                max_tokens: options.maxTokens,
              });

              const latencyMs = Date.now() - callStart;
              const usage = response.usage;
              const cost = usage
                ? self.costTracker.calculate(model, usage.prompt_tokens, usage.completion_tokens)
                : 0;

              totalCost += cost;
              totalTokens += usage?.total_tokens || 0;
              stepCount++;

              // OTel span attributes
              span.setAttributes({
                "gen_ai.response.model": response.model,
                "gen_ai.usage.input_tokens": usage?.prompt_tokens || 0,
                "gen_ai.usage.output_tokens": usage?.completion_tokens || 0,
                "gen_ai.response.finish_reasons": [response.choices[0]?.finish_reason || "unknown"],
                "ai.cost.total": cost,
                "ai.latency_ms": latencyMs,
              });

              // Prometheus metrics
              self.metrics.llmCalls.inc({
                model,
                agent: agentName,
                step,
                status: "success",
                finish_reason: response.choices[0]?.finish_reason || "unknown",
              });
              self.metrics.llmTokens.inc(
                { model, agent: agentName, token_type: "input" },
                usage?.prompt_tokens || 0
              );
              self.metrics.llmTokens.inc(
                { model, agent: agentName, token_type: "output" },
                usage?.completion_tokens || 0
              );
              self.metrics.llmCost.inc({ model, agent: agentName }, cost);
              self.metrics.llmLatency.observe(
                { model, agent: agentName, step },
                latencyMs / 1000
              );

              // Structured log
              self.logger.info("LLM call completed", {
                event: "llm.complete",
                traceId,
                spanId,
                model: response.model,
                inputTokens: usage?.prompt_tokens,
                outputTokens: usage?.completion_tokens,
                cost,
                latencyMs,
                finishReason: response.choices[0]?.finish_reason,
                step,
              });

              // Trace replay
              if (self.config.enableTraceReplay) {
                self.replayStore.addStep(traceId, {
                  spanId,
                  type: "llm",
                  name: step,
                  input: self.config.enablePIIRedaction
                    ? messages.map((m) => ({
                        role: m.role,
                        content:
                          typeof m.content === "string"
                            ? ProductionPIIRedactor.redact(m.content)
                            : "[complex_content]",
                      }))
                    : messages,
                  output: self.config.enablePIIRedaction
                    ? ProductionPIIRedactor.redact(
                        response.choices[0]?.message?.content || ""
                      )
                    : response.choices[0]?.message?.content,
                  model,
                  temperature: options.temperature ?? 0.1,
                  latencyMs,
                  cost,
                  status: "success",
                });
              }

              // Cost alert check
              self.costTracker.recordCost(cost, traceId, agentName);

              span.setStatus({ code: SpanStatusCode.OK });
              span.end();
              return response;
            } catch (error) {
              const latencyMs = Date.now() - callStart;
              const errorType = error instanceof Error ? error.constructor.name : "Unknown";

              // Metrics
              self.metrics.llmCalls.inc({
                model,
                agent: agentName,
                step,
                status: "error",
                finish_reason: "error",
              });
              self.metrics.llmErrors.inc({
                model,
                agent: agentName,
                error_type: errorType,
              });
              self.metrics.llmLatency.observe(
                { model, agent: agentName, step },
                latencyMs / 1000
              );

              // Log
              self.logger.error("LLM call failed", {
                event: "llm.error",
                traceId,
                spanId,
                model,
                latencyMs,
                errorType,
                errorMessage: error instanceof Error ? error.message : String(error),
                step,
              });

              span.setStatus({ code: SpanStatusCode.ERROR });
              span.recordException(error as Error);
              span.end();
              throw error;
            }
          }
        );
      },

      async toolCall<T>(
        toolName: string,
        params: Record<string, unknown>,
        executeFn: () => Promise<T>,
        step?: string
      ): Promise<T> {
        const spanId = uuidv4();
        const callStart = Date.now();

        return self.tracer.startActiveSpan(
          `tool.${toolName}`,
          { kind: SpanKind.INTERNAL },
          async (span: Span) => {
            span.setAttributes({
              "ai.tool.name": toolName,
              "ai.agent.name": agentName,
              "ai.trace_id": traceId,
            });

            try {
              const result = await executeFn();
              const latencyMs = Date.now() - callStart;
              stepCount++;

              self.metrics.toolCalls.inc({ tool: toolName, agent: agentName, status: "success" });
              self.metrics.toolLatency.observe(
                { tool: toolName, agent: agentName },
                latencyMs / 1000
              );

              self.logger.info("Tool call completed", {
                event: "tool.complete",
                traceId,
                spanId,
                tool: toolName,
                latencyMs,
                status: "success",
              });

              if (self.config.enableTraceReplay) {
                self.replayStore.addStep(traceId, {
                  spanId,
                  type: "tool",
                  name: toolName,
                  input: self.config.enablePIIRedaction
                    ? ProductionPIIRedactor.redactObject(params)
                    : params,
                  output: result,
                  latencyMs,
                  status: "success",
                });
              }

              span.setStatus({ code: SpanStatusCode.OK });
              span.end();
              return result;
            } catch (error) {
              const latencyMs = Date.now() - callStart;
              const errorType = error instanceof Error ? error.constructor.name : "Unknown";

              self.metrics.toolCalls.inc({ tool: toolName, agent: agentName, status: "error" });
              self.metrics.toolErrors.inc({
                tool: toolName,
                agent: agentName,
                error_type: errorType,
              });

              self.logger.error("Tool call failed", {
                event: "tool.error",
                traceId,
                spanId,
                tool: toolName,
                latencyMs,
                errorType,
                errorMessage: error instanceof Error ? error.message : String(error),
              });

              span.setStatus({ code: SpanStatusCode.ERROR });
              span.recordException(error as Error);
              span.end();
              throw error;
            }
          }
        );
      },

      complete(): { traceId: string; totalCost: number; totalTokens: number; latencyMs: number } {
        const totalLatencyMs = Date.now() - startTime;
        self.metrics.agentActive.dec({ agent: agentName });
        self.metrics.agentRequests.inc({ agent: agentName, status: "success" });
        self.metrics.agentLatency.observe({ agent: agentName }, totalLatencyMs / 1000);
        self.metrics.agentCost.observe({ agent: agentName }, totalCost);

        self.logger.info("Agent completed", {
          event: "agent.complete",
          traceId,
          agent: agentName,
          totalCost,
          totalTokens,
          totalLatencyMs,
          stepCount,
          userId,
        });

        return { traceId, totalCost, totalTokens, latencyMs: totalLatencyMs };
      },

      fail(error: Error): void {
        const totalLatencyMs = Date.now() - startTime;
        self.metrics.agentActive.dec({ agent: agentName });
        self.metrics.agentRequests.inc({ agent: agentName, status: "error" });
        self.metrics.agentLatency.observe({ agent: agentName }, totalLatencyMs / 1000);

        self.logger.error("Agent failed", {
          event: "agent.error",
          traceId,
          agent: agentName,
          totalCost,
          totalTokens,
          totalLatencyMs,
          stepCount,
          userId,
          error: error.message,
        });
      },

      recordLoop(): void {
        self.metrics.agentLoops.inc({ agent: agentName });
        self.logger.warn("Agent loop detected", {
          event: "agent.loop",
          traceId,
          agent: agentName,
          stepCount,
        });
      },
    };
  }

  // ─── Express Middleware ───────────────────────────────────────────────

  metricsHandler() {
    return async (_req: Request, res: Response) => {
      try {
        const metrics = await this.metrics.registry.metrics();
        res.set("Content-Type", "text/plain; charset=utf-8");
        res.send(metrics);
      } catch {
        res.status(500).send("Error collecting metrics");
      }
    };
  }

  traceReplayHandler() {
    return (req: Request, res: Response) => {
      const { traceId } = req.params;
      const traceData = this.replayStore.getTrace(traceId);

      if (!traceData) {
        res.status(404).json({ error: "Trace not found" });
        return;
      }

      res.json(traceData);
    };
  }

  traceSearchHandler() {
    return (req: Request, res: Response) => {
      const results = this.replayStore.searchTraces({
        agentName: req.query.agent as string,
        userId: req.query.userId as string,
        minCost: req.query.minCost ? parseFloat(req.query.minCost as string) : undefined,
        limit: req.query.limit ? parseInt(req.query.limit as string) : 100,
      });

      res.json({ traces: results, count: results.length });
    };
  }

  healthHandler() {
    return (_req: Request, res: Response) => {
      res.json({
        status: "healthy",
        service: this.config.serviceName,
        version: this.config.serviceVersion,
        environment: this.config.environment,
        timestamp: new Date().toISOString(),
      });
    };
  }
}

// ─── Express App with Full Observability ────────────────────────────────────

function createObservableServer() {
  const obs = new ProductionObservability({
    serviceName: "my-ai-agent",
    serviceVersion: "2.0.0",
    environment: process.env.NODE_ENV || "development",
    costAlertThresholdPerRequest: 1.0,
    costAlertThresholdPerHour: 50.0,
  });

  const app = express();
  app.use(express.json());

  // Observability endpoints
  app.get("/metrics", obs.metricsHandler());
  app.get("/health", obs.healthHandler());
  app.get("/traces/:traceId", obs.traceReplayHandler());
  app.get("/traces", obs.traceSearchHandler());

  // Agent endpoint
  app.post("/api/agent", async (req: Request, res: Response) => {
    const { query, userId } = req.body;
    const ctx = obs.instrument("api-agent", userId);

    try {
      const openaiClient = new OpenAI();

      // Step 1: Planning
      const planResponse = await ctx.llmCall(
        [
          { role: "system", content: "You are a planning agent. Return JSON with your plan." },
          { role: "user", content: query },
        ],
        { model: "gpt-4o-mini", step: "planning", client: openaiClient }
      );

      // Step 2: Tool call (simulated)
      const toolResult = await ctx.toolCall(
        "knowledge_search",
        { query },
        async () => ({ results: ["relevant information"] })
      );

      // Step 3: Response generation
      const response = await ctx.llmCall(
        [
          { role: "system", content: "Answer based on context." },
          { role: "user", content: `Context: ${JSON.stringify(toolResult)}\n\nQuery: ${query}` },
        ],
        { model: "gpt-4o-mini", step: "response_generation", client: openaiClient }
      );

      const answer = response.choices[0]?.message?.content || "No response";
      const stats = ctx.complete();

      res.json({
        answer,
        traceId: stats.traceId,
        cost: stats.totalCost,
        tokens: stats.totalTokens,
        latencyMs: stats.latencyMs,
      });
    } catch (error) {
      ctx.fail(error as Error);
      res.status(500).json({
        error: "Agent execution failed",
        traceId: ctx.traceId,
      });
    }
  });

  const port = process.env.PORT || 3000;
  app.listen(port, () => {
    console.log(`Agent server running on http://localhost:${port}`);
    console.log(`Metrics: http://localhost:${port}/metrics`);
    console.log(`Health: http://localhost:${port}/health`);
    console.log(`Trace search: http://localhost:${port}/traces`);
  });
}

createObservableServer();
```

**What this teaches you:**
- How to build a production-grade observability stack that combines OTel tracing, Prometheus
  metrics, structured logging, PII redaction, cost tracking, and trace replay
- How to create a clean API (`instrument()`) that makes it easy to add observability to any agent
- How to implement budget alerts that trigger on per-request and per-hour cost thresholds
- How to build a trace replay store for debugging production issues
- How to expose metrics, health, and trace endpoints for integration with Prometheus and Grafana
- How to structure a production Node.js application with full observability

### Prometheus Alert Rules (Reference)

Here are example Prometheus alerting rules for the metrics defined above:

```yaml
# prometheus-alerts.yml
# Alert rules for AI agent observability

groups:
  - name: ai_agent_alerts
    interval: 30s
    rules:
      # High error rate
      - alert: AIAgentHighErrorRate
        expr: |
          rate(ai_agent_requests_total{status="error"}[5m])
          / rate(ai_agent_requests_total[5m]) > 0.05
        for: 5m
        labels:
          severity: critical
        annotations:
          summary: "AI agent error rate above 5%"
          description: "Agent {{ $labels.agent }} has error rate {{ $value | humanizePercentage }}"

      # High latency
      - alert: AIAgentHighLatency
        expr: histogram_quantile(0.95, rate(ai_agent_duration_seconds_bucket[5m])) > 30
        for: 5m
        labels:
          severity: warning
        annotations:
          summary: "AI agent p95 latency above 30s"
          description: "Agent {{ $labels.agent }} p95 latency is {{ $value }}s"

      # High cost per request
      - alert: AIAgentHighCostPerRequest
        expr: histogram_quantile(0.99, rate(ai_agent_cost_per_request_dollars_bucket[5m])) > 1.0
        for: 5m
        labels:
          severity: warning
        annotations:
          summary: "AI agent cost per request exceeding $1.00"

      # LLM API errors spike
      - alert: LLMAPIErrorSpike
        expr: rate(ai_llm_errors_total[5m]) > 1
        for: 2m
        labels:
          severity: critical
        annotations:
          summary: "LLM API error rate spiking"
          description: "Model {{ $labels.model }} errors: {{ $value }}/s"

      # Agent loop detection
      - alert: AIAgentLoopDetected
        expr: increase(ai_agent_loops_total[10m]) > 5
        for: 1m
        labels:
          severity: critical
        annotations:
          summary: "Multiple agent loops detected"
          description: "Agent {{ $labels.agent }} has {{ $value }} loops in 10 minutes"

      # Cost budget alert
      - alert: AIHourlyCostExceeded
        expr: sum(increase(ai_llm_cost_dollars_total[1h])) > 100
        for: 1m
        labels:
          severity: critical
        annotations:
          summary: "Hourly AI cost exceeded $100"
          description: "Total hourly cost: ${{ $value }}"

      # Tool failure rate
      - alert: ToolHighFailureRate
        expr: |
          rate(ai_tool_calls_total{status="error"}[5m])
          / rate(ai_tool_calls_total[5m]) > 0.10
        for: 5m
        labels:
          severity: warning
        annotations:
          summary: "Tool failure rate above 10%"
          description: "Tool {{ $labels.tool }} failure rate: {{ $value | humanizePercentage }}"
```

### Grafana Dashboard (Reference)

```json
{
  "title": "AI Agent Observability",
  "panels": [
    {
      "title": "Requests per Second",
      "type": "timeseries",
      "targets": [
        { "expr": "rate(ai_agent_requests_total[5m])", "legendFormat": "{{ agent }} - {{ status }}" }
      ]
    },
    {
      "title": "Agent Latency (p50/p95/p99)",
      "type": "timeseries",
      "targets": [
        { "expr": "histogram_quantile(0.50, rate(ai_agent_duration_seconds_bucket[5m]))", "legendFormat": "p50" },
        { "expr": "histogram_quantile(0.95, rate(ai_agent_duration_seconds_bucket[5m]))", "legendFormat": "p95" },
        { "expr": "histogram_quantile(0.99, rate(ai_agent_duration_seconds_bucket[5m]))", "legendFormat": "p99" }
      ]
    },
    {
      "title": "Cost per Hour",
      "type": "timeseries",
      "targets": [
        { "expr": "sum(increase(ai_llm_cost_dollars_total[1h])) by (model)", "legendFormat": "{{ model }}" }
      ]
    },
    {
      "title": "Token Usage",
      "type": "timeseries",
      "targets": [
        { "expr": "sum(rate(ai_llm_tokens_total[5m])) by (token_type)", "legendFormat": "{{ token_type }}" }
      ]
    },
    {
      "title": "Error Rate",
      "type": "stat",
      "targets": [
        { "expr": "sum(rate(ai_agent_requests_total{status='error'}[5m])) / sum(rate(ai_agent_requests_total[5m]))" }
      ]
    },
    {
      "title": "Active Requests",
      "type": "gauge",
      "targets": [
        { "expr": "sum(ai_agent_active_requests)" }
      ]
    }
  ]
}
```

---

## 12. Projects

### Mini Project: Add Logging and Cost Tracking to an Existing Agent

**Objective:** Take any agent you built in previous modules and add structured logging with
cost tracking. You should be able to see every LLM call, tool call, and the total cost of each
request.

**Requirements:**
1. Add Winston structured logging with the fields described in Section 3
2. Calculate and log cost for every LLM call using model pricing tables
3. Add trace IDs to correlate all logs for a single request
4. Implement PII redaction for prompts and completions
5. Add warning logs for requests exceeding cost or latency thresholds
6. Create a summary log at the end of each agent run with total cost, tokens, and latency

**Success Criteria:**
- Given any agent request, you can find all related logs by trace ID
- Cost is accurately calculated for every LLM call
- PII patterns (emails, phone numbers) are redacted in logs
- Warnings fire when cost exceeds $0.10 or latency exceeds 10 seconds
- Log output is valid JSON that can be ingested by any log aggregation system

**Estimated Time:** 4-6 hours

---

### Medium Project: Observability Middleware for Any Agent Framework

**Objective:** Build a reusable observability middleware that can be dropped into any agent
built with LangChain, LlamaIndex, Vercel AI SDK, or a custom framework. The middleware should
provide Prometheus metrics, structured logging, and cost tracking without modifying the agent's
core logic.

**Requirements:**
1. Create an `ObservabilityMiddleware` class that provides:
   - `createTrace(agentName, userId)` -- starts a new trace context
   - `trace.recordLLMCall(...)` -- records an LLM call with all metadata
   - `trace.recordToolCall(...)` -- records a tool call
   - `trace.complete()` / `trace.error()` -- finalizes the trace
2. Expose a `/metrics` endpoint with Prometheus metrics:
   - `ai_llm_calls_total` (counter with model, agent, status labels)
   - `ai_llm_latency_seconds` (histogram)
   - `ai_llm_cost_dollars_total` (counter)
   - `ai_tool_calls_total` (counter)
   - `ai_agent_requests_total` (counter)
   - `ai_agent_latency_seconds` (histogram)
3. Add structured logging with configurable log levels
4. Implement PII redaction as a configurable option
5. Add cost calculation with configurable model pricing
6. Write integration tests showing the middleware works with at least two agent frameworks

**Success Criteria:**
- The middleware can be added to an existing agent with fewer than 10 lines of code
- Prometheus metrics are accurate and correctly labeled
- Logs are structured JSON with consistent fields
- PII redaction catches common patterns
- The middleware adds less than 5ms overhead per request

**Estimated Time:** 12-16 hours

---

### Advanced Project: Full Monitoring Dashboard with Trace Viewer

**Objective:** Build a complete observability system with a web-based dashboard that includes
a trace viewer, cost analytics, and error analysis. This is a production-grade system that
you could deploy alongside any AI agent.

**Requirements:**
1. **Backend:**
   - Express.js server with Prometheus metrics endpoint
   - Trace storage (in-memory for development, with interface for database backing)
   - REST API for trace search, retrieval, and analytics
   - Real-time event streaming (WebSocket or SSE) for live trace updates
   - Cost aggregation and budget tracking APIs

2. **Dashboard (React or Next.js):**
   - Overview page: request count, error rate, cost, latency (stat cards + time series)
   - Trace list: searchable, filterable list of recent traces with cost, latency, status
   - Trace detail view: waterfall diagram showing all spans (LLM calls, tool calls) with
     timing, tokens, cost, and input/output content
   - Cost analytics: cost by model, by agent, by user, over time, with budget lines
   - Error analysis: error breakdown by type, error trends, error details with stack traces
   - Alerts page: active alerts, alert history, alert configuration

3. **Alerting:**
   - Configurable alert rules (cost threshold, error rate, latency threshold)
   - Webhook notifications (Slack, PagerDuty, or generic webhook)
   - Alert suppression and acknowledgment

4. **Integration:**
   - Drop-in middleware for Express.js/Fastify
   - Client SDK for recording traces from any framework
   - Prometheus-compatible metrics endpoint
   - Grafana dashboard JSON export

**Success Criteria:**
- Dashboard loads and displays live data from a running agent
- Trace viewer shows complete waterfall with expandable span details
- Cost analytics accurately reflects actual spending
- Alerts fire within 30 seconds of threshold breach
- System handles 100+ concurrent agent requests without degradation

**Estimated Time:** 30-40 hours

---

## 13. Interview Questions

### Conceptual Questions

**Q1: Why is observability for AI agents fundamentally different from observability for
traditional web applications?**

**A:** Traditional web apps are deterministic -- same input produces same output, so monitoring
focuses on infrastructure health (uptime, latency, error rate). AI agents are non-deterministic
and fail in ways that return 200 OK -- the server is healthy but the output is wrong. AI
observability must cover the reasoning layer (prompts, completions, tool selections) in addition
to the infrastructure layer. Key differences: (1) You need to capture prompt/completion content
to debug issues, not just request/response metadata. (2) Cost is a first-class metric because
every token costs money. (3) Multi-step reasoning chains create invisible failure modes where
errors in step 2 manifest as wrong outputs in step 5. (4) Quality metrics (hallucination rate,
relevance) are as important as operational metrics (latency, error rate). (5) Non-reproducibility
means you cannot simply "replay the request" -- you need to capture the complete context
including retrieved documents, tool results, and model version.

**Q2: Explain the difference between tracing and logging in the context of AI agents. When
would you use each?**

**A:** Logging captures individual events with structured metadata -- "this LLM call used 245
tokens, cost $0.003, took 1.2 seconds." Tracing captures the causal relationships between
events -- "this agent execution consisted of a planning LLM call, followed by a database tool
call, followed by a response generation LLM call, and the planning call is the parent of the
tool call." Use logging for event-level analysis: searching for errors, analyzing cost
distributions, checking token usage patterns. Use tracing for request-level analysis: debugging
why a specific request failed, understanding the execution flow of a multi-step agent,
identifying which step introduced an error. In practice, you use both together -- traces give
you the structure, logs give you the detail. The trace ID links them.

**Q3: How would you design a cost tracking system for a multi-model, multi-agent platform
serving thousands of users?**

**A:** The system needs multiple dimensions of cost tracking: (1) Per-request cost: sum of all
LLM calls (calculated from token counts and model-specific pricing tables), updated as pricing
changes. (2) Per-user cost: aggregate per-request costs by user ID for billing and abuse
detection. (3) Per-agent cost: aggregate by agent type to identify which agents are most
expensive. (4) Per-model cost: aggregate by model to track spending across providers. (5)
Budget alerting: configurable thresholds at per-request, per-hour, per-day, and per-user
levels. Implementation: maintain a pricing table as configuration (not hardcoded), calculate
cost at the observability middleware layer so it is automatic, store cost data in a time-series
database for trend analysis, and expose both real-time and historical cost APIs. Critical
detail: cache model pricing and update asynchronously -- do not look up pricing on every request.

**Q4: Your AI agent is returning wrong answers intermittently -- correct 85% of the time,
wrong 15% of the time. Walk through your debugging process.**

**A:** (1) First, I would check if we have proper tracing. If not, add it before proceeding.
(2) Collect a dataset of failing requests by searching traces for requests with low quality
scores or user complaints. (3) Examine traces of failing requests side-by-side with traces of
succeeding requests for similar queries. Look at each span: are the prompts different? Are
the retrieved documents different? Are the tool results different? (4) Isolate the divergence
point. Common causes: retrieval returning irrelevant documents for certain query types (fix
the retrieval pipeline), prompt being ambiguous for edge cases (add more specific instructions),
tool returning unexpected data that the LLM misinterprets (add better tool output formatting),
or the LLM simply being unreliable for certain reasoning types (add chain-of-thought or
switch models for that step). (5) Build an evaluation dataset from the failures, fix the
issue, run the eval to confirm the fix, and monitor the fix in production with enhanced
tracing on the affected step.

**Q5: Compare LangSmith, Helicone, OpenTelemetry, and Arize Phoenix. When would you
recommend each?**

**A:** LangSmith: best for teams using LangChain/LangGraph who want deep agent-level tracing
plus integrated evaluation and prompt management. Managed, pay-per-trace. Helicone: best for
teams that want zero-code-change observability via proxy, especially for cost tracking, request
caching, and rate limiting. Great when you make direct LLM API calls without a framework.
OpenTelemetry: best for teams with existing infrastructure (Prometheus, Grafana, Jaeger) who
want to extend it for AI workloads. Gives unified observability across traditional and AI
services. Requires more custom code but avoids vendor lock-in. Arize Phoenix: best for teams
that need self-hosted, open-source observability with strong embedding analysis and retrieval
diagnostics. Ideal for RAG-heavy applications and teams with data residency requirements.
Many production setups combine tools: Helicone for cost management, OTel for infrastructure
integration, and either LangSmith or Phoenix for AI-specific analysis.

### Technical Questions

**Q6: How would you implement PII redaction for AI agent logs that handles not just common
patterns but also context-dependent PII like names and addresses?**

**A:** Layer the approach: (1) Regex layer for high-confidence patterns -- emails, SSNs, credit
cards, phone numbers. This is fast and catches obvious PII. (2) NER (Named Entity Recognition)
layer for context-dependent PII -- run a lightweight NER model (or an LLM-based detector) on
the text to identify names, organizations, locations, medical terms. This catches PII that
regex misses but is slower. (3) Allowlist layer -- maintain an allowlist of terms that should
not be redacted (product names, company names that look like person names). (4) Hash-based
pseudonymization -- for PII that needs to be correlatable across logs (e.g., user email
appearing in multiple traces), replace with a deterministic hash rather than a generic
placeholder. This lets you correlate without exposing the data. (5) Field-level encryption
for the most sensitive applications -- encrypt PII fields with a key that only authorized
debuggers can access. Implementation detail: apply redaction in the logging pipeline before
the data hits disk or network, never after.

**Q7: Design an alerting system that can detect when an AI agent is stuck in a loop. What
metrics would you use and what thresholds would you set?**

**A:** Loop detection requires multiple signals: (1) Step count per request: if a request
exceeds N steps (e.g., 15), it is likely looping. Implement a hard cutoff and an alert. (2)
Repeated tool calls: track the sequence of tool calls within a trace. If the same tool is
called with the same parameters more than 3 times, flag it. (3) Token accumulation rate: if
total tokens for a single request exceed a threshold (e.g., 50,000 tokens), alert and consider
killing the request. (4) Cost accumulation: if a single request exceeds a cost threshold
(e.g., $5), kill it immediately -- this almost certainly means a loop. (5) Duration: if a
request runs longer than a timeout (e.g., 5 minutes for a typical agent), flag it.
Implementation: use a combination of in-process guards (hard limits on steps, tokens, and
duration enforced in the agent loop) and external monitoring (Prometheus alerts on the metrics).
The in-process guards are the safety net; the external monitoring catches patterns across
requests.

**Q8: How would you implement trace replay for debugging production issues? What data needs
to be captured and what are the privacy implications?**

**A:** Trace replay requires capturing: (1) Every prompt sent to every LLM call, including
system prompts, user messages, tool messages, and assistant messages. (2) Every tool call
result -- the actual data returned by tools. (3) Every retrieval result -- the documents
returned and their scores. (4) Model parameters: model name, version, temperature, max_tokens.
(5) System prompt version (hash or version ID). With this data, you can reconstruct the exact
input to each LLM call. Privacy implications: this data contains user inputs and may contain
PII. Mitigations: (a) Apply PII redaction before storing replay data. (b) Set retention limits
(e.g., 7 days for full replay data, 30 days for metadata only). (c) Implement access controls --
only authorized engineers can view trace replays. (d) In regulated environments, you may need
to store replay data in encrypted storage with audit logging of who accessed it. (e) Consider
offering opt-out for users who do not want their interactions stored.

**Q9: You are building an observability system for a multi-agent platform that processes
10,000 requests per hour. Each request generates an average of 5 LLM calls and 3 tool calls.
How would you design the system to handle this volume without impacting agent performance?**

**A:** At 10,000 req/hr with 8 spans each, that is 80,000 spans/hr or ~22 spans/sec. This is
modest volume. Design: (1) Asynchronous recording: never block the agent execution on
observability I/O. Use an in-memory buffer that flushes asynchronously. (2) Sampling: at this
volume, you can trace 100% of requests. Above 100k/hr, implement head-based sampling (trace
every Nth request) or tail-based sampling (trace all requests but only keep interesting ones --
errors, high cost, high latency). (3) Metric aggregation: use Prometheus counters and
histograms which aggregate in-process. Only the aggregated values are scraped, not individual
data points. (4) Log batching: buffer log entries and flush in batches to your log
aggregation system (ELK, Loki). Batch size of 100 entries or every 5 seconds, whichever comes
first. (5) Separate metrics server: run the /metrics endpoint on a separate port so
Prometheus scrapes do not compete with agent traffic. (6) Bounded trace storage: for trace
replay, keep only the most recent N traces in memory (e.g., 50,000) with LRU eviction, and
persist to a database asynchronously.

**Q10: How do you handle observability when your agent uses multiple LLM providers
(OpenAI, Anthropic, Google) with different pricing models and API response formats?**

**A:** (1) Abstraction layer: create a unified span format that normalizes across providers.
Every LLM call, regardless of provider, produces a span with the same attributes: model,
input_tokens, output_tokens, cost, latency, finish_reason. (2) Provider-specific adapters:
each provider has a thin adapter that translates provider-specific response formats into the
unified format. OpenAI returns `usage.prompt_tokens`; Anthropic returns `usage.input_tokens`;
the adapter normalizes both to `input_tokens`. (3) Pricing table per provider: maintain a
configuration-driven pricing table with per-model, per-provider prices. Update it when
providers change pricing (which happens frequently). (4) Provider-level metrics: add a
`provider` label to your Prometheus metrics alongside the `model` label. This lets you
track reliability, latency, and cost per provider. (5) Fallback tracking: if your agent
falls back from one provider to another on error, trace the fallback path so you can see
the full picture.

**Q11: Explain how OpenTelemetry semantic conventions for GenAI workloads differ from
standard HTTP semantic conventions. Why do we need new conventions?**

**A:** Standard HTTP conventions capture request method, URL, status code, response size --
metadata about the network interaction. GenAI conventions capture the semantics of the AI
interaction: model name, token counts, finish reason, temperature, prompt content. We need
new conventions because: (1) A single HTTP POST to the OpenAI API carries rich semantic
meaning that HTTP metadata does not capture -- the model chosen, the tokens consumed, the
cost incurred. (2) Token counts and cost are not derivable from HTTP request/response sizes.
A 1KB request might use 500 prompt tokens or 5000 prompt tokens depending on the encoding.
(3) Finish reason (`stop`, `length`, `tool_calls`) has no HTTP equivalent but is critical
for debugging -- a `length` finish reason means the output was truncated. (4) AI-specific
metrics like embedding dimensions, retrieval scores, and tool selection rationale have no
standard representation in HTTP conventions. The GenAI semantic conventions standardize
attribute names so traces from different agents and frameworks are interoperable.

---

## 14. Common Mistakes

### Mistake 1: Logging Full Prompts in Production Without Redaction

**The mistake:** Enabling debug-level logging in production to capture full prompt and
completion text without PII redaction. This creates a compliance risk (GDPR, HIPAA) and a
security risk (prompts may contain API keys, passwords, or sensitive business data that users
pasted in).

**Why it happens:** Developers enable verbose logging during debugging and forget to disable
it, or they do not implement PII redaction because "we'll add it later."

**The fix:** Never log full prompt/completion text at INFO level. Use DEBUG level for full
text, and never enable DEBUG in production. Implement PII redaction in the logging pipeline
itself, so even DEBUG-level logs are redacted. Make redaction the default, not an opt-in.

### Mistake 2: Not Tracking Cost Until the Bill Arrives

**The mistake:** Building and deploying an AI agent without any cost tracking, then being
surprised by a $5,000 monthly bill when a few users trigger expensive loops or verbose
prompts.

**Why it happens:** Developers focus on functionality first and treat cost as an afterthought.
In traditional web development, infrastructure costs scale linearly with traffic and are
predictable. In AI, a single bad prompt or agent loop can generate thousands of dollars in
charges.

**The fix:** Add cost tracking from day one. Calculate cost on every LLM call using token
counts and model pricing. Set budget alerts at per-request, per-hour, and per-day levels.
Implement hard cost limits that kill requests exceeding a threshold (e.g., $10 per request).

### Mistake 3: Using Console.log Instead of Structured Logging

**The mistake:** Using `console.log` throughout the agent for debugging, resulting in
unstructured, unsearchable logs that are useless at scale.

**Why it happens:** `console.log` is fast and easy. Structured logging requires setting up a
library, defining a schema, and being disciplined about log fields.

**The fix:** Set up structured logging (Winston, Pino) at the start of the project, not after
production issues. Define a log schema with required fields (traceId, event, agentName,
latencyMs) and use it consistently. The 30 minutes of setup saves days of debugging.

### Mistake 4: Tracing LLM Calls but Not Tool Calls

**The mistake:** Instrumenting LLM calls with tracing but not tool calls, retrieval operations,
or orchestration logic. When a failure occurs, you can see what the LLM produced but not what
data it was given by tools or retrieval.

**Why it happens:** LLM calls are the obvious target for instrumentation. Tool calls feel like
"regular code" that does not need special treatment.

**The fix:** Trace everything in the agent's execution path. Every tool call, every retrieval
operation, every orchestration decision should be a span in the trace. The tool results are
often more important for debugging than the LLM outputs -- the LLM usually produces reasonable
output given its input. The question is whether the input (from tools and retrieval) was correct.

### Mistake 5: Setting Up Observability After the First Production Incident

**The mistake:** Skipping observability during development and initial deployment, then
scrambling to add it after a production incident when you cannot figure out what went wrong.

**Why it happens:** Observability feels like overhead when everything is working. It only
becomes valuable when something breaks, and at that point you wish you had set it up earlier.

**The fix:** Add observability at the same time you build the agent, not after. Use the
middleware pattern from the code examples -- it takes minimal code to add and gives you
immediate visibility. Make observability a requirement in your definition of done, just like
tests.

### Mistake 6: Alerting on Too Many Things Too Aggressively

**The mistake:** Setting up dozens of alerts with low thresholds, resulting in alert fatigue.
The team starts ignoring alerts because most of them are false positives or low-priority
issues.

**Why it happens:** After a production incident, teams over-correct by alerting on everything.
Every metric gets a threshold, and the thresholds are set too tight.

**The fix:** Start with a small number of critical alerts: error rate above 5%, p95 latency
above SLA, cost above budget, and agent loop detection. Use warning-level alerts for
informational signals (high cost request, slow tool call) that go to a Slack channel, not
PagerDuty. Review and tune alert thresholds monthly based on actual data. A good rule: every
alert should be actionable -- if you would not wake someone up for it, it should be a warning,
not a critical alert.

### Mistake 7: Not Implementing Sampling at High Volume

**The mistake:** Tracing 100% of requests in high-volume production environments, resulting in
excessive storage costs and observability backend overload.

**Why it happens:** Developers set up tracing during low-volume development and never add
sampling as traffic grows.

**The fix:** Implement head-based or tail-based sampling. Head-based sampling (trace every
Nth request) is simple but misses rare errors. Tail-based sampling (trace all requests but
only retain interesting ones -- errors, high cost, high latency) is more complex but ensures
you never miss important traces. A common production setup: sample 10% of successful requests,
100% of errors, and 100% of requests exceeding cost or latency thresholds.

---

## 15. Production Considerations

### Data Retention and Storage

Production observability generates significant data volume. Plan for:

- **Trace data:** 1-5KB per span, 5-10 spans per request. At 10,000 requests/hour, that is
  50-500MB per hour of trace data. Retain full traces for 7-14 days, metadata only for 90 days.
- **Log data:** 200-500 bytes per log entry, 10-20 entries per request. At 10,000 requests/hour,
  that is 20-100MB per hour. Retain logs for 30-90 days depending on compliance requirements.
- **Metric data:** Prometheus stores time series efficiently. Even with hundreds of metrics, the
  storage is modest -- focus retention policy on resolution. Full resolution for 15 days,
  downsampled (5-minute intervals) for 1 year.
- **Trace replay data:** Full prompt/completion capture is large. Implement TTL-based expiration
  (7 days) and consider storing only traces that match certain criteria (errors, high cost).

### Multi-Region Considerations

If your agents run in multiple regions:
- Each region should have its own observability infrastructure (collectors, storage) to avoid
  cross-region latency on the hot path.
- Aggregate metrics centrally for a global dashboard.
- Implement cross-region trace correlation using W3C Trace Context headers.
- Ensure log and trace storage complies with data residency requirements (EU data stays in
  EU infrastructure).

### Security of Observability Data

Observability data is a security-sensitive asset:
- **Access control:** Restrict access to trace and log data. Not everyone needs to see full
  prompts and completions.
- **Encryption in transit:** Use TLS for all observability data transport (OTel collector to
  backend, log shipper to aggregator).
- **Encryption at rest:** Encrypt trace and log storage, especially if it contains PII
  (even redacted data may contain partial PII).
- **Audit logging:** Log who accesses trace replay data and when.
- **Network isolation:** Keep the observability infrastructure on a private network. The
  `/metrics` endpoint should not be publicly accessible.

### Performance Impact

Observability should not significantly impact agent performance:
- **Target:** Less than 5ms overhead per request for all observability operations combined.
- **Async I/O:** Never block the agent execution on observability I/O (logging, trace export,
  metric recording). Use async buffers that flush periodically.
- **Metric collection:** Prometheus counters and histograms are lock-free and add microseconds
  per operation.
- **Log batching:** Buffer log entries and flush in batches. Do not write to disk on every log
  entry.
- **Sampling:** At high volume, sample traces and logs to control overhead and storage costs.

### Compliance and Regulatory

AI observability intersects with several compliance frameworks:
- **GDPR:** User data in logs and traces is personal data. Implement PII redaction, data
  retention limits, and right-to-deletion processes. Users may request deletion of their
  trace data.
- **HIPAA:** Healthcare agents must ensure that logs and traces do not contain Protected Health
  Information (PHI) in accessible form. Encryption and access controls are mandatory.
- **SOC 2:** Observability systems themselves must be included in your SOC 2 scope. Access to
  trace and log data must be audited.
- **AI-specific regulation:** Emerging regulations (EU AI Act) may require explainability logs
  for certain AI systems. Trace data can serve as part of the audit trail, but only if it is
  properly retained and accessible.

### Observability for Development vs Production

The observability configuration should differ between environments:

| Aspect              | Development               | Production                   |
|---------------------|---------------------------|------------------------------|
| Log level           | DEBUG (full prompts)      | INFO (metadata only)         |
| Trace sampling      | 100%                      | 10-100% (based on volume)    |
| PII redaction       | Optional                  | Mandatory                    |
| Trace replay        | Always on                 | Configurable retention       |
| Cost alerts         | Disabled or lenient       | Strict thresholds            |
| Metrics granularity | All labels                | Limited labels (cardinality) |
| Data retention      | 24 hours                  | 7-90 days                    |

---

## 16. Further Reading

### Documentation and Guides

- **OpenTelemetry GenAI Semantic Conventions** -- The evolving standard for LLM observability
  attributes. Essential reading for anyone implementing OTel-based AI observability.
- **LangSmith Documentation** -- https://docs.smith.langchain.com/ -- Comprehensive guide to
  LangSmith tracing, evaluation, and prompt management.
- **Helicone Documentation** -- https://docs.helicone.ai/ -- Setup guides for proxy-based
  observability, caching, and rate limiting.
- **Arize Phoenix Documentation** -- https://docs.arize.com/phoenix/ -- Open-source
  observability with embedding analysis and retrieval diagnostics.
- **Prometheus Documentation** -- https://prometheus.io/docs/ -- The standard for metrics
  collection. Focus on metric types, PromQL, and alerting rules.
- **Grafana Documentation** -- https://grafana.com/docs/ -- Dashboard and alerting platform.
  Focus on Prometheus data source and dashboard provisioning.
- **Winston Documentation** -- https://github.com/winstonjs/winston -- The structured
  logging library used in this module's examples.

### Papers and Articles

- **Observability for Large Language Model Applications** -- Overview of challenges and
  approaches specific to LLM observability, covering tracing, evaluation integration, and
  cost management.
- **Semantic Conventions for GenAI Operations (OpenTelemetry)** -- The specification document
  for standardized LLM span attributes, under active development by the OTel community.
- **Towards Observability for Production Machine Learning Pipelines** -- Broader ML
  observability concepts that apply to AI agents, including data drift detection and model
  performance monitoring.

### Community Resources

- **OpenTelemetry Community** -- Active community developing AI observability standards.
  Follow the GenAI working group for the latest semantic convention proposals.
- **CNCF Observability TAG** -- Cloud Native Computing Foundation's Technical Advisory Group
  for observability. Publishes best practices applicable to AI workloads.
- **Hamel Husain's Blog** -- Practical advice on LLM observability and evaluation from
  production experience.

---

## Key Takeaways

1. **AI observability extends traditional monitoring.** You still need uptime checks and
   latency metrics, but you also need to trace reasoning chains, log prompts and completions,
   track token costs, and detect quality issues. Traditional APM tools are necessary but not
   sufficient.

2. **Trace everything.** Every LLM call, tool call, retrieval operation, and orchestration
   decision should be a span in a trace. Trace IDs correlate all activity for a single
   request. Without traces, debugging multi-step agent failures is nearly impossible.

3. **Cost is a first-class metric.** Track cost per request, per user, per model, and per
   feature. Set budget alerts. Implement hard limits to prevent runaway costs from agent loops
   or verbose prompts. Cost observability is not optional -- it is survival.

4. **Structure your logs from day one.** Structured JSON logging with consistent fields
   (traceId, event, model, tokens, cost, latency) enables querying and analysis at scale.
   `console.log` does not scale.

5. **Redact PII before logging.** Prompts and completions contain user data. Apply regex-based
   redaction for common patterns (emails, SSNs, credit cards) and NER-based redaction for
   names and addresses. Make redaction the default, not an afterthought.

6. **Choose tools based on your infrastructure.** LangSmith for LangChain teams wanting
   integrated evaluation. Helicone for zero-code-change cost tracking. OpenTelemetry for teams
   with existing Prometheus/Grafana infrastructure. Arize Phoenix for self-hosted, open-source
   needs. Most production setups combine multiple tools.

7. **Debug systematically.** When an agent fails: find the trace, examine the waterfall,
   isolate the failing step, extract the prompt, reproduce locally, fix, and verify with
   evaluation. Do not guess.

8. **Alert on what matters.** Start with four critical alerts: error rate, latency SLA, cost
   budget, and agent loops. Add more only when you have data to set meaningful thresholds.
   Alert fatigue is worse than missing alerts.

9. **Plan for production volume.** Implement sampling at high volume. Use async I/O for all
   observability operations. Set data retention policies. Keep observability overhead under
   5ms per request.

10. **Observability is not optional infrastructure -- it is a core feature.** Build it in from
    the start, not after your first incident. Every agent you ship should be fully instrumented.
    The cost of adding observability is trivial compared to the cost of debugging blind.

---

**Next Module:** [Module 13 -- Security & Safety](/AI-Agents-Course/Module-13-Security/README.md) -- Securing AI agents against prompt injection, data exfiltration, and adversarial attacks. You will learn to build agents that are not just functional but defensively designed.

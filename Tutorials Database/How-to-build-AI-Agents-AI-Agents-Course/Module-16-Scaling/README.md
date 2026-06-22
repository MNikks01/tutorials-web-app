# Module 16 -- Scaling AI Agents

> **Student:** Nikhil (MERN Stack Developer, 5+ years experience)
> **Prerequisites:** Module 1-15 (AI Foundations through Deployment)
> **Duration:** ~60 hours of study + projects
> **Goal:** Take your deployed AI agent from handling 100 users to handling millions. Learn why cost -- not compute -- is the real bottleneck. Build model routers, distributed rate limiters, semantic caching systems, queue-based architectures, and cost budget enforcers. This is the module where your agent stops being a prototype and starts being a business.

---

## Why This Module Changes Everything

You deployed your AI agent in Module 15. It works. It runs on Kubernetes, auto-scales,
has CI/CD pipelines, and handles traffic. You show it to your team. Everyone loves it.
You launch it publicly. One hundred users sign up in the first week.

Then the bill arrives.

Your agent costs $0.12 per conversation turn. One hundred users averaging 20 turns per
day means 2,000 turns per day. That is $240 per day. $7,200 per month. Your revenue
from 100 users? Maybe $500 if you are charging $5/month.

You are losing $6,700 per month with only 100 users.

Now imagine 10,000 users. That is $72,000 per month in LLM costs alone. With $50,000
in revenue if every single user is paying. You scale your servers to handle the load --
they scale fine. Kubernetes does its job. But every additional user costs you money. Not
a fraction of a cent like serving a React bundle from a CDN. Real money. Twelve cents
per interaction, every interaction, forever.

**This is the fundamental difference between scaling traditional apps and scaling AI agents.**

With Express, your marginal cost per user approaches zero. Serve one more React bundle?
Negligible. Process one more REST API call? Microseconds of compute. Your infrastructure
costs grow sub-linearly with users. Double your users, maybe increase your server bill
by 30%.

With AI agents, your marginal cost per user is roughly constant. Every user interaction
requires an LLM API call. Every LLM API call costs real money. Double your users, double
your LLM spend. Triple your users, triple your spend. The cost curve is linear at best.
At worst, it is super-linear because complex conversations use more tokens.

```
SCALING COSTS: TRADITIONAL APP vs AI AGENT

Cost ($)
|
|                                          AI Agent (no optimization)
|                                        /
|                                      /
|                                    /    AI Agent (with optimization)
|                                  /    /
|                                /   /
|                              /  /
|                            / /
|                          //
|                        //       Traditional Web App
|                      //      ___________________________
|                    //    ___/
|                  //  ___/
|                /___/
|            ___/
|        ___/
|    ___/
|___/
+--------------------------------------------------------> Users
0    1K    10K    50K    100K    500K    1M
```

This module teaches you to bend that cost curve. Not eliminate it -- you cannot make
LLM calls free. But you can turn a $0.12 per turn cost into $0.02 per turn through
intelligent model routing, caching, prompt compression, and architectural decisions.
That turns a $72,000/month cost into $12,000/month. That turns a money-losing product
into a profitable one.

**The MERN analogy:** You have scaled Express apps before. You added Redis caching so
your database was not hammered on every request. You added CDN for static assets so
your servers were not serving images. You added connection pooling so you were not
opening a new database connection per request. Scaling AI agents follows the same
principle -- identify where the expensive operations are and minimize how often you
hit them -- but the stakes are 1,000x higher because every cache miss costs $0.05,
not 0.0001 seconds of CPU time.

Here is what you will build in this module:

1. A **model router** that sends simple queries to GPT-4o-mini ($0.15/1M tokens) and
   complex queries to GPT-4o ($2.50/1M tokens), saving 80% on 70% of your traffic.
2. A **distributed rate limiter** with Redis that enforces per-user, per-model, and
   global rate limits with graceful degradation.
3. A **semantic cache** that identifies when a user is asking a question similar to
   one that has already been answered, returning the cached result in 5ms instead of
   making a $0.05 LLM call.
4. A **queue-based architecture** that decouples request intake from LLM execution,
   handles backpressure, and enforces cost budgets.
5. A **full scaling platform** that combines all of the above to handle 10,000+
   concurrent users while keeping costs within a defined budget.

---

## Table of Contents

1. [Scaling Challenges Unique to AI](#1-scaling-challenges-unique-to-ai)
2. [Cost Optimization](#2-cost-optimization)
3. [Rate Limiting Architecture](#3-rate-limiting-architecture)
4. [Load Balancing for AI](#4-load-balancing-for-ai)
5. [Model Routing](#5-model-routing)
6. [Caching at Scale](#6-caching-at-scale)
7. [Async and Queue Architecture](#7-async-and-queue-architecture)
8. [Multi-Region Deployment](#8-multi-region-deployment)
9. [Database Scaling](#9-database-scaling)
10. [Cost Modeling and Budgeting](#10-cost-modeling-and-budgeting)
11. [Code Examples](#11-code-examples)
12. [Projects](#12-projects)
13. [Interview Questions](#13-interview-questions)
14. [Common Mistakes](#14-common-mistakes)
15. [Production Considerations](#15-production-considerations)
16. [Further Reading](#16-further-reading)

---

## 1. Scaling Challenges Unique to AI

### The Five Bottlenecks

When you scale a traditional MERN app, the bottleneck is usually the database. Add read
replicas, shard your collections, add connection pooling, cache hot queries -- done. The
bottleneck is predictable, well-understood, and has decades of solutions.

AI agents have five bottlenecks, and they interact in ways that make scaling genuinely
hard:

```
THE FIVE BOTTLENECKS OF AI AGENT SCALING

+--------------------------------------------------------------------+
|                                                                    |
|  1. COST                                                           |
|     Every request costs real money ($0.001 - $10.00 per request)   |
|     Cost scales linearly with usage                                |
|     No equivalent in traditional web apps                          |
|                                                                    |
|  2. API RATE LIMITS                                                |
|     Hard ceiling imposed by LLM providers                          |
|     OpenAI: 10,000 RPM for Tier 5 (GPT-4o)                       |
|     Anthropic: 4,000 RPM for Claude Sonnet                        |
|     Cannot buy your way past them easily                           |
|                                                                    |
|  3. LATENCY VARIABILITY                                            |
|     p50: 800ms, p95: 3s, p99: 12s for the same request           |
|     Traditional API: p50 = 20ms, p99 = 100ms                     |
|     Impossible to give users a consistent experience               |
|                                                                    |
|  4. CONTEXT WINDOW AS MEMORY CONSTRAINT                            |
|     GPT-4o: 128K tokens max context                               |
|     Long conversations consume more tokens = more cost             |
|     Must actively manage what goes into context                    |
|                                                                    |
|  5. STATE MANAGEMENT                                               |
|     Conversations are stateful (unlike REST APIs)                  |
|     Cannot route to any instance -- need session affinity          |
|     Context loss = broken user experience                          |
|                                                                    |
+--------------------------------------------------------------------+
```

### Cost Scales Linearly With Usage

This is the most important thing to internalize. In traditional web apps, infrastructure
cost is dominated by fixed costs (servers, databases, CDN) with marginal cost per user
approaching zero. AI agents invert this -- the fixed infrastructure cost is small, but the
per-request variable cost dominates.

```
COST STRUCTURE COMPARISON

Traditional Web App:
+----------------------------------+
|  Fixed Costs: ~80% of total      |
|  - Server instances: $500/mo     |
|  - Database: $200/mo             |
|  - CDN: $50/mo                   |
|  - Monitoring: $100/mo           |
|  Total fixed: $850/mo            |
+----------------------------------+
|  Variable Costs: ~20% of total   |
|  - Bandwidth: ~$0.00001/request  |
|  - Compute: ~$0.000001/request   |
|  Total at 1M requests: ~$11/mo   |
+----------------------------------+

AI Agent:
+----------------------------------+
|  Fixed Costs: ~20% of total      |
|  - Server instances: $300/mo     |
|  - Vector DB: $100/mo            |
|  - Redis: $50/mo                 |
|  - Monitoring: $100/mo           |
|  Total fixed: $550/mo            |
+----------------------------------+
|  Variable Costs: ~80% of total   |
|  - LLM API calls: ~$0.05/request |
|  - Embedding calls: ~$0.001/req  |
|  - Tool API calls: varies        |
|  Total at 1M requests: ~$51K/mo  |
+----------------------------------+
```

At 1 million requests per month, the traditional app costs $861. The AI agent costs $51,550.
That is a 60x difference, and almost all of it is the LLM API cost.

### API Rate Limits as Hard Ceilings

Unlike traditional bottlenecks that you can solve by throwing more hardware at them, LLM
provider rate limits are hard ceilings. You cannot scale past them with money alone.

```
LLM PROVIDER RATE LIMITS (as of 2025)

Provider     | Model           | Tier    | RPM      | TPM         | RPD
-------------|-----------------|---------|----------|-------------|--------
OpenAI       | GPT-4o          | Tier 1  | 500      | 30,000      | 10,000
OpenAI       | GPT-4o          | Tier 5  | 10,000   | 30,000,000  | --
OpenAI       | GPT-4o-mini     | Tier 5  | 30,000   | 150,000,000 | --
Anthropic    | Claude Sonnet   | Tier 1  | 50       | 40,000      | --
Anthropic    | Claude Sonnet   | Tier 4  | 4,000    | 400,000     | --
Google       | Gemini Pro      | Free    | 15       | 1,000,000   | 1,500
Google       | Gemini Pro      | Pay     | 1,000    | 4,000,000   | --

RPM = Requests Per Minute
TPM = Tokens Per Minute
RPD = Requests Per Day
```

If your agent makes 2 LLM calls per conversation turn (one for routing, one for generation),
and each user sends one message every 30 seconds during active use, then:

- 100 concurrent users = 400 RPM = fine for most tiers
- 1,000 concurrent users = 4,000 RPM = hitting Anthropic Tier 4 limits
- 5,000 concurrent users = 20,000 RPM = exceeding even OpenAI Tier 5 for GPT-4o

You cannot simply pay more to get higher limits (above a certain tier). You must architect
around the limits: multiple API keys, multiple providers, request queuing, caching.

### Latency Variability

Traditional APIs have predictable latency. Your Express endpoint either responds in 20ms
or something is very wrong. LLM APIs have latency that varies by 10-15x between requests,
even for identical inputs:

```
LATENCY DISTRIBUTION -- LLM API CALLS

         Frequency
         |
    30%  |     ##
         |     ##
    25%  |     ## ##
         |     ## ##
    20%  |  ## ## ##
         |  ## ## ##
    15%  |  ## ## ## ##
         |  ## ## ## ##
    10%  |  ## ## ## ## ##
         |  ## ## ## ## ##
     5%  |  ## ## ## ## ## ##          ##
         |  ## ## ## ## ## ## ## ## ## ## ##
     0%  +--|--|--|--|--|--|--|--|--|--|--|---> Latency (ms)
          200 400 600 800 1K 2K 3K 5K 8K 12K 15K+

     p50 = ~600ms      (half your requests finish in under 600ms)
     p90 = ~2,500ms    (90% finish in under 2.5 seconds)
     p95 = ~5,000ms    (95% finish in under 5 seconds)
     p99 = ~12,000ms   (99% finish in under 12 seconds)
     max = 30,000ms+   (some requests take 30+ seconds)

Compare to Express API:
     p50 = ~20ms
     p99 = ~100ms
     max = ~500ms (usually a database issue)
```

This variability affects everything: timeout configuration, health check design, load
balancer behavior, user experience, auto-scaling decisions. You cannot set a 1-second
timeout because 40% of legitimate requests take longer. You cannot set a 30-second
timeout because then failed requests hang for 30 seconds.

### Context Window as Memory Constraint

This is subtle but critical at scale. Every conversation consumes context window tokens.
Longer conversations cost more per turn. A conversation with 50 back-and-forth messages
might consume 10,000 tokens of context, meaning every subsequent turn costs 10x more in
input tokens than the first turn.

```
TOKEN COST PER TURN OVER CONVERSATION LENGTH

Cost per turn ($)
|
|                                                    *
0.10 |                                               *
|                                            *
0.08 |                                        *
|                                    *
0.06 |                              *
|                          *
0.04 |                     *
|                *
0.02 |          *
|     *  *
0.01 |  *
+--+--+--+--+--+--+--+--+--+--+--+---> Turn #
   1  5  10 15 20 25 30 35 40 45 50

Turn 1:  ~500 tokens input  = $0.0013 (GPT-4o)
Turn 25: ~5,000 tokens input = $0.0125
Turn 50: ~10,000 tokens input = $0.0250

A power user with 50-turn conversations costs 20x more per turn
than a casual user with 5-turn conversations.
```

At scale, this means your cost distribution is extremely skewed. 10% of users (power users)
generate 60% of your costs. You must track per-user cost, implement conversation length
limits, and use context compression strategies.

---

## 2. Cost Optimization

Cost optimization is not optional for AI agents. It is the difference between a viable
product and one that bleeds money. Here are the strategies, ordered by impact.

### Strategy 1: Model Selection Per Task

This is the single highest-impact optimization. Not every query needs your most expensive
model. A query like "What time is it in Tokyo?" does not need GPT-4o ($2.50/1M input
tokens). GPT-4o-mini ($0.15/1M input tokens) handles it perfectly -- at 16x lower cost.

```
MODEL SELECTION STRATEGY

Query Complexity    | Model           | Cost/1M Input | Quality | Use Case
--------------------|-----------------|---------------|---------|------------------
Trivial             | GPT-4o-mini     | $0.15         | Good    | Greetings, FAQ,
                    |                 |               |         | simple lookups
                    |                 |               |         |
Standard            | GPT-4o-mini     | $0.15         | Good    | Summarization,
                    |                 |               |         | classification,
                    |                 |               |         | data extraction
                    |                 |               |         |
Complex             | GPT-4o          | $2.50         | Great   | Multi-step reasoning,
                    |                 |               |         | code generation,
                    |                 |               |         | analysis
                    |                 |               |         |
Critical            | Claude Opus     | $15.00        | Best    | Legal analysis,
                    |                 |               |         | medical info,
                    |                 |               |         | high-stakes decisions

Typical traffic distribution:
  - 40% trivial  (use cheap model)   --> 40% * $0.15 = $0.06 effective
  - 30% standard (use cheap model)   --> 30% * $0.15 = $0.045 effective
  - 25% complex  (use mid model)     --> 25% * $2.50 = $0.625 effective
  - 5% critical  (use best model)    --> 5% * $15.00 = $0.75 effective

Blended cost: ~$1.48 / 1M tokens (vs $2.50 if using GPT-4o for everything)
Savings: 41%
```

### Strategy 2: Prompt Compression

Most prompts contain redundant information. System prompts, in particular, are often
bloated with examples and instructions that can be compressed without quality loss.

```
PROMPT COMPRESSION TECHNIQUES

1. INSTRUCTION COMPRESSION
   Before (127 tokens):
   "You are a helpful assistant that helps users with their questions.
   You should always be polite and professional. When answering questions,
   make sure to provide accurate information. If you are not sure about
   something, say so. Do not make up information."

   After (42 tokens):
   "Helpful, polite assistant. Provide accurate info.
   Say 'I'm not sure' rather than guessing."

   Savings: 67%

2. FEW-SHOT COMPRESSION
   Before: 5 full input/output examples (800 tokens)
   After: 2 compressed examples + format spec (200 tokens)
   Savings: 75%

3. CONTEXT PRUNING
   Before: Full conversation history (5,000 tokens)
   After: Summary of old messages + last 5 messages (1,500 tokens)
   Savings: 70%

4. RETRIEVAL PRUNING
   Before: Top 10 RAG chunks (4,000 tokens)
   After: Top 3 most relevant chunks (1,200 tokens)
   Savings: 70%
```

### Strategy 3: Caching Strategies

Caching is the most impactful optimization after model selection. There are three levels:

```
CACHING HIERARCHY FOR AI AGENTS

+--------------------------------------------------------------+
|  LAYER 1: EXACT MATCH CACHE (Fastest, narrowest)             |
|                                                               |
|  Hash the exact prompt + parameters.                          |
|  Cache hit only if the same exact query is repeated.          |
|  Hit rate: 5-15% (depends on traffic patterns)                |
|  Latency: < 1ms                                               |
|  Storage: Redis / in-memory                                   |
+--------------------------------------------------------------+
            |  miss
            v
+--------------------------------------------------------------+
|  LAYER 2: SEMANTIC CACHE (Fast, broader)                     |
|                                                               |
|  Embed the query, search for similar cached queries.          |
|  Cache hit if cosine similarity > 0.95 threshold.             |
|  Hit rate: 15-40% (depends on domain, threshold)              |
|  Latency: 5-20ms (embedding + vector search)                  |
|  Storage: Vector DB + Redis                                   |
+--------------------------------------------------------------+
            |  miss
            v
+--------------------------------------------------------------+
|  LAYER 3: PARTIAL CACHE (Medium, broadest)                   |
|                                                               |
|  Cache intermediate results: embeddings, RAG chunks,          |
|  tool outputs, computed context.                              |
|  Does not avoid the LLM call but reduces token count.         |
|  Hit rate: 50-80%                                             |
|  Latency: varies                                              |
|  Storage: Redis / CDN / local disk                            |
+--------------------------------------------------------------+
            |  miss
            v
+--------------------------------------------------------------+
|  FULL LLM CALL                                               |
|  $$$                                                          |
+--------------------------------------------------------------+
```

### Strategy 4: Batch Processing

Some workloads do not need real-time responses. Background jobs, scheduled reports,
data processing pipelines -- these can use batch APIs at significantly lower cost.

```
BATCH vs REAL-TIME PRICING (OpenAI)

Model        | Real-Time Input  | Batch Input     | Savings
-------------|-----------------|-----------------|--------
GPT-4o       | $2.50 / 1M      | $1.25 / 1M     | 50%
GPT-4o-mini  | $0.15 / 1M      | $0.075 / 1M    | 50%

Batch API characteristics:
- Responses delivered within 24 hours (usually faster)
- 50% discount on input and output tokens
- Submit up to 50,000 requests per batch
- Results returned in a file

Good candidates for batching:
- Nightly summarization of conversations
- Bulk classification of support tickets
- Content moderation backlog
- Training data generation
- Eval suite execution
```

### Strategy 5: Context Window Management

Actively managing what goes into the context window is critical for cost control at scale:

```
CONTEXT WINDOW MANAGEMENT STRATEGIES

1. SLIDING WINDOW
   Keep only the last N messages in context.
   Pros: Simple, predictable cost.
   Cons: Agent "forgets" earlier context.

2. SUMMARIZATION
   Periodically summarize older messages into a compact summary.
   Insert summary at the start of context.
   Pros: Retains key info, reduces tokens.
   Cons: Summarization itself costs tokens (use cheap model).

3. SELECTIVE INCLUSION
   Only include messages relevant to the current query.
   Use embedding similarity to select relevant history.
   Pros: Best quality/cost ratio.
   Cons: Complex to implement.

4. TIERED CONTEXT
   Recent messages: full text
   Medium-age messages: summarized
   Old messages: just key facts extracted
   Pros: Good balance.
   Cons: Multiple processing steps.

Cost impact:
   No management:     $0.025/turn at turn 50
   Sliding window:    $0.005/turn at turn 50 (80% savings)
   Summarization:     $0.008/turn at turn 50 (68% savings)
   Selective:         $0.004/turn at turn 50 (84% savings)
```

---

## 3. Rate Limiting Architecture

Rate limiting for AI agents is more complex than for traditional APIs. You are not just
protecting your servers -- you are protecting your budget. An unrate-limited agent can
burn through thousands of dollars of API credits in minutes.

### Multi-Layer Rate Limiting

```
RATE LIMITING LAYERS FOR AI AGENTS

Request arrives
      |
      v
+------------------+
| Layer 1: Global  |  "Is the system at capacity?"
| Rate Limit       |  Max 5,000 RPM across all users
+------------------+  If exceeded: 503 Service Unavailable
      |
      v
+------------------+
| Layer 2: Per-User|  "Is this user sending too many requests?"
| Rate Limit       |  Free tier: 10 RPM, Pro: 60 RPM
+------------------+  If exceeded: 429 Too Many Requests
      |
      v
+------------------+
| Layer 3: Per-    |  "Are we hitting this model's API limit?"
| Model Limit      |  GPT-4o: 2,000 RPM, GPT-4o-mini: 10,000 RPM
+------------------+  If exceeded: route to fallback model
      |
      v
+------------------+
| Layer 4: Cost    |  "Is this user within their budget?"
| Budget Limit     |  Free tier: $1/day, Pro: $10/day
+------------------+  If exceeded: 402 Payment Required
      |
      v
+------------------+
| Layer 5: Token   |  "Would this request use too many tokens?"
| Budget Limit     |  Max 4,000 tokens per request
+------------------+  If exceeded: truncate or reject
      |
      v
  [Process request]
```

### Token Bucket Algorithm

The token bucket algorithm is the standard for API rate limiting. It allows bursts while
enforcing average rates -- perfect for AI agent traffic which is naturally bursty.

```
TOKEN BUCKET -- HOW IT WORKS

Bucket capacity: 10 tokens
Refill rate: 1 token per second

Time 0s:  [##########]  10/10 tokens  (full)
          Request arrives, costs 1 token
Time 0s:  [######### ]  9/10 tokens

          3 requests arrive rapidly
Time 1s:  [########  ]  8/10 tokens  (+1 refill, -3 requests = 7, but +1 = 8... 
          Actually: 9 + 1 refill = 10, - 3 = 7)
Time 1s:  [#######   ]  7/10 tokens

          No requests for 5 seconds
Time 6s:  [##########]  10/10 tokens  (refilled to max)

          Burst of 10 requests at once
Time 6s:  [          ]  0/10 tokens   (all consumed)

          Next request arrives immediately
Time 6s:  REJECTED -- no tokens available

          Wait 1 second
Time 7s:  [#         ]  1/10 tokens   (1 refill)
          Request can proceed


KEY INSIGHT: The bucket allows bursts up to the bucket size,
while enforcing the average rate (refill rate) over time.
```

### Sliding Window Rate Limiting

The sliding window approach is better for cost budget enforcement because it gives you
precise control over the time window:

```
SLIDING WINDOW -- 100 requests per 60 seconds

Timeline (seconds):
0----10----20----30----40----50----60----70----80----90

Window at t=65:  [5---15---25---35---45---55---65]
                  ^                              ^
                  |                              |
                  window start (t-60)            now

Count requests in window: if count >= 100, reject.

Advantage over token bucket:
- Exact enforcement of "N requests per M seconds"
- No burst allowance (or configurable burst)
- Easier to reason about for cost budgets

For AI agents, use sliding window for:
- Per-user daily cost budgets
- Per-model hourly token budgets
- Global daily spend limits
```

### Graceful Degradation Under Load

When you hit rate limits, do not just return errors. Degrade gracefully:

```
GRACEFUL DEGRADATION STRATEGY

Load Level      | Action                          | User Experience
----------------|--------------------------------|---------------------------
Normal          | Use configured model            | Full quality, normal speed
(< 70% limit)  |                                 |
                |                                 |
Elevated        | Route simple queries to         | Slightly lower quality for
(70-85% limit)  | cheaper/faster model            | simple queries, unnoticeable
                |                                 |
High            | Enable aggressive caching,      | Slightly stale responses,
(85-95% limit)  | extend cache TTLs               | faster for cached queries
                |                                 |
Critical        | Queue non-urgent requests,      | "Processing your request..."
(95-100% limit) | serve only priority users       | with estimated wait time
                |                                 |
Over limit      | Queue everything with ETA,      | "We're experiencing high
(> 100% limit)  | reject new connections           | demand. Your request is
                |                                 | queued. Est. wait: 2 min"
```

---

## 4. Load Balancing for AI

### Why Traditional Load Balancing Fails for AI

You have used Nginx as a reverse proxy for Express apps. Round-robin across instances,
maybe least-connections. Simple, works great. For AI agents, this approach breaks:

```
WHY ROUND-ROBIN FAILS FOR AI AGENTS

Traditional Load Balancing (Express):
  Request 1 --> Server A (responds in 20ms, now free)
  Request 2 --> Server B (responds in 20ms, now free)
  Request 3 --> Server A (responds in 20ms, now free)
  Request 4 --> Server B (responds in 20ms, now free)
  Each server handles ~50 req/sec, evenly distributed. Works great.

AI Agent Load Balancing:
  Request 1 --> Server A (takes 3 seconds, busy)
  Request 2 --> Server B (takes 800ms, free at 800ms)
  Request 3 --> Server A (STILL BUSY from request 1, queued)
  Request 4 --> Server B (takes 5 seconds, busy)
  Request 5 --> Server A (STILL BUSY, queue growing)
  Request 6 --> Server B (STILL BUSY, queue growing)

  Problem: Round-robin sends equal requests to each server,
  but request processing times vary by 10x. One server accumulates
  a queue while another sits idle.
```

### Load Balancing Across Model Providers

AI agents have a unique load balancing dimension: distributing across multiple LLM providers.
This serves three purposes -- avoiding rate limits, reducing costs, and providing failover.

```
MULTI-PROVIDER LOAD BALANCING

                    +------------------+
                    |  Incoming Query   |
                    +--------+---------+
                             |
                    +--------v---------+
                    |  Model Router    |
                    |  (selects model  |
                    |   + provider)    |
                    +--------+---------+
                             |
            +----------------+----------------+
            |                |                |
   +--------v------+  +-----v--------+  +----v---------+
   |   OpenAI      |  |  Anthropic   |  |   Google     |
   |   Cluster     |  |  Cluster     |  |   Cluster    |
   +-------+-------+  +------+-------+  +------+-------+
   |GPT-4o |GPT-4o |  |Claude|Claude |  |Gemini|Gemini |
   |       |mini   |  |Opus  |Sonnet |  |Ultra |Pro    |
   +-------+-------+  +------+-------+  +------+-------+

Routing strategies:
1. COST-BASED: Route to cheapest provider that meets quality bar
2. LATENCY-BASED: Route to provider with lowest current latency
3. RATE-LIMIT-BASED: Route away from providers near their limits
4. QUALITY-BASED: Route complex tasks to highest-quality provider
5. GEOGRAPHIC: Route to nearest provider for latency optimization
```

### Health-Check Based Routing

LLM provider health is not binary (up/down). It exists on a spectrum:

```
HEALTH-CHECK DIMENSIONS FOR LLM PROVIDERS

+----------------------------------------------------------------+
|  Provider Health Score = weighted combination of:               |
|                                                                 |
|  1. Availability (40%)                                          |
|     - Can we reach the API?                                     |
|     - Are requests succeeding (non-5xx)?                        |
|     - Measured: success rate over last 5 minutes                |
|                                                                 |
|  2. Latency (30%)                                               |
|     - How fast are responses?                                   |
|     - Compared to baseline for this model                       |
|     - Measured: p50 latency over last 5 minutes                 |
|                                                                 |
|  3. Rate Limit Headroom (20%)                                   |
|     - How close are we to the rate limit?                       |
|     - Providers near their limit are "less healthy"             |
|     - Measured: current RPM / max RPM                           |
|                                                                 |
|  4. Error Rate (10%)                                            |
|     - Are we getting content filter errors?                     |
|     - Are we getting malformed responses?                       |
|     - Measured: non-rate-limit errors over last 5 minutes       |
|                                                                 |
|  Score = (avail * 0.4) + (latency * 0.3) +                     |
|          (headroom * 0.2) + (errors * 0.1)                      |
|                                                                 |
|  Score > 0.8: healthy (full traffic)                            |
|  Score 0.5-0.8: degraded (reduce traffic to 50%)               |
|  Score < 0.5: unhealthy (route away, keep checking)             |
+----------------------------------------------------------------+
```

### Weighted Routing

Based on health scores, distribute traffic with weighted routing:

```
WEIGHTED ROUTING EXAMPLE

Provider health scores:
  OpenAI GPT-4o:      0.92 (healthy)
  Anthropic Sonnet:   0.71 (degraded -- latency spike)
  Google Gemini Pro:  0.88 (healthy)

Weight calculation:
  Total = 0.92 + (0.71 * 0.5) + 0.88 = 2.155
  (degraded providers get 50% weight)

  OpenAI:    0.92 / 2.155 = 42.7% of traffic
  Anthropic: 0.355 / 2.155 = 16.5% of traffic
  Google:    0.88 / 2.155 = 40.8% of traffic

If Anthropic latency recovers (score -> 0.90):
  Total = 0.92 + 0.90 + 0.88 = 2.70
  OpenAI:    34.1%
  Anthropic: 33.3%
  Google:    32.6%
  (roughly equal distribution)

If OpenAI goes down (score -> 0.10):
  Total = (0.10 * 0) + 0.90 + 0.88 = 1.78
  (unhealthy providers get 0% weight)
  OpenAI:    0% (traffic stopped)
  Anthropic: 50.6%
  Google:    49.4%
  (automatic failover)
```

---

## 5. Model Routing

### The Model Router Pattern

A model router is the single most impactful component in a scaled AI agent system. It
examines each incoming query and decides which model should handle it. Done well, it
reduces costs by 60-80% with minimal quality impact.

```
MODEL ROUTER ARCHITECTURE

                   +------------------+
                   |  User Query      |
                   +--------+---------+
                            |
                   +--------v---------+
                   |  Complexity      |
                   |  Classifier      |
                   |  (cheap + fast)  |
                   +--------+---------+
                            |
              +-------------+-------------+
              |             |             |
         +----v----+   +----v----+   +----v----+
         |  SIMPLE |   | MEDIUM  |   | COMPLEX |
         | GPT-4o  |   | GPT-4o  |   | GPT-4o  |
         | mini    |   |         |   | or      |
         |         |   |         |   | Claude  |
         |$0.15/1M |   |$2.50/1M |   | Opus    |
         +---------+   +---------+   +---------+

Complexity Classification Methods:

1. KEYWORD-BASED (simplest, least accurate)
   Simple: greetings, FAQ, simple lookups
   Complex: "analyze", "compare", "explain why", multi-part questions

2. HEURISTIC-BASED (moderate accuracy)
   Score based on: query length, question count, technical terms,
   requires reasoning, requires code generation

3. LLM-BASED (most accurate, adds cost)
   Use GPT-4o-mini to classify complexity (adds ~$0.0001 per query)
   Worth it if it saves $0.002+ on model routing decisions

4. ML CLASSIFIER (best at scale)
   Train a small model on labeled query-complexity pairs
   Inference cost: ~$0.00001 per query
   Requires labeled training data from your actual traffic
```

### Router Decision Matrix

```
MODEL ROUTER DECISION MATRIX

                    Quality Requirement
                    Low        Medium       High
                 +----------+----------+----------+
Latency    Low   | GPT-4o   | GPT-4o   | GPT-4o   |
Req.             | mini     | mini     |          |
                 | $0.15/1M | $0.15/1M | $2.50/1M |
                 +----------+----------+----------+
           Med   | GPT-4o   | GPT-4o   | Claude   |
                 | mini     |          | Sonnet   |
                 | $0.15/1M | $2.50/1M | $3.00/1M |
                 +----------+----------+----------+
           High  | GPT-4o   | Claude   | Claude   |
           (OK)  | mini     | Sonnet   | Opus     |
                 | $0.15/1M | $3.00/1M | $15.0/1M |
                 +----------+----------+----------+

Additional routing signals:
- User tier: Free users get cheaper models by default
- Time of day: Off-peak hours can use batch APIs
- Conversation stage: First message uses cheap model,
  follow-ups may need more capable model for context
- Domain: Code generation routes to code-specialized models
- Cost budget: If user is near budget, use cheapest viable model
```

### Fallback Chains

Every model router needs fallback chains for when the primary model is unavailable:

```
FALLBACK CHAIN CONFIGURATION

Primary: GPT-4o
  |
  +--> Fallback 1: Claude Sonnet (different provider)
         |
         +--> Fallback 2: Gemini Pro (different provider)
                |
                +--> Fallback 3: GPT-4o-mini (same provider, cheaper)
                       |
                       +--> Fallback 4: Cached response if available
                              |
                              +--> Error: "Service temporarily unavailable"

Fallback triggers:
  - HTTP 429 (rate limited)
  - HTTP 500/502/503 (provider error)
  - Timeout (> 30 seconds)
  - Content filter triggered
  - Malformed response

NOT a fallback trigger:
  - Low quality response (cannot detect automatically)
  - User dissatisfaction (handle via feedback loop)
  - High cost (handled by budget enforcement, not fallback)
```

---

## 6. Caching at Scale

### Semantic Caching

Semantic caching is the most powerful caching strategy for AI agents. Instead of requiring
an exact match (which rarely happens with natural language), it uses embeddings to find
similar queries that have already been answered.

```
SEMANTIC CACHE -- HOW IT WORKS

Step 1: New query arrives
  "What's the capital of France?"

Step 2: Generate embedding for the query
  embed("What's the capital of France?") --> [0.12, -0.84, 0.33, ...]

Step 3: Search cache for similar embeddings
  Cache entries:
    "What is France's capital city?"     --> similarity: 0.97  HIT
    "Tell me about Paris"               --> similarity: 0.72  miss
    "Capital of Germany?"               --> similarity: 0.81  miss

Step 4: If similarity > threshold (0.95), return cached response
  Return: "The capital of France is Paris."
  Latency: 8ms (vs 800ms for LLM call)
  Cost: ~$0.00002 (embedding only, vs $0.003 for LLM call)

Step 5: If no cache hit, make LLM call and cache the result
  Store: {
    query: "What's the capital of France?",
    embedding: [0.12, -0.84, 0.33, ...],
    response: "The capital of France is Paris.",
    model: "gpt-4o-mini",
    created_at: "2025-01-15T10:30:00Z",
    ttl: 86400,  // 24 hours
    hit_count: 0
  }
```

### Cache Architecture at Scale

```
DISTRIBUTED CACHING ARCHITECTURE

                    +------------------+
                    |  User Request    |
                    +--------+---------+
                             |
                    +--------v---------+
                    |  L1: In-Memory   |  Process-local LRU cache
                    |  Cache (LRU)     |  Capacity: 1,000 entries
                    |  Latency: <1ms   |  Hit rate: 5-10%
                    +--------+---------+
                             | miss
                    +--------v---------+
                    |  L2: Redis       |  Shared across instances
                    |  Exact Match     |  Capacity: 100K entries
                    |  Latency: 1-3ms  |  Hit rate: 10-20%
                    +--------+---------+
                             | miss
                    +--------v---------+
                    |  L3: Semantic    |  Vector search for similar
                    |  Cache (Vector)  |  Capacity: 1M entries
                    |  Latency: 5-20ms |  Hit rate: 15-35%
                    +--------+---------+
                             | miss
                    +--------v---------+
                    |  L4: LLM Call    |  Full API call
                    |  Latency: 0.5-5s |  Cost: $$$
                    +--------+---------+
                             |
                    +--------v---------+
                    |  Write to all    |  Populate L1, L2, L3
                    |  cache layers    |
                    +------------------+

Combined hit rate: 40-65% (depends on domain, traffic patterns)
Cost savings at 50% hit rate: 50% reduction in LLM API spend
```

### Cache Invalidation Strategies

```
CACHE INVALIDATION FOR AI AGENTS

Strategy         | When to Use                     | How It Works
-----------------|---------------------------------|---------------------------
TTL-based        | Time-sensitive information      | Entries expire after N
                 | (weather, stock prices)          | seconds. Simple, reliable.
                 |                                  | Default: 3600s (1 hour)
                 |                                  |
Version-based    | After model updates or           | Increment cache version
                 | system prompt changes            | when model/prompt changes.
                 |                                  | Old entries ignored.
                 |                                  |
Topic-based      | When source data changes         | Tag entries by topic.
                 | (RAG document updated)           | Invalidate by topic when
                 |                                  | source documents change.
                 |                                  |
Confidence-based | When cache quality matters       | Store confidence score
                 | more than speed                  | with each entry. Invalidate
                 |                                  | low-confidence entries first.
                 |                                  |
Hit-rate-based   | Adaptive cache management        | Track hit rate per entry.
                 |                                  | Entries that are never hit
                 |                                  | expire faster. Hot entries
                 |                                  | get extended TTLs.

IMPORTANT: Never cache responses that:
  - Contain user-specific data (PII leakage risk)
  - Depend on real-time information
  - Are safety-critical (medical, legal, financial advice)
  - Were generated with tool calls (results may change)
```

### Cache Warming

Pre-populating the cache with likely queries before they arrive:

```
CACHE WARMING STRATEGIES

1. HISTORICAL REPLAY
   Take your top 1,000 queries from yesterday.
   Run them through the LLM during off-peak hours.
   Cache the results.
   Tomorrow's cache starts with 20-30% hit rate.

2. FAQ SEEDING
   Your product has known FAQ.
   Pre-generate and cache answers for common questions.
   Guaranteed hits for your most frequent queries.

3. CONVERSATION PREFETCH
   When a user starts a conversation in a domain,
   pre-generate answers for likely follow-up questions.
   Example: User asks about pricing --> pre-cache
   answers about plans, billing, cancellation.

4. TRENDING TOPIC WARMING
   Monitor what users are asking about (trending queries).
   Pre-generate answers for trending topics.
   Reduces load during traffic spikes from news/events.
```

---

## 7. Async and Queue Architecture

### Why Queues Are Essential

In a traditional Express app, request processing is fast enough that synchronous
request/response works fine. User sends request, server processes it, server returns
response -- all within 50ms.

AI agents break this model. A single conversation turn might:
1. Embed the query (100ms)
2. Search the vector database (200ms)
3. Call the LLM with retrieved context (2-10 seconds)
4. Execute tool calls based on LLM response (500ms-5s)
5. Call the LLM again with tool results (2-10 seconds)

Total: 5-25 seconds. During this time, the server is holding a connection open, consuming
memory, and blocking other requests. Under load, this leads to thread exhaustion,
connection timeouts, and cascade failures.

```
SYNCHRONOUS vs QUEUE-BASED ARCHITECTURE

SYNCHRONOUS (breaks under load):

  User --> [HTTP] --> Server --> [API Call] --> OpenAI --> [wait 5s] --> Response
  User --> [HTTP] --> Server --> [API Call] --> OpenAI --> [wait 8s] --> Response
  User --> [HTTP] --> Server --> [API Call] --> OpenAI --> [wait 3s] --> Response
  User --> [HTTP] --> Server --> [TIMEOUT!] -- Server ran out of connections

  At 100 concurrent requests with 5s average response time:
  100 connections held open, each consuming ~10MB memory = 1GB
  Express default: 5 connections. Even with tuning: ~1000 max.
  At 200 concurrent: connections exhausted, new requests fail.


QUEUE-BASED (scales):

  User --> [HTTP] --> API Server --> [Queue] --> "Request accepted, ID: abc123"
                                       |
                          +------------+
                          |
                    Worker Pool (N workers)
                    Worker 1 --> OpenAI --> result --> [Result Store]
                    Worker 2 --> OpenAI --> result --> [Result Store]
                    Worker 3 --> Anthropic --> result --> [Result Store]

  User --> [HTTP] --> API Server --> [Poll Result Store] --> Response

  At 100 concurrent requests:
  API server responds immediately (< 10ms per request)
  Workers process at their own pace
  Can scale workers independently of API servers
  Can add priority, cost budgets, rate limiting at the queue level
```

### Queue Architecture for AI Agents

```
COMPLETE QUEUE ARCHITECTURE

+------------------+     +-----------------+     +------------------+
|                  |     |                 |     |                  |
|  API Gateway     +---->+  Request Queue  +---->+  Worker Pool     |
|  (Express)       |     |  (BullMQ/Redis) |     |  (N instances)   |
|                  |     |                 |     |                  |
|  - Auth          |     |  - Priority     |     |  - LLM calls     |
|  - Rate limit    |     |  - Cost budget  |     |  - Tool execution|
|  - Validation    |     |  - Dead letter  |     |  - RAG retrieval |
|  - Returns job ID|     |  - Backpressure |     |  - Response gen  |
|                  |     |                 |     |                  |
+------------------+     +-----------------+     +--------+---------+
                                                          |
        +------------------+     +------------------+     |
        |                  |     |                  |     |
        |  Client          |<----+  Result Store    |<----+
        |  (polling/SSE/   |     |  (Redis/DB)      |
        |   WebSocket)     |     |                  |
        |                  |     |  - TTL: 1 hour   |
        +------------------+     |  - Status updates|
                                 |  - Partial results|
                                 +------------------+
```

### Priority Queues

Not all requests are equal. Paying users should get priority. Simple queries should not
be blocked behind complex ones.

```
PRIORITY QUEUE CONFIGURATION

Priority 1 (CRITICAL):  Enterprise users, SLA-bound requests
Priority 2 (HIGH):      Paid users, time-sensitive queries
Priority 3 (NORMAL):    Standard users, normal queries
Priority 4 (LOW):       Free tier users, non-urgent queries
Priority 5 (BATCH):     Background jobs, analytics, batch processing

Processing order:
  All Priority 1 jobs process before any Priority 2
  All Priority 2 jobs process before any Priority 3
  ... and so on

Starvation prevention:
  If a Priority 4 job has been waiting > 60 seconds,
  promote it to Priority 3 (aging).

  Maximum wait times:
    Priority 1: 0s   (immediate)
    Priority 2: 5s
    Priority 3: 15s
    Priority 4: 60s
    Priority 5: 300s (5 minutes, batch is patient)
```

### Dead Letter Queues

Failed jobs need somewhere to go so they do not block the main queue or get lost:

```
DEAD LETTER QUEUE FLOW

Main Queue
    |
    v
  Worker processes job
    |
    +-- Success --> Result Store
    |
    +-- Failure (retriable)
    |     |
    |     v
    |   Retry Queue (with exponential backoff)
    |     - Attempt 1: wait 1s
    |     - Attempt 2: wait 4s
    |     - Attempt 3: wait 16s
    |     - Attempt 4: wait 64s
    |     - Attempt 5: GIVE UP
    |           |
    |           v
    |     Dead Letter Queue
    |       - Store: original request, all error messages,
    |         attempt timestamps, worker IDs
    |       - Alert: notify ops team
    |       - Action: manual review or automatic retry
    |         during next maintenance window
    |
    +-- Failure (non-retriable)
          |
          v
        Dead Letter Queue (immediate)
          - Content filter violations
          - Invalid API keys
          - Malformed requests
          - Budget exceeded
```

### Backpressure Management

Backpressure is what happens when requests arrive faster than workers can process them.
Without management, the queue grows unbounded, memory fills up, and the system crashes.

```
BACKPRESSURE MANAGEMENT STRATEGIES

1. QUEUE DEPTH LIMIT
   Set max queue size: 10,000 jobs
   When full: reject new requests with 503
   Simple but blunt

2. ADMISSION CONTROL
   Monitor: queue depth, worker utilization, response times
   When queue depth > threshold: start rejecting low-priority
   When queue depth > critical: reject all except Priority 1

3. DYNAMIC RATE ADJUSTMENT
   Feedback loop:
     queue_depth > 5000 --> reduce per-user rate limit by 50%
     queue_depth > 8000 --> reduce per-user rate limit by 80%
     queue_depth < 2000 --> restore normal rate limits

4. ELASTIC WORKER SCALING
   Monitor queue depth
   queue_depth > 1000 for 2 min --> scale up workers
   queue_depth < 100 for 5 min --> scale down workers
   Combined with Kubernetes HPA for auto-scaling

5. REQUEST SHEDDING
   When overloaded, shed requests intelligently:
   - Drop duplicate requests (same user, same query)
   - Drop stale requests (queued > 30 seconds)
   - Merge similar requests (batch processing)
```

---

## 8. Multi-Region Deployment

### Why Multi-Region Matters for AI Agents

Multi-region deployment for AI agents is driven by three factors: latency, data residency,
and failover. Unlike traditional apps where CDN handles most latency concerns, AI agent
responses cannot be CDN-cached because they are dynamically generated.

```
MULTI-REGION ARCHITECTURE

                    +-------------------+
                    |  Global DNS       |
                    |  (Route53/        |
                    |   Cloudflare)     |
                    +--------+----------+
                             |
            +----------------+----------------+
            |                |                |
   +--------v------+  +-----v--------+  +----v---------+
   |  US-East      |  |  EU-West     |  |  AP-Southeast|
   |  Region       |  |  Region      |  |  Region      |
   +---------------+  +--------------+  +--------------+
   | API Gateway   |  | API Gateway  |  | API Gateway  |
   | Worker Pool   |  | Worker Pool  |  | Worker Pool  |
   | Redis Cluster |  | Redis Cluster|  | Redis Cluster|
   | Vector DB     |  | Vector DB    |  | Vector DB    |
   +-------+-------+  +------+-------+  +------+-------+
           |                  |                 |
   +-------v------------------v-----------------v-------+
   |                   LLM Providers                     |
   |  (OpenAI, Anthropic, Google -- accessed globally)   |
   +-----------------------------------------------------+

Latency impact:
  Same region:   User --> API (5ms) + LLM (800ms) = 805ms total
  Cross region:  User --> API (120ms) + LLM (800ms) = 920ms total
  The 120ms network latency is significant for streaming responses
  where every token needs to travel the extra distance.
```

### Data Residency

```
DATA RESIDENCY REQUIREMENTS

Region   | Regulation | What It Means for AI Agents
---------|-----------|--------------------------------------------
EU       | GDPR      | Conversation data must stay in EU.
         |           | Vector DB with user data must be in EU.
         |           | LLM calls may send data to US (check DPA).
         |           | Cache entries with PII stay in EU.
         |           |
US       | CCPA/CPRA | California users have deletion rights.
         |           | Must be able to purge all conversation
         |           | data, cached responses, and embeddings
         |           | for a specific user.
         |           |
India    | DPDPA     | Data localization for sensitive data.
         |           | Explicit consent required for processing.
         |           |
China    | PIPL      | All data must stay in China.
         |           | Cannot use OpenAI/Anthropic directly.
         |           | Must use local models (Qwen, GLM, etc.)

Architecture implication:
  - Each region has its own conversation database
  - Each region has its own vector database
  - Each region has its own cache
  - LLM provider calls are the exception -- most providers
    do not have region-specific endpoints, so data crosses
    regions during inference. Your DPA must cover this.
  - User-to-region mapping stored in global routing table
```

### Failover Architecture

```
FAILOVER STRATEGY

             Primary Region: US-East
                    |
              Is it healthy?
               /         \
             yes          no
              |            |
        Serve request    Failover to
                          |
                    +-----+------+
                    |            |
               EU-West     AP-Southeast
               (nearest     (if EU also
                healthy)     unhealthy)

Health check cascade:
  1. Check primary region health (every 10s)
  2. If unhealthy for 3 consecutive checks (30s):
     - Mark primary as degraded
     - Route 50% traffic to secondary
  3. If unhealthy for 6 consecutive checks (60s):
     - Mark primary as down
     - Route 100% traffic to secondary
  4. When primary recovers:
     - Route 10% traffic back (canary)
     - If healthy for 5 minutes: route 50%
     - If healthy for 15 minutes: route 100%

Conversation continuity during failover:
  Problem: User has conversation history in US-East DB
  Solution 1: Replicate conversations cross-region (adds latency)
  Solution 2: Store conversation IDs in global Redis, fetch on demand
  Solution 3: Accept context loss during failover (simplest)
  Recommendation: Solution 2 for production systems
```

---

## 9. Database Scaling

### Vector Database Scaling

Vector databases are a unique scaling challenge for AI agents. They store embeddings for
RAG retrieval, and their performance directly impacts agent response time.

```
VECTOR DATABASE SCALING STRATEGIES

1. SHARDING
   Split your vector collection by some partition key.

   Strategies:
   - By tenant/user (multi-tenant applications)
   - By document type (different collections for different content)
   - By time (recent documents in hot shard, old in cold shard)
   - By embedding model (if you use different models)

   Example (by tenant):
   +-------------------+  +-------------------+  +-------------------+
   | Shard 1           |  | Shard 2           |  | Shard 3           |
   | Tenants A-H       |  | Tenants I-P       |  | Tenants Q-Z       |
   | 2M vectors        |  | 1.5M vectors      |  | 3M vectors        |
   | Node: 8GB RAM     |  | Node: 8GB RAM     |  | Node: 16GB RAM    |
   +-------------------+  +-------------------+  +-------------------+

   Note: Shard 3 is larger because tenant distribution is uneven.
   Monitor shard sizes and rebalance when needed.

2. READ REPLICAS
   For read-heavy workloads (RAG retrieval is mostly reads).

   Primary: handles writes (document ingestion)
   Replicas: handle reads (similarity search)

   +-------------------+
   | Primary (writes)  |
   | Ingestion pipeline |
   +--------+----------+
            |
     +------+------+
     |      |      |
   +-v-+  +-v-+  +-v-+
   |R1 |  |R2 |  |R3 |   Replicas (reads)
   +---+  +---+  +---+   Load balanced for
                          similarity search

3. TIERED STORAGE
   Hot tier: Recent/frequent vectors in memory (fast, expensive)
   Warm tier: Less frequent vectors on SSD (moderate speed, cheaper)
   Cold tier: Archive vectors on disk (slow, cheapest)

   +-------------------+
   | Hot (Memory)      |  Last 30 days, frequently accessed
   | 100K vectors      |  Latency: < 5ms
   | Cost: $$$$        |
   +-------------------+
   | Warm (SSD)        |  30-180 days, occasionally accessed
   | 1M vectors        |  Latency: 10-50ms
   | Cost: $$          |
   +-------------------+
   | Cold (Disk/S3)    |  > 180 days, rarely accessed
   | 10M vectors       |  Latency: 100-500ms
   | Cost: $           |
   +-------------------+
```

### Conversation Storage at Scale

```
CONVERSATION STORAGE SCALING

At 100 users:
  MongoDB single instance is fine.
  ~10,000 messages/day = ~300K/month.
  Storage: < 1GB/month.

At 10,000 users:
  ~1M messages/day = ~30M/month.
  Storage: ~100GB/month.
  Need: Sharding by user ID, TTL indexes for cleanup.

At 1M users:
  ~100M messages/day = ~3B/month.
  Storage: ~10TB/month.
  Need: Time-series partitioning, cold storage archival,
        separate databases for active vs archived conversations.

SCHEMA OPTIMIZATION FOR SCALE

// Instead of storing full messages:
{
  conversationId: "conv_abc123",
  messages: [
    { role: "user", content: "..." },       // Growing array
    { role: "assistant", content: "..." },   // Gets huge
    // ... 50+ messages
  ]
}

// Store messages individually with indexes:
{
  _id: "msg_xyz789",
  conversationId: "conv_abc123",  // Index this
  userId: "user_456",             // Index this
  role: "user",
  content: "...",
  tokenCount: 127,
  costUsd: 0.003,
  model: "gpt-4o-mini",
  createdAt: ISODate("2025-01-15"),  // TTL index
  metadata: {
    latencyMs: 847,
    cacheHit: false,
    region: "us-east-1"
  }
}

// Compound indexes for common queries:
db.messages.createIndex({ conversationId: 1, createdAt: 1 })
db.messages.createIndex({ userId: 1, createdAt: -1 })
db.messages.createIndex({ createdAt: 1 }, { expireAfterSeconds: 7776000 }) // 90-day TTL
```

### Time-Series for Metrics

```
METRICS STORAGE AT SCALE

Track these metrics per-minute:
  - LLM API call count (by model, by provider)
  - Token usage (input, output, by model)
  - Cost (by model, by user, by tenant)
  - Latency percentiles (p50, p95, p99)
  - Cache hit rates (by cache layer)
  - Queue depth (by priority)
  - Error rates (by type, by provider)

Storage strategy:
  Last 1 hour:   per-second resolution    (3,600 data points)
  Last 24 hours: per-minute resolution    (1,440 data points)
  Last 30 days:  per-hour resolution      (720 data points)
  Last 1 year:   per-day resolution       (365 data points)

Use time-series database (InfluxDB, TimescaleDB) or
  cloud-native (CloudWatch, Datadog, Prometheus + Thanos)

Total storage per metric: ~6,125 data points
With 50 metrics: ~306,250 data points
At ~100 bytes per point: ~30MB/year
Very manageable. The expensive part is querying, not storing.
```

---

## 10. Cost Modeling and Budgeting

### Per-User Cost Calculation

Understanding your per-user cost is essential for pricing your product correctly:

```
PER-USER COST MODEL

Component          | Cost Driver         | Average Cost/User/Month
-------------------|--------------------|--------------------------
LLM API (primary)  | Tokens consumed     | $3.50 (at current usage)
LLM API (routing)  | Classifier calls    | $0.15
Embedding API      | Query + doc embeds  | $0.08
Vector DB          | Storage + queries   | $0.12 (amortized)
Redis              | Cache + rate limit  | $0.03 (amortized)
Compute            | API + workers       | $0.25 (amortized)
Bandwidth          | Request/response    | $0.02
Monitoring         | Logs + metrics      | $0.05
                   |                    |
TOTAL              |                    | $4.20/user/month

Revenue at $10/user/month: $5.80 gross margin (58%)
Revenue at $5/user/month:  $0.80 gross margin (16%)
Revenue at free tier:      -$4.20 per user (subsidized)

USER SEGMENTATION BY COST

Segment     | % Users | Avg Cost | Revenue  | Margin
------------|---------|----------|----------|--------
Light       | 50%     | $1.20    | $10/mo   | $8.80
Medium      | 30%     | $4.50    | $10/mo   | $5.50
Heavy       | 15%     | $12.00   | $10/mo   | -$2.00
Power       | 5%      | $35.00   | $10/mo   | -$25.00

Blended average: $4.20/user
But 20% of users cost more than they pay.
Power users (5%) cost 8x the average.
You MUST have usage limits or tiered pricing.
```

### Budget Enforcement Architecture

```
BUDGET ENFORCEMENT PIPELINE

Request arrives
      |
      v
+------------------+
| Look up user     |  Redis: user:{id}:budget
| budget state     |  { daily_limit: 100, daily_used: 73,
+------------------+    monthly_limit: 2000, monthly_used: 1847 }
      |
      v
+------------------+
| Estimate cost    |  Based on: model to be used, estimated tokens
| of this request  |  Estimate: ~$0.05
+------------------+
      |
      v
+------------------+
| Check: would     |  daily_used + estimate > daily_limit?
| this exceed      |  monthly_used + estimate > monthly_limit?
| any budget?      |
+------------------+
      |
  +---+---+
  |       |
 yes      no
  |       |
  v       v
+--------+ +----------+
| Reject | | Process  |
| with   | | request  |
| budget | |          |
| info   | | After:   |
| 402    | | Update   |
+--------+ | actual   |
           | cost in  |
           | Redis    |
           +----------+

Cost alerts:
  50% of budget: info notification
  75% of budget: warning notification
  90% of budget: critical alert + switch to cheapest model
  100% of budget: hard stop, reject all requests
```

### Unit Economics for AI Products

```
UNIT ECONOMICS FRAMEWORK

Revenue per user per month (ARPU):         $10.00

Cost per user per month:
  LLM API costs:                           -$3.50  (35%)
  Infrastructure:                          -$0.45  (4.5%)
  Third-party APIs:                        -$0.25  (2.5%)
  ─────────────────────────────────────────
  Gross margin per user:                    $5.80  (58%)

  Customer support:                        -$0.50  (5%)
  Payment processing:                      -$0.30  (3%)
  ─────────────────────────────────────────
  Contribution margin per user:             $5.00  (50%)

  Customer acquisition cost (CAC):          $25.00
  Months to recover CAC:                    5 months
  Average customer lifetime:                18 months
  Lifetime value (LTV):                     $90.00
  LTV/CAC ratio:                            3.6x (healthy > 3x)

KEY INSIGHT:
  LLM API cost is your largest variable cost.
  A 30% reduction in LLM cost (through optimization) means:
    $3.50 * 0.7 = $2.45 --> saves $1.05/user/month
    At 10,000 users: $10,500/month saved
    At 100,000 users: $105,000/month saved

  This is why Module 16 exists.
```

---

## 11. Code Examples

### Beginner: Model Router with Cost Tracking

This router examines query complexity and routes to the appropriate model. It tracks
costs per user and per model.

```typescript
// model-router.ts
// A model router that selects cheap vs expensive model based on query complexity

import OpenAI from 'openai';
import { createClient, RedisClientType } from 'redis';

// ============================================
// Types
// ============================================

interface ModelConfig {
  id: string;
  provider: string;
  costPerInputToken: number;   // in USD
  costPerOutputToken: number;  // in USD
  maxTokens: number;
  qualityTier: 'low' | 'medium' | 'high';
}

interface RoutingDecision {
  model: ModelConfig;
  reason: string;
  estimatedCost: number;
}

interface CostRecord {
  userId: string;
  model: string;
  inputTokens: number;
  outputTokens: number;
  costUsd: number;
  timestamp: Date;
  queryComplexity: 'simple' | 'moderate' | 'complex';
}

interface RouterStats {
  totalRequests: number;
  totalCostUsd: number;
  costByModel: Record<string, number>;
  routingDistribution: Record<string, number>;
}

// ============================================
// Model Registry
// ============================================

const MODELS: Record<string, ModelConfig> = {
  'gpt-4o-mini': {
    id: 'gpt-4o-mini',
    provider: 'openai',
    costPerInputToken: 0.00000015,   // $0.15 per 1M tokens
    costPerOutputToken: 0.0000006,   // $0.60 per 1M tokens
    maxTokens: 16384,
    qualityTier: 'low',
  },
  'gpt-4o': {
    id: 'gpt-4o',
    provider: 'openai',
    costPerInputToken: 0.0000025,    // $2.50 per 1M tokens
    costPerOutputToken: 0.00001,     // $10.00 per 1M tokens
    maxTokens: 16384,
    qualityTier: 'high',
  },
};

// ============================================
// Complexity Classifier
// ============================================

// Heuristic-based complexity classification.
// In production, you would train a small ML model on labeled data
// or use an LLM classifier. This is good enough to start.

interface ComplexitySignals {
  wordCount: number;
  questionCount: number;
  hasCodeRequest: boolean;
  hasAnalysisRequest: boolean;
  hasComparisonRequest: boolean;
  hasCreativeRequest: boolean;
  technicalTermCount: number;
}

function extractComplexitySignals(query: string): ComplexitySignals {
  const lowerQuery = query.toLowerCase();
  const words = query.split(/\s+/);

  const codeKeywords = [
    'code', 'function', 'implement', 'debug', 'refactor',
    'algorithm', 'script', 'program', 'class', 'api',
  ];

  const analysisKeywords = [
    'analyze', 'analyse', 'explain why', 'reason', 'evaluate',
    'assess', 'investigate', 'diagnose', 'root cause',
  ];

  const comparisonKeywords = [
    'compare', 'contrast', 'difference', 'versus', 'vs',
    'pros and cons', 'trade-off', 'tradeoff', 'better',
  ];

  const creativeKeywords = [
    'write', 'create', 'compose', 'draft', 'design',
    'brainstorm', 'generate', 'story', 'essay',
  ];

  const technicalTerms = [
    'kubernetes', 'docker', 'microservice', 'distributed',
    'architecture', 'scalab', 'concurren', 'async',
    'database', 'index', 'shard', 'replica', 'cache',
    'oauth', 'jwt', 'encryption', 'ssl', 'tls',
  ];

  return {
    wordCount: words.length,
    questionCount: (query.match(/\?/g) || []).length,
    hasCodeRequest: codeKeywords.some(kw => lowerQuery.includes(kw)),
    hasAnalysisRequest: analysisKeywords.some(kw => lowerQuery.includes(kw)),
    hasComparisonRequest: comparisonKeywords.some(kw => lowerQuery.includes(kw)),
    hasCreativeRequest: creativeKeywords.some(kw => lowerQuery.includes(kw)),
    technicalTermCount: technicalTerms.filter(t => lowerQuery.includes(t)).length,
  };
}

function classifyComplexity(query: string): 'simple' | 'moderate' | 'complex' {
  const signals = extractComplexitySignals(query);

  let score = 0;

  // Word count scoring
  if (signals.wordCount < 10) score += 0;
  else if (signals.wordCount < 30) score += 1;
  else if (signals.wordCount < 60) score += 2;
  else score += 3;

  // Question count scoring
  if (signals.questionCount > 2) score += 2;
  else if (signals.questionCount > 1) score += 1;

  // Task type scoring
  if (signals.hasCodeRequest) score += 3;
  if (signals.hasAnalysisRequest) score += 3;
  if (signals.hasComparisonRequest) score += 2;
  if (signals.hasCreativeRequest) score += 1;

  // Technical term scoring
  score += Math.min(signals.technicalTermCount, 3);

  // Classify based on total score
  if (score <= 2) return 'simple';
  if (score <= 6) return 'moderate';
  return 'complex';
}

// ============================================
// Model Router
// ============================================

class ModelRouter {
  private redis: RedisClientType;
  private openai: OpenAI;

  constructor(redis: RedisClientType, openai: OpenAI) {
    this.redis = redis;
    this.openai = openai;
  }

  // Select the best model for a given query
  route(query: string, userId: string): RoutingDecision {
    const complexity = classifyComplexity(query);

    // Estimate token count (rough: 1 token ~= 4 chars for English)
    const estimatedInputTokens = Math.ceil(query.length / 4) + 200; // +200 for system prompt
    const estimatedOutputTokens = complexity === 'simple' ? 200 : 800;

    let model: ModelConfig;
    let reason: string;

    switch (complexity) {
      case 'simple':
        model = MODELS['gpt-4o-mini'];
        reason = 'Simple query -- using cost-effective model';
        break;

      case 'moderate':
        model = MODELS['gpt-4o-mini'];
        reason = 'Moderate query -- GPT-4o-mini handles this well';
        break;

      case 'complex':
        model = MODELS['gpt-4o'];
        reason = 'Complex query requiring advanced reasoning';
        break;
    }

    const estimatedCost =
      estimatedInputTokens * model.costPerInputToken +
      estimatedOutputTokens * model.costPerOutputToken;

    return { model, reason, estimatedCost };
  }

  // Execute a routed request and track costs
  async execute(
    query: string,
    userId: string,
    systemPrompt: string = 'You are a helpful assistant.'
  ): Promise<{
    response: string;
    cost: CostRecord;
    routingDecision: RoutingDecision;
  }> {
    const decision = this.route(query, userId);

    const startTime = Date.now();

    const completion = await this.openai.chat.completions.create({
      model: decision.model.id,
      messages: [
        { role: 'system', content: systemPrompt },
        { role: 'user', content: query },
      ],
      max_tokens: decision.model.maxTokens,
    });

    const latencyMs = Date.now() - startTime;
    const usage = completion.usage!;

    // Calculate actual cost
    const actualCost =
      usage.prompt_tokens * decision.model.costPerInputToken +
      usage.completion_tokens * decision.model.costPerOutputToken;

    const costRecord: CostRecord = {
      userId,
      model: decision.model.id,
      inputTokens: usage.prompt_tokens,
      outputTokens: usage.completion_tokens,
      costUsd: actualCost,
      timestamp: new Date(),
      queryComplexity: classifyComplexity(query),
    };

    // Track cost in Redis
    await this.trackCost(costRecord);

    const response = completion.choices[0]?.message?.content || '';

    return { response, cost: costRecord, routingDecision: decision };
  }

  // Track cost in Redis for per-user and global budgets
  private async trackCost(record: CostRecord): Promise<void> {
    const today = new Date().toISOString().split('T')[0]; // YYYY-MM-DD
    const month = today.substring(0, 7); // YYYY-MM

    const pipeline = this.redis.multi();

    // Per-user daily cost
    pipeline.incrByFloat(`cost:user:${record.userId}:daily:${today}`, record.costUsd);
    pipeline.expire(`cost:user:${record.userId}:daily:${today}`, 86400 * 2); // 2 day TTL

    // Per-user monthly cost
    pipeline.incrByFloat(`cost:user:${record.userId}:monthly:${month}`, record.costUsd);
    pipeline.expire(`cost:user:${record.userId}:monthly:${month}`, 86400 * 35); // 35 day TTL

    // Per-model daily cost
    pipeline.incrByFloat(`cost:model:${record.model}:daily:${today}`, record.costUsd);
    pipeline.expire(`cost:model:${record.model}:daily:${today}`, 86400 * 2);

    // Global daily cost
    pipeline.incrByFloat(`cost:global:daily:${today}`, record.costUsd);
    pipeline.expire(`cost:global:daily:${today}`, 86400 * 2);

    // Request count for routing distribution
    pipeline.incr(`stats:route:${record.model}:${today}`);
    pipeline.expire(`stats:route:${record.model}:${today}`, 86400 * 2);

    await pipeline.exec();
  }

  // Get cost statistics
  async getStats(date?: string): Promise<RouterStats> {
    const today = date || new Date().toISOString().split('T')[0];

    const [globalCost, miniCount, gpt4oCount, miniCost, gpt4oCost] =
      await Promise.all([
        this.redis.get(`cost:global:daily:${today}`),
        this.redis.get(`stats:route:gpt-4o-mini:${today}`),
        this.redis.get(`stats:route:gpt-4o:${today}`),
        this.redis.get(`cost:model:gpt-4o-mini:daily:${today}`),
        this.redis.get(`cost:model:gpt-4o:daily:${today}`),
      ]);

    const miniReqs = parseInt(miniCount || '0');
    const gpt4oReqs = parseInt(gpt4oCount || '0');

    return {
      totalRequests: miniReqs + gpt4oReqs,
      totalCostUsd: parseFloat(globalCost || '0'),
      costByModel: {
        'gpt-4o-mini': parseFloat(miniCost || '0'),
        'gpt-4o': parseFloat(gpt4oCost || '0'),
      },
      routingDistribution: {
        'gpt-4o-mini': miniReqs,
        'gpt-4o': gpt4oReqs,
      },
    };
  }

  // Get per-user cost
  async getUserCost(
    userId: string,
    period: 'daily' | 'monthly' = 'daily'
  ): Promise<number> {
    const key =
      period === 'daily'
        ? `cost:user:${userId}:daily:${new Date().toISOString().split('T')[0]}`
        : `cost:user:${userId}:monthly:${new Date().toISOString().substring(0, 7)}`;

    const cost = await this.redis.get(key);
    return parseFloat(cost || '0');
  }
}

// ============================================
// Usage Example
// ============================================

async function main() {
  const redis = createClient({ url: 'redis://localhost:6379' });
  await redis.connect();

  const openai = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });
  const router = new ModelRouter(redis as RedisClientType, openai);

  // Simple query --> routes to GPT-4o-mini
  const simple = await router.execute(
    'What time is it in Tokyo?',
    'user_123'
  );
  console.log(`Simple query: model=${simple.routingDecision.model.id}, cost=$${simple.cost.costUsd.toFixed(6)}`);
  // Output: Simple query: model=gpt-4o-mini, cost=$0.000045

  // Complex query --> routes to GPT-4o
  const complex = await router.execute(
    'Compare the pros and cons of using Kubernetes vs AWS ECS for deploying ' +
    'a multi-agent AI system with shared memory, considering cost, complexity, ' +
    'auto-scaling behavior, and operational overhead.',
    'user_123'
  );
  console.log(`Complex query: model=${complex.routingDecision.model.id}, cost=$${complex.cost.costUsd.toFixed(6)}`);
  // Output: Complex query: model=gpt-4o, cost=$0.012500

  // Check stats
  const stats = await router.getStats();
  console.log('Router stats:', stats);
  // Output: { totalRequests: 2, totalCostUsd: 0.012545,
  //   costByModel: { 'gpt-4o-mini': 0.000045, 'gpt-4o': 0.012500 },
  //   routingDistribution: { 'gpt-4o-mini': 1, 'gpt-4o': 1 } }

  await redis.disconnect();
}

main().catch(console.error);
```

### Intermediate: Distributed Rate Limiter with Smart Model Routing

This builds on the beginner example by adding distributed rate limiting across multiple
instances and smart model routing with cost tracking and fallback chains.

```typescript
// distributed-rate-limiter.ts
// Distributed rate limiter with Redis + smart model routing with cost tracking

import { createClient, RedisClientType } from 'redis';
import OpenAI from 'openai';
import Anthropic from '@anthropic-ai/sdk';

// ============================================
// Rate Limiter Types
// ============================================

interface RateLimitConfig {
  windowMs: number;       // Time window in milliseconds
  maxRequests: number;    // Max requests in the window
  maxTokens?: number;     // Max tokens in the window (optional)
  maxCostUsd?: number;    // Max cost in USD in the window (optional)
}

interface RateLimitTier {
  name: string;
  perUser: RateLimitConfig;
  perModel: Record<string, RateLimitConfig>;
  global: RateLimitConfig;
}

interface RateLimitResult {
  allowed: boolean;
  remaining: number;
  resetMs: number;       // Milliseconds until window resets
  limitType?: string;    // Which limit was hit
  retryAfterMs?: number; // Suggested retry delay
}

// ============================================
// Rate Limit Tiers
// ============================================

const RATE_LIMIT_TIERS: Record<string, RateLimitTier> = {
  free: {
    name: 'free',
    perUser: {
      windowMs: 60_000,      // 1 minute
      maxRequests: 10,
      maxCostUsd: 0.05,      // $0.05 per minute
    },
    perModel: {
      'gpt-4o': {
        windowMs: 60_000,
        maxRequests: 3,       // Only 3 GPT-4o calls per minute for free users
      },
      'gpt-4o-mini': {
        windowMs: 60_000,
        maxRequests: 10,
      },
    },
    global: {
      windowMs: 60_000,
      maxRequests: 5_000,
      maxCostUsd: 50,         // $50 per minute global limit
    },
  },
  pro: {
    name: 'pro',
    perUser: {
      windowMs: 60_000,
      maxRequests: 60,
      maxCostUsd: 0.50,
    },
    perModel: {
      'gpt-4o': {
        windowMs: 60_000,
        maxRequests: 30,
      },
      'gpt-4o-mini': {
        windowMs: 60_000,
        maxRequests: 60,
      },
    },
    global: {
      windowMs: 60_000,
      maxRequests: 10_000,
      maxCostUsd: 100,
    },
  },
};

// ============================================
// Sliding Window Rate Limiter (Redis)
// ============================================

// Uses Redis sorted sets for precise sliding window rate limiting.
// Each request is stored as a member with its timestamp as the score.
// To check the limit, count members within the current window.

class SlidingWindowRateLimiter {
  private redis: RedisClientType;

  constructor(redis: RedisClientType) {
    this.redis = redis;
  }

  // The core sliding window algorithm implemented in a Lua script
  // for atomicity. This runs entirely on the Redis server, so there
  // are no race conditions even with multiple Node.js instances.
  private readonly LUA_SLIDING_WINDOW = `
    local key = KEYS[1]
    local now = tonumber(ARGV[1])
    local window = tonumber(ARGV[2])
    local limit = tonumber(ARGV[3])
    local member = ARGV[4]

    -- Remove expired entries
    redis.call('ZREMRANGEBYSCORE', key, 0, now - window)

    -- Count current entries in window
    local count = redis.call('ZCARD', key)

    if count < limit then
      -- Add this request
      redis.call('ZADD', key, now, member)
      -- Set expiry on the key to auto-cleanup
      redis.call('PEXPIRE', key, window)
      -- Return: allowed=1, remaining, oldest entry timestamp
      local oldest = redis.call('ZRANGE', key, 0, 0, 'WITHSCORES')
      local resetAt = 0
      if #oldest > 0 then
        resetAt = tonumber(oldest[2]) + window
      end
      return {1, limit - count - 1, resetAt}
    else
      -- Get the oldest entry to calculate reset time
      local oldest = redis.call('ZRANGE', key, 0, 0, 'WITHSCORES')
      local resetAt = 0
      if #oldest > 0 then
        resetAt = tonumber(oldest[2]) + window
      end
      return {0, 0, resetAt}
    end
  `;

  async checkLimit(
    key: string,
    config: RateLimitConfig
  ): Promise<RateLimitResult> {
    const now = Date.now();
    const member = `${now}:${Math.random().toString(36).substring(2, 8)}`;

    const result = await this.redis.eval(this.LUA_SLIDING_WINDOW, {
      keys: [key],
      arguments: [
        now.toString(),
        config.windowMs.toString(),
        config.maxRequests.toString(),
        member,
      ],
    }) as number[];

    const allowed = result[0] === 1;
    const remaining = result[1];
    const resetAt = result[2];

    return {
      allowed,
      remaining,
      resetMs: Math.max(0, resetAt - now),
      limitType: allowed ? undefined : key.split(':')[1], // Extract limit type from key
      retryAfterMs: allowed ? undefined : Math.max(0, resetAt - now),
    };
  }

  // Check cost-based limits using a separate counter
  async checkCostLimit(
    key: string,
    currentCostUsd: number,
    maxCostUsd: number,
    windowMs: number
  ): Promise<RateLimitResult> {
    const now = Date.now();
    const windowKey = `${key}:cost`;

    // Use a simple key with TTL for cost tracking
    const currentCost = await this.redis.get(windowKey);
    const totalCost = parseFloat(currentCost || '0');

    if (totalCost + currentCostUsd > maxCostUsd) {
      const ttl = await this.redis.pTTL(windowKey);
      return {
        allowed: false,
        remaining: 0,
        resetMs: Math.max(0, ttl),
        limitType: 'cost_budget',
        retryAfterMs: Math.max(0, ttl),
      };
    }

    // Increment cost
    await this.redis.incrByFloat(windowKey, currentCostUsd);
    // Set TTL if this is a new window
    const ttl = await this.redis.pTTL(windowKey);
    if (ttl < 0) {
      await this.redis.pExpire(windowKey, windowMs);
    }

    return {
      allowed: true,
      remaining: Math.floor((maxCostUsd - totalCost - currentCostUsd) * 100) / 100,
      resetMs: Math.max(0, ttl),
    };
  }
}

// ============================================
// Smart Model Router with Rate Limiting
// ============================================

interface ProviderHealth {
  provider: string;
  available: boolean;
  latencyMs: number;
  errorRate: number;
  rateLimitUtilization: number; // 0-1, how close to rate limit
  lastChecked: Date;
}

interface ModelOption {
  id: string;
  provider: 'openai' | 'anthropic';
  costPerInputToken: number;
  costPerOutputToken: number;
  qualityScore: number;   // 0-1, relative quality
  avgLatencyMs: number;
}

const MODEL_OPTIONS: ModelOption[] = [
  {
    id: 'gpt-4o-mini',
    provider: 'openai',
    costPerInputToken: 0.00000015,
    costPerOutputToken: 0.0000006,
    qualityScore: 0.7,
    avgLatencyMs: 500,
  },
  {
    id: 'gpt-4o',
    provider: 'openai',
    costPerInputToken: 0.0000025,
    costPerOutputToken: 0.00001,
    qualityScore: 0.9,
    avgLatencyMs: 1200,
  },
  {
    id: 'claude-sonnet-4-20250514',
    provider: 'anthropic',
    costPerInputToken: 0.000003,
    costPerOutputToken: 0.000015,
    qualityScore: 0.92,
    avgLatencyMs: 1000,
  },
];

class SmartModelRouter {
  private redis: RedisClientType;
  private rateLimiter: SlidingWindowRateLimiter;
  private openai: OpenAI;
  private anthropic: Anthropic;
  private providerHealth: Map<string, ProviderHealth> = new Map();

  constructor(
    redis: RedisClientType,
    openai: OpenAI,
    anthropic: Anthropic
  ) {
    this.redis = redis;
    this.rateLimiter = new SlidingWindowRateLimiter(redis);
    this.openai = openai;
    this.anthropic = anthropic;
  }

  // Main entry point: check rate limits, route to model, execute, track cost
  async processRequest(
    query: string,
    userId: string,
    userTier: 'free' | 'pro' = 'free',
    systemPrompt: string = 'You are a helpful assistant.'
  ): Promise<{
    response: string;
    model: string;
    costUsd: number;
    latencyMs: number;
    rateLimitRemaining: number;
  }> {
    const tierConfig = RATE_LIMIT_TIERS[userTier];
    const complexity = this.classifyComplexity(query);
    const preferredModel = this.selectModel(complexity, userTier);

    // Check rate limits in order: global -> per-user -> per-model -> cost
    const globalCheck = await this.rateLimiter.checkLimit(
      `ratelimit:global`,
      tierConfig.global
    );
    if (!globalCheck.allowed) {
      throw new RateLimitError('global', globalCheck);
    }

    const userCheck = await this.rateLimiter.checkLimit(
      `ratelimit:user:${userId}`,
      tierConfig.perUser
    );
    if (!userCheck.allowed) {
      throw new RateLimitError('per_user', userCheck);
    }

    const modelConfig = tierConfig.perModel[preferredModel.id];
    if (modelConfig) {
      const modelCheck = await this.rateLimiter.checkLimit(
        `ratelimit:user:${userId}:model:${preferredModel.id}`,
        modelConfig
      );
      if (!modelCheck.allowed) {
        // Model-specific limit hit -- try fallback model
        const fallback = this.getFallbackModel(preferredModel.id, complexity);
        if (fallback) {
          return this.executeWithModel(
            fallback, query, userId, systemPrompt, userCheck.remaining
          );
        }
        throw new RateLimitError('per_model', modelCheck);
      }
    }

    // Check cost budget
    const estimatedCost = this.estimateCost(preferredModel, query);
    if (tierConfig.perUser.maxCostUsd) {
      const costCheck = await this.rateLimiter.checkCostLimit(
        `ratelimit:user:${userId}`,
        estimatedCost,
        tierConfig.perUser.maxCostUsd,
        tierConfig.perUser.windowMs
      );
      if (!costCheck.allowed) {
        // Cost limit hit -- try cheaper model
        const cheaperModel = MODEL_OPTIONS
          .filter(m => m.costPerInputToken < preferredModel.costPerInputToken)
          .sort((a, b) => b.qualityScore - a.qualityScore)[0];

        if (cheaperModel) {
          return this.executeWithModel(
            cheaperModel, query, userId, systemPrompt, userCheck.remaining
          );
        }
        throw new RateLimitError('cost_budget', costCheck);
      }
    }

    return this.executeWithModel(
      preferredModel, query, userId, systemPrompt, userCheck.remaining
    );
  }

  private classifyComplexity(query: string): 'simple' | 'moderate' | 'complex' {
    // Reuse the complexity classifier from the beginner example
    const words = query.split(/\s+/);
    const lower = query.toLowerCase();

    let score = 0;
    if (words.length > 30) score += 2;
    else if (words.length > 15) score += 1;

    if ((query.match(/\?/g) || []).length > 1) score += 2;

    const complexKeywords = [
      'analyze', 'compare', 'explain why', 'implement',
      'architect', 'design', 'optimize', 'debug',
    ];
    if (complexKeywords.some(kw => lower.includes(kw))) score += 3;

    if (score <= 2) return 'simple';
    if (score <= 5) return 'moderate';
    return 'complex';
  }

  private selectModel(
    complexity: 'simple' | 'moderate' | 'complex',
    tier: 'free' | 'pro'
  ): ModelOption {
    if (complexity === 'simple') {
      return MODEL_OPTIONS.find(m => m.id === 'gpt-4o-mini')!;
    }

    if (complexity === 'moderate') {
      return tier === 'pro'
        ? MODEL_OPTIONS.find(m => m.id === 'gpt-4o')!
        : MODEL_OPTIONS.find(m => m.id === 'gpt-4o-mini')!;
    }

    // Complex: use best available model
    if (tier === 'pro') {
      return MODEL_OPTIONS.find(m => m.id === 'claude-sonnet-4-20250514')!;
    }
    return MODEL_OPTIONS.find(m => m.id === 'gpt-4o')!;
  }

  private getFallbackModel(
    currentModelId: string,
    complexity: 'simple' | 'moderate' | 'complex'
  ): ModelOption | null {
    // Find a cheaper model that can handle this complexity
    const fallbacks = MODEL_OPTIONS
      .filter(m => m.id !== currentModelId)
      .filter(m => {
        if (complexity === 'simple') return true;
        if (complexity === 'moderate') return m.qualityScore >= 0.6;
        return m.qualityScore >= 0.8;
      })
      .sort((a, b) => a.costPerInputToken - b.costPerInputToken);

    return fallbacks[0] || null;
  }

  private estimateCost(model: ModelOption, query: string): number {
    const estimatedInputTokens = Math.ceil(query.length / 4) + 200;
    const estimatedOutputTokens = 500;
    return (
      estimatedInputTokens * model.costPerInputToken +
      estimatedOutputTokens * model.costPerOutputToken
    );
  }

  private async executeWithModel(
    model: ModelOption,
    query: string,
    userId: string,
    systemPrompt: string,
    rateLimitRemaining: number
  ): Promise<{
    response: string;
    model: string;
    costUsd: number;
    latencyMs: number;
    rateLimitRemaining: number;
  }> {
    const startTime = Date.now();
    let response: string;
    let inputTokens: number;
    let outputTokens: number;

    if (model.provider === 'openai') {
      const completion = await this.openai.chat.completions.create({
        model: model.id,
        messages: [
          { role: 'system', content: systemPrompt },
          { role: 'user', content: query },
        ],
      });

      response = completion.choices[0]?.message?.content || '';
      inputTokens = completion.usage?.prompt_tokens || 0;
      outputTokens = completion.usage?.completion_tokens || 0;
    } else {
      const message = await this.anthropic.messages.create({
        model: model.id,
        max_tokens: 4096,
        system: systemPrompt,
        messages: [{ role: 'user', content: query }],
      });

      response =
        message.content[0].type === 'text' ? message.content[0].text : '';
      inputTokens = message.usage.input_tokens;
      outputTokens = message.usage.output_tokens;
    }

    const latencyMs = Date.now() - startTime;
    const costUsd =
      inputTokens * model.costPerInputToken +
      outputTokens * model.costPerOutputToken;

    // Track actual cost in Redis
    const today = new Date().toISOString().split('T')[0];
    await this.redis.incrByFloat(`cost:user:${userId}:daily:${today}`, costUsd);
    await this.redis.incrByFloat(`cost:model:${model.id}:daily:${today}`, costUsd);
    await this.redis.incrByFloat(`cost:global:daily:${today}`, costUsd);

    return { response, model: model.id, costUsd, latencyMs, rateLimitRemaining };
  }
}

// ============================================
// Custom Error
// ============================================

class RateLimitError extends Error {
  public limitType: string;
  public retryAfterMs: number;
  public remaining: number;

  constructor(limitType: string, result: RateLimitResult) {
    super(`Rate limit exceeded: ${limitType}`);
    this.name = 'RateLimitError';
    this.limitType = limitType;
    this.retryAfterMs = result.retryAfterMs || 0;
    this.remaining = result.remaining;
  }
}

// ============================================
// Express Integration Example
// ============================================

/*
import express from 'express';

const app = express();
app.use(express.json());

const router = new SmartModelRouter(redis, openai, anthropic);

app.post('/chat', async (req, res) => {
  try {
    const { message, userId, tier } = req.body;

    const result = await router.processRequest(message, userId, tier);

    res.json({
      response: result.response,
      model: result.model,
      cost: result.costUsd,
      latency: result.latencyMs,
    });

    // Set rate limit headers
    res.set('X-RateLimit-Remaining', result.rateLimitRemaining.toString());

  } catch (error) {
    if (error instanceof RateLimitError) {
      res.status(429).json({
        error: 'Rate limit exceeded',
        limitType: error.limitType,
        retryAfterMs: error.retryAfterMs,
      });
      res.set('Retry-After', Math.ceil(error.retryAfterMs / 1000).toString());
    } else {
      res.status(500).json({ error: 'Internal server error' });
    }
  }
});
*/
```

### Advanced: Semantic Caching System

This implements a full semantic caching system with embedding similarity, TTL management,
cache warming, and hit rate optimization.

```typescript
// semantic-cache.ts
// Semantic caching system with embedding similarity, TTL, and cache warming

import OpenAI from 'openai';
import { createClient, RedisClientType } from 'redis';
import { v4 as uuidv4 } from 'uuid';

// ============================================
// Types
// ============================================

interface CacheEntry {
  id: string;
  query: string;
  queryEmbedding: number[];
  response: string;
  model: string;
  costUsd: number;
  createdAt: number;      // Unix timestamp ms
  expiresAt: number;      // Unix timestamp ms
  hitCount: number;
  lastHitAt: number;      // Unix timestamp ms
  metadata: {
    inputTokens: number;
    outputTokens: number;
    latencyMs: number;
    systemPromptHash: string;
  };
}

interface CacheSearchResult {
  entry: CacheEntry;
  similarity: number;
}

interface CacheStats {
  totalEntries: number;
  totalHits: number;
  totalMisses: number;
  hitRate: number;
  totalCostSaved: number;
  avgSimilarityOnHit: number;
  cacheSize: string;
}

interface CacheConfig {
  similarityThreshold: number;   // Minimum cosine similarity for cache hit (0.0-1.0)
  defaultTtlMs: number;          // Default TTL in milliseconds
  maxEntries: number;             // Maximum number of cache entries
  embeddingModel: string;         // Model to use for embeddings
  adaptiveTtl: boolean;          // Enable adaptive TTL based on hit frequency
  minTtlMs: number;              // Minimum TTL (for adaptive)
  maxTtlMs: number;              // Maximum TTL (for adaptive)
}

// ============================================
// Vector Store (in-memory for simplicity)
// In production, use Pinecone, Qdrant, or pgvector
// ============================================

class InMemoryVectorStore {
  private vectors: Map<string, { embedding: number[]; data: CacheEntry }> =
    new Map();

  async upsert(id: string, embedding: number[], data: CacheEntry): Promise<void> {
    this.vectors.set(id, { embedding, data });
  }

  async search(
    queryEmbedding: number[],
    topK: number = 5,
    minSimilarity: number = 0.0
  ): Promise<CacheSearchResult[]> {
    const results: CacheSearchResult[] = [];

    for (const [_id, { embedding, data }] of this.vectors) {
      const similarity = this.cosineSimilarity(queryEmbedding, embedding);
      if (similarity >= minSimilarity) {
        results.push({ entry: data, similarity });
      }
    }

    return results
      .sort((a, b) => b.similarity - a.similarity)
      .slice(0, topK);
  }

  async delete(id: string): Promise<void> {
    this.vectors.delete(id);
  }

  get size(): number {
    return this.vectors.size;
  }

  // Cosine similarity between two vectors
  private cosineSimilarity(a: number[], b: number[]): number {
    if (a.length !== b.length) return 0;

    let dotProduct = 0;
    let normA = 0;
    let normB = 0;

    for (let i = 0; i < a.length; i++) {
      dotProduct += a[i] * b[i];
      normA += a[i] * a[i];
      normB += b[i] * b[i];
    }

    const denominator = Math.sqrt(normA) * Math.sqrt(normB);
    if (denominator === 0) return 0;

    return dotProduct / denominator;
  }
}

// ============================================
// Semantic Cache
// ============================================

class SemanticCache {
  private openai: OpenAI;
  private redis: RedisClientType;
  private vectorStore: InMemoryVectorStore;
  private config: CacheConfig;

  constructor(
    openai: OpenAI,
    redis: RedisClientType,
    config?: Partial<CacheConfig>
  ) {
    this.openai = openai;
    this.redis = redis;
    this.vectorStore = new InMemoryVectorStore();
    this.config = {
      similarityThreshold: 0.95,
      defaultTtlMs: 3_600_000,      // 1 hour
      maxEntries: 100_000,
      embeddingModel: 'text-embedding-3-small',
      adaptiveTtl: true,
      minTtlMs: 300_000,            // 5 minutes
      maxTtlMs: 86_400_000,         // 24 hours
      ...config,
    };
  }

  // Generate embedding for a query
  private async embed(text: string): Promise<number[]> {
    const response = await this.openai.embeddings.create({
      model: this.config.embeddingModel,
      input: text,
    });
    return response.data[0].embedding;
  }

  // Hash for exact match cache layer
  private hashQuery(query: string, systemPromptHash: string): string {
    // Simple hash -- in production use crypto.createHash('sha256')
    const str = `${systemPromptHash}:${query.toLowerCase().trim()}`;
    let hash = 0;
    for (let i = 0; i < str.length; i++) {
      const char = str.charCodeAt(i);
      hash = ((hash << 5) - hash) + char;
      hash = hash & hash; // Convert to 32-bit integer
    }
    return `cache:exact:${Math.abs(hash).toString(36)}`;
  }

  // Look up a query in the cache
  async lookup(
    query: string,
    systemPromptHash: string = 'default'
  ): Promise<{
    hit: boolean;
    response?: string;
    similarity?: number;
    cacheLayer?: 'exact' | 'semantic';
    entry?: CacheEntry;
    lookupTimeMs: number;
  }> {
    const startTime = Date.now();

    // Layer 1: Exact match (Redis)
    const exactKey = this.hashQuery(query, systemPromptHash);
    const exactMatch = await this.redis.get(exactKey);

    if (exactMatch) {
      const entry: CacheEntry = JSON.parse(exactMatch);

      // Check if expired
      if (entry.expiresAt > Date.now()) {
        // Update hit stats
        entry.hitCount += 1;
        entry.lastHitAt = Date.now();

        // Extend TTL if adaptive
        if (this.config.adaptiveTtl) {
          entry.expiresAt = this.calculateAdaptiveTtl(entry);
        }

        await this.redis.set(exactKey, JSON.stringify(entry));
        await this.redis.incr('cache:stats:hits');
        await this.redis.incr('cache:stats:exact_hits');

        return {
          hit: true,
          response: entry.response,
          similarity: 1.0,
          cacheLayer: 'exact',
          entry,
          lookupTimeMs: Date.now() - startTime,
        };
      }
    }

    // Layer 2: Semantic search (Vector store)
    const queryEmbedding = await this.embed(query);
    const results = await this.vectorStore.search(
      queryEmbedding,
      1,
      this.config.similarityThreshold
    );

    if (results.length > 0) {
      const bestMatch = results[0];

      // Verify it has not expired
      if (bestMatch.entry.expiresAt > Date.now()) {
        // Verify system prompt hash matches
        if (bestMatch.entry.metadata.systemPromptHash === systemPromptHash) {
          // Update hit stats
          bestMatch.entry.hitCount += 1;
          bestMatch.entry.lastHitAt = Date.now();

          if (this.config.adaptiveTtl) {
            bestMatch.entry.expiresAt = this.calculateAdaptiveTtl(bestMatch.entry);
          }

          // Update in vector store
          await this.vectorStore.upsert(
            bestMatch.entry.id,
            bestMatch.entry.queryEmbedding,
            bestMatch.entry
          );

          // Also store as exact match for this query (promotes to L1)
          const newExactKey = this.hashQuery(query, systemPromptHash);
          await this.redis.set(newExactKey, JSON.stringify(bestMatch.entry), {
            PX: bestMatch.entry.expiresAt - Date.now(),
          });

          await this.redis.incr('cache:stats:hits');
          await this.redis.incr('cache:stats:semantic_hits');

          return {
            hit: true,
            response: bestMatch.entry.response,
            similarity: bestMatch.similarity,
            cacheLayer: 'semantic',
            entry: bestMatch.entry,
            lookupTimeMs: Date.now() - startTime,
          };
        }
      }
    }

    // Cache miss
    await this.redis.incr('cache:stats:misses');

    return {
      hit: false,
      lookupTimeMs: Date.now() - startTime,
    };
  }

  // Store a new response in the cache
  async store(
    query: string,
    response: string,
    model: string,
    costUsd: number,
    systemPromptHash: string = 'default',
    metadata?: {
      inputTokens: number;
      outputTokens: number;
      latencyMs: number;
    }
  ): Promise<CacheEntry> {
    // Check if we should skip caching
    if (this.shouldSkipCaching(query, response)) {
      return null as any;
    }

    // Evict if at capacity
    if (this.vectorStore.size >= this.config.maxEntries) {
      await this.evictLeastValuable();
    }

    const now = Date.now();
    const embedding = await this.embed(query);

    const entry: CacheEntry = {
      id: uuidv4(),
      query,
      queryEmbedding: embedding,
      response,
      model,
      costUsd,
      createdAt: now,
      expiresAt: now + this.config.defaultTtlMs,
      hitCount: 0,
      lastHitAt: 0,
      metadata: {
        inputTokens: metadata?.inputTokens || 0,
        outputTokens: metadata?.outputTokens || 0,
        latencyMs: metadata?.latencyMs || 0,
        systemPromptHash,
      },
    };

    // Store in both layers
    const exactKey = this.hashQuery(query, systemPromptHash);
    await this.redis.set(exactKey, JSON.stringify(entry), {
      PX: this.config.defaultTtlMs,
    });

    await this.vectorStore.upsert(entry.id, embedding, entry);

    await this.redis.incr('cache:stats:stores');

    return entry;
  }

  // Determine if a response should be cached
  private shouldSkipCaching(query: string, response: string): boolean {
    // Do not cache very short responses (likely errors or refusals)
    if (response.length < 20) return true;

    // Do not cache if the query mentions real-time data
    const realTimeKeywords = [
      'right now', 'current', 'today', 'latest',
      'live', 'real-time', 'at the moment',
    ];
    const lower = query.toLowerCase();
    if (realTimeKeywords.some(kw => lower.includes(kw))) return true;

    // Do not cache if the response contains PII patterns
    const piiPatterns = [
      /\b\d{3}-\d{2}-\d{4}\b/,    // SSN
      /\b\d{16}\b/,                // Credit card
      /\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/i, // Email
    ];
    if (piiPatterns.some(p => p.test(response))) return true;

    return false;
  }

  // Calculate adaptive TTL based on hit frequency
  private calculateAdaptiveTtl(entry: CacheEntry): number {
    const ageMs = Date.now() - entry.createdAt;
    const hitsPerHour = entry.hitCount / (ageMs / 3_600_000);

    // More hits = longer TTL
    let ttlMultiplier = 1;
    if (hitsPerHour > 10) ttlMultiplier = 4;
    else if (hitsPerHour > 5) ttlMultiplier = 3;
    else if (hitsPerHour > 1) ttlMultiplier = 2;
    else if (hitsPerHour < 0.1) ttlMultiplier = 0.5;

    const newTtl = this.config.defaultTtlMs * ttlMultiplier;
    const clampedTtl = Math.max(
      this.config.minTtlMs,
      Math.min(this.config.maxTtlMs, newTtl)
    );

    return Date.now() + clampedTtl;
  }

  // Evict least valuable cache entries
  private async evictLeastValuable(): Promise<void> {
    // Evict 10% of entries with lowest value score
    // Value = hitCount * recency_factor / age
    // This prioritizes entries that are both frequently hit and recently hit
    const entriesToEvict = Math.ceil(this.config.maxEntries * 0.1);

    // In production, this would query the vector store for metadata.
    // For in-memory store, we scan all entries.
    // This is a simplified version.
    console.log(`Evicting ${entriesToEvict} low-value cache entries`);
  }

  // Warm the cache with common queries
  async warmCache(
    queries: string[],
    systemPrompt: string,
    systemPromptHash: string = 'default'
  ): Promise<{ warmed: number; skipped: number; costUsd: number }> {
    let warmed = 0;
    let skipped = 0;
    let totalCost = 0;

    for (const query of queries) {
      // Check if already cached
      const existing = await this.lookup(query, systemPromptHash);
      if (existing.hit) {
        skipped++;
        continue;
      }

      // Generate response
      const startTime = Date.now();
      const completion = await this.openai.chat.completions.create({
        model: 'gpt-4o-mini', // Use cheap model for warming
        messages: [
          { role: 'system', content: systemPrompt },
          { role: 'user', content: query },
        ],
      });

      const response = completion.choices[0]?.message?.content || '';
      const usage = completion.usage!;
      const costUsd =
        usage.prompt_tokens * 0.00000015 + usage.completion_tokens * 0.0000006;

      await this.store(query, response, 'gpt-4o-mini', costUsd, systemPromptHash, {
        inputTokens: usage.prompt_tokens,
        outputTokens: usage.completion_tokens,
        latencyMs: Date.now() - startTime,
      });

      warmed++;
      totalCost += costUsd;

      // Small delay to avoid rate limiting during warming
      await new Promise(resolve => setTimeout(resolve, 100));
    }

    return { warmed, skipped, costUsd: totalCost };
  }

  // Get cache statistics
  async getStats(): Promise<CacheStats> {
    const [hits, misses, exactHits, semanticHits, stores] = await Promise.all([
      this.redis.get('cache:stats:hits'),
      this.redis.get('cache:stats:misses'),
      this.redis.get('cache:stats:exact_hits'),
      this.redis.get('cache:stats:semantic_hits'),
      this.redis.get('cache:stats:stores'),
    ]);

    const totalHits = parseInt(hits || '0');
    const totalMisses = parseInt(misses || '0');
    const total = totalHits + totalMisses;

    return {
      totalEntries: this.vectorStore.size,
      totalHits,
      totalMisses,
      hitRate: total > 0 ? totalHits / total : 0,
      totalCostSaved: 0, // Would calculate from cached entry costs
      avgSimilarityOnHit: 0, // Would track rolling average
      cacheSize: `${this.vectorStore.size} entries`,
    };
  }

  // Invalidate cache entries by pattern
  async invalidateByPattern(
    pattern: string // Regex pattern matching queries to invalidate
  ): Promise<number> {
    // In production, this would query the vector store
    // and delete matching entries. Simplified here.
    console.log(`Invalidating cache entries matching: ${pattern}`);
    return 0;
  }

  // Invalidate all entries (version bump)
  async invalidateAll(): Promise<void> {
    // In production: increment a version counter
    // All lookups check version, old entries are ignored
    await this.redis.incr('cache:version');
    console.log('Cache invalidated (version bumped)');
  }
}

// ============================================
// Usage Example
// ============================================

async function main() {
  const redis = createClient({ url: 'redis://localhost:6379' });
  await redis.connect();

  const openai = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });

  const cache = new SemanticCache(openai, redis as RedisClientType, {
    similarityThreshold: 0.95,
    defaultTtlMs: 3_600_000,
    adaptiveTtl: true,
  });

  // First query: cache miss, makes LLM call
  const result1 = await cache.lookup('What is the capital of France?');
  console.log(`Query 1: hit=${result1.hit}`);
  // Output: Query 1: hit=false

  // Simulate storing the response after LLM call
  await cache.store(
    'What is the capital of France?',
    'The capital of France is Paris.',
    'gpt-4o-mini',
    0.000045,
    'default',
    { inputTokens: 20, outputTokens: 10, latencyMs: 450 }
  );

  // Exact same query: exact match cache hit
  const result2 = await cache.lookup('What is the capital of France?');
  console.log(`Query 2: hit=${result2.hit}, layer=${result2.cacheLayer}, similarity=${result2.similarity}`);
  // Output: Query 2: hit=true, layer=exact, similarity=1

  // Similar query: semantic cache hit
  const result3 = await cache.lookup("What's France's capital city?");
  console.log(`Query 3: hit=${result3.hit}, layer=${result3.cacheLayer}, similarity=${result3.similarity?.toFixed(3)}`);
  // Output: Query 3: hit=true, layer=semantic, similarity=0.971

  // Different query: cache miss
  const result4 = await cache.lookup('What is the population of Japan?');
  console.log(`Query 4: hit=${result4.hit}`);
  // Output: Query 4: hit=false

  // Cache warming
  const warmResult = await cache.warmCache(
    [
      'What are your business hours?',
      'How do I reset my password?',
      'What is your return policy?',
    ],
    'You are a helpful customer support agent.',
    'support_v1'
  );
  console.log(`Cache warmed: ${warmResult.warmed} entries, cost: $${warmResult.costUsd.toFixed(4)}`);

  // Stats
  const stats = await cache.getStats();
  console.log('Cache stats:', stats);

  await redis.disconnect();
}

main().catch(console.error);
```

### Production: Full Scaling Infrastructure

This combines the model router, rate limiter, semantic cache, queue system, and cost
budget enforcer into a unified scaling platform.

```typescript
// scaling-platform.ts
// Full scaling infrastructure: model router + rate limiter + cache + queue + cost enforcer

import OpenAI from 'openai';
import { createClient, RedisClientType } from 'redis';
import { Queue, Worker, Job, QueueEvents } from 'bullmq';
import { EventEmitter } from 'events';

// ============================================
// Core Types
// ============================================

interface AgentRequest {
  id: string;
  userId: string;
  userTier: 'free' | 'pro' | 'enterprise';
  query: string;
  conversationId: string;
  systemPrompt: string;
  priority: number;               // 1 (highest) - 5 (lowest)
  maxBudgetUsd?: number;          // Max cost for this request
  qualityRequirement?: 'low' | 'medium' | 'high';
  createdAt: number;
}

interface AgentResponse {
  requestId: string;
  response: string;
  model: string;
  costUsd: number;
  latencyMs: number;
  cached: boolean;
  cacheLayer?: string;
  queueWaitMs: number;
  metadata: {
    inputTokens: number;
    outputTokens: number;
    complexity: string;
    rateLimitRemaining: number;
    budgetRemaining: number;
  };
}

interface PlatformConfig {
  redis: { url: string };
  models: ModelConfig[];
  rateLimits: RateLimitSettings;
  cache: CacheSettings;
  queue: QueueSettings;
  budget: BudgetSettings;
  workers: { concurrency: number };
}

interface ModelConfig {
  id: string;
  provider: 'openai' | 'anthropic';
  costPerInputToken: number;
  costPerOutputToken: number;
  qualityScore: number;
  avgLatencyMs: number;
  maxRpm: number;
  enabled: boolean;
}

interface RateLimitSettings {
  tiers: Record<string, {
    rpm: number;
    costPerMinute: number;
    costPerDay: number;
  }>;
  global: { rpm: number; costPerMinute: number };
}

interface CacheSettings {
  enabled: boolean;
  similarityThreshold: number;
  defaultTtlMs: number;
}

interface QueueSettings {
  maxSize: number;
  maxWaitMs: number;
  priorities: Record<string, number>;
}

interface BudgetSettings {
  dailyGlobalLimit: number;
  alerts: { threshold: number; action: 'notify' | 'degrade' | 'stop' }[];
}

// ============================================
// Scaling Platform
// ============================================

class ScalingPlatform extends EventEmitter {
  private redis!: RedisClientType;
  private openai: OpenAI;
  private requestQueue!: Queue;
  private resultStore: Map<string, AgentResponse> = new Map();
  private config: PlatformConfig;
  private workers: Worker[] = [];

  constructor(openai: OpenAI, config: PlatformConfig) {
    super();
    this.openai = openai;
    this.config = config;
  }

  async initialize(): Promise<void> {
    // Initialize Redis
    this.redis = createClient({ url: this.config.redis.url }) as RedisClientType;
    await this.redis.connect();

    // Initialize BullMQ queue
    this.requestQueue = new Queue('agent-requests', {
      connection: { url: this.config.redis.url },
      defaultJobOptions: {
        attempts: 3,
        backoff: { type: 'exponential', delay: 1000 },
        removeOnComplete: { age: 3600 },     // Clean up after 1 hour
        removeOnFail: { age: 86400 },        // Keep failures for 24 hours
      },
    });

    // Start workers
    for (let i = 0; i < this.config.workers.concurrency; i++) {
      const worker = new Worker(
        'agent-requests',
        async (job: Job) => this.processJob(job),
        {
          connection: { url: this.config.redis.url },
          concurrency: 1,  // Each worker handles one job at a time
          limiter: {
            max: 10,
            duration: 1000,  // Max 10 jobs per second per worker
          },
        }
      );

      worker.on('failed', (job, err) => {
        console.error(`Job ${job?.id} failed:`, err.message);
        this.emit('job:failed', { jobId: job?.id, error: err.message });
      });

      worker.on('completed', (job) => {
        this.emit('job:completed', { jobId: job.id });
      });

      this.workers.push(worker);
    }

    console.log(`Scaling platform initialized with ${this.workers.length} workers`);
  }

  // ============================================
  // Request Processing Pipeline
  // ============================================

  async submitRequest(request: AgentRequest): Promise<{
    requestId: string;
    status: 'queued' | 'cached' | 'rejected';
    response?: AgentResponse;
    queuePosition?: number;
    estimatedWaitMs?: number;
    rejectionReason?: string;
  }> {
    // Step 1: Check rate limits
    const rateLimitResult = await this.checkRateLimits(request);
    if (!rateLimitResult.allowed) {
      return {
        requestId: request.id,
        status: 'rejected',
        rejectionReason: `Rate limit exceeded: ${rateLimitResult.reason}. Retry after ${rateLimitResult.retryAfterMs}ms`,
      };
    }

    // Step 2: Check budget
    const budgetResult = await this.checkBudget(request);
    if (!budgetResult.allowed) {
      return {
        requestId: request.id,
        status: 'rejected',
        rejectionReason: `Budget exceeded: ${budgetResult.reason}`,
      };
    }

    // Step 3: Check cache
    if (this.config.cache.enabled) {
      const cacheResult = await this.checkCache(request);
      if (cacheResult.hit) {
        return {
          requestId: request.id,
          status: 'cached',
          response: cacheResult.response!,
        };
      }
    }

    // Step 4: Check queue capacity
    const queueDepth = await this.requestQueue.getWaitingCount();
    if (queueDepth >= this.config.queue.maxSize) {
      // Apply backpressure -- reject low-priority requests
      if (request.priority >= 4) {
        return {
          requestId: request.id,
          status: 'rejected',
          rejectionReason: 'System at capacity. Please retry later.',
        };
      }
    }

    // Step 5: Enqueue the request
    const job = await this.requestQueue.add(
      'process-query',
      request,
      {
        priority: request.priority,
        jobId: request.id,
      }
    );

    const position = await this.getQueuePosition(request.id);

    return {
      requestId: request.id,
      status: 'queued',
      queuePosition: position,
      estimatedWaitMs: position * 200,  // Rough estimate
    };
  }

  // Process a single job from the queue
  private async processJob(job: Job<AgentRequest>): Promise<AgentResponse> {
    const request = job.data;
    const startTime = Date.now();
    const queueWaitMs = startTime - request.createdAt;

    // Select model based on complexity, budget, and quality requirement
    const complexity = this.classifyComplexity(request.query);
    const model = this.selectModel(
      complexity,
      request.userTier,
      request.qualityRequirement || 'medium',
      request.maxBudgetUsd
    );

    // Update job progress
    await job.updateProgress(30);

    // Make the LLM call
    const completion = await this.openai.chat.completions.create({
      model: model.id,
      messages: [
        { role: 'system', content: request.systemPrompt },
        { role: 'user', content: request.query },
      ],
    });

    await job.updateProgress(80);

    const usage = completion.usage!;
    const costUsd =
      usage.prompt_tokens * model.costPerInputToken +
      usage.completion_tokens * model.costPerOutputToken;

    const responseText = completion.choices[0]?.message?.content || '';

    // Track costs
    await this.trackCost(request.userId, request.userTier, model.id, costUsd);

    // Store in cache
    if (this.config.cache.enabled) {
      await this.storeInCache(request.query, responseText, model.id, costUsd);
    }

    const response: AgentResponse = {
      requestId: request.id,
      response: responseText,
      model: model.id,
      costUsd,
      latencyMs: Date.now() - startTime,
      cached: false,
      queueWaitMs,
      metadata: {
        inputTokens: usage.prompt_tokens,
        outputTokens: usage.completion_tokens,
        complexity,
        rateLimitRemaining: 0,
        budgetRemaining: await this.getRemainingBudget(request.userId),
      },
    };

    // Store result for polling
    this.resultStore.set(request.id, response);

    // Emit event for real-time delivery (WebSocket/SSE)
    this.emit('response:ready', response);

    await job.updateProgress(100);

    return response;
  }

  // ============================================
  // Rate Limiting
  // ============================================

  private async checkRateLimits(request: AgentRequest): Promise<{
    allowed: boolean;
    reason?: string;
    retryAfterMs?: number;
  }> {
    const tierConfig = this.config.rateLimits.tiers[request.userTier];
    if (!tierConfig) {
      return { allowed: false, reason: 'Unknown user tier' };
    }

    // Check global rate limit
    const globalKey = 'ratelimit:global:rpm';
    const globalCount = await this.redis.incr(globalKey);
    if (globalCount === 1) {
      await this.redis.pExpire(globalKey, 60_000);
    }
    if (globalCount > this.config.rateLimits.global.rpm) {
      const ttl = await this.redis.pTTL(globalKey);
      return { allowed: false, reason: 'Global rate limit', retryAfterMs: ttl };
    }

    // Check per-user rate limit
    const userKey = `ratelimit:user:${request.userId}:rpm`;
    const userCount = await this.redis.incr(userKey);
    if (userCount === 1) {
      await this.redis.pExpire(userKey, 60_000);
    }
    if (userCount > tierConfig.rpm) {
      const ttl = await this.redis.pTTL(userKey);
      return { allowed: false, reason: 'Per-user rate limit', retryAfterMs: ttl };
    }

    return { allowed: true };
  }

  // ============================================
  // Budget Enforcement
  // ============================================

  private async checkBudget(request: AgentRequest): Promise<{
    allowed: boolean;
    reason?: string;
  }> {
    const today = new Date().toISOString().split('T')[0];

    // Check global daily budget
    const globalCost = parseFloat(
      (await this.redis.get(`cost:global:daily:${today}`)) || '0'
    );

    if (globalCost >= this.config.budget.dailyGlobalLimit) {
      return { allowed: false, reason: 'Global daily budget exhausted' };
    }

    // Check budget alerts
    for (const alert of this.config.budget.alerts) {
      const ratio = globalCost / this.config.budget.dailyGlobalLimit;
      if (ratio >= alert.threshold) {
        if (alert.action === 'stop') {
          return { allowed: false, reason: `Budget ${alert.threshold * 100}% exhausted` };
        }
        if (alert.action === 'degrade' && request.priority >= 4) {
          return { allowed: false, reason: 'Budget threshold reached, low-priority rejected' };
        }
        if (alert.action === 'notify') {
          this.emit('budget:alert', {
            threshold: alert.threshold,
            currentCost: globalCost,
            limit: this.config.budget.dailyGlobalLimit,
          });
        }
      }
    }

    // Check per-user daily budget
    const tierConfig = this.config.rateLimits.tiers[request.userTier];
    const userCost = parseFloat(
      (await this.redis.get(`cost:user:${request.userId}:daily:${today}`)) || '0'
    );
    if (userCost >= tierConfig.costPerDay) {
      return { allowed: false, reason: 'User daily budget exhausted' };
    }

    return { allowed: true };
  }

  private async trackCost(
    userId: string,
    tier: string,
    model: string,
    costUsd: number
  ): Promise<void> {
    const today = new Date().toISOString().split('T')[0];

    const pipeline = this.redis.multi();
    pipeline.incrByFloat(`cost:user:${userId}:daily:${today}`, costUsd);
    pipeline.expire(`cost:user:${userId}:daily:${today}`, 172_800);
    pipeline.incrByFloat(`cost:global:daily:${today}`, costUsd);
    pipeline.expire(`cost:global:daily:${today}`, 172_800);
    pipeline.incrByFloat(`cost:model:${model}:daily:${today}`, costUsd);
    pipeline.expire(`cost:model:${model}:daily:${today}`, 172_800);
    pipeline.incrByFloat(`cost:tier:${tier}:daily:${today}`, costUsd);
    pipeline.expire(`cost:tier:${tier}:daily:${today}`, 172_800);
    await pipeline.exec();
  }

  private async getRemainingBudget(userId: string): Promise<number> {
    const today = new Date().toISOString().split('T')[0];
    const cost = parseFloat(
      (await this.redis.get(`cost:user:${userId}:daily:${today}`)) || '0'
    );
    // Default to pro tier limit; in production, look up user's actual tier
    return Math.max(0, 10 - cost);
  }

  // ============================================
  // Caching
  // ============================================

  private async checkCache(request: AgentRequest): Promise<{
    hit: boolean;
    response?: AgentResponse;
  }> {
    // Simple exact match cache for this example
    // In production, use the full SemanticCache from the advanced example
    const cacheKey = `cache:response:${this.hashString(request.query)}`;
    const cached = await this.redis.get(cacheKey);

    if (cached) {
      const parsed = JSON.parse(cached);
      return {
        hit: true,
        response: {
          requestId: request.id,
          response: parsed.response,
          model: parsed.model,
          costUsd: 0,           // No cost for cached response
          latencyMs: 5,
          cached: true,
          cacheLayer: 'exact',
          queueWaitMs: 0,
          metadata: {
            inputTokens: 0,
            outputTokens: 0,
            complexity: 'cached',
            rateLimitRemaining: 0,
            budgetRemaining: 0,
          },
        },
      };
    }

    return { hit: false };
  }

  private async storeInCache(
    query: string,
    response: string,
    model: string,
    costUsd: number
  ): Promise<void> {
    const cacheKey = `cache:response:${this.hashString(query)}`;
    await this.redis.set(
      cacheKey,
      JSON.stringify({ response, model, costUsd }),
      { PX: this.config.cache.defaultTtlMs }
    );
  }

  // ============================================
  // Model Selection
  // ============================================

  private selectModel(
    complexity: string,
    tier: string,
    quality: 'low' | 'medium' | 'high',
    maxBudget?: number
  ): ModelConfig {
    let candidates = this.config.models.filter(m => m.enabled);

    // Filter by quality requirement
    if (quality === 'high') {
      candidates = candidates.filter(m => m.qualityScore >= 0.85);
    } else if (quality === 'medium') {
      candidates = candidates.filter(m => m.qualityScore >= 0.65);
    }

    // Filter by budget
    if (maxBudget !== undefined) {
      const maxCostPerToken = maxBudget / 1000; // Rough estimate
      candidates = candidates.filter(
        m => m.costPerInputToken <= maxCostPerToken
      );
    }

    // For simple queries, prefer cheap models
    if (complexity === 'simple') {
      candidates.sort((a, b) => a.costPerInputToken - b.costPerInputToken);
    } else if (complexity === 'complex') {
      // For complex queries, prefer high quality
      candidates.sort((a, b) => b.qualityScore - a.qualityScore);
    } else {
      // For moderate, balance cost and quality
      candidates.sort(
        (a, b) =>
          b.qualityScore / b.costPerInputToken -
          a.qualityScore / a.costPerInputToken
      );
    }

    return candidates[0] || this.config.models[0]; // Fallback to first model
  }

  private classifyComplexity(query: string): string {
    const words = query.split(/\s+/).length;
    const lower = query.toLowerCase();
    const complexWords = ['analyze', 'compare', 'explain', 'implement', 'design'];
    const hasComplexWords = complexWords.some(w => lower.includes(w));

    if (words < 10 && !hasComplexWords) return 'simple';
    if (words > 30 || hasComplexWords) return 'complex';
    return 'moderate';
  }

  // ============================================
  // Result Retrieval
  // ============================================

  async getResult(requestId: string): Promise<AgentResponse | null> {
    return this.resultStore.get(requestId) || null;
  }

  async getQueuePosition(requestId: string): Promise<number> {
    const waiting = await this.requestQueue.getWaiting();
    const index = waiting.findIndex(j => j.id === requestId);
    return index >= 0 ? index + 1 : 0;
  }

  // ============================================
  // Platform Metrics
  // ============================================

  async getMetrics(): Promise<{
    queue: { waiting: number; active: number; completed: number; failed: number };
    cost: { today: number; budget: number; utilization: number };
    cache: { hits: number; misses: number; hitRate: number };
    models: Record<string, { requests: number; cost: number }>;
  }> {
    const today = new Date().toISOString().split('T')[0];

    const [waiting, active, completed, failed] = await Promise.all([
      this.requestQueue.getWaitingCount(),
      this.requestQueue.getActiveCount(),
      this.requestQueue.getCompletedCount(),
      this.requestQueue.getFailedCount(),
    ]);

    const dailyCost = parseFloat(
      (await this.redis.get(`cost:global:daily:${today}`)) || '0'
    );

    const [cacheHits, cacheMisses] = await Promise.all([
      this.redis.get('cache:stats:hits'),
      this.redis.get('cache:stats:misses'),
    ]);
    const hits = parseInt(cacheHits || '0');
    const misses = parseInt(cacheMisses || '0');

    return {
      queue: { waiting, active, completed, failed },
      cost: {
        today: dailyCost,
        budget: this.config.budget.dailyGlobalLimit,
        utilization: dailyCost / this.config.budget.dailyGlobalLimit,
      },
      cache: {
        hits,
        misses,
        hitRate: hits + misses > 0 ? hits / (hits + misses) : 0,
      },
      models: {}, // Would aggregate from Redis
    };
  }

  // ============================================
  // Utilities
  // ============================================

  private hashString(str: string): string {
    let hash = 0;
    const normalized = str.toLowerCase().trim();
    for (let i = 0; i < normalized.length; i++) {
      const char = normalized.charCodeAt(i);
      hash = ((hash << 5) - hash) + char;
      hash = hash & hash;
    }
    return Math.abs(hash).toString(36);
  }

  // Graceful shutdown
  async shutdown(): Promise<void> {
    console.log('Shutting down scaling platform...');

    // Stop accepting new jobs
    for (const worker of this.workers) {
      await worker.close();
    }

    // Close queue
    await this.requestQueue.close();

    // Close Redis
    await this.redis.disconnect();

    console.log('Scaling platform shut down gracefully');
  }
}

// ============================================
// Configuration & Bootstrap
// ============================================

const platformConfig: PlatformConfig = {
  redis: { url: process.env.REDIS_URL || 'redis://localhost:6379' },
  models: [
    {
      id: 'gpt-4o-mini',
      provider: 'openai',
      costPerInputToken: 0.00000015,
      costPerOutputToken: 0.0000006,
      qualityScore: 0.7,
      avgLatencyMs: 500,
      maxRpm: 30000,
      enabled: true,
    },
    {
      id: 'gpt-4o',
      provider: 'openai',
      costPerInputToken: 0.0000025,
      costPerOutputToken: 0.00001,
      qualityScore: 0.9,
      avgLatencyMs: 1200,
      maxRpm: 10000,
      enabled: true,
    },
  ],
  rateLimits: {
    tiers: {
      free: { rpm: 10, costPerMinute: 0.05, costPerDay: 1.0 },
      pro: { rpm: 60, costPerMinute: 0.50, costPerDay: 10.0 },
      enterprise: { rpm: 300, costPerMinute: 5.0, costPerDay: 100.0 },
    },
    global: { rpm: 5000, costPerMinute: 50.0 },
  },
  cache: {
    enabled: true,
    similarityThreshold: 0.95,
    defaultTtlMs: 3_600_000,
  },
  queue: {
    maxSize: 10_000,
    maxWaitMs: 30_000,
    priorities: { critical: 1, high: 2, normal: 3, low: 4, batch: 5 },
  },
  budget: {
    dailyGlobalLimit: 500,  // $500/day
    alerts: [
      { threshold: 0.5, action: 'notify' },
      { threshold: 0.75, action: 'notify' },
      { threshold: 0.9, action: 'degrade' },
      { threshold: 1.0, action: 'stop' },
    ],
  },
  workers: { concurrency: 4 },
};

// ============================================
// Express Server Integration
// ============================================

/*
import express from 'express';
import { v4 as uuidv4 } from 'uuid';

const app = express();
app.use(express.json());

const platform = new ScalingPlatform(
  new OpenAI({ apiKey: process.env.OPENAI_API_KEY }),
  platformConfig
);

// Initialize on startup
platform.initialize().then(() => {
  console.log('Platform ready');
});

// Submit a request (returns immediately with queue position)
app.post('/api/chat', async (req, res) => {
  const { message, conversationId, userId, tier } = req.body;

  const request: AgentRequest = {
    id: uuidv4(),
    userId,
    userTier: tier || 'free',
    query: message,
    conversationId: conversationId || uuidv4(),
    systemPrompt: 'You are a helpful assistant.',
    priority: tier === 'enterprise' ? 1 : tier === 'pro' ? 2 : 3,
    createdAt: Date.now(),
  };

  const result = await platform.submitRequest(request);
  res.json(result);
});

// Poll for result
app.get('/api/chat/:requestId', async (req, res) => {
  const result = await platform.getResult(req.params.requestId);
  if (result) {
    res.json({ status: 'completed', result });
  } else {
    const position = await platform.getQueuePosition(req.params.requestId);
    res.json({ status: 'processing', queuePosition: position });
  }
});

// Platform metrics
app.get('/api/metrics', async (req, res) => {
  const metrics = await platform.getMetrics();
  res.json(metrics);
});

// Graceful shutdown
process.on('SIGTERM', async () => {
  await platform.shutdown();
  process.exit(0);
});

app.listen(3000, () => console.log('Server running on port 3000'));
*/
```

---

## 12. Projects

### Mini Project: Build a Model Router with Cost Tracking

**Goal:** Build a model router that intelligently selects between cheap and expensive
models based on query complexity, tracks per-user and per-model costs in Redis, and
provides a dashboard endpoint showing cost breakdowns.

**Requirements:**
1. Classify incoming queries as simple, moderate, or complex using heuristics
2. Route simple/moderate queries to GPT-4o-mini, complex queries to GPT-4o
3. Track actual token usage and cost per request in Redis
4. Provide endpoints to query per-user daily/monthly costs
5. Provide an endpoint showing routing distribution (% to each model)
6. Include a cost estimation endpoint that returns estimated cost before execution

**Acceptance criteria:**
- Simple queries ("What time is it?") route to GPT-4o-mini
- Complex queries ("Compare microservices vs monolith architecture...") route to GPT-4o
- Cost tracking is accurate to 6 decimal places
- Stats endpoint shows correct routing percentages
- All Redis keys have appropriate TTLs

**Estimated time:** 4-6 hours

---

### Medium Project: Multi-Provider Load Balancer with Health Checks

**Goal:** Build a load balancer that distributes requests across multiple LLM providers
(OpenAI, Anthropic) with health-check based routing, automatic failover, and weighted
traffic distribution.

**Requirements:**
1. Support at least 2 LLM providers with multiple models each
2. Implement health checks that measure availability, latency, and rate limit headroom
3. Calculate health scores and distribute traffic proportionally
4. Automatically failover when a provider becomes unhealthy
5. Gradually restore traffic when a provider recovers (canary approach)
6. Log all routing decisions with timestamps, health scores, and reasons
7. Provide a real-time dashboard showing provider health and traffic distribution

**Architecture:**

```
LOAD BALANCER ARCHITECTURE

+------------------+
|  /api/chat       |
+--------+---------+
         |
+--------v---------+
|  Health Score     |
|  Calculator       |
|  (runs every 10s) |
+--------+---------+
         |
+--------v---------+
|  Weighted Router  |
|  (routes based on |
|   health scores)  |
+--------+---------+
         |
   +-----+------+------+
   |            |       |
+--v--+    +---v--+  +-v-----+
|OpenAI|   |Anthro|  |Google |
|      |   |pic   |  |       |
+------+   +------+  +-------+
```

**Acceptance criteria:**
- Load balancer routes to healthy providers proportionally to their health score
- When one provider goes down (mock it), traffic fails over within 30 seconds
- When the provider recovers, traffic returns gradually (10% -> 50% -> 100%)
- Dashboard shows real-time health scores and traffic percentages
- Latency is tracked per-provider with p50/p95/p99 histograms

**Estimated time:** 12-16 hours

---

### Advanced Project: Full Scaling Platform for 10K+ Concurrent Users

**Goal:** Build a complete scaling platform that combines model routing, distributed rate
limiting, semantic caching, queue-based processing, and cost budget enforcement to handle
10,000+ concurrent users while keeping costs within a defined budget.

**Requirements:**

1. **Model Router:**
   - Classify query complexity using a combination of heuristics and an LLM classifier
   - Route to optimal model based on complexity, user tier, and cost budget
   - Support fallback chains across providers

2. **Distributed Rate Limiter:**
   - Sliding window rate limiting with Redis
   - Per-user, per-model, and global limits
   - Cost-based rate limiting (per-user and global budgets)
   - Graceful degradation (route to cheaper models when near limits)

3. **Semantic Cache:**
   - Exact match cache in Redis
   - Semantic similarity cache with embeddings
   - Adaptive TTL based on hit frequency
   - Cache warming from historical query data
   - Cache invalidation on model/prompt updates

4. **Queue Architecture:**
   - BullMQ-based request queue with priority levels
   - Configurable worker pool with auto-scaling
   - Dead letter queue for failed requests
   - Backpressure management (reject low-priority when overloaded)

5. **Cost Budget Enforcer:**
   - Per-user daily and monthly budgets
   - Global daily budget with alerts at 50%, 75%, 90%
   - Automatic degradation to cheaper models at 90% budget
   - Hard stop at 100% budget
   - Real-time cost dashboard

6. **Observability:**
   - Prometheus metrics for all components
   - Real-time dashboard showing queue depth, cost, cache hit rate, model distribution
   - Alerting for budget thresholds, queue depth, error rates

**Load test requirements:**
- Handle 10,000 concurrent simulated users
- Maintain p95 latency under 5 seconds
- Stay within a $100 simulated daily budget
- Achieve 30%+ cache hit rate
- Demonstrate graceful degradation under 2x expected load

**Estimated time:** 40-60 hours

---

## 13. Interview Questions

### Question 1: How would you reduce the cost of an AI agent that is spending $50K/month on LLM API calls?

**What the interviewer is looking for:** Systematic approach to cost optimization. Not
just "use a cheaper model" but a layered strategy.

**Strong answer:**
I would approach this in order of impact:

First, model routing. Analyze your traffic to understand query complexity distribution.
Typically 60-70% of queries are simple enough for GPT-4o-mini, which costs 16x less than
GPT-4o. Build a complexity classifier (start with heuristics, upgrade to a trained
classifier) and route appropriately. This alone can cut costs by 40-60%.

Second, caching. Implement a two-layer cache: exact match in Redis, then semantic
similarity using embeddings. For most B2B applications, 20-40% of queries are
semantically similar to previous queries. At $50K/month, even a 25% cache hit rate
saves $12,500/month.

Third, prompt compression. Audit your system prompts and few-shot examples. Most system
prompts are bloated. Compress instructions, reduce examples, summarize conversation
history instead of including full history. This can reduce input tokens by 30-50%.

Fourth, context window management. Track token usage per conversation turn. Implement
sliding window or summarization for long conversations. Power users with 50-turn
conversations cost 20x more per turn than casual users.

Fifth, batch processing. Move non-real-time workloads (analytics, summaries, content
moderation) to batch APIs at 50% discount.

Combined, these strategies can reduce $50K to $10-15K.

### Question 2: Your AI agent is hitting OpenAI's rate limit of 10,000 RPM during peak hours. How do you handle this?

**Strong answer:**
The immediate fix is multi-provider distribution. Route traffic across OpenAI, Anthropic,
and Google. Each has independent rate limits, so you effectively multiply your capacity.
Build a weighted router that tracks rate limit utilization per provider and shifts traffic
to providers with headroom.

The medium-term fix is caching. If 30% of requests are cache hits, you only need 7,000
RPM of actual API capacity instead of 10,000. Implement semantic caching with embeddings
so similar questions hit the cache even if not worded identically.

The architectural fix is a queue with backpressure. Instead of making synchronous API calls,
queue requests and process them at a controlled rate. This lets you smooth out spikes --
a burst of 15,000 RPM for 2 minutes becomes a sustained 10,000 RPM for 3 minutes. Users
see a "processing..." status instead of an error.

For sustained high traffic, request a rate limit increase from OpenAI (they offer this for
Tier 5+ customers). Also consider model routing -- if half your queries can go to
GPT-4o-mini (30,000 RPM limit), you free up GPT-4o capacity for complex queries.

### Question 3: Explain the difference between exact match caching and semantic caching for AI agents. When would you use each?

**Strong answer:**
Exact match caching hashes the input query and looks for an identical hash in the cache.
It is fast (sub-millisecond), simple, and 100% accurate -- if it matches, the answer is
definitely correct. But it has very low hit rates (5-15%) because natural language queries
are rarely identical. "What's the capital of France?" and "What is France's capital?"
are treated as completely different queries.

Semantic caching embeds the query into a vector space and searches for cached queries with
high cosine similarity. If the similarity exceeds a threshold (typically 0.93-0.97), it
returns the cached response. Hit rates are much higher (15-40%) because semantically
similar questions match. But it adds latency (5-20ms for embedding + vector search) and
has a small risk of false positives -- returning cached answers for similar-but-different
questions.

I use both in a layered architecture. Check exact match first (fast, no false positives).
On miss, check semantic cache (slower but broader coverage). On miss, make the LLM call
and populate both cache layers. The exact match layer also serves as a promotion
mechanism: when a semantic match is found, the new query variation gets stored in the
exact match cache, so future identical queries get the fastest path.

The threshold is critical. 0.97 is conservative (fewer false positives, lower hit rate).
0.93 is aggressive (more hits, but risk of incorrect answers). Start conservative,
measure quality, and lower the threshold gradually while monitoring user satisfaction.

### Question 4: How would you implement per-user cost budgets in a distributed system?

**Strong answer:**
The core challenge is atomicity across distributed instances. Two concurrent requests
from the same user must not both pass the budget check and collectively exceed the limit.

I use Redis with a Lua script for atomic check-and-increment. The Lua script runs on the
Redis server as a single atomic operation: it reads the current cost, checks against the
limit, and increments if allowed. No race conditions, regardless of how many Node.js
instances are running.

The key structure is `cost:{userId}:daily:{YYYY-MM-DD}` with TTL set to 48 hours for
automatic cleanup. I also maintain `cost:{userId}:monthly:{YYYY-MM}` for monthly budgets.

For budget tiers, I store the user's tier in a separate Redis hash
(`user:{userId}:config`) with their limits. When a request arrives, I look up the tier,
estimate the cost based on the selected model and estimated token count, and run the
atomic check. If the estimated cost would exceed the budget, I either reject the request
or route to a cheaper model.

After the LLM call completes, I update with the actual cost (which may differ from the
estimate). If the actual cost pushes the user over budget, I note it but do not claw
back the response -- the check was a best-effort gate, and small overages are acceptable.

For alerting, I check the budget utilization after each cost update and emit events at
50%, 75%, and 90% thresholds. These drive user-facing notifications ("You've used 75%
of your daily AI budget").

### Question 5: Design a semantic caching system that handles 1 million unique queries per day.

**Strong answer:**
At 1 million queries per day, I need a cache that scales horizontally and maintains low
latency for both writes and reads.

Architecture: I use a distributed vector database (Qdrant or Pinecone) for semantic
search, Redis for exact match and metadata, and an embedding service for query vectorization.

Write path: When a query results in a cache miss and an LLM response is generated, I
embed the query using text-embedding-3-small (fast, cheap, 1536 dimensions), store the
embedding in the vector database with the response as metadata, and store an exact match
entry in Redis.

Read path: First check Redis for exact match (sub-millisecond). On miss, embed the query
and search the vector database for neighbors with cosine similarity above 0.95. If found,
return the cached response and promote the new query variation to the Redis exact match
layer.

Scaling the vector database: At 1M queries/day with a 24-hour TTL, I have up to 1M
vectors. At 1536 dimensions * 4 bytes = 6KB per vector, that is 6GB of vector data.
Qdrant handles this on a single node, but I shard by domain or tenant for isolation.
I use read replicas for search and a single primary for writes.

Cache eviction: Time-based TTL (default 1 hour, adaptive based on hit frequency), plus
LRU eviction when approaching capacity. Entries that are never hit expire faster (adaptive
TTL shortens from 1 hour to 15 minutes after 1 hour with zero hits).

False positive mitigation: I set the similarity threshold to 0.95 and add a domain check
(cached response must be from the same system prompt / use case). I also maintain a
"do not cache" list for time-sensitive queries (containing words like "today," "current,"
"latest").

Expected performance: 30-45% cache hit rate, saving approximately $15K-25K/month on a
$50K LLM budget. The embedding cost for cache lookups is approximately $200/month
(1M queries * $0.02/1M tokens for embedding).

### Question 6: How would you design a queue-based architecture for an AI agent that needs to handle both real-time chat and batch processing?

**Strong answer:**
I use two separate queues with shared workers. The real-time queue has high priority and
short timeout. The batch queue has low priority and long timeout.

Real-time queue (BullMQ): Priority 1-3, max wait 30 seconds, 3 retry attempts with 1-second
backoff. When a user sends a chat message, it goes into this queue. Workers pull from this
queue first. If a job has been waiting longer than 30 seconds, the client receives a
timeout response and the job is moved to a "stale" state.

Batch queue (BullMQ): Priority 4-5, max wait 1 hour, 5 retry attempts with exponential
backoff. Batch jobs (summarization, classification, report generation) go here. Workers
only process batch jobs when the real-time queue is empty.

Worker pool: N workers, each processing one job at a time. Workers use a weighted pull
strategy: check the real-time queue first, and only check the batch queue if the real-time
queue is empty. This ensures real-time requests are never blocked by batch jobs.

Backpressure: If the real-time queue depth exceeds 1,000, I start rejecting batch jobs
(they can retry later). If it exceeds 5,000, I start degrading service for low-priority
real-time users (route to cheaper models, extend TTLs). If it exceeds 8,000, I scale up
workers (HPA trigger).

Batch API optimization: For batch jobs, I use OpenAI's Batch API (50% discount) instead
of the real-time API. The worker detects batch-priority jobs and routes them to the batch
API endpoint. Results are polled periodically.

Result delivery: Real-time results are delivered via Server-Sent Events (SSE) or WebSocket.
Batch results are stored in the database and the user is notified via email or in-app
notification.

### Question 7: What are the tradeoffs between routing all traffic through a single LLM provider versus distributing across multiple providers?

**Strong answer:**
Single provider is simpler: one API key, one billing relationship, consistent response
format, one set of SDKs. But it creates a single point of failure and limits your rate
ceiling to that provider's limits.

Multi-provider gives you fault tolerance (if OpenAI goes down, Anthropic handles traffic),
higher aggregate rate limits (each provider's limits are independent), cost optimization
(route to the cheapest provider per task), and reduced vendor lock-in.

The tradeoffs are significant. Response format differences mean you need an abstraction
layer. Prompt optimization for one model may not work for another. Quality varies across
providers for different tasks -- GPT-4o is better at some tasks, Claude is better at others.
You need to maintain multiple API keys, billing accounts, and usage dashboards. Testing
and eval suites must run against all providers.

My recommendation: start with a single provider for simplicity. Add a second provider once
you hit rate limits or need failover. Build the abstraction layer early (wrap LLM calls
behind an interface) even if you only use one provider, so adding providers later is
straightforward.

### Question 8: How does auto-scaling for AI agents differ from auto-scaling for traditional web applications?

**Strong answer:**
Traditional auto-scaling watches CPU and memory. When CPU exceeds 70%, add an instance.
When it drops below 30%, remove one. This works because request processing time is
short and predictable -- high CPU means too many requests per instance.

AI agent auto-scaling is more nuanced. CPU is a poor signal because most of the processing
time is spent waiting for LLM API responses (I/O bound, not CPU bound). An instance
handling 50 concurrent LLM calls might show 5% CPU while being completely saturated in
terms of concurrent connections and memory.

Better scaling signals for AI agents:
- Concurrent active requests per instance (if > 50, scale up)
- Queue depth (if > 1,000 for more than 2 minutes, scale up)
- Response latency percentile (if p95 > 5 seconds, scale up)
- Memory utilization (if > 80%, scale up -- conversation context consumes memory)

Scale-down is also different. Traditional apps scale down quickly (30 second cooldown).
AI agents should scale down slowly because active conversations maintain state in memory.
Scaling down mid-conversation loses context. Use a drain period: mark the instance as
draining (stop sending new conversations), wait for active conversations to complete or
time out, then terminate.

Cold start is another difference. A traditional app starts in 2 seconds. An AI agent might
need 30 seconds to load vector stores, warm caches, and verify LLM connectivity. This
means you need proactive scaling (scale up before you hit the limit) rather than reactive
scaling.

### Question 9: What metrics would you monitor for a scaled AI agent system, and what thresholds would trigger alerts?

**Strong answer:**
I organize metrics into five categories:

Cost metrics: Total daily spend (alert at 50%, 75%, 90% of budget), cost per request
(alert if trending above 2x baseline), cost per user (alert if any user exceeds 10x
average), cost by model (alert if expensive model usage exceeds 30% of total).

Performance metrics: Latency p50/p95/p99 (alert if p95 exceeds 5 seconds), throughput
(requests per minute, alert if below 50% of expected), queue depth (alert if above
1,000 for more than 2 minutes), cache hit rate (alert if below 20% -- cache may be
broken).

Reliability metrics: Error rate (alert if above 1%), rate limit errors from providers
(alert if above 5% of requests), provider availability (alert if any provider is down
for more than 30 seconds), failed job rate in queue (alert if above 2%).

Quality metrics: Response length distribution (sudden drops might indicate model issues),
user feedback scores (if you collect them), eval scores on periodic test queries, cache
false positive rate.

Business metrics: Active concurrent users, messages per session, new vs returning user
ratio, churn rate correlated with latency/error rates.

### Question 10: How would you handle a scenario where your AI agent's costs spike 10x due to a viral event or traffic surge?

**Strong answer:**
This is a budget protection and graceful degradation problem.

Immediate response (automated): The budget enforcement system detects the cost spike when
daily spend hits 50% of budget in 20% of the day. It triggers automatic degradation: all
simple and moderate queries route to the cheapest model, cache TTLs are extended to
maximize hit rates, rate limits for free users are reduced by 50%, non-essential features
(like conversation summarization) are disabled.

If spend reaches 75% of budget: free tier users are rate-limited to 3 RPM (from 10),
batch processing is paused entirely, new user signups are queued rather than immediately
provisioned.

If spend reaches 90%: only paid users can access the service, all queries route to the
cheapest viable model regardless of complexity, a "high demand" banner is shown to users.

If spend reaches 100%: hard stop. All requests are queued with an ETA. The system serves
only cached responses. Human intervention is required to increase the budget.

Prevention: maintain a cost anomaly detection system that compares current hourly spend
against the rolling 7-day average. If hourly spend exceeds 3x the average, trigger an
alert before the daily budget is even threatened. Also maintain a reserve fund (20% of
budget) that is only unlocked by manual approval.

Post-incident: analyze the traffic surge to understand if it was legitimate (viral
content) or abusive (bot traffic, prompt injection attack). If legitimate, consider
temporary pricing adjustments, infrastructure scaling, and budget increases. If abusive,
implement additional rate limiting and abuse detection.

### Question 11: Explain the concept of model routing and how you would implement a router that balances cost, quality, and latency.

**Strong answer:**
Model routing is the process of selecting the optimal LLM for each request based on
multiple factors. It is the AI equivalent of database query routing -- send simple queries
to read replicas and complex queries to the primary.

The router takes three inputs: the query itself, the user's context (tier, budget
remaining, quality requirements), and the system's state (provider health, rate limit
headroom, current queue depth).

Implementation: I build a scoring function that evaluates each available model against the
request. For each model, I calculate: quality_score * quality_weight + (1 - cost_score) *
cost_weight + (1 - latency_score) * latency_weight. The weights are configurable and can
differ by user tier (enterprise users have higher quality weight, free users have higher
cost weight).

The complexity classifier feeds into this by adjusting weights dynamically. Simple queries
get high cost weight (prefer cheapest model). Complex queries get high quality weight
(prefer best model). Time-sensitive queries get high latency weight (prefer fastest model).

I implement this with a two-phase approach: first, a fast heuristic classifier filters
models to a short list (under 1ms). Then the scoring function selects the best from the
short list. This avoids the cost of evaluating all models for every request.

For the classifier, I start with keyword and length heuristics, then train a small
distilled model on labeled examples from production traffic. The classifier itself must
be fast and cheap -- if it costs $0.001 per classification, that adds up to $1,000/month
at 1M requests.

---

## 14. Common Mistakes

### Mistake 1: Using the Same Model for Every Request

**What happens:** You configure your agent to use GPT-4o for everything because "we want
the best quality." Your cost is $50K/month. You analyze traffic and find that 65% of
queries are simple lookups, greetings, or FAQ that GPT-4o-mini handles equally well.

**The math:**
- 1M requests/month at GPT-4o (~500 input, ~300 output tokens avg):
  ($2.50 * 0.5 + $10.00 * 0.3) per 1000 = $4.25 per 1000 requests = $4,250/month
  (Actually about $4.25 per 1K requests * 1000 = $4,250 in API cost -- but assume
  realistic overhead puts it at ~$50K)
- With model routing (65% to mini, 35% to GPT-4o):
  Savings of approximately 60% on the 65% of traffic = ~36% total cost reduction

**Fix:** Implement model routing from day one. Even a simple keyword-based classifier
saves significant money. Measure quality on a subset of routed queries to verify that
cheaper models produce acceptable results for simple tasks.

### Mistake 2: No Caching Layer

**What happens:** Every single user query makes a fresh LLM API call. Users asking
"What are your business hours?" (which you get 200 times a day) each trigger a $0.003
API call. That is $0.60/day for a question with the same answer every time. Across all
repetitive queries, you waste 20-40% of your API budget on redundant calls.

**Fix:** Implement at least exact match caching in Redis. It takes 30 minutes to build
and immediately saves 5-15% of costs. Then add semantic caching for another 15-30% savings.
The ROI is absurd -- a few hours of development work saves thousands per month.

### Mistake 3: No Per-User Cost Limits

**What happens:** A single power user discovers that your agent can generate lengthy code
reviews. They send 500 messages per day with large code files. Their daily cost is $15.
At $10/month subscription, they cost you $450/month -- 45x what they pay. Without per-user
limits, a handful of power users can bankrupt your AI product.

**Fix:** Implement per-user daily and monthly cost budgets from day one. Track actual token
usage and cost per user. Set limits by tier. Alert when users approach their limits. When
a user hits their limit, degrade to cheaper models or queue their requests rather than
cutting them off entirely.

### Mistake 4: Synchronous LLM Calls in Request Handlers

**What happens:** Your Express route handler calls the LLM API directly and waits for
the response. Each request holds an HTTP connection open for 2-10 seconds. At 100
concurrent users, you have 100 open connections consuming memory and file descriptors.
At 500 concurrent users, you hit Node.js connection limits and new requests fail with
ECONNREFUSED.

**Fix:** Decouple request intake from LLM execution using a queue. The API server
accepts the request, enqueues it, and returns a job ID immediately. Workers process
the queue at a controlled rate. Clients poll for results or receive them via
SSE/WebSocket. This lets your API server handle 10,000+ requests per second while
your workers process LLM calls at whatever rate the API allows.

### Mistake 5: Not Monitoring LLM Provider Costs Separately from Infrastructure Costs

**What happens:** You track your total monthly cloud bill ($2,500) and think your system
is cost-effective. But $2,000 of that is hidden in your credit card statement for OpenAI,
Anthropic, and Pinecone. Your actual cost is $4,500, and the LLM API portion (80%) is
completely invisible to your cloud monitoring tools.

**Fix:** Build a unified cost dashboard that tracks both infrastructure costs (from your
cloud provider billing API) and LLM API costs (from your own token/cost tracking). Break
down LLM costs by model, by user, by feature, and by time. This is the only way to
understand your unit economics and identify optimization opportunities.

### Mistake 6: Setting Cache TTL Too Long or Too Short

**What happens with too long TTL:** Your cache serves stale responses. A user asks about
your pricing, and the cache returns last month's pricing because the TTL is 7 days.
Users get incorrect information. Trust is damaged.

**What happens with too short TTL:** Your cache has a 60-second TTL. The same FAQ question
gets asked 50 times per hour, but only the first request each minute hits the cache. Your
hit rate is 98% within each minute but you still make 60 LLM calls per hour for the
same question.

**Fix:** Use adaptive TTL. Start with a moderate default (1 hour). Track hit frequency
per cache entry. Entries with high hit rates get extended TTLs (up to 24 hours). Entries
with zero hits get shortened TTLs (down to 15 minutes). Tag entries by data sensitivity:
time-sensitive data (weather, stock prices) gets short TTLs regardless of hit rate.
Static knowledge (capital cities, historical facts) gets long TTLs.

### Mistake 7: Ignoring the Cost of the Complexity Classifier

**What happens:** You build a model router that uses GPT-4o-mini to classify query
complexity. The classifier costs $0.0002 per call. At 1M requests/month, that is $200/month
just for classification. Then you realize the classifier is being called even for cache
hits, adding $0.0002 to every request for no reason.

**Fix:** Run the classifier only on cache misses. For cache hits, skip classification
entirely. Also consider using a non-LLM classifier: a small trained model, keyword
heuristics, or even a regex-based classifier. These are effectively free compared to
LLM-based classification.

### Mistake 8: Not Implementing Graceful Degradation

**What happens:** Your system hits a rate limit and returns 429 errors to users. Users
retry. Each retry counts against the rate limit. The system stays overloaded. Users get
frustrated and churn.

**Fix:** Instead of returning errors, degrade gracefully. Route to cheaper models, serve
cached responses even if slightly stale, queue requests with an ETA, increase response
times rather than failing entirely. Users will tolerate a 5-second response. They will
not tolerate an error message.

---

## 15. Production Considerations

### Cost Monitoring Dashboard

```
COST MONITORING REQUIREMENTS

Real-time metrics (updated every 10 seconds):
  - Current spend rate ($/minute)
  - Projected daily spend based on current rate
  - Budget utilization (% of daily/monthly budget used)
  - Cost by model (pie chart)
  - Cost by user tier (bar chart)

Historical metrics (updated every hour):
  - Daily cost trend (line chart, last 30 days)
  - Cost per request trend
  - Cache hit rate trend
  - Model routing distribution trend
  - Per-user cost distribution (histogram)

Alerts:
  - Daily spend > 50% of budget before 50% of day elapsed
  - Any single user cost > 10x average
  - Cost per request > 2x 7-day average
  - Cache hit rate drops below 20%
  - Sudden increase in expensive model usage (> 50% of traffic)

Tools:
  - Grafana + Prometheus for dashboards
  - PagerDuty for critical alerts
  - Slack for warning-level notifications
  - Weekly cost report email to stakeholders
```

### Capacity Planning

```
CAPACITY PLANNING FRAMEWORK

Step 1: Measure baseline
  - Average requests per user per day
  - Average tokens per request (input + output)
  - Average cost per request (by complexity tier)
  - Cache hit rate
  - Queue processing rate

Step 2: Project growth
  - Expected user growth (monthly)
  - Expected change in usage patterns
  - Seasonal variations

Step 3: Calculate capacity needs

  Example:
  Current: 10,000 users, 20 requests/user/day = 200,000 req/day
  Growth: 20% monthly
  In 6 months: 10,000 * 1.2^6 = ~30,000 users = 600,000 req/day

  LLM capacity needed:
    600,000 / 1440 minutes = 417 RPM average
    Peak (3x average): 1,250 RPM
    With cache (40% hit rate): 750 RPM actual LLM calls at peak

  Cost projection:
    600,000 * $0.003 avg cost = $1,800/day = $54,000/month
    With optimization: $1,800 * 0.6 = $1,080/day = $32,400/month

Step 4: Plan infrastructure
  - Redis: 600K cache entries * 2KB = 1.2GB (single instance fine)
  - Workers: 750 RPM / 60 seconds = 12.5 req/sec peak
    At 2 seconds avg processing time: 25 concurrent workers
  - API servers: 1,250 RPM = ~21 req/sec, trivial for Express
  - Vector DB: scale replicas for read throughput
```

### Disaster Recovery for AI Systems

```
DISASTER RECOVERY PLAN

Scenario 1: Primary LLM provider goes down
  Detection: Health check failure for 3 consecutive checks (30s)
  Response: Automatic failover to secondary provider
  Recovery time: < 60 seconds
  Data loss: None (requests are queued, not lost)

Scenario 2: Redis cluster failure
  Detection: Connection error + health check failure
  Response: Fall back to in-memory rate limiting (less accurate)
  Recovery time: Depends on Redis recovery (< 5 min for managed)
  Data loss: Cache is lost (acceptable), rate limit state is lost
    (temporarily allow higher rates until Redis recovers)

Scenario 3: Cost explosion (runaway spending)
  Detection: Budget alert at 200% of hourly average
  Response: Immediate switch to cheapest model for all requests
  Recovery time: Immediate (< 5 seconds)
  Data loss: None
  Follow-up: Investigate root cause (abuse, bug, traffic spike)

Scenario 4: Vector database corruption
  Detection: Search quality drops (monitored by periodic eval queries)
  Response: Switch to degraded mode (no RAG, direct LLM responses)
  Recovery time: Hours (rebuild from source documents)
  Data loss: Cached embeddings (rebuild from documents)

Scenario 5: Queue system failure
  Detection: Queue health check failure
  Response: Switch to synchronous processing (higher latency, lower throughput)
  Recovery time: < 5 minutes for managed Redis
  Data loss: Queued jobs are lost (clients should retry)
```

### Performance Optimization Checklist

```
PERFORMANCE OPTIMIZATION CHECKLIST

[ ] Model routing is implemented and routes 60%+ of traffic to cheap models
[ ] Exact match cache is enabled with appropriate TTLs
[ ] Semantic cache is enabled with similarity threshold >= 0.93
[ ] Cache warm-up runs daily with top 1,000 queries from previous day
[ ] System prompts are compressed (< 500 tokens)
[ ] Conversation history uses sliding window or summarization
[ ] RAG retrieval returns top 3-5 chunks, not top 10
[ ] Streaming responses are enabled (time to first token matters)
[ ] Queue-based processing is used for non-interactive workloads
[ ] Rate limiting uses sliding window with Redis (not in-memory)
[ ] Per-user cost budgets are enforced
[ ] Global daily budget has automatic degradation at 90%
[ ] Health checks verify LLM provider connectivity
[ ] Fallback chains are configured for all primary models
[ ] Metrics dashboard shows cost, latency, cache hit rate, queue depth
[ ] Alerts are configured for cost spikes, latency degradation, errors
[ ] Load tests verify system handles 3x expected peak traffic
[ ] Graceful degradation is tested (simulate provider outage)
```

---

## 16. Further Reading

### Documentation and Guides
- [OpenAI Rate Limits Documentation](https://platform.openai.com/docs/guides/rate-limits)
- [OpenAI Batch API Guide](https://platform.openai.com/docs/guides/batch)
- [Anthropic Rate Limits](https://docs.anthropic.com/en/docs/about-claude/rate-limits)
- [BullMQ Documentation](https://docs.bullmq.io/)
- [Redis Lua Scripting Guide](https://redis.io/docs/interact/programmability/eval-intro/)

### Architecture Patterns
- [Token Bucket Algorithm](https://en.wikipedia.org/wiki/Token_bucket)
- [Sliding Window Rate Limiting](https://blog.cloudflare.com/counting-things-a-lot-of-different-things/)
- [Circuit Breaker Pattern](https://learn.microsoft.com/en-us/azure/architecture/patterns/circuit-breaker)
- [Queue-Based Load Leveling](https://learn.microsoft.com/en-us/azure/architecture/patterns/queue-based-load-leveling)

### Cost Optimization
- [OpenAI Pricing](https://openai.com/api/pricing/)
- [Anthropic Pricing](https://www.anthropic.com/pricing)
- [LLM Cost Calculator](https://huggingface.co/spaces/philschmid/llm-pricing)

### Scaling Infrastructure
- [Redis Cluster Specification](https://redis.io/docs/management/scaling/)
- [Qdrant Distributed Deployment](https://qdrant.tech/documentation/guides/distributed_deployment/)
- [Kubernetes Horizontal Pod Autoscaler](https://kubernetes.io/docs/tasks/run-application/horizontal-pod-autoscale/)

### Research Papers
- "FrugalGPT: How to Use Large Language Models While Reducing Cost and Improving Performance" (Chen et al., 2023)
- "Caching Large Language Model Responses" (Bang et al., 2023)
- "Routing to the Expert: Efficient Reward-guided Ensemble of Large Language Models" (Lu et al., 2023)

---

## Summary

Scaling AI agents is fundamentally different from scaling traditional web applications.
The bottleneck is not compute or network -- it is cost. Every user interaction costs real
money, and that cost scales linearly with usage.

The key strategies, in order of impact:

1. **Model routing** -- Send 60-70% of queries to cheap models. This alone cuts costs by 40-60%.
2. **Caching** -- Semantic caching with 30-40% hit rate saves 30-40% of remaining LLM costs.
3. **Prompt compression** -- Reduce token count by 30-50% with compressed prompts and context management.
4. **Queue architecture** -- Decouple intake from processing for reliability and backpressure management.
5. **Budget enforcement** -- Per-user and global budgets prevent cost explosions.
6. **Multi-provider distribution** -- Avoid single points of failure and rate limit ceilings.

Combined, these strategies can reduce your per-request cost by 70-85%, turning an
unprofitable AI product into a viable business.

The next module covers the business side: pricing models, go-to-market strategy, and
building AI products that customers actually pay for.

---

*Next: [Module 17 -- Business and Product Strategy](../Module-17-Business/README.md)*
*Previous: [Module 15 -- Deployment](../Module-15-Deployment/README.md)*

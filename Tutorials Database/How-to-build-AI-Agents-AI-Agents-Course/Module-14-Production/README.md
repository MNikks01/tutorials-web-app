# Module 14 -- Production Systems

> **Student:** Nikhil (MERN Stack Developer, 5+ years experience)
> **Prerequisites:** Module 1-13 (AI Foundations through Security)
> **Duration:** ~60 hours of study + projects
> **Goal:** Learn every engineering pattern that separates a demo agent from a production agent -- retry strategies, circuit breakers, queue-based architecture, caching, fallback models, rate limiting, and configuration management. This is the module where you stop building things that work on your laptop and start building things that work at 3 AM on a Saturday when you are asleep and 10,000 users are hitting your agent simultaneously.

---

## Why This Module Changes Everything

You have spent thirteen modules building increasingly sophisticated AI agents. You can retrieve
documents, call tools, orchestrate multi-agent workflows, monitor everything, and secure it all.
Your agents work. They work beautifully -- on your laptop, with one user, on a good day.

**Now put them in production.**

Here is what happens:

Your LLM provider has a 30-second outage. Your agent hangs. No timeout. The user stares at a
spinner for two minutes before refreshing. Your server has 47 orphaned connections burning memory.
The provider comes back. Your agent retries all 47 requests simultaneously. The provider rate
limits you. Now your retry logic retries the retries. You are in a thundering herd. Your server
runs out of memory. Your monitoring dashboard lights up like a Christmas tree -- but you are
asleep, because it is Saturday at 3 AM.

This is not a hypothetical. This is Tuesday.

Production AI agents fail in ways that traditional web applications do not. Here is why:

- **External dependency on non-deterministic systems.** Your Express API calls a database. The
  database either returns data or errors. An LLM call can return data, error, return partial
  data, return correct-looking but wrong data, take 300ms or 30 seconds for the same prompt,
  and cost anywhere from $0.001 to $0.50 per call. You cannot reason about LLM behavior the
  way you reason about database behavior.
- **Cost scales with usage AND with complexity.** A database query costs roughly the same whether
  you have 10 users or 10,000. An LLM call costs per token. An agent that reasons for 5 steps
  costs 5x an agent that reasons for 1 step. A user who asks a complex question might trigger
  $2 in API costs. A user who asks a simple question might trigger $0.01. Your cost distribution
  has massive variance, and a single adversarial user can bankrupt your API budget.
- **Latency is unpredictable and user-visible.** Your MongoDB query takes 5-50ms. An LLM call
  takes 500ms-30s. A multi-step agent might take 10s-2min. Users have been trained by Google
  to expect sub-second responses. You need an entirely different UX paradigm -- streaming,
  progress updates, async processing -- to make production agents usable.
- **Failures cascade differently.** When your database is down, your API returns 500s. Clean.
  When your LLM provider is degraded, your agent might return subtly wrong answers, hallucinate
  tool calls, enter infinite loops, or succeed on some requests and fail on others. Partial
  failures in AI systems are harder to detect and more dangerous than total failures.

**The MERN analogy that makes this click:** You know the difference between a side project
Express app and a production Express app. The side project has no error handling, no rate
limiting, no caching, no health checks, no graceful shutdown, no connection pooling. It works
on localhost. The production app has all of those things because you learned the hard way. AI
agents are the same, except the failure modes are more creative and the stakes are higher
because every failed request costs real money.

This module teaches you every pattern you need to bridge that gap. By the end, you will have
a production-grade agent framework that handles everything the real world throws at it.

---

## Table of Contents

1. [Production vs Prototype](#1-production-vs-prototype)
2. [Reliability Engineering](#2-reliability-engineering)
3. [Retry Strategies](#3-retry-strategies)
4. [Timeout Management](#4-timeout-management)
5. [Queue-Based Architecture](#5-queue-based-architecture)
6. [Caching Strategies](#6-caching-strategies)
7. [Fallback Models](#7-fallback-models)
8. [Error Handling](#8-error-handling)
9. [Rate Limiting and Throttling](#9-rate-limiting-and-throttling)
10. [Configuration Management](#10-configuration-management)
11. [Code Examples](#11-code-examples)
12. [Projects](#12-projects)
13. [Interview Questions](#13-interview-questions)
14. [Common Mistakes](#14-common-mistakes)
15. [Production Considerations](#15-production-considerations)
16. [Further Reading](#16-further-reading)

---

## 1. Production vs Prototype

### The 10x Gap

The gap between a prototype agent and a production agent is not 2x effort. It is 10x. The
prototype is the first 10% of the work. The remaining 90% is everything in this module.

Here is a concrete comparison:

```
PROTOTYPE AGENT vs PRODUCTION AGENT

Prototype:                              Production:
-----------------------------------     -----------------------------------
Single LLM provider                     Primary + fallback + fallback chain
No retries                              Exponential backoff with jitter
No timeouts                             Per-operation timeout hierarchy
Synchronous execution                   Queue-based async with webhooks
No caching                              Multi-layer semantic + exact cache
console.log("error", e)                 Structured error taxonomy + recovery
No rate limiting                        Per-user + per-tenant + provider limits
Hardcoded config                        Feature flags + A/B testing + env config
"It works on my laptop"                 "It works at 3 AM on Saturday"
Costs ignored                           Cost tracking per request per user
Single tenant                           Multi-tenant isolation
No graceful degradation                 Degraded mode with reduced capability
No health checks                        Liveness + readiness + dependency checks
Manual deployment                       CI/CD with canary + rollback
```

### What Breaks at Scale

Every production failure you will encounter falls into one of these categories:

**1. Provider Failures**

LLM providers go down. Not often, but when they do, your entire application stops working
unless you have planned for it. Unlike a database failover (which you handle with a connection
string change), LLM failover requires model-aware routing because different models have
different capabilities, different prompt formats, and different cost profiles.

```
PROVIDER FAILURE SCENARIOS

+-----------------------------------------------------------+
|                   YOUR AGENT                               |
|                                                            |
|   Request -----> OpenAI API -----> 503 Service Unavailable |
|                                                            |
|   What happens next?                                       |
|                                                            |
|   Prototype: Crash. User sees "Internal Server Error."     |
|                                                            |
|   Production:                                              |
|   1. Detect failure (is it transient or sustained?)        |
|   2. Check circuit breaker (is provider already flagged?)  |
|   3. Route to fallback (Anthropic? Local model?)           |
|   4. Adjust expectations (different model = different      |
|      capabilities, may need prompt adjustment)             |
|   5. Log the failover for ops team                         |
|   6. Set timer to retry primary provider                   |
|   7. Return response to user (they never knew)             |
+-----------------------------------------------------------+
```

**2. Latency Spikes**

LLM latency is not normally distributed. It has a long tail. Your p50 might be 800ms but your
p99 is 15 seconds. A single slow request can tie up a worker for 15 seconds. With 10 workers
and a p99 of 15 seconds, you only need 10 concurrent slow requests to exhaust your entire
worker pool. Every subsequent request queues behind them.

**3. Cost Explosions**

A user sends a prompt that triggers a 10-step reasoning chain. Each step calls GPT-4 with a
large context window. Total cost: $3.50 for a single request. If this user sends 100 requests
per day, that is $350/day from one user. Without per-user cost tracking and rate limiting,
you will not discover this until your monthly bill arrives.

**4. Cascading Failures**

Your agent calls a tool that calls an API that is slow. The agent waits. More requests come in.
More agents wait. Your connection pool fills up. New requests cannot get connections. Your health
check fails. Your load balancer marks you as unhealthy. Traffic shifts to other instances. Those
instances get the same load plus the shifted load. They fail too. This is cascading failure, and
it is the most dangerous production failure mode because it turns a small problem into a total
outage.

```
CASCADING FAILURE ANATOMY

Time T0: Tool API responds in 200ms (normal)
         +--------+     +--------+     +---------+
Request -> Agent  |---->| Tool   |---->| Ext API | --> 200ms
         +--------+     +--------+     +---------+

Time T1: Tool API degrades to 5s response
         +--------+     +--------+     +---------+
Request -> Agent  |---->| Tool   |---->| Ext API | --> 5000ms (SLOW)
         +--------+     +--------+     +---------+
         (worker held for 5s, cannot serve other requests)

Time T2: Requests queue up, workers exhausted
         +--------+     +--------+     +---------+
Req 1 --> | Agent  |---->| Tool   |---->| Ext API | --> waiting...
Req 2 --> | Agent  |---->| Tool   |---->| Ext API | --> waiting...
Req 3 --> | Agent  |---->| Tool   |---->| Ext API | --> waiting...
  ...     +--------+     +--------+     +---------+
Req N --> QUEUED (no workers available)

Time T3: Health check fails, load balancer shifts traffic
         +--------+
         | LB     |---X---> Instance A (UNHEALTHY)
         |        |-------> Instance B (now 2x load)
         |        |-------> Instance C (now 2x load)
         +--------+

Time T4: Instance B overloads, cascade completes
         +--------+
         | LB     |---X---> Instance A (UNHEALTHY)
         |        |---X---> Instance B (UNHEALTHY)
         |        |-------> Instance C (now 3x load... failing)
         +--------+
```

### The "It Works on My Laptop" Problem

Your laptop has:
- One user (you)
- Perfect network connectivity to the LLM provider
- No concurrent requests
- No resource constraints
- No adversarial users
- No cost limits
- Infinite patience (you will wait 30 seconds, your users will not)

Production has none of these things. Every pattern in this module exists because of this gap.

---

## 2. Reliability Engineering

### Core Principles

Reliability engineering for AI agents borrows from distributed systems engineering but adds
agent-specific considerations. The core principle is: **design for failure, not for success.**

Every external call your agent makes -- LLM inference, tool execution, API calls, database
queries -- will fail. Not might fail. Will fail. The question is not "if" but "when" and
"how does the system behave when it does."

### Circuit Breakers

A circuit breaker is a pattern borrowed from electrical engineering. When a downstream service
is failing, you stop sending it requests. This prevents cascading failures and gives the
failing service time to recover.

```
CIRCUIT BREAKER STATE MACHINE

                    +-------------------+
                    |                   |
        success    |      CLOSED       |  <--- Normal operation
       +-----------|  (requests pass   |       Requests flow through
       |           |   through)        |       Failures are counted
       |           +-------------------+
       |                    |
       |                    | failure threshold
       |                    | exceeded
       |                    v
       |           +-------------------+
       |           |                   |
       |           |       OPEN        |  <--- Failing state
       |           |  (requests fail   |       All requests rejected
       |           |   immediately)    |       immediately with error
       |           +-------------------+       No load on downstream
       |                    |
       |                    | reset timeout
       |                    | expires
       |                    v
       |           +-------------------+
       |           |                   |
       +-----------|    HALF-OPEN      |  <--- Testing state
                   |  (limited requests|       One request allowed through
                   |   allowed)        |       Success -> CLOSED
                   +-------------------+       Failure -> OPEN
```

The circuit breaker has three states:

- **Closed:** Normal operation. Requests pass through. Failures are counted. When the failure
  count exceeds a threshold within a time window, the circuit opens.
- **Open:** All requests fail immediately with a circuit-open error. No requests are sent to
  the downstream service. After a reset timeout, the circuit transitions to half-open.
- **Half-Open:** A single probe request is allowed through. If it succeeds, the circuit closes.
  If it fails, the circuit opens again (with a longer reset timeout to avoid flapping).

For AI agents, you need circuit breakers on:
- Each LLM provider
- Each external tool or API
- Each database connection pool
- Each downstream microservice

### Bulkheads

Bulkheads isolate failures to prevent them from spreading. The name comes from ship design --
ships have sealed compartments (bulkheads) so that a breach in one compartment does not sink
the entire ship.

For AI agents, bulkheads mean:

```
BULKHEAD PATTERN FOR AGENTS

Without bulkheads:
+--------------------------------------------------+
|              SHARED WORKER POOL (10)              |
|                                                    |
|  [User A LLM] [User B Tool] [User C LLM]         |
|  [User A Tool] [User B LLM] [User C Tool]        |
|  [User D LLM] [User D Tool] [User E LLM]         |
|  [User E Tool]                                     |
|                                                    |
|  Problem: If the Tool API is slow, it consumes    |
|  all workers. LLM-only requests also fail.        |
+--------------------------------------------------+

With bulkheads:
+------------------------+  +------------------------+
|   LLM WORKER POOL (5)  |  |  TOOL WORKER POOL (5)  |
|                         |  |                         |
|  [User A LLM]          |  |  [User A Tool]          |
|  [User B LLM]          |  |  [User B Tool]          |
|  [User C LLM]          |  |  [User C Tool]          |
|  [User D LLM]          |  |  [User D Tool]          |
|  [User E LLM]          |  |  [User E Tool]          |
|                         |  |                         |
|  Tool slowdown does     |  |  LLM slowdown does      |
|  NOT affect this pool   |  |  NOT affect this pool   |
+------------------------+  +------------------------+
```

### Graceful Degradation

When something fails, your agent should degrade gracefully rather than failing completely.
This means having defined degradation levels:

```
DEGRADATION LEVELS

Level 0: Full capability
  - Primary model (GPT-4o)
  - All tools available
  - Full RAG pipeline
  - Semantic caching

Level 1: Reduced quality
  - Fallback model (Claude 3.5 Haiku / GPT-4o-mini)
  - All tools available
  - Full RAG pipeline
  - Semantic caching

Level 2: Reduced capability
  - Fallback model
  - Critical tools only (no nice-to-haves)
  - Simplified RAG (fewer documents)
  - Exact-match cache only

Level 3: Minimal operation
  - Cheapest model available
  - No tools (LLM-only responses)
  - No RAG
  - Cached responses only where available

Level 4: Static fallback
  - Pre-written responses for common queries
  - "We are experiencing issues, please try again later"
  - Queue requests for later processing
```

### Chaos Engineering for Agents

Chaos engineering is the practice of deliberately introducing failures to test your system's
resilience. For AI agents, this means:

- **Random LLM latency injection:** Add artificial delay to LLM calls to test timeout handling.
- **Provider failure simulation:** Randomly return 503s from your LLM provider mock.
- **Tool failure injection:** Make tools fail randomly to test fallback behavior.
- **Cost spike simulation:** Simulate large token usage to test cost controls.
- **Rate limit simulation:** Return 429s to test retry and backoff logic.
- **Network partition:** Simulate network failures between your agent and providers.

You do not run chaos experiments in production on day one. You start in staging, with a small
blast radius, and gradually increase scope as confidence grows.

---

## 3. Retry Strategies

### Why Retries Are Non-Trivial

Naive retries are dangerous. If your LLM provider returns a 429 (rate limited) and you
immediately retry, you are making the rate limiting worse. If you retry on every error, you
are doubling the load on an already-struggling service. If you retry without a limit, you can
retry forever. If you retry without idempotency guarantees, you can create duplicate side
effects.

Good retry strategies answer five questions:

1. **Which errors should I retry?** Rate limits (429), server errors (500, 502, 503), network
   timeouts, and connection resets. NOT client errors (400, 401, 403, 404) -- those will fail
   every time.
2. **How long should I wait between retries?** Exponential backoff with jitter.
3. **How many times should I retry?** A retry budget, not an infinite loop.
4. **Are my operations idempotent?** If not, retries can cause duplicate side effects.
5. **Should I retry the same provider or a different one?** Sometimes failing over is better
   than retrying.

### Exponential Backoff with Jitter

Exponential backoff increases the wait time between retries exponentially. Jitter adds
randomness to prevent thundering herds (all clients retrying at the same time).

```
EXPONENTIAL BACKOFF WITHOUT JITTER (DANGEROUS)

Client A retry: 1s, 2s, 4s, 8s, 16s
Client B retry: 1s, 2s, 4s, 8s, 16s
Client C retry: 1s, 2s, 4s, 8s, 16s

All three clients retry at exactly the same times.
The server gets hit by 3 requests at t=1, t=3, t=7, t=15, t=31.
This is a thundering herd.

EXPONENTIAL BACKOFF WITH FULL JITTER (CORRECT)

Client A retry: 0.7s, 1.3s, 3.8s, 6.2s, 18.1s
Client B retry: 0.3s, 2.1s, 2.9s, 9.4s, 14.7s
Client C retry: 0.9s, 1.8s, 4.2s, 7.1s, 12.3s

Retries are spread across time.
The server gets a steady trickle, not a burst.
```

The formula:

```
Base delay:     delay = min(base * 2^attempt, maxDelay)
Full jitter:    actual = random(0, delay)
Equal jitter:   actual = delay/2 + random(0, delay/2)
Decorrelated:   delay = min(maxDelay, random(base, previous * 3))
```

Full jitter provides the best distribution but can produce very short delays. Equal jitter
guarantees a minimum delay of half the calculated delay. Decorrelated jitter uses the previous
delay as input, which produces a more natural backoff curve.

### Retry Budgets

Instead of a fixed retry count per request, use a retry budget -- a percentage of total
requests that can be retries. If you set a 10% retry budget and you are making 1000 requests
per minute, only 100 of those can be retries. This prevents retry amplification during outages.

```
RETRY BUDGET vs FIXED RETRY COUNT

Fixed retry count (3 retries per request):
  Normal: 100 requests/min -> 100 attempts (no retries needed)
  Outage: 100 requests/min -> 400 attempts (100 original + 300 retries)
  That is 4x load on an already-failing service.

Retry budget (10%):
  Normal: 100 requests/min -> 110 attempts max (10 retries allowed)
  Outage: 100 requests/min -> 110 attempts max (10 retries allowed)
  Load increase capped at 10% regardless of failure rate.
```

### Idempotency

A retry is only safe if the operation is idempotent -- meaning it can be executed multiple
times with the same effect as executing it once.

LLM inference calls are inherently idempotent (calling GPT-4 twice with the same prompt does
not change any state, even though responses may differ). Tool calls may NOT be idempotent:

- Sending an email is NOT idempotent (retrying sends duplicate emails)
- Creating a database record is NOT idempotent without an idempotency key
- Charging a credit card is NOT idempotent
- Reading data IS idempotent
- Updating a record to a specific value IS idempotent (SET status = 'active')
- Incrementing a counter is NOT idempotent (SET count = count + 1)

For non-idempotent operations, use idempotency keys -- unique identifiers that allow the
server to detect and deduplicate retried requests.

---

## 4. Timeout Management

### The Timeout Hierarchy

AI agents need a hierarchy of timeouts, each scoped to a different level of the system:

```
TIMEOUT HIERARCHY

+------------------------------------------------------+
|  TOTAL AGENT RUN TIMEOUT: 120s                       |
|  (Maximum time for the entire agent execution)        |
|                                                       |
|  +--------------------------------------------------+|
|  |  STEP TIMEOUT: 45s                                ||
|  |  (Maximum time for one agent reasoning step)      ||
|  |                                                    ||
|  |  +----------------------------------------------+||
|  |  |  LLM CALL TIMEOUT: 30s                       |||
|  |  |  (Maximum time for one LLM inference call)   |||
|  |  |                                               |||
|  |  |  Includes: network, queue time, inference     |||
|  |  +----------------------------------------------+||
|  |                                                    ||
|  |  +----------------------------------------------+||
|  |  |  TOOL CALL TIMEOUT: 15s                      |||
|  |  |  (Maximum time for one tool execution)       |||
|  |  |                                               |||
|  |  |  Per-tool overrides possible (DB: 5s, API: 10s)|||
|  |  +----------------------------------------------+||
|  +--------------------------------------------------+|
|                                                       |
|  +--------------------------------------------------+|
|  |  STEP TIMEOUT: 45s                                ||
|  |  (Next reasoning step, same budget)               ||
|  +--------------------------------------------------+|
+------------------------------------------------------+

USER-FACING SLA: 30s for first token (streaming)
                 120s for complete response
                 5s for progress update
```

### Per-Operation Timeouts

Each type of operation needs its own timeout:

- **LLM Inference (streaming start):** 10-15s. If you have not received the first token in 15
  seconds, the provider is likely overloaded. Fail fast and try the fallback.
- **LLM Inference (total):** 30-60s. Long-running inferences (large context, complex reasoning)
  can legitimately take 30+ seconds. But cap it.
- **Tool Execution:** 5-15s depending on the tool. A database query should complete in 5s.
  An API call should complete in 10s. A web search might need 15s. Set per-tool timeouts.
- **Total Agent Run:** 60-120s. If the entire agent task has not completed in 2 minutes,
  something is wrong. Fail it, save state, and offer the user an async option.
- **User-Facing SLA:** This is not a timeout but a promise. If you promise the user a response
  in 30 seconds, you need to deliver something in 30 seconds -- even if it is a progress update
  or a partial response.

### Timeout Propagation

Timeouts must propagate. If the total agent run timeout is 120s and you have already spent 90s,
the next LLM call should not have a 30s timeout -- it should have a 30s timeout (120 - 90 = 30s
remaining) or less. This is called a **deadline** -- you propagate the absolute deadline rather
than relative timeouts.

```
TIMEOUT PROPAGATION WITH DEADLINES

Request arrives at T=0, deadline = T+120s

Step 1 starts at T=0:
  Remaining budget: 120s
  LLM call timeout: min(30s, 120s) = 30s
  LLM call completes at T=5s

  Tool call timeout: min(15s, 115s) = 15s
  Tool call completes at T=12s

Step 2 starts at T=12s:
  Remaining budget: 108s
  LLM call timeout: min(30s, 108s) = 30s
  LLM call completes at T=25s

Step 3 starts at T=25s:
  Remaining budget: 95s
  LLM call timeout: min(30s, 95s) = 30s
  ...

Step 8 starts at T=105s:
  Remaining budget: 15s
  LLM call timeout: min(30s, 15s) = 15s  <-- REDUCED
  
  If LLM takes more than 15s, agent run fails with
  "deadline exceeded" error, not an ambiguous timeout.
```

---

## 5. Queue-Based Architecture

### Why Agents Need Queues

Synchronous HTTP request-response does not work for production agents. Here is why:

- Agent execution takes 5s-120s. HTTP connections time out. Load balancers time out. Users
  refresh. Mobile connections drop.
- Agent execution is expensive. You do not want to redo work because a connection dropped.
- Agent execution varies wildly in duration. A simple question takes 2s. A complex one takes
  60s. You cannot size your worker pool for the peak.
- You need to limit concurrency. If 1000 users submit requests simultaneously, you do not
  want 1000 concurrent LLM calls. You want a queue with controlled concurrency.

Queue-based architecture decouples request acceptance from request processing:

```
SYNCHRONOUS vs QUEUE-BASED ARCHITECTURE

Synchronous (prototype):
+--------+     +--------+     +--------+
| Client |---->| Server |---->| LLM    |
|        |<----|        |<----|        |
+--------+     +--------+     +--------+
  (client waits entire time, connection held open)

Queue-Based (production):
+--------+     +--------+     +-------+     +--------+     +--------+
| Client |---->| API    |---->| Queue |---->| Worker |---->| LLM    |
|        |<----|        |     |       |     |        |<----|        |
+--------+     +--------+     +-------+     +--------+     +--------+
  |                                              |
  |  (immediate response: job ID + status URL)   |
  |                                              |
  |  +--------+     +----------+                 |
  +->| Poll / |<----| Results  |<----------------+
     | WS /   |     | Store    |  (worker writes result)
     | Webhook|     +----------+
     +--------+

Benefits:
- Client gets immediate response (202 Accepted)
- Worker processes at its own pace
- Queue provides backpressure (natural rate limiting)
- Failed jobs can be retried without client involvement
- Long-running jobs do not block connections
- Horizontal scaling: add more workers
```

### Async Agent Execution Flow

The complete flow for queue-based agent execution:

```
ASYNC AGENT EXECUTION

1. Client submits request:
   POST /api/agent/run
   { "prompt": "Analyze Q3 revenue trends", "webhookUrl": "https://..." }

2. API validates, creates job, returns immediately:
   202 Accepted
   { "jobId": "job_abc123", "statusUrl": "/api/agent/jobs/job_abc123" }

3. Job enters queue:
   +------+------+------+------+------+
   | job5 | job4 | job3 | job2 | job1 | --> Worker
   +------+------+------+------+------+
   Priority queue: premium users first, then FIFO

4. Worker picks up job:
   - Sets status: "processing"
   - Publishes progress events
   - Executes agent steps
   - Handles retries internally

5. Client monitors progress (choose one):
   a. Polling:  GET /api/agent/jobs/job_abc123
                { "status": "processing", "progress": 60, "currentStep": "analyzing data" }

   b. WebSocket: ws://server/agent/jobs/job_abc123/stream
                 { "type": "progress", "step": 3, "message": "analyzing data" }

   c. SSE:      GET /api/agent/jobs/job_abc123/stream
                data: {"type": "progress", "step": 3, "message": "analyzing data"}

6. Worker completes job:
   - Sets status: "completed"
   - Stores result
   - Sends webhook:
     POST https://client-webhook-url
     { "jobId": "job_abc123", "status": "completed", "result": {...} }

7. Client retrieves result:
   GET /api/agent/jobs/job_abc123
   { "status": "completed", "result": { "analysis": "Q3 revenue..." } }
```

### Job Queue Technologies

For Node.js/TypeScript production agents, these are your primary options:

- **BullMQ (Redis-backed):** The standard for Node.js. Supports priorities, delayed jobs,
  rate limiting, retries, and progress tracking. You already know Redis from MERN stack work.
  Use this for most cases.
- **Amazon SQS:** Managed queue service. No infrastructure to manage. Use for AWS-native
  deployments. Less feature-rich than BullMQ but infinitely scalable.
- **RabbitMQ:** Full-featured message broker. Use when you need complex routing, dead letter
  queues, and message acknowledgment patterns beyond what BullMQ provides.

For this module, we will use BullMQ because it is the most common choice for Node.js/TypeScript
applications and you already understand Redis.

### Webhook Callbacks

When an async agent job completes, you need to notify the client. Webhooks are the standard
pattern:

```
WEBHOOK DELIVERY WITH RETRY

Agent completes job
        |
        v
+-------------------+
| Prepare webhook   |
| payload + sign it |
+-------------------+
        |
        v
+-------------------+     success     +----------+
| POST to webhook   |--------------->| Done     |
| URL with HMAC     |                +----------+
+-------------------+
        |
        | failure (timeout, 5xx)
        v
+-------------------+
| Queue for retry   |
| Attempt 2: 30s    |
| Attempt 3: 120s   |
| Attempt 4: 600s   |
| Attempt 5: 3600s  |
+-------------------+
        |
        | all retries failed
        v
+-------------------+
| Dead letter queue  |
| Alert ops team     |
| Client can poll    |
+-------------------+
```

Webhook security: Always sign webhook payloads with HMAC-SHA256 using a shared secret. The
client verifies the signature to ensure the webhook came from you and was not tampered with.
This is the same pattern Stripe and GitHub use.

---

## 6. Caching Strategies

### Why Caching Matters for Agents

LLM calls are expensive and slow. Caching avoids redundant calls. But caching for AI agents
is more complex than caching for traditional APIs because:

- Two prompts can be semantically identical but textually different ("What is the weather in
  NYC?" vs "Tell me NYC weather"). Traditional exact-match caching misses this.
- Agent responses depend on context (conversation history, retrieved documents, tool results).
  The cache key must include all relevant context.
- LLM responses are non-deterministic. Caching makes them deterministic, which may or may not
  be desirable depending on the use case.
- Cache invalidation is tied to knowledge freshness. A cached answer about stock prices from
  5 minutes ago is stale. A cached answer about Python syntax is fresh for years.

### Caching Layers

```
MULTI-LAYER CACHING FOR AGENTS

Request: "What are the OWASP Top 10 for LLM applications?"

Layer 1: EXACT MATCH CACHE (Redis)
+---------------------------------------------------+
| Key: hash(normalized_prompt + model + params)      |
| Hit rate: 15-30%                                    |
| Latency: <5ms                                       |
| Cost: $0                                             |
| TTL: 1 hour - 24 hours (configurable)               |
|                                                       |
| Best for: Repeated identical queries, FAQ-style       |
+---------------------------------------------------+
  |
  | MISS
  v
Layer 2: SEMANTIC CACHE (Vector DB)
+---------------------------------------------------+
| Key: embedding(prompt)                              |
| Similarity threshold: 0.95                          |
| Hit rate: 10-25% (on top of exact match)            |
| Latency: 20-50ms                                     |
| Cost: Embedding cost (~$0.00001)                     |
| TTL: 1 hour - 24 hours                               |
|                                                       |
| Best for: Paraphrased queries, similar questions      |
| "OWASP Top 10 LLM" matches "What are OWASP Top 10   |
|  for LLM apps?"                                       |
+---------------------------------------------------+
  |
  | MISS
  v
Layer 3: TOOL RESULT CACHE (Redis)
+---------------------------------------------------+
| Key: hash(tool_name + tool_args)                    |
| Hit rate: 20-40% (tool results often reused)        |
| Latency: <5ms                                       |
| Cost: $0                                             |
| TTL: Varies by tool (API: 5min, DB: 1min, static: 1hr)|
|                                                       |
| Best for: Database queries, API calls that do not     |
| change frequently                                     |
+---------------------------------------------------+
  |
  | MISS
  v
Layer 4: LLM CALL (actual inference)
+---------------------------------------------------+
| Provider: OpenAI / Anthropic / etc                   |
| Latency: 500ms - 30s                                |
| Cost: $0.001 - $0.50                                 |
|                                                       |
| Response stored in Layer 1 + Layer 2 for future use  |
+---------------------------------------------------+
```

### Cache Invalidation

The hardest problem in computer science is cache invalidation. For AI agents:

- **Time-based (TTL):** Simple. Set a TTL based on how frequently the data changes. Stock
  prices: 1 minute. News: 15 minutes. Documentation: 24 hours. General knowledge: 7 days.
- **Event-based:** Invalidate when underlying data changes. If a document in your RAG pipeline
  is updated, invalidate cached responses that referenced that document. This requires tracking
  which cache entries depend on which data sources.
- **Version-based:** Tag cache entries with a version. When you update your prompt or model,
  bump the version. Old cache entries are effectively invalidated because the key includes the
  version.
- **Manual:** Provide an admin API to flush specific cache entries or entire cache namespaces.
  You will use this when you discover a cached response is wrong.

### Semantic Cache Design Decisions

Semantic caching introduces a similarity threshold decision. Too high (0.99) and you miss
valid cache hits. Too low (0.80) and you return wrong answers for different questions. The
right threshold depends on your domain:

- **Factual Q&A (0.95+):** "What is the capital of France?" and "capital of France?" are the
  same question. But "capital of France?" and "largest city in France?" are different.
- **Creative tasks (no caching):** Do not cache creative writing, brainstorming, or any task
  where the user expects novel output.
- **Analysis tasks (0.90-0.95):** "Analyze Q3 revenue" and "Q3 revenue analysis" are probably
  the same request. But context matters -- different users may have different data.

---

## 7. Fallback Models

### The Fallback Chain

No single LLM provider is 100% reliable. Production agents need a fallback chain -- an ordered
list of models to try when the primary model is unavailable or too slow.

```
FALLBACK MODEL CHAIN

+------------------+
| Request arrives  |
+------------------+
         |
         v
+------------------+     success     +----------+
| PRIMARY MODEL    |--------------->| Return   |
| GPT-4o           |                | response |
| Cost: $$$        |                +----------+
| Quality: *****   |
+------------------+
         |
         | failure / timeout / circuit open
         v
+------------------+     success     +----------+
| SECONDARY MODEL  |--------------->| Return   |
| Claude 3.5 Sonnet|                | response |
| Cost: $$$        |                | (note:   |
| Quality: *****   |                |  fallback|
+------------------+                |  used)   |
         |                           +----------+
         | failure / timeout / circuit open
         v
+------------------+     success     +----------+
| TERTIARY MODEL   |--------------->| Return   |
| GPT-4o-mini      |                | response |
| Cost: $           |                | (note:   |
| Quality: ***     |                |  degraded|
+------------------+                |  quality)|
         |                           +----------+
         | failure / timeout / circuit open
         v
+------------------+     success     +----------+
| LOCAL MODEL      |--------------->| Return   |
| Ollama / LMStudio|                | response |
| Cost: $0          |                | (note:   |
| Quality: **      |                |  minimal |
+------------------+                |  quality)|
         |                           +----------+
         | failure
         v
+------------------+
| STATIC FALLBACK  |
| Pre-written       |
| responses or     |
| "Service unavail" |
+------------------+
```

### Model Routing Considerations

Fallback is not just "try the next model." Different models have different capabilities:

- **Prompt format:** OpenAI uses `messages` with `role: "system"`. Anthropic uses `system`
  as a separate parameter. Some models do not support system prompts at all. Your fallback
  logic needs prompt adaptation.
- **Tool calling format:** OpenAI uses `tools` with JSON Schema. Anthropic uses a similar but
  not identical format. If your agent uses tools, your fallback needs to translate tool
  definitions.
- **Context window:** Your primary model might have 128k tokens. Your fallback might have 32k.
  If the request requires 50k tokens of context, the fallback will fail. You need to truncate
  or summarize context before falling back.
- **Quality differences:** Falling back from GPT-4o to GPT-4o-mini means accepting lower
  quality. For some tasks (simple Q&A), this is fine. For others (complex analysis), the
  fallback response might be worse than no response. You need quality-aware fallback.

### Automatic Failover

Automatic failover should be transparent to the user but visible to the ops team:

```
FAILOVER DECISION TREE

Is the primary model available?
  |
  +-- YES: Is the circuit breaker closed?
  |    |
  |    +-- YES: Use primary model.
  |    |         Did it succeed?
  |    |           +-- YES: Return response.
  |    |           +-- NO:  Record failure. Retry? (check retry budget)
  |    |                      +-- YES: Retry primary.
  |    |                      +-- NO:  Fall to secondary.
  |    |
  |    +-- NO (circuit open): Skip to secondary.
  |
  +-- NO (provider down): Skip to secondary.

At each fallback level:
  1. Adapt the prompt for the target model
  2. Adjust parameters (temperature, max_tokens)
  3. Truncate context if needed
  4. Log the failover event with reason
  5. Add metadata to response: { model_used, was_fallback, fallback_reason }
```

---

## 8. Error Handling

### Error Taxonomy for Agents

Not all errors are equal. Production agents need to classify errors into categories and handle
each category differently:

```
AGENT ERROR TAXONOMY

+--------------------+-------------------------------------------+------------------+
| Category           | Examples                                  | Action           |
+--------------------+-------------------------------------------+------------------+
| RETRIABLE          | 429 Rate Limited                          | Retry with       |
| (transient)        | 500 Internal Server Error                 | exponential      |
|                    | 502 Bad Gateway                           | backoff          |
|                    | 503 Service Unavailable                   |                  |
|                    | ECONNRESET, ETIMEDOUT                     |                  |
|                    | Network timeout                           |                  |
+--------------------+-------------------------------------------+------------------+
| FALLBACK           | Provider outage (sustained 503)           | Switch to        |
| (provider issue)   | Circuit breaker open                      | fallback model   |
|                    | Model deprecated/removed                  | or provider      |
|                    | Region unavailable                        |                  |
+--------------------+-------------------------------------------+------------------+
| CLIENT ERROR       | 400 Bad Request (malformed prompt)        | Return error     |
| (user/caller)      | 401 Unauthorized (bad API key)            | to caller,       |
|                    | 403 Forbidden (insufficient permissions)  | do NOT retry     |
|                    | 404 Not Found (wrong endpoint)            |                  |
|                    | 422 Unprocessable (validation failure)    |                  |
+--------------------+-------------------------------------------+------------------+
| PARTIAL            | LLM returned malformed JSON               | Retry with       |
| (agent-specific)   | Tool returned unexpected format           | prompt repair    |
|                    | Agent entered infinite loop               | or structured    |
|                    | Context window exceeded                   | recovery         |
|                    | Output failed validation                  |                  |
+--------------------+-------------------------------------------+------------------+
| FATAL              | Out of memory                             | Fail immediately |
| (unrecoverable)    | Disk full                                 | Alert ops team   |
|                    | Configuration error                       | Do NOT retry     |
|                    | License/billing issue                     |                  |
|                    | Data corruption                           |                  |
+--------------------+-------------------------------------------+------------------+
| COST               | Per-request cost limit exceeded            | Fail with cost   |
| (budget)           | Per-user daily budget exhausted            | explanation      |
|                    | Per-tenant monthly limit reached           | Offer cheaper    |
|                    |                                           | alternative      |
+--------------------+-------------------------------------------+------------------+
```

### Error Recovery Strategies

**Retry with prompt repair:** When an LLM returns malformed JSON, do not just retry with the
same prompt. Retry with the malformed output included and an instruction to fix it. This gives
the model context about what went wrong.

**Partial result recovery:** When an agent completes 3 of 5 steps and fails on step 4, save
the partial result. Return it to the user with a note: "I completed the first three parts of
your analysis but could not finish the competitive analysis section due to a temporary service
issue. Here is what I have so far..." This is infinitely better than returning nothing.

**Graceful failure messages:** Never show the user a raw error. Transform every error into a
user-friendly message that explains what happened and what they can do about it.

```
BAD ERROR MESSAGES:
  "Error: ECONNRESET"
  "500 Internal Server Error"
  "TypeError: Cannot read properties of undefined"
  "Rate limit exceeded: 429"

GOOD ERROR MESSAGES:
  "I'm taking a bit longer than usual to process your request. I'll have 
   an answer for you shortly."  (for timeout, with retry in progress)
  
  "I wasn't able to access the sales database right now, but I can answer 
   your question using the data I already have. The numbers might be from 
   yesterday rather than real-time."  (for tool failure, with degradation)
  
  "Your request requires more processing than I can handle in one go. I've 
   started working on it in the background and will notify you when it's 
   ready. [Check status]"  (for long-running task, with async handoff)
  
  "I've used my daily analysis budget for your account. I can still answer 
   simple questions, or you can upgrade for unlimited analysis."  (for cost 
   limit, with clear next step)
```

---

## 9. Rate Limiting and Throttling

### Why Agent Rate Limiting Is Different

Traditional API rate limiting protects your server. Agent rate limiting protects your wallet.
Every request that reaches your LLM provider costs money. A single abusive user can run up
thousands of dollars in API costs in minutes.

You need rate limiting at multiple levels:

```
RATE LIMITING LAYERS

Layer 1: API Gateway (requests per second)
+------------------------------------------------------+
| Nginx / AWS API Gateway / Cloudflare                  |
| Limit: 100 requests/second per IP                     |
| Purpose: DDoS protection, basic abuse prevention      |
+------------------------------------------------------+
         |
         v
Layer 2: Application (requests per user per window)
+------------------------------------------------------+
| Express middleware                                     |
| Limit: 20 requests/minute per user                    |
|        100 requests/hour per user                     |
|        500 requests/day per user                      |
| Purpose: Per-user fairness, abuse prevention          |
+------------------------------------------------------+
         |
         v
Layer 3: Cost-Based (tokens/cost per user per window)
+------------------------------------------------------+
| Agent middleware                                       |
| Limit: 100k tokens/hour per user                      |
|        $5/day per user                                |
|        $50/month per user                             |
| Purpose: Cost control, budget protection              |
+------------------------------------------------------+
         |
         v
Layer 4: Provider Rate Limit Handling
+------------------------------------------------------+
| LLM client wrapper                                    |
| Handles: 429 responses from provider                  |
| Strategy: Queue + backoff, respect Retry-After header |
| Purpose: Stay within provider limits, fair sharing    |
+------------------------------------------------------+
         |
         v
Layer 5: Concurrency Limiting
+------------------------------------------------------+
| Worker pool / semaphore                               |
| Limit: 10 concurrent LLM calls                       |
| Purpose: Prevent overwhelming provider, control costs |
+------------------------------------------------------+
```

### Token Bucket Algorithm

The token bucket is the most common rate limiting algorithm. It allows bursts while enforcing
an average rate.

```
TOKEN BUCKET

Bucket capacity: 10 tokens
Refill rate: 1 token/second

T=0:  Bucket: [##########] 10/10
      Request 1: allowed, consume 1 token
      Bucket: [######### ] 9/10

T=0:  Request 2: allowed (burst)
      Bucket: [########  ] 8/10

T=0:  Request 3: allowed (burst)
      Bucket: [#######   ] 7/10

      ... (7 more requests at T=0, all allowed)

T=0:  Bucket: [          ] 0/10
      Request 11: DENIED (429 Too Many Requests)

T=1:  Bucket: [#         ] 1/10 (1 token refilled)
      Request 12: allowed
      Bucket: [          ] 0/10

T=2:  Bucket: [#         ] 1/10
      ...
```

### Sliding Window

The sliding window algorithm provides smoother rate limiting than fixed windows. A fixed
window of "100 requests per minute" allows 100 requests at :59 and 100 more at :00 -- 200
requests in 2 seconds. A sliding window counts requests in the last 60 seconds from the
current moment, preventing this edge case.

### Backpressure

When your system is overloaded, backpressure is the mechanism that signals upstream to slow
down. For agents:

- **Queue depth:** When the job queue exceeds a threshold, return 503 to new requests. The
  client knows to back off. This is better than accepting requests you cannot process.
- **Response time degradation:** When average response time exceeds your SLA, start rejecting
  lower-priority requests to preserve capacity for higher-priority ones.
- **Provider capacity:** When you are approaching your provider rate limit, throttle new
  requests proactively rather than waiting for 429s.

---

## 10. Configuration Management

### Feature Flags for Agents

Feature flags let you change agent behavior without deploying new code. For AI agents, feature
flags control:

```
FEATURE FLAGS FOR AGENTS

+---------------------------------------------------+
| Flag                    | Type    | Example        |
+---------------------------------------------------+
| model_primary           | string  | "gpt-4o"      |
| model_fallback          | string  | "claude-3.5"  |
| enable_tools            | boolean | true           |
| max_agent_steps         | number  | 10             |
| temperature             | number  | 0.7            |
| enable_semantic_cache   | boolean | true           |
| cache_ttl_seconds       | number  | 3600           |
| retry_max_attempts      | number  | 3              |
| circuit_breaker_threshold| number | 5              |
| cost_limit_per_request  | number  | 1.0            |
| enable_streaming        | boolean | true           |
| fallback_enabled        | boolean | true           |
| degradation_level       | number  | 0              |
| enable_rag              | boolean | true           |
| rag_top_k               | number  | 5              |
+---------------------------------------------------+
```

### A/B Testing Prompts

You want to know if Prompt A produces better results than Prompt B. A/B testing for agents:

1. Define the variants (Prompt A, Prompt B)
2. Route a percentage of traffic to each variant (50/50 or 90/10 for cautious rollout)
3. Measure success metrics (user satisfaction, task completion, cost, latency)
4. Reach statistical significance
5. Roll out the winner

This is the same A/B testing framework you know from web development, applied to prompts
and model configurations.

### Dynamic Model Selection

Instead of a static model choice, select the model dynamically based on the request:

```
DYNAMIC MODEL SELECTION

Request arrives
     |
     v
+-------------------+
| Classify request  |
| complexity        |
+-------------------+
     |
     +-- Simple (FAQ, greeting, simple lookup)
     |    --> GPT-4o-mini ($0.15/1M tokens)
     |    --> Expected latency: 500ms
     |
     +-- Medium (analysis, summarization, multi-step)
     |    --> GPT-4o ($2.50/1M tokens)
     |    --> Expected latency: 2-5s
     |
     +-- Complex (reasoning, code gen, multi-tool)
     |    --> Claude Opus ($15/1M tokens) or o3 ($10/1M tokens)
     |    --> Expected latency: 5-30s
     |
     +-- Cost-sensitive (user on free tier)
          --> GPT-4o-mini or cached response
          --> Expected latency: 200ms-1s

Result: 70% of requests use the cheapest model.
        25% use the mid-tier model.
        5% use the premium model.
        Average cost drops 60% with minimal quality impact.
```

### Environment-Based Configuration

Different environments need different configurations:

```
ENVIRONMENT CONFIGURATION

Development:
  - Model: GPT-4o-mini (cheap)
  - Rate limits: None
  - Caching: Disabled
  - Timeouts: Long (for debugging)
  - Logging: Verbose
  - Feature flags: All features enabled

Staging:
  - Model: Same as production
  - Rate limits: Production values
  - Caching: Enabled
  - Timeouts: Production values
  - Logging: Production values
  - Feature flags: Match production

Production:
  - Model: GPT-4o (primary) + fallback chain
  - Rate limits: Strict
  - Caching: Enabled with monitoring
  - Timeouts: Strict
  - Logging: Structured, sampled
  - Feature flags: Controlled rollout
```

---

## 11. Code Examples

### Beginner: Retry Wrapper with Exponential Backoff and Jitter

This example builds a production-quality retry wrapper that handles the most common failure
modes when calling LLM providers.

```typescript
// production/retry.ts
// Beginner: Retry wrapper with exponential backoff and jitter

// -------------------------------------------------------
// This retry wrapper handles:
// 1. Exponential backoff with full jitter
// 2. Retry budget (percentage-based, not fixed count)
// 3. Error classification (retry only retriable errors)
// 4. Respect for Retry-After headers
// 5. Detailed logging for observability
//
// As a MERN dev, think of this like your Axios retry
// interceptor, but purpose-built for LLM API calls where
// retry behavior has significant cost implications.
// -------------------------------------------------------

// -------------------------------------------------------
// Types
// -------------------------------------------------------

interface RetryConfig {
  maxAttempts: number;         // Maximum retry attempts (default: 3)
  baseDelayMs: number;         // Base delay in milliseconds (default: 1000)
  maxDelayMs: number;          // Maximum delay cap (default: 30000)
  jitterStrategy: "full" | "equal" | "decorrelated";
  retryBudgetPercent: number;  // Max % of requests that can be retries (default: 10)
  retryableStatusCodes: Set<number>;
  retryableErrorCodes: Set<string>;
  onRetry?: (attempt: number, error: Error, delayMs: number) => void;
}

interface RetryState {
  totalRequests: number;
  totalRetries: number;
  windowStartMs: number;
  windowDurationMs: number;   // Budget window (default: 60000 = 1 minute)
}

interface RetryResult<T> {
  result: T;
  attempts: number;
  totalDelayMs: number;
  finalProvider?: string;
}

// -------------------------------------------------------
// Default configuration
// -------------------------------------------------------

const DEFAULT_CONFIG: RetryConfig = {
  maxAttempts: 3,
  baseDelayMs: 1000,
  maxDelayMs: 30000,
  jitterStrategy: "full",
  retryBudgetPercent: 10,
  retryableStatusCodes: new Set([429, 500, 502, 503, 504]),
  retryableErrorCodes: new Set([
    "ECONNRESET",
    "ETIMEDOUT",
    "ECONNREFUSED",
    "EPIPE",
    "EAI_AGAIN",       // DNS resolution failed (transient)
    "UND_ERR_SOCKET",  // Undici socket error
  ]),
};

// -------------------------------------------------------
// Retry budget tracker
// -------------------------------------------------------
// The retry budget prevents retry amplification during
// outages. Instead of a fixed retry count per request,
// we limit the total percentage of retries across all
// requests in a time window.
//
// Example: 10% budget, 100 requests/minute = max 10 retries
// This prevents the thundering herd problem where all
// clients retry simultaneously during an outage.
// -------------------------------------------------------

class RetryBudget {
  private state: RetryState = {
    totalRequests: 0,
    totalRetries: 0,
    windowStartMs: Date.now(),
    windowDurationMs: 60_000,
  };

  canRetry(): boolean {
    this.maybeResetWindow();

    if (this.state.totalRequests === 0) return true;

    const retryPercent =
      (this.state.totalRetries / this.state.totalRequests) * 100;

    return retryPercent < DEFAULT_CONFIG.retryBudgetPercent;
  }

  recordRequest(): void {
    this.maybeResetWindow();
    this.state.totalRequests++;
  }

  recordRetry(): void {
    this.state.totalRetries++;
  }

  private maybeResetWindow(): void {
    const now = Date.now();
    if (now - this.state.windowStartMs > this.state.windowDurationMs) {
      this.state = {
        totalRequests: 0,
        totalRetries: 0,
        windowStartMs: now,
        windowDurationMs: this.state.windowDurationMs,
      };
    }
  }
}

// -------------------------------------------------------
// Error classification
// -------------------------------------------------------
// This is critical: retrying a 400 Bad Request is pointless
// and wasteful. Retrying a 429 Rate Limited is correct.
// Retrying a 500 Internal Server Error is usually correct.
// Retrying a 401 Unauthorized will never succeed.
// -------------------------------------------------------

function isRetriableError(error: unknown, config: RetryConfig): boolean {
  if (error instanceof Error) {
    // Check for network-level error codes (like ECONNRESET)
    const code = (error as NodeJS.ErrnoException).code;
    if (code && config.retryableErrorCodes.has(code)) {
      return true;
    }

    // Check for HTTP status codes
    const status = (error as any).status || (error as any).statusCode;
    if (status && config.retryableStatusCodes.has(status)) {
      return true;
    }

    // Check for timeout errors
    if (error.message.includes("timeout") || error.message.includes("TIMEOUT")) {
      return true;
    }

    // Check for Anthropic overloaded error
    if (error.message.includes("overloaded")) {
      return true;
    }
  }

  return false;
}

// -------------------------------------------------------
// Delay calculation with jitter
// -------------------------------------------------------

function calculateDelay(
  attempt: number,
  config: RetryConfig,
  previousDelay?: number
): number {
  const baseDelay = Math.min(
    config.baseDelayMs * Math.pow(2, attempt),
    config.maxDelayMs
  );

  switch (config.jitterStrategy) {
    case "full":
      // Full jitter: random between 0 and calculated delay
      // Best distribution, prevents thundering herd
      return Math.random() * baseDelay;

    case "equal":
      // Equal jitter: half the delay + random half
      // Guarantees minimum delay of baseDelay/2
      return baseDelay / 2 + Math.random() * (baseDelay / 2);

    case "decorrelated":
      // Decorrelated jitter: based on previous delay
      // Produces a natural backoff curve
      const prev = previousDelay || config.baseDelayMs;
      return Math.min(
        config.maxDelayMs,
        Math.random() * (prev * 3 - config.baseDelayMs) + config.baseDelayMs
      );

    default:
      return baseDelay;
  }
}

// -------------------------------------------------------
// Extract Retry-After header value
// -------------------------------------------------------
// LLM providers often include Retry-After headers in 429
// responses. Always respect these -- the provider is
// telling you exactly when to retry.
// -------------------------------------------------------

function getRetryAfterMs(error: unknown): number | null {
  const retryAfter = (error as any)?.headers?.["retry-after"];
  if (!retryAfter) return null;

  // Retry-After can be seconds (integer) or HTTP-date
  const seconds = parseInt(retryAfter, 10);
  if (!isNaN(seconds)) {
    return seconds * 1000;
  }

  // Try parsing as HTTP-date
  const date = new Date(retryAfter);
  if (!isNaN(date.getTime())) {
    return Math.max(0, date.getTime() - Date.now());
  }

  return null;
}

// -------------------------------------------------------
// Sleep utility
// -------------------------------------------------------

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

// -------------------------------------------------------
// Main retry wrapper
// -------------------------------------------------------
// Usage:
//   const result = await withRetry(
//     () => openai.chat.completions.create({ ... }),
//     { maxAttempts: 3, baseDelayMs: 1000 }
//   );
// -------------------------------------------------------

const globalBudget = new RetryBudget();

async function withRetry<T>(
  fn: () => Promise<T>,
  config: Partial<RetryConfig> = {}
): Promise<RetryResult<T>> {
  const mergedConfig: RetryConfig = { ...DEFAULT_CONFIG, ...config };

  globalBudget.recordRequest();

  let lastError: Error | undefined;
  let totalDelayMs = 0;
  let previousDelay: number | undefined;

  for (let attempt = 0; attempt <= mergedConfig.maxAttempts; attempt++) {
    try {
      const result = await fn();
      return {
        result,
        attempts: attempt + 1,
        totalDelayMs,
      };
    } catch (error) {
      lastError = error instanceof Error ? error : new Error(String(error));

      // Do not retry if this is not a retriable error
      if (!isRetriableError(error, mergedConfig)) {
        throw new AgentError(
          `Non-retriable error: ${lastError.message}`,
          "CLIENT_ERROR",
          false,
          { attempt, originalError: lastError }
        );
      }

      // Do not retry if we have exhausted attempts
      if (attempt >= mergedConfig.maxAttempts) {
        break;
      }

      // Do not retry if the retry budget is exhausted
      if (!globalBudget.canRetry()) {
        throw new AgentError(
          `Retry budget exhausted. Original error: ${lastError.message}`,
          "RETRY_BUDGET_EXHAUSTED",
          false,
          { attempt, originalError: lastError }
        );
      }

      // Calculate delay (respect Retry-After if present)
      const retryAfterMs = getRetryAfterMs(error);
      const calculatedDelay = calculateDelay(attempt, mergedConfig, previousDelay);
      const delayMs = retryAfterMs
        ? Math.max(retryAfterMs, calculatedDelay)
        : calculatedDelay;

      previousDelay = delayMs;
      totalDelayMs += delayMs;

      // Log the retry
      mergedConfig.onRetry?.(attempt + 1, lastError, delayMs);
      console.warn(
        `[Retry] Attempt ${attempt + 1}/${mergedConfig.maxAttempts} ` +
        `failed: ${lastError.message}. ` +
        `Retrying in ${Math.round(delayMs)}ms...`
      );

      globalBudget.recordRetry();
      await sleep(delayMs);
    }
  }

  throw new AgentError(
    `All ${mergedConfig.maxAttempts + 1} attempts failed. ` +
    `Last error: ${lastError?.message}`,
    "MAX_RETRIES_EXCEEDED",
    false,
    { totalAttempts: mergedConfig.maxAttempts + 1, totalDelayMs, lastError }
  );
}

// -------------------------------------------------------
// Custom error class for structured error handling
// -------------------------------------------------------

class AgentError extends Error {
  constructor(
    message: string,
    public readonly code: string,
    public readonly retriable: boolean,
    public readonly metadata?: Record<string, unknown>
  ) {
    super(message);
    this.name = "AgentError";
  }
}

// -------------------------------------------------------
// Usage example
// -------------------------------------------------------

async function exampleUsage() {
  // Simple retry around an LLM call
  const { result, attempts, totalDelayMs } = await withRetry(
    async () => {
      // Replace with your actual LLM client call
      const response = await fetch("https://api.openai.com/v1/chat/completions", {
        method: "POST",
        headers: {
          "Authorization": `Bearer ${process.env.OPENAI_API_KEY}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          model: "gpt-4o",
          messages: [{ role: "user", content: "Hello" }],
        }),
      });

      if (!response.ok) {
        const error: any = new Error(`HTTP ${response.status}`);
        error.status = response.status;
        error.headers = Object.fromEntries(response.headers.entries());
        throw error;
      }

      return response.json();
    },
    {
      maxAttempts: 3,
      baseDelayMs: 1000,
      maxDelayMs: 30000,
      jitterStrategy: "full",
      onRetry: (attempt, error, delay) => {
        console.log(`Retry ${attempt}: ${error.message} (waiting ${delay}ms)`);
      },
    }
  );

  console.log(`Success after ${attempts} attempt(s), ${totalDelayMs}ms total delay`);
}

export { withRetry, RetryConfig, RetryResult, AgentError, RetryBudget };
```

### Intermediate: Circuit Breaker with Fallback Model Chain

This example combines a circuit breaker with a fallback model chain. When the primary model
trips the circuit breaker, requests automatically route to the next model in the chain.

```typescript
// production/circuit-breaker-fallback.ts
// Intermediate: Circuit breaker + fallback model chain

// -------------------------------------------------------
// This example combines two critical production patterns:
//
// 1. Circuit Breaker: Stops sending requests to a failing
//    provider, giving it time to recover.
//
// 2. Fallback Chain: When the primary model is unavailable,
//    automatically routes to the next model in the chain
//    with prompt adaptation.
//
// As a MERN dev, think of this like database failover --
// your app has a primary MongoDB and a secondary replica.
// When the primary is down, reads go to the secondary.
// This is the same pattern but for LLM providers.
// -------------------------------------------------------

import { withRetry, AgentError } from "./retry";

// -------------------------------------------------------
// Circuit Breaker
// -------------------------------------------------------

type CircuitState = "CLOSED" | "OPEN" | "HALF_OPEN";

interface CircuitBreakerConfig {
  failureThreshold: number;    // Failures before opening (default: 5)
  resetTimeoutMs: number;      // Time before trying again (default: 30000)
  halfOpenMaxAttempts: number;  // Probes in half-open state (default: 1)
  monitorWindowMs: number;     // Window for counting failures (default: 60000)
}

interface CircuitBreakerMetrics {
  state: CircuitState;
  failures: number;
  successes: number;
  lastFailureTime: number | null;
  lastSuccessTime: number | null;
  stateChangedAt: number;
  totalTrips: number;          // How many times the circuit has opened
}

class CircuitBreaker {
  private state: CircuitState = "CLOSED";
  private failures: number = 0;
  private successes: number = 0;
  private lastFailureTime: number | null = null;
  private lastSuccessTime: number | null = null;
  private stateChangedAt: number = Date.now();
  private totalTrips: number = 0;
  private failureTimestamps: number[] = [];

  constructor(
    private readonly name: string,
    private readonly config: CircuitBreakerConfig = {
      failureThreshold: 5,
      resetTimeoutMs: 30_000,
      halfOpenMaxAttempts: 1,
      monitorWindowMs: 60_000,
    }
  ) {}

  // -------------------------------------------------------
  // Check if a request is allowed through the circuit
  // -------------------------------------------------------

  canExecute(): boolean {
    switch (this.state) {
      case "CLOSED":
        return true;

      case "OPEN":
        // Check if reset timeout has elapsed
        if (Date.now() - this.stateChangedAt >= this.config.resetTimeoutMs) {
          this.transitionTo("HALF_OPEN");
          return true; // Allow one probe request
        }
        return false;

      case "HALF_OPEN":
        // Allow limited requests in half-open state
        return true;

      default:
        return false;
    }
  }

  // -------------------------------------------------------
  // Record a successful execution
  // -------------------------------------------------------

  recordSuccess(): void {
    this.successes++;
    this.lastSuccessTime = Date.now();

    if (this.state === "HALF_OPEN") {
      // Probe succeeded, close the circuit
      this.transitionTo("CLOSED");
      this.failures = 0;
      this.failureTimestamps = [];
      console.log(`[CircuitBreaker:${this.name}] Circuit CLOSED (probe succeeded)`);
    }
  }

  // -------------------------------------------------------
  // Record a failed execution
  // -------------------------------------------------------

  recordFailure(): void {
    this.failures++;
    this.lastFailureTime = Date.now();
    this.failureTimestamps.push(Date.now());

    // Remove failures outside the monitoring window
    const windowStart = Date.now() - this.config.monitorWindowMs;
    this.failureTimestamps = this.failureTimestamps.filter((t) => t > windowStart);

    if (this.state === "HALF_OPEN") {
      // Probe failed, re-open the circuit with longer timeout
      this.transitionTo("OPEN");
      // Double the reset timeout on repeated failures (capped at 5 minutes)
      this.config.resetTimeoutMs = Math.min(
        this.config.resetTimeoutMs * 2,
        300_000
      );
      console.warn(
        `[CircuitBreaker:${this.name}] Circuit OPENED ` +
        `(probe failed, next retry in ${this.config.resetTimeoutMs}ms)`
      );
    } else if (this.state === "CLOSED") {
      // Check if failures in window exceed threshold
      if (this.failureTimestamps.length >= this.config.failureThreshold) {
        this.transitionTo("OPEN");
        this.totalTrips++;
        console.warn(
          `[CircuitBreaker:${this.name}] Circuit OPENED ` +
          `(${this.failureTimestamps.length} failures in ` +
          `${this.config.monitorWindowMs}ms window)`
        );
      }
    }
  }

  // -------------------------------------------------------
  // State transition
  // -------------------------------------------------------

  private transitionTo(newState: CircuitState): void {
    const oldState = this.state;
    this.state = newState;
    this.stateChangedAt = Date.now();
    console.log(
      `[CircuitBreaker:${this.name}] ${oldState} -> ${newState}`
    );
  }

  // -------------------------------------------------------
  // Get current metrics (for monitoring dashboards)
  // -------------------------------------------------------

  getMetrics(): CircuitBreakerMetrics {
    return {
      state: this.state,
      failures: this.failures,
      successes: this.successes,
      lastFailureTime: this.lastFailureTime,
      lastSuccessTime: this.lastSuccessTime,
      stateChangedAt: this.stateChangedAt,
      totalTrips: this.totalTrips,
    };
  }
}

// -------------------------------------------------------
// Model Provider Abstraction
// -------------------------------------------------------
// Each model in the fallback chain has its own configuration,
// circuit breaker, and prompt adaptation logic.
// -------------------------------------------------------

interface ModelProviderConfig {
  name: string;
  provider: "openai" | "anthropic" | "local";
  model: string;
  apiKey: string;
  baseUrl?: string;
  maxTokens: number;
  contextWindow: number;
  costPer1kInputTokens: number;
  costPer1kOutputTokens: number;
  circuitBreakerConfig?: CircuitBreakerConfig;
}

interface ChatMessage {
  role: "system" | "user" | "assistant";
  content: string;
}

interface ChatCompletionResult {
  content: string;
  model: string;
  provider: string;
  wasFallback: boolean;
  fallbackReason?: string;
  tokensUsed: { input: number; output: number };
  latencyMs: number;
  cost: number;
}

class ModelProvider {
  private circuitBreaker: CircuitBreaker;

  constructor(private config: ModelProviderConfig) {
    this.circuitBreaker = new CircuitBreaker(
      `${config.provider}/${config.model}`,
      config.circuitBreakerConfig
    );
  }

  get name(): string {
    return this.config.name;
  }

  get model(): string {
    return this.config.model;
  }

  get contextWindow(): number {
    return this.config.contextWindow;
  }

  isAvailable(): boolean {
    return this.circuitBreaker.canExecute();
  }

  getCircuitMetrics(): CircuitBreakerMetrics {
    return this.circuitBreaker.getMetrics();
  }

  // -------------------------------------------------------
  // Adapt messages for the specific provider
  // -------------------------------------------------------
  // OpenAI and Anthropic have different message formats.
  // When falling back from one to the other, we need to
  // adapt the prompt format.
  // -------------------------------------------------------

  private adaptMessages(messages: ChatMessage[]): any {
    switch (this.config.provider) {
      case "openai":
        return {
          model: this.config.model,
          messages: messages.map((m) => ({
            role: m.role,
            content: m.content,
          })),
          max_tokens: this.config.maxTokens,
        };

      case "anthropic":
        // Anthropic separates system from messages
        const systemMsg = messages.find((m) => m.role === "system");
        const nonSystemMsgs = messages.filter((m) => m.role !== "system");
        return {
          model: this.config.model,
          system: systemMsg?.content || "",
          messages: nonSystemMsgs.map((m) => ({
            role: m.role === "assistant" ? "assistant" : "user",
            content: m.content,
          })),
          max_tokens: this.config.maxTokens,
        };

      case "local":
        // Local models (Ollama) use OpenAI-compatible format
        return {
          model: this.config.model,
          messages: messages.map((m) => ({
            role: m.role,
            content: m.content,
          })),
        };

      default:
        throw new Error(`Unknown provider: ${this.config.provider}`);
    }
  }

  // -------------------------------------------------------
  // Execute a chat completion with circuit breaker
  // -------------------------------------------------------

  async complete(messages: ChatMessage[]): Promise<ChatCompletionResult> {
    if (!this.circuitBreaker.canExecute()) {
      throw new AgentError(
        `Circuit breaker OPEN for ${this.config.name}`,
        "CIRCUIT_OPEN",
        false,
        { provider: this.config.provider, model: this.config.model }
      );
    }

    const startTime = Date.now();

    try {
      const body = this.adaptMessages(messages);
      const baseUrl =
        this.config.baseUrl || this.getDefaultBaseUrl();

      const response = await fetch(`${baseUrl}/chat/completions`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...this.getAuthHeaders(),
        },
        body: JSON.stringify(body),
        signal: AbortSignal.timeout(30_000), // 30s per-call timeout
      });

      if (!response.ok) {
        const error: any = new Error(`HTTP ${response.status} from ${this.config.name}`);
        error.status = response.status;
        error.headers = Object.fromEntries(response.headers.entries());
        throw error;
      }

      const data = await response.json();
      const latencyMs = Date.now() - startTime;

      // Extract token usage (format varies by provider)
      const tokensUsed = this.extractTokenUsage(data);
      const cost = this.calculateCost(tokensUsed);

      this.circuitBreaker.recordSuccess();

      return {
        content: this.extractContent(data),
        model: this.config.model,
        provider: this.config.provider,
        wasFallback: false, // Caller sets this
        tokensUsed,
        latencyMs,
        cost,
      };
    } catch (error) {
      this.circuitBreaker.recordFailure();
      throw error;
    }
  }

  private getDefaultBaseUrl(): string {
    switch (this.config.provider) {
      case "openai":
        return "https://api.openai.com/v1";
      case "anthropic":
        return "https://api.anthropic.com/v1";
      case "local":
        return "http://localhost:11434/v1";
      default:
        throw new Error(`No default URL for provider: ${this.config.provider}`);
    }
  }

  private getAuthHeaders(): Record<string, string> {
    switch (this.config.provider) {
      case "openai":
        return { Authorization: `Bearer ${this.config.apiKey}` };
      case "anthropic":
        return {
          "x-api-key": this.config.apiKey,
          "anthropic-version": "2024-10-22",
        };
      case "local":
        return {};
      default:
        return {};
    }
  }

  private extractContent(data: any): string {
    // OpenAI format
    if (data.choices?.[0]?.message?.content) {
      return data.choices[0].message.content;
    }
    // Anthropic format
    if (data.content?.[0]?.text) {
      return data.content[0].text;
    }
    throw new Error("Could not extract content from response");
  }

  private extractTokenUsage(data: any): { input: number; output: number } {
    // OpenAI format
    if (data.usage) {
      return {
        input: data.usage.prompt_tokens || 0,
        output: data.usage.completion_tokens || 0,
      };
    }
    return { input: 0, output: 0 };
  }

  private calculateCost(tokens: { input: number; output: number }): number {
    return (
      (tokens.input / 1000) * this.config.costPer1kInputTokens +
      (tokens.output / 1000) * this.config.costPer1kOutputTokens
    );
  }
}

// -------------------------------------------------------
// Fallback Chain
// -------------------------------------------------------
// The chain tries each model in order. If a model's circuit
// breaker is open, it skips to the next one. If a model
// fails, it records the failure and tries the next one.
// -------------------------------------------------------

class FallbackChain {
  private providers: ModelProvider[] = [];

  constructor(configs: ModelProviderConfig[]) {
    this.providers = configs.map((c) => new ModelProvider(c));
  }

  async complete(messages: ChatMessage[]): Promise<ChatCompletionResult> {
    const errors: Array<{ provider: string; error: string }> = [];

    for (let i = 0; i < this.providers.length; i++) {
      const provider = this.providers[i];
      const isFallback = i > 0;

      // Skip providers with open circuit breakers
      if (!provider.isAvailable()) {
        errors.push({
          provider: provider.name,
          error: "Circuit breaker OPEN",
        });
        console.warn(
          `[FallbackChain] Skipping ${provider.name} (circuit open)`
        );
        continue;
      }

      try {
        // Truncate context if it exceeds the provider's window
        const adjustedMessages = this.truncateForProvider(messages, provider);

        // Try with retry wrapper
        const { result } = await withRetry(
          () => provider.complete(adjustedMessages),
          {
            maxAttempts: isFallback ? 1 : 2, // Fewer retries for fallbacks
            baseDelayMs: 1000,
          }
        );

        // Mark as fallback if not the primary
        result.wasFallback = isFallback;
        if (isFallback) {
          result.fallbackReason = errors
            .map((e) => `${e.provider}: ${e.error}`)
            .join("; ");
        }

        if (isFallback) {
          console.warn(
            `[FallbackChain] Used fallback: ${provider.name}. ` +
            `Reason: ${result.fallbackReason}`
          );
        }

        return result;
      } catch (error) {
        const errorMsg = error instanceof Error ? error.message : String(error);
        errors.push({ provider: provider.name, error: errorMsg });
        console.error(
          `[FallbackChain] ${provider.name} failed: ${errorMsg}`
        );
      }
    }

    // All providers failed
    throw new AgentError(
      `All ${this.providers.length} providers failed: ` +
      errors.map((e) => `${e.provider}: ${e.error}`).join("; "),
      "ALL_PROVIDERS_FAILED",
      false,
      { errors }
    );
  }

  // -------------------------------------------------------
  // Truncate messages if they exceed the provider's context
  // -------------------------------------------------------

  private truncateForProvider(
    messages: ChatMessage[],
    provider: ModelProvider
  ): ChatMessage[] {
    // Rough token estimate: 1 token ~ 4 characters
    const totalChars = messages.reduce((sum, m) => sum + m.content.length, 0);
    const estimatedTokens = totalChars / 4;

    if (estimatedTokens <= provider.contextWindow * 0.8) {
      return messages; // Fits within 80% of context window
    }

    // Keep system message and last N user/assistant messages
    const systemMsg = messages.find((m) => m.role === "system");
    const otherMsgs = messages.filter((m) => m.role !== "system");

    // Take messages from the end until we hit 70% of context
    const maxChars = provider.contextWindow * 0.7 * 4;
    const keptMessages: ChatMessage[] = [];
    let charCount = systemMsg ? systemMsg.content.length : 0;

    for (let i = otherMsgs.length - 1; i >= 0; i--) {
      if (charCount + otherMsgs[i].content.length > maxChars) break;
      keptMessages.unshift(otherMsgs[i]);
      charCount += otherMsgs[i].content.length;
    }

    const result = systemMsg ? [systemMsg, ...keptMessages] : keptMessages;

    console.warn(
      `[FallbackChain] Truncated ${messages.length} messages to ` +
      `${result.length} for ${provider.name} ` +
      `(context window: ${provider.contextWindow} tokens)`
    );

    return result;
  }

  // -------------------------------------------------------
  // Get health status of all providers
  // -------------------------------------------------------

  getHealthStatus(): Array<{
    name: string;
    available: boolean;
    metrics: CircuitBreakerMetrics;
  }> {
    return this.providers.map((p) => ({
      name: p.name,
      available: p.isAvailable(),
      metrics: p.getCircuitMetrics(),
    }));
  }
}

// -------------------------------------------------------
// Usage example
// -------------------------------------------------------

async function exampleUsage() {
  const chain = new FallbackChain([
    {
      name: "GPT-4o (Primary)",
      provider: "openai",
      model: "gpt-4o",
      apiKey: process.env.OPENAI_API_KEY!,
      maxTokens: 4096,
      contextWindow: 128_000,
      costPer1kInputTokens: 0.0025,
      costPer1kOutputTokens: 0.01,
    },
    {
      name: "Claude 3.5 Sonnet (Secondary)",
      provider: "anthropic",
      model: "claude-3-5-sonnet-20241022",
      apiKey: process.env.ANTHROPIC_API_KEY!,
      maxTokens: 4096,
      contextWindow: 200_000,
      costPer1kInputTokens: 0.003,
      costPer1kOutputTokens: 0.015,
    },
    {
      name: "GPT-4o-mini (Tertiary)",
      provider: "openai",
      model: "gpt-4o-mini",
      apiKey: process.env.OPENAI_API_KEY!,
      maxTokens: 4096,
      contextWindow: 128_000,
      costPer1kInputTokens: 0.00015,
      costPer1kOutputTokens: 0.0006,
    },
  ]);

  const result = await chain.complete([
    { role: "system", content: "You are a helpful assistant." },
    { role: "user", content: "Explain circuit breakers in distributed systems." },
  ]);

  console.log(`Model used: ${result.model}`);
  console.log(`Was fallback: ${result.wasFallback}`);
  console.log(`Latency: ${result.latencyMs}ms`);
  console.log(`Cost: $${result.cost.toFixed(6)}`);
  console.log(`Response: ${result.content.substring(0, 200)}...`);

  // Check health of all providers
  const health = chain.getHealthStatus();
  console.log("Provider health:", JSON.stringify(health, null, 2));
}

export { CircuitBreaker, ModelProvider, FallbackChain, ChatMessage, ChatCompletionResult };
```

### Advanced: Queue-Based Async Agent with BullMQ

This example builds a complete async agent execution system with BullMQ, webhook delivery,
and progress tracking.

```typescript
// production/queue-agent.ts
// Advanced: Queue-based async agent with BullMQ, webhooks, and progress

// -------------------------------------------------------
// This is the async agent execution pattern used by every
// production agent platform. Instead of processing agent
// requests synchronously in the HTTP request-response cycle,
// we:
//
// 1. Accept the request and return a job ID immediately
// 2. Queue the job for async processing
// 3. Process the job in a dedicated worker
// 4. Track progress and deliver results via webhook
//
// As a MERN dev, this is exactly like a background job
// system you would build with Bull/BullMQ for tasks like
// sending emails or processing uploads -- but adapted
// for AI agent execution.
//
// Prerequisites: Redis running locally or in the cloud.
// npm install bullmq express ioredis uuid
// -------------------------------------------------------

import { Queue, Worker, Job, QueueEvents } from "bullmq";
import express, { Request, Response } from "express";
import { v4 as uuidv4 } from "uuid";
import IORedis from "ioredis";
import crypto from "crypto";

// -------------------------------------------------------
// Types
// -------------------------------------------------------

interface AgentJobData {
  jobId: string;
  prompt: string;
  userId: string;
  tenantId: string;
  webhookUrl?: string;
  webhookSecret?: string;
  priority: "low" | "normal" | "high" | "critical";
  metadata: Record<string, unknown>;
  createdAt: string;
}

interface AgentJobResult {
  jobId: string;
  status: "completed" | "failed" | "partial";
  result?: {
    content: string;
    model: string;
    tokensUsed: { input: number; output: number };
    cost: number;
    steps: AgentStep[];
  };
  error?: {
    code: string;
    message: string;
    retriable: boolean;
  };
  metadata: {
    startedAt: string;
    completedAt: string;
    durationMs: number;
    wasFallback: boolean;
  };
}

interface AgentStep {
  stepNumber: number;
  type: "reasoning" | "tool_call" | "tool_result";
  content: string;
  durationMs: number;
  timestamp: string;
}

interface JobStatusResponse {
  jobId: string;
  status: "queued" | "processing" | "completed" | "failed";
  progress: number;
  currentStep?: string;
  result?: AgentJobResult;
  position?: number; // Queue position
  estimatedWaitMs?: number;
}

// -------------------------------------------------------
// Redis connection (shared across queue components)
// -------------------------------------------------------

const redisConnection = new IORedis({
  host: process.env.REDIS_HOST || "localhost",
  port: parseInt(process.env.REDIS_PORT || "6379"),
  maxRetriesPerRequest: null, // Required by BullMQ
  retryStrategy: (times: number) => {
    // Exponential backoff for Redis reconnection
    return Math.min(times * 200, 5000);
  },
});

// -------------------------------------------------------
// Queue setup
// -------------------------------------------------------

const QUEUE_NAME = "agent-jobs";

const agentQueue = new Queue<AgentJobData>(QUEUE_NAME, {
  connection: redisConnection,
  defaultJobOptions: {
    attempts: 3,          // BullMQ will retry failed jobs up to 3 times
    backoff: {
      type: "exponential",
      delay: 5000,        // 5s, 10s, 20s
    },
    removeOnComplete: {
      count: 1000,        // Keep last 1000 completed jobs
      age: 24 * 3600,     // Remove completed jobs older than 24 hours
    },
    removeOnFail: {
      count: 5000,        // Keep more failed jobs for debugging
      age: 7 * 24 * 3600, // Keep failed jobs for 7 days
    },
  },
});

// Queue events (for monitoring)
const queueEvents = new QueueEvents(QUEUE_NAME, {
  connection: redisConnection,
});

// -------------------------------------------------------
// Priority mapping
// -------------------------------------------------------
// BullMQ priorities: lower number = higher priority
// We map our semantic priorities to BullMQ numbers.
// -------------------------------------------------------

const PRIORITY_MAP: Record<string, number> = {
  critical: 1,
  high: 2,
  normal: 3,
  low: 4,
};

// -------------------------------------------------------
// Job result storage (Redis-backed)
// -------------------------------------------------------
// We store results separately from BullMQ's internal storage
// so we can query them independently and add custom indexing.
// -------------------------------------------------------

class JobResultStore {
  constructor(private redis: IORedis) {}

  async setStatus(
    jobId: string,
    status: JobStatusResponse
  ): Promise<void> {
    await this.redis.set(
      `agent:job:${jobId}`,
      JSON.stringify(status),
      "EX",
      86400 // 24 hour TTL
    );
  }

  async getStatus(jobId: string): Promise<JobStatusResponse | null> {
    const data = await this.redis.get(`agent:job:${jobId}`);
    return data ? JSON.parse(data) : null;
  }

  async setResult(
    jobId: string,
    result: AgentJobResult
  ): Promise<void> {
    await this.redis.set(
      `agent:result:${jobId}`,
      JSON.stringify(result),
      "EX",
      86400
    );
  }

  async getResult(jobId: string): Promise<AgentJobResult | null> {
    const data = await this.redis.get(`agent:result:${jobId}`);
    return data ? JSON.parse(data) : null;
  }
}

const resultStore = new JobResultStore(redisConnection);

// -------------------------------------------------------
// Webhook delivery with retry and HMAC signing
// -------------------------------------------------------

class WebhookDelivery {
  private webhookQueue: Queue;

  constructor(connection: IORedis) {
    this.webhookQueue = new Queue("webhook-delivery", {
      connection,
      defaultJobOptions: {
        attempts: 5,
        backoff: {
          type: "custom",
          // Custom backoff: 30s, 2min, 10min, 1hr
        },
        removeOnComplete: { count: 500 },
        removeOnFail: { count: 2000 },
      },
    });

    // Webhook delivery worker
    new Worker(
      "webhook-delivery",
      async (job) => {
        const { url, payload, secret } = job.data;
        await this.deliverWebhook(url, payload, secret);
      },
      {
        connection,
        concurrency: 10,
      }
    );
  }

  async scheduleDelivery(
    url: string,
    payload: AgentJobResult,
    secret: string
  ): Promise<void> {
    await this.webhookQueue.add("deliver", {
      url,
      payload,
      secret,
    });
  }

  private async deliverWebhook(
    url: string,
    payload: AgentJobResult,
    secret: string
  ): Promise<void> {
    const body = JSON.stringify(payload);

    // HMAC-SHA256 signature (same pattern as Stripe/GitHub webhooks)
    const signature = crypto
      .createHmac("sha256", secret)
      .update(body)
      .digest("hex");

    const response = await fetch(url, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-Webhook-Signature": `sha256=${signature}`,
        "X-Webhook-Timestamp": new Date().toISOString(),
        "X-Job-Id": payload.jobId,
      },
      body,
      signal: AbortSignal.timeout(10_000), // 10s timeout for webhook delivery
    });

    if (!response.ok) {
      throw new Error(
        `Webhook delivery failed: ${response.status} ${response.statusText}`
      );
    }

    console.log(`[Webhook] Delivered to ${url} for job ${payload.jobId}`);
  }
}

const webhookDelivery = new WebhookDelivery(redisConnection);

// -------------------------------------------------------
// Agent Worker
// -------------------------------------------------------
// This is where the actual agent execution happens.
// The worker picks jobs from the queue and processes them
// with progress tracking.
// -------------------------------------------------------

const agentWorker = new Worker<AgentJobData>(
  QUEUE_NAME,
  async (job: Job<AgentJobData>) => {
    const { jobId, prompt, userId } = job.data;
    const startTime = Date.now();
    const steps: AgentStep[] = [];

    console.log(`[Worker] Processing job ${jobId} for user ${userId}`);

    try {
      // Update status: processing
      await resultStore.setStatus(jobId, {
        jobId,
        status: "processing",
        progress: 0,
        currentStep: "Initializing agent...",
      });

      // -------------------------------------------------------
      // Step 1: Analyze the prompt (10% progress)
      // -------------------------------------------------------
      await job.updateProgress(10);
      await resultStore.setStatus(jobId, {
        jobId,
        status: "processing",
        progress: 10,
        currentStep: "Analyzing your request...",
      });

      // Simulate prompt analysis (replace with your actual logic)
      const analysisStep: AgentStep = {
        stepNumber: 1,
        type: "reasoning",
        content: "Analyzed prompt complexity and determined execution plan",
        durationMs: 0,
        timestamp: new Date().toISOString(),
      };
      const analysisStart = Date.now();

      // ... your actual prompt analysis here ...
      // Example: classify complexity, select model, plan tool calls

      analysisStep.durationMs = Date.now() - analysisStart;
      steps.push(analysisStep);

      // -------------------------------------------------------
      // Step 2: Execute LLM call (30% progress)
      // -------------------------------------------------------
      await job.updateProgress(30);
      await resultStore.setStatus(jobId, {
        jobId,
        status: "processing",
        progress: 30,
        currentStep: "Thinking about your request...",
      });

      // Replace this with your actual FallbackChain.complete() call
      const llmStep: AgentStep = {
        stepNumber: 2,
        type: "reasoning",
        content: "Generated initial response using LLM",
        durationMs: 0,
        timestamp: new Date().toISOString(),
      };
      const llmStart = Date.now();

      // Placeholder for actual LLM call
      // const llmResult = await fallbackChain.complete(messages);
      const llmResult = {
        content: `Analysis of: ${prompt}`,
        model: "gpt-4o",
        tokensUsed: { input: 500, output: 200 },
        cost: 0.0033,
        wasFallback: false,
      };

      llmStep.durationMs = Date.now() - llmStart;
      steps.push(llmStep);

      // -------------------------------------------------------
      // Step 3: Execute tool calls if needed (60% progress)
      // -------------------------------------------------------
      await job.updateProgress(60);
      await resultStore.setStatus(jobId, {
        jobId,
        status: "processing",
        progress: 60,
        currentStep: "Gathering additional information...",
      });

      // ... your tool execution logic here ...

      // -------------------------------------------------------
      // Step 4: Generate final response (90% progress)
      // -------------------------------------------------------
      await job.updateProgress(90);
      await resultStore.setStatus(jobId, {
        jobId,
        status: "processing",
        progress: 90,
        currentStep: "Preparing your response...",
      });

      // ... your final response generation here ...

      // -------------------------------------------------------
      // Complete
      // -------------------------------------------------------
      const completedAt = new Date().toISOString();
      const durationMs = Date.now() - startTime;

      const result: AgentJobResult = {
        jobId,
        status: "completed",
        result: {
          content: llmResult.content,
          model: llmResult.model,
          tokensUsed: llmResult.tokensUsed,
          cost: llmResult.cost,
          steps,
        },
        metadata: {
          startedAt: new Date(startTime).toISOString(),
          completedAt,
          durationMs,
          wasFallback: llmResult.wasFallback,
        },
      };

      // Store result
      await resultStore.setResult(jobId, result);
      await resultStore.setStatus(jobId, {
        jobId,
        status: "completed",
        progress: 100,
        result,
      });

      await job.updateProgress(100);

      // Deliver webhook if configured
      if (job.data.webhookUrl && job.data.webhookSecret) {
        await webhookDelivery.scheduleDelivery(
          job.data.webhookUrl,
          result,
          job.data.webhookSecret
        );
      }

      console.log(
        `[Worker] Job ${jobId} completed in ${durationMs}ms ` +
        `(model: ${llmResult.model}, cost: $${llmResult.cost.toFixed(4)})`
      );

      return result;
    } catch (error) {
      const errorMsg = error instanceof Error ? error.message : String(error);
      console.error(`[Worker] Job ${jobId} failed: ${errorMsg}`);

      const failedResult: AgentJobResult = {
        jobId,
        status: "failed",
        error: {
          code: (error as any)?.code || "UNKNOWN",
          message: errorMsg,
          retriable: (error as any)?.retriable ?? true,
        },
        metadata: {
          startedAt: new Date(startTime).toISOString(),
          completedAt: new Date().toISOString(),
          durationMs: Date.now() - startTime,
          wasFallback: false,
        },
      };

      await resultStore.setResult(jobId, failedResult);
      await resultStore.setStatus(jobId, {
        jobId,
        status: "failed",
        progress: 0,
        result: failedResult,
      });

      throw error; // Re-throw so BullMQ can handle retries
    }
  },
  {
    connection: redisConnection,
    concurrency: 5, // Process up to 5 jobs concurrently
    limiter: {
      max: 20,       // Max 20 jobs per...
      duration: 60_000, // ...60 seconds (provider rate limit protection)
    },
  }
);

// -------------------------------------------------------
// Worker event handlers (for observability)
// -------------------------------------------------------

agentWorker.on("completed", (job) => {
  console.log(`[Worker] Job ${job.id} completed`);
});

agentWorker.on("failed", (job, err) => {
  console.error(`[Worker] Job ${job?.id} failed: ${err.message}`);
});

agentWorker.on("stalled", (jobId) => {
  console.warn(`[Worker] Job ${jobId} stalled (will be reprocessed)`);
});

// -------------------------------------------------------
// Express API
// -------------------------------------------------------

const app = express();
app.use(express.json());

// -------------------------------------------------------
// POST /api/agent/run -- Submit an agent job
// -------------------------------------------------------
// Returns immediately with a job ID. The client can poll
// for status or provide a webhook URL for notification.
// -------------------------------------------------------

app.post("/api/agent/run", async (req: Request, res: Response) => {
  const {
    prompt,
    webhookUrl,
    webhookSecret,
    priority = "normal",
    metadata = {},
  } = req.body;

  // Validate input
  if (!prompt || typeof prompt !== "string") {
    return res.status(400).json({
      error: "INVALID_INPUT",
      message: "prompt is required and must be a string",
    });
  }

  if (prompt.length > 10_000) {
    return res.status(400).json({
      error: "PROMPT_TOO_LONG",
      message: "prompt must be 10,000 characters or fewer",
    });
  }

  // Extract user/tenant from auth (simplified here)
  const userId = (req as any).userId || "anonymous";
  const tenantId = (req as any).tenantId || "default";

  // Create job
  const jobId = `job_${uuidv4()}`;

  const jobData: AgentJobData = {
    jobId,
    prompt,
    userId,
    tenantId,
    webhookUrl,
    webhookSecret,
    priority: priority as AgentJobData["priority"],
    metadata,
    createdAt: new Date().toISOString(),
  };

  // Add to queue with priority
  await agentQueue.add(jobId, jobData, {
    priority: PRIORITY_MAP[priority] || 3,
    jobId, // Use our custom ID as BullMQ job ID
  });

  // Set initial status
  await resultStore.setStatus(jobId, {
    jobId,
    status: "queued",
    progress: 0,
    currentStep: "Waiting in queue...",
  });

  // Return immediately
  res.status(202).json({
    jobId,
    status: "queued",
    statusUrl: `/api/agent/jobs/${jobId}`,
    estimatedWaitMs: await estimateWaitTime(),
  });
});

// -------------------------------------------------------
// GET /api/agent/jobs/:jobId -- Get job status
// -------------------------------------------------------

app.get("/api/agent/jobs/:jobId", async (req: Request, res: Response) => {
  const { jobId } = req.params;

  const status = await resultStore.getStatus(jobId);
  if (!status) {
    return res.status(404).json({
      error: "JOB_NOT_FOUND",
      message: `No job found with ID ${jobId}`,
    });
  }

  res.json(status);
});

// -------------------------------------------------------
// GET /api/agent/health -- Health check endpoint
// -------------------------------------------------------

app.get("/api/agent/health", async (_req: Request, res: Response) => {
  try {
    const [waiting, active, completed, failed] = await Promise.all([
      agentQueue.getWaitingCount(),
      agentQueue.getActiveCount(),
      agentQueue.getCompletedCount(),
      agentQueue.getFailedCount(),
    ]);

    const redisHealthy = redisConnection.status === "ready";

    res.json({
      status: redisHealthy ? "healthy" : "degraded",
      queue: {
        waiting,
        active,
        completed,
        failed,
      },
      redis: redisHealthy ? "connected" : "disconnected",
      uptime: process.uptime(),
      timestamp: new Date().toISOString(),
    });
  } catch (error) {
    res.status(503).json({
      status: "unhealthy",
      error: error instanceof Error ? error.message : "Unknown error",
    });
  }
});

// -------------------------------------------------------
// Helper: Estimate wait time based on queue depth
// -------------------------------------------------------

async function estimateWaitTime(): Promise<number> {
  const waitingCount = await agentQueue.getWaitingCount();
  const avgProcessingTimeMs = 10_000; // 10s average (track this in production)
  const concurrency = 5;

  return Math.ceil((waitingCount / concurrency) * avgProcessingTimeMs);
}

// -------------------------------------------------------
// Graceful shutdown
// -------------------------------------------------------

async function gracefulShutdown(): Promise<void> {
  console.log("[Shutdown] Graceful shutdown initiated...");

  // Stop accepting new jobs
  await agentQueue.pause();

  // Wait for active jobs to complete (with timeout)
  const shutdownTimeout = setTimeout(async () => {
    console.warn("[Shutdown] Timeout reached, forcing shutdown");
    process.exit(1);
  }, 30_000);

  // Close worker (waits for active jobs)
  await agentWorker.close();

  // Close queue and events
  await agentQueue.close();
  await queueEvents.close();

  // Close Redis
  await redisConnection.quit();

  clearTimeout(shutdownTimeout);
  console.log("[Shutdown] Graceful shutdown complete");
  process.exit(0);
}

process.on("SIGTERM", gracefulShutdown);
process.on("SIGINT", gracefulShutdown);

// -------------------------------------------------------
// Start server
// -------------------------------------------------------

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
  console.log(`[Server] Agent API listening on port ${PORT}`);
  console.log(`[Server] Worker concurrency: 5`);
  console.log(`[Server] Queue: ${QUEUE_NAME}`);
});

export { app, agentQueue, agentWorker };
```

### Production: Complete Production Agent Framework

This is the capstone code example -- a complete production agent framework that integrates
every pattern from this module: retry, circuit breaker, caching, queue, fallback, rate
limiting, and configuration management.

```typescript
// production/agent-framework.ts
// Production: Complete production agent framework with all patterns

// -------------------------------------------------------
// This framework integrates every production pattern:
//
// 1. Retry with exponential backoff + jitter + budget
// 2. Circuit breaker per provider
// 3. Multi-layer caching (exact + semantic + tool result)
// 4. Queue-based async execution
// 5. Fallback model chain with prompt adaptation
// 6. Per-user rate limiting (token bucket)
// 7. Cost tracking and budget enforcement
// 8. Feature flags and configuration management
// 9. Health checks and graceful degradation
// 10. Structured error handling and recovery
//
// This is what a real production agent service looks like.
// It is not a toy. It is not a demo. This is the code that
// runs at 3 AM when you are asleep.
// -------------------------------------------------------

import { EventEmitter } from "events";

// -------------------------------------------------------
// Configuration Management
// -------------------------------------------------------

interface AgentConfig {
  // Model configuration
  primaryModel: string;
  fallbackModels: string[];
  maxTokens: number;
  temperature: number;

  // Retry configuration
  retryMaxAttempts: number;
  retryBaseDelayMs: number;
  retryMaxDelayMs: number;

  // Timeout configuration
  llmCallTimeoutMs: number;
  toolCallTimeoutMs: number;
  totalRunTimeoutMs: number;

  // Circuit breaker
  circuitBreakerThreshold: number;
  circuitBreakerResetMs: number;

  // Caching
  enableExactCache: boolean;
  enableSemanticCache: boolean;
  cacheTtlSeconds: number;
  semanticSimilarityThreshold: number;

  // Rate limiting
  requestsPerMinutePerUser: number;
  tokensPerHourPerUser: number;
  costPerDayPerUser: number;

  // Feature flags
  enableStreaming: boolean;
  enableTools: boolean;
  enableRag: boolean;
  degradationLevel: number; // 0-4

  // Cost
  maxCostPerRequest: number;
  maxCostPerDay: number;
}

class ConfigManager {
  private config: AgentConfig;
  private overrides: Map<string, Partial<AgentConfig>> = new Map();

  constructor(defaults: AgentConfig) {
    this.config = { ...defaults };
  }

  get<K extends keyof AgentConfig>(key: K): AgentConfig[K] {
    return this.config[key];
  }

  // Per-tenant overrides
  getForTenant<K extends keyof AgentConfig>(
    tenantId: string,
    key: K
  ): AgentConfig[K] {
    const tenantOverrides = this.overrides.get(tenantId);
    if (tenantOverrides && key in tenantOverrides) {
      return tenantOverrides[key] as AgentConfig[K];
    }
    return this.config[key];
  }

  setOverride(tenantId: string, overrides: Partial<AgentConfig>): void {
    this.overrides.set(tenantId, {
      ...this.overrides.get(tenantId),
      ...overrides,
    });
  }

  // Update config at runtime (for feature flags)
  update(updates: Partial<AgentConfig>): void {
    this.config = { ...this.config, ...updates };
  }

  getAll(): AgentConfig {
    return { ...this.config };
  }
}

// -------------------------------------------------------
// Rate Limiter (Token Bucket)
// -------------------------------------------------------

interface RateLimitResult {
  allowed: boolean;
  remaining: number;
  resetMs: number;
  limit: number;
}

class TokenBucketRateLimiter {
  private buckets: Map<string, {
    tokens: number;
    lastRefill: number;
    capacity: number;
    refillRate: number; // tokens per second
  }> = new Map();

  constructor(
    private defaultCapacity: number,
    private defaultRefillRate: number
  ) {}

  check(key: string): RateLimitResult {
    const bucket = this.getOrCreateBucket(key);
    this.refill(bucket);

    if (bucket.tokens >= 1) {
      bucket.tokens -= 1;
      return {
        allowed: true,
        remaining: Math.floor(bucket.tokens),
        resetMs: Math.ceil((1 / bucket.refillRate) * 1000),
        limit: bucket.capacity,
      };
    }

    const resetMs = Math.ceil(((1 - bucket.tokens) / bucket.refillRate) * 1000);
    return {
      allowed: false,
      remaining: 0,
      resetMs,
      limit: bucket.capacity,
    };
  }

  private getOrCreateBucket(key: string) {
    if (!this.buckets.has(key)) {
      this.buckets.set(key, {
        tokens: this.defaultCapacity,
        lastRefill: Date.now(),
        capacity: this.defaultCapacity,
        refillRate: this.defaultRefillRate,
      });
    }
    return this.buckets.get(key)!;
  }

  private refill(bucket: {
    tokens: number;
    lastRefill: number;
    capacity: number;
    refillRate: number;
  }): void {
    const now = Date.now();
    const elapsed = (now - bucket.lastRefill) / 1000;
    bucket.tokens = Math.min(
      bucket.capacity,
      bucket.tokens + elapsed * bucket.refillRate
    );
    bucket.lastRefill = now;
  }

  // Clean up expired buckets (call periodically)
  cleanup(maxAgeMs: number = 3600_000): void {
    const now = Date.now();
    for (const [key, bucket] of this.buckets) {
      if (now - bucket.lastRefill > maxAgeMs) {
        this.buckets.delete(key);
      }
    }
  }
}

// -------------------------------------------------------
// Cost Tracker
// -------------------------------------------------------

interface CostRecord {
  userId: string;
  tenantId: string;
  cost: number;
  model: string;
  tokens: { input: number; output: number };
  timestamp: number;
}

class CostTracker {
  private records: CostRecord[] = [];
  // In production, use Redis or a database for persistence

  record(entry: CostRecord): void {
    this.records.push(entry);
  }

  getUserCostToday(userId: string): number {
    const todayStart = new Date();
    todayStart.setHours(0, 0, 0, 0);

    return this.records
      .filter(
        (r) => r.userId === userId && r.timestamp >= todayStart.getTime()
      )
      .reduce((sum, r) => sum + r.cost, 0);
  }

  getTenantCostThisMonth(tenantId: string): number {
    const monthStart = new Date();
    monthStart.setDate(1);
    monthStart.setHours(0, 0, 0, 0);

    return this.records
      .filter(
        (r) => r.tenantId === tenantId && r.timestamp >= monthStart.getTime()
      )
      .reduce((sum, r) => sum + r.cost, 0);
  }

  canUserAfford(userId: string, estimatedCost: number, dailyLimit: number): boolean {
    return this.getUserCostToday(userId) + estimatedCost <= dailyLimit;
  }
}

// -------------------------------------------------------
// Cache Layer
// -------------------------------------------------------

interface CacheEntry {
  content: string;
  model: string;
  cachedAt: number;
  ttlMs: number;
  hitCount: number;
}

class AgentCache {
  // In production, replace with Redis
  private exactCache: Map<string, CacheEntry> = new Map();
  private semanticEntries: Array<{
    embedding: number[];
    key: string;
    entry: CacheEntry;
  }> = [];

  // -------------------------------------------------------
  // Exact match cache
  // -------------------------------------------------------

  exactGet(prompt: string, model: string): CacheEntry | null {
    const key = this.exactKey(prompt, model);
    const entry = this.exactCache.get(key);

    if (!entry) return null;

    // Check TTL
    if (Date.now() - entry.cachedAt > entry.ttlMs) {
      this.exactCache.delete(key);
      return null;
    }

    entry.hitCount++;
    return entry;
  }

  exactSet(
    prompt: string,
    model: string,
    content: string,
    ttlMs: number
  ): void {
    const key = this.exactKey(prompt, model);
    this.exactCache.set(key, {
      content,
      model,
      cachedAt: Date.now(),
      ttlMs,
      hitCount: 0,
    });
  }

  private exactKey(prompt: string, model: string): string {
    // Normalize: lowercase, trim whitespace, sort params
    const normalized = prompt.toLowerCase().trim().replace(/\s+/g, " ");
    return `exact:${model}:${this.hash(normalized)}`;
  }

  private hash(input: string): string {
    // Simple hash for cache keys (use crypto.createHash in production)
    let hash = 0;
    for (let i = 0; i < input.length; i++) {
      const char = input.charCodeAt(i);
      hash = (hash << 5) - hash + char;
      hash |= 0;
    }
    return hash.toString(36);
  }

  // -------------------------------------------------------
  // Semantic cache (simplified -- use a vector DB in prod)
  // -------------------------------------------------------

  semanticGet(
    embedding: number[],
    threshold: number
  ): CacheEntry | null {
    let bestMatch: { entry: CacheEntry; similarity: number } | null = null;

    for (const stored of this.semanticEntries) {
      const similarity = this.cosineSimilarity(embedding, stored.embedding);
      if (
        similarity >= threshold &&
        (!bestMatch || similarity > bestMatch.similarity)
      ) {
        // Check TTL
        if (Date.now() - stored.entry.cachedAt <= stored.entry.ttlMs) {
          bestMatch = { entry: stored.entry, similarity };
        }
      }
    }

    if (bestMatch) {
      bestMatch.entry.hitCount++;
      return bestMatch.entry;
    }

    return null;
  }

  semanticSet(
    embedding: number[],
    key: string,
    content: string,
    model: string,
    ttlMs: number
  ): void {
    this.semanticEntries.push({
      embedding,
      key,
      entry: {
        content,
        model,
        cachedAt: Date.now(),
        ttlMs,
        hitCount: 0,
      },
    });
  }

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
    return dotProduct / (Math.sqrt(normA) * Math.sqrt(normB));
  }

  // -------------------------------------------------------
  // Cache statistics (for monitoring)
  // -------------------------------------------------------

  getStats(): {
    exactSize: number;
    semanticSize: number;
    totalHits: number;
  } {
    let totalHits = 0;
    for (const entry of this.exactCache.values()) {
      totalHits += entry.hitCount;
    }
    for (const entry of this.semanticEntries) {
      totalHits += entry.entry.hitCount;
    }

    return {
      exactSize: this.exactCache.size,
      semanticSize: this.semanticEntries.length,
      totalHits,
    };
  }
}

// -------------------------------------------------------
// Production Agent
// -------------------------------------------------------
// This is the main class that ties everything together.
// -------------------------------------------------------

interface AgentRequest {
  prompt: string;
  userId: string;
  tenantId: string;
  conversationId?: string;
  systemPrompt?: string;
  tools?: Array<{ name: string; description: string; parameters: object }>;
}

interface AgentResponse {
  content: string;
  model: string;
  cached: boolean;
  cacheType?: "exact" | "semantic";
  wasFallback: boolean;
  fallbackReason?: string;
  tokensUsed: { input: number; output: number };
  cost: number;
  latencyMs: number;
  degradationLevel: number;
  requestId: string;
}

class ProductionAgent extends EventEmitter {
  private config: ConfigManager;
  private rateLimiter: TokenBucketRateLimiter;
  private costTracker: CostTracker;
  private cache: AgentCache;

  constructor(agentConfig: AgentConfig) {
    super();
    this.config = new ConfigManager(agentConfig);

    // Rate limiter: tokens = requests allowed, refill per second
    this.rateLimiter = new TokenBucketRateLimiter(
      agentConfig.requestsPerMinutePerUser,
      agentConfig.requestsPerMinutePerUser / 60
    );

    this.costTracker = new CostTracker();
    this.cache = new AgentCache();

    // Periodic cache bucket cleanup
    setInterval(() => this.rateLimiter.cleanup(), 300_000); // Every 5 min
  }

  // -------------------------------------------------------
  // Main execution method
  // -------------------------------------------------------

  async execute(request: AgentRequest): Promise<AgentResponse> {
    const requestId = `req_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
    const startTime = Date.now();

    // -------------------------------------------------------
    // Gate 1: Rate limiting
    // -------------------------------------------------------

    const rateResult = this.rateLimiter.check(
      `user:${request.userId}`
    );

    if (!rateResult.allowed) {
      this.emit("rateLimited", {
        userId: request.userId,
        requestId,
        resetMs: rateResult.resetMs,
      });

      throw new ProductionAgentError(
        "Rate limit exceeded. Please slow down and try again.",
        "RATE_LIMITED",
        {
          retryAfterMs: rateResult.resetMs,
          remaining: rateResult.remaining,
          limit: rateResult.limit,
        }
      );
    }

    // -------------------------------------------------------
    // Gate 2: Cost budget check
    // -------------------------------------------------------

    const dailyLimit = this.config.getForTenant(
      request.tenantId,
      "costPerDayPerUser"
    );
    const estimatedCost = 0.05; // Rough estimate, refine with actual model

    if (!this.costTracker.canUserAfford(request.userId, estimatedCost, dailyLimit)) {
      this.emit("costLimitReached", {
        userId: request.userId,
        requestId,
        dailyLimit,
        currentCost: this.costTracker.getUserCostToday(request.userId),
      });

      throw new ProductionAgentError(
        "Daily usage limit reached. Your limit resets at midnight UTC.",
        "COST_LIMIT_EXCEEDED",
        {
          dailyLimit,
          currentCost: this.costTracker.getUserCostToday(request.userId),
        }
      );
    }

    // -------------------------------------------------------
    // Gate 3: Check degradation level
    // -------------------------------------------------------

    const degradationLevel = this.config.get("degradationLevel");
    if (degradationLevel >= 4) {
      // Static fallback mode
      return {
        content:
          "We are currently experiencing high demand. Your request has been " +
          "queued and will be processed shortly. Please check back in a few minutes.",
        model: "static",
        cached: false,
        wasFallback: true,
        fallbackReason: "System in degraded mode (level 4)",
        tokensUsed: { input: 0, output: 0 },
        cost: 0,
        latencyMs: Date.now() - startTime,
        degradationLevel: 4,
        requestId,
      };
    }

    // -------------------------------------------------------
    // Layer 1: Exact cache check
    // -------------------------------------------------------

    if (this.config.get("enableExactCache")) {
      const model = this.config.get("primaryModel");
      const cached = this.cache.exactGet(request.prompt, model);

      if (cached) {
        this.emit("cacheHit", {
          type: "exact",
          requestId,
          userId: request.userId,
        });

        return {
          content: cached.content,
          model: cached.model,
          cached: true,
          cacheType: "exact",
          wasFallback: false,
          tokensUsed: { input: 0, output: 0 },
          cost: 0,
          latencyMs: Date.now() - startTime,
          degradationLevel,
          requestId,
        };
      }
    }

    // -------------------------------------------------------
    // Layer 2: Semantic cache check (skipped at degradation 3+)
    // -------------------------------------------------------

    // In a real implementation, you would compute the embedding
    // of the prompt and check the semantic cache here.
    // Skipped for brevity but the cache.semanticGet() method
    // is ready to use.

    // -------------------------------------------------------
    // Layer 3: LLM execution with fallback chain
    // -------------------------------------------------------

    // Build the execution with total timeout
    const totalTimeout = this.config.get("totalRunTimeoutMs");
    const deadline = startTime + totalTimeout;

    try {
      const result = await this.executeWithDeadline(
        request,
        deadline,
        degradationLevel,
        requestId
      );

      // Cache the result
      if (this.config.get("enableExactCache")) {
        this.cache.exactSet(
          request.prompt,
          result.model,
          result.content,
          this.config.get("cacheTtlSeconds") * 1000
        );
      }

      // Track cost
      this.costTracker.record({
        userId: request.userId,
        tenantId: request.tenantId,
        cost: result.cost,
        model: result.model,
        tokens: result.tokensUsed,
        timestamp: Date.now(),
      });

      // Emit metrics
      this.emit("requestCompleted", {
        requestId,
        userId: request.userId,
        model: result.model,
        latencyMs: result.latencyMs,
        cost: result.cost,
        cached: false,
        wasFallback: result.wasFallback,
      });

      return {
        ...result,
        degradationLevel,
        requestId,
      };
    } catch (error) {
      this.emit("requestFailed", {
        requestId,
        userId: request.userId,
        error: error instanceof Error ? error.message : String(error),
      });
      throw error;
    }
  }

  // -------------------------------------------------------
  // Execute with deadline propagation
  // -------------------------------------------------------

  private async executeWithDeadline(
    request: AgentRequest,
    deadline: number,
    degradationLevel: number,
    requestId: string
  ): Promise<Omit<AgentResponse, "degradationLevel" | "requestId">> {
    const remaining = deadline - Date.now();

    if (remaining <= 0) {
      throw new ProductionAgentError(
        "Request deadline exceeded before execution could begin.",
        "DEADLINE_EXCEEDED",
        { requestId }
      );
    }

    // Select model based on degradation level
    let model: string;
    switch (degradationLevel) {
      case 0:
        model = this.config.get("primaryModel");
        break;
      case 1:
      case 2:
        const fallbacks = this.config.get("fallbackModels");
        model = fallbacks[0] || this.config.get("primaryModel");
        break;
      case 3:
        const cheapFallbacks = this.config.get("fallbackModels");
        model = cheapFallbacks[cheapFallbacks.length - 1] || "gpt-4o-mini";
        break;
      default:
        model = this.config.get("primaryModel");
    }

    const startTime = Date.now();

    // Placeholder for actual LLM call through FallbackChain
    // In production, this calls your FallbackChain.complete()
    // with the deadline propagated to per-call timeouts.

    const content = `[Production Agent Response] Processed: "${request.prompt.substring(0, 50)}..."`;
    const tokensUsed = { input: 100, output: 50 };
    const cost = 0.001;

    return {
      content,
      model,
      cached: false,
      wasFallback: degradationLevel > 0,
      fallbackReason:
        degradationLevel > 0
          ? `Operating at degradation level ${degradationLevel}`
          : undefined,
      tokensUsed,
      cost,
      latencyMs: Date.now() - startTime,
    };
  }

  // -------------------------------------------------------
  // Health check
  // -------------------------------------------------------

  getHealth(): {
    status: "healthy" | "degraded" | "unhealthy";
    degradationLevel: number;
    cache: { exactSize: number; semanticSize: number; totalHits: number };
    config: AgentConfig;
  } {
    const degradationLevel = this.config.get("degradationLevel");
    let status: "healthy" | "degraded" | "unhealthy";

    if (degradationLevel === 0) status = "healthy";
    else if (degradationLevel <= 2) status = "degraded";
    else status = "unhealthy";

    return {
      status,
      degradationLevel,
      cache: this.cache.getStats(),
      config: this.config.getAll(),
    };
  }

  // -------------------------------------------------------
  // Runtime configuration updates
  // -------------------------------------------------------

  updateConfig(updates: Partial<AgentConfig>): void {
    this.config.update(updates);
    this.emit("configUpdated", updates);
  }

  setDegradationLevel(level: number): void {
    if (level < 0 || level > 4) {
      throw new Error("Degradation level must be between 0 and 4");
    }
    this.config.update({ degradationLevel: level });
    this.emit("degradationChanged", { level });
    console.warn(`[ProductionAgent] Degradation level set to ${level}`);
  }
}

// -------------------------------------------------------
// Custom error class
// -------------------------------------------------------

class ProductionAgentError extends Error {
  constructor(
    message: string,
    public readonly code: string,
    public readonly details?: Record<string, unknown>
  ) {
    super(message);
    this.name = "ProductionAgentError";
  }
}

// -------------------------------------------------------
// Usage: Creating and using the production agent
// -------------------------------------------------------

async function main() {
  const agent = new ProductionAgent({
    // Model configuration
    primaryModel: "gpt-4o",
    fallbackModels: ["claude-3-5-sonnet-20241022", "gpt-4o-mini"],
    maxTokens: 4096,
    temperature: 0.7,

    // Retry
    retryMaxAttempts: 3,
    retryBaseDelayMs: 1000,
    retryMaxDelayMs: 30000,

    // Timeouts
    llmCallTimeoutMs: 30_000,
    toolCallTimeoutMs: 15_000,
    totalRunTimeoutMs: 120_000,

    // Circuit breaker
    circuitBreakerThreshold: 5,
    circuitBreakerResetMs: 30_000,

    // Caching
    enableExactCache: true,
    enableSemanticCache: true,
    cacheTtlSeconds: 3600,
    semanticSimilarityThreshold: 0.95,

    // Rate limiting
    requestsPerMinutePerUser: 20,
    tokensPerHourPerUser: 100_000,
    costPerDayPerUser: 5.0,

    // Feature flags
    enableStreaming: true,
    enableTools: true,
    enableRag: true,
    degradationLevel: 0,

    // Cost
    maxCostPerRequest: 1.0,
    maxCostPerDay: 100.0,
  });

  // Listen for events (connect to your monitoring system)
  agent.on("requestCompleted", (data) => {
    console.log(`[Metrics] Request completed:`, data);
  });

  agent.on("requestFailed", (data) => {
    console.error(`[Metrics] Request failed:`, data);
  });

  agent.on("rateLimited", (data) => {
    console.warn(`[Metrics] User rate limited:`, data);
  });

  agent.on("cacheHit", (data) => {
    console.log(`[Metrics] Cache hit:`, data);
  });

  agent.on("costLimitReached", (data) => {
    console.warn(`[Metrics] Cost limit reached:`, data);
  });

  // Execute a request
  try {
    const response = await agent.execute({
      prompt: "Explain the circuit breaker pattern in distributed systems",
      userId: "user_123",
      tenantId: "tenant_456",
    });

    console.log("Response:", response);
  } catch (error) {
    if (error instanceof ProductionAgentError) {
      console.error(`Agent error [${error.code}]: ${error.message}`);
      console.error("Details:", error.details);
    } else {
      console.error("Unexpected error:", error);
    }
  }

  // Check health
  console.log("Health:", agent.getHealth());

  // Simulate degradation (e.g., triggered by monitoring alert)
  agent.setDegradationLevel(2);
  console.log("Health after degradation:", agent.getHealth());
}

export { ProductionAgent, ProductionAgentError, AgentConfig, ConfigManager };
```

---

## 12. Projects

### Mini Project: Add Retry + Timeout + Fallback to an Existing Agent

**Objective:** Take a basic synchronous agent (from a previous module) and add production
resilience patterns.

**Requirements:**

1. **Retry wrapper:** Implement exponential backoff with full jitter, retry budget, and error
   classification. Your retry wrapper must distinguish between retriable (429, 500, 502, 503)
   and non-retriable (400, 401, 403) errors.

2. **Timeout hierarchy:** Implement three levels of timeouts:
   - Per LLM call: 30 seconds
   - Per tool call: 15 seconds
   - Total agent run: 120 seconds
   Ensure timeouts propagate (deadline pattern).

3. **Fallback model:** Configure at least two models. When the primary fails (after retries),
   fall back to the secondary with prompt adaptation.

4. **Error handling:** Implement the error taxonomy from Section 8. Transform all errors into
   user-friendly messages.

5. **Testing:** Write tests that simulate:
   - Provider returning 429 (should retry with backoff)
   - Provider returning 400 (should NOT retry)
   - Provider timing out (should fall back)
   - All providers failing (should return graceful error)

**Deliverables:**
- `retry.ts` -- Retry wrapper with tests
- `timeout.ts` -- Timeout management with deadline propagation
- `fallback.ts` -- Fallback chain with prompt adaptation
- `errors.ts` -- Error taxonomy and user-friendly error messages
- `agent.ts` -- Integration: the agent using all patterns
- `tests/` -- Test suite covering all failure scenarios

**Estimated time:** 8-12 hours

### Medium Project: Async Agent Service with Job Queue and Webhook Delivery

**Objective:** Build a complete async agent execution service with BullMQ, progress tracking,
and webhook delivery.

**Requirements:**

1. **API layer (Express):**
   - `POST /api/agent/run` -- Accept agent request, return job ID (202)
   - `GET /api/agent/jobs/:id` -- Get job status and result
   - `GET /api/agent/jobs/:id/stream` -- SSE stream of progress updates
   - `DELETE /api/agent/jobs/:id` -- Cancel a running job
   - `GET /api/agent/health` -- Health check with queue metrics

2. **Job queue (BullMQ):**
   - Priority queue (critical > high > normal > low)
   - Configurable concurrency (default: 5 workers)
   - Automatic retry with exponential backoff
   - Dead letter queue for permanently failed jobs
   - Rate limiting: max 20 jobs per minute

3. **Progress tracking:**
   - Real-time progress updates via Redis pub/sub
   - SSE endpoint for clients to subscribe
   - Progress events: queued, processing (with step info), completed, failed

4. **Webhook delivery:**
   - HMAC-SHA256 signed payloads
   - Retry delivery: 30s, 2min, 10min, 1hr, 4hr
   - Dead letter queue for undeliverable webhooks
   - Webhook endpoint verification (optional challenge)

5. **Graceful shutdown:**
   - Stop accepting new jobs
   - Wait for active jobs to complete (30s timeout)
   - Persist in-progress job state for recovery
   - Clean shutdown of Redis connections

**Deliverables:**
- Complete Express application with all endpoints
- BullMQ worker with progress tracking
- Webhook delivery service
- Docker Compose file (app + Redis)
- Integration test suite
- API documentation

**Estimated time:** 20-30 hours

### Advanced Project: Production Agent Platform

**Objective:** Build a multi-tenant production agent platform with every pattern from this
module.

**Requirements:**

1. **Multi-tenant architecture:**
   - Tenant isolation (separate rate limits, cost budgets, configurations)
   - Tenant-specific feature flags
   - Per-tenant API keys and authentication
   - Tenant admin dashboard

2. **Complete resilience stack:**
   - Retry with exponential backoff, jitter, and budget
   - Circuit breakers per provider per tenant
   - Fallback model chain with automatic failover
   - Multi-layer caching (exact + semantic + tool result)
   - Graceful degradation (levels 0-4)

3. **Rate limiting and cost control:**
   - Token bucket rate limiting per user
   - Sliding window rate limiting per tenant
   - Per-request cost estimation and enforcement
   - Per-user daily cost limit
   - Per-tenant monthly cost limit
   - Cost dashboard with real-time tracking

4. **Queue-based processing:**
   - BullMQ with priority queues
   - Per-tenant concurrency limits
   - Progress tracking with SSE
   - Webhook delivery with retry
   - Job cancellation and cleanup

5. **Configuration management:**
   - Feature flags (LaunchDarkly or similar)
   - A/B testing framework for prompts
   - Dynamic model routing based on request complexity
   - Environment-based configuration
   - Runtime configuration updates via admin API

6. **Monitoring and observability:**
   - Request/response logging with trace IDs
   - Cost tracking dashboards
   - Circuit breaker status dashboard
   - Cache hit rate monitoring
   - Error rate and latency percentiles
   - Alerting on degradation events

7. **Infrastructure:**
   - Docker Compose for local development
   - Kubernetes manifests for production
   - Horizontal pod autoscaling based on queue depth
   - Health checks (liveness + readiness)
   - Graceful shutdown

**Deliverables:**
- Complete platform codebase
- Admin API for tenant management
- Monitoring dashboard (Grafana or similar)
- Load test suite (k6 or similar)
- Runbook for common operational scenarios
- Architecture documentation

**Estimated time:** 60-80 hours

---

## 13. Interview Questions

### Question 1: How do you handle LLM provider outages in a production agent?

**What they are really asking:** Do you understand failover patterns, circuit breakers, and
graceful degradation?

**Strong answer:** "I implement a fallback model chain with circuit breakers per provider. The
circuit breaker monitors failure rates in a sliding window. When failures exceed the threshold,
it opens the circuit and routes requests to the next provider in the chain. Each fallback level
adapts the prompt for the target model and truncates context if needed. I also implement
graceful degradation levels -- from full capability with the primary model down to static
fallback responses. The key insight is that provider failover is not just swapping API keys. It
requires prompt adaptation, context window awareness, and quality-aware routing."

### Question 2: Explain exponential backoff with jitter. Why is jitter important?

**What they are really asking:** Do you understand the thundering herd problem?

**Strong answer:** "Exponential backoff increases the wait time between retries exponentially --
1s, 2s, 4s, 8s. But if 100 clients all start retrying at the same time with the same delays,
they create a thundering herd -- synchronized bursts of traffic that overwhelm the recovering
service. Jitter adds randomness to the delay, spreading retries across time. Full jitter
(random between 0 and calculated delay) provides the best distribution. I also use a retry
budget rather than a fixed retry count -- limiting retries to 10% of total requests prevents
retry amplification during outages."

### Question 3: When should you NOT retry a failed LLM call?

**What they are really asking:** Do you understand error classification?

**Strong answer:** "I never retry client errors: 400 Bad Request means the prompt is malformed
and will fail every time. 401 Unauthorized means the API key is wrong. 403 Forbidden means
the request is not allowed. 404 means the endpoint or model does not exist. Retrying any of
these wastes time and money. I also avoid retrying when the retry budget is exhausted, when
the request deadline has passed, or when the error is from a non-idempotent operation that
already completed partially -- for example, if a tool call sent an email before the agent
timed out, retrying would send a duplicate email."

### Question 4: How do you handle the cost unpredictability of AI agents?

**What they are really asking:** Do you think about cost as an engineering concern, not just
a business concern?

**Strong answer:** "Cost control is a first-class engineering concern for production agents. I
implement it at four levels. First, per-request cost estimation before execution -- I estimate
the cost based on prompt length and model pricing, and reject requests that would exceed the
per-request limit. Second, per-user daily budgets tracked in Redis -- users cannot exceed their
daily allocation. Third, dynamic model routing -- I classify request complexity and route simple
questions to cheap models (GPT-4o-mini at $0.15/1M tokens) and only use expensive models
(Opus at $15/1M tokens) for complex reasoning. Fourth, cost dashboards and alerts so I can
catch cost anomalies before they become budget problems."

### Question 5: Why can't you just use HTTP request-response for production agents?

**What they are really asking:** Do you understand the architectural requirements of long-running
AI tasks?

**Strong answer:** "HTTP request-response has fundamental limitations for agents. Agent execution
takes 5 seconds to 2 minutes -- HTTP connections time out, load balancers time out, mobile
connections drop, and users refresh. If the connection drops mid-execution, you have wasted
the compute and the user gets nothing. Queue-based architecture solves this by decoupling
request acceptance from processing. The API accepts the request, returns a job ID immediately
(202 Accepted), and a worker processes it asynchronously. The client can poll for status, listen
to SSE events, or receive a webhook when the job completes. This also enables natural
backpressure, horizontal scaling (add more workers), and retry without client involvement."

### Question 6: What is the difference between a circuit breaker and a retry?

**What they are really asking:** Do you understand that these are complementary patterns, not
alternatives?

**Strong answer:** "Retries handle transient failures at the request level -- if one call fails,
try again. Circuit breakers handle sustained failures at the service level -- if a service is
consistently failing, stop trying and fail fast. They work together: a request first goes through
the circuit breaker. If the circuit is closed, the request proceeds with retry logic. If all
retries fail, the circuit breaker records the failure. When enough failures accumulate, the
circuit opens and subsequent requests fail immediately without even attempting the call. This
prevents cascading failures and gives the downstream service time to recover."

### Question 7: How do you implement semantic caching for an AI agent?

**What they are really asking:** Do you understand the nuances of caching non-deterministic
systems?

**Strong answer:** "Semantic caching uses embeddings to match semantically similar queries to
cached responses. I embed the incoming prompt and search a vector store for cached entries
above a similarity threshold. The threshold is critical -- too high (0.99) and you miss valid
matches, too low (0.85) and you return wrong answers. I use 0.95 for factual Q&A. I layer
semantic caching behind exact-match caching (cheaper and faster) and combine it with tool
result caching. The key design decisions are: what to cache (factual queries yes, creative
tasks no), TTL (based on data freshness), and cache key composition (prompt + model + relevant
context). I also version cache entries so a model or prompt change invalidates stale caches."

### Question 8: How do you test production resilience patterns?

**What they are really asking:** Do you actually test failure modes, or just hope they work?

**Strong answer:** "I test resilience at three levels. Unit tests with mock providers that
simulate specific errors -- 429s, 503s, timeouts, malformed responses. Integration tests with
a chaos proxy that randomly injects latency, errors, and network partitions between my service
and the LLM provider. And load tests with k6 that simulate realistic traffic patterns including
burst traffic, sustained high load, and cascading failure scenarios. I also run periodic chaos
experiments in staging where I randomly kill pods, introduce network latency, and simulate
provider outages to verify that circuit breakers trip correctly, fallbacks activate, and the
system degrades gracefully rather than failing catastrophically."

### Question 9: Explain the timeout hierarchy for an AI agent.

**What they are really asking:** Do you understand deadline propagation?

**Strong answer:** "I implement timeouts at four levels: total agent run (120s), per step (45s),
per LLM call (30s), and per tool call (15s). The critical concept is deadline propagation --
instead of independent timeouts at each level, I propagate an absolute deadline. If the total
run deadline is T+120s and I have already used 90s, the next LLM call timeout is
min(30s, 30s remaining) = 30s. Without deadline propagation, a series of 30s LLM calls could
run for 150s total (5 calls * 30s each), exceeding the 120s run timeout. The user-facing SLA
is separate: I promise the first streaming token in 10s and a complete response in 120s. If I
cannot meet the SLA, I return a progress update rather than making the user wait."

### Question 10: How do you handle multi-tenant rate limiting?

**What they are really asking:** Do you understand resource isolation in multi-tenant systems?

**Strong answer:** "Multi-tenant rate limiting requires isolation at multiple levels. Per-user
rate limiting (token bucket, 20 requests/minute) prevents individual users from monopolizing
resources. Per-tenant rate limiting (sliding window, 1000 requests/hour) prevents one tenant
from consuming capacity meant for others. Per-tenant concurrency limits (max 10 concurrent
agent runs) prevent a single tenant from filling the worker pool. And provider-level rate
limiting (global token bucket matching our API tier) prevents the aggregate load from exceeding
provider limits. I implement this with Redis-backed token buckets and sliding windows, with
tenant-specific configuration overrides so enterprise tenants can have higher limits."

### Question 11: What happens if your cache serves a stale answer?

**What they are really asking:** Do you understand cache invalidation trade-offs?

**Strong answer:** "This is the hardest problem. I mitigate staleness with a tiered TTL strategy:
real-time data (stock prices, weather) gets 1-5 minute TTLs, semi-static data (news, analytics)
gets 15-60 minute TTLs, and reference data (documentation, general knowledge) gets 24-hour
TTLs. I also implement event-based invalidation -- when a document in my RAG pipeline is
updated, I invalidate cached responses that referenced it. Version tags on cache entries ensure
that prompt or model changes effectively invalidate the old cache. And I provide an admin API
for manual cache purging when we discover a wrong cached answer. The key trade-off is latency
and cost (cache hit) versus freshness (cache miss). I make this configurable per use case."

### Question 12: Describe a production outage you have dealt with (or would deal with) involving an AI agent.

**What they are really asking:** Can you think through real operational scenarios?

**Strong answer:** "Let me walk through a realistic scenario. Our primary LLM provider starts
returning 503s intermittently -- 30% of requests fail. Without production patterns, all users
see errors. With our production setup: the circuit breaker detects elevated failures and opens
after 5 failures in 60 seconds. Traffic routes to the secondary provider (Anthropic). The
fallback chain adapts prompts for the new model format. Users see slightly different response
styles but no errors. Meanwhile, the circuit breaker enters half-open state after 30 seconds
and probes the primary. If the probe succeeds, the circuit closes and traffic returns to the
primary. If it fails, the circuit reopens with a longer timeout (60s). Monitoring dashboards
show the failover event, cost impact (the secondary model might be more expensive), and latency
changes. The on-call engineer is paged but the system self-healed."

### Question 13: How would you implement A/B testing for agent prompts?

**What they are really asking:** Do you think about agent quality as measurable and improvable?

**Strong answer:** "I implement A/B testing with a configuration management layer. Each
experiment has variants (Prompt A and Prompt B), a traffic split (usually 90/10 for safety),
and success metrics (user satisfaction ratings, task completion rate, cost per request, latency).
When a request comes in, I hash the user ID with the experiment ID to deterministically assign
them to a variant -- this ensures the same user always sees the same variant. I log every
request with the experiment ID and variant, then analyze results for statistical significance
using a chi-squared test or similar. The critical nuance for agents is that 'quality' is
multidimensional -- a prompt that improves answer accuracy might increase cost 3x. I track
quality, cost, and latency independently and make trade-off decisions explicitly."

---

## 14. Common Mistakes

### Mistake 1: Retrying Every Error

**The mistake:** Wrapping LLM calls in a generic retry that catches all errors.

**Why it is wrong:** Retrying a 400 Bad Request will fail every time. Retrying a 401
Unauthorized will fail every time. You are wasting time, money, and adding load to an already-
stressed provider. Even worse, retrying a non-idempotent tool call (like sending an email)
can cause duplicate side effects.

**The fix:** Classify errors into retriable and non-retriable. Only retry transient errors
(429, 500, 502, 503, network errors). Never retry client errors (4xx except 429). Check
idempotency before retrying tool calls.

### Mistake 2: Fixed Retry Count Without Budget

**The mistake:** Setting maxRetries to 3 for every request.

**Why it is wrong:** During an outage, every request retries 3 times. If you normally handle
100 requests per minute, you now send 400 requests per minute to a failing service. You are
making the outage worse. This is retry amplification.

**The fix:** Use a retry budget. Limit total retries to 10% of traffic regardless of failure
rate. During an outage, only 10 extra requests per minute (on a base of 100), not 300.

### Mistake 3: No Timeouts on LLM Calls

**The mistake:** Calling the LLM API without a timeout, or using a very long timeout (5
minutes).

**Why it is wrong:** LLM calls occasionally hang indefinitely. Without a timeout, your worker
is blocked forever. With 10 workers and 10 hung calls, your entire service is dead. A 5-minute
timeout means a worker can be stuck for 5 minutes on a request that will never complete.

**The fix:** Set aggressive timeouts: 10-15s for first-token, 30s for total completion. If
the call has not returned by then, fail fast and try the fallback. Use deadline propagation
to prevent timeout accumulation across multiple steps.

### Mistake 4: Caching Without Versioning

**The mistake:** Caching LLM responses keyed only on the prompt text.

**Why it is wrong:** When you update your system prompt, change the model, or modify
parameters, the cache still returns responses generated with the old configuration. Users
see inconsistent behavior -- sometimes getting the old response (from cache) and sometimes
getting the new response (cache miss).

**The fix:** Include the model name, system prompt hash, temperature, and a version number
in the cache key. When any of these change, cached responses are automatically invalidated
because the key no longer matches.

### Mistake 5: Synchronous Agent Execution in HTTP Handlers

**The mistake:** Processing agent requests synchronously in Express route handlers.

**Why it is wrong:** Agent execution takes 5-120 seconds. During that time, the Express worker
is blocked. With the default worker pool, you can handle maybe 10-20 concurrent requests before
the server stops responding. Users experience timeouts, connection drops, and lost work (no
result after waiting 60 seconds because the connection dropped at second 45).

**The fix:** Accept the request, queue it, return a job ID immediately (202 Accepted). Process
asynchronously with a dedicated worker pool. Deliver results via polling, SSE, or webhook.

### Mistake 6: No Graceful Shutdown

**The mistake:** Killing the process with SIGTERM and immediately exiting.

**Why it is wrong:** Active agent runs are terminated mid-execution. The user's request is lost.
LLM costs for the partial execution are wasted. Queue jobs may be left in an inconsistent
state (marked as "processing" but no worker is processing them).

**The fix:** On SIGTERM: stop accepting new requests, wait for active jobs to complete (with a
timeout), persist state for any jobs that cannot complete in time, close connections cleanly,
then exit. BullMQ handles this well -- active jobs that are not completed when the worker dies
are automatically retried by another worker.

### Mistake 7: Ignoring Cost as an Engineering Concern

**The mistake:** Treating LLM cost as a business/billing concern, not an engineering concern.

**Why it is wrong:** A single user can trigger thousands of dollars in API costs in minutes.
An agent bug that enters an infinite loop can drain your entire monthly budget in hours. Without
per-request cost estimation and per-user budgets, you have no circuit breaker for cost.

**The fix:** Implement cost as a first-class engineering concern. Estimate cost before execution.
Track cost per request, per user, per tenant. Set hard limits at every level. Route simple
requests to cheap models. Alert on cost anomalies. Review cost metrics in every sprint review.

### Mistake 8: Testing Only the Happy Path

**The mistake:** Writing tests that verify the agent works when everything goes right.

**Why it is wrong:** Everything goes right on your laptop. Production is defined by what happens
when things go wrong. If you have not tested how your agent behaves when the LLM returns
malformed JSON, when a tool times out, when the circuit breaker opens, when the rate limit is
hit, and when the cost budget is exhausted, you do not know how your agent behaves in
production.

**The fix:** Write more failure tests than success tests. Mock every external dependency and
simulate every failure mode. Run chaos experiments in staging. Load test with realistic traffic
patterns including bursts and sustained high load.

---

## 15. Production Considerations

### Deployment Checklist

Before deploying a production agent, verify:

- [ ] Retry logic handles all retriable error codes (429, 500, 502, 503, 504)
- [ ] Retry logic does NOT retry non-retriable errors (400, 401, 403, 404)
- [ ] Exponential backoff with jitter is implemented (not fixed delay)
- [ ] Retry budget limits total retries to 10% of traffic
- [ ] Retry-After headers are respected
- [ ] Circuit breakers are configured for every external provider
- [ ] Fallback model chain is configured and tested
- [ ] Prompt adaptation works for each fallback model
- [ ] Context truncation works for models with smaller context windows
- [ ] Per-LLM-call timeout is set (30s recommended)
- [ ] Per-tool-call timeout is set (15s recommended)
- [ ] Total agent run timeout is set (120s recommended)
- [ ] Deadline propagation prevents timeout accumulation
- [ ] Agent execution is async (queue-based, not synchronous HTTP)
- [ ] Job queue has priority support and concurrency limits
- [ ] Progress tracking is implemented for long-running jobs
- [ ] Webhook delivery has retry and HMAC signing
- [ ] Exact-match caching is enabled with appropriate TTLs
- [ ] Cache keys include model, prompt hash, and version
- [ ] Per-user rate limiting is enforced (request count and cost)
- [ ] Per-tenant rate limiting is enforced
- [ ] Provider rate limit handling respects 429 and Retry-After
- [ ] Per-request cost estimation gates expensive operations
- [ ] Per-user daily cost limit is enforced
- [ ] All errors are classified (retriable, fallback, client, partial, fatal, cost)
- [ ] All errors produce user-friendly messages (no raw stack traces)
- [ ] Graceful shutdown handles SIGTERM correctly
- [ ] Health check endpoint reports queue depth and provider status
- [ ] Monitoring dashboards track latency, error rate, cost, and cache hit rate
- [ ] Alerts fire on circuit breaker trips, cost anomalies, and error spikes
- [ ] Feature flags enable runtime model and prompt changes without deployment

### Capacity Planning

Production agent capacity depends on:

- **LLM API tier:** Your provider plan determines max requests per minute and tokens per minute.
  Size your worker pool to stay within these limits.
- **Worker concurrency:** Each worker holds an LLM connection for 2-30 seconds. With 5 workers
  and an average of 10s per request, you process 30 requests per minute. Scale workers to match
  your SLA.
- **Redis capacity:** BullMQ stores job data in Redis. At 10,000 jobs per day with 24-hour
  retention, each job averaging 2KB, you need ~20MB of Redis memory. Add cache storage on top.
- **Cost budget:** If your average request costs $0.02 and you process 10,000 requests per day,
  that is $200/day or $6,000/month in LLM costs alone. Budget accordingly.

### Monitoring Essentials

These are the metrics every production agent must track:

1. **Latency:** p50, p95, p99 for LLM calls, tool calls, and total agent runs
2. **Error rate:** Total errors, errors by type (retriable, fatal, cost), errors by provider
3. **Cost:** Per request, per user, per tenant, per model, daily and monthly totals
4. **Cache:** Hit rate (exact + semantic), cache size, TTL expirations
5. **Circuit breaker:** Current state per provider, trip count, time in open state
6. **Queue:** Depth (waiting + active), processing time, retry count, dead letter count
7. **Rate limiting:** Rejected request count per user, per tenant
8. **Fallback:** Fallback activation count, fallback response quality metrics

### Incident Response for Agent Outages

When your agent system has an incident:

1. **Detect:** Automated alerts on error rate > 5%, latency p99 > 30s, or circuit breaker trip.
2. **Triage:** Is it a provider issue (check provider status page), an infrastructure issue
   (check Redis, queue health), or an application issue (check error logs)?
3. **Mitigate:** If provider issue, verify fallback is working. If infrastructure, check
   Redis connectivity and queue backlog. If application, consider increasing degradation level
   to reduce load while investigating.
4. **Communicate:** Update the status page. Notify affected tenants if the issue is prolonged.
5. **Resolve:** Fix the root cause. Verify recovery. Reset circuit breakers if needed.
6. **Postmortem:** Document the incident, root cause, impact, and action items. Update runbooks.

---

## 16. Further Reading

### Official Documentation
- [BullMQ Documentation](https://docs.bullmq.io/) -- Queue management for Node.js
- [OpenAI API Rate Limits](https://platform.openai.com/docs/guides/rate-limits) -- Provider rate limit documentation
- [Anthropic API Rate Limits](https://docs.anthropic.com/en/api/rate-limits) -- Provider rate limit documentation
- [Redis Documentation](https://redis.io/docs/) -- Caching and data structure server

### Production Patterns
- "Release It!" by Michael Nygard -- The definitive book on production stability patterns
  (circuit breakers, bulkheads, timeouts, and more)
- "Designing Data-Intensive Applications" by Martin Kleppmann -- Deep dive into distributed
  systems patterns that apply to agent architectures
- AWS Architecture Blog: "Exponential Backoff and Jitter" -- The seminal blog post on jitter
  strategies with mathematical analysis
- Google SRE Book (free online) -- Production engineering practices from Google

### AI-Specific Production Resources
- "Building LLM Applications for Production" by Chip Huyen -- Practical advice on productionizing
  LLM applications including cost management and evaluation
- OpenAI Cookbook -- Production patterns and best practices for OpenAI API usage
- Anthropic Documentation: "Production Best Practices" -- Provider-specific production guidance

### Related Patterns
- Martin Fowler: "Circuit Breaker" pattern description
- Microsoft Azure: "Retry Pattern" architecture documentation
- AWS: "Throttling Pattern" with token bucket implementation details
- Netflix: "Hystrix" -- The original circuit breaker library (archived but educational)

---

**Next Module:** [Module 15 -- Deployment and Infrastructure](../Module-15-Deployment/README.md)

In Module 15, you will learn how to deploy your production agent to real infrastructure --
Docker containerization, Kubernetes orchestration, CI/CD pipelines, and cloud-native
deployment patterns. You will take everything from this module and ship it.

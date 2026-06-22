# Production Checklist

**A comprehensive checklist for deploying AI agents to production.**

Use this checklist before every production deployment. Items are grouped by category with explanations of why each matters. Not every item applies to every deployment -- use judgment, but document why you skipped anything.

---

## How to Use This Checklist

- **Required** items are marked with `[REQ]` -- these should never be skipped
- **Recommended** items are marked with `[REC]` -- skip with documented justification only
- **Optional** items are marked with `[OPT]` -- nice to have, depends on use case
- Check off items as you complete them
- Keep this checklist in your deployment runbook

---

## 1. Pre-Deployment Fundamentals

### Functional Readiness

- [ ] `[REQ]` **Evaluation suite passes** -- Automated evaluation runs against a representative dataset (100+ examples) and all metrics meet thresholds. WHY: Without evaluation, you are deploying on faith. Regressions from prompt or model changes are invisible without measurement.

- [ ] `[REQ]` **Edge cases tested** -- Agent handles empty inputs, very long inputs, non-English text (if applicable), special characters, and malformed requests without crashing. WHY: Users will send unexpected inputs. An unhandled edge case becomes a production incident.

- [ ] `[REQ]` **Error handling verified** -- Every external dependency (LLM API, database, vector store, tools) has error handling with appropriate fallbacks. WHY: External services fail. Without error handling, one API timeout cascades into a user-facing error.

- [ ] `[REC]` **Load testing completed** -- Tested at 2x expected peak traffic. Response times and error rates stay within SLA. WHY: Load issues are discovered in production at the worst possible time. Test first.

- [ ] `[REC]` **Timeout testing done** -- Verified behavior when LLM API takes 30+ seconds, when tools time out, and when downstream services are slow. WHY: Slow is often worse than down. Timeouts prevent cascading failures.

- [ ] `[REQ]` **Rollback plan documented** -- Clear instructions for reverting to the previous version, including prompt rollback, model rollback, and code rollback. WHY: When things go wrong (and they will), you need to recover in minutes, not hours.

### Configuration

- [ ] `[REQ]` **Environment variables configured** -- All API keys, database URLs, and configuration values are in environment variables, not hardcoded. WHY: Hardcoded secrets leak. Environment-specific values must be configurable.

- [ ] `[REQ]` **Secrets management** -- API keys and credentials stored in a secrets manager (AWS Secrets Manager, Vault, etc.), not in .env files in production. WHY: .env files are easily exposed. Proper secrets management supports rotation and access control.

- [ ] `[REC]` **Feature flags configured** -- New agent behaviors behind feature flags for gradual rollout and instant disable. WHY: Feature flags let you enable/disable features without redeploying. Essential for AI systems where behavior is hard to predict.

- [ ] `[REQ]` **Model configuration externalized** -- Model name, temperature, max tokens, and other parameters are configurable without code changes. WHY: You will need to switch models quickly (deprecation, quality issues, cost). Config changes are faster than deploys.

---

## 2. Reliability

### LLM API Resilience

- [ ] `[REQ]` **Retry logic with exponential backoff** -- Transient LLM API failures retry automatically with jitter to avoid thundering herd. WHY: LLM APIs have occasional failures. Without retry, users see errors for recoverable issues.

- [ ] `[REQ]` **Rate limiting implemented** -- Per-user and system-wide rate limits prevent abuse and API quota exhaustion. WHY: One abusive user or a traffic spike can exhaust your API quota and take down the service for everyone.

- [ ] `[REC]` **Multi-provider failover** -- If the primary LLM provider fails, requests route to a backup provider. WHY: Single-provider dependency means their outage is your outage. Multi-provider failover provides resilience at the cost of complexity.

- [ ] `[REQ]` **Timeout configuration** -- Every LLM call, tool call, and external request has a timeout. WHY: Without timeouts, a single slow request can hold a connection indefinitely, eventually exhausting resources.

- [ ] `[REC]` **Circuit breaker pattern** -- Automatically stop sending requests to a failing dependency and fail fast. WHY: Keeps making requests to a down service wastes resources and increases latency. Circuit breakers fail fast and recover automatically.

### Agent Loop Safety

- [ ] `[REQ]` **Maximum iteration limit** -- Agent loop has a hard cap on iterations (typically 10-25 depending on use case). WHY: Without limits, a confused agent loops infinitely, burning tokens and money.

- [ ] `[REQ]` **Maximum token budget per request** -- Hard limit on total tokens consumed per agent run. WHY: A single runaway request should not drain your budget. Token budgets bound the blast radius.

- [ ] `[REQ]` **Loop detection** -- Detect and break out of repetitive action patterns (same tool called 3+ times with same arguments). WHY: Agents get stuck in loops more often than you think. Detection and recovery is essential.

- [ ] `[REC]` **Graceful degradation** -- When the agent cannot complete a task, it provides a useful partial response rather than an error. WHY: "I couldn't do everything, but here's what I found" is better than "Error: maximum iterations exceeded."

### Data Resilience

- [ ] `[REQ]` **Database connection pooling** -- Connection pool with limits, health checks, and reconnection logic. WHY: Opening a new connection per request is slow and exhausts database connection limits.

- [ ] `[REC]` **Vector database fallback** -- If vector search fails, the agent can still function (possibly with reduced quality). WHY: RAG failure should not mean total agent failure. A degraded response is better than no response.

- [ ] `[REC]` **State persistence** -- Long-running agent tasks checkpoint state so they can resume after failures. WHY: Multi-minute tasks that fail at step 9 of 10 should not restart from scratch.

---

## 3. Security

### Input Security

- [ ] `[REQ]` **Prompt injection defense** -- Input scanning for known injection patterns, clear delimiter separation between system and user content. WHY: Prompt injection is the #1 security risk for LLM applications. Attackers can override agent instructions.

- [ ] `[REQ]` **Input validation** -- Maximum input length, character validation, and format checking. WHY: Oversized or malformed inputs can cause errors, excessive costs, or exploitable behavior.

- [ ] `[REQ]` **PII detection on inputs** -- Scan user inputs for sensitive data (SSN, credit card numbers, etc.) and handle appropriately. WHY: Users will accidentally (or intentionally) send sensitive data. Your system needs to handle this safely.

- [ ] `[REC]` **Content moderation** -- Toxicity detection and filtering on user inputs. WHY: Abusive inputs can lead to harmful outputs or be used in prompt injection attacks.

### Output Security

- [ ] `[REQ]` **Output validation** -- Verify outputs match expected format, don't contain sensitive data, and pass safety checks. WHY: LLMs can generate harmful, inaccurate, or data-leaking content. Output validation is your last line of defense.

- [ ] `[REQ]` **PII detection on outputs** -- Scan agent responses for PII, internal URLs, API keys, or other sensitive data before sending to users. WHY: LLMs can inadvertently leak information from their context. Post-generation scanning catches leaks.

- [ ] `[REC]` **Response length limits** -- Maximum response size to prevent excessive outputs. WHY: Extremely long responses waste tokens, may contain rambling or hallucination, and degrade UX.

### Access Control

- [ ] `[REQ]` **Authentication on all endpoints** -- Every agent API endpoint requires authentication. WHY: Unauthenticated endpoints will be discovered and abused.

- [ ] `[REQ]` **Authorization per user** -- Users can only access their own data and conversations. WHY: Missing authorization leads to data leaks between users.

- [ ] `[REQ]` **Tool-level permissions** -- Each tool has defined access scopes. Agents cannot access tools beyond their permission level. WHY: Principle of least privilege. A customer support agent should not have database admin tools.

- [ ] `[REC]` **API key rotation plan** -- Documented process for rotating LLM API keys and other credentials without downtime. WHY: Keys get leaked. You need to be able to rotate quickly without service interruption.

### Data Security

- [ ] `[REQ]` **Encryption in transit** -- All API calls use TLS/HTTPS. WHY: Unencrypted traffic can be intercepted, exposing user data and API keys.

- [ ] `[REQ]` **Encryption at rest** -- Stored conversations, memories, and user data are encrypted. WHY: Regulatory requirement and defense against data breaches.

- [ ] `[REC]` **Data retention policy** -- Defined and enforced retention periods for conversations, logs, and user data. WHY: Keeping data indefinitely increases breach risk and may violate regulations (GDPR, CCPA).

- [ ] `[REQ]` **No sensitive data in logs** -- PII, API keys, and secrets are redacted from all log outputs. WHY: Logs are often the weakest security link. They are broadly accessible and frequently exported.

---

## 4. Monitoring and Observability

### Logging

- [ ] `[REQ]` **Structured logging** -- JSON-formatted logs with consistent fields (timestamp, request_id, user_id, action, duration). WHY: Structured logs are searchable and parseable. Unstructured logs are nearly useless at scale.

- [ ] `[REQ]` **Request tracing** -- Every request has a unique trace ID that follows it through all components (agent, tools, LLM calls, databases). WHY: Without tracing, debugging production issues in a multi-component system is nearly impossible.

- [ ] `[REQ]` **LLM call logging** -- Every LLM API call is logged with model, token count, latency, and cost. WHY: LLM calls are your biggest expense and most common failure point. You need visibility.

- [ ] `[REC]` **Tool call logging** -- Every tool invocation is logged with tool name, inputs (sanitized), output summary, duration, and success/failure. WHY: Tool failures are a common source of agent issues. Logs enable rapid diagnosis.

### Metrics

- [ ] `[REQ]` **Latency metrics** -- Track p50, p95, p99 latency for end-to-end requests and per-component (LLM, tools, retrieval). WHY: Average latency hides problems. P99 tells you what your worst users experience.

- [ ] `[REQ]` **Error rate tracking** -- Error rate by type (LLM errors, tool errors, timeout, validation failures). WHY: Error rate is the primary health indicator. Segmenting by type enables targeted fixes.

- [ ] `[REQ]` **Cost tracking** -- Real-time cost per request, per user, per day, per model. WHY: LLM costs can spike unexpectedly. Real-time tracking prevents budget overruns.

- [ ] `[REC]` **Quality metrics** -- Task completion rate, user satisfaction (thumbs up/down), guardrail trigger rate. WHY: The system can be "working" (no errors) but producing poor results. Quality metrics catch this.

- [ ] `[REC]` **Token usage metrics** -- Input tokens, output tokens, total tokens per request, broken down by model. WHY: Token usage drives cost. Tracking it enables optimization and anomaly detection.

### Alerting

- [ ] `[REQ]` **Error rate alerts** -- Alert when error rate exceeds threshold (e.g., > 5% for 5 minutes). WHY: Fast detection of incidents. Every minute of delay in detection is a minute of user impact.

- [ ] `[REQ]` **Latency alerts** -- Alert when p95 latency exceeds threshold (e.g., > 10 seconds). WHY: Slow responses frustrate users and may indicate upstream issues.

- [ ] `[REQ]` **Cost alerts** -- Alert when daily spend exceeds 150% of expected. Hard stop at a defined maximum. WHY: Runaway costs from bugs, abuse, or model issues can be financially damaging.

- [ ] `[REC]` **Quality alerts** -- Alert when task completion rate or user satisfaction drops significantly. WHY: Quality degradation is often gradual and invisible without automated detection.

- [ ] `[REC]` **Provider health alerts** -- Monitor LLM provider status pages and alert on degradation. WHY: Early warning of provider issues lets you activate failover before users are impacted.

### Dashboards

- [ ] `[REC]` **Operational dashboard** -- Real-time view of request rate, error rate, latency, and cost. WHY: At-a-glance system health for on-call engineers.

- [ ] `[REC]` **Quality dashboard** -- Task success rate, user satisfaction trends, common failure modes. WHY: Business stakeholders need visibility into agent quality, not just uptime.

- [ ] `[OPT]` **Cost dashboard** -- Cost breakdown by model, user, feature, and time period. WHY: Enables cost optimization decisions and budget forecasting.

---

## 5. Cost Management

### Budget Controls

- [ ] `[REQ]` **Per-request cost limit** -- Maximum token/cost budget per individual request. WHY: Prevents any single request from consuming excessive resources.

- [ ] `[REQ]` **Daily cost cap** -- Hard daily spending limit with automatic throttling or shutdown. WHY: Limits financial exposure from bugs, abuse, or unexpected traffic.

- [ ] `[REC]` **Per-user rate limits** -- Limit requests per user per time period. WHY: Prevents any single user from monopolizing resources or running up costs.

- [ ] `[REC]` **Cost estimation before execution** -- Estimate request cost before executing and reject if over budget. WHY: Cheaper to reject than to execute and then realize it was too expensive.

### Cost Optimization

- [ ] `[REC]` **Model routing implemented** -- Simple queries routed to cheaper models, complex queries to capable models. WHY: Typically reduces costs 40-60% with minimal quality impact. Biggest single cost optimization.

- [ ] `[REC]` **Caching layer active** -- Semantic and/or exact-match caching for repeated queries. WHY: Cache hits cost nearly zero versus full LLM API calls. 20-40% hit rates are common.

- [ ] `[REC]` **Prompt optimization done** -- Prompts reviewed for unnecessary verbosity. System prompts use prompt caching features. WHY: Shorter prompts = fewer tokens = lower cost. Prompt caching reduces cost for repeated prefixes.

- [ ] `[OPT]` **Token usage analysis** -- Regular analysis of token usage patterns to identify optimization opportunities. WHY: Data-driven cost optimization finds savings you would not notice otherwise.

---

## 6. Scaling

### Horizontal Scaling

- [ ] `[REQ]` **Stateless application design** -- No local state that would be lost if the process restarts. State externalized to database/Redis. WHY: Stateless applications can scale horizontally. Stateful ones cannot.

- [ ] `[REQ]` **Health check endpoint** -- `/health` endpoint that verifies the application and its dependencies are operational. WHY: Load balancers and orchestrators need health checks for routing and auto-restart.

- [ ] `[REC]` **Auto-scaling configured** -- Application scales based on request queue depth, CPU, or custom metrics. WHY: Manual scaling cannot respond to traffic spikes fast enough. Auto-scaling matches capacity to demand.

- [ ] `[REC]` **Graceful shutdown** -- Application completes in-flight requests before stopping. WHY: Abrupt shutdown drops active requests, causing user-facing errors.

### Performance

- [ ] `[REC]` **Streaming responses enabled** -- LLM responses stream to the client as they are generated. WHY: Dramatically reduces perceived latency. Users see first tokens in < 1 second instead of waiting 3-8 seconds.

- [ ] `[REC]` **Connection pooling for external services** -- Reuse connections to LLM APIs, databases, and vector stores. WHY: Connection establishment adds latency and resource consumption. Pooling amortizes this cost.

- [ ] `[OPT]` **Async processing for non-real-time tasks** -- Long tasks processed asynchronously with status polling or webhooks. WHY: Not everything needs real-time response. Async processing improves throughput and user experience for long tasks.

---

## 7. Compliance and Legal

### Data Privacy

- [ ] `[REQ]` **Privacy policy updated** -- Privacy policy covers AI agent data usage, LLM provider data handling, and user data storage. WHY: Legal requirement. Users must know how their data is used, including by third-party LLM providers.

- [ ] `[REQ]` **Data processing agreement with LLM provider** -- DPA in place covering data handling, retention, and training use. WHY: Without a DPA, user data sent to LLM APIs may be used for training or retained indefinitely.

- [ ] `[REC]` **GDPR/CCPA compliance** -- Data subject access requests, right to deletion, and data portability are supported. WHY: Legal requirement in EU and California. Non-compliance risks significant fines.

- [ ] `[REC]` **Data residency requirements** -- Data stored and processed in required geographic regions. WHY: Some regulations require data to stay within specific jurisdictions.

### AI-Specific Compliance

- [ ] `[REC]` **AI disclosure** -- Users are informed they are interacting with an AI agent, not a human. WHY: Transparency requirement in many jurisdictions (EU AI Act, various state laws).

- [ ] `[REC]` **Bias testing** -- Agent tested for biased behavior across demographics, use cases, and input styles. WHY: Biased AI systems create legal, reputational, and ethical risks.

- [ ] `[OPT]` **Model card / system documentation** -- Documented capabilities, limitations, and intended use cases. WHY: Required by EU AI Act for certain risk categories. Good practice regardless.

- [ ] `[OPT]` **Audit trail** -- Complete audit trail of all agent decisions and actions for high-risk applications. WHY: Required in regulated industries (finance, healthcare, legal). Enables post-incident analysis.

---

## 8. User Experience

### Error Communication

- [ ] `[REQ]` **User-friendly error messages** -- Errors shown to users are helpful and actionable, not technical stack traces. WHY: "Something went wrong, please try again" is better than "Error: ECONNRESET" but "I'm having trouble connecting to search right now. I can still answer from what I know -- would you like me to try?" is better still.

- [ ] `[REC]` **Status indicators** -- Users can see when the agent is thinking, searching, or executing tools. WHY: Without status, long processing times feel like the system is broken.

- [ ] `[REC]` **Feedback mechanism** -- Users can rate responses (thumbs up/down) and provide corrections. WHY: User feedback is the most valuable signal for quality improvement. Make it frictionless.

### Transparency

- [ ] `[REC]` **Source attribution** -- When using RAG, cite sources so users can verify. WHY: Builds trust. Users can check facts and learn where information comes from.

- [ ] `[REC]` **Confidence signaling** -- Agent communicates uncertainty appropriately ("I'm not sure about this, but..." or "Based on the documentation..."). WHY: False confidence erodes trust faster than admitted uncertainty.

- [ ] `[OPT]` **Action transparency** -- Users can see what tools the agent used and what steps it took. WHY: Transparency builds trust and helps users understand (and debug) agent behavior.

---

## 9. Documentation and Operations

### Documentation

- [ ] `[REQ]` **Runbook** -- Step-by-step guide for common operational tasks (restart, rollback, scale up, investigate errors). WHY: On-call engineers need to act quickly. A runbook turns a 30-minute investigation into a 5-minute response.

- [ ] `[REQ]` **Architecture documentation** -- System architecture diagram showing all components and their interactions. WHY: New team members and on-call engineers need to understand how the system works.

- [ ] `[REC]` **Prompt documentation** -- All prompts documented with their purpose, expected behavior, and evaluation results. WHY: Prompts are the most frequently changed component. Documentation prevents "what does this prompt do?" questions.

- [ ] `[REC]` **Incident response plan** -- Defined roles, communication plan, and escalation path for production incidents. WHY: Incidents are stressful. Pre-defined plans prevent chaos and ensure systematic response.

### Operations

- [ ] `[REQ]` **On-call rotation** -- Someone is responsible for production issues 24/7 (or during business hours for non-critical systems). WHY: Production issues don't wait for business hours. Someone needs to be reachable.

- [ ] `[REC]` **Regular quality reviews** -- Weekly or biweekly review of agent performance, failure modes, and user feedback. WHY: Continuous improvement requires regular attention. Quality degrades without active management.

- [ ] `[REC]` **Dependency update process** -- Regular updates of LLM SDKs, frameworks, and libraries with testing. WHY: Outdated dependencies have security vulnerabilities and miss improvements. But untested updates can break things.

---

## Quick Reference: Minimum Viable Production Checklist

If you are deploying fast and need the absolute minimum, these are non-negotiable:

```
[ ] Evaluation suite passes
[ ] Error handling for all external dependencies
[ ] Rollback plan documented
[ ] Prompt injection defense
[ ] Authentication and authorization
[ ] Maximum iteration limit and token budget
[ ] Structured logging with request tracing
[ ] Error rate and cost alerting
[ ] Per-request and daily cost limits
[ ] Health check endpoint
[ ] User-friendly error messages
[ ] Runbook
```

Everything else can be added iteratively, but these 12 items must be in place before users touch your agent.

---

*Review this checklist before every production deployment. Update it as you discover new failure modes.*

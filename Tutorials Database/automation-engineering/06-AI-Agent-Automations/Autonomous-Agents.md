# Autonomous Agents

## What "Autonomous" Means (And What It Doesn't)

A fully autonomous agent runs without human intervention. It observes its environment, makes decisions, takes actions, and adapts — all on its own. This is the most powerful form of agent, and the most dangerous.

"Autonomous" is a spectrum, not a binary:

```
AUTONOMY SPECTRUM:

Low Autonomy                                         High Autonomy
      │                                                    │
      ▼                                                    ▼
┌──────────────┐  ┌──────────────┐  ┌──────────────┐  ┌──────────────┐
│ Fully Manual │  │ Human-in-the │  │  Human-on-   │  │   Fully      │
│              │  │    Loop      │  │  the-Loop    │  │  Autonomous  │
│ Agent only   │  │              │  │              │  │              │
│ proposes     │  │ Agent acts,  │  │ Agent runs   │  │ Agent runs   │
│ action       │  │ human        │  │ autonomously,│  │ indefinitely,│
│              │  │ approves     │  │ human can    │  │ no human     │
│              │  │ each one     │  │ intervene    │  │ involvement  │
└──────────────┘  └──────────────┘  └──────────────┘  └──────────────┘
        ↑                 ↑                 ↑                 ↑
   CRM data entry    Email drafts     Monitoring bots    Trading bots
   Document review   Code changes     Scheduled tasks    Self-healing infra
```

Most production systems sit at "human-on-the-loop" — the agent runs autonomously but you get alerts, can override, and have circuit breakers.

True fully autonomous agents are appropriate only for well-understood, bounded domains with clear success criteria and reversible actions.

---

## Goal-Based Architecture

An autonomous agent needs a goal representation that guides all decisions:

```
┌─────────────────────────────────────────────────────────────┐
│                  GOAL-BASED ARCHITECTURE                     │
│                                                             │
│  ┌───────────────────────────────────────────────────────┐  │
│  │  GOAL DEFINITION                                       │  │
│  │  - Primary objective: "Database error rate < 0.1%"    │  │
│  │  - Success criteria: specific, measurable             │  │
│  │  - Time horizon: "Check every 5 minutes"              │  │
│  │  - Boundaries: "Only restart services, don't modify   │  │
│  │    config files or delete data"                        │  │
│  └───────────────────────────────────────────────────────┘  │
│                           │                                  │
│                           ▼                                  │
│  ┌───────────────────────────────────────────────────────┐  │
│  │  PERCEPTION                                            │  │
│  │  - Monitor metrics (error rates, latency, CPU)        │  │
│  │  - Read logs                                          │  │
│  │  - Check service health                               │  │
│  └───────────────────────────────────────────────────────┘  │
│                           │                                  │
│                           ▼                                  │
│  ┌───────────────────────────────────────────────────────┐  │
│  │  DECISION                                             │  │
│  │  - Is the goal being met?                             │  │
│  │  - If not: what action would fix it?                  │  │
│  │  - Is that action within my boundaries?               │  │
│  │  - What's the risk level?                             │  │
│  └───────────────────────────────────────────────────────┘  │
│                           │                                  │
│                           ▼                                  │
│  ┌───────────────────────────────────────────────────────┐  │
│  │  ACTION                                               │  │
│  │  - Execute the fix                                    │  │
│  │  - Verify it worked                                   │  │
│  │  - Log everything                                     │  │
│  └───────────────────────────────────────────────────────┘  │
└─────────────────────────────────────────────────────────────┘
```

---

## Safety Guardrails: The Non-Negotiables

Before deploying any autonomous agent to production, implement all of these.

### 1. Action Allowlist

The agent may ONLY take actions from an explicit, pre-approved list:

```javascript
// Immutable allowlist — defined at deployment time, not at runtime
const ACTION_ALLOWLIST = Object.freeze({
  // Service management
  'restart_service': {
    description: 'Restart a named service',
    params: ['service_name'],
    allowed_targets: ['api-server', 'worker', 'cache'],  // Not: database, message-queue
    reversible: true,
    risk_level: 'medium'
  },
  'scale_service': {
    description: 'Change replica count for a service',
    params: ['service_name', 'replica_count'],
    constraints: { replica_count: { min: 1, max: 20 } },
    reversible: true,
    risk_level: 'low'
  },
  'clear_cache': {
    description: 'Clear application cache',
    params: ['cache_key_pattern'],
    allowed_patterns: ['api:*', 'session:*'],  // Not: 'user:*', 'billing:*'
    reversible: false,  // Cache is gone, but data isn't
    risk_level: 'low'
  },
  // Notifications
  'send_alert': {
    description: 'Send alert to on-call engineer',
    params: ['severity', 'message'],
    reversible: true,
    risk_level: 'low'
  }
  // Everything NOT in this list is forbidden
});

function validateAction(actionName, params) {
  if (!ACTION_ALLOWLIST[actionName]) {
    throw new Error(`Action "${actionName}" is not in the allowlist`);
  }

  const spec = ACTION_ALLOWLIST[actionName];

  // Validate params match spec
  if (spec.constraints) {
    for (const [param, constraint] of Object.entries(spec.constraints)) {
      if (constraint.min !== undefined && params[param] < constraint.min) {
        throw new Error(`${param} must be >= ${constraint.min}`);
      }
      if (constraint.max !== undefined && params[param] > constraint.max) {
        throw new Error(`${param} must be <= ${constraint.max}`);
      }
    }
  }

  // Validate target restrictions
  if (spec.allowed_targets && !spec.allowed_targets.includes(params.service_name)) {
    throw new Error(`Service "${params.service_name}" is not an allowed target for ${actionName}`);
  }

  return true;
}
```

### 2. Budget Limits

Agents can drain API/cost budgets rapidly if they loop. Hard limits are essential:

```javascript
class BudgetManager {
  constructor(limits) {
    this.limits = limits;
    this.usage = {
      api_calls: 0,
      llm_tokens: 0,
      actions_taken: 0,
      cost_usd: 0
    };
    this.startTime = Date.now();
  }

  checkAndIncrement(type, amount = 1) {
    const limit = this.limits[type];
    if (!limit) return; // No limit defined for this type

    const current = this.usage[type] + amount;
    if (current > limit) {
      throw new BudgetExceededError(
        `Budget exceeded: ${type} limit is ${limit}, attempted to use ${current}`
      );
    }
    this.usage[type] = current;
  }

  checkTimeLimit() {
    const elapsed = Date.now() - this.startTime;
    if (elapsed > this.limits.max_duration_ms) {
      throw new BudgetExceededError(
        `Time limit exceeded: ${elapsed}ms > ${this.limits.max_duration_ms}ms`
      );
    }
  }
}

// Configure limits per agent deployment
const budget = new BudgetManager({
  api_calls: 100,          // Max 100 tool calls per run
  llm_tokens: 50000,       // Max 50K tokens consumed
  actions_taken: 10,       // Max 10 actual actions (restarts, etc.)
  cost_usd: 1.00,          // Max $1 per run
  max_duration_ms: 300000  // Max 5 minutes per run
});
```

### 3. Human-in-the-Loop Checkpoints

For high-risk actions, pause and wait for human approval:

```javascript
async function executeAction(action, params, riskLevel) {
  // Low risk: execute immediately
  if (riskLevel === 'low') {
    return await performAction(action, params);
  }

  // Medium risk: notify and execute with delay (allows cancellation)
  if (riskLevel === 'medium') {
    await notifyOnCall({
      message: `Agent will execute: ${action}(${JSON.stringify(params)}) in 5 minutes`,
      cancelUrl: `${AGENT_API}/cancel/${currentRunId}`
    });

    // Wait 5 minutes — human can cancel via the URL
    await sleep(5 * 60 * 1000);

    if (await isRunCancelled(currentRunId)) {
      return { status: 'cancelled', reason: 'Human cancelled action' };
    }

    return await performAction(action, params);
  }

  // High risk: require explicit approval
  if (riskLevel === 'high') {
    const approval = await requestApproval({
      action: action,
      params: params,
      reason: `Agent believes this action is needed to fix: ${currentIssue}`,
      timeout: 30 * 60 * 1000  // 30 minute approval window
    });

    if (!approval.approved) {
      return { status: 'rejected', reason: approval.reason };
    }

    return await performAction(action, params);
  }
}
```

### 4. Rollback Capability

Before any destructive action, create a rollback point:

```javascript
async function executeWithRollback(action, params) {
  // Capture current state
  const snapshot = await captureState(params.service_name);

  try {
    const result = await performAction(action, params);

    // Verify the action helped
    const postActionHealth = await checkHealth(params.service_name);

    if (postActionHealth.status === 'worse') {
      console.warn('Action made things worse — rolling back');
      await rollback(snapshot);
      return { status: 'rolled_back', reason: 'Action increased error rate' };
    }

    return result;

  } catch (error) {
    await rollback(snapshot);
    throw error;
  }
}

async function captureState(serviceName) {
  return {
    timestamp: Date.now(),
    service: serviceName,
    replica_count: await getReplicaCount(serviceName),
    config: await getServiceConfig(serviceName),
    metrics: await getCurrentMetrics(serviceName)
  };
}
```

---

## Monitoring Autonomous Systems

You must be able to observe what your agent is doing at all times.

```
┌──────────────────────────────────────────────────────────────┐
│                  MONITORING DASHBOARD                         │
│                                                              │
│  Agent Status: RUNNING  │  Run #4892  │  Started: 10:35 UTC │
│                                                              │
│  Budget Usage:                                               │
│  API calls:   ▓▓▓░░░░░░░  32/100                            │
│  LLM tokens:  ▓▓░░░░░░░░  12K/50K                           │
│  Actions:     ▓░░░░░░░░░   2/10                              │
│  Cost:        ▓░░░░░░░░░  $0.23/$1.00                        │
│                                                              │
│  Recent Actions:                                             │
│  10:35:12  OBSERVE  Error rate: 2.3% (threshold: 0.1%)      │
│  10:35:15  THINK    Analyzing pattern in last 100 errors     │
│  10:35:22  ACT      Restarted api-server (replicas: 3→3)    │
│  10:35:45  OBSERVE  Error rate: 2.1% (still above threshold) │
│  10:35:48  THINK    Restart didn't help. Looking at DB...    │
│  10:36:02  ACT      Cleared cache (api:*)                    │
│  10:36:15  OBSERVE  Error rate: 0.08% (below threshold ✓)   │
│                                                              │
│  [Cancel Run]  [Pause]  [View Full Log]  [Adjust Limits]    │
└──────────────────────────────────────────────────────────────┘
```

### Structured Agent Logging

```javascript
class AgentLogger {
  constructor(runId, agentName) {
    this.runId = runId;
    this.agentName = agentName;
    this.events = [];
  }

  log(eventType, data) {
    const event = {
      run_id: this.runId,
      agent: this.agentName,
      event_type: eventType,  // 'observe', 'think', 'act', 'error', 'complete'
      timestamp: new Date().toISOString(),
      data: data
    };

    this.events.push(event);

    // Write to persistent log
    this.persistEvent(event);

    // Emit for real-time monitoring
    this.emit('event', event);

    // Alert on concerning patterns
    this.checkAlertConditions(event);
  }

  checkAlertConditions(event) {
    // Alert if agent is taking too many actions in a short time
    const recentActions = this.events
      .filter(e => e.event_type === 'act')
      .filter(e => Date.now() - new Date(e.timestamp) < 60000);

    if (recentActions.length > 5) {
      this.sendAlert('HIGH_ACTION_RATE',
        `Agent took ${recentActions.length} actions in the last minute`
      );
    }

    // Alert if the same action is being retried repeatedly
    const lastThreeActions = this.events
      .filter(e => e.event_type === 'act')
      .slice(-3);

    if (lastThreeActions.length === 3 &&
        lastThreeActions.every(a => a.data.action === lastThreeActions[0].data.action)) {
      this.sendAlert('ACTION_LOOP',
        `Agent has taken the same action 3 times in a row: ${lastThreeActions[0].data.action}`
      );
    }
  }
}
```

---

## Complete Example: Autonomous Data Pipeline Agent

This agent monitors a data pipeline, detects issues, and self-heals.

### What It Does

```
┌──────────────────────────────────────────────────────────────┐
│           PIPELINE MONITORING AGENT                          │
│                                                              │
│  Every 5 minutes:                                            │
│  1. Check pipeline health metrics                            │
│  2. Analyze for anomalies                                    │
│  3. If issue detected:                                       │
│     a. Identify root cause                                   │
│     b. Check if it's within auto-fix capabilities           │
│     c. Apply fix (from allowlist only)                      │
│     d. Verify fix worked                                     │
│     e. If fix failed: escalate to human                      │
│  4. Log all actions                                          │
│  5. Generate daily summary                                   │
└──────────────────────────────────────────────────────────────┘
```

### The Agent Workflow (n8n)

```
[Schedule: Every 5 min]
        │
        ▼
[Fetch Pipeline Metrics]
        │
        ▼
[Check Thresholds (Code Node)]
        │
        ├── [All OK] → [Log Status] → [End]
        │
        └── [Issue Detected]
                │
                ▼
        [Diagnostics Agent]
                │
                ▼
        [Check Action Allowlist (Code Node)]
                │
                ├── [Can Auto-Fix] → [Execute Fix] → [Verify Fix]
                │                                         │
                │                                    ┌────┴────┐
                │                                    │         │
                │                                  Fixed    Not Fixed
                │                                    │         │
                │                               [Log + End]  [Escalate]
                │
                └── [Cannot Auto-Fix] → [Alert On-Call] → [Log + End]
```

### Diagnostics Agent System Prompt

```
You are an autonomous infrastructure monitoring agent. Your job is to detect and fix data pipeline issues.

## Your Capabilities (ONLY THESE — no other actions)
1. restart_pipeline(pipeline_name) — Restart a named pipeline
2. reprocess_batch(batch_id) — Trigger reprocessing of a failed batch
3. scale_workers(pipeline_name, count) — Scale worker count (1-10 only)
4. clear_queue(queue_name) — Clear a stuck message queue
5. send_alert(severity, message) — Alert the on-call engineer

## Decision Rules
- If error rate > 1%: Check if it's data quality or infrastructure
  - Data quality: send_alert (can't auto-fix data issues)
  - Infrastructure (OOM, timeout): restart_pipeline
- If lag > 30 minutes: scale_workers up by 2
- If queue depth > 10,000: clear_queue (only if messages are > 24 hours old)
- If same pipeline fails 3 times in 1 hour: send_alert, do NOT retry

## Escalate Immediately (do NOT attempt fix)
- Any database connection errors
- Any schema validation failures
- Any authentication errors
- Any issue affecting > 3 pipelines simultaneously

## Output Format
Always output:
{
  "diagnosis": "what the issue is",
  "root_cause": "why it's happening",
  "action": "action_name or 'escalate'",
  "action_params": {...},
  "confidence": "high|medium|low",
  "reasoning": "why this action"
}
```

### Code Node: Execute Fix with Guardrails

```javascript
// Receives the agent's recommended action
const recommendation = $input.first().json;
const { action, action_params, confidence } = recommendation;

// Safety check 1: Is this in the allowlist?
const ALLOWED_ACTIONS = [
  'restart_pipeline', 'reprocess_batch', 'scale_workers',
  'clear_queue', 'send_alert'
];

if (!ALLOWED_ACTIONS.includes(action)) {
  await sendAlert('SECURITY', `Agent attempted unauthorized action: ${action}`);
  return [{ json: { status: 'blocked', reason: 'Action not in allowlist' } }];
}

// Safety check 2: Confidence threshold
if (confidence === 'low') {
  await sendAlert('INFO', `Low-confidence fix recommended: ${action}. Not executing automatically.`);
  return [{ json: { status: 'skipped', reason: 'Confidence too low' } }];
}

// Safety check 3: Rate limiting (max 3 auto-fixes per hour)
const recentFixes = await getRecentFixes(60); // last 60 minutes
if (recentFixes.length >= 3) {
  await sendAlert('WARNING',
    `Auto-fix rate limit reached (${recentFixes.length} in last hour). Escalating.`
  );
  return [{ json: { status: 'rate_limited', reason: 'Too many recent fixes' } }];
}

// Safety check 4: Parameter validation
if (action === 'scale_workers') {
  const count = action_params.count;
  if (count < 1 || count > 10 || !Number.isInteger(count)) {
    await sendAlert('ERROR', `Invalid scale_workers param: count=${count}`);
    return [{ json: { status: 'blocked', reason: 'Invalid parameters' } }];
  }
}

// All checks passed — execute the action
try {
  const result = await executeAction(action, action_params);
  await logAction({
    action,
    params: action_params,
    result,
    diagnosis: recommendation.diagnosis,
    confidence
  });

  return [{
    json: {
      status: 'executed',
      action,
      result,
      timestamp: new Date().toISOString()
    }
  }];
} catch (error) {
  await sendAlert('ERROR', `Auto-fix execution failed: ${error.message}`);
  return [{ json: { status: 'failed', error: error.message } }];
}
```

---

## When NOT to Use Autonomous Agents

Autonomous agents are powerful but inappropriate in many situations. Be honest with yourself:

**Do not use autonomous agents when:**

1. **Actions are irreversible**: Sending emails to customers, deleting data, making purchases. Once done, it's done. Require human approval.

2. **Domain has regulatory requirements**: Finance, healthcare, legal. Automated decisions in these domains require audit trails and human accountability that autonomous agents don't naturally provide.

3. **The cost of errors is high**: If a bug in your agent logic causes it to restart production databases 50 times, you need the human circuit breaker.

4. **You don't fully understand the domain**: Agents inherit your misunderstanding and amplify it at scale.

5. **Trust in the LLM isn't established**: Have you tested your agent extensively in staging? Have you seen it handle edge cases? No? Don't deploy autonomously.

6. **Recovery is complex**: If something goes wrong, can you restore to a known-good state easily? If recovery requires manual forensic work, you need more guardrails.

---

## Production Deployment Checklist

Before going live with an autonomous agent:

```
PRE-DEPLOYMENT:
[ ] Action allowlist is defined and reviewed
[ ] Budget limits are set conservatively (start 10x lower than you think you need)
[ ] Rollback capability exists for all non-trivial actions
[ ] All actions are logged to persistent, immutable storage
[ ] Alerting is configured for: budget exceeded, action loops, escalations
[ ] Staging environment testing complete (minimum 2 weeks)
[ ] Edge cases documented and tested

DEPLOYMENT:
[ ] Start with human-in-the-loop, then graduate to human-on-the-loop
[ ] Initial 48 hours: monitor every run manually
[ ] Week 1: daily review of all runs and actions
[ ] Month 1: weekly review
[ ] Ongoing: alert-driven review

OPERATIONS:
[ ] Runbook exists for common agent failures
[ ] On-call rotation includes "agent issues" as a category
[ ] Regular review of agent decisions for quality drift
[ ] Quarterly review: is the agent still operating within its intended scope?
```

---

## Further Reading

- [Anthropic: Building Effective Agents](https://www.anthropic.com/research/building-effective-agents) — best practices from the model creators
- [AI Safety for Autonomous Agents](https://arxiv.org/abs/2309.01446) — research on safety constraints
- [Responsible AI in Production](https://docs.aws.amazon.com/wellarchitected/latest/machine-learning-lens/responsible-ai.html) — AWS perspective on production AI systems
- [AutoGPT Architecture](https://github.com/Significant-Gravitas/AutoGPT) — reference implementation (study the safeguards)

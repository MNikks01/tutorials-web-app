# n8n — Execution Logs & Monitoring

## Overview

Every time a workflow runs, n8n records an execution: what triggered it, which nodes ran, what data flowed through each node, whether it succeeded or failed, and how long it took. This history is invaluable for debugging, auditing, and performance tuning.

```
┌────────────────────────────────────────────────────────────┐
│                   Execution Lifecycle                        │
│                                                              │
│  Trigger fires                                              │
│       │                                                     │
│       ▼                                                     │
│  Execution created (status: running)                        │
│       │                                                     │
│       ▼                                                     │
│  Nodes execute sequentially                                 │
│  Each node's input/output saved to DB                      │
│       │                                                     │
│       ▼                                                     │
│  Execution complete                                         │
│  Status: success / error / waiting                         │
│  Duration recorded                                          │
│  Stored in n8n database                                     │
└────────────────────────────────────────────────────────────┘
```

---

## 1. Execution History UI

Access via: **Left sidebar → Executions** (clock icon), or open a workflow → **Executions** tab.

### What You See

```
┌──────────────────────────────────────────────────────────┐
│  Executions                         [Filter] [Refresh]    │
│                                                            │
│  Status │ Workflow          │ Started    │ Duration        │
│  ──────────────────────────────────────────────────────  │
│  ✓ OK   │ Invoice Generator │ 2 min ago  │ 1.2s            │
│  ✓ OK   │ Invoice Generator │ 7 min ago  │ 0.9s            │
│  ✗ ERR  │ Lead Sync         │ 12 min ago │ 3.4s            │
│  ✓ OK   │ Daily Report      │ 1 hour ago │ 45s             │
│  ✗ ERR  │ Lead Sync         │ 2 hours ago│ 0.2s            │
│                                                            │
│  [Load more]                                               │
└──────────────────────────────────────────────────────────┘
```

### Filtering Executions

Use the filter panel to narrow down:
- **Status:** All / Success / Error / Waiting
- **Workflow:** specific workflow name
- **Date range:** last hour, last 24h, last 7 days, custom
- **Execution ID:** jump to a specific execution by ID

---

## 2. Execution Detail View

Click any execution to open its detail view — a replay of the entire run.

```
┌────────────────────────────────────────────────────────────┐
│  Execution #12847  ✓ Success  Started: 2024-01-15 09:32:11 │
│  Duration: 2.3s                                             │
│                                                             │
│  [Workflow Canvas with node results]                        │
│                                                             │
│  Webhook Trigger   →   Set   →   HTTP Request   →   Slack  │
│       1 item           1 item      1 item            1 item │
│       12ms             5ms         1.8s              0.4s   │
│                                                             │
└────────────────────────────────────────────────────────────┘
```

Click any node in the detail view to see:
- Input items (before node ran)
- Output items (after node ran)
- Node execution time
- Error details (if failed)

---

## 3. Log Levels

n8n uses different log levels controlled by the `N8N_LOG_LEVEL` environment variable.

| Level | What's logged | When to use |
|---|---|---|
| `debug` | Everything: queries, internal operations, item transformations | Tracing a hard-to-reproduce bug |
| `info` | Workflow starts, completions, trigger fires | Normal development |
| `warn` | Non-fatal issues, deprecation warnings | Monitoring |
| `error` | Failures only | Production alerting |

```bash
# .env
N8N_LOG_LEVEL=info    # recommended for production

# Enable file logging
N8N_LOG_OUTPUT=console,file
N8N_LOG_FILE_LOCATION=/var/log/n8n/n8n.log
N8N_LOG_FILE_MAX_SIZE=20  # MB, default 16
N8N_LOG_FILE_MAX_COUNT=100  # keep last 100 log files
```

### Reading Logs

```bash
# Tail live logs
tail -f /var/log/n8n/n8n.log

# Or Docker
docker logs n8n -f --tail 200

# Filter for specific workflow
docker logs n8n 2>&1 | grep "workflow_id=42"

# Filter errors only
docker logs n8n 2>&1 | grep '"level":"error"'

# Pretty print JSON logs
docker logs n8n 2>&1 | python3 -m json.tool
```

---

## 4. Execution Data Retention

By default, n8n stores all execution data (all node inputs/outputs). For high-volume workflows this can fill up your database quickly.

### Configure Data Retention

**Per workflow** (Workflow Settings → Execution Data):
- Save Manual Executions: Yes/No
- Save Successful Production Executions: Yes / None / Latest Only
- Save Failed Executions: Yes / None

**Globally** (environment variables):
```bash
# Prune executions older than N hours
EXECUTIONS_DATA_PRUNE=true
EXECUTIONS_DATA_MAX_AGE=168       # hours (7 days)
EXECUTIONS_DATA_PRUNE_MAX_COUNT=10000  # keep max 10k executions
```

### Strategy by Workflow Type

```
Low-volume, critical workflows (payment, orders):
  → Save all executions, long retention (30+ days)

High-volume workflows (every-minute polling):
  → Save errors only, short retention (7 days)
  → Or: save "Latest Only" for quick debugging

Development workflows:
  → Save all during dev, switch to errors-only in prod
```

---

## 5. Monitoring Workflow Health

### Key Metrics to Watch

**Error rate:** What percentage of executions fail?
```
Error rate = (failed executions / total executions) × 100%

Healthy:  < 1%
Warning:  1-5%
Critical: > 5%
```

**Execution duration:** How long does each run take?
```
Set baselines during normal operation.
Alert if duration exceeds 2× baseline.
```

**Execution volume:** Are triggers firing as expected?
```
A sudden drop to zero executions from a schedule trigger
often means the trigger stopped working (not that nothing happened).
```

### Building a Monitoring Dashboard

Create a dedicated monitoring workflow that runs hourly:

```
Schedule Trigger (hourly)
       │
       ▼
HTTP Request: GET n8n Executions API
  URL: https://your-n8n.com/api/v1/executions
  Params: status=error, limit=100, since=1h ago
       │
       ▼
Code Node: analyze errors
  - group by workflow name
  - count per workflow
  - identify any workflow with > threshold errors
       │
       ▼
IF: {{ errorCount > 0 }}
  │             │
  ▼             ▼
Send Slack    NoOp
Alert
```

---

## 6. Using the n8n REST API for Log Access

You can query execution data programmatically:

```bash
# List recent executions (requires API key)
curl -H "X-N8N-API-KEY: your_api_key" \
  "https://your-n8n.com/api/v1/executions?limit=25&status=error"

# Get specific execution with all node data
curl -H "X-N8N-API-KEY: your_api_key" \
  "https://your-n8n.com/api/v1/executions/12847?includeData=true"

# List all executions for a specific workflow
curl -H "X-N8N-API-KEY: your_api_key" \
  "https://your-n8n.com/api/v1/executions?workflowId=42&limit=100"
```

Response structure:
```json
{
  "data": [
    {
      "id": "12847",
      "finished": true,
      "mode": "trigger",
      "retryOf": null,
      "retrySuccessId": null,
      "startedAt": "2024-01-15T09:32:11.000Z",
      "stoppedAt": "2024-01-15T09:32:13.300Z",
      "workflowId": "42",
      "workflowData": { ... },
      "status": "success"
    }
  ],
  "nextCursor": "eyJpZCI6..."
}
```

---

## 7. Execution Annotations and Notes

You can add notes to workflows (not individual executions) to document what a workflow does, which helps future debugging:

1. Click the canvas background (no node selected)
2. Right-click → **Add Note**
3. Notes are saved with the workflow and visible in the editor

For executions, use descriptive node names — `"Fetch User from Salesforce"` is more useful in execution history than `"HTTP Request"`.

---

## 8. Performance Analysis

Use execution history to identify slow workflows:

### Finding Slow Nodes

1. Open any execution → click each node → check execution time
2. The node that took longest is your bottleneck

```
Typical node execution times (reference):
  Set node:              < 5ms
  IF node:               < 5ms
  Code node (simple):    < 50ms
  HTTP Request:          100ms–5s (network dependent)
  Database query:        10ms–500ms
  AI/LLM node:           1s–30s (model dependent)
```

### Timing in Code Nodes

```javascript
const startTime = Date.now();

// ... do work ...

const elapsed = Date.now() - startTime;
console.log(`[Performance] Processing ${items.length} items took ${elapsed}ms`);

// Alert if too slow
if (elapsed > 5000) {
  console.warn(`[Performance] Slow execution: ${elapsed}ms for ${items.length} items`);
}
```

---

## 9. Alerting on Execution Failures

### Simple: Error Workflow

Set an Error Workflow (see Error-Handling.md) for all critical workflows. The Error Trigger fires automatically when a workflow fails.

### Advanced: Polling for Failures

```javascript
// Runs every 5 minutes, checks for recent failures
const since = DateTime.now().minus({ minutes: 5 }).toISO();

const response = await $http.get(
  `${$env.N8N_BASE_URL}/api/v1/executions?status=error&since=${since}`,
  { headers: { 'X-N8N-API-KEY': $env.N8N_API_KEY } }
);

const failures = response.data.data;

if (failures.length > 0) {
  const message = failures
    .map(e => `• ${e.workflowData.name} (exec #${e.id})`)
    .join('\n');

  // send alert...
  return [{ json: { alertNeeded: true, message, count: failures.length } }];
}

return [{ json: { alertNeeded: false } }];
```

---

## Common Mistakes

**Mistake 1: Not setting up execution pruning**
Default settings save all execution data forever. A workflow that runs every minute generates 525,600 executions per year. Enable pruning from day one.

**Mistake 2: Relying only on the UI for monitoring**
The UI shows executions for one workflow at a time. For overall system health, build a monitoring workflow that queries the API across all workflows.

**Mistake 3: Ignoring slow nodes until it's a problem**
Check execution times during development. A 3-second HTTP call that runs 1000 times per day adds up to hours of latency.

**Mistake 4: Setting log level to debug in production**
Debug logging is extremely verbose and can fill disk space quickly. Use `info` in production; only use `debug` when actively investigating a bug, then switch back.

---

## Best Practices

1. **Name your nodes clearly** — execution history shows node names, not types.
2. **Enable pruning from day one** — set `EXECUTIONS_DATA_PRUNE=true` before your first deployment.
3. **Save errors always** — even for high-volume workflows, always save failed executions so you can debug them.
4. **Create a monitoring workflow** — don't wait for users to report failures; poll the API proactively.
5. **Set baselines** — know how long your workflows normally take before you can detect anomalies.

---

## Further Reading

- [n8n Docs: Execution data](https://docs.n8n.io/workflows/executions/)
- [n8n Docs: Logging](https://docs.n8n.io/hosting/logging-monitoring/logging/)
- [n8n API: Executions endpoint](https://docs.n8n.io/api/api-reference/#tag/Execution)

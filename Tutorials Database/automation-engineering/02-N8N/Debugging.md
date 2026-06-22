# n8n — Debugging

## Overview

n8n has excellent built-in debugging tools. Unlike traditional code where you add print statements and re-run, n8n lets you inspect every item at every node, pin data to replay specific states, and run individual nodes in isolation.

```
┌──────────────────────────────────────────────────────────┐
│                  Debugging Toolkit                         │
│                                                            │
│  ┌──────────────┐  ┌───────────────┐  ┌───────────────┐ │
│  │  Execution   │  │   Pin Data    │  │  Test Node    │ │
│  │  Preview     │  │               │  │               │ │
│  │  (see all    │  │  (freeze      │  │  (run one     │ │
│  │  node data)  │  │   output)     │  │  node alone)  │ │
│  └──────────────┘  └───────────────┘  └───────────────┘ │
│                                                            │
│  ┌──────────────┐  ┌───────────────┐  ┌───────────────┐ │
│  │  console.log │  │  Step-by-Step │  │  Manual Run   │ │
│  │  in Code     │  │  Execution    │  │               │ │
│  │  Nodes       │  │               │  │               │ │
│  └──────────────┘  └───────────────┘  └───────────────┘ │
└──────────────────────────────────────────────────────────┘
```

---

## 1. Manual Execution (Test Workflow)

The most basic debugging tool: click **Test Workflow** to run the workflow from the trigger with test data.

During a test execution:
- All node outputs are visible in the canvas by clicking a node
- Green checkmarks show successful nodes
- Red X marks show failed nodes
- You can see exactly how many items each node produced

**Keyboard shortcut:** `Cmd+Enter` (Mac) or `Ctrl+Enter` (Windows/Linux)

### Running Partial Workflows

You don't have to run from the start every time:

1. Right-click a node → **Execute Node** — runs just that node with whatever data was last available
2. Right-click a node → **Run From This Node** — starts execution from here using pinned or live data

---

## 2. Execution Preview (Viewing Node Output)

After running, click any node to open the **Execution Preview** panel:

```
┌────────────────────────────────────────────────────────┐
│  HTTP Request  ✓  3 items                              │
│  ──────────────────────────────────────────────────── │
│  [INPUT]    [OUTPUT]    [TABLE]    [SCHEMA]            │
│                                                         │
│  Item 1:                                               │
│  {                                                     │
│    "id": 101,                                          │
│    "name": "Alice",                                    │
│    "email": "alice@example.com",                       │
│    "status": "active"                                  │
│  }                                                     │
│                                                         │
│  Item 2:  ...                                          │
└────────────────────────────────────────────────────────┘
```

**View modes:**
- **JSON** — raw item data, best for debugging nested structures
- **Table** — tabular view, best for seeing many items at once
- **Schema** — inferred data types and field names
- **INPUT** vs **OUTPUT** — compare what went in vs what came out of the node

---

## 3. Pin Data

Pin data is the most powerful debugging feature. It freezes a node's output so that every subsequent test run uses that fixed data, even if you change the upstream logic.

### Why Pin Data

Scenario: You're building a workflow that processes Stripe webhooks. You don't want to trigger a real payment every time you test. Instead:

1. Trigger once with a real (or sample) event
2. Click the Webhook/Trigger node → **Pin Data**
3. Now the workflow uses that pinned data every time you click Test Workflow
4. You can iterate on downstream nodes without hitting Stripe again

### How to Pin Data

1. Run the workflow once to get real data
2. Click the node whose output you want to pin
3. In the output panel, click the **pin icon** (📌)
4. The node now shows a pin badge

Or, you can manually edit pinned data:
1. Click a node → Pin icon → Edit
2. Paste any JSON you want the node to output

### Pinning Partial Workflows

You can pin data at multiple points — e.g., pin the webhook trigger AND pin an HTTP enrichment node. This lets you test the final processing logic without making any external calls.

```
[Webhook] (pinned)    →    [Enrich] (pinned)    →    [Process] (live)
"new order" payload        enriched customer data      test your logic here
```

---

## 4. console.log in Code Nodes

Code nodes support `console.log()`. Output appears in two places:

1. **Browser console** (F12 → Console tab) when running in the UI
2. **n8n process logs** in your terminal / Docker logs

```javascript
// Basic logging
console.log("Processing item:", $input.first().json);

// Log specific values
const items = $input.all();
console.log(`Received ${items.length} items`);

// Log with labels (easier to grep in logs)
console.log("[OrderProcessor] Starting with", items.length, "orders");

// Pretty print objects
console.log("[OrderProcessor] First item:", JSON.stringify(items[0].json, null, 2));

// Log errors
console.error("[OrderProcessor] Missing required field:", {
  itemIndex: 0,
  missingField: "customerId"
});
```

**Structured logging pattern:**
```javascript
function log(level, message, data = {}) {
  const entry = {
    timestamp: new Date().toISOString(),
    level,
    message,
    workflowId: $workflow.id,
    ...data
  };
  console.log(JSON.stringify(entry));
}

log("info", "Processing started", { itemCount: $input.all().length });
log("warn", "Missing email, using fallback", { userId: item.json.id });
log("error", "Failed to parse JSON", { rawData: item.json.raw });
```

---

## 5. Using the Set Node for Debug Inspection

Add a temporary Set node mid-workflow to compute and display a value you want to verify:

```
[Complex Processing]
        │
        ▼
[Set: debugInfo]    ← temporary debug node
  debugInfo: {{ {
    itemCount: $input.all().length,
    sampleEmail: $json.email,
    computedTotal: $json.items.reduce((s, i) => s + i.price, 0)
  } | json }}
        │
        ▼
[Continue processing...]
```

The Set node output is visible in the execution preview. Delete it before deploying.

---

## 6. IF Node for Conditional Breakpoints

Add an IF node that routes based on a condition you want to inspect:

```
[Processing]
     │
     ▼
IF: {{ $json.amount > 1000 }}
  │              │
  true          false
  │              │
  ▼              ▼
[NoOp]     [Continue]
(inspect    (normal flow)
 big orders)
```

The NoOp branch lets you examine large orders specifically without affecting the normal flow.

---

## 7. Step-Through Execution

For complex workflows, run node by node:

1. Right-click the trigger node → **Execute Node** — runs just the trigger
2. Examine its output
3. Right-click the next node → **Execute Node** — runs with the previous output
4. Continue until you find where the data goes wrong

This is the n8n equivalent of a debugger stepping through code.

---

## 8. Debugging Expressions

Expressions can be tricky. Use these strategies:

**Test in the expression editor:**
- Click any field that accepts expressions
- The expression editor has a preview panel showing the current value
- It highlights errors in real time

**Common expression debugging:**
```javascript
// Check what's actually in $json
{{ JSON.stringify($json) }}

// Check all available fields
{{ Object.keys($json).join(", ") }}

// Debug date parsing
{{ DateTime.fromISO($json.createdAt).isValid }}
{{ DateTime.fromISO($json.createdAt).invalidReason }}

// Check if a value exists
{{ $json.email !== undefined && $json.email !== null }}
```

---

## 9. Debugging Webhook Workflows

Webhooks are hard to debug because you need an external service to call them. Use these approaches:

**Option 1: Use the Test URL**
n8n generates two webhook URLs:
- **Test URL** — only active when you're in the workflow editor with it listening
- **Production URL** — active when workflow is enabled

Use the test URL with a tool like `curl` or Postman:
```bash
curl -X POST https://your-n8n.com/webhook-test/abc-123 \
  -H "Content-Type: application/json" \
  -d '{"event": "new_order", "orderId": 456}'
```

**Option 2: Use RequestBin / ngrok for external services**
Point the external service at ngrok to capture real payloads, then pin that data in n8n.

**Option 3: Use the "Listen for Test Event" button**
Click the Webhook node → **Listen for Test Event** — the node waits for 30 seconds for a real call, captures it, and pins it automatically.

---

## 10. Reading n8n Logs

For server-side debugging (not visible in UI):

```bash
# Docker
docker logs n8n --tail 100 -f

# Direct install
journalctl -u n8n -f

# Filter for errors only
docker logs n8n 2>&1 | grep -i error

# View execution-specific logs
docker logs n8n 2>&1 | grep "execution_id=12345"
```

Set log level in environment:
```bash
N8N_LOG_LEVEL=debug   # verbose, shows all operations
N8N_LOG_LEVEL=info    # default
N8N_LOG_LEVEL=warn    # only warnings and errors
N8N_LOG_LEVEL=error   # only errors
```

---

## Common Mistakes

**Mistake 1: Testing with empty data**
If you hit Test Workflow without a trigger providing data, nodes downstream receive empty arrays. Pin realistic test data.

**Mistake 2: Forgetting to unpin data before production**
Pinned data is only used during test runs. Production executions (triggered by real events) always use live data. But pinned data stays in the workflow file — verify it's appropriate to have in your repo.

**Mistake 3: console.log not visible**
Code node console.log appears in the n8n process stdout, not in the UI execution panel. Check your terminal or Docker logs, not the browser DevTools (unless the Code node is somehow running client-side, which it isn't).

**Mistake 4: Debugging the wrong execution**
The execution preview shows the LAST test run. If you ran the workflow multiple times, make sure you're looking at the relevant one. Check Execution History for older runs.

---

## Debugging Checklist

```
□ Is the trigger receiving data? (click trigger node, check output)
□ Are all required fields present? (check item structure early)
□ Is the expression evaluating correctly? (use expression editor preview)
□ Is the HTTP request getting a 200? (check node output, look at status code)
□ Are all items passing through? (count input vs output items per node)
□ Is an IF node routing everything to one branch? (check both branches)
□ Is there an unexpected error on a node? (red border = error)
□ Did a loop introduce duplicate items? (use Aggregate to inspect)
```

---

## Further Reading

- [n8n Docs: Test mode and execution](https://docs.n8n.io/flow-logic/execution-modes-processes/)
- [n8n Docs: Pin data](https://docs.n8n.io/data/data-pinning/)
- [n8n Docs: Execution history](https://docs.n8n.io/workflows/executions/)

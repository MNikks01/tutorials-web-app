# n8n Advanced — Sub-Workflows

## What Are Sub-Workflows

A sub-workflow is a workflow called from another workflow using the **Execute Workflow** node. It's the n8n equivalent of a function call — you extract reusable logic into a dedicated workflow, then call it from anywhere.

```
┌──────────────────────────────────────────────────────────────┐
│                     Sub-Workflow Pattern                        │
│                                                                 │
│  Main Workflow                     Sub-Workflow                 │
│  ┌─────────────────────┐          ┌──────────────────────┐    │
│  │  Trigger            │          │ Execute Workflow      │    │
│  │       │             │          │   Trigger             │    │
│  │       ▼             │          │       │               │    │
│  │  Process Data       │          │       ▼               │    │
│  │       │             │          │  [Reusable Logic]     │    │
│  │       ▼             │  call    │       │               │    │
│  │  Execute Workflow ──┼─────────▶│       ▼               │    │
│  │  (sub-workflow)     │          │  Return data          │    │
│  │       │             │◀─────────┼──────────────────────┘    │
│  │       ▼  (result)   │          │                           │
│  │  Continue with      │          │                           │
│  │  sub-workflow result│          │                           │
│  └─────────────────────┘          │                           │
└──────────────────────────────────────────────────────────────┘
```

---

## 1. When to Use Sub-Workflows

**Good use cases:**
- Shared logic used in multiple workflows (send notification, validate email, enrich contact)
- Complex processing you want to version and maintain independently
- Breaking a massive workflow into manageable pieces
- Isolating external API calls so they're testable in isolation
- Reusable error handling routines

**When NOT to use:**
- Simple 2-3 node sequences (just duplicate them — overhead isn't worth it)
- When you need extremely low latency (sub-workflow calls add overhead)

---

## 2. Setting Up a Sub-Workflow

### Step 1: Create the Sub-Workflow

1. Create a new workflow
2. Add **Execute Workflow Trigger** as the first node (not a regular trigger)
3. Build your logic
4. The last node's output is returned to the caller

```
Execute Workflow Trigger  →  [Your Logic]  →  [Return Data]
```

The Execute Workflow Trigger node outputs whatever data the caller sends:
```javascript
// In the sub-workflow, access caller's data:
const inputData = $input.first().json;
// { email: "alice@example.com", userId: 123 }
```

### Step 2: Call From Parent Workflow

**Execute Workflow Node:**
```
Workflow: [select the sub-workflow by name or ID]
Source: Database (uses saved workflow)
Wait for Sub-Workflow: true (wait for result)
Input:
  email: {{ $json.email }}
  userId: {{ $json.userId }}
```

---

## 3. Passing Data

### Passing Simple Values

```
Execute Workflow Node Input:
  userId: {{ $json.id }}
  action: "send_welcome_email"
  templateId: "tmpl_welcome_v2"
```

In the sub-workflow:
```javascript
const { userId, action, templateId } = $input.first().json;
```

### Passing Complex Objects

```javascript
// Parent workflow Code node — prepare input
return [{
  json: {
    customer: {
      id: $json.customerId,
      email: $json.email,
      plan: $json.plan
    },
    options: {
      sendEmail: true,
      notifySlack: false,
      retries: 3
    }
  }
}];
```

### Receiving Results

The parent workflow receives whatever the last node of the sub-workflow outputs:

```javascript
// Sub-workflow's last node returns:
return [{
  json: {
    success: true,
    messageId: "msg_abc123",
    deliveredAt: new Date().toISOString()
  }
}];

// Parent workflow accesses this as:
// $json.success, $json.messageId, etc.
```

---

## 4. Error Propagation

By default, if a sub-workflow throws an error, the parent workflow fails at the Execute Workflow node.

### Option A: Let errors propagate (strict mode)

```
Execute Workflow Node:
  Wait for Sub-Workflow: true
  → If sub-workflow errors, parent fails too
```

Use this when the sub-workflow result is critical.

### Option B: Catch errors in parent

```
Execute Workflow Node:
  On Error: Continue (node settings)

[IF node]: {{ $json.error === true }}
  │                    │
  error branch    success branch
```

### Option C: Error handling inside sub-workflow

Build try/catch into the sub-workflow and always return a result:

```javascript
// Sub-workflow Code node
let result;
try {
  result = await doTheWork($input.first().json);
  return [{ json: { success: true, data: result } }];
} catch (error) {
  return [{ json: { success: false, error: error.message } }];
}
```

---

## 5. Synchronous vs Asynchronous Execution

### Synchronous (wait for result)

```
Execute Workflow Node:
  Wait for Sub-Workflow: true
```

The parent waits until the sub-workflow completes. The sub-workflow's output is available to the next node in the parent.

**Use when:** You need the result to continue (e.g., enrich contact → use enriched data).

### Asynchronous (fire and forget)

```
Execute Workflow Node:
  Wait for Sub-Workflow: false
```

The parent fires the sub-workflow and continues immediately. You won't have access to the sub-workflow's output.

**Use when:** You're triggering a side effect (send notification, log to DB) and don't need to wait.

---

## 6. Practical Examples

### Reusable: Send Notification

Sub-workflow "Send Notification":
```
Execute Workflow Trigger
  Input: { channel, message, urgency, mentionUser }
       │
       ▼
Switch: by channel
  'slack'  → Slack Node
  'email'  → Gmail Node
  'sms'    → Twilio Node
  default  → Log warning
       │
       ▼
Return: { sent: true, channel, timestamp }
```

Calling from any workflow:
```
Execute Workflow:
  Workflow: "Send Notification"
  channel: slack
  message: "Order #{{ $json.orderId }} processed"
  urgency: low
```

### Reusable: Enrich Contact

Sub-workflow "Enrich Contact":
```
Execute Workflow Trigger
  Input: { email, company }
       │
       ▼
HTTP: Clearbit lookup (Continue on Error)
       │
       ▼
HTTP: Hunter.io verify (Continue on Error)
       │
       ▼
Code: merge results, return enriched data
```

### Reusable: Validate and Clean Email List

Sub-workflow "Validate Emails":
```
Execute Workflow Trigger
  Input: { emails: ["a@x.com", "b@y.com", ...] }
       │
       ▼
Code: regex validation + free provider filter
       │
       ▼
Return: { valid: [...], invalid: [...], stats: {...} }
```

---

## 7. Sub-Workflow Versioning

Sub-workflows don't have built-in versioning. Strategies:

**Naming convention:**
```
"Send Email v1"   ← stable, don't change
"Send Email v2"   ← current development version
```

Update callers to use v2 when tested. Delete v1 after migration.

**Using workflow tags:**
Tag sub-workflows with `sub-workflow`, `shared`, `utility` to find them easily.

---

## 8. Performance Considerations

Each sub-workflow call has overhead: database write for execution record, potentially a queue lookup. For high-throughput scenarios:

```
1000 items × one sub-workflow call each = 1000 sub-workflow executions
→ 1000 extra database rows
→ Visible in execution history (can clutter it)

Solutions:
  - Process in batches: send 50 items per sub-workflow call
  - Use Loop Over Items node if the logic is simple enough to inline
  - Disable "Save Execution Data" for high-volume sub-workflows
```

**Batch calling pattern:**
```javascript
// Instead of 1000 individual calls, batch them
const BATCH_SIZE = 50;
const items = $input.all();
const batches = [];

for (let i = 0; i < items.length; i += BATCH_SIZE) {
  batches.push({
    json: {
      items: items.slice(i, i + BATCH_SIZE).map(item => item.json),
      batchIndex: Math.floor(i / BATCH_SIZE)
    }
  });
}

return batches;
// Then call Execute Workflow once per batch item (not per original item)
```

---

## Common Mistakes

**Mistake 1: Using Webhook trigger instead of Execute Workflow Trigger**
Sub-workflows must start with the **Execute Workflow Trigger** node. A Webhook trigger creates a different (HTTP-based) entry point that doesn't support the direct execution mode.

**Mistake 2: Forgetting to return data**
If the sub-workflow's last node outputs nothing (e.g., it sends an email and the email node produces empty output), the parent receives nothing. Add a final Set node to explicitly shape the return value.

**Mistake 3: Circular calls**
Workflow A calls Workflow B which calls Workflow A = infinite loop. n8n doesn't prevent this. Track call depth in the input data if you have recursive patterns.

**Mistake 4: Over-using sub-workflows for tiny operations**
A sub-workflow that just does `input.email.toLowerCase()` is massive overkill. Keep sub-workflows for 3+ node sequences that are reused multiple times.

---

## Best Practices

1. **Treat sub-workflows like functions** — clear input contract, clear output contract, documented.
2. **Always return a consistent shape** — don't conditionally return different structures; always return `{ success, data, error }`.
3. **Name sub-workflows with a prefix** — `[SUB] Enrich Contact`, `[UTIL] Send Email` so they're easy to find.
4. **Disable execution data saving** for high-frequency utility sub-workflows to avoid database bloat.
5. **Test sub-workflows independently** — pin test data and run them in isolation before integrating.

---

## Further Reading

- [n8n Docs: Execute Workflow node](https://docs.n8n.io/integrations/builtin/core-nodes/n8n-nodes-base.executeworkflow/)
- [n8n Docs: Execute Workflow Trigger](https://docs.n8n.io/integrations/builtin/core-nodes/n8n-nodes-base.executeworkflowtrigger/)

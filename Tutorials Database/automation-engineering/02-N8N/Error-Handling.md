# n8n — Error Handling

## Why Error Handling Matters

Without error handling, a single failed API call stops your entire workflow and you find out hours later when something downstream hasn't happened. Production workflows need to handle failures gracefully: retry transient errors, alert humans for important failures, and continue processing other items when one fails.

```
┌──────────────────────────────────────────────────────────┐
│              Error Handling Strategies                     │
│                                                            │
│  Transient Errors          Permanent Errors               │
│  (network timeout,         (invalid data, 400 response,  │
│   rate limit, 503)          missing required field)       │
│                                                            │
│  Strategy: Retry           Strategy: Log & skip           │
│  with backoff              or alert human                 │
│                                                            │
│  ┌─────────────┐           ┌─────────────────────────┐   │
│  │  Retry Node │           │  IF node → error branch  │   │
│  │  or node    │           │  Send Slack notification │   │
│  │  settings   │           │  Continue with remaining │   │
│  └─────────────┘           └─────────────────────────┘   │
└──────────────────────────────────────────────────────────┘
```

---

## 1. Node-Level Error Handling

Every node has error handling settings under **Settings** tab in the node editor.

### Retry on Fail
```
Node Settings:
  On Error: Retry
  Max Tries: 3
  Wait Between Tries: 5000ms (5 seconds)
```

Use for: HTTP requests, database operations, API calls that may have transient failures.

### Continue on Error

When **Continue on Error** is enabled, a failed node passes the error information downstream instead of stopping execution:

```javascript
// The item passed to the next node when error occurs:
{
  json: {
    error: true,
    message: "Request failed with status code 429",
    // ... original input data
  }
}
```

This allows you to handle errors in the next node with an IF check:
```
HTTP Request (Continue on Error)
     │
     ▼
IF node: {{ $json.error === true }}
  │             │
  ▼             ▼
Error path   Success path
(log, alert) (normal flow)
```

---

## 2. Error Workflows

An Error Workflow is a separate n8n workflow that runs automatically when another workflow fails. It receives context about the failure.

### Setting Up an Error Workflow

1. Create a new workflow (e.g., "Error Handler")
2. Add an **Error Trigger** node as the start
3. In your main workflow → Settings → Error Workflow → select "Error Handler"

### Data Available in Error Workflow

```javascript
// In the Error Workflow, the Error Trigger outputs:
{
  "execution": {
    "id": "12345",
    "url": "https://your-n8n.com/workflow/42/executions/12345",
    "retryOf": null,
    "error": {
      "message": "Request failed with status code 500",
      "stack": "Error: Request failed...\n    at ...",
      "name": "NodeApiError"
    },
    "lastNodeExecuted": "Send Email",
    "mode": "trigger"
  },
  "workflow": {
    "id": "42",
    "name": "Daily Report Generator"
  }
}
```

### Minimal Error Workflow Example

```
Error Trigger
     │
     ▼
Set Node (format message)
  message: "❌ Workflow '{{ $json.workflow.name }}' failed\n
            Node: {{ $json.execution.lastNodeExecuted }}\n
            Error: {{ $json.execution.error.message }}\n
            View: {{ $json.execution.url }}"
     │
     ▼
Send Slack Message (or email, or PagerDuty)
```

### Shared Error Workflow

One error workflow can handle errors from multiple workflows. Use a Switch node to route different workflows to different handlers:

```
Error Trigger
     │
     ▼
Switch (on $json.workflow.name)
  ├── "Payment Processor" → PagerDuty alert
  ├── "Report Generator"  → Email to analytics team
  └── default             → Slack #dev-alerts
```

---

## 3. Try/Catch Pattern in Code Nodes

In Code nodes, wrap risky operations in try/catch:

```javascript
// Basic try/catch
const items = $input.all();
const results = [];

for (const item of items) {
  try {
    // risky operation
    const processed = JSON.parse(item.json.rawData);
    const total = processed.items.reduce((sum, i) => sum + i.price, 0);

    results.push({
      json: {
        ...item.json,
        total,
        status: "success"
      }
    });
  } catch (error) {
    // Don't throw — capture and continue
    results.push({
      json: {
        ...item.json,
        status: "error",
        errorMessage: error.message,
        total: 0
      }
    });
  }
}

return results;
```

**Pattern: validate before processing**
```javascript
function validateItem(item) {
  const errors = [];
  if (!item.email) errors.push("missing email");
  if (!item.userId) errors.push("missing userId");
  if (typeof item.amount !== "number") errors.push("amount must be number");
  return errors;
}

const items = $input.all();
return items.map(item => {
  const errors = validateItem(item.json);
  return {
    json: {
      ...item.json,
      valid: errors.length === 0,
      validationErrors: errors
    }
  };
});
```

---

## 4. Retry Logic with Exponential Backoff

For API calls that hit rate limits, implement manual retry logic in a Code node:

```javascript
async function fetchWithRetry(url, options, maxRetries = 3) {
  for (let attempt = 1; attempt <= maxRetries; attempt++) {
    try {
      const response = await $http.get(url, options);
      return response;
    } catch (error) {
      if (attempt === maxRetries) throw error;

      const isRateLimit = error.response?.status === 429;
      const isServerError = error.response?.status >= 500;

      if (!isRateLimit && !isServerError) {
        throw error; // don't retry client errors (400, 401, 403, 404)
      }

      // Exponential backoff: 1s, 2s, 4s...
      const delay = Math.pow(2, attempt - 1) * 1000;
      console.log(`Attempt ${attempt} failed. Retrying in ${delay}ms...`);
      await new Promise(resolve => setTimeout(resolve, delay));
    }
  }
}

const items = $input.all();
const results = [];

for (const item of items) {
  try {
    const data = await fetchWithRetry(
      `https://api.example.com/users/${item.json.userId}`,
      { headers: { Authorization: `Bearer ${$env.API_TOKEN}` } }
    );
    results.push({ json: { ...item.json, userData: data } });
  } catch (error) {
    results.push({ json: { ...item.json, error: error.message } });
  }
}

return results;
```

---

## 5. Error Routing with IF Nodes

Use IF nodes to separate error items from success items and handle them differently:

```
HTTP Request (Continue on Error)
           │
           ▼
    ┌──────────────────────────┐
    │  IF: $json.error === true│
    └──────────────────────────┘
         │              │
    true (error)   false (success)
         │              │
         ▼              ▼
  Log to Google    Continue
  Sheets + Slack   processing
  Alert
```

```javascript
// IF condition for error detection
{{ $json.error === true }}

// Or check HTTP status code
{{ $json.statusCode >= 400 }}

// Or check for missing required field
{{ !$json.userId }}
```

---

## 6. Handling Specific HTTP Error Codes

```javascript
// Code node after HTTP Request (with Continue on Error)
const items = $input.all();

return items.map(item => {
  const status = item.json.$response?.statusCode || 200;

  let errorType = null;

  if (status === 401 || status === 403) {
    errorType = "auth_error";  // needs credential refresh
  } else if (status === 404) {
    errorType = "not_found";   // skip silently
  } else if (status === 429) {
    errorType = "rate_limited"; // retry later
  } else if (status >= 500) {
    errorType = "server_error"; // alert team
  }

  return {
    json: {
      ...item.json,
      errorType,
      shouldRetry: errorType === "rate_limited" || errorType === "server_error",
      shouldAlert: errorType === "auth_error" || errorType === "server_error",
      shouldSkip: errorType === "not_found"
    }
  };
});
```

---

## 7. Graceful Degradation

Graceful degradation means your workflow completes with partial results when some items fail, rather than stopping entirely.

```javascript
// Process items, collecting both successes and failures
const items = $input.all();
const successes = [];
const failures = [];

for (const item of items) {
  try {
    // attempt enrichment from external API
    const enriched = await enrichContact(item.json);
    successes.push({ json: { ...item.json, ...enriched, enriched: true } });
  } catch (error) {
    // use original data without enrichment
    failures.push({
      json: {
        ...item.json,
        enriched: false,
        enrichmentError: error.message
      }
    });
  }
}

// Log failures separately, continue with all items
console.log(`Processed: ${successes.length} success, ${failures.length} failed`);

// Return all items — downstream nodes can filter on 'enriched' flag
return [...successes, ...failures];
```

---

## 8. Dead Letter Queue Pattern

For critical workflows, failed items should be preserved for later reprocessing:

```
Main Workflow
     │
     ▼
Process Item
     │ (error)
     ▼
Append to "Dead Letter" Google Sheet
  columns: timestamp, error, original_payload
     │
     ▼
Alert Slack: "1 item failed, see dead letter queue"

--- Later, a separate "Reprocess DLQ" workflow ---
Schedule (daily)
     │
     ▼
Read Dead Letter Sheet
     │
     ▼
Filter: where status = "pending"
     │
     ▼
Retry processing
```

---

## Common Mistakes

**Mistake 1: Setting Retry on nodes that produce 4xx errors**
Retrying a 400 Bad Request or 404 Not Found wastes time — these won't succeed no matter how many times you retry. Only retry 5xx and 429.

**Mistake 2: Not having an error workflow in production**
Every production workflow should have an error workflow set, even if it just sends a Slack message.

**Mistake 3: Silently swallowing errors**
```javascript
// BAD: error disappears, you never know something failed
try {
  process(item);
} catch (e) {
  // silently ignored
  return [{ json: item.json }];
}

// GOOD: capture error info
} catch (e) {
  return [{ json: { ...item.json, error: e.message } }];
}
```

**Mistake 4: Forgetting that "Continue on Error" changes item shape**
When a node fails with Continue on Error, the item gains an `error` field. Downstream nodes must handle both the normal shape and the error shape.

---

## Best Practices

1. **Enable Continue on Error** for HTTP Request nodes in production — don't let one bad API response kill a batch of 100 items.
2. **Always have a catch-all error workflow** per environment (staging, production).
3. **Include the execution URL in error alerts** — makes debugging much faster.
4. **Log failures to a spreadsheet or database** — gives you a history to reprocess.
5. **Test your error workflow** by intentionally breaking a workflow — verify you actually get the alert.
6. **Separate validation errors from system errors** — invalid data is expected; 500 errors from your API are not.

---

## Further Reading

- [n8n Docs: Error handling](https://docs.n8n.io/flow-logic/error-handling/)
- [n8n Docs: Error Trigger node](https://docs.n8n.io/integrations/builtin/core-nodes/n8n-nodes-base.errortrigger/)
- [n8n Community: Error handling patterns](https://community.n8n.io/t/error-handling-best-practices/12345)

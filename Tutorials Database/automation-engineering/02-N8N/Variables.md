# n8n — Variables, Environment Variables & Static Data

## Overview

n8n does not have a traditional "variables" system like a programming language. Instead, it has several mechanisms for storing and passing data across nodes and workflows. Understanding the scope and lifetime of each mechanism is critical for building maintainable automations.

```
┌────────────────────────────────────────────────────────────────┐
│                  Data Storage Mechanisms in n8n                 │
│                                                                  │
│  ┌──────────────────┐   ┌──────────────────┐                   │
│  │ Environment Vars │   │   Static Data     │                   │
│  │ (process-level)  │   │ (workflow-level)  │                   │
│  │ persist forever  │   │ persists across   │                   │
│  │ set in .env /    │   │ executions        │                   │
│  │ host system      │   │ stored in DB      │                   │
│  └──────────────────┘   └──────────────────┘                   │
│                                                                  │
│  ┌──────────────────┐   ┌──────────────────┐                   │
│  │  Execution Data  │   │  Node Output      │                   │
│  │  (run-level)     │   │  (local scope)    │                   │
│  │  lives for one   │   │  available to     │                   │
│  │  execution only  │   │  downstream nodes │                   │
│  └──────────────────┘   └──────────────────┘                   │
└────────────────────────────────────────────────────────────────┘
```

---

## 1. Environment Variables

Environment variables are the standard way to pass configuration into n8n at startup time. They work the same way they do in any Node.js app.

### Setting Environment Variables

**Self-hosted via .env file:**
```bash
# .env file in n8n working directory
N8N_BASIC_AUTH_ACTIVE=true
N8N_BASIC_AUTH_USER=admin
N8N_BASIC_AUTH_PASSWORD=your_secure_password

DB_TYPE=postgresdb
DB_POSTGRESDB_HOST=localhost
DB_POSTGRESDB_DATABASE=n8n
DB_POSTGRESDB_USER=n8n_user
DB_POSTGRESDB_PASSWORD=db_password

# Custom vars accessible inside workflows
MY_API_BASE_URL=https://api.example.com
MY_SECRET_TOKEN=tok_live_abc123
ENVIRONMENT=production
```

**Via Docker:**
```bash
docker run -d \
  -e N8N_BASIC_AUTH_ACTIVE=true \
  -e MY_API_BASE_URL=https://api.example.com \
  -e ENVIRONMENT=production \
  -p 5678:5678 \
  n8nio/n8n
```

**Docker Compose:**
```yaml
# docker-compose.yml
services:
  n8n:
    image: n8nio/n8n
    environment:
      - N8N_BASIC_AUTH_ACTIVE=true
      - MY_API_BASE_URL=https://api.example.com
      - ENVIRONMENT=production
    env_file:
      - .env  # load from file as well
```

### Accessing Environment Variables in Workflows

In expressions:
```javascript
// In any expression field
{{ $env.MY_API_BASE_URL }}
{{ $env.ENVIRONMENT }}
```

In a Code node:
```javascript
// JavaScript code node
const apiBase = process.env.MY_API_BASE_URL;
const env = process.env.ENVIRONMENT;

if (env === 'production') {
  // use production behavior
}

return [{ json: { apiBase, env } }];
```

> **Security note:** Environment variables are readable by anyone with access to the n8n UI through expressions. Do not use them for secrets that should be scoped to specific workflows — use Credentials instead.

---

## 2. Static Data (Workflow-Level Persistent State)

Static data lets a workflow remember something between executions. It is stored in the n8n database and persists even after the server restarts.

**Common use cases:**
- Remembering the last processed timestamp (polling patterns)
- Tracking a cursor/offset for paginated APIs
- Counting executions without an external store

### Reading Static Data in Code Node

```javascript
// Get the static data for this workflow
const workflowStaticData = $getWorkflowStaticData('global');

// Read a stored value (returns undefined if not set)
const lastProcessedAt = workflowStaticData.lastProcessedAt;
const lastCursor = workflowStaticData.cursor || 0;

console.log('Last run at:', lastProcessedAt);
console.log('Starting from cursor:', lastCursor);

// Use the value in your logic
const items = $input.all();
return items;
```

### Writing Static Data in Code Node

```javascript
const workflowStaticData = $getWorkflowStaticData('global');

// Process items...
const items = $input.all();

// After processing, save the new cursor
workflowStaticData.lastProcessedAt = new Date().toISOString();
workflowStaticData.cursor = items[items.length - 1].json.id;
workflowStaticData.runCount = (workflowStaticData.runCount || 0) + 1;

// IMPORTANT: You must return items even when you only want to save state
return items;
```

### Polling Pattern Example

```javascript
// Schedule Trigger → Code Node → HTTP Request → Code Node (save cursor)

// Step 1: Read last cursor
const staticData = $getWorkflowStaticData('global');
const since = staticData.lastId || '0';

// Pass to next node via output
return [{ json: { since } }];

// --- In the second Code Node (after fetching data) ---
const staticData = $getWorkflowStaticData('global');
const items = $input.all();

if (items.length > 0) {
  // Save the highest ID we've seen
  const maxId = Math.max(...items.map(i => i.json.id));
  staticData.lastId = String(maxId);
}

return items;
```

---

## 3. Node Output as "Variables" (Local Scope)

Within a single execution, the most common way to pass data between nodes is through node output. Any node's output is available downstream using `$node["NodeName"].json`.

```
┌──────────────┐    ┌──────────────┐    ┌──────────────┐
│  HTTP Node   │───▶│  Code Node   │───▶│   Set Node   │
│              │    │              │    │              │
│ outputs:     │    │ reads from:  │    │ reads from:  │
│ { user_id,   │    │ $input.all() │    │ $node        │
│   email }    │    │              │    │ ["HTTP Node"]│
└──────────────┘    └──────────────┘    └──────────────┘
```

**Accessing previous node output in expressions:**
```javascript
// Access output of a specific node by name
{{ $node["Get User"].json.email }}
{{ $node["HTTP Request"].json.data.items[0].name }}

// Access current item (shorthand)
{{ $json.email }}
{{ $json["first name"] }}  // keys with spaces need bracket notation
```

**Accessing in Code nodes:**
```javascript
// Access all items from a previous node
const users = $items("Get Users");  // returns array of items

// Access single item from previous node
const user = $items("Get User")[0].json;

// Access current input
const currentItems = $input.all();
const firstItem = $input.first().json;
```

---

## 4. Set Node for Computed Variables

The Set node is the visual equivalent of `const x = computedValue`. Use it to create named fields that downstream nodes can reference by a clean name.

```
┌─────────────────────────────────────────┐
│              Set Node Config             │
│                                          │
│  Keep All Fields: ON                     │
│                                          │
│  Field Name       │  Value               │
│  ────────────────────────────────────── │
│  fullName         │  {{ $json.first +   │
│                   │  " " + $json.last }} │
│  isActive         │  {{ $json.status === │
│                   │  "active" }}         │
│  formattedDate    │  {{ DateTime.fromISO │
│                   │  ($json.createdAt)   │
│                   │  .toFormat("dd/MM/yy"│
│                   │  ) }}               │
└─────────────────────────────────────────┘
```

---

## 5. Global Scope vs Local Scope

```
┌─────────────────────────────────────────────────────┐
│                    Scope Hierarchy                    │
│                                                       │
│  Process Level (env vars)                            │
│  └── All workflows, all executions                   │
│                                                       │
│  Workflow Level (static data)                        │
│  └── One workflow, all executions                    │
│                                                       │
│  Execution Level (node outputs, $json)               │
│  └── One workflow, one execution                     │
│                                                       │
│  Node Level (local variables in Code node)           │
│  └── One node, one item iteration                    │
└─────────────────────────────────────────────────────┘
```

| Scope | Mechanism | Persists After Restart | Visible Across Workflows |
|---|---|---|---|
| Process | `process.env` / `$env` | Yes | Yes |
| Workflow | `$getWorkflowStaticData()` | Yes | No |
| Execution | Node output / `$json` | No | No |
| Node-local | `const x = ...` in Code node | No | No |

---

## 6. Workflow Settings — Default Values

In **Workflow Settings** (gear icon), you can set workflow-level properties:

- **Timezone** — affects all date/time operations in that workflow
- **Error Workflow** — which workflow to trigger on failure
- **Save Execution Data** — whether to store inputs/outputs in history

These are not "variables" but they act as configuration that applies to all nodes in the workflow.

---

## Common Mistakes

**Mistake 1: Trying to set a variable in one node and read it in a parallel branch**
```
Manual Trigger
     │
     ├──▶ Set "counter" (Code Node A)
     │
     └──▶ Read "counter" (Code Node B) ← ERROR: runs in parallel, can't see A's output
```
Solution: Use a sequential flow or pass the value as item data.

**Mistake 2: Forgetting static data is shared across all executions**
If two executions run simultaneously, they can overwrite each other's static data. Static data is not transaction-safe. For high-concurrency workflows, use an external store (Redis, database).

**Mistake 3: Using environment variables for per-item configuration**
Environment vars are global. If you need per-customer configuration, store it in your database and fetch it per execution.

**Mistake 4: Not returning items from a Code node that saves static data**
```javascript
// WRONG — returns nothing, workflow stops here
const data = $getWorkflowStaticData('global');
data.lastRun = new Date().toISOString();
// forgot to return!

// CORRECT
const data = $getWorkflowStaticData('global');
data.lastRun = new Date().toISOString();
return $input.all(); // pass items through
```

---

## Best Practices

1. **Use Credentials for secrets** — not env vars or static data. Credentials are encrypted in the database.
2. **Use static data sparingly** — it adds hidden state to your workflow. Prefer external stores for anything important.
3. **Name your Set node outputs clearly** — `customerEmail`, `invoiceTotal` is better than reusing `email` from 3 different sources.
4. **Document your env vars** — keep a `.env.example` file with all variable names (no values) checked into your repo.
5. **Avoid deep nesting in static data** — `staticData.a.b.c.d` is hard to debug. Keep it flat.

---

## Further Reading

- [n8n Docs: Workflow static data](https://docs.n8n.io/code/cookbook/workflow-static-data/)
- [n8n Docs: Environment variables reference](https://docs.n8n.io/hosting/configuration/environment-variables/)
- [n8n Docs: Expressions](https://docs.n8n.io/code/expressions/)

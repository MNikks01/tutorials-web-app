# n8n — Nodes (Complete Guide)

## What Are Nodes

Nodes are the building blocks of n8n workflows. Each node is a function that takes input data, performs an operation, and outputs data. n8n has 400+ built-in nodes and 900+ community nodes.

## Node Categories

```
┌────────────────────────────────────────────────────────┐
│                    Node Types                           │
│                                                         │
│  Trigger Nodes          Regular Nodes      AI Nodes    │
│  (start workflows)      (process data)     (LLM ops)  │
│                                                         │
│  • Manual Trigger       • HTTP Request     • AI Agent  │
│  • Webhook              • Set              • AI Chain  │
│  • Schedule Trigger     • IF               • LLM      │
│  • App Triggers         • Switch           • Embeddings│
│    (Gmail, Slack...)    • Code             • Vector    │
│                         • Merge            • Memory    │
│                         • Loop Over Items  • Tool      │
│                         • Split Out                    │
│                         • Wait                         │
└────────────────────────────────────────────────────────┘
```

---

## Trigger Nodes

### Manual Trigger
Starts a workflow when you click "Test Workflow." Used for development and one-time runs.

### Schedule Trigger
Runs the workflow on a cron schedule.
```
Every 5 minutes:  */5 * * * *
Every hour:       0 * * * *
Daily at 9 AM:    0 9 * * *
Monday at 8 AM:   0 8 * * 1
```

### Webhook Trigger
Creates an HTTP endpoint that starts the workflow when called.
```
POST https://your-n8n.com/webhook/abc-123-def
Content-Type: application/json

{ "event": "new_order", "order_id": 456 }
```

The webhook node outputs whatever data was sent to it. Two URL modes:
- **Test URL** — works only while editor is open
- **Production URL** — works when workflow is active

### App Triggers
Service-specific triggers: Gmail Trigger (new email), Slack Trigger (new message), GitHub Trigger (new PR), etc. Each polls or uses webhooks to detect events.

---

## Core Processing Nodes

### HTTP Request Node

The most versatile node. Makes HTTP requests to any API.

```
Configuration:
┌─────────────────────────────────┐
│ Method:  GET | POST | PUT | ... │
│ URL:     https://api.example.com│
│ Auth:    None | Predefined Cred │
│ Headers: Key-Value pairs        │
│ Body:    JSON | Form | Binary   │
│ Query:   URL parameters         │
│ Options: Timeout, Redirect, ... │
└─────────────────────────────────┘
```

**Example — fetch users from an API:**
```
Method: GET
URL: https://jsonplaceholder.typicode.com/users
```

**Output:** Each user becomes a separate item in the array.

### Set Node

Creates or modifies fields on each item. Used for data transformation.

```
Input:  { "first": "John", "last": "Doe", "age": 30 }
Set:    fullName = {{ $json.first }} {{ $json.last }}
        isAdult  = {{ $json.age >= 18 }}
Output: { "fullName": "John Doe", "isAdult": true }
```

Modes:
- **Manual** — define each field explicitly
- **Raw JSON** — output arbitrary JSON
- **Keep Only Set** — discard all fields except what you define

### IF Node

Routes items based on a condition. Two outputs: true and false.

```
              ┌──── true  ──▶ (items matching condition)
Input ──▶ IF ─┤
              └──── false ──▶ (items not matching)

Example condition:
  {{ $json.score }} > 80

Input:  [{ score: 92 }, { score: 45 }, { score: 88 }]
True:   [{ score: 92 }, { score: 88 }]
False:  [{ score: 45 }]
```

### Switch Node

Routes items to multiple outputs based on different conditions (like a switch/case).

```
              ┌──── Output 0: score > 90 (A grade)
              ├──── Output 1: score > 80 (B grade)
Input ──▶ SW ─┤
              ├──── Output 2: score > 70 (C grade)
              └──── Fallback: everything else
```

### Merge Node

Combines data from two inputs.

**Modes:**
| Mode | Description | SQL Equivalent |
|------|-------------|---------------|
| Append | Stack all items together | UNION ALL |
| Keep Key Matches | Match by field value | INNER JOIN |
| Enrich | Add fields from input 2 to input 1 | LEFT JOIN |
| Merge by Position | Combine item 0 with item 0, etc. | ZIP |
| Choose Branch | Only pass through one branch | COALESCE |

### Code Node

Write JavaScript or Python directly.

```javascript
// JavaScript example: transform all items
const results = [];
for (const item of $input.all()) {
  results.push({
    json: {
      name: item.json.name.toUpperCase(),
      email: item.json.email.toLowerCase(),
      processed: new Date().toISOString()
    }
  });
}
return results;
```

```python
# Python example
results = []
for item in _input.all():
    results.append({
        "json": {
            "name": item.json["name"].upper(),
            "processed": True
        }
    })
return results
```

### Loop Over Items (Split in Batches)

Processes items in batches — essential for rate-limited APIs.

```
Input: 100 items

Loop Over Items (batch size: 10):
  Batch 1: items 0-9   → process → wait 1s
  Batch 2: items 10-19 → process → wait 1s
  ...
  Batch 10: items 90-99 → process
```

### Wait Node

Pauses execution for a specified time or until a webhook is received. Used for delays between API calls or for human-in-the-loop workflows.

```
Modes:
- After time interval (e.g., wait 5 seconds)
- At specific time (e.g., wait until 9 AM tomorrow)
- On webhook call (pause until external event)
```

---

## AI Nodes

### AI Agent Node
Creates an AI agent with tools, memory, and a system prompt. The agent can make decisions, call tools, and have multi-turn conversations.

### Basic LLM Chain
Simple prompt → response. No tool calling, no memory.

### AI Tool Nodes
Define tools the AI agent can use:
- HTTP Request Tool — let the agent call APIs
- Code Tool — let the agent run code
- Workflow Tool — let the agent trigger sub-workflows
- Vector Store Tool — let the agent search documents (RAG)

### Memory Nodes
- Buffer Memory — recent N messages
- Window Memory — sliding window of conversation
- Postgres/Redis Memory — persistent conversation history

See AI-Nodes.md for deep dive.

---

## Data Flow Between Nodes

```
Node A Output:                    Node B Input:
[                                 (Receives exact same array)
  { json: { id: 1, val: "a" } }, [
  { json: { id: 2, val: "b" } }    { json: { id: 1, val: "a" } },
]                                    { json: { id: 2, val: "b" } }
                                  ]
```

**Key rules:**
1. Data is passed by value (deep copy), not reference
2. Each node gets the complete output of its upstream node(s)
3. If an upstream node outputs 0 items, downstream nodes don't execute
4. Binary data (files) is passed alongside JSON data

## Practice Exercises

1. Build: Schedule Trigger (every hour) → HTTP Request (fetch weather API) → IF (temp > 30°C) → Set (create alert message)
2. Build: Webhook → Code Node (parse and transform body) → HTTP Request (forward to another API)
3. Build: Manual Trigger → two Set nodes in parallel → Merge (append) → inspect output
4. Build: HTTP Request (fetch 100 items) → Loop Over Items (batch 10) → HTTP Request (send to API with rate limit)

## Common Mistakes

1. **Not understanding item-level processing** — each item passes through a node independently
2. **Using Code node for simple transforms** — the Set node with expressions is faster and clearer
3. **Ignoring empty output** — if a filter returns 0 items, downstream nodes won't run
4. **Not batching API calls** — hitting rate limits because 1000 items fire 1000 simultaneous requests

## Best Practices

1. **Name every node** descriptively — "Fetch Active Users" not "HTTP Request"
2. **Use Set nodes to clean data early** — remove unnecessary fields to keep data small
3. **Test individual nodes** before running the full workflow
4. **Use sticky notes** to document complex node configurations
5. **Prefer built-in nodes over HTTP Request** when an integration exists (e.g., use the Gmail node, not HTTP Request to Gmail API)

## Further Reading

- [n8n Node Reference](https://docs.n8n.io/integrations/)
- [n8n Core Nodes](https://docs.n8n.io/integrations/builtin/core-nodes/)
- [Community Node Directory](https://www.npmjs.com/search?q=n8n-nodes)

# n8n — Workflow Basics

## What Is a Workflow

A workflow is a sequence of connected nodes that process data from a trigger to one or more outputs. Every workflow starts with exactly one trigger node. Data flows left-to-right through the connections.

## Anatomy of a Workflow

```
┌──────────┐     ┌──────────┐     ┌──────────┐     ┌──────────┐
│ Trigger  │────▶│  Node 1  │────▶│  Node 2  │────▶│  Node 3  │
│          │     │ (fetch)  │     │(transform│     │ (output) │
└──────────┘     └──────────┘     └──────────┘     └──────────┘
     │                │                │                │
     ▼                ▼                ▼                ▼
  Starts           Receives         Receives         Receives
  workflow         trigger data     processed data   final data
```

## Data Format

n8n passes data between nodes as an **array of items**. Each item has a `json` property (and optionally `binary` for files).

```json
// Output of a node — always an array
[
  { "json": { "id": 1, "name": "Alice", "email": "alice@co.com" } },
  { "json": { "id": 2, "name": "Bob", "email": "bob@co.com" } }
]
```

Every node processes **each item independently** by default. If a node receives 5 items, it runs its logic 5 times — once per item.

```
Input: [item1, item2, item3]
           │       │       │
           ▼       ▼       ▼
Node:   [proc1] [proc2] [proc3]    ← runs 3 times
           │       │       │
           ▼       ▼       ▼
Output: [out1,  out2,   out3]
```

## Creating Your First Workflow

### Step 1: Add a Trigger
Click `+` or press `Tab` → search "Manual Trigger" → click to add.

### Step 2: Add a Processing Node
Click `+` on the trigger's output → search "Set" → configure fields:
```
Field: greeting
Value: Hello, Automation World!

Field: timestamp  
Value: {{ $now.toISO() }}
```

### Step 3: Execute
Press `Ctrl/Cmd + Enter` or click "Test Workflow." Check the output:
```json
[
  {
    "json": {
      "greeting": "Hello, Automation World!",
      "timestamp": "2025-01-15T10:30:00.000Z"
    }
  }
]
```

## Execution Modes

| Mode | How | When |
|------|-----|------|
| **Manual** | Click "Test Workflow" in editor | Development and testing |
| **Trigger** | Webhook/schedule/event fires | Production |
| **Sub-workflow** | Called from another workflow | Modular design |
| **CLI** | `n8n execute --id=123` | CI/CD, cron jobs |

## Branching and Parallel Paths

```
                    ┌──────────┐
              ┌────▶│  Slack   │
              │     │  Message │
┌──────┐  ┌──┴──┐  └──────────┘
│Trigger│─▶│ IF  │
└──────┘  └──┬──┘  ┌──────────┐
              │     │  Email   │
              └────▶│  Alert   │
                    └──────────┘
```

The IF node sends items down the "true" or "false" branch based on a condition. Both branches can have independent chains of nodes.

## Connecting Multiple Inputs

The Merge node combines data from two branches:

```
┌────────┐          ┌───────────┐
│ Branch │────────▶│           │
│   A    │         │   Merge   │────▶ Combined Output
│        │         │   Node    │
└────────┘    ┌───▶│           │
              │    └───────────┘
┌────────┐    │
│ Branch │────┘
│   B    │
└────────┘
```

Merge modes: Append (combine all items), Keep Key Matches (inner join), Merge by Position (zip), Merge by Index, and more.

## Workflow Settings

Access via the gear icon in the top bar:

- **Error Workflow** — a separate workflow that runs when this one fails
- **Timezone** — for schedule triggers and date operations
- **Save Execution Data** — control what's stored (on success, on error, never)
- **Timeout** — maximum execution time before forced stop

## Practice Exercises

1. Build a workflow: Manual Trigger → Set (add your name and favorite color) → inspect output
2. Build a branching workflow: Manual Trigger → IF (check if a number > 50) → two different Set nodes
3. Build a merge workflow: two Set nodes with different data → Merge node → inspect combined output
4. Set an error workflow: create a workflow that intentionally fails (HTTP request to invalid URL) and route the error to a notification

## Common Mistakes

1. **Not understanding the array structure** — nodes output arrays, not single objects
2. **Forgetting that nodes process items independently** — each item goes through the node separately
3. **Not activating the workflow** — test mode works, but production triggers need activation
4. **Circular connections** — n8n does not allow loops by connecting a node's output back to an upstream node (use Loop nodes instead)

## Best Practices

1. **Name your nodes** — double-click the title and give descriptive names like "Filter Active Users" instead of "IF"
2. **Add sticky notes** — document complex logic directly on the canvas
3. **Test incrementally** — execute individual nodes before running the full workflow
4. **Use sub-workflows** — break complex workflows into smaller, reusable pieces
5. **Pin test data** — pin data on trigger nodes so you can develop without re-triggering

## Further Reading

- [n8n Workflow Concepts](https://docs.n8n.io/workflows/)
- [n8n Data Structure](https://docs.n8n.io/data/)
- [n8n Execution Modes](https://docs.n8n.io/workflows/executions/)

# n8n — UI Tour

## The Canvas

The canvas is where you build workflows. It's an infinite 2D space where you place and connect nodes.

```
┌─────────────────────────────────────────────────────────────┐
│ ┌──────────┐                                    ┌─────────┐│
│ │ Sidebar  │         Canvas Area                 │ Node    ││
│ │          │                                    │ Panel   ││
│ │ Workflows│    ┌────────┐     ┌────────┐      │         ││
│ │ Templates│    │Trigger │────▶│ HTTP   │      │ Settings││
│ │ Creds    │    │  Node  │     │Request │      │ Params  ││
│ │ Variables│    └────────┘     └───┬────┘      │ Input   ││
│ │ Execns   │                      │            │ Output  ││
│ │          │                 ┌────▼────┐       │         ││
│ │          │                 │  IF     │       │         ││
│ │          │                 │  Node   │       │         ││
│ │          │                 └─┬────┬──┘       │         ││
│ │          │              true │    │ false     │         ││
│ │          │            ┌─────▼┐  ┌▼──────┐   │         ││
│ │          │            │Slack │  │ Email │   │         ││
│ │          │            └──────┘  └───────┘   │         ││
│ └──────────┘                                    └─────────┘│
│ ┌──────────────────────────────────────────────────────────┐│
│ │          Execution Panel (bottom)                         ││
│ │  Run history | Debug output | Pin data                   ││
│ └──────────────────────────────────────────────────────────┘│
└─────────────────────────────────────────────────────────────┘
```

### Key Canvas Actions

| Action | Shortcut | Description |
|--------|----------|-------------|
| Add node | `Tab` or click `+` | Opens the node search panel |
| Connect nodes | Drag from output dot to input dot | Creates a data flow connection |
| Execute workflow | `Ctrl/Cmd + Enter` | Runs the entire workflow |
| Execute node | Click ▶ on a node | Runs just that node with available input |
| Zoom in/out | `Ctrl/Cmd + scroll` | Navigate the canvas |
| Select all | `Ctrl/Cmd + A` | Select all nodes |
| Copy/Paste | `Ctrl/Cmd + C/V` | Duplicate nodes or import from clipboard |
| Undo/Redo | `Ctrl/Cmd + Z / Shift+Z` | Undo/redo canvas changes |
| Delete node | `Delete` or `Backspace` | Remove selected node |
| Toggle active | Top-right toggle | Enable/disable workflow for production |

## The Sidebar

The left sidebar has these sections:

- **Workflows** — list of all your workflows, search, folders, tags
- **Templates** — pre-built workflow templates from the community
- **Credentials** — manage all API keys and OAuth connections
- **Variables** — environment-level variables shared across workflows
- **Executions** — global execution history across all workflows

## The Node Panel

When you click on a node, the right panel opens with:

1. **Parameters** — configure the node's behavior (API endpoint, query, conditions)
2. **Input** — see what data the node receives from upstream nodes
3. **Output** — see what data the node produces after execution
4. **Settings** — node-level settings (retry on fail, continue on fail, notes)

### Data Views in Output Panel

```
Table View:          JSON View:         Schema View:
┌────┬──────┬────┐  [                  name: string
│ #  │ name │age │    {                email: string
├────┼──────┼────┤      "name": "Jo",  age: number
│ 0  │ Jo   │ 28│      "email": "...",
│ 1  │ Sam  │ 35│      "age": 28
└────┴──────┴────┘    }
                     ]
```

## The Execution Panel

At the bottom of the canvas, the execution panel shows:

- **Current execution status** — running, success, error
- **Execution time** — how long each node took
- **Data preview** — click any node to see its input/output data
- **Pin data** — freeze test data so you can develop downstream nodes without re-triggering

## Workflow Activation

```
Development Mode:              Production Mode:
┌──────────────────────┐      ┌──────────────────────┐
│ Toggle: OFF (gray)   │      │ Toggle: ON (green)   │
│                      │      │                      │
│ • Manual execution   │      │ • Triggers are live   │
│ • Test webhooks only │      │ • Webhooks listening  │
│ • No cron triggers   │      │ • Cron running        │
│ • Safe to experiment │      │ • Processing real data│
└──────────────────────┘      └──────────────────────┘
```

**Important:** Webhooks have different URLs in test vs production mode. Test webhook URLs only work while you have the workflow open in the editor.

## Practice Exercises

1. Open n8n and identify all five areas described above
2. Create a Manual Trigger node, connect it to a Set node, execute, and inspect the output in Table, JSON, and Schema views
3. Use `Tab` to search for nodes — find the HTTP Request, IF, and Code nodes
4. Pin data on a node and observe how downstream nodes can use it without re-execution

## Common Mistakes

1. **Forgetting to activate** — building a workflow and wondering why the webhook never fires
2. **Using test webhook URLs in production** — they only work while the editor is open
3. **Not checking the execution panel** — it shows errors that aren't visible on the canvas
4. **Ignoring node input/output tabs** — always verify the data shape at each step

## Further Reading

- [n8n Editor UI Documentation](https://docs.n8n.io/editor-ui/)
- [n8n Keyboard Shortcuts](https://docs.n8n.io/editor-ui/keyboard-shortcuts/)

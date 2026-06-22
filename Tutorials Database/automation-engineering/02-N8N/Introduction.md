# n8n — Introduction

## What It Is

n8n (pronounced "nodemation") is an open-source workflow automation platform that lets you connect services, transform data, and build complex automations through a visual node-based editor. It runs on Node.js and can be self-hosted or used via n8n Cloud.

Unlike Zapier or Make, n8n gives you full source code access, unlimited workflow executions on self-hosted, and the ability to write custom JavaScript/Python inside your workflows.

## Why n8n Exists

The automation market had a gap: Zapier was easy but expensive and limited for developers. Custom code solutions were powerful but time-consuming. n8n sits in the middle — a visual tool with full code access.

**Key differentiators:**
- **Open source** (fair-code license) — self-host with no execution limits
- **Code when you need it** — JavaScript/Python nodes alongside visual nodes
- **AI-native** — built-in AI agent nodes, LangChain integration, MCP support
- **Self-hosted option** — data never leaves your infrastructure

## Architecture Overview

```
┌─────────────────────────────────────────────────────┐
│                    n8n Architecture                   │
│                                                       │
│  ┌─────────────────────────────────────────────┐    │
│  │              Frontend (Vue.js)                │    │
│  │  ┌─────────┐  ┌──────────┐  ┌────────────┐ │    │
│  │  │ Canvas  │  │ Node     │  │ Execution  │ │    │
│  │  │ Editor  │  │ Panel    │  │ Viewer     │ │    │
│  │  └─────────┘  └──────────┘  └────────────┘ │    │
│  └──────────────────────┬──────────────────────┘    │
│                          │ REST API                   │
│  ┌──────────────────────┴──────────────────────┐    │
│  │              Backend (Node.js)                │    │
│  │                                               │    │
│  │  ┌───────────┐  ┌────────────┐  ┌─────────┐ │    │
│  │  │ Workflow  │  │ Execution  │  │ Trigger │ │    │
│  │  │ Engine    │  │ Engine     │  │ Manager │ │    │
│  │  └───────────┘  └────────────┘  └─────────┘ │    │
│  │                                               │    │
│  │  ┌───────────┐  ┌────────────┐  ┌─────────┐ │    │
│  │  │ Credential│  │ Node       │  │ Queue   │ │    │
│  │  │ Manager   │  │ Registry   │  │ (Bull)  │ │    │
│  │  └───────────┘  └────────────┘  └─────────┘ │    │
│  └──────────────────────┬──────────────────────┘    │
│                          │                           │
│  ┌──────────────────────┴──────────────────────┐    │
│  │              Database                         │    │
│  │  SQLite (dev) / PostgreSQL (production)       │    │
│  └───────────────────────────────────────────────┘    │
└─────────────────────────────────────────────────────┘
```

## Use Cases

| Category | Example |
|----------|---------|
| **DevOps** | GitHub PR → Slack notification → Jira ticket update |
| **Marketing** | New lead → Enrich data → Score → Route to sales rep |
| **Support** | Ticket created → AI classify → Route or auto-respond |
| **Finance** | Invoice email → Extract data (AI) → Create entry in QuickBooks |
| **HR** | Offer accepted → Create accounts → Send welcome kit |
| **AI Agents** | User question → RAG lookup → LLM response → Log to CRM |

## n8n vs Competitors (Quick Reference)

| Feature | n8n | Zapier | Make |
|---------|-----|--------|------|
| Open Source | Yes | No | No |
| Self-Host | Yes | No | No |
| Code Nodes | JS + Python | Limited | Limited |
| AI Agent Nodes | Built-in | Basic | Basic |
| Pricing (self-host) | Free | N/A | N/A |
| Visual Editor | Yes | Yes | Yes |
| Community Nodes | 900+ | 7000+ | 1500+ |
| Queue/Workers | Yes | N/A | N/A |

## How n8n Works Internally

1. **You design a workflow** — a directed acyclic graph (DAG) of nodes on the canvas
2. **Each node** is a function that receives input data, processes it, and outputs data
3. **Data flows** as arrays of JSON objects through connections between nodes
4. **Triggers** start the workflow (webhook, schedule, event, or manual)
5. **The execution engine** processes nodes in topological order, respecting data dependencies
6. **Results** are stored in the database as execution history

**The data structure:**
```json
// Every node receives and outputs data in this format:
[
  {
    "json": {
      "name": "John Doe",
      "email": "john@example.com",
      "score": 85
    },
    "binary": {}  // Optional: file attachments
  },
  {
    "json": {
      "name": "Jane Smith",
      "email": "jane@example.com",
      "score": 92
    }
  }
]
```

## Getting Started Checklist

1. Choose deployment method: Cloud or Self-Hosted (see Installation.md)
2. Complete the UI Tour (see UI-Tour.md)
3. Build your first workflow (see Workflow-Basics.md)
4. Learn core nodes (see Nodes.md)
5. Master expressions and data mapping
6. Add error handling
7. Connect AI capabilities

## Practice Exercises

1. Sign up for n8n Cloud (free tier) or install locally with `npx n8n`
2. Create a manual trigger workflow that outputs "Hello, Automation!"
3. Explore the node panel — count how many integrations are available
4. Look at the workflow templates gallery and import one

## Common Mistakes

1. **Starting with complex workflows** — build small, test incrementally
2. **Ignoring data structure** — n8n passes arrays of items, not single objects. Understanding this is key.
3. **Not using the execution preview** — always test nodes individually before running the full workflow
4. **Choosing Cloud when self-hosted is better** (and vice versa) — see Cloud-Vs-Self-Hosted.md

## Further Reading

- [n8n Official Documentation](https://docs.n8n.io/)
- [n8n GitHub Repository](https://github.com/n8n-io/n8n)
- [n8n Community Forum](https://community.n8n.io/)
- [n8n Workflow Templates](https://n8n.io/workflows)

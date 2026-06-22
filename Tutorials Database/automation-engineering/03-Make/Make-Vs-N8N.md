# Make vs n8n — Detailed Comparison

## Overview

Make (formerly Integromat) and n8n are both powerful automation platforms aimed at users who want more control than Zapier offers. They share a visual, flow-based editor but diverge sharply on philosophy: Make is a polished SaaS product with a strong operations and scenario-design focus, while n8n is an open-source, code-friendly platform that puts developer control first.

This guide helps you choose between them based on your role, scale, and technical requirements.

---

## Architecture Philosophy

```
Make (Scenario-based):              n8n (Workflow-based, node graph):

┌─────────────────────┐            ┌──────────────────────────────┐
│  Scenario           │            │  Workflow                     │
│                     │            │                               │
│ ┌──────┐  ┌──────┐  │            │  ┌──────┐   ┌──────┐         │
│ │Trigger│─▶│Module│  │            │  │Trigger│──▶│Node A│         │
│ └──────┘  └──┬───┘  │            │  └──────┘   └──┬───┘         │
│              │       │            │               │               │
│          ┌──▼───┐   │            │           ┌──▼───┐  ┌──────┐ │
│          │Module│   │            │           │Node B│─▶│Node C│ │
│          └──────┘   │            │           └──────┘  └──────┘ │
│                     │            │                               │
│ Data: Bundles        │            │ Data: Items (JSON arrays)     │
│ Scheduling: Built-in│            │ Code: JS/Python nodes         │
└─────────────────────┘            └──────────────────────────────┘
```

Make organizes execution around **scenarios** with **bundles** (records). n8n uses **workflows** with **items** (JSON arrays). Both are visual but the data model and execution semantics differ meaningfully.

---

## Pricing Comparison

### Make Pricing (as of 2025)

```
Free:        1,000 operations/mo   | 2 active scenarios    | 15-min min interval
Core:        $10.59/mo             | 10,000 ops/mo         | annual billing
Pro:         $18.82/mo             | 10,000 ops/mo         | 1-min intervals, full features
Teams:       $34.12/mo             | 10,000 ops/mo         | shared team workspace
Enterprise:  Custom                | Custom ops            | SSO, SLA, dedicated support

Operations = each module (step) execution counts as 1 operation
```

### n8n Pricing (as of 2025)

```
Community (self-host): Free        | Unlimited executions  | Full feature set
Starter (Cloud):       $24/mo      | 2,500 executions/mo   | 5 active workflows
Pro (Cloud):           $60/mo      | 10,000 executions/mo  | Unlimited workflows
Enterprise (Cloud):    Custom      | Unlimited             | SSO, SLA, SAML
Enterprise (self-host):Custom      | Unlimited             | Audit logs, SSO
```

### Cost Model Difference

Make charges per **operation** (each module run). A 5-step scenario processing 1,000 records = 5,000 operations. n8n Cloud charges per **execution** (entire workflow run). The same 5-node workflow processing 1,000 records = 1,000 executions.

```
Example: 1,000 contacts processed through a 5-step workflow

Make:
  1,000 contacts × 5 modules = 5,000 operations
  Core plan: 10,000 ops/mo → fits on Core at $10.59/mo
  But add a router? 6 modules = 6,000 ops

n8n Cloud:
  1,000 executions (one per contact)
  Starter plan: 2,500 executions/mo → fits on Starter at $24/mo
  
n8n Self-Hosted:
  UNLIMITED executions → Free (+ server cost ~$15-30/mo)
```

**Verdict on pricing:** For high-volume operations, n8n self-hosted wins decisively. For small volumes with no server management, Make's Core plan is cheaper. For medium volumes, compare your specific operation count vs execution count.

---

## Feature Comparison

| Feature | Make | n8n |
|---------|------|-----|
| **Visual editor** | Scenario canvas | Workflow canvas |
| **Native integrations** | 1,500+ | 400+ (core) |
| **Community/custom** | Limited | 900+ community nodes |
| **Custom code** | JS in modules (limited) | Full JS/Python nodes |
| **Data manipulation** | Built-in functions | Expressions + code nodes |
| **Error handling** | Error routes, ignore, break | Error workflows, try/catch nodes |
| **Scheduling** | Per-scenario, 1-min min (Pro) | Cron expressions, any interval |
| **Webhooks** | Yes | Yes |
| **Sub-scenarios** | Scenario chaining | Sub-workflows |
| **Data stores** | Built-in key-value + data stores | Variables, DB nodes |
| **File handling** | Strong (binary data) | Good |
| **HTTP requests** | HTTP module | HTTP Request node |
| **Self-host** | No | Yes |
| **Open source** | No | Yes (fair-code) |
| **API** | Scenario management API | Full REST API |
| **Versioning** | Version history | JSON export (manual Git) |
| **Templates** | 1,000+ | Template library |
| **Team features** | Shared team workspace | Self-host: unlimited; Cloud: Pro+ |

---

## Data Handling

### Make: Bundles

Make calls each record a **bundle**. Modules process bundles. The Iterator splits arrays into individual bundles; the Aggregator collapses bundles back into an array.

```
Input array: [1, 2, 3]
     │
     ▼
Iterator module → Bundle(1) → Module A → Bundle(1 processed)
                → Bundle(2) → Module A → Bundle(2 processed)
                → Bundle(3) → Module A → Bundle(3 processed)
                                          │
                                          ▼
                                    Aggregator → [result1, result2, result3]
```

### n8n: Items

n8n passes **items** (array of JSON objects) between nodes. Most nodes automatically process all items in a single pass.

```javascript
// n8n node automatically runs on each item
// No explicit iterator needed for most operations
Input items: [{ id: 1 }, { id: 2 }, { id: 3 }]
     │
     ▼
Set node (runs 3 times, once per item):
     → [{ id: 1, processed: true }, { id: 2, processed: true }, { id: 3, processed: true }]
```

**Verdict on data handling:** Make's explicit bundle/aggregator model gives you fine-grained control over when records are batched vs individual. n8n's implicit item processing is simpler for most cases but requires understanding the array model.

---

## Scalability

### Make Scalability

```
┌────────────────────────────────────────────────┐
│  Make Scalability Limits                        │
│                                                  │
│  Free:      15-min minimum schedule interval    │
│  Core:      5-min minimum schedule interval     │
│  Pro:       1-min minimum schedule interval     │
│                                                  │
│  Concurrent scenario runs: Limited by plan      │
│  Data transfer: 200 MB per module (attachments) │
│  Scenario history: 30 days (configurable)       │
│                                                  │
│  No self-host = no horizontal scaling           │
│  Peak load handled by Make's infrastructure     │
└────────────────────────────────────────────────┘
```

### n8n Scalability

```
┌────────────────────────────────────────────────┐
│  n8n Scalability (Self-Hosted)                  │
│                                                  │
│  Queue Mode (Bull + Redis):                     │
│  ┌─────────┐    ┌──────────┐    ┌────────────┐ │
│  │  Main   │───▶│  Redis   │───▶│  Workers   │ │
│  │ Process │    │  Queue   │    │ (scale 1-N)│ │
│  └─────────┘    └──────────┘    └────────────┘ │
│                                                  │
│  Schedule: Any cron expression (seconds too)    │
│  Concurrent workflows: Unlimited (worker count) │
│  Workers: Add as many as needed                 │
│  Execution history: Configurable retention      │
└────────────────────────────────────────────────┘
```

**Verdict on scalability:** n8n self-hosted wins at scale — you add workers and can handle millions of executions. Make's scaling is limited by plan tiers and their infrastructure. For cloud-only needs, both handle moderate loads well.

---

## AI Capabilities

### Make AI Features

Make integrates AI through third-party app modules:
- OpenAI module (Chat, Completion, Images, Embeddings)
- Anthropic module
- Google Gemini module
- Stability AI module
- Generic HTTP module for any AI API

```
Make AI Pattern:
┌──────────┐     ┌──────────────┐     ┌──────────┐
│  Trigger │────▶│  OpenAI      │────▶│  Output  │
│          │     │  Module      │     │  Module  │
└──────────┘     │  (Chat API)  │     └──────────┘
                 └──────────────┘

Limitations:
- No native agent framework
- No memory/context management built-in
- No vector store integrations natively
- AI is just another API module
```

### n8n AI Features

n8n has a built-in AI agent framework based on LangChain:

```
n8n AI Pattern:
┌──────────┐     ┌─────────────────────────────┐     ┌──────────┐
│  Trigger │────▶│  AI Agent Node              │────▶│  Output  │
│          │     │                             │     │  Node    │
└──────────┘     │  ┌──────┐   ┌───────────┐  │     └──────────┘
                 │  │ LLM  │   │   Tools   │  │
                 │  │ Node │   │ (sub-nodes│  │
                 │  └──────┘   └───────────┘  │
                 │                             │
                 │  ┌─────────────────────┐   │
                 │  │ Memory (Buffer,     │   │
                 │  │ Redis, Postgres...) │   │
                 │  └─────────────────────┘   │
                 └─────────────────────────────┘

Native AI nodes:
- AI Agent (ReAct, OpenAI Functions, Conversational)
- Chat Models (OpenAI, Anthropic, Gemini, Ollama, Mistral...)
- Vector Stores (Pinecone, Qdrant, Weaviate, Supabase...)
- Document Loaders
- Text Splitters
- Embeddings
- Memory nodes
- MCP (Model Context Protocol) support
```

**Verdict on AI:** n8n has a significant lead for AI-native automation. The built-in LangChain framework, agent nodes, vector store integrations, and local LLM support (Ollama) make it the better choice for AI workflows. Make treats AI as just another API call.

---

## Ease of Use

### Make Learning Curve

```
Complexity over time:
Easy   ──────────────────
       Day 1-3: Visual editor intuitive
       Week 1:  Bundles/aggregators confusing
       Week 2:  Filters, routers understood
Medium ─────────────────────────
       Month 1: Advanced data manipulation
       Month 2: Complex scenario chaining
Hard   ─────────────────────────────────
       Advanced: Custom webhooks, data stores, scheduling
```

Make's UI is polished and well-documented. The circular/flow diagram style is visually distinct. Non-developers can learn it faster than n8n because there's less code exposure.

### n8n Learning Curve

```
Complexity over time:
Easy   ──────────────────
       Day 1-3: Canvas, node addition, execution
       Week 1:  Expressions syntax ($json, $node)
Medium ─────────────────────────
       Week 2-4: Data structure understanding
       Month 1:  Code nodes, error handling
Hard   ─────────────────────────────────
       Month 2+: Self-hosting, queue mode, custom nodes
```

n8n has steeper onboarding for non-developers because of expression syntax and the item/array model. For JS developers, the code nodes feel natural and familiar.

**Verdict on ease of use:** Make is easier for non-developers and business users. n8n is easier for JS developers once they internalize the data model.

---

## Enterprise Support

### Make Enterprise

- Dedicated customer success manager
- Custom SLA (uptime guarantees)
- SSO (SAML 2.0, OKTA, Azure AD)
- Advanced audit logs
- IP allowlisting
- Data residency options (EU/US)
- Compliance: SOC2 Type II, GDPR
- Priority support queue
- Custom contract terms

### n8n Enterprise

- Available on Cloud and Self-Hosted
- SSO (SAML 2.0, LDAP)
- Audit logs
- Advanced user permissions
- External secrets storage (Vault, AWS Secrets Manager)
- Dedicated Slack support channel
- SLA on Cloud
- On-premise: full data control, air-gapped deployments possible
- Custom deployment review

**Verdict on enterprise:** Both have solid enterprise tiers. Make is better for organizations that want a fully managed SaaS with zero infrastructure ownership. n8n self-hosted enterprise is better for strict data sovereignty, regulated industries (healthcare, finance, government), or organizations with existing Kubernetes infrastructure.

---

## Ecosystem and Integrations

### Make

```
Integration depth breakdown:
┌────────────────────────────────────────────┐
│  1,500+ built-in app integrations          │
│                                             │
│  Strong in:                                 │
│  • Google Workspace (deep module coverage) │
│  • E-commerce (Shopify, WooCommerce)        │
│  • CRM (Salesforce, HubSpot, Pipedrive)    │
│  • Project management (Asana, Monday)       │
│  • Marketing (Mailchimp, ActiveCampaign)   │
│                                             │
│  Custom apps: HTTP module + webhooks        │
│  Community: Limited (no npm ecosystem)      │
└────────────────────────────────────────────┘
```

### n8n

```
Integration depth breakdown:
┌────────────────────────────────────────────┐
│  400+ core nodes + 900+ community nodes    │
│                                             │
│  Strong in:                                 │
│  • Developer tools (GitHub, GitLab, Jira)  │
│  • Database direct connections             │
│  • AI/ML platforms                         │
│  • Self-hosted tools (Nextcloud, Gitea)    │
│                                             │
│  Custom nodes: Full Node.js packages       │
│  Community: npm-published custom nodes     │
│  HTTP Request: Any REST API                │
│  Code node: Full JS/Python scripts         │
└────────────────────────────────────────────┘
```

---

## Recommendations by User Type

### Freelancer / Solo Developer

**Choose n8n if:**
- You're comfortable with Node.js
- You want self-hosted free tier with unlimited executions
- Your clients need AI-powered automations
- You want to offer custom-coded automation as a service

**Choose Make if:**
- Your clients are non-technical and need to manage automations themselves
- You want to build and deliver quickly without infrastructure setup
- Most work is within Make's 1,500+ built-in apps

### Agency

**Choose n8n (self-hosted) if:**
- You manage 10+ client instances
- You need complete data isolation between clients
- You want zero per-execution cost scaling
- Your team has DevOps capability

**Choose Make if:**
- Clients want their own Make accounts
- You prefer selling Make through their partner program
- Speed of delivery matters more than marginal infrastructure cost
- Team is operations-focused, not developer-focused

### Startup

**Choose n8n if:**
- You're building internal tooling where cost scales with traction
- You need custom integrations to uncommon APIs
- You want to embed automation in your own product (API usage)
- You have a developer who can maintain the self-hosted setup

**Choose Make if:**
- You need fast, reliable automations for standard SaaS tools
- The team is small and no one wants to own infrastructure
- You need solid scheduling reliability without DevOps work

### Enterprise

**Choose n8n Enterprise (self-hosted) if:**
- Data cannot leave your infrastructure (regulated industry)
- You need to integrate with on-premise systems
- You want Kubernetes-native deployment
- Air-gapped or private cloud deployment is required
- You want to embed automation into your product

**Choose Make Enterprise if:**
- You want fully managed SaaS with enterprise SLA
- Large non-technical ops team needs self-service workflow building
- EU/US data residency via managed cloud is acceptable

---

## Decision Matrix

```
┌─────────────────────────────────────────────────────┐
│  Choose Make when:          │  Choose n8n when:      │
├─────────────────────────────┼────────────────────────┤
│  Non-developer users        │  JS/Python devs        │
│  No server to manage        │  Self-host needed      │
│  Lower volume (<10K ops/mo) │  High volume           │
│  Fast setup priority        │  AI agent workflows    │
│  Standard SaaS integrations │  Custom code needed    │
│  Team collaboration (Make)  │  Data sovereignty      │
│  Managed SLA                │  Cost efficiency       │
│  Business user driven       │  Developer driven      │
└─────────────────────────────┴────────────────────────┘
```

---

## Common Mistakes

1. **Choosing Make for high-volume data processing** — operation counts multiply quickly with multi-step scenarios. Model your operation count before committing.
2. **Choosing n8n Cloud over self-hosted when you have devops capability** — self-hosted is dramatically cheaper at volume.
3. **Assuming more integrations = better** — Make's 1,500 app count vs n8n's 400 is less important than whether your specific integrations are covered.
4. **Underestimating n8n's learning curve** — n8n's expression syntax and item model take real time to internalize.
5. **Using Make for AI-heavy workflows** — Make treats AI as an API call; n8n has a purpose-built agent framework.
6. **Not testing Make bundle behavior** — the Iterator/Aggregator pattern trips up users expecting implicit looping.

---

## Migration Notes

### Make → n8n

- Export Make scenarios as JSON (documentation only; cannot auto-import to n8n)
- Manually recreate workflows — most modules map to n8n nodes
- Make's data stores → n8n Variables node or PostgreSQL node
- Make's filters → n8n IF nodes or Filter nodes
- Make's routers → n8n Switch nodes
- Make's aggregators → n8n Code node (reduce) or Aggregate node
- Expect 2-4 hours per complex scenario to recreate + test

### n8n → Make

- Export n8n workflows as JSON (documentation only)
- n8n code nodes need to be translated to Make's built-in formula syntax
- Custom nodes become HTTP modules
- More complex: n8n expressions don't translate directly

---

## Further Reading

- [Make Pricing](https://www.make.com/en/pricing)
- [n8n Pricing](https://n8n.io/pricing)
- [Make Help Center](https://www.make.com/en/help)
- [n8n Documentation](https://docs.n8n.io/)
- [Make vs n8n Community Discussion](https://community.n8n.io/)
- [n8n vs Make Benchmark Tests](https://n8n.io/blog)

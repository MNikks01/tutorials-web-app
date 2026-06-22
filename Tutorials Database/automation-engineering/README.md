# Automation Engineering — From Zero to Production

> A complete, structured learning repository for software engineers who want to master modern automation engineering: no-code/low-code platforms, AI-powered workflows, agentic systems, and production-grade deployments.

---

## What Is This Repository?

This repository is a **self-paced, project-driven curriculum** for software engineers who want to add automation engineering to their skill set. It covers everything from foundational concepts through advanced AI-agent architectures, three major platforms (n8n, Make, Zapier), real-world business automation patterns, and the operational skills needed to run automation systems in production.

The material is organized into ten sections that build on each other. Each section contains focused markdown documents, annotated examples, and hands-on projects. By the end you will be able to design, build, deploy, and maintain automation systems at a professional level — including running a freelance or agency practice around these skills.

---

## Who Is This For?

**Target audience:** software engineers with existing programming experience who are new to automation engineering.

### Prerequisites

You should be comfortable with all of the following before starting:

| Skill | Why It Matters Here |
|---|---|
| JavaScript / Node.js | Code nodes, custom logic, scripting integrations |
| Express.js | Understanding webhooks, HTTP servers, middleware |
| MongoDB | Data storage patterns used in automation pipelines |
| REST APIs | Every platform covered here is API-first |
| React | Building automation dashboards and front-end interfaces |
| Git / GitHub | Version-controlling workflows, team collaboration |

You do **not** need prior experience with n8n, Make, Zapier, or any automation platform.

---

## What You Will Learn

### Core Concepts
- What automation engineering actually is and how it differs from general programming
- The history and evolution of automation tooling
- How to distinguish automation from scripting, from AI, and from traditional software
- Event-driven system design and asynchronous workflow architecture
- APIs, webhooks, polling, and push-based integrations
- Authentication patterns: API keys, OAuth 2.0, service accounts, secrets management
- Data transformation: mapping, filtering, aggregating, and normalizing across systems
- How to design automation architecture that scales

### Platform Mastery
- **n8n**: full platform mastery from installation through advanced AI nodes and MCP integration
- **Make**: scenarios, routers, iterators, aggregators, and complex data flows
- **Zapier**: Zaps, Paths, multi-step automations, Tables, Interfaces, and AI features
- Platform comparison: when to use each tool and how to migrate between them

### Automation Patterns
- ETL pipelines and data synchronization
- Lead generation and CRM automation
- Marketing and social media workflows
- Email automation and drip sequences
- Notification and alerting systems
- Approval and human-in-the-loop workflows
- Document processing pipelines

### AI and Agentic Automations
- Agentic workflow design principles
- Multi-agent systems and agent orchestration
- Retrieval-Augmented Generation (RAG) in automation pipelines
- Memory systems for stateful agents
- Model Context Protocol (MCP) as an automation primitive
- Tool-calling patterns and function-use architectures
- Planning agents and autonomous task execution

### Business and Agency Skills
- Automation patterns for Recruitment, Real Estate, E-commerce, Healthcare, and Education
- Discovering and scoping automation opportunities with clients
- Pricing, proposals, and contract structures for automation work
- Discovery calls, audits, and onboarding new clients
- Maintenance retainers and support models
- Agency operations templates and playbooks

### Production Engineering
- Deploying n8n and other tools with Docker
- Monitoring and alerting for automation workflows
- Structured logging and observability
- Horizontal and vertical scaling strategies
- Security hardening and secrets management
- Backup and restore procedures
- Disaster recovery planning

---

## Table of Contents

### [01 — Fundamentals](./01-Fundamentals/)
- [What Is Automation](./01-Fundamentals/What-Is-Automation.md)
- [History Of Automation](./01-Fundamentals/History-Of-Automation.md)
- [Automation vs. Programming](./01-Fundamentals/Automation-Vs-Programming.md)
- [Automation vs. AI](./01-Fundamentals/Automation-Vs-AI.md)
- [Business Automation](./01-Fundamentals/Business-Automation.md)
- [Workflow Automation](./01-Fundamentals/Workflow-Automation.md)
- [Event-Driven Systems](./01-Fundamentals/Event-Driven-Systems.md)
- [APIs and Webhooks](./01-Fundamentals/APIs-And-Webhooks.md)
- [Data Transformation](./01-Fundamentals/Data-Transformation.md)
- [Authentication](./01-Fundamentals/Authentication.md)
- [Automation Architecture](./01-Fundamentals/Automation-Architecture.md)

### [02 — n8n](./02-N8N/)
- [Introduction to n8n](./02-N8N/Introduction.md)
- [Installation](./02-N8N/Installation.md)
- [Cloud vs. Self-Hosted](./02-N8N/Cloud-Vs-Self-Hosted.md)
- [UI Tour](./02-N8N/UI-Tour.md)
- [Workflow Basics](./02-N8N/Workflow-Basics.md)
- [Nodes](./02-N8N/Nodes.md)
- [Expressions](./02-N8N/Expressions.md)
- [Variables](./02-N8N/Variables.md)
- [Data Mapping](./02-N8N/Data-Mapping.md)
- [Error Handling](./02-N8N/Error-Handling.md)
- [Debugging](./02-N8N/Debugging.md)
- [Execution Logs](./02-N8N/Execution-Logs.md)
- [Credentials](./02-N8N/Credentials.md)
- [Webhooks](./02-N8N/Webhooks.md)
- [HTTP Request Node](./02-N8N/HTTP-Request-Node.md)
- [Code Node](./02-N8N/Code-Node.md)
- [AI Nodes](./02-N8N/AI-Nodes.md)
- [MCP Integration](./02-N8N/MCP.md)
- [Projects](./02-N8N/Projects/)
- [Advanced Topics](./02-N8N/Advanced/)

### [03 — Make (Integromat)](./03-Make/)
- [Scenarios](./03-Make/Scenarios.md)
- [Routers](./03-Make/Routers.md)
- [Filters](./03-Make/Filters.md)
- [Iterators](./03-Make/Iterators.md)
- [Aggregators](./03-Make/Aggregators.md)
- [Data Mapping](./03-Make/Data-Mapping.md)
- [Error Handling](./03-Make/Error-Handling.md)
- [Scheduling](./03-Make/Scheduling.md)
- [Make vs. n8n vs. Zapier](./03-Make/Platform-Comparisons.md)

### [04 — Zapier](./04-Zapier/)
- [Zaps](./04-Zapier/Zaps.md)
- [Triggers](./04-Zapier/Triggers.md)
- [Actions](./04-Zapier/Actions.md)
- [Multi-Step Zaps](./04-Zapier/Multi-Step-Zaps.md)
- [Paths](./04-Zapier/Paths.md)
- [Tables](./04-Zapier/Tables.md)
- [Interfaces](./04-Zapier/Interfaces.md)
- [AI Features](./04-Zapier/AI-Features.md)
- [Zapier vs. n8n vs. Make](./04-Zapier/Platform-Comparisons.md)

### [05 — Automation Patterns](./05-Automation-Patterns/)
- [ETL Pipelines](./05-Automation-Patterns/ETL.md)
- [Lead Generation](./05-Automation-Patterns/Lead-Gen.md)
- [CRM Automation](./05-Automation-Patterns/CRM.md)
- [Marketing Automation](./05-Automation-Patterns/Marketing.md)
- [Social Media Automation](./05-Automation-Patterns/Social-Media.md)
- [Email Automation](./05-Automation-Patterns/Email.md)
- [Notifications and Alerts](./05-Automation-Patterns/Notifications.md)
- [Approval Workflows](./05-Automation-Patterns/Approvals.md)
- [Document Processing](./05-Automation-Patterns/Document-Processing.md)
- [Data Synchronization](./05-Automation-Patterns/Data-Sync.md)

### [06 — AI Agent Automations](./06-AI-Agent-Automations/)
- [Agentic Workflows](./06-AI-Agent-Automations/Agentic-Workflows.md)
- [Multi-Agent Systems](./06-AI-Agent-Automations/Multi-Agent-Systems.md)
- [RAG in Automation](./06-AI-Agent-Automations/RAG.md)
- [Memory Systems](./06-AI-Agent-Automations/Memory.md)
- [Model Context Protocol (MCP)](./06-AI-Agent-Automations/MCP.md)
- [Tool Calling](./06-AI-Agent-Automations/Tool-Calling.md)
- [Planning Agents](./06-AI-Agent-Automations/Planning-Agents.md)
- [Autonomous Agents](./06-AI-Agent-Automations/Autonomous-Agents.md)

### [07 — Business Use Cases](./07-Business-Use-Cases/)
- [Recruitment Automation](./07-Business-Use-Cases/Recruitment.md)
- [Real Estate Automation](./07-Business-Use-Cases/Real-Estate.md)
- [E-commerce Automation](./07-Business-Use-Cases/Ecommerce.md)
- [Healthcare Automation](./07-Business-Use-Cases/Healthcare.md)
- [Education Automation](./07-Business-Use-Cases/Education.md)

### [08 — Projects](./08-Projects/)

#### Beginner
- [Project 01 — Contact Form to CRM](./08-Projects/Beginner/)
- [Project 02 — Social Media Scheduler](./08-Projects/Beginner/)
- [Project 03 — Email Digest Bot](./08-Projects/Beginner/)

#### Intermediate
- [Project 04 — Lead Enrichment Pipeline](./08-Projects/Intermediate/)
- [Project 05 — Multi-Channel Notification System](./08-Projects/Intermediate/)
- [Project 06 — Document Approval Workflow](./08-Projects/Intermediate/)
- [Project 07 — E-commerce Order Orchestration](./08-Projects/Intermediate/)

#### Advanced
- [Project 08 — AI-Powered Lead Qualifier](./08-Projects/Advanced/)
- [Project 09 — RAG Knowledge Base Bot](./08-Projects/Advanced/)
- [Project 10 — Autonomous Research Agent](./08-Projects/Advanced/)

#### Enterprise
- [Project 11 — Multi-Tenant Automation Platform](./08-Projects/Enterprise/)
- [Project 12 — End-to-End Recruitment Pipeline](./08-Projects/Enterprise/)
- [Project 13 — Real-Time Data Sync Architecture](./08-Projects/Enterprise/)

### [09 — Agency Playbook](./09-Agency-Playbook/)
- [Services You Can Offer](./09-Agency-Playbook/Services.md)
- [Pricing Models](./09-Agency-Playbook/Pricing.md)
- [Client Acquisition](./09-Agency-Playbook/Client-Acquisition.md)
- [Discovery Calls](./09-Agency-Playbook/Discovery-Calls.md)
- [Proposals](./09-Agency-Playbook/Proposals.md)
- [Automation Audits](./09-Agency-Playbook/Audits.md)
- [Maintenance Retainers](./09-Agency-Playbook/Maintenance.md)
- [Templates and Scripts](./09-Agency-Playbook/Templates.md)

### [10 — Production Systems](./10-Production-Systems/)
- [Docker Deployment](./10-Production-Systems/Docker.md)
- [Monitoring](./10-Production-Systems/Monitoring.md)
- [Logging](./10-Production-Systems/Logging.md)
- [Scaling](./10-Production-Systems/Scaling.md)
- [Security](./10-Production-Systems/Security.md)
- [Backup](./10-Production-Systems/Backup.md)
- [Disaster Recovery](./10-Production-Systems/Disaster-Recovery.md)

---

## Learning Path

Work through the sections in order. Each section assumes you have read everything before it. Suggested pacing is shown — adjust based on your available time.

### Phase 1 — Foundation (Week 1–2)

Start here regardless of experience. These documents establish the vocabulary and mental models you will use throughout the rest of the curriculum.

1. Complete all of **01 — Fundamentals** in order
2. Read [What Is Automation](./01-Fundamentals/What-Is-Automation.md) and [Automation vs. Programming](./01-Fundamentals/Automation-Vs-Programming.md) on day one
3. Work through [Event-Driven Systems](./01-Fundamentals/Event-Driven-Systems.md) and [APIs and Webhooks](./01-Fundamentals/APIs-And-Webhooks.md) as a pair
4. Finish with [Automation Architecture](./01-Fundamentals/Automation-Architecture.md) — this document ties everything together

### Phase 2 — Primary Platform: n8n (Week 3–5)

n8n is the primary platform for this curriculum because it is open-source, self-hostable, and exposes the underlying mechanics more transparently than the others. Master it first.

1. Follow **02 — n8n** in order from Introduction through MCP
2. After completing [Workflow Basics](./02-N8N/Workflow-Basics.md), build your first working workflow before reading further
3. Spend extra time on [Data Mapping](./02-N8N/Data-Mapping.md), [Error Handling](./02-N8N/Error-Handling.md), and [Code Node](./02-N8N/Code-Node.md) — these separate competent from excellent automation engineers
4. Work through the n8n Projects folder to solidify each concept with practice

### Phase 3 — Automation Patterns (Week 6–7)

Now that you can build in n8n, learn the reusable patterns that appear across every platform and every industry.

1. Work through **05 — Automation Patterns** in any order based on your interests
2. As you read each pattern, rebuild it yourself in n8n
3. Note which patterns map to which n8n features — this builds your design intuition

### Phase 4 — Additional Platforms (Week 8–9)

With n8n mastered and patterns understood, the other platforms become much faster to learn.

1. Complete **03 — Make** — focus on the concepts that differ from n8n (Routers, Iterators, Aggregators)
2. Complete **04 — Zapier** — focus on what Zapier does uniquely well (ease of use, ecosystem breadth, Tables, Interfaces)
3. Read the platform comparison documents in each section to solidify your decision framework

### Phase 5 — AI and Agents (Week 10–11)

1. Work through **06 — AI Agent Automations** in order
2. Return to **02 — n8n** [AI Nodes](./02-N8N/AI-Nodes.md) and [MCP](./02-N8N/MCP.md) with the context from section 06
3. Experiment with the Planning Agents and Autonomous Agents documents last — these assume all prior agent knowledge

### Phase 6 — Business Use Cases and Projects (Week 12–14)

1. Read the **07 — Business Use Cases** vertical that is most relevant to your target market first
2. Begin **08 — Projects** starting from Beginner, working upward
3. Do not skip beginner projects even if they seem simple — they establish patterns used in advanced projects

### Phase 7 — Production and Agency (Week 15–16)

1. Complete **10 — Production Systems** before deploying anything for a real client
2. Work through **09 — Agency Playbook** if you intend to freelance or start an automation agency
3. Return to any earlier sections you want to deepen

---

## How to Use This Repository

### Reading the Documents

Each document is self-contained but assumes you have read the documents before it in the suggested learning path. Documents follow a consistent structure:

- **Concept explanation** — what the thing is and why it matters
- **Annotated examples** — real-world scenarios with commentary
- **Implementation notes** — how to build it in each relevant platform
- **Common mistakes** — what goes wrong and how to avoid it
- **Further reading** — pointers to adjacent documents in the repo

### Running the Examples

Most examples involve building workflows in n8n, Make, or Zapier. You will need:

- A local n8n installation (see [Installation](./02-N8N/Installation.md)) or an n8n Cloud account
- A Make free-tier account for Make examples
- A Zapier free-tier account for Zapier examples

All examples are designed to work with free-tier accounts. Where a paid feature is required, an alternative is provided.

### Doing the Projects

Each project in **08 — Projects** includes:

- A requirements specification
- Architecture diagram or description
- Step-by-step implementation guide
- Testing checklist
- Extension ideas for going further

Build each project from scratch before reading the implementation guide. Use the guide to check your work and learn from differences in approach.

### Taking Notes

Keep a personal notes file alongside this repo (not committed). Write down:
- Every concept that surprised you
- Every mistake you made and what caused it
- Platform quirks you discover through hands-on work
- Ideas for automations you want to build

These notes become your personal automation engineering reference.

---

## Repository Structure Reference

```
automation-engineering/
├── README.md                          ← You are here
│
├── 01-Fundamentals/                   ← Core concepts and mental models
│   ├── What-Is-Automation.md
│   ├── History-Of-Automation.md
│   ├── Automation-Vs-Programming.md
│   ├── Automation-Vs-AI.md
│   ├── Business-Automation.md
│   ├── Workflow-Automation.md
│   ├── Event-Driven-Systems.md
│   ├── APIs-And-Webhooks.md
│   ├── Data-Transformation.md
│   ├── Authentication.md
│   └── Automation-Architecture.md
│
├── 02-N8N/                            ← Primary platform curriculum
│   ├── Introduction.md
│   ├── Installation.md
│   ├── Cloud-Vs-Self-Hosted.md
│   ├── UI-Tour.md
│   ├── Workflow-Basics.md
│   ├── Nodes.md
│   ├── Expressions.md
│   ├── Variables.md
│   ├── Data-Mapping.md
│   ├── Error-Handling.md
│   ├── Debugging.md
│   ├── Execution-Logs.md
│   ├── Credentials.md
│   ├── Webhooks.md
│   ├── HTTP-Request-Node.md
│   ├── Code-Node.md
│   ├── AI-Nodes.md
│   ├── MCP.md
│   ├── Projects/
│   └── Advanced/
│
├── 03-Make/                           ← Make platform curriculum
│   ├── Scenarios.md
│   ├── Routers.md
│   ├── Filters.md
│   ├── Iterators.md
│   ├── Aggregators.md
│   ├── Data-Mapping.md
│   ├── Error-Handling.md
│   ├── Scheduling.md
│   └── Platform-Comparisons.md
│
├── 04-Zapier/                         ← Zapier platform curriculum
│   ├── Zaps.md
│   ├── Triggers.md
│   ├── Actions.md
│   ├── Multi-Step-Zaps.md
│   ├── Paths.md
│   ├── Tables.md
│   ├── Interfaces.md
│   ├── AI-Features.md
│   └── Platform-Comparisons.md
│
├── 05-Automation-Patterns/            ← Reusable design patterns
│   ├── ETL.md
│   ├── Lead-Gen.md
│   ├── CRM.md
│   ├── Marketing.md
│   ├── Social-Media.md
│   ├── Email.md
│   ├── Notifications.md
│   ├── Approvals.md
│   ├── Document-Processing.md
│   └── Data-Sync.md
│
├── 06-AI-Agent-Automations/           ← AI and agentic systems
│   ├── Agentic-Workflows.md
│   ├── Multi-Agent-Systems.md
│   ├── RAG.md
│   ├── Memory.md
│   ├── MCP.md
│   ├── Tool-Calling.md
│   ├── Planning-Agents.md
│   └── Autonomous-Agents.md
│
├── 07-Business-Use-Cases/             ← Vertical-specific automation
│   ├── Recruitment.md
│   ├── Real-Estate.md
│   ├── Ecommerce.md
│   ├── Healthcare.md
│   └── Education.md
│
├── 08-Projects/                       ← Hands-on projects by difficulty
│   ├── Beginner/                      ← Projects 01–03
│   ├── Intermediate/                  ← Projects 04–07
│   ├── Advanced/                      ← Projects 08–10
│   └── Enterprise/                    ← Projects 11–13
│
├── 09-Agency-Playbook/                ← Running an automation practice
│   ├── Services.md
│   ├── Pricing.md
│   ├── Client-Acquisition.md
│   ├── Discovery-Calls.md
│   ├── Proposals.md
│   ├── Audits.md
│   ├── Maintenance.md
│   └── Templates.md
│
└── 10-Production-Systems/             ← Deploying and operating at scale
    ├── Docker.md
    ├── Monitoring.md
    ├── Logging.md
    ├── Scaling.md
    ├── Security.md
    ├── Backup.md
    └── Disaster-Recovery.md
```

---

## Contributing

This is a living repository. If you find an error, have a better explanation, or want to add an example, contributions are welcome.

### How to Contribute

1. Fork this repository
2. Create a branch named `fix/description` or `add/description`
3. Make your changes — keep documents consistent with the style of surrounding content
4. Open a pull request with a clear description of what you changed and why

### Contribution Guidelines

**Corrections:** If a technical explanation is wrong, include a reference or working example that demonstrates the correct behavior.

**New content:** New documents should follow the existing structure (concept, annotated examples, implementation notes, common mistakes, further reading). Open an issue first if you are adding a major new section.

**Examples:** All examples must work with free-tier platform accounts unless explicitly marked otherwise.

**Style:** Write in plain English. Prefer short sentences. Avoid filler phrases. No marketing language. Concrete examples over abstract descriptions.

### What Is Out of Scope

- Platform-specific documentation that duplicates official docs (link to official docs instead)
- Unmaintainable examples that depend on specific API versions likely to break
- Content not related to automation engineering

---

*Built for engineers who want to understand automation deeply, not just use it.*

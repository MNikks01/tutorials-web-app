# Real-World Projects

[← Production Patterns](PRODUCTION_PATTERNS.md) · [Index](README.md)

> Seven end-to-end project blueprints showing how everything in this repo — CLAUDE.md, skills, commands, agents, hooks, memory, artifacts — comes together for real application types. Each project shows a recommended folder structure, a starter CLAUDE.md, which `.claude/` components to use, and a recommended workflow. None of these are full codebases; they're **scaffolds and patterns** to copy into a real project and adapt.

---

## Table of Contents

1. [How to Use This Document](#1-how-to-use-this-document)
2. [Project 1: MERN Stack App](#2-project-1-mern-stack-app)
3. [Project 2: Multi-Tenant SaaS App](#3-project-2-multi-tenant-saas-app)
4. [Project 3: AI Chatbot](#4-project-3-ai-chatbot)
5. [Project 4: AI Agent Platform](#5-project-4-ai-agent-platform)
6. [Project 5: RAG Application](#6-project-5-rag-application)
7. [Project 6: Custom MCP Server](#7-project-6-custom-mcp-server)
8. [Project 7: DevOps Automation Platform](#8-project-7-devops-automation-platform)
9. [Cross-Project Patterns Summary](#9-cross-project-patterns-summary)
10. [Exercises](#10-exercises)

---

## 1. How to Use This Document

For each project:

- **Folder structure** — what goes where, and why (ties back to [Phase 2 structure rationale in README.md](README.md))
- **CLAUDE.md** — a starting point, not exhaustive — adapt to your stack specifics
- **Skills used** — which of the 13 example skills in [SKILLS_MASTERCLASS.md](SKILLS_MASTERCLASS.md) apply
- **Commands used** — which of the 14 example commands in [COMMANDS_MASTERCLASS.md](COMMANDS_MASTERCLASS.md) apply
- **Agents used** — which of the 8 example agents in [AGENTS_MASTERCLASS.md](AGENTS_MASTERCLASS.md) apply
- **Hooks** — which of the 8 example hooks in [HOOKS_MASTERCLASS.md](HOOKS_MASTERCLASS.md) apply
- **Memory & Artifacts** — what gets persisted and where
- **Workflow** — a typical session, start to finish

---

## 2. Project 1: MERN Stack App

A MongoDB + Express + React + Node.js app — the classic full-stack starting point.

### Folder structure

```
mern-app/
├── CLAUDE.md
├── .claude/
│   ├── settings.json
│   ├── skills/
│   │   ├── react-expert/SKILL.md
│   │   ├── nodejs-expert/SKILL.md
│   │   ├── express-expert/SKILL.md
│   │   ├── mongodb-expert/SKILL.md
│   │   └── testing-expert/SKILL.md
│   ├── commands/
│   │   ├── create-component.md
│   │   ├── create-api.md
│   │   ├── write-tests.md
│   │   └── review-code.md
│   ├── hooks/
│   │   ├── format-and-lint.sh
│   │   └── run-affected-tests.py
│   └── memory/
│       └── decisions.md
├── client/
│   ├── CLAUDE.md          # frontend-specific overrides
│   └── src/
├── server/
│   ├── CLAUDE.md          # backend-specific overrides
│   └── src/
├── artifacts/
│   ├── prds/
│   └── architecture/
└── docs/
```

### Root CLAUDE.md (excerpt)

```markdown
# MERN App

Full-stack app: React (client/) + Express/Node (server/) + MongoDB.

## Commands
- `npm run dev` — runs client and server concurrently
- `npm test` — runs all tests (client + server)
- `npm run lint` — eslint across the monorepo

## Conventions
- API routes live in `server/src/routes/`, one file per resource
- React components: function components + hooks only, no class components
- Shared types live in `shared/types/` — import from both client and server
- All new endpoints need: route handler, validation (zod), test, and an entry in `docs/API_REFERENCE.md`

## Subdirectory CLAUDE.md
- `client/CLAUDE.md` — React/frontend conventions
- `server/CLAUDE.md` — Express/API conventions
See [CLAUDE_MD_MASTERCLASS.md](CLAUDE_MD_MASTERCLASS.md) for how these merge.
```

### Skills, commands, agents, hooks

| Component | Used |
|---|---|
| Skills | `react-expert`, `nodejs-expert`, `express-expert`, `mongodb-expert`, `testing-expert` |
| Commands | `/create-component`, `/create-api`, `/write-tests`, `/review-code` |
| Agents | Reviewer (PR review), Tester (writes/runs tests) |
| Hooks | `format-and-lint.sh` (PostToolUse), `run-affected-tests.py` (PostToolUse) |

### Typical workflow

1. `/create-feature "user profile editing"` — Claude reads `client/CLAUDE.md` + `server/CLAUDE.md`, plans both the API endpoint and the React form.
2. Implementation: `/create-api users/:id PATCH`, `/create-component ProfileEditForm`.
3. `format-and-lint.sh` runs automatically after each edit.
4. `/write-tests` for both the new endpoint and component.
5. `run-affected-tests.py` runs the new tests on save.
6. `/review-code` (Reviewer agent) before opening the PR.
7. `/create-pr` generates the PR description from the diff.

---

## 3. Project 2: Multi-Tenant SaaS App

Adds: auth, billing, tenant isolation, infrastructure-as-code.

### Folder structure

```
saas-app/
├── CLAUDE.md
├── .claude/
│   ├── skills/ (typescript-expert, nextjs-expert, aws-expert, security-expert, testing-expert)
│   ├── commands/ (create-feature, create-service, deploy, review-code)
│   ├── agents/ (architect, security, devops, reviewer)
│   └── hooks/ (protect-sensitive-files.sh, deploy-guard.sh, audit-log.sh)
├── apps/
│   ├── web/CLAUDE.md         # Next.js frontend
│   └── api/CLAUDE.md         # API service
├── packages/
│   ├── db/                    # shared Prisma schema, tenant-scoped models
│   └── billing/                # Stripe integration
├── infra/
│   └── CLAUDE.md              # Terraform/CDK conventions
├── artifacts/
│   ├── architecture/
│   │   └── multi-tenancy-model.md
│   └── runbooks/
│       └── provision-new-tenant.md
└── .claude/memory/decisions.md
```

### Root CLAUDE.md (excerpt)

```markdown
# SaaS Platform

Multi-tenant app. Tenant isolation is enforced at the DATABASE layer
(row-level security via `tenant_id` on every table) — see
artifacts/architecture/multi-tenancy-model.md for the full model.

## CRITICAL SECURITY RULE
Every database query MUST filter by `tenant_id`. There is no exception.
If you write a query without a tenant_id filter, the security-expert skill
and the protect-sensitive-files hook should both flag it — but you are the
last line of defense. When in doubt, ask.

## Structure
- apps/web — Next.js, customer-facing
- apps/api — internal API, also serves apps/web
- packages/db — Prisma schema (single source of truth for the data model)
- packages/billing — Stripe webhooks and subscription logic
- infra — Terraform for AWS (see infra/CLAUDE.md)
```

### Skills, commands, agents, hooks

| Component | Used |
|---|---|
| Skills | `typescript-expert`, `nextjs-expert`, `aws-expert`, `security-expert`, `testing-expert` |
| Commands | `/create-feature`, `/create-service`, `/deploy`, `/review-code` |
| Agents | Architect (new features touching tenancy), Security (reviews every PR touching `packages/db`), DevOps (infra changes), Reviewer |
| Hooks | `protect-sensitive-files.sh` (block edits to `infra/secrets/`), `deploy-guard.sh` (blocks prod terraform without flag), `audit-log.sh` |

### Typical workflow

1. New feature touching billing → Architect agent first produces an architecture note in `artifacts/architecture/` covering tenant-isolation impact.
2. Security agent reviews any change to `packages/db/schema.prisma` or query helpers — checks every new query has `tenant_id`.
3. Infra changes go through `/deploy` which the DevOps agent runs against staging first; `deploy-guard.sh` blocks direct prod application.
4. `audit-log.sh` records every tool call for compliance review.

---

## 4. Project 3: AI Chatbot

A customer-facing chatbot using the Claude API, with conversation history and tool use (e.g., order lookup).

### Folder structure

```
ai-chatbot/
├── CLAUDE.md
├── .claude/
│   ├── skills/ (typescript-expert, ai-engineer-expert, testing-expert)
│   ├── commands/ (create-agent, write-tests, debug)
│   └── memory/
│       └── conversation-design-decisions.md
├── src/
│   ├── prompts/
│   │   └── system-prompt.ts        # versioned system prompt
│   ├── tools/
│   │   ├── lookupOrder.ts
│   │   └── createSupportTicket.ts
│   ├── agent.ts                     # tool-use loop (see examples/agent/src/agent.ts)
│   └── eval/
│       └── golden-cases.json
├── artifacts/
│   └── specs/
│       └── chatbot-scope-and-guardrails.md
└── examples/agent/                   # reference implementation (this repo)
```

### Root CLAUDE.md (excerpt)

```markdown
# AI Chatbot

Customer support chatbot. Built on the Anthropic SDK (see examples/agent/
for the reference tool-use loop — reuse its structure).

## Prompt versioning
- `src/prompts/system-prompt.ts` exports `SYSTEM_PROMPT_V{N}`.
- Never edit a shipped version in place — bump the version number.
- Every prompt change needs a corresponding run of `npm run eval` against
  `src/eval/golden-cases.json` (see PRODUCTION_PATTERNS.md §6).

## Tools available to the bot
- `lookupOrder` — read-only, safe
- `createSupportTicket` — side-effecting; confirm with user before calling
  in ambiguous cases (see CONNECTORS_MASTERCLASS.md / agent guardrails)

## Guardrails
See artifacts/specs/chatbot-scope-and-guardrails.md for what the bot must
refuse (e.g., processing refunds directly — escalate to a human).
```

### Skills, commands, agents, hooks

| Component | Used |
|---|---|
| Skills | `typescript-expert`, `ai-engineer-expert`, `testing-expert` |
| Commands | `/create-agent` (scaffolds a new tool), `/write-tests`, `/debug` |
| Agents | None needed as sub-agents — this project *is* an agent |
| Hooks | `run-affected-tests.py`; consider a custom hook that runs `npm run eval` on changes to `src/prompts/` |

### Typical workflow

1. New tool: `/create-agent` scaffolds `src/tools/<name>.ts` with the schema + executor pattern from [AGENTS_MASTERCLASS.md §6](AGENTS_MASTERCLASS.md#6-building-agents-with-the-sdk).
2. Prompt change: bump `SYSTEM_PROMPT_V{N}`, run eval suite, compare pass rate to baseline (per [PRODUCTION_PATTERNS.md §6](PRODUCTION_PATTERNS.md#6-evaluation-pipelines-ci-for-prompts)).
3. Debugging a bad response: `/debug` walks through reproducing with the exact conversation history and tool results.

---

## 5. Project 4: AI Agent Platform

A platform that runs multiple specialized agents (like the 8 in AGENTS_MASTERCLASS.md) on user-submitted tasks.

### Folder structure

```
agent-platform/
├── CLAUDE.md
├── .claude/
│   ├── skills/ (ai-engineer-expert, system-design-expert, security-expert)
│   ├── commands/ (create-agent, create-mcp-server)
│   ├── agents/
│   │   ├── architect.md
│   │   ├── reviewer.md
│   │   ├── security.md
│   │   ├── tester.md
│   │   ├── devops.md
│   │   ├── documentation.md
│   │   ├── research.md
│   │   └── product-manager.md
│   └── memory/
│       ├── episodic.ts
│       └── shared/
│           └── scratchpad/
├── src/
│   ├── orchestrator/
│   │   └── orchestrator.ts          # routes tasks to sub-agents
│   ├── agents/                       # one module per agent type
│   └── memory/                       # see MEMORY_SYSTEMS.md memory/index.ts
├── artifacts/                        # generated by agents — PRDs, reviews, etc.
└── examples/agent/                   # reference single-agent implementation
```

### Root CLAUDE.md (excerpt)

```markdown
# AI Agent Platform

Multi-agent system. The Orchestrator (src/orchestrator/orchestrator.ts)
receives a task, decomposes it, and assigns sub-tasks to specialized
agents defined in .claude/agents/.

## Adding a new agent type
1. Define its system prompt, tools, and constraints in .claude/agents/<name>.md
   following the format in AGENTS_MASTERCLASS.md §11.
2. Register it in src/orchestrator/orchestrator.ts's agent registry.
3. Add eval cases for it in src/eval/.

## Communication
Agents communicate via file handoff in artifacts/ (see
AGENTS_MASTERCLASS.md §8) — e.g., Research agent writes
artifacts/01-research-findings.md, which the Architect agent reads.

## Memory
- Episodic memory (per-agent run history): .claude/memory/episodic.ts
- Shared scratchpad for in-flight multi-agent tasks: .claude/memory/shared/scratchpad/
See MEMORY_SYSTEMS.md for the full memory architecture.
```

### Skills, commands, agents, hooks

| Component | Used |
|---|---|
| Skills | `ai-engineer-expert`, `system-design-expert`, `security-expert` |
| Commands | `/create-agent`, `/create-mcp-server` (if agents need new tool integrations) |
| Agents | All 8 from AGENTS_MASTERCLASS.md §11 |
| Hooks | `audit-log.sh` (critical here — multi-agent systems need full traceability) |

### Typical workflow

See [AGENTS_MASTERCLASS.md §12 Multi-Agent Orchestration](AGENTS_MASTERCLASS.md#12-multi-agent-orchestration-code-review-pipeline) for the canonical sequence diagram (Orchestrator → Tester/Security/Reviewer/Documentation in parallel, results aggregated).

---

## 6. Project 5: RAG Application

Retrieval-augmented generation over a document corpus (e.g., internal knowledge base).

### Folder structure

```
rag-app/
├── CLAUDE.md
├── .claude/
│   ├── skills/ (ai-engineer-expert, typescript-expert)
│   └── commands/ (debug, write-tests)
├── src/
│   ├── ingest/
│   │   ├── chunk.ts
│   │   └── embed.ts                  # uses getEmbeddingCached — see CACHING_MASTERCLASS.md §6
│   ├── retrieve/
│   │   └── vectorStore.ts            # see MEMORY_SYSTEMS.md §6
│   ├── generate/
│   │   └── answerWithCitations.ts
│   └── eval/
│       └── retrieval-eval.ts         # measures recall@k, answer faithfulness
├── data/
│   └── corpus/                       # source documents (gitignored if large/sensitive)
└── artifacts/
    └── architecture/
        └── rag-pipeline.md
```

### Root CLAUDE.md (excerpt)

```markdown
# RAG Application

Pipeline: ingest → chunk → embed → store (pgvector) → retrieve → generate.

## Re-indexing
Only re-embed CHANGED documents — src/ingest/embed.ts uses content-hash
caching (CACHING_MASTERCLASS.md §6). Never run a full re-embed without
checking with the user first; it has real cost ($).

## Answer generation rules
- Every answer MUST cite the source chunk(s) it was derived from.
- If retrieval returns no chunks above the relevance threshold, say so —
  do not generate an answer "from general knowledge" for this app.

## Evaluation
src/eval/retrieval-eval.ts measures recall@k against a labeled query set
(data/eval-queries.json). Run after any change to chunking or embedding model.
```

### Skills, commands, agents, hooks

| Component | Used |
|---|---|
| Skills | `ai-engineer-expert`, `typescript-expert` |
| Commands | `/debug` (for "why did retrieval miss this document"), `/write-tests` |
| Agents | None required; could add a Research agent for evaluating answer quality |
| Hooks | None critical; consider a PostToolUse hook that warns if `data/corpus/` files change without a re-index |

### Typical workflow

1. Add documents to `data/corpus/`.
2. Run ingestion — only changed files re-embedded (cache hash check).
3. Query via `answerWithCitations.ts` — verify citations point to real chunks.
4. Run `retrieval-eval.ts` after any pipeline change; compare recall@k to baseline.

---

## 7. Project 6: Custom MCP Server

Building an MCP server that exposes an internal API (e.g., internal "Orders" service) as tools/resources for any MCP client.

### Folder structure

```
orders-mcp-server/
├── CLAUDE.md
├── .claude/
│   ├── skills/ (typescript-expert, security-expert)
│   └── commands/ (create-mcp-server, write-tests, review-code)
├── src/
│   ├── server.ts                     # MCP server entrypoint (stdio or SSE)
│   ├── tools/
│   │   ├── searchOrders.ts
│   │   ├── getOrderDetails.ts
│   │   └── refundOrder.ts            # high-risk — requires confirmation flag
│   ├── resources/
│   │   └── orderSchema.ts            # exposed as an MCP resource
│   └── auth.ts
├── test/
│   └── tools.test.ts
└── README.md                          # install/connect instructions for consumers
```

### Root CLAUDE.md (excerpt)

```markdown
# Orders MCP Server

Exposes the internal Orders API as MCP tools. See MCP_MASTERCLASS.md for
protocol fundamentals.

## Tool design rules
- Read operations (searchOrders, getOrderDetails): always safe, no confirmation.
- Write operations (refundOrder): MUST require an explicit `confirm: true`
  argument the caller sets only after showing the user the order details.
  See CONNECTORS_MASTERCLASS.md §3 (safety boundaries) and
  PRODUCTION_PATTERNS.md §5 (excessive agency).

## Auth
Server reads ORDERS_API_KEY from env — never hardcode, never log.
src/auth.ts validates incoming MCP client identity via the configured
transport's auth mechanism.

## Testing
Every tool needs a test in test/tools.test.ts using a mocked Orders API.
```

### Skills, commands, agents, hooks

| Component | Used |
|---|---|
| Skills | `typescript-expert`, `security-expert` |
| Commands | `/create-mcp-server` (scaffolds new tools), `/write-tests`, `/review-code` |
| Agents | Security agent reviews any new write-capable tool |
| Hooks | `protect-sensitive-files.sh` (protect `.env` with `ORDERS_API_KEY`) |

### Typical workflow

1. `/create-mcp-server` scaffolds a new tool with input schema + handler stub.
2. Implement against the internal Orders API client.
3. `/write-tests` with a mocked API.
4. For write-capable tools, Security agent reviews the confirmation flow before merge.
5. Document the tool in `README.md` so consumers (other teams' agents) know how to connect.

---

## 8. Project 7: DevOps Automation Platform

Agents that manage CI/CD, infrastructure, and incident response.

### Folder structure

```
devops-platform/
├── CLAUDE.md
├── .claude/
│   ├── skills/ (devops-expert, aws-expert, docker-expert, security-expert)
│   ├── commands/ (deploy, debug, create-hook)
│   ├── agents/
│   │   ├── devops.md
│   │   └── incident-response.md      # ties to engineering:incident-response skill
│   └── hooks/
│       ├── deploy-guard.sh
│       ├── block-dangerous-commands.sh
│       └── notify-slack.sh
├── infra/
│   ├── CLAUDE.md
│   └── terraform/
├── ci/
│   └── pipelines/
└── artifacts/
    ├── runbooks/
    │   ├── rotate-database-credentials.md
    │   └── rollback-deployment.md
    └── postmortems/
```

### Root CLAUDE.md (excerpt)

```markdown
# DevOps Automation Platform

Agents that propose and (with approval) execute infrastructure changes,
deployments, and incident remediation.

## Hard rules (enforced by hooks, not just this file)
- No prod terraform apply without ALLOW_PROD_DEPLOY=1 (deploy-guard.sh).
- No destructive bash commands (block-dangerous-commands.sh).
- All Notification events go to #ops-alerts (notify-slack.sh).

## Runbooks
artifacts/runbooks/ contains step-by-step procedures. When responding to
an incident, FOLLOW THE RUNBOOK if one exists — don't improvise a novel
procedure for a known scenario. If no runbook exists, after resolving,
write one.

## Postmortems
Every SEV1/SEV2 incident gets a blameless postmortem in
artifacts/postmortems/ within 48 hours (template in
ARTIFACTS_MASTERCLASS.md §6).
```

### Skills, commands, agents, hooks

| Component | Used |
|---|---|
| Skills | `devops-expert`, `aws-expert`, `docker-expert`, `security-expert` |
| Commands | `/deploy`, `/debug`, `/create-hook` |
| Agents | DevOps agent (routine changes), an incident-response agent (paired with the `engineering:incident-response` skill) |
| Hooks | `deploy-guard.sh`, `block-dangerous-commands.sh`, `notify-slack.sh`, `audit-log.sh` |

### Typical workflow

1. Routine infra change → DevOps agent proposes a Terraform diff, runs `/deploy` against staging, `deploy-guard.sh` blocks prod without explicit override.
2. Incident → incident-response agent triages severity, follows the matching runbook in `artifacts/runbooks/`, posts updates via `notify-slack.sh`.
3. Post-incident → postmortem written using the template, action items tracked, runbook updated if gaps found.

---

## 9. Cross-Project Patterns Summary

Across all seven projects, the same shape recurs:

| Layer | Purpose | Where covered |
|---|---|---|
| **CLAUDE.md (root + subdirs)** | Always-loaded context: structure, conventions, hard rules | [CLAUDE_MD_MASTERCLASS.md](CLAUDE_MD_MASTERCLASS.md) |
| **Skills** | Deep, on-demand domain expertise | [SKILLS_MASTERCLASS.md](SKILLS_MASTERCLASS.md) |
| **Commands** | Repeatable, parameterized workflows | [COMMANDS_MASTERCLASS.md](COMMANDS_MASTERCLASS.md) |
| **Agents** | Specialized reviewers/builders for complex or multi-step work | [AGENTS_MASTERCLASS.md](AGENTS_MASTERCLASS.md) |
| **Hooks** | Non-negotiable enforcement (security, formatting, tests) | [HOOKS_MASTERCLASS.md](HOOKS_MASTERCLASS.md) |
| **Memory** | Persisting decisions, episodic history, shared state | [MEMORY_SYSTEMS.md](MEMORY_SYSTEMS.md) |
| **Artifacts** | Durable docs: PRDs, architecture, runbooks, postmortems | [ARTIFACTS_MASTERCLASS.md](ARTIFACTS_MASTERCLASS.md) |
| **Caching** | Cost/latency control as the project scales | [CACHING_MASTERCLASS.md](CACHING_MASTERCLASS.md) |
| **Production patterns** | Reliability, observability, evals, deployment | [PRODUCTION_PATTERNS.md](PRODUCTION_PATTERNS.md) |

**The starting point is always the same regardless of project type:** a clear root CLAUDE.md describing structure and hard rules, then layer in skills/commands/agents/hooks only as repeated needs emerge — don't pre-build all of `.claude/` before you have a project to apply it to.

---

## 10. Exercises

1. **Pick your closest project type** from the seven above. Create the `.claude/` skeleton (skills, commands, hooks directories) even if empty, and write a root CLAUDE.md adapted from the relevant excerpt.

2. **Trace a feature end-to-end.** For the MERN app (Section 2), write out every file Claude would touch and every hook that would fire for "add a 'forgot password' flow" — from `/create-feature` through `/create-pr`.

3. **Design the agent registry** for the AI Agent Platform (Section 5): write the TypeScript interface for registering a new agent type (name, system prompt path, tools, constraints) and how the orchestrator selects an agent for a given task.

4. **RAG cost estimate.** For the RAG app (Section 6), estimate the embedding cost for an initial corpus of 10,000 documents (~1,000 tokens each) and the ongoing cost for 50 document updates/day, using the caching pattern from CACHING_MASTERCLASS.md §6.

5. **Runbook gap analysis.** For the DevOps platform (Section 8), list 5 incident types your team has faced and check off which already have a runbook in `artifacts/runbooks/` vs. need one written.

---

[← Production Patterns](PRODUCTION_PATTERNS.md) · [Index](README.md)

# Connectors Masterclass

[← Artifacts Masterclass](ARTIFACTS_MASTERCLASS.md) · [Index](README.md) · [Next: Production Patterns →](PRODUCTION_PATTERNS.md)

> "Connector," "MCP server," "tool," and "agent" are often used interchangeably — and that confusion causes real architecture mistakes. This document draws sharp lines between them and gives practical guidance on which to build for a given integration need.

---

## Table of Contents

1. [Definitions](#1-definitions)
2. [Connectors vs MCP](#2-connectors-vs-mcp)
3. [Connectors vs APIs](#3-connectors-vs-apis)
4. [Connectors vs Tools](#4-connectors-vs-tools)
5. [Connectors vs Agents](#5-connectors-vs-agents)
6. [Decision Framework](#6-decision-framework)
7. [Practical Examples](#7-practical-examples)
8. [Exercises](#8-exercises)

---

## 1. Definitions

| Term | Definition |
|---|---|
| **API** | A service's programmatic interface — the raw thing you'd call with `curl`/`fetch`. Exists independent of any AI. |
| **Tool** | A single, named, schema-defined capability exposed to the model in *one* conversation/agent (`{name, description, input_schema}` + an executor function). |
| **Connector** | A pre-built, managed integration to a third-party product (Slack, GitHub, Notion, Google Drive) that a Claude product (claude.ai, Cowork, Claude Desktop) can use — typically packaged as one or more MCP servers plus auth/connection management, surfaced to the user as "connect your X." |
| **MCP Server** | A standalone process implementing the Model Context Protocol — exposes tools/resources/prompts over a standard transport (stdio/SSE), usable by *any* MCP-compatible client, not just Claude. |
| **Agent** | An LLM + tools + loop, working toward a goal across multiple turns. |

```mermaid
flowchart TB
    API["3rd-party API<br/>(e.g., Slack Web API)"]
    MCP["MCP Server<br/>wraps the API as tools/resources<br/>via standard protocol"]
    CONNECTOR["Connector<br/>= MCP server + auth flow + UI<br/>packaged for end users"]
    TOOL["Tool<br/>one capability,<br/>defined in your agent's code"]
    AGENT["Agent<br/>uses tools/connectors<br/>to accomplish goals"]

    API --> MCP --> CONNECTOR --> AGENT
    API --> TOOL --> AGENT
```

---

## 2. Connectors vs MCP

**MCP is the protocol; a connector is a product.** An MCP server is the *implementation* — code that speaks MCP over stdio or HTTP/SSE. A connector is what a *user* sees: "Connect your Google Drive" — which, under the hood, is backed by an MCP server (often Anthropic-hosted or third-party-hosted) plus an OAuth flow, credential storage, and a UI for managing the connection.

| | MCP Server | Connector |
|---|---|---|
| **What it is** | Code implementing the protocol | A managed, user-facing integration |
| **Who builds it** | Developers (you can write your own) | Often Anthropic or the third party (Slack, Notion, etc.), but custom MCP servers can become "connectors" in Cowork/Claude Desktop by being registered |
| **Auth** | Up to the implementation — could be none, API key, OAuth | Typically OAuth, with credential storage handled by the platform |
| **Distribution** | A repo/package you run yourself | Discoverable via a registry/marketplace, one-click connect |
| **Example** | `npx @modelcontextprotocol/server-filesystem /path` | "Slack" connector in Cowork — click Connect, authorize, done |

**In short:** every connector is (or wraps) an MCP server, but not every MCP server is packaged as a connector. You might write an MCP server for an internal tool that only your team uses directly — that's a perfectly valid MCP server that will never be a "connector" in a marketplace sense.

---

## 3. Connectors vs APIs

A connector **is built on top of** an API but adds:

1. **Schema translation** — the API's REST/GraphQL shape becomes MCP tool schemas the model can call directly.
2. **Authentication management** — OAuth tokens, refresh, scoping — handled once, reused across conversations.
3. **Semantic framing** — tool *descriptions* tell the model *when* and *why* to call something, which raw API docs don't do.
4. **Safety boundaries** — a connector might expose only a safe subset of an API (e.g., read-only Gmail search, not "delete all emails").

```mermaid
flowchart LR
    subgraph RawAPI["Raw API"]
        EP1["POST /messages.list"]
        EP2["POST /messages.send"]
        EP3["POST /channels.archive"]
    end
    subgraph Connector["Slack Connector"]
        T1["search_messages tool<br/>(wraps messages.list)"]
        T2["send_message tool<br/>(wraps messages.send,<br/>requires explicit confirmation)"]
        NOTE["channels.archive — NOT exposed<br/>(too destructive for default connector)"]
    end
    EP1 --> T1
    EP2 --> T2
```

You'd reach for the **raw API** when building a traditional application; you'd reach for a **connector** when you want Claude itself to autonomously decide when and how to use that integration as part of a conversation or agent task.

---

## 4. Connectors vs Tools

A **tool** is scoped to one agent's code and one conversation/session — it's defined inline (`{name, description, input_schema}` + executor) wherever you're calling the Anthropic API. A **connector** is scoped to a *platform* — once connected, it's available across conversations/sessions/products without redefinition.

| | Tool (in your agent code) | Connector (platform-level) |
|---|---|---|
| **Defined where** | In your application's source code | Registered with the platform (Cowork, Claude Desktop, claude.ai) |
| **Lifetime** | One process/session | Persists across sessions until disconnected |
| **Reuse** | Copy-paste between projects | Connect once, available everywhere that supports it |
| **Auth** | You manage it (env vars, secrets) | Platform manages it (OAuth flow, secure storage) |
| **Granularity** | As fine as you want — one tool per action | Usually a bundle of related tools (a whole "Slack" surface) |

A connector, once connected, effectively **adds a set of tools** to whatever agent/conversation needs them — so "connector" and "tool" aren't opposites; a connector is a *managed, reusable group of tools*.

---

## 5. Connectors vs Agents

This is the most common confusion. **A connector gives an agent capabilities; it doesn't have goals of its own.**

| | Connector | Agent |
|---|---|---|
| **Has a goal?** | No — purely reactive, executes what it's asked | Yes — pursues a task across multiple steps |
| **Has memory/state?** | Typically stateless per-call (auth tokens aside) | Often has memory (see [MEMORY_SYSTEMS.md](MEMORY_SYSTEMS.md)) |
| **Makes decisions?** | No — the calling agent/model decides what to call and when | Yes — decides which tools/connectors to use and when |
| **Analogy** | A phone line to a service | The person making the calls |

A common mistake: trying to make a "Slack connector" that *also* decides when to post updates, summarize threads, etc. That decision-making belongs in an **agent** that *uses* the Slack connector's tools (`post_message`, `search_threads`) — keep the connector "dumb" (faithful API wrapper) and put intelligence in the agent/orchestration layer.

---

## 6. Decision Framework

```mermaid
flowchart TD
    Q1{Does this integration need\nto work across many\nconversations/products?} -->|Yes| Q2{Does a connector for\nthis service already exist?}
    Q1 -->|No, just this one app| TOOL[Write a tool in your agent code]
    Q2 -->|Yes| USE[Use the existing connector]
    Q2 -->|No| Q3{Is the underlying capability\nuseful to others / multiple clients?}
    Q3 -->|Yes| MCP[Build an MCP server —\ncan become a connector later]
    Q3 -->|No, internal only| TOOL
```

---

## 7. Practical Examples

| Scenario | Right layer | Why |
|---|---|---|
| "Let Claude check our internal feature-flag service" (used only by your CLI agent) | **Tool** in agent code | Single use site, simple wrapper, no need for OAuth/multi-product reuse |
| "Let users connect their GitHub so Claude can read issues across any conversation" | **Connector** (built on a GitHub MCP server) | Cross-session, needs OAuth, broadly useful |
| "We want our internal Postgres queryable by Claude Code across all our repos" | **MCP server** (possibly not a public connector — internal registration) | Reusable across projects/teams, but not for external users |
| "An agent that monitors Slack and files Jira tickets for bugs mentioned" | **Agent** using Slack connector + Jira connector (or MCP servers) for tools, with its own loop/memory/triggers | This is the decision-making layer — connectors alone can't "monitor" or "decide" |

---

## 8. Exercises

1. **Classify these correctly:** (a) a Python function that calls your company's internal pricing API, (b) the "Notion" integration in Cowork, (c) a script that loops calling Claude to triage support tickets, (d) an `npx` package implementing MCP for PostgreSQL. For each, label it Tool / Connector / MCP Server / Agent and justify.

2. **Design a connector boundary.** For a hypothetical "Linear" connector, list 5 API operations you'd expose as tools and 2 you'd deliberately leave out (and why) — referencing the safety-boundary point in Section 3.

3. **Tool vs MCP server decision.** You need to give an agent the ability to query your company's internal analytics database. Walk through the decision framework (Section 6) — what additional information would change your answer between "tool" and "MCP server"?

4. **Trace a request.** For "Claude searches my connected Gmail for invoices from last month," diagram the full path from user request → connector → MCP server → underlying Gmail API → back to Claude, labeling where auth happens.

---

[← Artifacts Masterclass](ARTIFACTS_MASTERCLASS.md) · [Index](README.md) · [Next: Production Patterns →](PRODUCTION_PATTERNS.md)

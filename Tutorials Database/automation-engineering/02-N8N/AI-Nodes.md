# n8n — AI Nodes & Agent Workflows

## Overview

n8n has first-class support for AI workflows. It ships with nodes for OpenAI, Anthropic Claude, Google Gemini, and LangChain-compatible primitives (memory, vector stores, tools). These can be combined to build everything from simple "send text to LLM, get response" flows to complex multi-agent systems.

```
┌────────────────────────────────────────────────────────────┐
│               n8n AI Node Categories                         │
│                                                              │
│  ┌──────────────────┐   ┌──────────────────────────────┐  │
│  │   LLM Nodes      │   │        Agent Nodes            │  │
│  │                  │   │                               │  │
│  │  • OpenAI        │   │  • AI Agent (LangChain)       │  │
│  │  • Anthropic     │   │  • Chat Memory                │  │
│  │  • Gemini        │   │  • Tools (custom functions)   │  │
│  │  • Ollama        │   │  • Vector Store               │  │
│  │  • Azure OpenAI  │   │  • Embeddings                 │  │
│  └──────────────────┘   └──────────────────────────────┘  │
│                                                              │
│  ┌──────────────────────────────────────────────────────┐  │
│  │                  Chain Nodes                          │  │
│  │                                                       │  │
│  │  • Basic LLM Chain   • Summarization Chain           │  │
│  │  • Question & Answer Chain (RAG)                     │  │
│  │  • Conversation Chain                                │  │
│  └──────────────────────────────────────────────────────┘  │
└────────────────────────────────────────────────────────────┘
```

---

## 1. Basic LLM Calls

### OpenAI Chat Model

```
OpenAI Chat Model Node:
  Credential: "OpenAI API Key"
  Model: gpt-4o
  Messages:
    System: "You are a helpful assistant."
    User: "{{ $json.userMessage }}"
  Options:
    Temperature: 0.7
    Max Tokens: 1000
```

Output:
```json
{
  "response": { "text": "Here is my response..." },
  "tokenUsage": { "prompt": 45, "completion": 120, "total": 165 }
}
```

### Anthropic Claude

```
Anthropic Chat Model Node:
  Credential: "Anthropic API Key"
  Model: claude-opus-4-5
  Messages:
    System: "You are an expert data analyst."
    User: "{{ $json.prompt }}"
  Options:
    Max Tokens: 2048
    Temperature: 0.3
```

### Structured Output (JSON mode)

Get the LLM to return structured JSON:

```javascript
// In the system prompt:
"You must respond with valid JSON only. No other text.
Format:
{
  \"sentiment\": \"positive\" | \"negative\" | \"neutral\",
  \"confidence\": 0.0-1.0,
  \"summary\": \"one sentence\",
  \"topics\": [\"topic1\", \"topic2\"]
}"

// Then parse in Code node:
const text = $input.first().json.response.text;
const parsed = JSON.parse(text);
return [{ json: parsed }];
```

---

## 2. AI Agent Node

The AI Agent node is n8n's most powerful AI primitive. An agent can:
- Think step by step (chain of thought)
- Use tools (call functions, search the web, query a database)
- Remember conversation history
- Loop until it has an answer

```
┌─────────────────────────────────────────────────────────┐
│                     AI Agent Node                         │
│                                                           │
│  System Prompt                                           │
│  ┌────────────────────────────────────────────────────┐ │
│  │ You are a helpful customer support agent. You have  │ │
│  │ access to tools to look up orders and accounts.     │ │
│  └────────────────────────────────────────────────────┘ │
│                                                           │
│  LLM Model: [OpenAI / Anthropic / etc.]                  │
│                                                           │
│  Memory: [Window Buffer Memory / Postgres Memory]        │
│                                                           │
│  Tools:                                                  │
│    • [HTTP Request Tool] → look up order status         │
│    • [Calculator] → compute totals                      │
│    • [Custom Function Tool] → search knowledge base     │
└─────────────────────────────────────────────────────────┘
```

### Agent with Tools (Code)

```javascript
// A "tool" in the AI Agent context is just a subworkflow
// The agent decides WHEN to call the tool and with what parameters

// Example tool: "get_order_status"
// Input: { orderId: "ORD-123" }
// Output: { status: "shipped", trackingNumber: "1Z999..." }
```

---

## 3. Example: Customer Support Agent

A support agent that receives tickets, classifies them, and responds.

```
Webhook (new ticket) → AI Agent → Route by intent
                                    │
                    ┌───────────────┼───────────────┐
                    ▼               ▼               ▼
               "billing"      "technical"     "general"
                    │               │               │
               Lookup         Search KB        Direct
               Invoice         Docs             Answer
```

**System Prompt:**
```
You are a customer support agent for Acme Corp. Be friendly, concise, and helpful.

You have access to these tools:
- search_knowledge_base: Search our help docs for relevant articles
- get_order_status: Look up an order by ID
- create_support_ticket: Escalate to a human agent

Guidelines:
- Always greet the customer by name if available
- If you can't resolve the issue with available tools, escalate via create_support_ticket
- Responses should be under 200 words
- Do not promise refunds — escalate all refund requests
```

**Workflow structure:**
```
Webhook Trigger
    │
    ▼
Set Node: format input
  message: "{{ $json.body.message }}"
  customerName: "{{ $json.body.name }}"
  customerId: "{{ $json.body.customerId }}"
    │
    ▼
AI Agent
  Model: claude-opus-4-5 (or gpt-4o)
  System: [support agent prompt above]
  User Message: "Customer {{ $json.customerName }} says: {{ $json.message }}"
  Tools:
    - Search KB Tool (HTTP Request to your vector search)
    - Get Order Tool (HTTP Request to your order DB)
    - Escalate Tool (creates ticket in Zendesk/Linear)
    │
    ▼
Respond to Webhook
  Body: { "response": "{{ $json.output }}" }
```

---

## 4. Example: Sales Agent

An outbound sales agent that qualifies leads and drafts personalized emails.

```
New Lead (from form/CRM webhook)
    │
    ▼
HTTP Request: enrich lead (Clearbit / Apollo)
    │
    ▼
AI Agent (Sales Qualifier)
  Prompt: "Analyze this lead and score them 1-10.
           Output JSON: { score, reasoning, recommended_action,
           personalized_email_subject, personalized_email_body }"
  Tools:
    - search_crm: Check if company already a customer
    - get_company_news: Recent news about company
    │
    ▼
IF: score >= 7
    │
    ▼
Send personalized email via Gmail/Outlook
    │
    ▼
Update CRM with score and notes
```

**Prompt details:**
```
You are an expert B2B sales qualifier.
Given a lead's company and job title, score their fit for our product:
[product description]

Scoring criteria:
- Company size 50-500: +3 points
- Title: CTO/VP Eng/Director Eng: +3 points
- In tech/SaaS industry: +2 points
- Has shown buying signals: +2 points

Always output valid JSON.
```

---

## 5. Example: Research Agent

A research agent that gathers information about a topic from multiple sources.

```
Input: { topic: "AI trends in healthcare 2024" }
    │
    ▼
AI Agent (Researcher)
  Model: gpt-4o (high context window)
  System: "You are a research analyst. Use your tools to gather
           information, then synthesize a comprehensive report."
  Tools:
    - web_search: DuckDuckGo/Brave Search API
    - fetch_url: Read full article content
    - save_finding: Store a research note
    │
    ▼
The agent will:
  1. Search for the topic
  2. Identify 5-10 relevant URLs
  3. Fetch and read each article
  4. Synthesize findings
  5. Return a structured report
    │
    ▼
Send report to Notion / Google Docs
```

---

## 6. Example: Content Generation Agent

An agent that generates and schedules social media content.

```
Schedule Trigger (Monday 9am)
    │
    ▼
HTTP Request: get this week's blog posts from CMS
    │
    ▼
Split Out: one item per blog post
    │
    ▼
AI Chain (per post): generate social content
  System: "You are a social media expert. Given a blog post, create:
           1. Twitter/X thread (5 tweets)
           2. LinkedIn post
           3. Instagram caption
           All optimized for engagement."
    │
    ▼
Set Node: structure output
    │
    ▼
Buffer/Aggregate all social posts
    │
    ▼
HTTP Request: schedule via Buffer / Hootsuite API
    │
    ▼
Slack notification: "Content scheduled for the week"
```

---

## 7. Example: Meeting Summarizer

Summarizes meeting transcripts and extracts action items.

```
Trigger: new file in Google Drive (meeting recording folder)
    │
    ▼
Download file (audio)
    │
    ▼
OpenAI Whisper: transcribe audio to text
    │
    ▼
AI Chain (Summarizer)
  Model: gpt-4o
  Prompt: "Summarize this meeting transcript.
           Extract: summary (3 bullets), action items (owner + deadline),
           decisions made, next meeting date if mentioned.
           Output as JSON."
    │
    ▼
Parse JSON output
    │
    ▼
┌──────────────────────┐
│  Parallel outputs:   │
│  • Create Notion doc │
│  • Post to Slack     │
│  • Update Jira tasks │
│    (one per action)  │
└──────────────────────┘
```

---

## 8. Memory Nodes

Memory allows agents to remember conversation history within a session or across sessions.

### Window Buffer Memory
Remembers the last N messages:
```
Memory Node:
  Type: Window Buffer Memory
  Window Size: 10  (last 10 message pairs)
  Session ID: {{ $json.sessionId }}  (unique per conversation)
```

### Postgres / Redis Memory
For persistence across server restarts:
```
Memory Node:
  Type: Postgres Chat Memory
  Credential: "Production Postgres"
  Table Name: chat_memory
  Session ID: {{ $json.userId }}
```

---

## 9. Vector Store / RAG Pattern

Retrieval-Augmented Generation: let the AI answer questions based on your own documents.

```
┌── Index Phase (one time) ──────────────────────────────┐
│                                                          │
│  Your Documents → Split by paragraph                    │
│                → Embed with OpenAI Embeddings           │
│                → Store in Pinecone / Supabase / Qdrant  │
└──────────────────────────────────────────────────────────┘

┌── Query Phase (every request) ─────────────────────────┐
│                                                          │
│  User Question → Embed question                         │
│               → Search vector store (find similar docs) │
│               → Include top 5 chunks in prompt         │
│               → LLM answers based on chunks            │
└──────────────────────────────────────────────────────────┘
```

**n8n nodes involved:**
- **Embeddings OpenAI** — converts text to vectors
- **Vector Store (Pinecone)** / **Supabase Vector Store** — stores/queries vectors
- **Question and Answer Chain** — combines retrieval + LLM in one node

---

## 10. Multi-Agent Systems

For complex tasks, use multiple specialized agents that hand off to each other:

```
Orchestrator Agent
  "Analyze this customer complaint and determine which
   specialized agent should handle it."
        │
        ▼
   Switch by agent_type
   ┌────────┬──────────────┬─────────────┐
   ▼        ▼              ▼             ▼
Billing  Technical    Retention    Escalation
Agent    Agent        Agent        Agent
```

**Orchestrator prompt:**
```
You are a routing agent. Analyze the input and output JSON:
{
  "agent_type": "billing" | "technical" | "retention" | "escalation",
  "reason": "why you chose this agent",
  "priority": "high" | "medium" | "low",
  "context_for_agent": "key information the specialist needs"
}
```

---

## Common Mistakes

**Mistake 1: Not setting a max_tokens limit**
Without a limit, expensive models can generate very long responses. Always set `Max Tokens` for production.

**Mistake 2: Putting API keys in prompts**
Never include credentials in system prompts. Use environment variables or credentials.

**Mistake 3: Trusting LLM JSON output without validation**
LLMs sometimes return malformed JSON. Always wrap JSON.parse() in try/catch.

**Mistake 4: Not including session IDs for multi-turn conversations**
Without a consistent session ID, the memory node can't link messages to a conversation.

**Mistake 5: Using expensive models for simple classification**
GPT-3.5-turbo or Claude Haiku is 10-100× cheaper than GPT-4o/Opus for simple tasks like "classify this as positive/negative."

---

## Best Practices

1. **Use the right model for the task** — cheap fast models for classification, expensive models for synthesis.
2. **Validate JSON output** — use a Code node to parse and validate before using LLM output.
3. **Set temperature appropriately** — 0.0-0.3 for factual/extraction tasks, 0.7-1.0 for creative content.
4. **Log token usage** — track costs by logging `tokenUsage` to a spreadsheet or database.
5. **Test prompts with real data** — edge cases often reveal prompt weaknesses.
6. **Use system prompts for personality/constraints** — user messages for actual content.

---

## Further Reading

- [n8n Docs: AI nodes](https://docs.n8n.io/advanced-ai/)
- [n8n Docs: AI Agent](https://docs.n8n.io/integrations/builtin/cluster-nodes/root-nodes/n8n-nodes-langchain.agent/)
- [LangChain concepts](https://js.langchain.com/docs/concepts/)
- [OpenAI API docs](https://platform.openai.com/docs/)
- [Anthropic API docs](https://docs.anthropic.com/)

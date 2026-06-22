# AI Customer Support Agent

## Overview

This project builds a production-grade AI customer support system that integrates with Zendesk as the ticketing layer. When a new ticket arrives, the agent classifies its intent and urgency, queries a Pinecone vector database containing your product knowledge base for relevant answers, decides whether to auto-respond or escalate to a human, sends personalized responses via Zendesk, and posts escalations to a Slack channel for immediate human attention. A follow-up workflow checks unanswered tickets after 4 hours.

This is the most complex project so far because it combines real-time ticket processing, semantic search via embeddings, conditional escalation logic, and multi-system integration. You will implement the RAG (Retrieval-Augmented Generation) pattern, which is the foundation of most production AI customer support systems.

**Estimated build time:** 12–16 hours  
**Difficulty:** Advanced  
**Tools:** n8n, OpenAI (GPT-4o + text-embedding-3-small), Pinecone, Zendesk, Slack

---

## Requirements

### Accounts and Credentials
- Zendesk account (Support Team plan or higher for API access)
- Pinecone account (free tier: 1 index, 100k vectors)
- OpenAI API key (embeddings + chat completions)
- Slack bot token
- n8n instance

### Knowledge Base Preparation
Before the agent can answer questions, you must populate the Pinecone index with your product knowledge. This is a one-time setup (plus ongoing updates as your docs change).

**Knowledge base sources to index:**
- Help center articles (from Zendesk Help Center, Intercom, Confluence)
- Product FAQ documents
- API/technical documentation
- Policy documents (refund policy, SLA, terms)

### Zendesk API Scopes Required
- `tickets:read` + `tickets:write`
- `users:read`
- `organizations:read`

---

## Architecture Diagram

```
┌─────────────────────────────────────────────────────────────────────┐
│                    Knowledge Base Ingestion                         │
│    (One-time setup + periodic refresh)                             │
│                                                                     │
│    Help Docs → Chunk Text → Embed with OpenAI → Store in Pinecone │
└─────────────────────────────────────────────────────────────────────┘
                              │
                              │ Pre-populated vector index
                              ▼
┌─────────────────────────────────────────────────────────────────────┐
│                    Real-Time Support Pipeline                       │
│                                                                     │
│  Zendesk Ticket                                                     │
│  (New/Updated)                                                     │
│       │                                                             │
│       ▼                                                             │
│  ┌─────────────────────────────────────────────────────────────┐   │
│  │              Classification & Triage                        │   │
│  │   Intent: billing / technical / account / general           │   │
│  │   Urgency: critical / high / medium / low                  │   │
│  │   Complexity: simple / complex (needs human judgment)      │   │
│  └─────────────────────────────────────────────────────────────┘   │
│                       │              │                              │
│               [Simple]│              │[Complex/Critical]            │
│                       ▼              ▼                              │
│             ┌──────────────┐  ┌────────────────────┐              │
│             │ RAG Pipeline  │  │ Escalation Path    │              │
│             │              │  │                    │              │
│             │ 1. Embed Q   │  │ 1. Assign tier     │              │
│             │ 2. Search KB │  │ 2. Notify Slack    │              │
│             │ 3. Generate  │  │ 3. Add internal    │              │
│             │    Answer    │  │    ticket note     │              │
│             │ 4. Validate  │  │ 4. Set priority    │              │
│             └──────────────┘  └────────────────────┘              │
│                       │                                            │
│                       ▼                                            │
│             ┌──────────────────────────────────────────┐          │
│             │        Zendesk: Post Response             │          │
│             │  Auto-reply OR Escalation acknowledgment  │          │
│             └──────────────────────────────────────────┘          │
└─────────────────────────────────────────────────────────────────────┘
```

---

## Workflow Diagram

### Workflow 1 — Knowledge Base Ingestion (One-Time Setup)

```
[Manual Trigger / HTTP Trigger for re-indexing]
   │
   ▼
[Read Knowledge Base Documents]
   │  Source: Zendesk Help Center API, uploaded files, or URL list
   │
   ▼
[Function: Chunk Documents]
   │  Split into 400-token chunks with 50-token overlap
   │  Include metadata: source URL, title, section, last_updated
   │
   ▼
[OpenAI: Generate Embeddings]
   │  Model: text-embedding-3-small (1536 dimensions)
   │  Batch: 100 texts per API call
   │
   ▼
[Pinecone: Upsert Vectors]
   │  Index: customer-support-kb
   │  Namespace: by product area (billing, technical, account)
   │
   ▼
[Log: Indexing complete — X vectors stored]
```

### Workflow 2 — Ticket Processing (Real-Time)

```
[Zendesk Trigger: New Ticket Created]
   │
   ▼
[Function: Extract Ticket Data]
   │  ticket_id, subject, description, channel (email/chat/web)
   │  requester name, email, organization
   │  created_at, priority, tags
   │
   ▼
[OpenAI: Classify Ticket]
   │  System: "Classify support tickets. Return JSON only."
   │  Extract: intent, urgency, complexity, suggested_priority
   │           key_entities, language, sentiment
   │
   ▼
[Function: Parse Classification]
   │
   ▼
[IF: Should Auto-Respond?]
   │  Criteria:
   │  - Complexity = "simple"
   │  - Urgency != "critical"
   │  - Not in always-escalate categories (legal, billing disputes)
   │
   ├── YES (Auto-respond path) ↓
   │
   │   [OpenAI: Generate Query Embedding]
   │   │  Embed the ticket subject + description
   │   │
   │   ▼
   │   [Pinecone: Semantic Search]
   │   │  topK: 5, namespace: based on intent
   │   │
   │   ▼
   │   [Function: Format Retrieved Context]
   │   │  Combine top-K chunks into context block
   │   │
   │   ▼
   │   [OpenAI: Generate Response]
   │   │  System: Support agent persona
   │   │  Context: retrieved KB chunks
   │   │  Instruction: cite sources, be specific
   │   │
   │   ▼
   │   [Function: Validate Response Quality]
   │   │  Check: does response address the question?
   │   │  Check: no hallucinated product features?
   │   │  Confidence score from OpenAI
   │   │
   │   ▼
   │   [IF: Confidence >= 0.75?]
   │   ├── YES → [Zendesk: Post Public Reply]
   │   │              [Zendesk: Set Status = Pending]
   │   └── NO  → [Escalate] (same as escalation path)
   │
   └── NO (Escalation path) ↓
       │
       [Function: Build Escalation Context]
       │  Summarize ticket + classification for human agent
       │
       ▼
       [Zendesk: Add Internal Note]
       │  Classification, recommended priority, knowledge gaps
       │
       ▼
       [Zendesk: Assign to Queue / Agent]
       │  Based on intent: billing→billing team, technical→tier-2
       │
       ▼
       [Zendesk: Post Acknowledgment Reply]
       │  Public reply: "We've received your ticket and a specialist
       │   will respond within [SLA time]."
       │
       ▼
       [Slack: Notify Support Channel]
          Urgent tickets → #support-urgent
          Normal tickets → #support-queue
```

### Workflow 3 — Follow-Up on Unanswered Tickets

```
[Schedule: Every 2 Hours]
   │
   ▼
[Zendesk: Search Tickets]
   │  Status: open, created > 4 hours ago, no public reply yet
   │
   ▼
[IF: Any tickets found?]
   └── YES ↓
[Slack: Post Unanswered Ticket Summary to #support-leads]
   │  List of ticket IDs, subjects, wait times, priorities
```

---

## Step-by-Step Implementation

### Step 1: Set Up Pinecone Index

1. Create a Pinecone account at [pinecone.io](https://pinecone.io).
2. Create an index:
   - **Name:** `customer-support-kb`
   - **Dimensions:** 1536 (matches `text-embedding-3-small`)
   - **Metric:** cosine
   - **Cloud:** AWS us-east-1 (free tier region)
3. Copy the API key and index host URL.
4. Add n8n credentials: HTTP Header Auth with `Api-Key: YOUR_PINECONE_KEY`.

### Step 2: Build the Knowledge Base Ingestion Workflow

#### Chunking Function

```javascript
function chunkText(text, chunkSize = 400, overlap = 50) {
  const words = text.split(/\s+/);
  const chunks = [];
  
  for (let i = 0; i < words.length; i += (chunkSize - overlap)) {
    const chunk = words.slice(i, i + chunkSize).join(' ');
    if (chunk.trim().length > 50) { // Skip very short chunks
      chunks.push(chunk);
    }
  }
  return chunks;
}

const documents = $input.all().map(item => item.json);
const allChunks = [];

for (const doc of documents) {
  const chunks = chunkText(doc.content, 400, 50);
  chunks.forEach((chunk, index) => {
    allChunks.push({
      id: `${doc.id}_chunk_${index}`,
      text: chunk,
      metadata: {
        source_url: doc.url,
        title: doc.title,
        section: doc.section || 'general',
        doc_id: doc.id,
        chunk_index: index,
        last_updated: doc.updated_at,
      }
    });
  });
}

return allChunks.map(chunk => ({ json: chunk }));
```

#### Batch Embedding (OpenAI)

OpenAI's embedding API accepts up to 2048 texts per batch:

```javascript
// Group chunks into batches of 100
const chunks = $input.all().map(item => item.json);
const batches = [];
for (let i = 0; i < chunks.length; i += 100) {
  batches.push(chunks.slice(i, i + 100));
}

// For each batch, the HTTP Request node POSTs to:
// POST https://api.openai.com/v1/embeddings
// { "model": "text-embedding-3-small", "input": ["text1", "text2", ...] }

return batches.map(batch => ({
  json: {
    model: 'text-embedding-3-small',
    input: batch.map(c => c.text),
    batchMetadata: batch.map(c => ({ id: c.id, metadata: c.metadata }))
  }
}));
```

#### Upsert to Pinecone

```javascript
const embeddingResponse = $input.item.json;
const embeddings = embeddingResponse.data; // Array of { object, embedding, index }
const metadata = $input.item.json.batchMetadata;

const vectors = embeddings.map((item, i) => ({
  id: metadata[i].id,
  values: item.embedding,
  metadata: metadata[i].metadata,
}));

// POST to Pinecone upsert endpoint
return {
  json: {
    vectors,
    namespace: 'general' // or based on document category
  }
};
```

### Step 3: Build the Ticket Processing Workflow

#### Classification Prompt

```javascript
const ticket = $input.item.json;

const systemPrompt = `You are a customer support ticket classifier. Analyze tickets and return structured data. Always respond with valid JSON only.`;

const userPrompt = `Classify this support ticket:

Subject: ${ticket.subject}
Description: ${ticket.description}
Channel: ${ticket.channel || 'email'}
Customer: ${ticket.requester_name} (${ticket.requester_email})

Return this JSON:
{
  "intent": "billing|technical|account|feature_request|bug_report|general",
  "urgency": "critical|high|medium|low",
  "complexity": "simple|complex",
  "sentiment": "frustrated|neutral|positive",
  "language": "en|es|fr|de|etc",
  "key_entities": ["product feature", "error code", etc],
  "suggested_priority": "urgent|high|normal|low",
  "should_auto_respond": true|false,
  "escalation_reason": "null or reason if escalating"
}`;

return {
  json: {
    ...ticket,
    classificationPrompt: { system: systemPrompt, user: userPrompt }
  }
};
```

#### RAG Response Generation

```javascript
const ticket = $('Parse Classification').first().json;
const searchResults = $input.all().map(item => item.json);

// Format retrieved context
const context = searchResults
  .filter(r => r.score > 0.7) // Only high-confidence matches
  .map((r, i) => `[${i+1}] From: ${r.metadata.title}\n${r.metadata.text || ''}`)
  .join('\n\n---\n\n');

const hasRelevantContext = context.length > 100;

const systemPrompt = `You are a helpful, knowledgeable customer support agent for [Your Company]. 
Your responses should be:
- Specific and actionable
- Friendly but professional
- Concise (3-5 sentences for simple questions, more for complex ones)
- Based ONLY on the provided knowledge base context
- If context doesn't contain the answer, acknowledge the limitation honestly

${hasRelevantContext ? 'Use the provided context to answer accurately.' : 'No relevant documentation was found — acknowledge you need to escalate.'}`;

const userPrompt = `Customer ticket:
Subject: ${ticket.subject}
Message: ${ticket.description}
Customer name: ${ticket.requester_name}

${hasRelevantContext ? `Relevant knowledge base articles:\n${context}` : ''}

Write a helpful reply. Address the customer by name. If you recommend steps, use a numbered list.`;

return {
  json: {
    ...ticket,
    ragContext: context,
    hasRelevantContext,
    responsePrompt: { system: systemPrompt, user: userPrompt }
  }
};
```

#### Response Quality Validation

```javascript
const generatedResponse = $input.item.json;
const ticket = $('RAG Response Generation').first().json;

// Ask OpenAI to score its own response
const validationPrompt = `Rate this customer support response on a scale of 0.0 to 1.0.

Customer question: ${ticket.description}
Generated response: ${generatedResponse.message?.content}

Scoring criteria:
- Does it directly answer the question? (0.3 weight)
- Is it based on facts (not invented product features)? (0.3 weight)
- Is it complete enough to resolve the issue? (0.2 weight)
- Is the tone appropriate? (0.2 weight)

Return JSON only: {"confidence": 0.0-1.0, "issues": ["issue1", ...] or []}`;

return {
  json: {
    ...generatedResponse,
    ticket,
    validationPrompt,
  }
};
```

#### Post to Zendesk

```javascript
const { ticketId, generatedResponse, confidence } = $input.item.json;

const replyBody = {
  ticket: {
    comment: {
      body: generatedResponse,
      public: true,
      author_id: process.env.ZENDESK_BOT_AGENT_ID,
    },
    status: 'pending',
    tags: ['ai-responded', `confidence-${Math.round(confidence * 10) * 10}pct`],
    custom_fields: [
      { id: process.env.ZENDESK_AI_CONFIDENCE_FIELD_ID, value: confidence.toString() }
    ]
  }
};

// PUT https://your-domain.zendesk.com/api/v2/tickets/{ticketId}.json
return { json: { ticketId, replyBody } };
```

---

## Node Configuration Details

### Pinecone Query Parameters

```javascript
const queryBody = {
  vector: embeddingArray,    // 1536-dimensional embedding
  topK: 5,                   // Return top 5 most similar chunks
  includeMetadata: true,     // Include source URL, title in results
  includeValues: false,      // Don't return the vector values (save bandwidth)
  namespace: ticket.intent,  // Search within the relevant namespace
  filter: {
    // Optional: filter by metadata
    last_updated: { "$gte": "2024-01-01" } // Only recent docs
  }
};
```

### Zendesk API Pagination

When searching for unanswered tickets (Workflow 3):
```
GET /api/v2/search.json?query=type:ticket status:open created<4h
```
Zendesk Search API returns max 100 results. Use `next_page` for pagination.

### Confidence Thresholds

| Confidence Score | Action |
|---|---|
| >= 0.85 | Auto-respond, mark as resolved |
| 0.75–0.84 | Auto-respond, mark as pending (watch for customer reply) |
| 0.60–0.74 | Auto-respond with caveat: "if this doesn't help, reply and a human will assist" |
| < 0.60 | Escalate to human, send acknowledgment only |

---

## Testing Strategy

### Test Ticket Categories

Create test tickets for each intent:

**Billing ticket:**
```
Subject: Double charged on my invoice
Body: I was charged twice on October 15th for the same subscription. 
My account number is #12345. Please refund the duplicate charge.
```
Expected: Intent=billing, Escalate (financial disputes), Slack alert

**Technical ticket:**
```
Subject: API returning 429 error
Body: I keep getting 429 Too Many Requests even though I'm well below the rate limit.
Using Node.js SDK version 3.2.1.
```
Expected: Intent=technical, Auto-respond with rate limit docs

**Simple FAQ:**
```
Subject: How do I reset my password?
Body: I forgot my password and can't log in.
```
Expected: Auto-respond with password reset steps, confidence > 0.85

### RAG Quality Testing

1. Submit a ticket asking something covered in your KB.
2. Verify the Pinecone search returns relevant chunks (log search results).
3. Verify the generated response references the correct documentation.
4. Submit a ticket about something NOT in your KB.
5. Verify the agent escalates rather than hallucinating an answer.

### Load Testing

Create 10 tickets in rapid succession. Verify:
- No race conditions in processing
- All tickets processed (none dropped)
- Zendesk rate limits not exceeded (100 requests/minute)

---

## Deployment

### Zendesk Trigger Configuration

Use Zendesk's built-in "Triggers" (not webhooks — Triggers fire on ticket events):
1. In Zendesk → Admin → Triggers → Add Trigger.
2. Conditions: Ticket is created.
3. Action: Notify by Webhook → your n8n webhook URL.
4. Include ticket ID in the payload.

For the n8n side, use a Webhook trigger node to receive the event, then fetch full ticket details via the Zendesk API.

### Production Checklist

- [ ] Pinecone index populated with KB content (verify vector count)
- [ ] Knowledge base ingestion workflow runs on a schedule for updates
- [ ] Zendesk bot agent account created (for replies)
- [ ] Confidence thresholds calibrated to your ticket types
- [ ] Escalation Slack channels created with correct IDs
- [ ] Always-escalate categories defined (billing disputes, legal, GDPR)
- [ ] Follow-up workflow active and tested
- [ ] Human agents briefed on AI tags for context

---

## Common Issues

### Issue: Pinecone Returns Low-Relevance Results

**Symptom:** Confidence always low, poor auto-response quality.

**Fix:**
1. Check chunk size — 400 tokens is usually right, but your content may need 200 or 600.
2. Check overlap — increase to 100 tokens for dense technical content.
3. Review the embedding model — `text-embedding-3-large` (3072 dims) is more accurate but costs 5x more.
4. Ensure KB content is well-written. Poor quality source docs = poor quality retrieval.

### Issue: AI Responses Include Invented Features

**Symptom:** Agent mentions product features that don't exist.

**Fix:** 
1. Increase the specificity of the system prompt: "Only mention features you find in the provided context. If context doesn't mention it, say you don't have information about that."
2. Lower confidence threshold for auto-response — hallucinated answers tend to score lower.
3. Add a post-generation fact-check: compare specific claims against KB with another embedding search.

### Issue: Zendesk Webhook Timing Out

**Symptom:** Zendesk marks webhook delivery as failed.

**Fix:** Set your n8n Webhook node to **respond immediately** (return 200 before processing). Zendesk times out at 5 seconds. The actual ticket processing happens asynchronously.

### Issue: Non-English Tickets Classified Incorrectly

**Fix:** Add language detection as the first step. If language != 'en', route to a human immediately (or use a translated version of your KB). GPT-4o can handle many languages but your KB may be English-only.

---

## Extensions

### 1. Customer Sentiment Escalation

Track sentiment over time for each customer. If a customer has submitted 3+ frustrated tickets in 30 days, automatically escalate all their future tickets regardless of complexity and flag them for proactive outreach from the customer success team.

### 2. Automated KB Gap Detection

When a ticket is escalated due to no KB match (low confidence), log the ticket topic to a "knowledge gaps" list. Weekly, generate a Slack report of the top 10 topics without KB coverage, prompting your docs team to write new articles.

### 3. Response A/B Testing

For tickets where confidence is borderline (0.7–0.8), randomly route 50% to auto-respond and 50% to human handling. Track resolution rates, CSAT scores, and time-to-resolution to measure AI effectiveness.

### 4. Multi-Language Support

Maintain separate Pinecone namespaces per language. Translate new KB articles automatically using OpenAI's translation capabilities. Route tickets to the namespace matching the detected language.

### 5. Voice Ticket Integration

Add a Twilio Voice integration where customers call a support number, their speech is transcribed (Deepgram or OpenAI Whisper), the transcript is processed through the same RAG pipeline, and a text-to-speech response (ElevenLabs or OpenAI TTS) is played back — creating an AI phone support agent.

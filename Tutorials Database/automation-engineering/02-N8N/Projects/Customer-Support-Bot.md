# Project: Customer Support Bot

## Overview

Build a complete AI-powered customer support system that receives support tickets via webhook, classifies them using AI, searches a knowledge base for answers, auto-responds to common questions, escalates complex issues, and logs everything to a spreadsheet.

**What you'll learn:**
- Webhook setup and authentication
- AI classification and response generation
- Conditional routing with IF/Switch nodes
- Knowledge base search (vector or keyword)
- External integrations (Gmail, Slack, Google Sheets)
- Error handling in production workflows

---

## System Architecture

```
┌──────────────────────────────────────────────────────────────────┐
│                     Customer Support Bot                           │
│                                                                    │
│  Customer                                                          │
│    │ sends ticket via:                                            │
│    │  • Website form → webhook                                    │
│    │  • Email → Gmail trigger                                     │
│    │  • Chat widget → webhook                                     │
│    │                                                              │
│    ▼                                                              │
│  [Webhook Receiver] → [Validate & Normalize]                      │
│                               │                                   │
│                               ▼                                   │
│                    [AI Classifier]                                 │
│                    Determines:                                     │
│                    • Intent (billing/tech/general/cancel)         │
│                    • Urgency (high/medium/low)                    │
│                    • Sentiment (positive/neutral/angry)           │
│                               │                                   │
│             ┌─────────────────┼────────────────────────┐         │
│             ▼                 ▼                         ▼         │
│        [Auto-Answer]    [Human Escalation]      [Knowledge Base]  │
│        (confidence >    (urgent/angry/           Search → Answer  │
│         0.85 & simple)   account issues)                          │
│             │                 │                         │         │
│             └─────────────────┼─────────────────────────┘        │
│                               ▼                                   │
│                    [Send Response Email]                          │
│                    [Log to Google Sheets]                         │
│                    [Update Ticket in CRM]                         │
└──────────────────────────────────────────────────────────────────┘
```

---

## Prerequisites

- n8n running (cloud or self-hosted)
- OpenAI or Anthropic API key
- Gmail credential (OAuth2)
- Slack Bot Token (optional — for escalation alerts)
- Google Sheets credential
- A knowledge base (Google Sheet with Q&A pairs, or a simple list of FAQs)

---

## Step 1: Webhook Trigger

Create a webhook that receives tickets from your website or ticketing system.

**Node: Webhook**
```
HTTP Method: POST
Path: /support/ticket
Authentication: Header Auth
  Header Name: X-Support-Secret
  Header Value: {{ env.SUPPORT_WEBHOOK_SECRET }}
Response Mode: Immediately
Response Code: 200
Response Body: { "status": "received", "ticketId": "{{ $execution.id }}" }
```

**Expected incoming payload:**
```json
{
  "customerEmail": "john@example.com",
  "customerName": "John Doe",
  "subject": "Can't login to my account",
  "message": "I've been trying to login for 2 hours. Password reset emails aren't arriving. I have a meeting in 1 hour and need access urgently!",
  "source": "website_form",
  "accountId": "acc_abc123"
}
```

---

## Step 2: Validate & Normalize Input

**Node: Code (Validate Input)**
```javascript
const input = $input.first().json.body;

// Required fields
const required = ['customerEmail', 'message'];
for (const field of required) {
  if (!input[field]) {
    throw new Error(`Missing required field: ${field}`);
  }
}

// Normalize
const ticket = {
  id: $execution.id,
  receivedAt: new Date().toISOString(),
  customerEmail: input.customerEmail.toLowerCase().trim(),
  customerName: input.customerName || 'Customer',
  subject: (input.subject || 'Support Request').slice(0, 200),
  message: input.message.slice(0, 5000),  // cap length for AI
  source: input.source || 'unknown',
  accountId: input.accountId || null,
  status: 'open'
};

return [{ json: ticket }];
```

---

## Step 3: AI Classifier

**Node: OpenAI Chat Model (or Anthropic)**
```
Model: gpt-4o-mini (fast and cheap for classification)
System Prompt:
  You are a customer support ticket classifier. Analyze the ticket and
  respond with ONLY valid JSON — no other text.

  Output format:
  {
    "intent": "billing" | "technical" | "account_access" | "feature_request" | "complaint" | "general",
    "urgency": "high" | "medium" | "low",
    "sentiment": "angry" | "frustrated" | "neutral" | "positive",
    "summary": "one sentence summary of the issue",
    "autoResolvable": true | false,
    "confidence": 0.0-1.0,
    "suggestedResponse": "a helpful response if autoResolvable is true, else null",
    "escalationReason": "reason if needs human, else null",
    "tags": ["tag1", "tag2"]
  }

  Criteria for autoResolvable=true:
  - Simple factual question answerable with standard info
  - Confidence > 0.8
  - Not angry/urgent
  - Not billing/account/cancellation issues

User Message: |
  Customer: {{ $json.customerName }}
  Email: {{ $json.customerEmail }}
  Subject: {{ $json.subject }}
  Message: {{ $json.message }}
```

**Node: Code (Parse AI Response)**
```javascript
const item = $input.first().json;
let classification;

try {
  // Remove any markdown code blocks if model adds them
  const text = item.response.text.replace(/```json\n?|\n?```/g, '').trim();
  classification = JSON.parse(text);
} catch (e) {
  // Fallback if JSON parsing fails
  classification = {
    intent: 'general',
    urgency: 'medium',
    sentiment: 'neutral',
    autoResolvable: false,
    confidence: 0,
    escalationReason: 'Classification failed — needs human review',
    tags: ['classification-failed']
  };
}

return [{
  json: {
    ...item,  // preserve ticket data from earlier Set node
    classification
  }
}];
```

---

## Step 4: Knowledge Base Search

For the knowledge base, we use a Google Sheet with columns: `question`, `answer`, `tags`, `category`.

**Node: Google Sheets (Read)**
```
Spreadsheet: Support Knowledge Base
Sheet: FAQ
Operation: Read All Rows
```

**Node: Code (Search KB)**
```javascript
const ticket = $items("Parse AI Response")[0].json;
const kbItems = $input.all();

const query = ticket.subject + ' ' + ticket.message;

// Simple keyword relevance scoring
function score(kbItem, query) {
  const queryWords = query.toLowerCase().split(/\s+/);
  const text = (kbItem.question + ' ' + kbItem.answer + ' ' + kbItem.tags).toLowerCase();

  return queryWords.filter(word => word.length > 3 && text.includes(word)).length;
}

const scoredItems = kbItems
  .map(item => ({ ...item.json, relevanceScore: score(item.json, query) }))
  .filter(item => item.relevanceScore > 0)
  .sort((a, b) => b.relevanceScore - a.relevanceScore)
  .slice(0, 3);  // top 3 results

return [{ json: { ticket, kbMatches: scoredItems } }];
```

---

## Step 5: Route Based on Classification

**Node: Switch (Route Ticket)**
```
Route Based On: Expression
{{ $json.classification.urgency === 'high' || $json.classification.sentiment === 'angry' }}
  → Output 1: Escalate Immediately

{{ $json.classification.autoResolvable && $json.classification.confidence > 0.80 }}
  → Output 2: Auto-Respond

{{ $json.kbMatches.length > 0 }}
  → Output 3: KB-Assisted Response

Default → Output 4: Escalate to Human
```

---

## Step 6: Generate Response

### Path A: Auto-Respond (high confidence)

**Node: Set (Build Auto-Response)**
```javascript
// In a Code node
const { ticket, classification } = $input.first().json;

const response = `Hi ${ticket.customerName},

Thank you for reaching out!

${classification.suggestedResponse}

If this doesn't resolve your issue, please reply and we'll have a support agent look into it.

Best regards,
Support Team`;

return [{ json: { ...ticket, responseBody: response, responseType: 'auto' } }];
```

### Path B: KB-Assisted Response

**Node: OpenAI (Generate Response from KB)**
```
System: |
  You are a helpful customer support agent. Use the knowledge base
  articles provided to answer the customer's question. Be friendly,
  concise, and accurate. If the articles don't fully answer the
  question, say so and offer to connect them with a human agent.

User: |
  Customer question: {{ $json.ticket.message }}

  Relevant knowledge base articles:
  {{ $json.kbMatches | json }}

  Write a helpful response addressing their question.
```

### Path C: Escalate to Human

**Node: Set (Build Escalation Data)**
```javascript
const { ticket, classification } = $input.first().json;

return [{
  json: {
    ...ticket,
    responseType: 'escalated',
    escalationReason: classification.escalationReason,
    assignTo: classification.urgency === 'high' ? 'tier2' : 'tier1',
    responseBody: `Hi ${ticket.customerName},

Thank you for contacting us. Your request has been escalated to our support team.

We'll get back to you within ${classification.urgency === 'high' ? '2 hours' : '24 hours'}.

Your ticket reference: ${ticket.id}

Best regards,
Support Team`
  }
}];
```

---

## Step 7: Send Response Email

**Node: Gmail**
```
Operation: Send
To: {{ $json.customerEmail }}
Subject: Re: {{ $json.subject }} [#{{ $json.id }}]
Message: {{ $json.responseBody }}
Reply-To: support@yourcompany.com
```

---

## Step 8: Notify Slack (Escalations Only)

**Node: Slack (if escalated)**
```
Channel: #support-escalations
Message: |
  🚨 *New Escalation* — Ticket #{{ $json.id }}
  *Customer:* {{ $json.customerName }} ({{ $json.customerEmail }})
  *Issue:* {{ $json.classification.summary }}
  *Urgency:* {{ $json.classification.urgency }}
  *Reason:* {{ $json.escalationReason }}
  *Assign to:* {{ $json.assignTo }}
```

---

## Step 9: Log to Google Sheets

**Node: Google Sheets (Append)**
```
Spreadsheet: Support Ticket Log
Sheet: Tickets
Operation: Append
Row Data:
  ticketId: {{ $json.id }}
  receivedAt: {{ $json.receivedAt }}
  customerEmail: {{ $json.customerEmail }}
  subject: {{ $json.subject }}
  intent: {{ $json.classification.intent }}
  urgency: {{ $json.classification.urgency }}
  sentiment: {{ $json.classification.sentiment }}
  responseType: {{ $json.responseType }}
  autoResolved: {{ $json.responseType === 'auto' }}
  tags: {{ $json.classification.tags.join(', ') }}
```

---

## Step 10: Error Workflow

Create a separate "Support Bot Error Handler" workflow:

```
Error Trigger
    │
    ▼
Slack: #dev-alerts
  Message: "⚠️ Support bot error in execution {{ $json.execution.id }}
             Error: {{ $json.execution.error.message }}"
    │
    ▼
Gmail: send to support@yourcompany.com
  Subject: "Automation Error — Manual ticket needed"
  Body: forward original ticket data + error details
```

---

## Testing

### Test Cases

1. **Simple FAQ** — send "What are your business hours?" → expect auto-response
2. **Login issue** — send "Can't login" → expect KB match + helpful response
3. **Angry customer** — send message with frustration language → expect escalation
4. **Billing question** — send "I was charged twice" → expect escalation to billing team
5. **Missing fields** — send request without email → expect validation error

### Test with curl

```bash
curl -X POST https://your-n8n.com/webhook/support/ticket \
  -H "Content-Type: application/json" \
  -H "X-Support-Secret: your_secret_here" \
  -d '{
    "customerEmail": "test@example.com",
    "customerName": "Test User",
    "subject": "Cannot access my account",
    "message": "I have been trying to login for 30 minutes. My password reset is not working.",
    "source": "test"
  }'
```

---

## Performance Benchmarks

After running for a few weeks, measure:

| Metric | Target |
|---|---|
| Auto-resolve rate | > 40% of tickets |
| Response time (auto) | < 30 seconds |
| Response time (escalated) | < 2 minutes (Slack alert) |
| Classification accuracy | > 90% |
| Customer satisfaction | Track via follow-up survey |

---

## Enhancements

1. **Sentiment-based priority queue** — route very angry customers to senior agents
2. **Multi-language support** — detect language, respond in same language
3. **Ticket deduplication** — check if same customer has open ticket before creating new one
4. **Follow-up automation** — after 48h, send "Was your issue resolved?" survey
5. **Analytics dashboard** — weekly Google Data Studio report from the ticket log

---

## Further Reading

- [n8n AI Agent docs](https://docs.n8n.io/advanced-ai/)
- [OpenAI Chat Completions](https://platform.openai.com/docs/api-reference/chat)
- [Building support bots guide](https://docs.anthropic.com/en/docs/build-with-claude/tool-use)

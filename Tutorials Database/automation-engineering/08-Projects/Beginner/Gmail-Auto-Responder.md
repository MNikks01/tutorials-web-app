# Gmail Auto-Responder

## Overview

This project builds an intelligent email auto-responder that monitors a Gmail inbox, classifies the intent of incoming emails using OpenAI, and sends appropriate template responses. The workflow handles common categories such as support requests, sales inquiries, meeting requests, and general questions — freeing up hours of manual email triage each week.

By the end of this project you will understand how to trigger n8n workflows from Gmail events, call the OpenAI Chat Completions API inside a workflow, use conditional branching based on AI output, and send formatted emails via Gmail.

**Estimated build time:** 2–3 hours  
**Difficulty:** Beginner  
**Tools:** n8n, Gmail (OAuth2), OpenAI API

---

## Requirements

### Accounts and Credentials
- Google account with Gmail enabled
- n8n instance (self-hosted or n8n Cloud)
- OpenAI account with API key (GPT-3.5-turbo or GPT-4)

### n8n Version
- n8n >= 0.220.0 (for the Gmail Trigger node v2)

### Node.js Knowledge Assumed
- Basic understanding of JSON objects
- Familiarity with template literals and string manipulation
- Ability to read simple JavaScript expressions in n8n Function nodes

### Email Volume Considerations
- This workflow is designed for inboxes receiving up to ~200 emails per day
- OpenAI API costs: ~$0.002 per email at GPT-3.5-turbo rates
- Gmail API quota: 250 units per user per second (well within limits for this use case)

---

## Architecture Diagram

```
┌─────────────────────────────────────────────────────────────────┐
│                        Gmail Inbox                              │
│                   (Incoming Emails)                             │
└─────────────────────────┬───────────────────────────────────────┘
                          │ Webhook / Poll Trigger
                          ▼
┌─────────────────────────────────────────────────────────────────┐
│                   n8n Workflow Engine                           │
│                                                                 │
│  ┌──────────────┐    ┌──────────────┐    ┌──────────────────┐  │
│  │ Gmail Trigger│───▶│  Preprocess  │───▶│  OpenAI Classify │  │
│  │  (New Email) │    │  (Clean Body)│    │  (Intent + Tone) │  │
│  └──────────────┘    └──────────────┘    └────────┬─────────┘  │
│                                                   │             │
│                           ┌───────────────────────┘             │
│                           ▼                                     │
│  ┌────────────────────────────────────────────────────────┐     │
│  │              Switch Node (Intent Router)               │     │
│  │   support │ sales │ meeting │ complaint │ general      │     │
│  └──────┬────┴───┬───┴────┬────┴─────┬─────┴──────┬───────┘    │
│         │        │        │          │             │            │
│         ▼        ▼        ▼          ▼             ▼            │
│      [Tmpl]   [Tmpl]   [Tmpl]    [Tmpl]        [Tmpl]          │
│      Support  Sales    Meeting   Complaint     General          │
│         │        │        │          │             │            │
│         └────────┴────────┴──────────┴─────────────┘           │
│                                   │                             │
│                                   ▼                             │
│                        ┌──────────────────┐                     │
│                        │   Gmail: Send    │                     │
│                        │    Reply         │                     │
│                        └──────────────────┘                     │
│                                   │                             │
│                                   ▼                             │
│                        ┌──────────────────┐                     │
│                        │  Google Sheets   │                     │
│                        │  (Log Entry)     │                     │
│                        └──────────────────┘                     │
└─────────────────────────────────────────────────────────────────┘
```

---

## Workflow Diagram

```
[Start]
   │
   ▼
[Gmail Trigger: New Email Received]
   │  Fires when new message arrives in inbox
   │
   ▼
[Function: Preprocess Email]
   │  - Strip HTML tags from body
   │  - Truncate to first 800 characters
   │  - Extract sender name, sender email, subject
   │
   ▼
[OpenAI: Classify Intent]
   │  Prompt: "Classify the following email into one of these
   │   categories: support, sales, meeting, complaint, general.
   │   Return JSON: {intent, confidence, suggested_tone}"
   │
   ▼
[Function: Parse AI Response]
   │  - Parse JSON from OpenAI response
   │  - Set intent, confidence, tone on item
   │
   ▼
[Switch: Route by Intent]
   ├── support   → [Set: Support Template]
   ├── sales     → [Set: Sales Template]
   ├── meeting   → [Set: Meeting Template]
   ├── complaint → [Set: Complaint Template]
   └── general   → [Set: General Template]
        │
        ▼
[Gmail: Send Reply]
   │  - Reply-To thread using threadId
   │  - Subject prefixed with "Re:"
   │
   ▼
[Google Sheets: Log]
   │  - Timestamp, sender, subject, intent, confidence
   │
   ▼
[End]
```

---

## Step-by-Step Implementation

### Step 1: Set Up Gmail OAuth2 Credentials

1. In n8n, go to **Settings → Credentials → New Credential**.
2. Select **Gmail OAuth2**.
3. Follow the OAuth flow to connect your Google account.
4. Grant the following scopes:
   - `https://www.googleapis.com/auth/gmail.readonly`
   - `https://www.googleapis.com/auth/gmail.send`
   - `https://www.googleapis.com/auth/gmail.labels`
5. Name the credential `Gmail Auto-Responder` and save.

### Step 2: Set Up OpenAI Credentials

1. Create a new credential of type **OpenAI API**.
2. Paste your OpenAI API key.
3. Name it `OpenAI Main` and save.

### Step 3: Create the Workflow

Create a new workflow in n8n named `Gmail Auto-Responder`.

#### Node 1 — Gmail Trigger

- **Node type:** Gmail Trigger
- **Credential:** Gmail Auto-Responder
- **Event:** Message Received
- **Filters:**
  - Label: INBOX
  - Exclude: Label SENT, Label DRAFT
- **Poll interval:** Every 1 minute (or use Push if using n8n Cloud with Gmail webhook)

**Output fields you will use:**
```
{{ $json.from }}           // sender address
{{ $json.subject }}        // email subject
{{ $json.text }}           // plain text body
{{ $json.html }}           // HTML body (may be null)
{{ $json.id }}             // Gmail message ID
{{ $json.threadId }}       // Gmail thread ID for reply threading
```

#### Node 2 — Function: Preprocess Email

- **Node type:** Code (JavaScript)

```javascript
const item = $input.item.json;

// Strip HTML if plain text is missing
function stripHtml(html) {
  if (!html) return '';
  return html
    .replace(/<style[^>]*>[\s\S]*?<\/style>/gi, '')
    .replace(/<script[^>]*>[\s\S]*?<\/script>/gi, '')
    .replace(/<[^>]+>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

const body = item.text
  ? item.text.trim()
  : stripHtml(item.html);

// Truncate to 800 chars for token efficiency
const truncatedBody = body.substring(0, 800);

// Parse sender name and email
const fromRaw = item.from || '';
const nameMatch = fromRaw.match(/^([^<]+)</);
const emailMatch = fromRaw.match(/<([^>]+)>/);
const senderName = nameMatch ? nameMatch[1].trim() : fromRaw;
const senderEmail = emailMatch ? emailMatch[1].trim() : fromRaw;

return {
  json: {
    ...item,
    cleanBody: truncatedBody,
    senderName,
    senderEmail,
    subject: item.subject || '(no subject)',
  }
};
```

#### Node 3 — OpenAI: Classify Intent

- **Node type:** OpenAI (or HTTP Request if using the API directly)
- **Operation:** Chat Completion
- **Model:** gpt-3.5-turbo
- **System message:**
```
You are an email classification assistant. Your job is to read incoming emails and classify them. Always respond with valid JSON only, no markdown, no explanation.
```
- **User message (expression):**
```
Classify this email into one category: support, sales, meeting, complaint, or general.

Subject: {{ $json.subject }}
From: {{ $json.senderName }}
Body: {{ $json.cleanBody }}

Respond with this exact JSON structure:
{
  "intent": "<category>",
  "confidence": <0.0-1.0>,
  "suggested_tone": "<professional|empathetic|enthusiastic|formal>"
}
```
- **Temperature:** 0.1
- **Max tokens:** 150

#### Node 4 — Function: Parse AI Response

```javascript
const item = $input.item.json;

let classification;
try {
  // OpenAI node returns message.content
  const raw = item.message?.content || item.choices?.[0]?.message?.content || '{}';
  classification = JSON.parse(raw);
} catch (e) {
  classification = {
    intent: 'general',
    confidence: 0.5,
    suggested_tone: 'professional'
  };
}

return {
  json: {
    ...item,
    intent: classification.intent || 'general',
    confidence: classification.confidence || 0.5,
    suggestedTone: classification.suggested_tone || 'professional'
  }
};
```

#### Node 5 — Switch: Route by Intent

- **Node type:** Switch
- **Value:** `{{ $json.intent }}`
- **Routing rules:**
  - `support` → Output 0
  - `sales` → Output 1
  - `meeting` → Output 2
  - `complaint` → Output 3
  - `general` (fallback) → Output 4

#### Nodes 6a–6e — Set Nodes (Response Templates)

Create one Set node per intent. Each sets a `responseBody` field.

**Support Template:**
```javascript
// Expression in Set node value field
Hi {{ $json.senderName }},

Thank you for reaching out to our support team. I've received your message and wanted to let you know that a member of our team will review your request and get back to you within 24 hours.

In the meantime, you may find answers to common questions in our Help Center at [your-help-center-url].

Your message has been logged with reference ID: {{ $json.id }}.

Best regards,
Support Team
```

**Sales Template:**
```
Hi {{ $json.senderName }},

Thank you for your interest! We'd love to learn more about your needs and show you how we can help.

I'll have someone from our team reach out within 1 business day to schedule a brief call. In the meantime, feel free to check out our product overview at [your-product-url].

Looking forward to connecting!

Best,
Sales Team
```

**Meeting Template:**
```
Hi {{ $json.senderName }},

Thanks for reaching out about scheduling a meeting. You can book time directly on our calendar here: [your-calendly-url]

If none of those times work, reply to this email and we'll find something that does.

Looking forward to it!

Best,
[Your Name]
```

**Complaint Template:**
```
Hi {{ $json.senderName }},

I'm sorry to hear about your experience. Your feedback is important to us, and I want to assure you that we take this seriously.

A senior member of our team will personally review your message and contact you within 4 business hours. We're committed to making this right.

Thank you for giving us the opportunity to address this.

Sincerely,
Customer Success Team
```

**General Template:**
```
Hi {{ $json.senderName }},

Thank you for your email. I've received your message and will get back to you shortly.

If your matter is urgent, please call us at [your-phone-number].

Best regards,
[Your Name]
```

#### Node 7 — Gmail: Send Reply

- **Node type:** Gmail
- **Operation:** Send
- **To:** `{{ $json.senderEmail }}`
- **Subject:** `Re: {{ $json.subject }}`
- **Message:** `{{ $json.responseBody }}`
- **Thread ID:** `{{ $json.threadId }}` (this keeps the reply in the same thread)

#### Node 8 — Google Sheets: Log

- **Node type:** Google Sheets
- **Operation:** Append Row
- **Spreadsheet:** [Create a sheet named "Email Log"]
- **Sheet:** Sheet1
- **Columns to append:**
  - Timestamp: `{{ new Date().toISOString() }}`
  - Sender: `{{ $json.senderEmail }}`
  - Subject: `{{ $json.subject }}`
  - Intent: `{{ $json.intent }}`
  - Confidence: `{{ $json.confidence }}`
  - MessageId: `{{ $json.id }}`

---

## Node Configuration Details

### Gmail Trigger — Advanced Settings

| Setting | Value | Reason |
|---|---|---|
| Poll interval | 1 minute | Balance between responsiveness and API quota |
| Simple output | false | Need raw headers for thread ID |
| Download attachments | false | Not needed; saves processing time |

### OpenAI Node — Token Budget

| Parameter | Value |
|---|---|
| Model | gpt-3.5-turbo |
| Temperature | 0.1 |
| Max tokens | 150 |
| Top P | 1 |

Keep temperature low (0.1) so classification is deterministic. If you need GPT-4 quality, change the model — the prompt works unchanged.

### Switch Node — Fallback Handling

Always enable **"Fallback Output"** on the Switch node and wire it to the General template. This prevents the workflow from silently dropping emails that return unexpected intent values.

---

## Testing Strategy

### Unit Testing Each Node

**Test the Preprocess node:**
1. Open the node and click **Execute Node**.
2. Provide a mock item with HTML body and no plain text body:
```json
{
  "html": "<p>Hello, I need <strong>help</strong> with my account.</p>",
  "from": "John Doe <john@example.com>",
  "subject": "Account issue",
  "id": "abc123",
  "threadId": "thread456"
}
```
3. Expected output: `cleanBody` should be `"Hello, I need help with my account."`, `senderName` should be `"John Doe"`.

**Test the OpenAI classification:**
1. Use the test panel with this subject/body:
   - Subject: `"My order never arrived"`
   - Body: `"I ordered 3 weeks ago and still nothing. This is unacceptable."`
2. Expected: `intent: "complaint"`, confidence > 0.8

**Test the Switch routing:**
1. Manually set `intent` to each value and confirm data flows to the correct output.

### End-to-End Test

1. Send a test email from a secondary account with subject `"Test support request"` and body `"I can't log in to my account."`.
2. Wait 1–2 minutes for the trigger to fire.
3. Check:
   - Reply received in your test inbox (check spam too on first run)
   - Row appended to Google Sheet
   - Intent logged as `support`

### Edge Cases to Validate

- Empty email body (no text, no HTML)
- Very long email (> 5000 characters) — verify truncation works
- Non-English email — OpenAI will still classify but templates respond in English (acceptable for now)
- Email from yourself — add a filter to skip emails from your own address to avoid response loops

### Preventing Response Loops

Add a Filter node before the OpenAI node:

```
Condition: {{ $json.senderEmail }} NOT EQUAL TO your-gmail@gmail.com
```

Also add:
```
Condition: {{ $json.subject }} NOT STARTS WITH "Re:"
```

This prevents the workflow from replying to its own sent replies.

---

## Deployment

### Environment Variables

Store sensitive values in n8n environment variables, not hardcoded in nodes:

```bash
# In your n8n environment
N8N_ENCRYPTION_KEY=your-random-32-char-key
OPENAI_API_KEY=sk-...
```

Credentials in n8n are encrypted at rest using the encryption key.

### Production Checklist

- [ ] Gmail credential tested and refreshes automatically
- [ ] OpenAI API key has spending limit set ($5–10/month for low volume)
- [ ] Google Sheet exists and n8n has write access
- [ ] Workflow is **Active** (toggle in top-right of workflow editor)
- [ ] Error workflow configured (Settings → Error Workflow)
- [ ] Anti-loop filter in place

### Monitoring

Create a second simple workflow that runs daily:

1. Reads the last 24 hours of rows from the log sheet
2. Counts by intent category
3. Sends a Slack or email summary: "Processed 47 emails: 12 support, 8 sales, 3 meetings, 2 complaints, 22 general"

---

## Common Issues

### Issue: Gmail Trigger Not Firing

**Symptom:** Workflow never executes even though emails arrive.

**Causes and fixes:**
1. Workflow is not Active — check the Active toggle in the workflow header.
2. OAuth token expired — re-authorize the Gmail credential.
3. n8n instance is not accessible from the internet (for webhook mode) — switch to Poll mode or expose n8n via a reverse proxy.

### Issue: OpenAI Returns Non-JSON

**Symptom:** Parse node throws a JSON.parse error.

**Fix:** The Parse node already has a try/catch with fallback. But to reduce this, add to the system prompt: `"You must respond with valid JSON only. No markdown code fences. No explanation."` Also set `response_format: { type: "json_object" }` if using the OpenAI node's advanced settings.

### Issue: Reply Goes to Spam

**Symptom:** Auto-replies land in spam folder of the recipient.

**Fix:** 
1. Verify your Gmail sending domain with SPF/DKIM records.
2. Avoid spammy phrases in templates ("FREE", "ACT NOW", excessive exclamation points).
3. For Gmail accounts: replies to existing threads rarely go to spam — ensure `threadId` is being passed correctly.

### Issue: Duplicate Replies

**Symptom:** The same email receives two replies.

**Fix:** The Gmail Trigger has a "Mark as Read" option — enable it. Also store processed message IDs in a Google Sheet and add a check at the start of the workflow:
```javascript
// In a Function node
const processedIds = await $workflow.getStaticData('node', 'processedIds') || [];
if (processedIds.includes($json.id)) {
  return []; // Skip this item — already processed
}
processedIds.push($json.id);
await $workflow.setStaticData('node', 'processedIds', processedIds.slice(-1000));
return [$input.item];
```

---

## Extensions

Once the basic workflow is running reliably, consider these enhancements:

### 1. Personalized Responses with AI

Instead of fixed templates, have OpenAI generate the entire reply:

```
Based on the email below, write a helpful, professional reply in 3–4 sentences.
Use a {{ $json.suggestedTone }} tone. Address the sender as {{ $json.senderName }}.
Do not make up specific details. End with a next-step.

Email: {{ $json.cleanBody }}
```

### 2. Add a Human Review Queue

For low-confidence classifications (confidence < 0.6), instead of auto-replying:
1. Add a label `needs-review` to the Gmail message.
2. Post a Slack message to you with the email details and classification.
3. Only auto-reply when confidence >= 0.6.

### 3. Multi-Language Support

Add a language detection step using OpenAI:
```json
{ "language": "es", "intent": "support", "confidence": 0.92 }
```
Then select the appropriate template language based on `language`.

### 4. CRM Integration

After sending the reply, create or update a contact in HubSpot or Salesforce:
- Create contact with `senderEmail`, `senderName`
- Log the email interaction as an activity
- Tag the contact with the detected intent

### 5. Escalation for Urgent Keywords

Before OpenAI classification, add a keyword check for urgent terms:
```javascript
const urgentKeywords = ['urgent', 'immediately', 'lawsuit', 'legal', 'refund', 'fraud'];
const isUrgent = urgentKeywords.some(kw => 
  $json.cleanBody.toLowerCase().includes(kw)
);
if (isUrgent) {
  // Send Slack alert to human team instead of auto-replying
}
```

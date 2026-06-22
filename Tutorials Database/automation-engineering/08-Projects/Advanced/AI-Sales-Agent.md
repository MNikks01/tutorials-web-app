# AI Sales Agent

## Overview

This project builds an AI-powered outbound sales agent that handles the entire early-stage sales process: qualifying inbound leads from HubSpot, generating highly personalized outreach emails using OpenAI with company research context, sending those emails via Gmail, monitoring for replies and interest signals, scheduling discovery calls via Calendly when interest is detected, and managing a structured follow-up sequence. The agent operates autonomously within defined rules, escalating to human reps only when a lead is ready for a demo.

Unlike a simple email sequence tool, this agent uses AI to personalize every message based on the lead's company, role, recent news, and stated needs — making each email feel hand-crafted. The architecture enables one sales rep to effectively manage 10x more leads than they could manually.

**Estimated build time:** 12–16 hours  
**Difficulty:** Advanced  
**Tools:** n8n, OpenAI (GPT-4o), HubSpot, Calendly, Gmail

---

## Requirements

### Accounts and Credentials
- HubSpot account with Contacts and Deals API access
- OpenAI API key (GPT-4o for email generation)
- Calendly account with API v2 access and a discovery call event type
- Gmail OAuth2 (dedicated sales email address)
- SerpAPI or Tavily API (for company research, optional but enhances personalization)
- n8n instance

### Sales Process Prerequisites
Define these before building:
1. Your Ideal Customer Profile (ICP): industry, company size, roles
2. Value proposition by role (VP gets different message than engineer)
3. Disqualification criteria (company too small, wrong industry, etc.)
4. Maximum follow-up attempts before marking cold
5. SLA for human handoff (e.g., once Calendly booked, rep takes over)

---

## Architecture Diagram

```
┌─────────────────────────────────────────────────────────────────────┐
│                       Lead Entry Points                             │
│                                                                     │
│  HubSpot CRM        Inbound Form        Manual Import              │
│  (new contacts)     (webhook)           (CSV upload)               │
└──────────────────────────┬──────────────────────────────────────────┘
                           │
                           ▼
┌─────────────────────────────────────────────────────────────────────┐
│                     AI Sales Agent Core                             │
│                                                                     │
│  ┌──────────────────────────────────────────────────────────────┐  │
│  │  Workflow 1: Lead Qualification                             │  │
│  │  Score against ICP → Disqualify or Approve for outreach     │  │
│  └──────────────────────────────────────────────────────────────┘  │
│                           │                                         │
│                           ▼                                         │
│  ┌──────────────────────────────────────────────────────────────┐  │
│  │  Workflow 2: Research & Personalization                     │  │
│  │  Company news → Role research → Pain point mapping         │  │
│  │  OpenAI: Generate hyper-personalized email                  │  │
│  └──────────────────────────────────────────────────────────────┘  │
│                           │                                         │
│                           ▼                                         │
│  ┌──────────────────────────────────────────────────────────────┐  │
│  │  Workflow 3: Outreach Sequence                              │  │
│  │  Email 1: Initial outreach                                  │  │
│  │  Email 2: Follow-up (Day 3) — different angle              │  │
│  │  Email 3: Case study (Day 7)                               │  │
│  │  Email 4: Break-up (Day 14)                                │  │
│  └──────────────────────────────────────────────────────────────┘  │
│                           │                                         │
│                           ▼                                         │
│  ┌──────────────────────────────────────────────────────────────┐  │
│  │  Workflow 4: Reply & Intent Detection                       │  │
│  │  Monitor Gmail for replies → Classify intent               │  │
│  │  Positive → Calendly booking → Human handoff               │  │
│  │  Question → AI reply                                        │  │
│  │  Unsubscribe → Stop sequence                               │  │
│  └──────────────────────────────────────────────────────────────┘  │
└─────────────────────────────────────────────────────────────────────┘
```

---

## Workflow Diagram

### Workflow 1 — Lead Qualification

```
[HubSpot Webhook: New Contact Created OR Schedule: Every Hour (polling)]
   │
   ▼
[Function: Extract Lead Properties]
   │  email, firstname, lastname, company, jobtitle,
   │  phone, website, industry, num_employees
   │
   ▼
[IF: Already in Outreach Sequence?]
   │  Check custom HubSpot property: sales_agent_status
   ├── YES → [Skip — already being processed]
   └── NO  ↓
[OpenAI: Qualify Against ICP]
   │  Input: lead properties
   │  Output: { qualified: bool, score: 0-100, disqualify_reason, pain_points[] }
   │
   ▼
[IF: Qualified?]
   ├── NO  → [HubSpot: Update lifecyclestage = disqualified]
   │          [HubSpot: Add note with disqualification reason]
   │
   └── YES ↓
[HubSpot: Update Properties]
   │  sales_agent_status = "qualifying"
   │  lead_score = {score}
   │  lifecyclestage = "salesqualifiedlead"
   │
   ▼
[Trigger: Research & Outreach Workflow]
```

### Workflow 2 — Research & Personalization

```
[Triggered by Workflow 1 (via HTTP Call) OR Webhook]
   │
   ▼
[HTTP: Fetch Company Website]
   │  GET lead's company website
   │  Extract: tagline, product description, recent blog posts
   │
   ▼
[HTTP: SerpAPI - Company News]
   │  Search: "{company name} news site:techcrunch.com OR site:businesswire.com"
   │  Return: recent headlines about the company
   │
   ▼
[OpenAI: Research Synthesis]
   │  Input: website content + news + lead's job title
   │  Output: { company_summary, recent_developments, pain_points_for_role,
   │            personalization_angle, relevant_product_features }
   │
   ▼
[OpenAI: Generate Email 1]
   │  System: Sales copywriter persona, your company's voice
   │  Context: company research, pain points, lead role
   │  Instructions: Specific email structure (details below)
   │
   ▼
[Function: Review Email Quality]
   │  - Check: Not too long (< 150 words)
   │  - Check: Has specific personalization (mentions their company/role)
   │  - Check: Clear CTA (Calendly link or reply ask)
   │  - Reject generic emails, re-generate if checks fail
   │
   ▼
[HubSpot: Store Email Draft]
   │  Save in custom property: sales_email_1_draft
   │
   ▼
[Gmail: Send Email 1]
   │  From: your sales email
   │  Reply-To: sales rep email
   │  Tracking: Add open pixel + UTM parameters
   │
   ▼
[HubSpot: Update Contact]
   │  sales_agent_status = "email_1_sent"
   │  last_outreach_date = now
   │  email_1_sent_at = now
   │
   ▼
[Google Sheets: Log Outreach Activity]
```

### Workflow 3 — Sequence Continuation

```
[Schedule: Every Hour]
   │
   ▼
[HubSpot: Find Contacts Needing Follow-Up]
   │  Filter by:
   │  - sales_agent_status = "email_1_sent" AND email_1_sent_at > 3 days ago
   │  - sales_agent_status = "email_2_sent" AND email_2_sent_at > 4 days ago
   │  - sales_agent_status = "email_3_sent" AND email_3_sent_at > 7 days ago
   │  - No reply received (reply_received = false)
   │
   ▼
[Loop: For each contact]
   │
   ▼
[Switch: Current Sequence Step]
   ├── email_1_sent → [Generate + Send Email 2]
   ├── email_2_sent → [Generate + Send Email 3 (Case Study)]
   ├── email_3_sent → [Generate + Send Email 4 (Break-up)]
   └── email_4_sent → [Mark as Cold, Remove from Sequence]
```

### Workflow 4 — Reply Detection & Handling

```
[Gmail Trigger: New Email in Sent Thread (Reply Received)]
   │
   ▼
[Function: Match Reply to Lead]
   │  Look up lead by email address
   │  Retrieve current sequence state from HubSpot
   │
   ▼
[OpenAI: Classify Reply Intent]
   │  Output: { intent: "interested|question|not_interested|unsubscribe|bounce",
   │             should_respond: bool, urgency: "high|medium" }
   │
   ▼
[Switch: Reply Intent]
   │
   ├── interested → [HubSpot: Update to SQL]
   │                [Create Deal in HubSpot]
   │                [Gmail: Send Calendly Link]
   │                [Slack: Alert Sales Rep — Hot Lead!]
   │
   ├── question   → [OpenAI: Generate Answer to Question]
   │                [Gmail: Send Reply]
   │                [HubSpot: Log engagement]
   │
   ├── not_interested → [HubSpot: Mark as disqualified]
   │                    [Remove from sequence]
   │
   └── unsubscribe → [HubSpot: Set email_opt_out = true]
                     [Remove from ALL sequences immediately]
```

---

## Step-by-Step Implementation

### Step 1: ICP Qualification Prompt

```javascript
const lead = $input.item.json;

const icpDefinition = `
ICP (Ideal Customer Profile):
- Company size: 20-500 employees
- Industries: SaaS, FinTech, E-commerce, Healthcare Tech
- Roles we target: VP Engineering, CTO, Head of Operations, Engineering Manager
- NOT a fit: Freelancers, agencies, non-profits, companies <10 employees
- Pain points we solve: manual data workflows, integration complexity, scaling operations
`;

const prompt = `${icpDefinition}

Evaluate this lead:
Name: ${lead.firstname} ${lead.lastname}
Title: ${lead.jobtitle}
Company: ${lead.company}
Industry: ${lead.industry}
Employees: ${lead.num_employees}
Email: ${lead.email}

Return JSON:
{
  "qualified": true|false,
  "score": 0-100,
  "disqualify_reason": "string or null",
  "icp_fit_signals": ["signal1", "signal2"],
  "likely_pain_points": ["pain1", "pain2"],
  "recommended_angle": "string — what problem to lead with"
}`;

return { json: { ...lead, qualificationPrompt: prompt } };
```

### Step 2: Email Generation Prompt

The most important part of this agent. Invest time in crafting these prompts.

```javascript
const lead = $input.item.json;
const research = $('Research Synthesis').first().json;

const systemPrompt = `You are a senior B2B sales copywriter for [Your Company]. 
You write highly personalized cold emails that get replies.

Your emails follow these rules:
1. Subject line: Never clickbait, always relevant and specific
2. Opening: ALWAYS reference something specific about their company or role (not generic)
3. Problem statement: Describe their likely pain in 1-2 sentences
4. Value proposition: 1 sentence on what we do and the outcome we deliver
5. Social proof: One-line relevant customer result (if available)
6. CTA: Soft ask — "Would it make sense to chat for 15 min?" or Calendly link
7. Length: 100-130 words MAXIMUM (people don't read long cold emails)
8. Tone: Conversational, peer-to-peer, never salesy or desperate`;

const emailPrompt = `Write Email 1 of a sales outreach sequence.

Lead:
- Name: ${lead.firstname} ${lead.lastname}
- Title: ${lead.jobtitle}
- Company: ${lead.company}
- Industry: ${lead.industry}

Company Research:
${research.company_summary}

Recent News (use if relevant):
${research.recent_developments}

Personalization Angle:
${research.personalization_angle}

Their likely pain points:
${research.pain_points_for_role?.join(', ')}

Our solution: [Your product description]
Target outcome: [Your main value proposition]
Relevant customer: "[Customer] reduced [metric] by X% using our platform"
Calendly link: https://calendly.com/yourcompany/discovery

Return JSON:
{
  "subject": "...",
  "body": "...",
  "personalization_used": "brief note on what specific detail you used"
}`;

return { json: { ...lead, research, emailPrompt: { system: systemPrompt, user: emailPrompt } } };
```

### Step 3: Email Quality Gate

```javascript
const emailDraft = $input.item.json;
const content = emailDraft.message?.content;

let parsed;
try {
  parsed = JSON.parse(content);
} catch {
  throw new Error('OpenAI returned non-JSON email draft');
}

const body = parsed.body || '';
const subject = parsed.subject || '';
const personalization = parsed.personalization_used || '';

const issues = [];

// Word count check
const wordCount = body.split(/\s+/).length;
if (wordCount > 150) issues.push(`Too long: ${wordCount} words (max 150)`);
if (wordCount < 50) issues.push(`Too short: ${wordCount} words (min 50)`);

// Personalization check
const lead = $('Qualify Lead').first().json;
const companyMentioned = body.toLowerCase().includes(lead.company.toLowerCase());
if (!companyMentioned) issues.push('Company name not mentioned in email body');

// CTA check
const hasCalendly = body.includes('calendly.com') || body.toLowerCase().includes('15 min') || body.toLowerCase().includes('chat');
if (!hasCalendly) issues.push('No clear CTA found');

// Generic phrase check
const genericPhrases = ['hope this finds you well', 'i wanted to reach out', 'i am reaching out'];
const hasGeneric = genericPhrases.some(p => body.toLowerCase().includes(p));
if (hasGeneric) issues.push('Contains generic opening phrase');

if (issues.length > 0) {
  // Re-trigger email generation with feedback
  return {
    json: {
      ...emailDraft,
      emailQualityIssues: issues,
      shouldRegenerateEmail: true,
    }
  };
}

return {
  json: {
    ...emailDraft,
    emailSubject: subject,
    emailBody: body,
    personalizationNote: personalization,
    wordCount,
    emailQuality: 'passed',
  }
};
```

### Step 4: Reply Intent Classification

```javascript
const reply = $input.item.json;

const systemPrompt = `You classify sales email replies to determine the appropriate next action. Always return valid JSON.`;

const prompt = `Classify this reply to a cold sales email:

Original email was about: [Your Company] offering [Product/Service]
Reply from ${reply.senderName}: 

"${reply.emailBody}"

Return JSON:
{
  "intent": "interested|question|objection|not_interested|unsubscribe|auto_reply|bounce",
  "urgency": "high|medium|low",
  "key_signal": "one-sentence summary of what they said",
  "should_auto_respond": true|false,
  "suggested_response_approach": "if should_auto_respond, how to reply",
  "human_handoff_reason": "null or reason to escalate to human immediately"
}`;

return { json: { ...reply, classificationPrompt: { system: systemPrompt, user: prompt } } };
```

### Step 5: Calendly Integration

When a lead shows interest, send them a booking link and monitor for the booking:

```javascript
// When positive intent detected
const lead = $input.item.json;
const calEmailBody = `Hi ${lead.firstname},

Great to hear from you! I'd love to learn more about what you're building at ${lead.company}.

I have a few open slots this week — you can grab time here:
https://calendly.com/yourcompany/discovery-call

Looking forward to connecting!

[Your Name]
[Your Company]`;

return {
  json: {
    ...lead,
    followUpSubject: `Re: ${lead.originalSubject}`,
    followUpBody: calEmailBody,
  }
};
```

Set up a Calendly webhook to notify n8n when a booking is made:
- Calendly → Integrations → Webhooks → Add webhook
- URL: your n8n webhook for booking events
- Event: `invitee.created`

When the webhook fires:
1. Look up the booker's email in HubSpot
2. Update deal stage to "Appointment Scheduled"
3. Create HubSpot task for the assigned rep: "Discovery call with [Name] — TODAY"
4. Slack DM to rep: "Discovery call booked! Check your calendar."
5. Stop the outreach sequence for this lead

---

## Node Configuration Details

### Gmail Thread Management

To keep replies in the same email thread (critical for response tracking):

```javascript
// When sending Email 2 and beyond
const originalMessage = $('Get Original Email from HubSpot').first().json;

const gmailSendConfig = {
  to: lead.email,
  subject: `Re: ${originalEmail.subject}`,
  inReplyTo: originalEmail.messageId,  // <messageId> from original email headers
  references: originalEmail.references || originalEmail.messageId,
  threadId: originalEmail.gmailThreadId,
  body: newEmailBody,
};
```

HubSpot stores email engagement data. Use the Engagements API to retrieve the original email's Gmail message ID.

### Sequence State Machine

Track state in a HubSpot custom property `sales_agent_status`:

```
new → qualifying → disqualified
              ↓
          qualified → email_1_sent → email_2_sent → email_3_sent → email_4_sent → cold
              ↓               ↓
          replied_positive    replied_negative → disqualified
              ↓
          demo_booked → [Human takes over]
```

### Personalization Data Cache

Company research is expensive (API calls + tokens). Cache it:

```javascript
// In n8n static data, store research by company domain
const cacheKey = `company_research_${companyDomain}`;
const cached = await $workflow.getStaticData('workflow', cacheKey);

if (cached && (Date.now() - cached.timestamp) < 7 * 24 * 60 * 60 * 1000) {
  return { json: { ...lead, research: cached.data, fromCache: true } };
}

// Otherwise fetch fresh research
// ... research steps ...
await $workflow.setStaticData('workflow', cacheKey, {
  data: freshResearch,
  timestamp: Date.now(),
});
```

---

## Testing Strategy

### Test with Dummy Leads

Create 5 test contacts in HubSpot with varied profiles:

| Lead | Title | Company | Expected Qualification |
|---|---|---|---|
| Alice | CTO | 50-person SaaS | Qualified, score 80+ |
| Bob | Marketing Manager | 10-person startup | Disqualified (wrong role) |
| Carol | VP Engineering | Enterprise bank | Qualified, score 90+ |
| Dave | Student | N/A | Disqualified (no company) |
| Eve | Head of Ops | 200-person e-commerce | Qualified, score 75+ |

### Test Email Quality

Generate emails for Alice and Carol. Verify:
- Alice's email mentions software/engineering context
- Carol's email mentions banking/fintech context
- Neither email is longer than 150 words
- Both have Calendly links
- Subject lines are unique

### Test Reply Handling

Send test emails to your own accounts and reply with:
- `"Yes, let's talk"` → verify Calendly link sent, HubSpot updated
- `"Not interested"` → verify sequence stopped
- `"What pricing do you offer?"` → verify AI generates answer
- `"Unsubscribe"` → verify opt-out applied in HubSpot

---

## Deployment

### Email Warm-Up

Before sending large volumes of cold outreach, warm up the sending Gmail address over 2–4 weeks:
- Week 1: Max 10 emails/day
- Week 2: Max 30 emails/day
- Week 3: Max 75 emails/day
- Week 4: Max 150 emails/day

Never exceed 200 cold emails/day from a single address.

### CAN-SPAM and GDPR Compliance

Every outreach email must include:
1. Your physical mailing address
2. Clear unsubscribe mechanism (handle via reply "unsubscribe")
3. Accurate From address (no spoofing)
4. Subject line that isn't deceptive

For GDPR (EU contacts): only contact leads who have given consent or where you have "legitimate interest" for B2B outreach. Document your legal basis.

### Production Checklist

- [ ] Test lead qualification with 10 real-ish leads
- [ ] Email generation produces <150-word, personalized emails
- [ ] Unsubscribe path tested and stops sequence immediately
- [ ] Reply detection handles all 5 intent categories
- [ ] Calendly webhook registered and tested
- [ ] HubSpot sequence state machine transitions verified
- [ ] Email warm-up schedule in place (if new sending domain)
- [ ] CAN-SPAM / GDPR compliance reviewed by legal
- [ ] Daily email volume limit set

---

## Common Issues

### Issue: Emails Sound Robotic

**Symptom:** Generated emails use generic language despite research input.

**Fix:**
1. Improve the research synthesis step — the more specific the research output, the better the email.
2. Add few-shot examples to the email generation prompt: show 2-3 examples of great personalized emails.
3. Add a regeneration loop: if email is rejected by quality gate, include the rejection reason in the next generation prompt.

### Issue: Wrong Person Receives Sequence Continuation

**Symptom:** Follow-up emails go to the wrong email address.

**Fix:** Always derive the recipient email from the HubSpot record, not from stored email data. Use the contact's `email` property as the authoritative source for each send.

### Issue: Unsubscribe Not Applied Reliably

**Symptom:** Lead receives emails after replying "unsubscribe".

**Fix:** This is a critical compliance issue. Immediately stop and fix.
1. The reply detection workflow must process unsubscribe replies within minutes.
2. Store a blacklist in Google Sheets as a backup — check against it before every send.
3. In Gmail, label the thread with "Unsubscribed" immediately.

### Issue: Calendly Bookings Not Detected

**Symptom:** Lead books but sequence continues and HubSpot isn't updated.

**Fix:** Test your Calendly webhook with Calendly's "Test Webhook" button. Ensure the n8n Webhook URL is publicly accessible. Add a scheduled check: daily query Calendly API for recent bookings and reconcile with HubSpot.

---

## Extensions

### 1. LinkedIn Parallel Outreach

After Email 1 is sent, automatically find the lead on LinkedIn (via ProxyCurl or PhantomBuster API) and send a LinkedIn connection request with a personalized note. This multi-channel approach increases response rates.

### 2. Video Personalization

For highest-value leads (score 90+), generate a personalized video script using OpenAI and trigger a Loom or Vidyard recording request to the human sales rep, with all personalization context pre-written.

### 3. Objection Handling

Build a library of objection-response pairs. When a reply contains a known objection (price, timing, competitor comparison), have OpenAI select the best objection-handling response from the library and personalize it for context.

### 4. Pipeline Analytics

Track the full funnel in Google Sheets:
- Leads qualified / disqualified
- Emails sent by sequence step
- Open rates by subject line
- Reply rates by template
- Calendly bookings
- Deals created

Use these metrics to continuously improve the qualification criteria and email templates.

### 5. Account-Based Marketing Mode

For target accounts (pre-approved list of companies), run a parallel high-touch mode:
- Research all contacts at the company
- Generate a multi-stakeholder sequence (one email per relevant contact)
- Coordinate timing so multiple contacts don't receive the same first email on the same day

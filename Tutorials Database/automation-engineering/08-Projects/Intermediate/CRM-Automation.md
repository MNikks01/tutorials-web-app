# CRM Automation

## Overview

This project builds a comprehensive CRM automation layer on top of HubSpot, handling the full lead lifecycle: intelligent lead scoring and assignment, automated follow-up sequences triggered by inactivity, deal stage transitions with associated task creation, and weekly pipeline reporting delivered to Slack and Google Sheets. The goal is to ensure no lead falls through the cracks while giving your sales team full visibility without manual data entry.

At this intermediate level you will work with webhook-triggered workflows, scheduled multi-step processes, HubSpot's CRM API, conditional logic trees, and cross-workflow data sharing.

**Estimated build time:** 6–10 hours  
**Difficulty:** Intermediate  
**Tools:** n8n, HubSpot (Operations Hub or higher), Slack, Google Sheets

---

## Requirements

### Accounts and Credentials
- HubSpot account with API access (Marketing Hub Starter or above; free tier has limited API)
- HubSpot Private App Token with scopes: `crm.objects.contacts.read/write`, `crm.objects.deals.read/write`, `crm.objects.owners.read`
- Slack workspace with bot token
- Google Sheets with Editor access
- n8n instance (self-hosted or Cloud)

### HubSpot Concepts to Understand First
- Contacts, Companies, Deals, and their relationships
- Deal stages and pipelines
- Contact lifecycle stages (subscriber, lead, MQL, SQL, customer)
- HubSpot Property names vs. labels

### n8n Skills Assumed
- Can build basic webhook-triggered workflows
- Understands IF/Switch routing
- Comfortable with JavaScript in Function nodes

---

## Architecture Diagram

```
┌───────────────────────────────────────────────────────────────────────┐
│                          HubSpot CRM                                  │
│                                                                       │
│    Contacts    Companies     Deals      Owners      Properties        │
└──────────┬─────────┬──────────┬─────────────────────────────────────--┘
           │         │          │
           │ Webhooks │          │ API Polling
           ▼         ▼          ▼
┌───────────────────────────────────────────────────────────────────────┐
│                       n8n Automation Layer                            │
│                                                                       │
│  ┌─────────────────┐   ┌──────────────────┐   ┌────────────────────┐ │
│  │  Workflow 1     │   │   Workflow 2      │   │   Workflow 3       │ │
│  │  Contact        │   │   Follow-up       │   │   Deal Stage       │ │
│  │  Scoring &      │   │   Sequences       │   │   Automation       │ │
│  │  Assignment     │   │   (Inactivity)    │   │                    │ │
│  └────────┬────────┘   └────────┬──────────┘   └────────┬───────────┘ │
│           │                    │                         │            │
│  ┌────────▼───────────────────────────────────────────── │ ──────────┐ │
│  │                    Workflow 4                          │           │ │
│  │             Weekly Pipeline Report                    │           │ │
│  └────────────────────────────────────────────────────── ─ ──────────┘ │
└──────────────────────────┬──────────────────────────────────────────--┘
                           │
              ┌────────────┴────────────┐
              ▼                         ▼
    ┌──────────────────┐     ┌──────────────────┐
    │   Slack Alerts   │     │  Google Sheets   │
    │   (real-time)    │     │  (reports/logs)  │
    └──────────────────┘     └──────────────────┘
```

---

## Workflow Diagram

### Workflow 1 — Lead Scoring and Assignment

```
[HubSpot Webhook: contact.creation OR contact.propertyChange]
   │
   ▼
[HTTP Request: Get Full Contact Properties]
   │  Fetch: email, company, jobtitle, phone, hs_lead_source,
   │         num_notes, num_contacted_notes, hs_email_open,
   │         hs_email_click, num_form_submissions, createdate
   │
   ▼
[Function: Calculate Lead Score]
   │  Scoring model based on demographic + behavioral signals
   │
   ▼
[HTTP Request: Update Contact Score in HubSpot]
   │  PATCH /crm/v3/objects/contacts/{id}
   │  Properties: { hs_lead_status, custom_lead_score, lifecyclestage }
   │
   ▼
[IF: Score >= Threshold for Assignment?]
   ├── YES ↓
   │   [HTTP Request: Get Available Sales Reps]
   │   │  GET owners list, filter by active
   │   │
   │   ▼
   │   [Function: Round-Robin Assignment]
   │   │  Assign to next rep in rotation
   │   │
   │   ▼
   │   [HTTP Request: Assign Owner in HubSpot]
   │   │
   │   ▼
   │   [Slack: Notify Assigned Rep]
   │
   └── NO → [End]
```

### Workflow 2 — Follow-up Sequence

```
[Schedule: Daily at 8:00 AM]
   │
   ▼
[HubSpot: Search Contacts]
   │  Filter: lifecyclestage = lead OR sql
   │           last_contacted_date > 3 days ago
   │           hs_lead_status != unqualified
   │
   ▼
[Loop: For each stale contact]
   │
   ▼
[Function: Determine Follow-up Action]
   │  Day 3 → Send email template A (check in)
   │  Day 7 → Send email template B (value add)
   │  Day 14 → Send email template C (breakup)
   │  Day 21 → Mark as unqualified, remove from sequence
   │
   ▼
[HTTP Request: Create HubSpot Engagement (Email)]
   │
   ▼
[Gmail: Send Personalized Email]
   │
   ▼
[HTTP Request: Update Contact last_contacted_date]
```

### Workflow 3 — Deal Stage Automation

```
[HubSpot Webhook: deal.propertyChange(dealstage)]
   │
   ▼
[Function: Parse Deal Stage Event]
   │  Extract: dealId, old stage, new stage, owner, amount
   │
   ▼
[HTTP Request: Get Deal + Associated Contact]
   │
   ▼
[Switch: Route by New Deal Stage]
   ├── appointmentscheduled → Create task: "Prepare discovery call notes"
   │                          Send Slack: "Deal moved to Discovery"
   │
   ├── qualifiedtobuy → Create task: "Send proposal by EOD"
   │                    Send Slack: "Hot deal — needs proposal"
   │
   ├── presentationscheduled → Create task: "Confirm demo environment"
   │
   ├── decisionmakerboughtin → Send Slack: "🎉 Deal progressing — DM engaged"
   │
   ├── contractsent → Create task: "Follow up on contract in 2 days"
   │                  Start countdown timer
   │
   └── closedwon → Send Slack: "💰 CLOSED WON — {amount}"
                   Update Google Sheet (Won deals log)
                   Trigger: Customer Onboarding Workflow
```

### Workflow 4 — Weekly Pipeline Report

```
[Schedule: Friday 4:00 PM]
   │
   ▼
[HubSpot: Get All Active Deals]
   │  Filter: closedate >= today, dealstage != closedlost
   │
   ▼
[HubSpot: Get Closed Won Deals This Week]
   │
   ▼
[HubSpot: Get New Contacts This Week]
   │
   ▼
[Function: Compile Pipeline Report]
   │  - Total pipeline value
   │  - Deals by stage with values
   │  - New leads this week
   │  - Conversion rates
   │  - Top rep by deals closed
   │
   ▼
[Google Sheets: Append Weekly Snapshot Row]
   │
   ▼
[Slack: Post Pipeline Report to #sales-team]
```

---

## Step-by-Step Implementation

### Step 1: Configure HubSpot Private App

1. In HubSpot → Settings → Integrations → Private Apps → Create Private App.
2. Name: `n8n CRM Automation`.
3. Enable scopes:
   - `crm.objects.contacts.read` + `write`
   - `crm.objects.deals.read` + `write`
   - `crm.objects.owners.read`
   - `crm.objects.engagements.read` + `write`
   - `crm.objects.tasks.read` + `write`
4. Copy the access token.
5. In n8n → Credentials → HTTP Header Auth:
   - Name: `HubSpot API`
   - Header: `Authorization`
   - Value: `Bearer YOUR_TOKEN`

### Step 2: Set Up HubSpot Webhooks

For Workflow 1 and 3 to receive real-time events:

1. In HubSpot → Settings → Integrations → Webhooks (or use the Workflow automation to call an n8n webhook via the built-in HTTP action).
2. Alternative: Use n8n's Schedule trigger to poll HubSpot every 5 minutes instead of webhooks (simpler, slight delay acceptable).

For polling approach in n8n:
```javascript
// Get contacts modified in last 5 minutes
const since = Date.now() - (5 * 60 * 1000);
// GET /crm/v3/objects/contacts?
//   properties=email,firstname,lastname,jobtitle,company,hs_lead_status
//   &filterGroups[0][filters][0][propertyName]=lastmodifieddate
//   &filterGroups[0][filters][0][operator]=GTE
//   &filterGroups[0][filters][0][value]={since}
```

### Step 3: Build the Lead Scoring Function

```javascript
// Workflow 1, Scoring Function Node
const contact = $input.item.json;
const props = contact.properties || contact; // Handle both API response formats
let score = 0;

// --- Demographic Scoring ---

// Job title seniority
const title = (props.jobtitle || '').toLowerCase();
if (['ceo', 'cto', 'coo', 'founder', 'president', 'owner'].some(t => title.includes(t))) score += 30;
else if (['vp ', 'vice president', 'director', 'head of'].some(t => title.includes(t))) score += 20;
else if (['manager', 'lead ', 'principal'].some(t => title.includes(t))) score += 10;
else if (title) score += 5;

// Company (has one = more serious)
if (props.company) score += 10;

// Phone number provided
if (props.phone || props.mobilephone) score += 5;

// --- Behavioral Scoring ---

// Form submissions
const forms = parseInt(props.num_form_submissions || 0);
score += Math.min(forms * 5, 20);

// Email engagement
const opens = parseInt(props.hs_email_open || 0);
const clicks = parseInt(props.hs_email_click || 0);
score += Math.min(opens * 2, 10);
score += Math.min(clicks * 5, 15);

// Notes/contacts by sales team
const notes = parseInt(props.num_noted || 0);
score += Math.min(notes * 3, 15);

// Lead source weighting
const source = (props.hs_lead_source || '').toLowerCase();
if (source.includes('paid search') || source.includes('paid social')) score += 15;
else if (source.includes('organic') || source.includes('referral')) score += 10;
else if (source.includes('direct')) score += 8;

// Time-based scoring (decays for old leads)
const createdDate = new Date(props.createdate);
const daysSinceCreated = (Date.now() - createdDate.getTime()) / (1000 * 60 * 60 * 24);
if (daysSinceCreated < 1) score += 10;
else if (daysSinceCreated < 7) score += 5;
else if (daysSinceCreated > 30) score -= 10;

// Determine grade
let grade, lifecycleStage, leadStatus;
if (score >= 70) { grade = 'A'; lifecycleStage = 'salesqualifiedlead'; leadStatus = 'IN_PROGRESS'; }
else if (score >= 50) { grade = 'B'; lifecycleStage = 'marketingqualifiedlead'; leadStatus = 'OPEN'; }
else if (score >= 30) { grade = 'C'; lifecycleStage = 'lead'; leadStatus = 'OPEN'; }
else { grade = 'D'; lifecycleStage = 'subscriber'; leadStatus = 'UNQUALIFIED'; }

return {
  json: {
    contactId: contact.id || props.hs_object_id,
    email: props.email,
    firstName: props.firstname,
    lastName: props.lastname,
    company: props.company,
    title: props.jobtitle,
    score,
    grade,
    lifecycleStage,
    leadStatus,
    shouldAssign: score >= 50,
  }
};
```

### Step 4: Round-Robin Owner Assignment

```javascript
// Fetch owners list and assign using static data to track rotation
const owners = $input.all().map(item => item.json); // From HubSpot owners API

// Filter to active reps only
const activeOwners = owners.filter(o => !o.archived);

if (activeOwners.length === 0) {
  throw new Error('No active owners available for assignment');
}

// Get or init rotation index from static data
let currentIndex = await $workflow.getStaticData('node', 'ownerIndex') || 0;

// Round-robin selection
const selectedOwner = activeOwners[currentIndex % activeOwners.length];

// Advance index
await $workflow.setStaticData('node', 'ownerIndex', currentIndex + 1);

return {
  json: {
    ...$('Score Contact').first().json,
    assignedOwnerId: selectedOwner.id,
    assignedOwnerName: `${selectedOwner.firstName} ${selectedOwner.lastName}`,
    assignedOwnerEmail: selectedOwner.email,
  }
};
```

### Step 5: Create HubSpot Task via API

```javascript
// For Workflow 3 — Deal Stage Automation
const deal = $input.item.json;
const taskName = $input.item.json.taskToCreate; // Set by Switch node

// POST /crm/v3/objects/tasks
const taskBody = {
  properties: {
    hs_task_subject: taskName,
    hs_task_status: 'NOT_STARTED',
    hs_task_type: 'TODO',
    hs_timestamp: new Date(Date.now() + 24 * 60 * 60 * 1000).getTime(), // Due tomorrow
    hubspot_owner_id: deal.ownerId,
    hs_task_body: `Related to deal: ${deal.dealname} ($${deal.amount})`,
  },
  associations: [
    {
      to: { id: deal.dealId },
      types: [{ associationCategory: 'HUBSPOT_DEFINED', associationTypeId: 2 }]
    }
  ]
};

return { json: { taskBody, ...deal } };
```

---

## Node Configuration Details

### HubSpot API Pagination

HubSpot returns maximum 100 records per request. For the weekly report fetching all deals:

```javascript
async function getAllDeals(afterToken = null) {
  const params = new URLSearchParams({
    limit: 100,
    properties: 'dealname,amount,dealstage,closedate,hubspot_owner_id',
  });
  if (afterToken) params.set('after', afterToken);
  
  const response = await $http.request({
    method: 'GET',
    url: `https://api.hubapi.com/crm/v3/objects/deals?${params}`,
    headers: { Authorization: `Bearer ${process.env.HUBSPOT_TOKEN}` }
  });
  
  if (response.paging?.next?.after) {
    const more = await getAllDeals(response.paging.next.after);
    return [...response.results, ...more];
  }
  return response.results;
}
```

### HubSpot Rate Limits

| Plan | Daily Limit | Per-Second Limit |
|---|---|---|
| Free/Starter | 250,000 | 10 |
| Professional | 500,000 | 100 |
| Enterprise | 1,000,000 | 150 |

Use n8n's built-in rate limiting (set in HTTP Request node: "Batch Size" and "Delay Between Batches") when processing large contact lists.

### Deal Stage IDs

HubSpot deal stage IDs are pipeline-specific. Fetch them once:
```
GET https://api.hubapi.com/crm/v3/pipelines/deals/{pipelineId}/stages
```
Store stage IDs in n8n environment variables so your Switch node conditions use IDs not display names.

---

## Testing Strategy

### Test Scoring Model

Create 5 test contacts in HubSpot with controlled data:
1. Blank contact → expect score < 10
2. Contact with email only + form submission → expect 5–15
3. VP title + company + email clicks → expect 50–65
4. CEO + phone + multiple form submissions → expect 75+
5. Existing contact with 30+ days old, no engagement → expect score penalty

### Test Round-Robin Assignment

1. Create 3 test contacts rapidly.
2. Check HubSpot — each should be assigned to a different owner.
3. Create a 4th — should go back to owner 1.

### Test Deal Stage Automation

1. In HubSpot, move a test deal to "Appointment Scheduled".
2. Verify: task created in HubSpot, Slack alert in #sales-team.
3. Move to "Closed Won".
4. Verify: Slack celebration message, Google Sheet row appended.

### Test Follow-up Sequence

1. Create a contact with `last_contacted_date` set to 4 days ago.
2. Manually trigger Workflow 2.
3. Verify email sent, `last_contacted_date` updated in HubSpot.
4. Run again — verify no duplicate email.

---

## Deployment

### Environment Variables Required

```bash
HUBSPOT_PRIVATE_APP_TOKEN=pat-na1-xxxx
HUBSPOT_PIPELINE_ID=default
HUBSPOT_STAGE_IDS_JSON={"appointmentscheduled":"1","qualifiedtobuy":"2","closedwon":"closedwon"}
SLACK_SALES_CHANNEL_ID=C0XXXXXXX
GOOGLE_SHEET_ID=1BxiMVs0XRA5nFMdKvBdBZjgmUUqptlbs74OgVE2upms
```

### Production Checklist

- [ ] HubSpot Private App token has all required scopes
- [ ] All 4 workflows are Active
- [ ] Deal stage ID mapping verified against real HubSpot pipeline
- [ ] Slack bot in #sales-team and #alerts channels
- [ ] Error workflow configured to notify #dev-alerts
- [ ] Weekly report schedule timezone matches team timezone
- [ ] Round-robin rotation index initialized (set to 0 on first run)
- [ ] Google Sheet has correct column headers
- [ ] Test run completed with real HubSpot test contacts

---

## Common Issues

### Issue: HubSpot Returns 401 Unauthorized

**Fix:** Private App tokens (pat-na1-...) expire if revoked. Regenerate in HubSpot → Settings → Private Apps → [your app] → Rotate Token. Update n8n credential immediately.

### Issue: Deal Stage Switch Not Matching

**Symptom:** All deals fall to the fallback output.

**Fix:** HubSpot uses internal stage IDs (like `appointmentscheduled`) not the display label. In your Switch node, use the internal ID. Fetch all stage IDs from:
```
GET /crm/v3/pipelines/deals/{pipelineId}/stages
```

### Issue: Follow-up Emails Sending Duplicates

**Symptom:** Same contact receives the same email twice on consecutive days.

**Fix:** After sending, update a custom HubSpot property `last_followup_sequence_step` with the current step number. In the filter at the start of Workflow 2, also check `last_followup_sequence_step != currentStep`.

### Issue: Round-Robin Not Distributing Evenly

**Symptom:** Some reps receive no leads.

**Fix:** The owners API returns all users including inactive ones. Ensure you filter by `archived: false`. Also check that owners haven't been deleted (their IDs may persist in HubSpot but they won't appear in the owners list).

---

## Extensions

### 1. Predictive Scoring with AI

Replace the rule-based scoring function with an OpenAI call that analyzes the contact's LinkedIn bio, company website, and interaction history to generate a more nuanced score and buying intent assessment.

### 2. Meeting Booking Integration

When a deal moves to "Appointment Scheduled", automatically:
- Pull the meeting details from Calendly
- Create a Google Calendar event for the assigned rep
- Send prep materials to the rep via Slack DM

### 3. Competitive Intelligence

When a new deal is created, run a background research workflow:
- Search SerpAPI for recent news about the prospect company
- Check Crunchbase for funding status
- Summarize findings with OpenAI
- Attach as a note to the HubSpot contact

### 4. Email Sequence Personalization

Instead of template emails, generate each follow-up email with OpenAI using context from HubSpot:
- Previous interaction notes
- Company news
- Deal size and stage
- Rep's personal signature style

### 5. Revenue Forecasting

Each Friday alongside the pipeline report, generate a 30-day revenue forecast:
- Take all open deals with close dates in the next 30 days
- Weight by deal stage probability (custom or HubSpot default)
- Compare to last month's forecast vs. actual
- Post forecast chart link to Slack (use Quickchart.io)

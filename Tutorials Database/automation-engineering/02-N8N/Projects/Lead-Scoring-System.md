# Project: Lead Scoring System

## Overview

Build an automated lead scoring pipeline that: captures new leads from a form submission, enriches lead data using external APIs, scores the lead with AI, routes to the right sales rep based on score and territory, updates your CRM, and sends personalized outreach.

**What you'll learn:**
- Multi-source data enrichment
- AI scoring with structured outputs
- CRM integration (HubSpot/Salesforce/Pipedrive)
- Conditional routing and assignment logic
- Parallel workflow branches
- Handling external API failures gracefully

---

## System Architecture

```
┌────────────────────────────────────────────────────────────────┐
│                     Lead Scoring Pipeline                        │
│                                                                  │
│  Lead Sources:                                                  │
│    • Typeform / Tally → webhook                                 │
│    • HubSpot form → webhook                                     │
│    • LinkedIn Lead Gen → webhook                                │
│                                                                  │
│  ┌──────────────────────────────────────────────────────────┐  │
│  │                    Enrichment Phase                        │  │
│  │                                                            │  │
│  │   Clearbit/Apollo API → company data, funding, size      │  │
│  │   LinkedIn (scrape or API) → job title validation        │  │
│  │   BuiltWith/Wappalyzer → technology stack               │  │
│  │   Hunter.io → email verification                         │  │
│  └──────────────────────────────────────────────────────────┘  │
│                    │                                             │
│                    ▼                                             │
│  ┌──────────────────────────────────────────────────────────┐  │
│  │                     AI Scoring Phase                      │  │
│  │                                                            │  │
│  │   Score 1-100 based on:                                   │  │
│  │   • Ideal Customer Profile (ICP) match                   │  │
│  │   • Company size & funding                               │  │
│  │   • Decision-maker vs. user role                         │  │
│  │   • Technology stack compatibility                       │  │
│  │   • Intent signals                                       │  │
│  └──────────────────────────────────────────────────────────┘  │
│                    │                                             │
│         ┌──────────┼──────────┐                                 │
│         ▼          ▼          ▼                                 │
│    Hot (75+)  Warm (50-74) Cold (< 50)                         │
│    Fast track  Nurture    Drip sequence                         │
│    to AE       campaign                                         │
└────────────────────────────────────────────────────────────────┘
```

---

## Prerequisites

- n8n (cloud or self-hosted)
- Clearbit API key (or Apollo.io)
- OpenAI or Anthropic API key
- CRM credentials (HubSpot, Salesforce, or Pipedrive)
- Gmail or SMTP credential
- Slack Bot Token
- Google Sheets credential (for logging)

---

## Step 1: Webhook Trigger (Form Submission)

**Node: Webhook**
```
Method: POST
Path: /leads/new
Authentication: Header Auth (X-Form-Secret)
Response Mode: Immediately
Response Body: { "received": true }
```

**Expected form payload:**
```json
{
  "firstName": "Sarah",
  "lastName": "Johnson",
  "email": "sarah.johnson@techcorp.io",
  "company": "TechCorp",
  "jobTitle": "Head of Engineering",
  "companySize": "201-500",
  "useCase": "We need to automate our onboarding process",
  "website": "https://techcorp.io",
  "phone": "+1-555-0123",
  "utmSource": "google",
  "utmMedium": "cpc",
  "utmCampaign": "engineering-automation"
}
```

---

## Step 2: Normalize & Validate Lead Data

**Node: Code (Normalize Lead)**
```javascript
const raw = $input.first().json.body;

// Email validation
const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
if (!emailRegex.test(raw.email)) {
  throw new Error(`Invalid email: ${raw.email}`);
}

// Detect free email providers (usually lower-quality leads)
const freeProviders = ['gmail.com', 'yahoo.com', 'hotmail.com', 'outlook.com'];
const domain = raw.email.split('@')[1].toLowerCase();
const isFreeEmail = freeProviders.includes(domain);

// Normalize company website
let website = raw.website || '';
if (website && !website.startsWith('http')) {
  website = 'https://' + website;
}

const lead = {
  id: `lead_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
  createdAt: new Date().toISOString(),
  firstName: (raw.firstName || '').trim(),
  lastName: (raw.lastName || '').trim(),
  fullName: `${raw.firstName || ''} ${raw.lastName || ''}`.trim(),
  email: raw.email.toLowerCase().trim(),
  company: (raw.company || '').trim(),
  jobTitle: (raw.jobTitle || '').trim(),
  companySize: raw.companySize || 'unknown',
  useCase: raw.useCase || '',
  website,
  phone: raw.phone || '',
  domain,
  isFreeEmail,
  source: {
    utmSource: raw.utmSource || 'direct',
    utmMedium: raw.utmMedium || '',
    utmCampaign: raw.utmCampaign || ''
  }
};

return [{ json: lead }];
```

---

## Step 3: Enrich Lead Data

Run enrichment calls in parallel to save time.

### Branch A: Clearbit Company Enrichment

**Node: HTTP Request (Clearbit)**
```
Method: GET
URL: https://company.clearbit.com/v2/companies/find?domain={{ $json.domain }}
Authentication: Basic Auth
  Username: {{ $env.CLEARBIT_API_KEY }}
  Password: (empty)
Options:
  On Error: Continue
```

### Branch B: Email Verification (Hunter.io)

**Node: HTTP Request (Hunter)**
```
Method: GET
URL: https://api.hunter.io/v2/email-verifier?email={{ $json.email }}&api_key={{ $env.HUNTER_API_KEY }}
Options:
  On Error: Continue
```

### Merge Enrichment Results

**Node: Merge (Merge By Position)**

**Node: Code (Combine Enrichment)**
```javascript
const lead = $items("Normalize Lead")[0].json;
const clearbitData = $items("Clearbit")[0].json;
const hunterData = $items("Hunter")[0].json;

// Extract useful Clearbit fields safely
const company = {};
if (!clearbitData.error && clearbitData.name) {
  company.enrichedName = clearbitData.name;
  company.employees = clearbitData.metrics?.employees;
  company.annualRevenue = clearbitData.metrics?.annualRevenue;
  company.funding = clearbitData.crunchbase?.handle ? 'known' : 'unknown';
  company.industry = clearbitData.category?.industry;
  company.subIndustry = clearbitData.category?.subIndustry;
  company.techStack = clearbitData.tech || [];
  company.country = clearbitData.geo?.country;
  company.enriched = true;
} else {
  company.enriched = false;
}

// Email verification
const emailStatus = hunterData.data?.status || 'unknown';
const emailVerified = emailStatus === 'valid';

return [{
  json: {
    ...lead,
    company: { ...lead, ...company },
    emailVerified,
    emailStatus
  }
}];
```

---

## Step 4: AI Lead Scoring

**Node: Anthropic Chat Model (or OpenAI)**
```
Model: claude-haiku-3 (fast, cheap for scoring)

System Prompt:
  You are a B2B SaaS lead scoring specialist.

  Our Ideal Customer Profile (ICP):
  - Company size: 50-1000 employees
  - Industry: Technology, SaaS, E-commerce, FinTech
  - Role: VP/Director/Manager level in Engineering, Operations, or IT
  - Pain point: Process automation, workflow efficiency
  - Tech stack: Uses Zapier/Make (shows automation maturity)

  Score the lead 0-100 and return ONLY valid JSON:
  {
    "score": 0-100,
    "tier": "hot" | "warm" | "cold" | "disqualified",
    "icpMatch": 0.0-1.0,
    "reasoning": "2-3 sentence explanation",
    "strengths": ["list", "of", "positive", "signals"],
    "weaknesses": ["list", "of", "concerns"],
    "recommendedAction": "immediate_outreach" | "nurture" | "drip_sequence" | "disqualify",
    "personalizationHook": "one compelling thing to mention in outreach",
    "estimatedDealSize": "small" | "mid" | "enterprise",
    "urgencySignals": ["any signals suggesting urgency"]
  }

User:
  Lead information:
  {{ JSON.stringify($json, null, 2) }}
```

**Node: Code (Parse Score)**
```javascript
const item = $input.first().json;

let scoring;
try {
  const text = item.response.text.replace(/```json\n?|\n?```/g, '').trim();
  scoring = JSON.parse(text);
} catch (e) {
  // Fallback scoring if AI response is malformed
  scoring = {
    score: 30,
    tier: 'warm',
    icpMatch: 0.5,
    reasoning: 'Scoring unavailable — manual review needed',
    recommendedAction: 'nurture',
    estimatedDealSize: 'mid'
  };
}

return [{ json: { ...item, scoring } }];
```

---

## Step 5: Route by Score

**Node: Switch (Route by Tier)**
```
Cases:
  Case 1: {{ $json.scoring.tier === 'disqualified' }}    → Disqualify path
  Case 2: {{ $json.scoring.score >= 75 }}                → HOT path
  Case 3: {{ $json.scoring.score >= 50 }}                → WARM path
  Default:                                                → COLD path
```

---

## Step 6: HOT Lead Path (Score 75+)

### Assign to Sales Rep

**Node: Code (Assign Sales Rep)**
```javascript
const lead = $input.first().json;

// Assignment rules by territory/vertical
const assignmentRules = [
  { territory: 'APAC', rep: 'sarah@company.com', slackId: 'U12345' },
  { territory: 'EMEA', rep: 'marco@company.com', slackId: 'U23456' },
  { territory: 'NA-West', rep: 'alex@company.com', slackId: 'U34567' },
  { territory: 'NA-East', rep: 'jordan@company.com', slackId: 'U45678' },
];

// Round-robin fallback
const staticData = $getWorkflowStaticData('global');
const rrIndex = (staticData.rrIndex || 0) % assignmentRules.length;
staticData.rrIndex = rrIndex + 1;

// Determine territory from country
const country = lead.company?.country || '';
let territory = 'NA-East';  // default
if (['AU', 'NZ', 'JP', 'SG', 'IN'].includes(country)) territory = 'APAC';
if (['GB', 'DE', 'FR', 'NL', 'SE'].includes(country)) territory = 'EMEA';

const rule = assignmentRules.find(r => r.territory === territory) || assignmentRules[rrIndex];

return [{ json: { ...lead, assignedRep: rule.rep, assignedRepSlack: rule.slackId, territory } }];
```

### Alert Rep on Slack

**Node: Slack**
```
Channel: direct message to {{ $json.assignedRepSlack }}
Message: |
  🔥 *HOT LEAD* — Score {{ $json.scoring.score }}/100
  *Company:* {{ $json.company }}
  *Contact:* {{ $json.fullName }}, {{ $json.jobTitle }}
  *Email:* {{ $json.email }}
  *Why they're hot:* {{ $json.scoring.personalizationHook }}
  *Recommended action:* {{ $json.scoring.recommendedAction }}

  <https://crm.company.com/leads/{{ $json.id }}|View in CRM>
```

### Generate Personalized Outreach Email

**Node: OpenAI (Draft Email)**
```
System: |
  You are an expert B2B sales writer. Write personalized cold outreach emails
  that feel genuine, reference specific details about the prospect, and
  focus on business value. Keep emails under 150 words. No clichés.

User: |
  Write a personalized first-touch email for this lead:

  Name: {{ $json.fullName }}
  Company: {{ $json.company }}
  Title: {{ $json.jobTitle }}
  Use Case They Mentioned: {{ $json.useCase }}
  Personalization Hook: {{ $json.scoring.personalizationHook }}
  Company Industry: {{ $json.company.industry }}

  Our product helps engineering teams automate workflows.
  From: Alex Chen (AE)
  CTA: 20-minute call this week
```

---

## Step 7: Create/Update CRM Record

**Node: HubSpot (Create or Update Contact)**
```
Operation: Upsert (create if not exists, update if exists)
Match On: email
Properties:
  firstname: {{ $json.firstName }}
  lastname: {{ $json.lastName }}
  email: {{ $json.email }}
  company: {{ $json.company }}
  jobtitle: {{ $json.jobTitle }}
  lead_score: {{ $json.scoring.score }}
  lead_tier: {{ $json.scoring.tier }}
  lead_source: {{ $json.source.utmSource }}
  lead_source_detail: {{ $json.source.utmCampaign }}
  assigned_rep: {{ $json.assignedRep }}
  hs_lead_status: NEW
```

**For Pipedrive:**
```
Node: Pipedrive (Create Person)
  Name: {{ $json.fullName }}
  Email: {{ $json.email }}
  Org Name: {{ $json.company }}
  Custom Field "Lead Score": {{ $json.scoring.score }}
  Visible To: {{ $json.assignedRep }}
```

---

## Step 8: Log to Google Sheets

**Node: Google Sheets (Append Row)**
```
Spreadsheet: Lead Tracking
Sheet: All Leads
Row:
  lead_id: {{ $json.id }}
  created_at: {{ $json.createdAt }}
  full_name: {{ $json.fullName }}
  email: {{ $json.email }}
  company: {{ $json.company }}
  job_title: {{ $json.jobTitle }}
  score: {{ $json.scoring.score }}
  tier: {{ $json.scoring.tier }}
  enriched: {{ $json.company.enriched }}
  email_verified: {{ $json.emailVerified }}
  assigned_rep: {{ $json.assignedRep }}
  utm_source: {{ $json.source.utmSource }}
  utm_campaign: {{ $json.source.utmCampaign }}
```

---

## Step 9: WARM Lead — Nurture Sequence

For warm leads (score 50-74), enroll in a drip campaign:

**Node: HTTP Request (Add to Email Sequence)**
```
Method: POST
URL: https://api.mailerlite.com/api/v2/subscribers
Headers:
  X-MailerLite-ApiKey: {{ $env.MAILERLITE_API_KEY }}
Body:
{
  "email": "{{ $json.email }}",
  "name": "{{ $json.fullName }}",
  "fields": {
    "company": "{{ $json.company }}",
    "score": "{{ $json.scoring.score }}"
  },
  "groups": ["{{ $env.NURTURE_GROUP_ID }}"]
}
```

---

## Step 10: COLD Lead — Drip Sequence

For cold leads (score < 50), add to monthly newsletter only:

**Node: HTTP Request (Add to Newsletter)**
```
// Same pattern, different group ID
groups: ["{{ $env.NEWSLETTER_GROUP_ID }}"]
```

---

## Testing

### Test Scenarios

```bash
# HOT lead (enterprise, decision maker)
curl -X POST https://your-n8n.com/webhook/leads/new \
  -H "X-Form-Secret: your_secret" \
  -H "Content-Type: application/json" \
  -d '{
    "firstName": "Sarah",
    "lastName": "Johnson",
    "email": "sjohnson@bigtech.io",
    "company": "BigTech",
    "jobTitle": "VP of Engineering",
    "companySize": "501-1000",
    "useCase": "Automate our entire DevOps pipeline",
    "website": "https://bigtech.io"
  }'

# COLD lead (free email, junior role)
curl -X POST https://your-n8n.com/webhook/leads/new \
  -H "X-Form-Secret: your_secret" \
  -H "Content-Type: application/json" \
  -d '{
    "firstName": "John",
    "lastName": "Doe",
    "email": "john.doe@gmail.com",
    "company": "Unknown",
    "jobTitle": "Intern",
    "companySize": "1-10",
    "useCase": "just exploring"
  }'
```

---

## Monitoring & KPIs

Set up a weekly reporting workflow:

```
Schedule (Monday 8am)
    │
    ▼
Google Sheets: read last 7 days of leads
    │
    ▼
Code: calculate metrics
  - Total leads
  - Hot / Warm / Cold distribution
  - Average score
  - Enrichment success rate
  - Top utm sources
    │
    ▼
Slack #sales-ops: weekly summary
```

**Key metrics to track:**

| Metric | Formula | Target |
|---|---|---|
| Hot lead rate | hot / total | > 20% |
| Enrichment rate | enriched / total | > 70% |
| Score accuracy | confirmed fits / hot leads | > 60% |
| Response time | time from submission to Slack alert | < 5 min |

---

## Enhancements

1. **Re-score on CRM activity** — if lead opens 5 emails, increase score and move tier
2. **Competitor detection** — check job title against known competitors, auto-disqualify
3. **Intent data integration** — pull from Bombora or G2 for account-level signals
4. **A/B test outreach emails** — randomly vary subject lines, track reply rates
5. **Score decay** — reduce score for leads that haven't engaged in 30 days

---

## Further Reading

- [HubSpot API](https://developers.hubspot.com/docs/api/crm/contacts)
- [Clearbit API](https://clearbit.com/docs)
- [Apollo.io API](https://apolloio.github.io/apollo-api-docs/)
- [Lead scoring best practices](https://www.salesforce.com/blog/lead-scoring/)

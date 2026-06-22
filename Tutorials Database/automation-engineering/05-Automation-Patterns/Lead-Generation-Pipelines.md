# Lead Generation Pipelines

## Concept Explanation

A lead generation pipeline is an automated system that captures potential customer interest, enriches that data with additional context, scores leads based on their fit and intent, routes them to the right team or tool, and nurtures them until they are ready to buy. Every step after "someone showed interest" can — and should — be automated.

Lead generation automation transforms sales from a manual, reactive process into a systematic, scalable machine. A well-built pipeline means sales reps only talk to qualified leads, marketing teams know which channels perform, and no lead falls through the cracks.

**The pipeline covers:**
- **Capture**: Forms, chatbots, LinkedIn, cold email responses, webinar signups, content downloads
- **Enrichment**: Adding company size, revenue, tech stack, LinkedIn data to a bare email address
- **Scoring**: Ranking leads by their likelihood to convert
- **Routing**: Sending the right lead to the right person or workflow
- **Nurturing**: Automated follow-up sequences until ready to hand off to sales

---

## Internal Working

```
LEAD ENTRY POINTS:
  Web form → webhook → pipeline ingestion
  LinkedIn scrape → API → pipeline ingestion
  Cold email reply → email parser → pipeline ingestion
  Ad conversion → ad platform webhook → pipeline ingestion

PIPELINE STAGES:
  1. Deduplicate (is this lead already in CRM?)
  2. Enrich (add company, title, phone from enrichment APIs)
  3. Validate (is this a real business email? valid phone?)
  4. Score (fit score + intent score = total lead score)
  5. Route (score-based: hot → SDR, warm → sequence, cold → nurture)
  6. Notify (Slack alert to assigned rep, CRM entry created)
  7. Nurture (automated email sequence starts)
```

---

## Visual Diagram

### Architecture Diagram

```
┌─────────────────────────────────────────────────────────────────────┐
│                    LEAD GENERATION PIPELINE                          │
└─────────────────────────────────────────────────────────────────────┘

 CAPTURE CHANNELS
 ┌─────────────┐  ┌─────────────┐  ┌─────────────┐  ┌─────────────┐
 │  Web Form   │  │  LinkedIn   │  │   Cold      │  │  Webinar    │
 │  (Typeform) │  │  Lead Gen   │  │   Email     │  │  Signup     │
 └──────┬──────┘  └──────┬──────┘  └──────┬──────┘  └──────┬──────┘
        │                │                │                │
        └────────────────┴────────────────┴────────────────┘
                                  │
                          ┌───────▼────────┐
                          │  Lead Ingestion │
                          │  (n8n Webhook) │
                          └───────┬────────┘
                                  │
                    ┌─────────────▼──────────────┐
                    │      DEDUPLICATION          │
                    │  Check CRM / MongoDB by     │
                    │  email + domain             │
                    └──────────┬─────────────────┘
                        │             │
                   New Lead       Existing Lead
                        │             │
                        │         [Update Record]
                        ▼
                ┌───────────────┐
                │  ENRICHMENT   │
                │  Clearbit     │
                │  Hunter.io    │
                │  Apollo.io    │
                └───────┬───────┘
                        │
                ┌───────▼───────┐
                │  VALIDATION   │
                │  Email valid? │
                │  Company real?│
                └───────┬───────┘
                        │
                ┌───────▼───────┐
                │   SCORING     │
                │  Fit: 0-50    │
                │  Intent: 0-50 │
                │  Total: 0-100 │
                └───────┬───────┘
                        │
            ┌───────────┼───────────┐
         Hot (70+)  Warm (40-69) Cold (<40)
            │           │           │
            ▼           ▼           ▼
        [SDR Alert] [Sequence]  [Newsletter]
        [CRM Task]  [Email 1]   [Retarget Ad]
```

### Scoring Workflow

```
LEAD ARRIVES
     │
     ▼
[Calculate Fit Score]
  + Company size matches ICP?      +20
  + Industry in target list?       +15
  + Title is decision maker?       +10
  + Tech stack uses our tools?     +5
  Total possible: 50

     │
     ▼
[Calculate Intent Score]
  + Visited pricing page?          +20
  + Downloaded case study?         +15
  + Opened last 3 emails?          +10
  + Attended webinar?              +5
  Total possible: 50

     │
     ▼
[Total Score = Fit + Intent]
  70-100: HOT   → Immediate SDR follow-up (24h SLA)
  40-69:  WARM  → Automated nurture sequence (7-touch)
  0-39:   COLD  → Newsletter + retargeting only
```

---

## Real World Example

**SaaS B2B Lead Machine**

A SaaS company selling project management software runs this pipeline:

1. Visitor fills out a "Free Trial" form on the website
2. Webhook fires to n8n
3. n8n calls Clearbit to enrich the email with company data
4. Checks HubSpot — is this person already a contact?
5. If new: creates HubSpot contact with enriched data
6. Scores based on company size (ICP: 50-500 employees) and title (ICP: VP, Director, Manager)
7. Hot leads (score ≥ 70): Slack message to assigned SDR with one-click "Call Now" link
8. Warm leads: Enrolls in 5-email onboarding sequence
9. Cold leads: Added to newsletter segment only

Result: SDRs only handle leads they can actually close. Warm leads get nurtured automatically. Cold leads stay in the database for future campaigns.

---

## Business Example

**Real Estate Lead Pipeline**

```
Channels:
  - Zillow lead ads
  - Facebook real estate ads
  - Open house sign-in sheets (digitized via Typeform)

Capture:
  - All three channels post to the same n8n webhook
  - Webhook normalizes fields across sources

Enrich:
  - Cross-reference with public property records
  - Check if lead already exists by phone number

Score:
  - Pre-approved for mortgage?   +30
  - Timeline under 90 days?      +25
  - Looking in target zip codes? +20
  - Budget matches listings?     +25

Route:
  - Score 75+: Immediately assigned to senior agent + SMS sent
  - Score 40-74: 3-day automated text sequence from agent
  - Score <40: Monthly market update email list

Business Impact:
  - Agents used to respond to all leads equally — now they focus on the top 20% that close 80% of deals
  - Response time to hot leads: reduced from 4 hours to 8 minutes
```

---

## Technical Example

### n8n-style Lead Pipeline Logic in Node.js

```javascript
// lead-pipeline.js
const axios = require('axios');
const { MongoClient } = require('mongodb');

class LeadPipeline {
  constructor(config) {
    this.config = config;
  }

  // Step 1: Normalize incoming lead from any source
  normalize(rawLead, source) {
    return {
      email: rawLead.email?.toLowerCase().trim(),
      first_name: rawLead.first_name || rawLead.firstName || rawLead.name?.split(' ')[0],
      last_name: rawLead.last_name || rawLead.lastName || rawLead.name?.split(' ')[1],
      company: rawLead.company || rawLead.company_name,
      phone: rawLead.phone?.replace(/\D/g, ''), // digits only
      source,
      captured_at: new Date()
    };
  }

  // Step 2: Enrich with Clearbit
  async enrich(lead) {
    try {
      const res = await axios.get(`https://person.clearbit.com/v2/combined/find`, {
        params: { email: lead.email },
        headers: { Authorization: `Bearer ${this.config.clearbitKey}` }
      });
      return {
        ...lead,
        company_size: res.data.company?.metrics?.employees,
        company_industry: res.data.company?.category?.industry,
        job_title: res.data.person?.employment?.title,
        linkedin_url: res.data.person?.linkedin?.handle,
        enriched: true
      };
    } catch {
      return { ...lead, enriched: false };
    }
  }

  // Step 3: Validate email (basic MX record check via abstract API)
  async validate(lead) {
    try {
      const res = await axios.get('https://emailvalidation.abstractapi.com/v1/', {
        params: { api_key: this.config.abstractKey, email: lead.email }
      });
      return {
        ...lead,
        email_valid: res.data.is_valid_format?.value && res.data.is_mx_found?.value
      };
    } catch {
      return { ...lead, email_valid: null };
    }
  }

  // Step 4: Score the lead
  score(lead) {
    let fitScore = 0;
    let intentScore = 0;

    // Fit scoring
    const size = lead.company_size || 0;
    if (size >= 50 && size <= 500) fitScore += 20;
    else if (size > 500) fitScore += 10;

    const targetTitles = ['vp', 'director', 'manager', 'head', 'chief', 'cto', 'ceo'];
    if (targetTitles.some(t => lead.job_title?.toLowerCase().includes(t))) fitScore += 15;

    const targetIndustries = ['software', 'saas', 'technology', 'fintech'];
    if (targetIndustries.some(i => lead.company_industry?.toLowerCase().includes(i))) fitScore += 15;

    // Intent scoring (from form fields)
    if (lead.timeline === 'immediately') intentScore += 25;
    else if (lead.timeline === '1-3 months') intentScore += 15;

    if (lead.budget_range === '$10k+') intentScore += 25;

    return {
      ...lead,
      fit_score: fitScore,
      intent_score: intentScore,
      total_score: fitScore + intentScore,
      lead_tier: (fitScore + intentScore) >= 70 ? 'hot' :
                 (fitScore + intentScore) >= 40 ? 'warm' : 'cold'
    };
  }

  // Step 5: Route based on tier
  async route(lead, db) {
    if (lead.lead_tier === 'hot') {
      // Notify SDR via Slack
      await axios.post(this.config.slackWebhook, {
        text: `🔥 Hot Lead: ${lead.first_name} ${lead.last_name} from ${lead.company}\n` +
              `Score: ${lead.total_score} | Title: ${lead.job_title}\n` +
              `Email: ${lead.email}`
      });
      // Create CRM task
      await this.createCRMContact(lead);
    } else if (lead.lead_tier === 'warm') {
      // Enroll in email sequence
      await this.enrollInSequence(lead, 'warm_nurture_7_day');
    } else {
      // Add to newsletter list only
      await this.addToList(lead, 'newsletter');
    }
  }

  async process(rawLead, source) {
    const client = new MongoClient(this.config.mongoUri);
    try {
      await client.connect();
      const db = client.db('leads');

      // Deduplication check
      const normalized = this.normalize(rawLead, source);
      const existing = await db.collection('leads').findOne({ email: normalized.email });
      if (existing) {
        console.log(`Duplicate lead: ${normalized.email}`);
        return;
      }

      // Pipeline
      const enriched = await this.enrich(normalized);
      const validated = await this.validate(enriched);
      const scored = this.score(validated);

      // Save to DB
      await db.collection('leads').insertOne(scored);

      // Route
      await this.route(scored, db);

      console.log(`Lead processed: ${scored.email} | Tier: ${scored.lead_tier} | Score: ${scored.total_score}`);
    } finally {
      await client.close();
    }
  }
}
```

---

## Step By Step Implementation (n8n)

**Step 1: Webhook Node**
- Create a webhook endpoint that all your capture channels POST to
- Test with Postman to confirm you receive the lead payload

**Step 2: Normalize Fields (Code Node)**
- Map different field names from different sources to a unified schema
- Lowercase and trim all string fields

**Step 3: Deduplication (MongoDB Node)**
- Query leads collection by email
- Route to "New Lead" or "Update Existing" branch

**Step 4: Enrich (HTTP Request to Clearbit/Apollo)**
- Pass email to enrichment API
- Merge returned data into lead object
- Handle API errors with a default empty enrichment

**Step 5: Score (Code Node)**
- Implement scoring logic as JavaScript
- Output lead_tier: hot/warm/cold

**Step 6: Route (Switch Node)**
- Branch on lead_tier
- Hot: Slack notification + CRM contact creation
- Warm: Add to email sequence
- Cold: Add to newsletter list

**Step 7: Save (MongoDB Node)**
- Insert the complete enriched, scored, routed lead record

---

## Practice Exercises

1. **Basic**: Build a webhook that accepts lead form submissions and saves them to MongoDB with a timestamp and source field.

2. **Intermediate**: Add email deduplication — if the email already exists in MongoDB, update the record instead of creating a new one.

3. **Advanced**: Build a scoring engine that awards points based on company size, title keywords, and page views (pulled from a separate analytics collection). Implement the hot/warm/cold routing.

4. **Multi-channel**: Create a single n8n webhook that normalizes leads from three different sources (Typeform, LinkedIn Lead Gen Form export CSV, and a custom web form), each with different field names.

5. **Reporting**: Build a daily lead report that counts leads by tier, source, and day, and posts the summary to Slack every morning at 9am.

---

## Interview Questions

**Q: How do you prevent duplicate leads in a pipeline?**
A: Deduplicate on a natural key — typically email address, sometimes email + company domain for B2B. Query your CRM/database before inserting. Use a unique index on the email field to prevent race conditions in concurrent processing.

**Q: What is lead scoring and what signals do you use?**
A: Lead scoring assigns numerical values to leads based on fit (matches your ideal customer profile) and intent (behavioral signals like page visits, email opens, content downloads). Common fit signals: company size, industry, job title. Common intent signals: pricing page visits, demo requests, email engagement.

**Q: How do you handle enrichment API failures?**
A: Fail gracefully — store the lead with a flag `enriched: false` and process them later. Set up a retry queue for failed enrichments. Don't block lead capture on enrichment availability.

**Q: What's the difference between a lead and an opportunity?**
A: A lead is an unqualified contact who has shown initial interest. An opportunity (or deal) is a lead that has been qualified — confirmed budget, authority, need, and timeline (BANT). The pipeline converts leads into opportunities through qualification.

---

## Common Mistakes

- Capturing leads without enriching them — reps waste time researching basic company info
- No deduplication — SDRs get the same lead multiple times from different channels
- Binary routing (hot/cold only) — a warm nurture track converts leads that would otherwise be discarded
- Not tracking lead source — you never know which channels ROI
- Sending too many emails to cold leads — destroys domain reputation
- Scoring without testing — validate that your scoring model actually correlates with conversion

---

## Best Practices

- Normalize all leads to one schema at capture time
- Enrich immediately — enriched leads get 3x higher response rates
- Score on both fit AND intent — fit alone misses ready buyers
- Route hot leads within 5 minutes — speed to lead matters enormously
- Always capture the source/channel — it's your most valuable attribution data
- Store original raw payload alongside normalized data for debugging
- Set up a dead-letter queue for leads that fail processing

---

## Further Reading

- Aaron Ross "Predictable Revenue" — the SDR model that underlies most B2B lead pipelines
- Clearbit enrichment docs — clearbit.com/docs
- HubSpot Lead Scoring guide — blog.hubspot.com
- Apollo.io API documentation for enrichment + sequences
- n8n Lead Generation workflow templates — n8n.io/workflows/categories/lead-generation

# CRM Automation

## Concept Explanation

CRM (Customer Relationship Management) automation turns your CRM from a manual data entry system into a living, breathing record of every customer interaction — updated automatically, routed intelligently, and used to drive next actions without human intervention.

Most CRM failures are not tool failures — they're process failures. Sales reps don't update records because it's tedious. Managers don't trust the data because it's stale. Automation solves this by making the CRM update itself based on real events: emails sent, calls made, meetings booked, deals moved, invoices paid.

**Core CRM automation categories:**
- **Contact Management**: Auto-creating, updating, and merging contacts from multiple sources
- **Activity Logging**: Automatically capturing emails, calls, meetings, and notes
- **Deal Tracking**: Moving deals through pipeline stages based on events
- **Task Automation**: Creating follow-up tasks, reminders, and assignments
- **Pipeline Automation**: Enforcing stage requirements, calculating deal health
- **Integration**: Syncing CRM data with billing, support, marketing, and analytics tools

---

## Internal Working

```
TRIGGER EVENTS (what kicks off automation):
  Contact creation → enrich + assign + notify
  Email sent/received → log activity + schedule follow-up
  Deal stage change → notify team + trigger next action
  Deal closed won → trigger billing + onboarding + announce
  Deal closed lost → log reason + start winback sequence
  Inactivity detected → escalate + alert rep

CRM DATA MODEL:
  Contact ──< Activities (calls, emails, meetings)
  Contact ──< Deals
  Contact >── Company
  Deal ──< Line Items
  Deal >── Owner (rep)
  Deal >── Pipeline Stage
```

---

## Visual Diagram

### Architecture Diagram

```
┌─────────────────────────────────────────────────────────────────┐
│                      CRM AUTOMATION HUB                          │
└─────────────────────────────────────────────────────────────────┘

 INPUT SYSTEMS                                    OUTPUT SYSTEMS
 ┌───────────┐                                   ┌──────────────┐
 │  Gmail /  │──── Email parsed ─────────────►  │ Activity Log │
 │  Outlook  │                                   └──────────────┘
 └───────────┘                                   ┌──────────────┐
 ┌───────────┐                                   │   Deal       │
 │  Calendly │──── Meeting booked ───────────►  │   Update     │
 │  (calendar│                                   └──────────────┘
 └───────────┘     ┌─────────────────────┐      ┌──────────────┐
 ┌───────────┐     │                     │      │  Slack       │
 │  Lead     │────►│   n8n / Automation  │─────►│  Notification│
 │  Form     │     │       Engine        │      └──────────────┘
 └───────────┘     │                     │      ┌──────────────┐
 ┌───────────┐     │  Rules & Triggers   │─────►│  HubSpot /   │
 │  Stripe   │────►│  ─────────────────  │      │  Salesforce  │
 │  (payment)│     │  • Stage changes    │      │  CRM Update  │
 └───────────┘     │  • Assignment logic │      └──────────────┘
 ┌───────────┐     │  • Notifications    │      ┌──────────────┐
 │  Support  │────►│  • Task creation    │─────►│  Billing     │
 │  (Zendesk)│     │  • Enrichment       │      │  (Stripe)    │
 └───────────┘     └─────────────────────┘      └──────────────┘
```

### Deal Pipeline Automation Flow

```
DEAL STAGE: PROSPECT
     │
     │ [Trigger: Demo scheduled in Calendly]
     ▼
DEAL STAGE: DEMO SCHEDULED
     │ → Auto: Create "Prepare demo" task for rep
     │ → Auto: Send confirmation email to prospect
     │ → Auto: Slack notify sales manager
     │
     │ [Trigger: Demo completed (manually updated by rep)]
     ▼
DEAL STAGE: PROPOSAL
     │ → Auto: Generate proposal from template
     │ → Auto: Set close date = today + 30 days
     │ → Auto: Schedule 7-day follow-up task
     │
     │ [Trigger: Proposal viewed (DocuSign read receipt)]
     ▼
DEAL STAGE: NEGOTIATION
     │ → Auto: Notify manager if deal > $10k
     │ → Auto: Enable "Discount Approval" workflow if requested
     │
     │ [Trigger: Contract signed (DocuSign webhook)]
     ▼
DEAL STAGE: CLOSED WON ──► [Celebrate in Slack]
     │                      [Create Stripe subscription]
     │                      [Create onboarding project]
     │                      [Send welcome email]
     └──────────────────────[Add to customer success CRM]

     OR

DEAL STAGE: CLOSED LOST ──► [Log lost reason]
     │                       [Start 90-day winback sequence]
     │                       [Update forecast]
     └───────────────────────[Notify manager]
```

---

## Real World Example

**Software Agency CRM Automation**

A software agency uses HubSpot as their CRM. Before automation: reps spent 2 hours/day on data entry. After:

- **Lead arrives from web form** → Contact auto-created in HubSpot → Enriched with Clearbit → Assigned to rep based on round-robin → Rep notified in Slack
- **Rep sends email via Gmail** → HubSpot's Gmail extension logs it as an activity automatically
- **Client books discovery call** → Calendly webhook fires → HubSpot deal created at "Discovery" stage → Pre-call questionnaire sent to client
- **Discovery call ends** → Rep marks outcome in HubSpot mobile app → If qualified: moves to "Proposal" stage → Proposal task created
- **Contract signed** → DocuSign webhook → Deal moves to "Closed Won" → Stripe subscription created → Project in Asana created → Finance notified

---

## Business Example

**Real Estate CRM**

```
Contact Sources:
  Zillow (lead form) + Facebook ads + Open house sign-ins

Automation Rules:

ON CONTACT CREATED:
  → Enrich with property interest data
  → Assign to agent based on zip code territory
  → Send "Thanks for reaching out" text within 2 min
  → Create "Initial contact" task (24h SLA)

ON FIRST MEETING BOOKED:
  → Move deal to "Active Buyer" stage
  → Send agent prep sheet with client's stated criteria
  → Schedule 3-day check-in task if no meeting notes added

ON OFFER SUBMITTED:
  → Alert broker for review
  → Notify lending partner
  → Set SLA tracker (72h response expected)

ON CLOSED WON:
  → Log commission to accounting system
  → Trigger 5-star review request (2 weeks post-close)
  → Start 90-day referral sequence ("Know anyone looking?")
  → Tag agent for performance reporting

ON DEAL STALE (no activity > 14 days):
  → Alert agent + manager
  → Auto-send "Just checking in" email template
  → Escalate to manager if still no activity at 21 days
```

---

## Technical Example

### HubSpot CRM Automation via API (Node.js)

```javascript
// crm-automation.js
const axios = require('axios');

const HUBSPOT_API = 'https://api.hubapi.com';
const headers = { Authorization: `Bearer ${process.env.HUBSPOT_TOKEN}` };

// Create or update a contact
async function upsertContact(email, properties) {
  try {
    // Search for existing
    const searchRes = await axios.post(`${HUBSPOT_API}/crm/v3/objects/contacts/search`, {
      filterGroups: [{
        filters: [{ propertyName: 'email', operator: 'EQ', value: email }]
      }]
    }, { headers });

    if (searchRes.data.total > 0) {
      const contactId = searchRes.data.results[0].id;
      await axios.patch(`${HUBSPOT_API}/crm/v3/objects/contacts/${contactId}`,
        { properties }, { headers });
      return { action: 'updated', id: contactId };
    } else {
      const createRes = await axios.post(`${HUBSPOT_API}/crm/v3/objects/contacts`,
        { properties: { email, ...properties } }, { headers });
      return { action: 'created', id: createRes.data.id };
    }
  } catch (err) {
    throw new Error(`Contact upsert failed: ${err.response?.data?.message || err.message}`);
  }
}

// Create a deal and associate with contact
async function createDeal(contactId, dealData) {
  // Create deal
  const dealRes = await axios.post(`${HUBSPOT_API}/crm/v3/objects/deals`, {
    properties: {
      dealname: dealData.name,
      amount: dealData.amount,
      dealstage: dealData.stage || 'appointmentscheduled',
      pipeline: dealData.pipeline || 'default',
      closedate: dealData.closeDate
    }
  }, { headers });

  const dealId = dealRes.data.id;

  // Associate deal with contact
  await axios.put(
    `${HUBSPOT_API}/crm/v3/objects/deals/${dealId}/associations/contacts/${contactId}/deal_to_contact`,
    {}, { headers }
  );

  return dealId;
}

// Log an activity (note/email/call)
async function logActivity(contactId, type, body) {
  const engagementTypes = {
    note: { type: 'NOTE', metadata: { body } },
    email: { type: 'EMAIL', metadata: { subject: body.subject, text: body.text, from: body.from } },
    call: { type: 'CALL', metadata: { body: body.notes, duration: body.duration * 1000 } }
  };

  await axios.post(`${HUBSPOT_API}/engagements/v1/engagements`, {
    engagement: { active: true, type: engagementTypes[type].type, timestamp: Date.now() },
    associations: { contactIds: [contactId] },
    metadata: engagementTypes[type].metadata
  }, { headers });
}

// Move deal to new stage and trigger downstream actions
async function moveDealStage(dealId, newStage) {
  await axios.patch(`${HUBSPOT_API}/crm/v3/objects/deals/${dealId}`, {
    properties: { dealstage: newStage }
  }, { headers });

  // Trigger downstream automations based on new stage
  const stageActions = {
    'closedwon': async () => {
      await notifySlack(`Deal ${dealId} CLOSED WON! 🎉`);
      await triggerOnboarding(dealId);
      await createStripeSubscription(dealId);
    },
    'closedlost': async () => {
      await notifySlack(`Deal ${dealId} closed lost.`);
      await startWinbackSequence(dealId);
    },
    'presentationscheduled': async () => {
      await createFollowUpTask(dealId, 'Send proposal', 3); // 3 days
    }
  };

  if (stageActions[newStage]) {
    await stageActions[newStage]();
  }
}

// Check for stale deals and escalate
async function checkStaleDealss() {
  const cutoffDate = new Date(Date.now() - 14 * 24 * 60 * 60 * 1000); // 14 days ago

  const res = await axios.post(`${HUBSPOT_API}/crm/v3/objects/deals/search`, {
    filterGroups: [{
      filters: [
        { propertyName: 'hs_lastmodifieddate', operator: 'LT', value: cutoffDate.getTime() },
        { propertyName: 'dealstage', operator: 'NOT_IN', value: ['closedwon', 'closedlost'] }
      ]
    }],
    properties: ['dealname', 'hubspot_owner_id', 'amount']
  }, { headers });

  for (const deal of res.data.results) {
    await notifySlack(
      `⚠️ Stale Deal: ${deal.properties.dealname} (${deal.properties.amount}) — no activity in 14+ days`
    );
  }
}
```

---

## Step By Step Implementation (n8n)

**Step 1: Connect Your CRM**
- Add HubSpot or Pipedrive credentials in n8n
- Test connection with a simple "Get Contact" operation

**Step 2: Lead-to-CRM Workflow**
- Trigger: Webhook (from web form)
- Node: HubSpot → Search Contact by email
- Branch: If exists → Update; If not → Create
- Node: HubSpot → Create Deal associated with contact
- Node: Slack → Notify assigned rep

**Step 3: Activity Logging Workflow**
- Trigger: Gmail (new email in/out matching customer email)
- Node: HubSpot → Find contact by email
- Node: HubSpot → Create Engagement (email activity)

**Step 4: Deal Stage Change Workflow**
- Trigger: HubSpot Trigger (deal stage changed)
- Node: Switch on new stage value
- Each branch: execute appropriate action (notify, create task, trigger billing)

**Step 5: Stale Deal Monitor**
- Trigger: Schedule (daily at 9am)
- Node: HubSpot → Search deals modified > 14 days ago
- Node: Slack → Post deal list to sales channel

---

## Practice Exercises

1. **Basic**: Build a workflow that creates a HubSpot contact when a Typeform is submitted, including first name, last name, email, and company.

2. **Intermediate**: Build a deal stage change handler — when a deal moves to "Proposal", automatically create a task for the deal owner with a 5-day due date.

3. **Advanced**: Build a stale deal detector that runs daily. Deals with no activity in 14 days get a Slack alert. Deals stale for 21+ days escalate to the manager and get a "check-in" email sent automatically.

4. **Integration**: When a deal is marked "Closed Won" in HubSpot, automatically create a new customer record in MongoDB, create a project in Asana, and post a celebration message to the #wins Slack channel.

5. **Reporting**: Build a weekly CRM health report that counts deals by stage, shows average deal age, and identifies the top 3 reps by deal volume.

---

## Interview Questions

**Q: How do you handle duplicate contacts in a CRM?**
A: Always search before creating. Use email as the primary deduplication key for individuals, domain for companies. Set up a merge workflow for near-duplicate detection (same name + company, different email). Most CRMs provide native deduplication tools; supplement with automation for cross-source deduplication.

**Q: What is a deal pipeline and why does stage automation matter?**
A: A pipeline is a sequence of stages representing the sales process. Stage automation enforces process consistency — ensuring every deal follows the same steps, triggers the right actions at each stage, and prevents deals from being forgotten. It also enables accurate forecasting by stage.

**Q: How do you automate activity logging without annoying salespeople?**
A: Use native integrations (Gmail, Outlook, phone dialers) that log automatically in the background. Require minimum data entry from reps — they should only enter information the system can't capture automatically (call notes, meeting outcomes). Make logging easy (mobile app, one-click buttons, voice notes).

**Q: What events should always trigger a CRM notification?**
A: Deal stage changes, deal assigned/reassigned, deal stale (no activity threshold), deal closed (won or lost), high-value contact page visits (if website tracking enabled), contract viewed/signed, and payment received/failed.

---

## Common Mistakes

- Creating new contacts instead of updating existing ones — CRM fills with duplicates
- Logging too much noise — every marketing email creates clutter; log only meaningful sales activities
- Not assigning owners — unowned contacts never get followed up
- Forgetting the "closed lost" workflow — 20-30% of closed lost deals can be won 6-12 months later
- Making automation too rigid — reps will work around rules they can't follow
- Not testing webhooks — CRM webhooks often have subtle payload differences across versions

---

## Best Practices

- Treat your CRM as the source of truth — all other systems sync to it, not away from it
- Every contact needs an owner — unowned = unworked
- Build "last activity" monitoring into every pipeline
- Log the minimum required for context, not every interaction
- Use deal naming conventions that make reports readable
- Build closed-lost reason as a required field — it's your most valuable feedback
- Version control your automation logic — CRM workflows change and you need rollback ability

---

## Further Reading

- HubSpot CRM API docs — developers.hubspot.com/docs/api
- Pipedrive API documentation — pipedrive.com/en/api
- "The Sales Acceleration Formula" by Mark Roberge
- n8n HubSpot integration guide — docs.n8n.io/integrations/builtin/app-nodes/n8n-nodes-base.hubspot
- Salesforce Apex Triggers documentation for advanced CRM automation

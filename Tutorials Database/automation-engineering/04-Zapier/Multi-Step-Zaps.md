# Zapier — Multi-Step Zaps

## What Are Multi-Step Zaps

Multi-step Zaps chain multiple actions together in a single workflow. Instead of trigger → one action, you get trigger → action 1 → action 2 → action N. Data from each step is available to all subsequent steps.

Multi-step Zaps require a Starter plan or above. The free plan only supports single-step Zaps (trigger + one action).

```
Single-step Zap (Free):              Multi-step Zap (Starter+):

┌─────────┐  ┌─────────┐            ┌─────────┐  ┌─────────┐
│ Trigger │─▶│Action 1 │            │ Trigger │─▶│Action 1 │
└─────────┘  └─────────┘            └─────────┘  └────┬────┘
                                                        │
                                                   ┌────▼────┐
                                                   │Action 2 │
                                                   └────┬────┘
                                                        │
                                                   ┌────▼────┐
                                                   │Action 3 │
                                                   └─────────┘
```

## Data Passing Between Steps

Every step produces output data. That output is accessible in all later steps.

```
Data flow example:

Step 1 (Trigger): New Typeform Submission
└── Output:
    {
      "respondent_id": "resp_abc",
      "email": "jane@acme.com",
      "full_name": "Jane Smith",
      "company": "Acme Corp",
      "message": "Interested in enterprise plan"
    }

Step 2 (Action): Create HubSpot Contact
└── Uses from Step 1: email, full_name, company
└── Output:
    {
      "contact_id": "hs_789",
      "portal_id": "12345",
      "contact_url": "https://app.hubspot.com/contacts/12345/contact/789"
    }

Step 3 (Action): Create HubSpot Deal
└── Uses from Step 1: company, message
└── Uses from Step 2: contact_id (to associate deal with contact)
└── Output:
    {
      "deal_id": "deal_456",
      "deal_url": "https://app.hubspot.com/deals/..."
    }

Step 4 (Action): Send Slack Message
└── Uses from Step 1: full_name, company, email
└── Uses from Step 2: contact_url
└── Uses from Step 3: deal_url

Message: "New enterprise lead:
  Name: [full_name] at [company]
  Email: [email]
  HubSpot Contact: [contact_url]
  HubSpot Deal: [deal_url]"
```

The "Insert Data" picker in each step shows all available data from every previous step, organized by step name.

## Building Complex Workflows

### The Lead Processing Zap

A complete lead intake workflow shows the power of multi-step Zaps:

```
┌─────────────────────────────────────────────────────────────────┐
│  Zap: Full Lead Processing Pipeline                              │
│                                                                  │
│  [1] TRIGGER: Typeform — New Submission                         │
│      └─ form data: name, email, company, budget, message        │
│                          │                                       │
│  [2] ACTION: Formatter — Capitalize Name                        │
│      └─ "jane smith" → "Jane Smith"                             │
│                          │                                       │
│  [3] ACTION: Find HubSpot Contact by Email                      │
│      └─ search or create                                        │
│      └─ returns contact_id (new or existing)                    │
│                          │                                       │
│  [4] ACTION: Update HubSpot Contact                             │
│      └─ set company, latest_message, lead_source               │
│                          │                                       │
│  [5] ACTION: Create HubSpot Deal                                │
│      └─ associate with contact_id from step 3                   │
│      └─ set amount from budget field                            │
│                          │                                       │
│  [6] ACTION: Assign HubSpot Owner                               │
│      └─ route to sales rep by company size/budget               │
│                          │                                       │
│  [7] ACTION: Send Gmail — Welcome Email                         │
│      └─ to: email from trigger                                  │
│      └─ personalized with first name                            │
│                          │                                       │
│  [8] ACTION: Send Slack Message                                 │
│      └─ to: #new-leads channel                                  │
│      └─ HubSpot contact URL + deal URL                         │
└─────────────────────────────────────────────────────────────────┘
```

This 8-step Zap consumes 7 tasks per run (trigger is free; each action = 1 task).

### The Order Fulfillment Zap

```
[1] TRIGGER: Shopify — New Paid Order
    └─ order_id, customer email, items, shipping address

[2] ACTION: Google Sheets — Create Row
    └─ log order for operations tracking

[3] ACTION: Gmail — Send Order Confirmation
    └─ to customer email
    └─ order_id, expected delivery

[4] ACTION: Airtable — Create Record in Fulfillment Table
    └─ for warehouse team
    └─ items, shipping address, order_id

[5] ACTION: Slack — Notify #fulfillment Channel
    └─ alert ops team to new order
    └─ include Airtable record URL from step 4
```

## Sequential Execution

Zapier runs action steps **sequentially** — step 2 cannot start until step 1 completes. This is important because:

1. Step 3 may depend on output from step 2 (like a created record ID)
2. If step 2 fails, steps 3+ never run
3. There's no parallel execution in Zapier

```
Sequential execution timeline:

t=0s    Trigger fires
t=1s    Step 2 starts → API call to HubSpot
t=3s    Step 2 completes (2s API response)
t=3s    Step 3 starts → API call to Sheets
t=4s    Step 3 completes (1s API response)
t=4s    Step 4 starts → API call to Slack
t=5s    Step 4 completes
t=5s    Zap execution complete
```

For most use cases this is fine. For high-frequency Zaps with many steps, watch for API rate limits on destination apps — sequential calls to the same API can hit limits.

## Using Data from Multiple Prior Steps

Each action can pull data from any previous step, not just the immediately preceding one:

```
Step 5 mapping:
"To" field: [Email — from Step 1: Typeform Trigger]
"Subject": "Your HubSpot ID is [Contact ID — from Step 3: HubSpot]"
"Body": "Hi [First Name — from Step 2: Formatter],
  
  Your company [Company — from Step 1: Typeform Trigger] has been added.
  Contact: [Contact URL — from Step 3: HubSpot]
  Deal: [Deal URL — from Step 4: HubSpot Deal]"
```

The step picker in the field mapping interface shows all previous steps as expandable menus.

## Looping with Line Items

Some triggers return **line items** — arrays of data (e.g., multiple order items). Zapier Pro handles this with the "Looping by Zapier" action.

```
Trigger: Shopify Order
├── Item 1: {sku: "SHIRT-L", qty: 2, price: 29.99}
├── Item 2: {sku: "PANTS-32", qty: 1, price: 49.99}
└── Item 3: {sku: "HAT-M", qty: 1, price: 19.99}

Without looping: Steps after trigger only see the first item

With Looping by Zapier:
  [1] Trigger: Shopify New Order
  [2] Action: Looping by Zapier — Create Loop from Line Items
  [3] ...Steps inside the loop run for each item...
  [4] Action: Airtable Create Record (runs 3 times, once per item)
  [5] ...loop ends, continue with aggregate data...
```

## Delay Steps

Use "Delay by Zapier" to pause execution for a specified time:

```
Use case: Send follow-up email 3 days after sign-up

[1] Trigger: New user sign-up
[2] Action: Create account in your app
[3] Action: Send welcome email immediately
[4] Action: Delay by Zapier — 3 days
[5] Action: Send follow-up email
     "Hey, you signed up 3 days ago — any questions?"
```

Delay options:
- Delay For: wait a fixed duration (minutes, hours, days)
- Delay Until: wait until a specific date/time (dynamic from trigger data)

```
Delay Until example:
Order trigger includes: scheduled_delivery_date: "2025-02-10"

[4] Delay Until: [scheduled_delivery_date] at 9:00 AM
[5] Send delivery confirmation email
    "Your order should arrive today!"
```

## Error Handling in Multi-Step Zaps

In a multi-step Zap, when one step fails, all subsequent steps do not run. The Zap is marked as errored.

```
Example of error impact:

[1] Trigger ✓
[2] HubSpot Create Contact ✓
[3] Google Sheets Row ✗ (API error: sheet not found)
[4] Send Gmail ✗ (never reached)
[5] Slack Notify ✗ (never reached)

Result: Contact created in HubSpot but nothing else ran
→ Data inconsistency
→ Need to replay or manually complete steps 4-5
```

### Strategies to Handle Step Failures

**Set non-critical steps to "Continue on error":**

```
Step: Enrichment via Clearbit
Error behavior: Continue
Reason: Enrichment is optional — if Clearbit fails,
        we still want steps 4+ to run with the data we have
```

**Use error notification Zaps:**

```
Main Zap fails at step 3
→ Error notification email sent to ops@company.com
→ Include: Zap name, step that failed, error message, data
→ Ops team can replay manually
```

**Auto-Replay:** Enable in Zap settings to retry failed runs automatically.

## Practical Multi-Step Patterns for Developers

### Pattern: Webhook → Validate → Process → Respond

```javascript
// This is what the Zap logic looks like conceptually:

[1] Webhook Trigger
    receives: { userId, action, payload }

[2] Code by Zapier — Validate
    // Check required fields present
    if (!inputData.userId || !inputData.action) {
      output = { valid: false, error: "Missing required fields" };
    } else {
      output = { valid: true };
    }

[3] Filter: Only continue if valid = true

[4] Search: Find user in Airtable by userId

[5] Action based on "action" field
    (handled by Paths — see Paths.md)

[6] HTTP Request — Respond to source system
    POST back to source webhook with result
```

### Pattern: Daily Batch Processing

```
[1] Trigger: Every Day at 6:00 AM

[2] Google Sheets — Get Rows
    Sheet: "Pending Tasks"
    Filter: Status = "Pending"

[3] Looping by Zapier — Loop over rows

[4] [Inside Loop] Code by Zapier
    Process each row, compute output

[5] [Inside Loop] Airtable — Update Record
    Mark as processed, write result

[6] [After Loop] Slack — Send Summary
    "Processed N tasks today"
```

## Maximum Steps

Zapier doesn't publicly document a hard limit on steps, but practical limits exist:
- Very long Zaps are harder to debug
- More steps = more potential failure points
- More steps = more tasks consumed per run

**Rule of thumb:** If a Zap exceeds 15-20 steps, consider splitting it into multiple Zaps connected via webhooks or Zapier Tables.

## Chaining Zaps via Webhooks

Large workflows can be split across multiple Zaps using Webhooks by Zapier:

```
Zap 1: Lead Intake
  [1] Typeform Trigger
  [2] Create HubSpot Contact
  [3] Webhooks by Zapier — POST to Zap 2's webhook
      Body: { contactId, email, plan_interest }

Zap 2: Lead Scoring and Routing
  [1] Webhooks Trigger (receives from Zap 1)
  [2] Enrichment via Clearbit
  [3] Code by Zapier — Calculate lead score
  [4] Webhooks — POST to Zap 3's webhook
      Body: { contactId, score, tier }

Zap 3: Notifications and CRM Update
  [1] Webhooks Trigger
  [2] Update HubSpot with score + tier
  [3] Route to sales rep Slack DM
  [4] Create Jira ticket if enterprise tier
```

This approach:
- Keeps each Zap focused and debuggable
- Allows independent error handling per Zap
- Enables future modification without touching other Zaps
- Works around Zapier's sequential execution per Zap

## Practice Exercises

1. Build a 4-step Zap: Form submit → Formatter (format date) → Google Sheets row → Slack notification with Sheets URL
2. Build a 5-step enrichment Zap: New HubSpot contact → Find in Clearbit → Formatter (extract company domain) → Update HubSpot → Slack alert
3. Build a delay Zap: New trial signup → Welcome email immediately → Delay 2 days → Follow-up email
4. Chain two Zaps via webhook: Zap 1 processes data and POSTs to Zap 2's webhook URL; Zap 2 takes further action

## Common Mistakes

1. **Not using step output data** — building redundant lookup steps when earlier steps already returned what you need
2. **Too many steps in one Zap** — hard to debug, one failure blocks everything
3. **Ignoring task cost** — 10 steps × 1,000 runs/month = 10,000 tasks
4. **Incorrect step order** — step 3 uses data from step 5 (impossible — you can only look backward)
5. **No error handling on multi-step Zaps** — one API blip causes data inconsistencies across apps

## Best Practices

1. **Plan your data flow on paper** first — identify what data each step needs and which step produces it
2. **Name steps clearly** — "3. Create HubSpot Contact", "4. Log to Sheets" — you'll thank yourself when debugging
3. **Use Formatter and Code early** in the Zap so all later steps use clean, transformed data
4. **Keep similar functionality in sub-Zaps** — if you find yourself using the same pattern repeatedly, extract it
5. **Test incrementally** — test steps 1-2, then 1-3, then 1-4. Don't wait until all 10 steps are built.

## Further Reading

- [Multi-Step Zaps](https://help.zapier.com/hc/en-us/articles/8496288690317-Add-steps-to-your-Zap)
- [Looping by Zapier](https://help.zapier.com/hc/en-us/articles/8496279747469-Create-loops-in-Zaps)
- [Delay by Zapier](https://help.zapier.com/hc/en-us/articles/8496279747469-Add-delays-to-Zaps)

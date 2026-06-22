# Zapier — Triggers

## What Is a Trigger

A trigger is the event that starts a Zap. Every Zap has exactly one trigger. The trigger defines **when** the automation runs and provides the **initial data** that flows into your actions.

No trigger = no Zap. The choice of trigger type significantly impacts your Zap's latency, reliability, and cost.

## Trigger Types

### 1. Instant Triggers (Webhooks / Push)

The app pushes data to Zapier the moment the event happens. Zero polling delay.

```
Instant Trigger Flow:

  Your App                 Zapier
  ──────                   ──────
  Event occurs
       │
       │  POST /webhook/zapier-url
       │  {event data}
       │──────────────────────────▶
                                   Zap fires immediately
                                   Actions run
                                   (< 5 second latency typical)
```

Apps that support instant triggers use webhooks. The Zap has a unique webhook URL — you configure the app to call that URL when events happen.

**Examples of apps with instant triggers:**
- Stripe (payment events)
- Typeform (form submission)
- Shopify (order events)
- GitHub (push, PR, issue events)
- Webhooks by Zapier (custom webhooks)

**How to identify instant triggers:**
In the Zap editor, instant triggers show a lightning bolt icon (⚡).

### 2. Polling Triggers

Zapier periodically checks the app for new records. There is an inherent delay equal to the poll interval.

```
Polling Trigger Flow:

  Zapier                              Your App
  ──────                              ────────
  Every N minutes:
  GET /api/records?since=last_checked
  ──────────────────────────────────▶
                                      Returns new records
  ◀──────────────────────────────────
  
  If new records found → fires Zap
  If no new records → waits for next poll
```

**Poll intervals by plan:**

| Plan | Poll Interval |
|------|--------------|
| Free | 15 minutes |
| Starter | 15 minutes |
| Professional | 2 minutes |
| Team | 2 minutes |
| Company | 1 minute |

**Important:** The first time a Zap is turned on, Zapier processes only records created **after** activation (not historical data). It marks the current state as the baseline.

**Examples of polling triggers:**
- Gmail "New Email"
- Google Sheets "New Row"
- Airtable "New Record"
- RSS "New Item"
- HubSpot "New Contact"

### 3. Scheduled Triggers

Time-based triggers that fire on a schedule, not based on an event.

```
Scheduled Trigger Options:

  Every N minutes    (5, 15, 30, 60)
  Every Hour         (at X minutes past)
  Every Day          (at specific time + timezone)
  Every Week         (day of week + time)
  Every Month        (day of month + time)
```

Scheduled triggers are useful for:
- Daily digest emails
- Periodic data exports
- Cleanup tasks
- Report generation
- Checking if something hasn't happened (absence detection)

```
Example: Daily Sales Report Zap

  ┌─────────────────────────────────────┐
  │ TRIGGER: Every Day at 8:00 AM       │
  │ Timezone: America/New_York          │
  └──────────────┬──────────────────────┘
                 │
                 ▼
  ┌─────────────────────────────────────┐
  │ ACTION: Google Sheets               │
  │ Get rows from "Sales" sheet         │
  │ (today's data)                      │
  └──────────────┬──────────────────────┘
                 │
                 ▼
  ┌─────────────────────────────────────┐
  │ ACTION: Gmail                       │
  │ Send report to sales@company.com    │
  └─────────────────────────────────────┘
```

## Configuring Triggers

### Trigger Event Selection

After choosing an app, you choose the specific event. Apps can have many trigger events:

```
Gmail trigger events:
├── New Email
├── New Email Matching Search
├── New Labeled Email
├── New Attachment
├── New Thread
└── New Starred Email

Slack trigger events:
├── New Message Posted to Channel
├── New Mention
├── New Reaction Added
├── New Channel
└── New User
```

Choose the most specific trigger that fits your use case. "New Email Matching Search" is better than "New Email" + a filter step because it reduces unnecessary Zap runs.

### Trigger Configuration Options

Most triggers have configuration options that narrow what fires the trigger:

```
Gmail "New Email Matching Search" config:
┌──────────────────────────────────────────┐
│  Search String:                          │
│  from:invoices@quickbooks.com            │
│  subject:"Invoice"                       │
│                                          │
│  Gmail search syntax supported:          │
│  from:, to:, subject:, has:attachment    │
│  label:, newer_than:, older_than:        │
└──────────────────────────────────────────┘

Airtable "New Record in View" config:
┌──────────────────────────────────────────┐
│  Base: My CRM Base                       │
│  Table: Contacts                         │
│  View: New Leads Only                    │
│   ↑ View already filters by status      │
└──────────────────────────────────────────┘
```

Using app-level filters (views, search queries) is more efficient than Zapier filter steps — the app does the filtering before sending data to Zapier.

## Sample Data

When configuring your Zap, Zapier fetches **sample data** from the trigger app. This sample data:
- Represents what real data will look like
- Lets you map fields to your action steps
- Does NOT trigger the Zap (it's just for configuration)

```
Sample data from a Typeform trigger:
┌──────────────────────────────────────────────────────┐
│  Submission ID: abc123                               │
│  Submitted At: 2025-01-15T14:32:00.000Z             │
│                                                      │
│  Field: Full Name                                    │
│  Value: Jane Smith                                   │
│                                                      │
│  Field: Email Address                                │
│  Value: jane@example.com                            │
│                                                      │
│  Field: Company                                      │
│  Value: Acme Corp                                    │
│                                                      │
│  Field: How did you hear about us?                   │
│  Value: Google Search                                │
└──────────────────────────────────────────────────────┘
```

Every field in the sample data becomes an available variable you can map into action steps.

### Loading Sample Data

```
Options for loading trigger sample data:
1. "Load sample" → Zapier fetches recent records from the app
2. "Use a specific record" → paste an ID to load that exact record
3. "Skip for now" → configure with placeholder data (not recommended)
```

Always use option 1 or 2 so your field mapping reflects real data structure. Different records can have different fields populated — try to use a complete example record.

## Trigger Filters

Trigger filters (different from Filter steps) are built into some trigger configurations. They let you narrow which records fire the trigger at the app level.

```
Compare: App-level filter vs Zapier Filter step

App-level filter (preferred):
  Gmail "New Email Matching Search"
  └── query: from:orders@store.com subject:confirmed
  → Only emails matching query are sent to Zapier
  → Zero tasks consumed on non-matching emails

Zapier Filter step (alternative):
  Gmail "New Email"
  └── [ALL emails sent to Zapier]
        ↓
  Filter: Continue if Subject contains "confirmed"
  → Matching emails continue
  → Non-matching emails STOP (no further tasks consumed)
  → But: Zapier still received and processed all emails
```

Use app-level filtering whenever the app supports it. Fall back to Zapier Filter steps when the app doesn't offer sufficient filtering.

## Webhook Triggers ("Webhooks by Zapier")

The "Webhooks by Zapier" trigger is one of the most powerful triggers. It gives you a unique HTTPS URL that you can call from any application.

```
Webhook trigger setup:

Step 1: Add "Webhooks by Zapier" trigger
        Event: "Catch Hook"
        
Step 2: Zapier gives you a URL:
        https://hooks.zapier.com/hooks/catch/12345/abcdef/

Step 3: Configure your app to POST to that URL
        
        Example from Node.js:
        const response = await fetch(
          'https://hooks.zapier.com/hooks/catch/12345/abcdef/',
          {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              userId: user.id,
              event: 'signup',
              email: user.email,
              plan: user.plan
            })
          }
        );

Step 4: Send a test POST to load sample data
        curl -X POST https://hooks.zapier.com/hooks/catch/12345/abcdef/ \
          -H 'Content-Type: application/json' \
          -d '{"userId": "123", "event": "signup", "email": "test@example.com"}'
          
Step 5: Map the webhook body fields to your actions
```

Webhook triggers are instant — the Zap fires within seconds of the POST request. This is the preferred approach when integrating custom applications or APIs not in Zapier's catalog.

### Webhook Payload Best Practices

```javascript
// Good: Send everything you might need up front
// (You can't go back and ask for more data mid-Zap)
{
  "userId": "usr_123",
  "email": "user@example.com",
  "firstName": "Jane",
  "lastName": "Smith",
  "plan": "pro",
  "trialEndsAt": "2025-02-15",
  "source": "google_ads",
  "campaignId": "camp_456",
  "metadata": {
    "ip": "192.168.1.1",
    "country": "US"
  }
}

// Bad: Send only IDs and rely on lookup steps
{
  "userId": "usr_123"
  // Forces you to add a lookup action step = extra task per run
}
```

## Trigger Deduplication

Zapier automatically deduplicates triggers to prevent the same event from firing a Zap twice. It uses the record's unique ID (returned by the trigger app) to track which records have already been processed.

```
Deduplication logic:
1. Trigger fetches records from app
2. For each record, check if ID was seen before
3. If NEW → fire Zap
4. If SEEN → skip

Seen IDs are stored per Zap, per account.
IDs are retained for approximately 90 days.
```

**Implication:** If a record is updated and you want the Zap to re-fire, you need an "Updated Record" trigger, not a "New Record" trigger. The "New Record" trigger will skip it because the ID was already processed.

## Comparing Trigger Latency

```
Latency comparison:

Instant (webhook):  ████ 1-5 seconds
Polling (Pro):      ████████████ 2 minutes
Polling (Starter):  ████████████████████████████ 15 minutes
Scheduled:          ████████████████████████████████ Fixed schedule

For time-sensitive automations (support tickets, payments),
use instant triggers. For batch/reporting, polling or scheduled is fine.
```

## Common Mistakes

1. **Using "New Email" instead of "New Email Matching Search"** — fires on every email, wastes tasks on non-matching records
2. **Expecting polling triggers to be instant** — a 15-minute delay is normal on free/starter plans
3. **Not loading real sample data** — placeholder sample data can have different field names or structures than live data
4. **Confusing "New Record" with "Updated Record"** — changing a field in an existing record does not fire a "New Record" trigger
5. **Not handling webhook authentication** — anyone who has your webhook URL can call it. For sensitive data, add a secret header check in a subsequent Filter step.
6. **Turning on a Zap and expecting it to process historical data** — Zaps only process records created after activation

## Best Practices

1. **Prefer instant triggers** when the app supports them — faster and more reliable
2. **Use app-level filtering** before Zapier filter steps to reduce noise
3. **Load comprehensive sample data** — use a real record with all fields populated
4. **Document your webhook URLs** — store them in a secure location; losing a webhook URL means reconfiguring the source app
5. **For scheduled triggers, set the timezone explicitly** — don't rely on the default
6. **Test webhooks with curl** — verify the data Zapier receives matches your expectations before building actions

## Further Reading

- [Zapier Trigger Types Explained](https://help.zapier.com/hc/en-us/articles/8496181725325)
- [Webhooks by Zapier](https://help.zapier.com/hc/en-us/articles/8496288690317-Trigger-Zaps-from-Webhooks)
- [Zapier Deduplication](https://help.zapier.com/hc/en-us/articles/8496181725325-How-Zapier-deduplication-works)
- [Polling vs Instant Triggers](https://help.zapier.com/hc/en-us/articles/8496181725325)

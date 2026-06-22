# Zapier — Zaps

## What Is a Zap

A Zap is Zapier's fundamental unit of automation. Every Zap has exactly one **trigger** and one or more **actions**. When the trigger event occurs, Zapier runs all the actions in sequence. If any action fails, execution stops at that step.

```
Anatomy of a Zap:

┌──────────────────────────────────────────────────────────┐
│  Zap: "Add new HubSpot contacts to Google Sheets"        │
│                                                          │
│  ┌────────────────┐                                      │
│  │ TRIGGER        │                                      │
│  │ App: HubSpot   │                                      │
│  │ Event: New     │                                      │
│  │ Contact        │                                      │
│  └───────┬────────┘                                      │
│          │  contact data flows down                      │
│          ▼                                               │
│  ┌────────────────┐                                      │
│  │ ACTION 1       │                                      │
│  │ App: Formatter │  (optional: transform data)          │
│  │ Event: Text    │                                      │
│  │ Capitalize name│                                      │
│  └───────┬────────┘                                      │
│          │                                               │
│          ▼                                               │
│  ┌────────────────┐                                      │
│  │ ACTION 2       │                                      │
│  │ App: Google    │                                      │
│  │ Sheets         │                                      │
│  │ Event: Create  │                                      │
│  │ Spreadsheet Row│                                      │
│  └────────────────┘                                      │
└──────────────────────────────────────────────────────────┘
```

## The Trigger-Action Model

Every Zap follows this pattern:

```
WHEN [something happens in App A]
THEN [do something in App B]
AND  [do something in App C]  (multi-step)
```

Examples:
- WHEN new email arrives in Gmail → THEN create row in Airtable
- WHEN new Stripe payment → THEN send Slack message AND update HubSpot deal
- WHEN form submitted in Typeform → THEN create contact in Mailchimp AND send welcome email in Gmail

## Creating a Zap — Step by Step

### Step 1: Start a New Zap

Go to zapier.com → click "Create" → "New Zap" (or press C from dashboard).

You land in the Zap editor — a visual step-by-step builder.

### Step 2: Choose a Trigger App

```
Search or browse 7,000+ apps
┌────────────────────────────────────────┐
│  🔍 Search apps...                      │
│                                        │
│  Popular:                              │
│  [Gmail] [Slack] [HubSpot] [Sheets]    │
│  [Typeform] [Stripe] [Notion] [Jira]   │
└────────────────────────────────────────┘
```

Select the trigger app, then choose the trigger event. For example, in Gmail:
- "New Email"
- "New Email Matching Search"
- "New Labeled Email"
- "New Attachment"

### Step 3: Connect the App Account

Zapier will prompt for authentication. Most apps use OAuth — you click "Sign in to Gmail" and authorize Zapier. Credentials are stored encrypted in Zapier's vault.

```
Auth methods:
┌─────────────────────────────────────┐
│  OAuth 2.0 (most apps)              │
│  → Click "Connect" → Browser popup │
│  → Authorize Zapier → Done         │
│                                     │
│  API Key                            │
│  → Paste key from app settings     │
│                                     │
│  Basic Auth (username/password)     │
│  → Usually legacy apps             │
│                                     │
│  Custom (session token, etc.)       │
│  → Depends on app                  │
└─────────────────────────────────────┘
```

### Step 4: Configure the Trigger

Fill in trigger-specific settings. For "New Email Matching Search" in Gmail:
- Search string: `subject:"New Order" from:orders@shopify.com`

### Step 5: Test the Trigger

Zapier pulls recent records from the app to use as sample data.

```
Test trigger result:
┌─────────────────────────────────────────┐
│  Sample data from Gmail:                │
│                                         │
│  Subject: New Order #12345              │
│  From: noreply@shopify.com              │
│  Date: 2025-01-15 14:32:00              │
│  Body: You have a new order...          │
│  Labels: INBOX, UNREAD                  │
└─────────────────────────────────────────┘
```

This sample data is what you use to configure your actions. The real power is that every field from the trigger is available to map into your actions.

### Step 6: Add an Action

Click the "+" button below the trigger step. Select an app and event. For Slack:
- Choose event: "Send Channel Message"
- Connect your Slack account
- Configure fields:
  - Channel: `#orders`
  - Message: `New order received: {{Subject}} at {{Date}}`

The `{{Subject}}` and `{{Date}}` are **dynamic field references** — Zapier inserts the actual values from the trigger data at runtime.

### Step 7: Test the Action

Click "Test action" — Zapier actually runs the action with the sample data. You'll see a real Slack message in your channel.

### Step 8: Publish the Zap

Toggle the Zap from "Off" to "On." From this point, the Zap runs automatically.

```
Zap states:
┌─────────────────────────────────────┐
│  DRAFT   → Being built, never runs │
│  OFF     → Built but paused        │
│  ON      → Actively running        │
│  ERROR   → Paused due to failures  │
└─────────────────────────────────────┘
```

## Testing Strategies

### Test with Sample Data (Editor Testing)

In the Zap editor, each step has a "Test" button. This uses sample/recent data — safe for development.

```
Testing flow:
1. Test trigger → get sample data
2. Build action → map fields from sample data
3. Test action → verify it works with sample data
4. Publish → real data flows
```

### Test with Live Data

After publishing, trigger the Zap manually:
1. Go to Zap History
2. Click "Run Zap" (manual trigger only) or create a real test event in the source app
3. Check Zap History for result

### Replay Failed Runs

In Zap History, find a failed run → click "Replay" → Zapier re-runs that exact execution with the original data. Useful after fixing a configuration error.

## Zap Versioning

Zapier maintains a version history for each Zap.

```
Version workflow:
┌────────────────────────────────────────────┐
│  v1 (published) ── running in production   │
│                                             │
│  Make changes → auto-saves as draft        │
│                                             │
│  v2 (draft) ── testing in editor           │
│      │                                      │
│      ▼ Publish                              │
│  v2 (published) ── now running             │
│  v1 archived ── can restore if needed      │
└────────────────────────────────────────────┘
```

To see version history: Open a Zap → click the version number in the top bar → "Version history."

You can restore any previous version. Important: **publishing a version immediately affects live executions.**

## Zap Settings

Access via the gear icon in the Zap editor:

| Setting | Description |
|---------|-------------|
| **Zap name** | Descriptive name (visible in dashboard) |
| **Auto-replay** | Automatically retry failed actions |
| **Task history** | How long to keep execution logs (7/14/30 days) |
| **Error notifications** | Email alerts when Zap fails N times |
| **Pausing threshold** | Auto-pause after N consecutive errors |

## Organizing Zaps

### Folders

Create folders in the dashboard to group Zaps:

```
Dashboard structure:
├── 📁 Sales Ops
│   ├── New Lead → CRM
│   ├── Deal Closed → Billing
│   └── Contact Enrichment
├── 📁 Support
│   ├── New Ticket → Slack Alert
│   └── Escalation → PagerDuty
└── 📁 Marketing
    ├── Form Submit → Mailchimp
    └── New Blog Post → Social
```

### Naming Convention

Good naming makes management sustainable:

```
Pattern: [Source App] [Event] → [Destination App] [Action]

Examples:
"Typeform Submit → HubSpot Create Contact"
"Stripe Payment → Slack Notify + Airtable Log"
"Gmail New Order → Sheets Row + HubSpot Task"
```

## Task Usage and Billing

Every action step that **successfully runs** consumes one task.

```
Task counting example:

Zap: New Stripe Payment → Slack Notify → Sheets Row → HubSpot Update
     [Trigger]            [Action 1]     [Action 2]    [Action 3]

Per run: 3 tasks consumed

100 payments/month × 3 actions = 300 tasks/month

Filters and Paths that STOP execution = 0 tasks consumed
Formatter steps = 1 task each
Failed actions = 0 tasks consumed
```

## Common Patterns

### Pattern 1: Notification Zap

```
Trigger → Action (Send notification)

Use case: Get Slack/email alert when something happens
Example: New Typeform response → Slack message
Tasks per run: 1
```

### Pattern 2: Data Sync Zap

```
Trigger → Action (Create/update record in another app)

Use case: Keep two systems in sync
Example: New HubSpot contact → Add to Google Sheets
Tasks per run: 1
```

### Pattern 3: Enrichment Zap

```
Trigger → Action (Lookup) → Action (Update with enriched data)

Use case: Add data from one source to another
Example: New contact → Clearbit lookup → Update HubSpot with company info
Tasks per run: 2
```

### Pattern 4: Approval Workflow

```
Trigger → Action (Create approval request) → [wait] → Action (based on approval)

Use case: Human approval step in a process
Example: New expense report → Slack approval message → (on approve) → QuickBooks entry
Tasks per run: 2+
```

## Practice Exercises

1. Build a basic notification Zap: Gmail new email → Slack message
2. Build a data sync Zap: Google Forms response → Google Sheets row
3. Build a multi-step Zap: Typeform submit → HubSpot create contact → Send welcome email
4. Add a Filter step to an existing Zap — only proceed if a field matches a condition
5. Check Zap History after 5 live runs — examine the data structure for each step

## Common Mistakes

1. **Not naming Zaps descriptively** — you'll have 50 Zaps named "Untitled" within a month
2. **Testing in the editor but not verifying with live data** — editor sample data can differ from real API responses
3. **Forgetting that filters consume no tasks but still stop execution** — useful for limiting task usage
4. **Not setting up error notifications** — Zaps can silently fail for days without email alerts configured
5. **Publishing before testing all steps** — always test every step with sample data first
6. **Using the free plan for multi-step Zaps** — free plan only supports single-step (trigger + 1 action)

## Best Practices

1. **One responsibility per Zap** — keep Zaps focused on a single outcome
2. **Use descriptive step names** — click the step title in the editor and rename it
3. **Add notes to steps** — the "Note" field on each step documents your intent
4. **Version before major changes** — Zapier auto-versions, but name your versions meaningfully
5. **Test with realistic data** — use actual records from the source app, not contrived test data
6. **Monitor Zap History weekly** — catch issues before they compound

## Further Reading

- [Zapier: Create and Manage Zaps](https://help.zapier.com/hc/en-us/categories/360002335771)
- [Zapier Task Usage](https://help.zapier.com/hc/en-us/articles/8496196837389-Task-usage)
- [Zapier Zap History](https://help.zapier.com/hc/en-us/articles/8496181725325-View-and-manage-your-Zap-History)

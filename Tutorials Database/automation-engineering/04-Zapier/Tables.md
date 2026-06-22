# Zapier — Tables

## What Is Zapier Tables

Zapier Tables is a built-in database product that lives inside the Zapier platform. It provides structured data storage you can read from and write to within your Zaps — without connecting to an external database or spreadsheet.

Tables is Zapier's answer to "what do I do when I need to store data between Zap runs?" Before Tables, users had to use Google Sheets, Airtable, or Notion as makeshift databases. Tables is a proper, native solution integrated directly into Zapier's ecosystem.

```
Where Tables fits:

External apps ──▶ Zaps ──▶ Tables (store data)
                           │
                           ├─ Zaps read from Tables
                           ├─ Interfaces (forms/pages) display Tables
                           └─ Automations trigger from Tables changes
```

## When to Use Tables vs External Tools

```
Use Zapier Tables when:
  ✓ You need lightweight data storage between Zap runs
  ✓ Data should be accessible to Interfaces (forms, pages)
  ✓ You want to avoid managing another external subscription
  ✓ The data is automation-workflow state (leads, tasks, logs)
  ✓ Team members need to view/edit records via a simple interface

Use Google Sheets when:
  ✓ Heavy spreadsheet analysis needed (formulas, charts)
  ✓ Data consumers expect a spreadsheet format
  ✓ You need offline access
  ✓ Complex collaborative editing

Use Airtable when:
  ✓ Rich views (kanban, gallery, calendar) are needed
  ✓ Complex relational data (linked records)
  ✓ Advanced field types (barcode, rating, formula)
  ✓ Non-technical team needs a database-like UI

Use a real database (Postgres, MySQL) when:
  ✓ Data volume exceeds tens of thousands of records
  ✓ Complex queries and joins are needed
  ✓ Programmatic access from your own code
```

## Creating a Table

1. Go to zapier.com → click "Tables" in the left navigation
2. Click "New Table"
3. Name your table (e.g., "Lead Pipeline")
4. Add fields (columns) with appropriate types

```
Table creation example: Lead Tracking Table

┌─────────────────────────────────────────────────────────┐
│  Table: Lead Pipeline                                   │
│                                                         │
│  Fields:                                                │
│  ┌──────────────┬──────────────────────────────────┐   │
│  │ Field Name   │ Type                              │   │
│  ├──────────────┼──────────────────────────────────┤   │
│  │ Full Name    │ Text (single line)                │   │
│  │ Email        │ Email                             │   │
│  │ Company      │ Text                              │   │
│  │ Lead Score   │ Number                            │   │
│  │ Status       │ Select (New/Qualified/Closed)     │   │
│  │ Source       │ Select (Form/Referral/Outbound)   │   │
│  │ Notes        │ Text (long)                       │   │
│  │ Created Date │ Date                              │   │
│  │ Last Updated │ Date (auto)                       │   │
│  └──────────────┴──────────────────────────────────┘   │
└─────────────────────────────────────────────────────────┘
```

## Field Types

| Field Type | Best For | Example Values |
|------------|----------|----------------|
| **Text (short)** | Names, titles, short strings | "Jane Smith", "Acme Corp" |
| **Text (long)** | Notes, descriptions, multi-line | "Met at conference, follow up about..." |
| **Number** | Scores, amounts, counts | 85, 49.99, 1200 |
| **Currency** | Financial amounts | $4,999.00 |
| **Percentage** | Rates, scores as % | 87.5% |
| **Select (single)** | Status, category, tier | "Hot", "Warm", "Cold" |
| **Select (multiple)** | Tags, labels | ["Enterprise", "Trial", "Inbound"] |
| **Date** | Dates and times | 2025-01-15, 2025-01-15 14:30 |
| **Checkbox** | Boolean yes/no | true/false |
| **Email** | Email addresses (validated) | jane@acme.com |
| **URL** | Web links | https://acme.com |
| **Phone** | Phone numbers | +1 (555) 123-4567 |
| **Attachment** | Files, images | invoice.pdf |
| **Button** | Trigger an automation | "Send Welcome Email" button |

## Views

Tables supports multiple views of the same data — similar to Airtable's views:

```
Views on your Lead Pipeline table:
┌─────────────────────────────────────────────────┐
│  All Leads (Grid) — default, all records        │
│  Hot Leads (Grid) — filtered: score > 80        │
│  Kanban by Status — drag cards between columns  │
│  This Week (Grid) — filtered: created this week │
│  My Leads (Grid) — filtered: owner = me         │
└─────────────────────────────────────────────────┘
```

Views can have:
- **Filters**: show only records matching conditions
- **Sort**: order by any field
- **Hidden fields**: show only relevant columns for that view
- **Layout**: Grid (table) or Kanban

## Automating with Tables

The real power of Tables is its integration with Zaps. Tables records can:
1. Trigger Zaps when records are created or updated
2. Be created by Zap actions
3. Be read/searched by Zap actions
4. Be updated by Zap actions

### Trigger: New or Updated Record

```
Zap 1: Write leads to Tables
  [1] Trigger: Typeform New Submission
  [2] Action: Zapier Tables — Create Record
      Table: Lead Pipeline
      Full Name: {{name from form}}
      Email: {{email from form}}
      Company: {{company from form}}
      Status: New
      Source: Form
      Created Date: {{trigger timestamp}}

Zap 2: Act on new leads in Tables
  [1] Trigger: Zapier Tables — New Record
      Table: Lead Pipeline
  [2] Action: HubSpot — Create Contact
  [3] Action: Slack — Notify #new-leads
```

### Action: Find Record

```
Use case: Check if a contact already exists before creating

[1] Trigger: Typeform Submission
[2] Action: Tables — Find Record
    Table: Lead Pipeline
    Search by: Email
    Value: {{email from trigger}}
    → Returns record if found, or "not found"
[3] Filter: Only continue if record NOT found
[4] Action: Tables — Create Record
    (create the new lead)
```

### Action: Update Record

```
Use case: Update lead status when they become a customer

[1] Trigger: Stripe — Payment Succeeded
[2] Action: Tables — Find Record
    Search by: Email = {{stripe customer email}}
[3] Action: Tables — Update Record
    Record ID: {{record_id from step 2}}
    Status: Closed Won
    Last Updated: {{current timestamp}}
```

## Using the Button Field for Automation

The Button field is one of Tables' most unique features. You can add a button to any record that, when clicked, triggers a Zap.

```
Setup:
1. Add a "Button" type field to your table
2. Name it "Send Welcome Email" or "Escalate to Manager"
3. Create a Zap triggered by "Zapier Tables — Button Clicked"
4. The Zap receives all field data from that record

Result:
┌──────────────────────────────────────────────────────────┐
│  Lead Pipeline Table                                     │
│  ┌─────────────┬──────────┬──────────────────────────┐  │
│  │ Name        │ Status   │ Action                    │  │
│  ├─────────────┼──────────┼──────────────────────────┤  │
│  │ Jane Smith  │ New      │ [Send Welcome Email] ←btn │  │
│  │ Bob Jones   │ Qualified│ [Send Welcome Email] ←btn │  │
│  └─────────────┴──────────┴──────────────────────────┘  │
│                                                          │
│  Clicking the button triggers your Zap immediately      │
│  with that row's data                                   │
└──────────────────────────────────────────────────────────┘
```

Use cases for button-triggered automations:
- "Send Welcome Email" → trigger welcome email Zap
- "Escalate" → create PagerDuty incident
- "Process Invoice" → trigger invoicing Zap
- "Mark as Reviewed" → update status + notify team
- "Add to HubSpot" → push record to CRM

## Tables as a Workflow State Store

Tables is ideal for tracking the state of multi-stage workflows:

```
Use case: Client onboarding pipeline

Table: Client Onboarding
Fields: ClientName, Email, Status, ContractSigned, 
        AccessGranted, OnboardingCallDate, GoLiveDate

Zap: Contract Signed
  Trigger: DocuSign — Envelope Completed
  Action: Tables — Find Record by Email
  Action: Tables — Update Record
    Status: Contract Signed
    ContractSigned: {{today's date}}

Zap: Provide Access
  Trigger: Tables — Record Updated
  Filter: Status changed to "Contract Signed"
  Action: Create accounts in your product
  Action: Tables — Update Record
    Status: Access Granted
    AccessGranted: {{today's date}}

Zap: Schedule Onboarding Call
  Trigger: Tables — Record Updated
  Filter: Status changed to "Access Granted"
  Action: Calendly — Create Scheduling Link
  Action: Gmail — Send scheduling email
  Action: Tables — Update Record
    Status: Call Scheduled
```

This creates a clear audit trail of where each client is in the process, visible in the Tables UI.

## Tables Pricing and Limits

Tables is included in most Zapier plans:

```
Plan limits (approximate, verify at zapier.com):
  Free:         Limited records, limited tables
  Starter:      Up to 5,000 records per table
  Professional: Up to 50,000 records per table
  Team:         Up to 100,000 records per table
  Company:      Higher limits, custom
```

Tables is **not** a replacement for a production database at scale. For applications with hundreds of thousands of records, use a proper database connected via Zapier's database connectors.

## Sharing and Collaboration

Tables supports multiple access modes:

```
Sharing options:
┌──────────────────────────────────────────────────────┐
│  Private      → Only you can see it                 │
│  Team         → Everyone in your Zapier team        │
│  Interface    → Embed in a Zapier Interface page    │
│  Public link  → Anyone with the link can view       │
└──────────────────────────────────────────────────────┘
```

For external sharing (clients, stakeholders), connect the Table to a Zapier Interface and build a custom page — this gives you control over what they can see and do without giving them Zapier access.

## Common Mistakes

1. **Using Tables for high-volume data** — it's not built for tens of thousands of records or complex queries
2. **Not using the Button field** for human-in-the-loop workflows — it's one of Tables' killer features
3. **Treating Tables like a spreadsheet** — no formulas, no pivot tables; use Google Sheets for that
4. **Not setting up views** — browsing all records without filtered views becomes unwieldy quickly
5. **Using Tables without Interfaces** — Tables + Interfaces together create a complete lightweight app; using Tables alone misses half the value
6. **Not including a record ID in webhook payloads** — when you need to update a Table record from an external trigger, pass the Table record ID so you can find and update it later

## Best Practices

1. **Design your schema before creating the table** — changing field names after Zaps are built breaks your automation mappings
2. **Always include a timestamp field** (Created At, Last Updated) for debugging and sorting
3. **Use Select fields** instead of free-text for status/category values — prevents typos and enables reliable filtering
4. **Create views for each team's needs** — ops team view, sales view, management view
5. **Combine with Interfaces** for client-facing or team-facing data entry (see Interfaces.md)
6. **Archive rather than delete** — add a "Archived" checkbox field and filter archived records out of active views

## Practice Exercises

1. Create a "Support Tickets" table with fields: Subject, Requester Email, Priority, Status, Assigned To, Created Date
2. Build a Zap that writes new Typeform submissions to this table
3. Add a Button field "Mark Resolved" and build a Zap that sends a resolution email when clicked
4. Create a "High Priority" view filtered to Priority = Critical or High
5. Build a second Zap that monitors the table for new Critical tickets and sends a Slack alert

## Further Reading

- [Zapier Tables Documentation](https://help.zapier.com/hc/en-us/categories/10063394904333-Zapier-Tables)
- [Using Tables in Zaps](https://help.zapier.com/hc/en-us/articles/12899580760461)
- [Tables Field Types](https://help.zapier.com/hc/en-us/articles/12899580760461-Zapier-Tables-field-types)

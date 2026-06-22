# Make Scenarios — Creating and Managing Automation Workflows

## Concept Explanation

A **scenario** in Make is the equivalent of a workflow, recipe, or zap in other tools. It is the top-level container for your automation logic. A scenario consists of:

- **Modules**: Individual app connectors or built-in tools (like routers, iterators, HTTP requests)
- **Connections**: The arrow lines linking modules, defining data flow
- **Triggers**: The first module that starts the scenario (either polling, webhook/instant, or scheduled)
- **Data mapping**: How fields from one module are passed into the next

Every scenario is either **active** (runs automatically) or **inactive** (only runs manually with "Run once"). Scenarios can be triggered on a schedule, by a webhook, or by polling an app for new data.

## Internal Working

When a scenario runs, Make's execution engine goes through these phases:

```
Phase 1: TRIGGER EVALUATION
  - Polling: Make calls the source app API, filters for new items since last run
  - Webhook: Make's server receives an HTTP request, immediately starts scenario
  - Scheduled: Internal cron scheduler fires the scenario, first module runs on-demand

Phase 2: BUNDLE GENERATION
  - Trigger outputs one or more bundles (data items)
  - Each bundle is an independent object flowing through the scenario

Phase 3: MODULE CHAINING
  - Each module receives input bundles
  - Processes them (API call, transformation, filter evaluation)
  - Outputs 0 or more bundles
  - Outputs flow to next connected module

Phase 4: EXECUTION LOGGING
  - Every module execution is logged with input, output, timing, operation count
  - Stored for 30 days (varies by plan)

Phase 5: STATE UPDATE
  - For polling triggers: cursor/timestamp updated so next run only fetches new items
  - For data stores: any writes are committed
  - Incomplete executions queue is updated on errors
```

## Visual Diagram (ASCII)

```
SCENARIO LIFECYCLE
══════════════════

  INACTIVE                    ACTIVE
  ┌─────────┐                ┌─────────┐
  │ Scenario│  Toggle ON ──▶ │ Scenario│
  │  Draft  │                │ Running │
  └─────────┘                └────┬────┘
                                  │
              ┌───────────────────┼──────────────────┐
              ▼                   ▼                  ▼
         Scheduled           Webhook              Poll
         (cron)              (instant)            (interval)
              │                   │                  │
              └───────────────────┴──────────────────┘
                                  │
                          ┌───────▼────────┐
                          │   Execution    │
                          │   Starts       │
                          └───────┬────────┘
                                  │
                    ┌─────────────▼───────────────┐
                    │        Module Chain          │
                    │  M1 ──▶ M2 ──▶ M3 ──▶ M4   │
                    │  (bundles flow left to right) │
                    └─────────────┬───────────────┘
                                  │
                    ┌─────────────▼───────────────┐
                    │    Execution History Log     │
                    │  ✓ Success | ✗ Error | ⚠ Warn│
                    └─────────────────────────────┘
```

## Real World Example

A marketing agency manages 12 client scenarios in one Make organization:
- **Client A**: "New Lead → CRM + Slack" — webhook from website form, creates contact in Pipedrive, notifies sales Slack channel
- **Client B**: "Weekly Report Compiler" — every Monday 8am, pulls Airtable data, formats it, emails PDF via SendGrid
- **Client C**: "Social Media Publisher" — when a row in Google Sheets is marked "Ready", post to Twitter, LinkedIn, and Facebook Pages simultaneously using a router

## Business Example

An online course platform uses scenarios to manage student lifecycle:

**Scenario: Student Enrollment Flow**
- Trigger: Stripe webhook (payment_intent.succeeded event)
- Module 2: Look up customer in Stripe (get email, name)
- Module 3: Create user in Teachable API
- Module 4: Add to Mailchimp list with tag "enrolled"
- Module 5: Send welcome email via Mailchimp
- Module 6: Create row in Google Sheets enrollment log

This scenario runs ~200 times/day during a launch week, processing 1,200 operations.

## Technical Example

```json
// Scenario Blueprint (simplified JSON structure)
{
  "name": "GitHub PR → Jira Ticket Update",
  "flow": [
    {
      "id": 1,
      "module": "gateway:CustomWebHook",
      "version": 1,
      "metadata": { "designer": { "x": 0, "y": 0 } },
      "parameters": { "hook": 42531 }
    },
    {
      "id": 2,
      "module": "json:ParseJSON",
      "version": 1,
      "mapper": { "string": "{{1.body}}" }
    },
    {
      "id": 3,
      "module": "jira-cloud:updateIssue",
      "version": 1,
      "mapper": {
        "issueKey": "{{2.pull_request.title | split:' ' | first}}",
        "status": "In Review",
        "assignee": "{{2.pull_request.user.login}}"
      }
    }
  ],
  "metadata": {
    "instant": true,
    "version": 1
  }
}
```

## Modules Deep Dive

### Module Types

**Trigger Modules** (always first)
- Watch (polling): Check app for new items on schedule
- Webhook: Instant trigger via HTTP POST from external app
- On-demand: Manual execution via API or "Run once"

**Action Modules**
- Create: Add new record (create Google Sheet row, send Slack message)
- Read: Fetch existing data (get email by ID, search contacts)
- Update: Modify existing record
- Delete: Remove a record

**Search Modules**
- Return multiple results matching a query
- Example: "Search Gmail" returns all matching emails, creating one bundle per email

**Aggregator Modules**
- Collapse multiple bundles into one (Array Aggregator, Text Aggregator)

**Iterator Modules**
- Expand one bundle containing an array into multiple bundles

**Flow Control**
- Router: Branch to multiple paths
- Filter: Conditional pass/stop for bundles
- Error Handler: Catch and handle errors

### Connections

A connection stores your authentication credentials for a specific app. You create a connection once (OAuth flow, API key entry) and reuse it across modules and scenarios.

```
Connection: "My Gmail - Work Account"
  Type: OAuth 2.0
  Scopes: gmail.readonly, gmail.send
  Token: [encrypted, stored by Make]
  Used in: 14 scenarios
```

Key behaviors:
- Connections are shared across scenarios in an organization
- If a token expires, Make auto-refreshes OAuth tokens
- Team members can use connections without seeing the underlying credentials
- Connections can be verified ("Check" button sends a test API call)

## Scheduling

Make scenarios can run on these schedules:

| Interval | Free Plan | Core Plan | Pro Plan |
|----------|-----------|-----------|----------|
| 15 minutes | ✓ | ✓ | ✓ |
| 5 minutes | ✗ | ✓ | ✓ |
| 1 minute | ✗ | ✗ | ✓ |
| Instant (webhook) | ✓ | ✓ | ✓ |
| Custom cron | ✗ | ✓ | ✓ |

Cron expression examples in Make:
- `0 9 * * 1` — Every Monday at 9:00 AM
- `*/30 * * * *` — Every 30 minutes
- `0 0 1 * *` — First day of each month at midnight

## Execution History

Every scenario run is logged. You can access execution history via:
- Scenario → History tab
- Shows: start time, duration, status, operations used, bundles processed

Each execution log shows a visual replay of the scenario with module-by-module input/output data. This is invaluable for debugging.

```
Execution #8421
  Status: Success
  Started: 2024-01-15 14:32:01 UTC
  Duration: 3.2s
  Bundles: 5 processed
  Operations: 25 used
  
  Module 1 (Gmail Watch): Output 5 bundles
    Bundle 1: { subject: "Invoice #1042", from: "alice@acme.com" }
    Bundle 2: { subject: "Invoice #1043", from: "bob@corp.com" }
    ...
  
  Module 2 (Filter): 3 bundles passed, 2 filtered out
  Module 3 (Google Drive Upload): 3 files uploaded
  Module 4 (Sheets Log): 3 rows added
```

## Blueprint Concept

A blueprint is the complete JSON representation of a scenario. It captures:
- All modules and their configurations
- Data mapping expressions
- Filter conditions
- Scheduling settings
- Connection references (not credentials, just connection IDs)

**Use cases for blueprints:**
- Share scenario templates with clients or the Make community
- Version control your scenarios in Git
- Clone scenarios across Make accounts
- Document your automation logic

**Export/Import:**
- Scenario → More → Export Blueprint → downloads `.json` file
- New Scenario → Import Blueprint → upload `.json` file

Note: When importing, connections need to be re-linked since connection IDs differ between accounts.

## Step By Step Tutorial — Building a Multi-Module Scenario

**Goal**: Monitor a Typeform survey for new responses, score each response, update a Google Sheet, and send a personalized email based on score.

**Step 1: Create the scenario**
- Make dashboard → "Create a new scenario"
- Click the "+" to add first module

**Step 2: Add Typeform trigger**
- Search "Typeform" → "Watch Responses"
- Connect your Typeform account
- Select your form
- Max responses: 10

**Step 3: Set up the data mapping**
- Click on the next module position
- Add "Tools" → "Set Multiple Variables"
- Set variable `score` = `{{if(1.answers[0].number >= 8; "promoter"; if(1.answers[0].number >= 6; "passive"; "detractor"))}}`

**Step 4: Add Google Sheets update**
- Add "Google Sheets" → "Update a Row"
- Or "Add a Row" if logging everything
- Map: Email = `{{1.respondent_id}}`, Score Category = `{{3.score}}`, Date = `{{now}}`

**Step 5: Add Router for conditional email**
- Add Router module
- Branch 1 filter: `score = "promoter"`
- Branch 2 filter: `score = "detractor"`
- Branch 3: no filter (default for "passive")

**Step 6: Add email modules to each branch**
- Branch 1 → Gmail "Send Email" with "referral request" template
- Branch 2 → Gmail "Send Email" with "win-back offer" template
- Branch 3 → Gmail "Send Email" with "nurture sequence" template

**Step 7: Test**
- Click "Run once"
- Submit a test Typeform response
- Verify the correct email branch fires

**Step 8: Activate**
- Toggle scenario to ON
- Set schedule to every 15 minutes

## Practice Exercises

**Exercise 1**: Create a scenario that watches a specific Gmail label and, for each new email, creates a task in Todoist with the email subject as the task name and the sender as a comment.

**Exercise 2**: Export a scenario blueprint, open it in a text editor, manually change a module's filter value, save, and reimport it. Verify the change took effect.

**Exercise 3**: Build a scenario that runs on the 1st of every month, fetches all rows from a Google Sheet, and emails a formatted summary (use Text Aggregator to combine rows into one message).

**Exercise 4**: Create two scenarios that communicate via a webhook: Scenario A fires on a Typeform submission and calls Scenario B's webhook URL. Scenario B processes the data and logs it to Airtable. Explore why this pattern is useful for modular design.

## Interview Questions

**Q1: What's the difference between a polling trigger and a webhook trigger in Make?**
A polling trigger makes API calls to the source app at regular intervals (minimum 15 minutes on free plan) to check for new data. A webhook trigger creates a unique URL; the source app sends data to that URL instantly when an event happens. Webhooks are faster, real-time, and consume fewer operations but require the source app to support webhooks.

**Q2: How does Make know which emails it has already processed (deduplication)?**
Make uses a cursor stored per trigger. For Gmail's "Watch Emails", it stores the ID of the last processed email. On the next run, it fetches only emails with a higher ID. This cursor is reset if you click "Reset" on the trigger module. This is why you should never delete and recreate a trigger module carelessly — it can cause duplicate processing or data loss.

**Q3: What happens to incomplete executions in Make?**
If a scenario encounters an error and the error handling directive is "Break", Make stores the incomplete execution. This means the data that was being processed is saved in a queue. You can view these in Scenario → Incomplete Executions, and optionally retry them manually or automatically. This prevents data loss but requires monitoring.

**Q4: How many scenarios can run simultaneously in Make?**
Make runs scenarios concurrently. A single account can have multiple scenarios running at the same time. However, if the same scenario is triggered while it's still running, Make queues the new execution (by default). You can configure sequential vs. parallel execution per scenario.

**Q5: What is the maximum scenario complexity Make supports?**
There is no hard limit on modules per scenario, but practical limits exist around operations per scenario run (based on your plan), memory, and the 40-minute maximum execution time. Complex scenarios with thousands of iterations should be broken into sub-scenarios called via webhooks.

## Common Mistakes

1. **Not testing before activating**: Always run the scenario manually with "Run once" before toggling it ON. Activated scenarios with bugs can send thousands of bad emails or create duplicate records.

2. **Misunderstanding max results**: The "Limit" parameter on polling triggers controls how many items are fetched per run. Setting it too low (e.g., 1) means you process slowly during high-volume periods. Set it appropriately for your data volume.

3. **Forgetting timezone settings**: Scheduled scenarios default to UTC. If you want a scenario to run at 9 AM in your local timezone, configure the organization timezone in settings first.

4. **Not labeling connections clearly**: "Gmail 1" and "Gmail 2" become confusing. Name connections "Gmail - Personal", "Gmail - Client A", etc.

5. **Using scenarios for synchronous logic**: Make is asynchronous by nature. Don't try to use it for real-time user-facing operations that require < 1 second response times.

## Best Practices

- **Keep scenarios focused**: One scenario = one business process. Avoid building a mega-scenario that does everything.
- **Use descriptive names**: "Invoice Processing - SAP → QuickBooks" beats "Scenario 1"
- **Document in the notes panel**: Right-click any module → Add note. Document why, not just what.
- **Set a scenario max execution time**: Prevent runaway scenarios from consuming all operations
- **Use folders**: Organize scenarios into folders by client, team, or function
- **Monitor regularly**: Review execution history weekly, set up error email notifications

## Further Reading

- Make Scenarios documentation: https://www.make.com/en/help/scenarios
- Make Academy - Scenario Basics course: https://academy.make.com
- Blueprint templates: https://www.make.com/en/templates
- Community forum — Scenario Design patterns: https://community.make.com
- Make changelog (new features): https://www.make.com/en/release-notes

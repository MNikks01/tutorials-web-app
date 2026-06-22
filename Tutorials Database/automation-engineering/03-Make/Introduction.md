# Make.com (Formerly Integromat) — Introduction

## Concept Explanation

Make.com is a visual automation platform that lets you design, build, and automate workflows by connecting apps and services through a canvas-based interface. Originally launched as **Integromat** in 2012 in Prague, Czech Republic, it was rebranded to **Make** in 2022 after being acquired by Celonis. Unlike competitors that model workflows as simple linear chains, Make uses a **scenario** metaphor where modules are placed on an infinite canvas and connected visually — much like a flowchart you can actually run.

Make sits in the **iPaaS** (Integration Platform as a Service) category alongside Zapier, n8n, and Workato. Its target users range from no-code business users to professional developers who need fine-grained control over data transformation, scheduling, and error handling.

## Internal Working

Make's execution engine processes data in **bundles**. A bundle is a single unit of data flowing through your scenario — think of it as one row from a spreadsheet, one email, or one API response object. Here's what happens under the hood when a scenario runs:

```
1. TRIGGER MODULE fires (webhook received, scheduler ticks, poll detects new data)
2. INPUT BUNDLE is created from trigger output
3. BUNDLE flows into Module 2
4. Module 2 processes the bundle and outputs 0..N new bundles
5. Each output bundle flows independently downstream
6. If a Router exists, each bundle is evaluated against branch filters
7. Operations are counted (each module execution = 1 operation)
8. Results are logged in execution history
9. Incomplete executions are stored if error handling is set to "Break"
```

Make's server infrastructure is cloud-only (no self-hosted option for the main product). Scenarios run on Make's servers; your data passes through their systems. They use a proprietary execution runtime, not a Node.js workflow engine like n8n.

## Visual Diagram (ASCII)

```
┌─────────────────────────────────────────────────────────────────┐
│                    MAKE SCENARIO CANVAS                         │
│                                                                 │
│  ┌──────────┐    ┌──────────┐    ┌──────────┐                  │
│  │ TRIGGER  │───▶│ MODULE 2 │───▶│ MODULE 3 │                  │
│  │(Gmail)   │    │(Filter)  │    │(Slack)   │                  │
│  └──────────┘    └──────────┘    └─────┬────┘                  │
│                                        │                        │
│                              ┌─────────▼──────────┐            │
│                              │      ROUTER        │            │
│                              └──────┬──────┬──────┘            │
│                                     │      │                   │
│                              ┌──────▼──┐ ┌─▼───────┐          │
│                              │ Branch A│ │Branch B │          │
│                              │(if VIP) │ │(default)│          │
│                              └──────┬──┘ └─┬───────┘          │
│                                     │      │                   │
│                              ┌──────▼──┐ ┌─▼───────┐          │
│                              │ Update  │ │  Send   │          │
│                              │  CRM    │ │  Email  │          │
│                              └─────────┘ └─────────┘          │
│                                                                 │
│  Operations Used: 6 (one per module execution per bundle)       │
└─────────────────────────────────────────────────────────────────┘
```

## Real World Example

A freelance photographer uses Make to automate client delivery:
1. Client fills Google Form with their name and email
2. Make receives the form submission (trigger)
3. A Filter checks: is the project type "wedding"?
4. If yes, it creates a folder in Google Drive, uploads sample images, and sends a welcome email via Gmail with a unique client portal link
5. It also creates a contact in HubSpot CRM
6. All of this happens within seconds of form submission, with zero manual work

## Business Example

An e-commerce company runs 50+ scenarios in Make:
- **Order processing**: Shopify order → validate inventory in Airtable → create fulfillment in ShipStation → update customer in Klaviyo
- **Return management**: Return form submission → check order history in MongoDB → create return label via EasyPost API → notify warehouse via Slack
- **Financial reconciliation**: Every night at midnight, pull all Stripe transactions → format into rows → append to Google Sheets → email CFO a summary

The company processes ~15,000 operations/day using Make's Business plan ($59/month for 10,000 ops, with overage pricing).

## Technical Example

A software team uses Make's webhook + API capabilities:

```
Scenario: GitHub PR Merged → Deploy to Staging

Module 1: Webhook (receives GitHub push event)
  - Payload: { ref: "refs/heads/main", repository: { name: "api-service" } }

Module 2: Router
  - Branch A filter: ref = "refs/heads/main"
  - Branch B filter: everything else (do nothing)

Module 3 (Branch A): HTTP Module — POST to deploy endpoint
  - URL: https://deploy.internal/api/trigger
  - Headers: { Authorization: "Bearer {{env.DEPLOY_TOKEN}}" }
  - Body: { service: "api-service", env: "staging" }

Module 4: Slack — post deployment notification
  - Channel: #deployments
  - Message: "api-service deployed to staging at {{now}}"
```

## History of Make (Integromat)

| Year | Event |
|------|-------|
| 2012 | Founded in Prague by Ondřej Gazda and Václav Novotný as Integromat |
| 2013 | First public release, targeting European SMB market |
| 2016 | Series A funding, expansion to US market |
| 2019 | 500,000+ users, 600+ integrations |
| 2020 | Celonis acquires Integromat |
| 2022 | Rebranded as Make.com with new UI and pricing |
| 2023 | AI features added (AI transformer module), 1M+ users |
| 2024 | Make AI, custom AI agents, enhanced enterprise features |

## Architecture Differences vs Zapier and n8n

### Make vs Zapier
| Dimension | Make | Zapier |
|-----------|------|--------|
| Workflow model | Visual canvas (non-linear) | Linear chain (steps) |
| Data model | Bundles (multiple items per run) | Single item per run |
| Pricing unit | Operations | Tasks |
| Free tier | 1,000 ops/month | 100 tasks/month |
| Complexity ceiling | High (iterators, aggregators, data stores) | Medium (paths, sub-zaps) |
| Learning curve | Steeper | Gentler |
| Developer features | HTTP module, webhooks, data stores | Code step (JS/Python), webhooks |

### Make vs n8n
| Dimension | Make | n8n |
|-----------|------|-----|
| Hosting | Cloud only | Cloud + self-hosted |
| Open source | No | Yes (fair-code) |
| Pricing model | SaaS subscription | Free self-hosted, $20+/month cloud |
| Visual style | Canvas with circular modules | Canvas with rectangular nodes |
| Custom code | Limited (functions in formulas) | Full JS/Python code nodes |
| Data privacy | Data flows through Make servers | Self-hosted = your servers |
| Integrations | 1,500+ | 400+ (but custom nodes possible) |

## Step By Step Tutorial — Your First Make Scenario

**Goal**: When you receive an email in Gmail with subject containing "Invoice", automatically save the attachment to Google Drive and log the sender in a Google Sheet.

**Step 1: Create a Make account**
- Go to make.com, sign up free
- Verify email, complete onboarding

**Step 2: Create a new scenario**
- Click "Create a new scenario"
- You land on the blank canvas

**Step 3: Add the Trigger module**
- Click the large "+" circle on canvas
- Search for "Gmail"
- Select "Watch Emails" (polling trigger, checks every 15 minutes on free plan)
- Connect your Google account via OAuth
- Configure: Label = INBOX, Max results = 5

**Step 4: Add a Filter**
- Click the wrench icon between modules
- Add filter: "Subject" → "Contains" → "Invoice"

**Step 5: Add Google Drive module**
- Click "+" after filter
- Search "Google Drive" → "Upload a File"
- Map: File = `{{1.attachments[].data}}`, File Name = `{{1.attachments[].filename}}`

**Step 6: Add Google Sheets module**
- Click "+" after Drive module
- "Google Sheets" → "Add a Row"
- Map: Sender = `{{1.from.value[].address}}`, Date = `{{now}}`, Subject = `{{1.subject}}`

**Step 7: Test the scenario**
- Click "Run once"
- Send yourself a test email with "Invoice" in subject and an attachment
- Watch modules light up green as they execute

**Step 8: Activate the scenario**
- Toggle the scenario ON
- Set scheduling to every 15 minutes (or upgrade for instant triggers)

## Practice Exercises

**Exercise 1 (Beginner)**: Create a scenario that polls a public RSS feed every hour and posts new items to a Slack channel. Map the title, link, and published date.

**Exercise 2 (Intermediate)**: Build a contact sync: when a new row is added to Google Sheets (with Name, Email, Phone), create or update a contact in HubSpot. Handle the case where the contact already exists.

**Exercise 3 (Advanced)**: Create a webhook-triggered scenario that:
- Receives a JSON payload `{ orderId, items: [], customerId }`
- Iterates over the items array
- For each item, makes a REST API call to check inventory
- Aggregates the results
- Sends a summary Slack message

**Exercise 4 (Expert)**: Build an error-aware scenario that processes data and uses a custom error handler to log failures to a Google Sheet with timestamp, module name, and error message.

## Interview Questions

**Q1: What is the difference between an operation and a task in Make?**
An operation in Make is counted once per module execution per bundle. So if a scenario has 3 modules and processes 10 bundles, that's 30 operations. This is important to understand because Make's pricing is based on operations, not scenario runs.

**Q2: How does Make handle errors differently from Zapier?**
Make provides explicit error handlers with four directives: Break (stop, save incomplete execution), Rollback (undo transactional operations), Commit (force-finalize), and Ignore (skip error, continue). Zapier's error handling is simpler — paths can handle errors but there's no concept of rollback or incomplete execution storage.

**Q3: Can Make be self-hosted?**
No. Make is cloud-only. If data sovereignty is a requirement, n8n is the alternative with self-hosting support. Make does offer enterprise data residency options in specific regions.

**Q4: What is a blueprint in Make?**
A blueprint is the JSON export of a Make scenario. You can export any scenario as a blueprint file (.json) and import it into another Make account. This is useful for sharing templates, backup, and deployment across environments.

**Q5: How does Make's data mapping differ from Zapier's?**
Make uses an inline formula editor with a rich set of built-in functions (similar to spreadsheet formulas). Zapier uses field mapping with limited transformations — you need a Formatter step for complex transformations. Make's mapping is more powerful but has a steeper learning curve.

## Common Mistakes

1. **Forgetting to count operations**: Iterating over 1,000 items with 5 modules = 5,000 operations. Plan your operation budget before building complex scenarios.

2. **Using polling triggers when webhooks exist**: Many apps support webhooks (instant triggers) but beginners default to polling. Webhooks are faster and use fewer operations.

3. **Not handling empty arrays**: If an iterator receives an empty array, it produces zero bundles. Downstream modules never run. Add a filter after your trigger to check that data exists.

4. **Hardcoding credentials**: Never put API keys in HTTP module URLs or body fields directly. Use Make's connections system or environment variables.

5. **Not using data stores for cross-scenario state**: If two scenarios need to share data, use Make's built-in Data Stores instead of hacking around it with Google Sheets.

6. **Ignoring incomplete executions**: When Break error handling is enabled and an error occurs, Make saves the state. Beginners ignore these and their data silently piles up unprocessed.

## Best Practices

- **Name every module descriptively**: "Get Invoice Emails" is better than "Gmail 1"
- **Use scenario notes**: Add notes to complex branches explaining business logic
- **Test with real data early**: Make's "Run once" lets you test with live data before activating
- **Set up error notifications**: Always add an email notification on scenario error in scenario settings
- **Version control blueprints**: Export blueprint JSON after major changes and store in Git
- **Use data stores sparingly**: Data stores have size limits; for large datasets use external databases
- **Batch operations**: Aggregate bundles before making API calls to reduce operation count
- **Monitor execution history**: Check weekly for patterns of failures or slow executions

## Further Reading

- Make Help Center: https://www.make.com/en/help
- Make Academy (free courses): https://academy.make.com
- Make Community Forum: https://community.make.com
- Blueprint library (templates): https://www.make.com/en/templates
- Make API documentation: https://www.make.com/en/api-documentation
- Integromat to Make migration guide: https://www.make.com/en/help/migration
- "Automate It" book by Shawn Chalmers (covers Make extensively)

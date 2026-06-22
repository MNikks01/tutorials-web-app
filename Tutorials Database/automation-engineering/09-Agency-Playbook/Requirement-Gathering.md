# Requirement Gathering for Automation Projects

## Why Requirements Matter

More automation projects fail from poor requirements than from technical problems. When you start building before you fully understand the current process, edge cases, and desired outcome, you build the wrong thing. Fixing a wrong automation is often more expensive than building a right one from scratch.

Great requirement gathering produces:
- A shared, documented understanding of the current state
- A clear, agreed-upon picture of the desired state
- A technical specification detailed enough to build without guessing
- A scope boundary that protects you from unbounded expansion

This document covers the full process from first contact through signed-off requirements.

---

## Process Overview

```
CURRENT STATE ANALYSIS
        │
        ├── Process inventory
        ├── Stakeholder interviews
        ├── Process mapping (as-is)
        └── Pain point documentation
                │
                ▼
DESIRED STATE DEFINITION
        │
        ├── Outcome definition
        ├── Process mapping (to-be)
        ├── Success criteria
        └── Edge case identification
                │
                ▼
TECHNICAL REQUIREMENTS
        │
        ├── Integration inventory
        ├── Data flow mapping
        ├── Authentication/API research
        ├── Volume and performance requirements
        └── Error handling requirements
                │
                ▼
REQUIREMENTS DOCUMENT
        │
        └── Reviewed and signed off by client
```

---

## Phase 1: Current State Analysis

### Process Inventory

Before mapping any single process, get a full picture of what exists. Ask the client to describe their top 10 most manual, repetitive processes. Write them all down even if you will only automate 2–3 of them.

**Process inventory worksheet:**

For each process, capture:
- Process name and brief description
- Who performs it (role, not name)
- How often (hourly, daily, weekly, monthly, ad-hoc)
- Time taken per occurrence
- Tools involved (source, destination, and any manual steps)
- Error rate (how often does it go wrong?)
- Cost of failure (what happens when it breaks?)

**Sample inventory table:**

```
Process            | Who       | Frequency | Time/run | Tools          | Errors/mo
-------------------|-----------|-----------|----------|----------------|----------
Order → Fulfillment| Ops Mgr   | Per order | 8 min    | Shopify→3PL    | 3-5
Lead → CRM entry   | Sales Rep | Per lead  | 5 min    | Form, HubSpot  | 2-3
Invoice creation   | Accountant| Per client| 20 min   | QuickBooks     | 1-2
Weekly report      | Ops       | Weekly    | 3 hours  | Sheets, email  | 0
```

**Prioritization (ROI matrix):**

Plot each process on this 2x2 matrix:

```
          │ HIGH ROI
          │
  EASY    │    [2]          [1]
  TO      │  Build next    Build first
  BUILD   │
──────────┼───────────────────────────── 
  HARD    │    [4]          [3]
  TO      │  Skip/defer   Build if budget
  BUILD   │
          │ LOW ROI
```

Focus your scope on quadrant 1 first, then 2, then 3. Avoid quadrant 4 entirely.

---

### Stakeholder Interviews

Speak to everyone who touches the process, not just the decision-maker. Executors see things that managers do not.

**Interview participants:**
- The person who runs the process daily (who does the manual work)
- The manager who owns the process (who defines success)
- Anyone who receives the output of the process
- IT/technical contact (access, security, integration constraints)

**Interview guide:**

Opening: "I want to understand this process exactly as it works today — not ideally, but actually. Walk me through what you do from start to finish."

Probes:
- "What do you do first?"
- "Then what happens?"
- "Who do you hand it off to?"
- "What does that email/form/tool look like?"
- "What do you do when [specific edge case]?"
- "What's the most frustrating part of this?"
- "What breaks most often?"
- "Is there anything you do that's not documented anywhere?"

Closing: "If we could make this process perfect for you, what would change?"

**Record everything.** With permission, record the call. Otherwise take verbatim notes for critical steps.

---

### As-Is Process Mapping

Document the current process as a flowchart. Use simple notation:

```
Symbols:
[   ] = Manual action (rectangle)
<   > = Decision point (diamond)
(   ) = System/tool involved (rounded rectangle)
→     = Flow direction
```

**Example: Lead to CRM entry (as-is)**

```
Lead fills out website form
        │
        ▼
(Website sends email to sales@company.com)
        │
        ▼
[Sales rep reads email]
        │
        ▼
[Sales rep opens HubSpot manually]
        │
        ▼
[Creates new contact, copies name/email/phone from email]
        │
        ▼
[Assigns to deal stage "New Lead"]
        │
        ▼
<Lead source = paid ad?>
   Yes │          │ No
       ▼          ▼
[Adds campaign  [Leaves source
tag manually]    blank]
       │          │
       └────┬─────┘
            ▼
[Sends intro email manually]
            │
            ▼
[Logs activity in HubSpot]
```

Every manual step is a candidate for automation. Every decision point is a logic branch you need to handle.

---

## Phase 2: Desired State Definition

### Outcome Definition

After mapping the current state, work with the client to define exactly what success looks like. Be specific.

**Bad desired state:** "We want the lead process to be automated."

**Good desired state:** "When a lead submits the website form, they are automatically added to HubSpot within 30 seconds with the correct fields populated, assigned to the right sales rep via round-robin, and an intro email is sent from the rep's Gmail within 2 minutes. The lead source should be captured from UTM parameters. The sales rep should receive a Slack notification with lead details."

Walk through each step of the as-is and ask: "What should happen here automatically?"

### To-Be Process Map

Build the automated version of the flow:

```
Lead submits website form
        │
        ▼
(Webhook fires to n8n)
        │
        ▼
[n8n: Extract name, email, phone, message]
        │
        ▼
[n8n: Extract UTM source from form metadata]
        │
        ▼
[n8n: Check HubSpot for existing contact]
        │
        ▼
<Contact exists?>
   Yes │              │ No
       ▼              ▼
[Update existing   [Create new contact
 contact record]    in HubSpot]
       │              │
       └──────┬───────┘
              ▼
[n8n: Assign to next sales rep in round-robin list]
              │
              ▼
[n8n: Send intro email via Gmail API as that rep]
              │
              ▼
[n8n: Send Slack DM to assigned rep with lead card]
              │
              ▼
[n8n: Log activity in HubSpot]
```

---

### Success Criteria

Define what "working" means before you build it. These become your acceptance criteria.

**Functional requirements:**
- [ ] Lead creates/updates in HubSpot within 60 seconds of form submission
- [ ] Round-robin assigns correctly across all 4 sales reps
- [ ] Intro email is sent from the assigned rep's Gmail (not a shared address)
- [ ] UTM parameters are captured on the HubSpot contact record
- [ ] Slack notification is sent with: name, email, phone, message, source
- [ ] Duplicate check works — existing contacts are updated, not duplicated

**Non-functional requirements:**
- [ ] System handles 50 submissions/hour without delays
- [ ] If HubSpot API is down, form submissions are queued (not lost)
- [ ] Error notifications go to [email] within 5 minutes of any failure

**Out of scope (explicitly documented):**
- CRM cleanup of existing contact records
- Integration with Salesforce (separate project)
- Email sequence automation beyond the first intro email

---

### Edge Case Identification

Edge cases are where automations break. Identify them now.

**Standard edge case questions:**

Data issues:
- What if the required field is missing? (No email, no phone)
- What if the data is in an unexpected format?
- What if the same person submits the form twice?
- What if names contain special characters or non-ASCII?

System issues:
- What if the destination API is down?
- What if rate limits are hit?
- What if authentication expires?
- What if a webhook fires twice for the same event?

Business logic:
- What if no sales rep is available (vacation, departed employee)?
- What if the lead is from a blocked domain (competitors, spam)?
- What if a lead is flagged as a duplicate but the rep wants a new entry?

Document every edge case with a defined behavior: ignore, log, alert, or handle with specific logic.

---

## Phase 3: Technical Requirements

### Integration Inventory

For each system involved, document:

```
System Name:         HubSpot CRM
Version/Plan:        Professional
Authentication:      OAuth 2.0 / Private App token
API Documentation:   developers.hubspot.com/docs/api/crm/contacts
Rate Limits:         100 requests/10 seconds per private app
Sandbox Available:   Yes (test portal: portal-id-123)
Access Contact:      [IT contact name] — can grant API access
Key Operations:      Create contact, update contact, search by email
Known Limitations:   Cannot bulk-create more than 100 contacts/request
```

Fill this out for every system in the integration:

**Template:**
```
System Name:
Version/Plan:
Authentication method:
API docs URL:
Rate limits:
Test environment available: Y/N
Who grants access:
Key operations needed:
Known limitations or constraints:
Special notes:
```

### Data Flow Diagram

Show how data moves between systems:

```
[Website Form]
      │
      │ Webhook POST (JSON)
      │ {name, email, phone, message, utm_source, utm_campaign}
      ▼
[n8n Workflow Engine]
      │
      ├──► [HubSpot] ──► Creates/Updates Contact
      │         └──────── Returns contact_id
      │
      ├──► [Google Sheets] ──► Logs submission for record-keeping
      │
      ├──► [Gmail API] ──► Sends email as assigned rep
      │
      └──► [Slack API] ──► Posts to #new-leads channel
```

**Data transformation documentation:**

If data is transformed between systems, document exactly how:

```
Input field:         full_name (string, "John Smith")
Output fields:       firstname ("John"), lastname ("Smith")
Transformation:      Split on first space; everything after first space = lastname
Edge case:           Single-word names → firstname = full_name, lastname = ""
Edge case:           Names with multiple spaces → lastname = everything after first space
```

---

### Volume and Performance Requirements

Capture these numbers to inform architecture decisions:

```
Expected volume:
  - Peak form submissions/hour: 25
  - Average submissions/day: 50
  - Largest single batch (if any): N/A

Performance requirements:
  - Max latency from trigger to completion: 60 seconds
  - Uptime requirement: 99.5% (about 3.6 hours downtime/month)
  - Data retention: 90 days of execution logs

Current data volume:
  - Existing contacts in HubSpot: 12,000
  - New contacts expected per month: 500
```

These numbers determine whether you need a basic setup (single n8n instance) or a scaled architecture.

---

## Phase 4: Requirements Document

### Document Structure

The requirements document is what you and the client sign off on before build starts. It is your protection against scope creep.

```
AUTOMATION REQUIREMENTS DOCUMENT

Project:        [Project Name]
Client:         [Company Name]
Prepared by:    [Your Name]
Date:           [Date]
Version:        1.0

1. EXECUTIVE SUMMARY
   [2-3 sentences: problem, solution, expected outcome]

2. CURRENT STATE
   2.1 Process Description (narrative)
   2.2 As-Is Process Map (flowchart)
   2.3 Pain Points and Impact

3. DESIRED STATE
   3.1 Outcome Definition
   3.2 To-Be Process Map (flowchart)
   3.3 Success Criteria (functional and non-functional)

4. TECHNICAL SPECIFICATIONS
   4.1 Integration Inventory (one entry per system)
   4.2 Data Flow Diagram
   4.3 Data Transformation Rules
   4.4 Edge Case Handling
   4.5 Volume and Performance Requirements
   4.6 Error Handling Requirements

5. OUT OF SCOPE
   [Explicitly list what is NOT included]

6. ASSUMPTIONS
   [List assumptions you are making that, if wrong, would change scope]
   Examples:
   - Client will provide API credentials within 3 business days of kickoff
   - HubSpot plan includes API access
   - Existing form uses Typeform (any change requires re-scoping)

7. OPEN QUESTIONS
   [List anything still unresolved — must be resolved before build]

8. APPROVAL
   Client signature confirms scope as described.
   Any work outside this scope will be quoted separately.

   Client: _________________ Date: _______
   Agency: _________________ Date: _______
```

### Signoff Process

Email the document to the client with:

```
"Attached is the requirements document for [Project]. This captures
everything we discussed and defines exactly what will be built.

Please review it carefully — specifically:
- Section 5 (Out of Scope) — what we will NOT build in this engagement
- Section 6 (Assumptions) — if any of these are wrong, let me know
- Section 7 (Open Questions) — I need answers to these before we begin

If everything looks right, please sign and return. We will not begin
development until this is signed."
```

Typical review time is 1–3 business days. Follow up if you do not hear back within 3 days.

---

## Common Requirement Gathering Mistakes

**Accepting vague requirements:** "Make it automated" is not a requirement. Push until you have a specific, testable statement.

**Skipping the as-is:** If you do not know what exists today, you will build the wrong thing or discover mid-build that the "simple" process is actually complex.

**Not talking to the executor:** The person who does the work knows things the manager does not. Always interview the person who actually clicks the buttons.

**Ignoring edge cases:** The happy path is 20% of the logic. Edge cases are the other 80%. Discover them now.

**No signoff:** Without a signed requirements document, scope creep is unlimited. Every "small addition" the client requests was "always part of the plan." Protect yourself.

**Assuming API access:** Always confirm API access exists and has the required permissions before you start building. "We use HubSpot" does not mean "we have API access." Check the plan tier and confirm who can generate tokens.

# Zapier — Actions

## What Is an Action

An action is what Zapier does in a destination app when a trigger fires. Each action step:
1. Connects to a specific app
2. Performs a specific operation (create, update, find, send)
3. Receives data from previous steps
4. Outputs its result for use in subsequent steps

Every action that **successfully executes** consumes one task from your plan.

```
Data flow through actions:

Trigger output
    │
    │  {name: "Jane", email: "jane@co.com", score: 92}
    ▼
Action 1: Create HubSpot Contact
    │  outputs: {contactId: "hs_123", ...}
    ▼
Action 2: Create Google Sheets Row
    │  outputs: {rowNumber: 42, spreadsheetUrl: "..."}
    ▼
Action 3: Send Slack Message
       "New contact Jane (ID: hs_123) added to Sheets row 42"
```

## Action Types

### 1. Create Actions

Create a new record in an app. The most common action type.

```
Examples:
┌─────────────────────────────────────────────────────┐
│  App           │ Create Action                       │
├─────────────────────────────────────────────────────┤
│  HubSpot       │ Create Contact / Create Deal        │
│  Google Sheets │ Create Spreadsheet Row              │
│  Airtable      │ Create Record                       │
│  Notion        │ Create Page / Create Database Item  │
│  Jira          │ Create Issue                        │
│  Gmail         │ Send Email                          │
│  Slack         │ Send Channel Message / Send DM      │
│  Stripe        │ Create Customer / Create Invoice     │
│  Trello        │ Create Card                         │
│  Asana         │ Create Task                         │
└─────────────────────────────────────────────────────┘
```

### 2. Update Actions

Modify an existing record. Requires knowing the record's ID (usually from a Search action or from the trigger).

```
Update flow:
Step 1: Get record ID (from trigger or search)
Step 2: Update action uses that ID

Example:
┌──────────────────────────────────────────────┐
│  Trigger: Stripe Payment Succeeded            │
│  Output: {customerId: "cus_abc123", ...}     │
│                 │                             │
│                 ▼                             │
│  Action: HubSpot Update Contact              │
│  Contact ID: {{customerId}}   ← from trigger │
│  Lifecycle Stage: Customer                   │
└──────────────────────────────────────────────┘
```

### 3. Search Actions

Look up a record by a value (email, name, ID). Returns the record if found, or can trigger a fallback path if not found.

```
Search action behavior:

Found:     Returns the record → next step uses its data
Not found: 
  Option A → Zap stops (default)
  Option B → Create a new record (search-or-create)
  Option C → Continue with empty data

Search-or-create is powerful:
┌───────────────────────────────────────────────────┐
│  Find HubSpot Contact by Email                   │
│  Email: {{email from trigger}}                   │
│                                                   │
│  ✓ Create HubSpot Contact if it doesn't exist   │
│    → Automatically creates if not found          │
│    → Returns either found or created record      │
└───────────────────────────────────────────────────┘
```

### 4. Search-and-Create (Upsert)

A combined action that searches first, creates if not found. Zapier calls these "Search or Create" actions. Available on select apps.

```
Use case: Sync contacts without creating duplicates

Without search-or-create:
  New form submission → Always create HubSpot contact
  → PROBLEM: duplicate contacts for the same person

With search-or-create:
  New form submission → Find HubSpot Contact by Email
                         → Found: update existing
                         → Not found: create new
  → No duplicates
```

## Field Mapping

Field mapping is how you connect data from trigger/previous steps to action fields. It's the most critical skill in building effective Zaps.

### Static Values

Type a fixed value directly into the field:

```
Action: Send Slack Message
Channel: #sales          ← static value
Message: New lead received  ← static value
```

### Dynamic Values (Field Mapping)

Click inside a field and select a data pill from previous steps:

```
Action: Send Slack Message
Channel: #sales
Message: New lead: [Full Name] from [Company] (email: [Email Address])

Where [Full Name], [Company], [Email Address] are data pills
from the trigger step.

Result at runtime:
"New lead: Jane Smith from Acme Corp (email: jane@acme.com)"
```

### Mixing Static and Dynamic

```
Subject: New order #[Order ID] from [Customer Name]
         ──────────  ─────────        ─────────────
         static      dynamic          dynamic
```

### Nested Data

When trigger data contains objects or arrays, you can access nested fields:

```
Trigger output:
{
  "customer": {
    "name": "Jane Smith",
    "address": {
      "city": "New York",
      "country": "US"
    }
  },
  "items": [
    {"sku": "ABC", "qty": 2},
    {"sku": "XYZ", "qty": 1}
  ]
}

Field mapping:
Customer Name: [customer > name]        → "Jane Smith"
City:          [customer > address > city] → "New York"
First Item SKU: [items > 0 > sku]       → "ABC"
```

## The Formatter Action

Zapier has a built-in **Formatter** action step that transforms data without connecting to an external app. It's not a real "app" — it's a built-in data transformation utility.

```
Formatter categories:
┌───────────────────────────────────────────────┐
│  Text       │ Capitalize, uppercase, lowercase │
│             │ Truncate, trim, find/replace     │
│             │ Extract pattern, split text       │
│             │ Convert to URL slug              │
│                                               │
│  Numbers    │ Format as currency, percentage   │
│             │ Perform math (add, multiply...)  │
│             │ Round, floor, ceil               │
│                                               │
│  Dates      │ Format dates (any format → any) │
│             │ Add/subtract time                │
│             │ Get day of week, month name      │
│                                               │
│  Utilities  │ Extract from JSON                │
│             │ Line item → text                 │
│             │ Lookup table                     │
└───────────────────────────────────────────────┘
```

### Formatter Examples

**Capitalize a name:**
```
Input: "JANE SMITH"
Formatter: Text → Capitalize
Output: "Jane Smith"
```

**Format a date:**
```
Input: "2025-01-15T14:32:00.000Z"
Formatter: Date/Time → Format
Format: "MMMM D, YYYY"
Output: "January 15, 2025"
```

**Extract from text with regex:**
```
Input: "Order #12345 confirmed"
Formatter: Text → Extract Pattern
Pattern: \d+
Output: "12345"
```

**Lookup table (map values):**
```
Input: "us"
Formatter: Utilities → Lookup Table
us → United States
uk → United Kingdom
ca → Canada
Output: "United States"
```

**Math operation:**
```
Input: "150"
Formatter: Numbers → Perform Math Operation
Operation: Multiply
Operand: 1.1
Output: "165" (applying 10% markup)
```

## The Code Action (Webhooks by Zapier — Code)

For operations Formatter can't handle, use "Code by Zapier." This runs JavaScript or Python in Zapier's sandboxed environment.

```javascript
// Code by Zapier — JavaScript example
// Input data from previous steps is available in inputData

const fullName = inputData.fullName; // "jane smith"
const email = inputData.email;       // "jane@example.com"

// Capitalize each word
const capitalized = fullName.split(' ')
  .map(word => word.charAt(0).toUpperCase() + word.slice(1))
  .join(' ');

// Extract domain from email
const domain = email.split('@')[1];

// Return data for next steps
output = {
  displayName: capitalized,        // "Jane Smith"
  emailDomain: domain,             // "example.com"
  initials: fullName.split(' ')
    .map(w => w[0].toUpperCase())
    .join(''),                     // "JS"
  isBusinessEmail: !['gmail.com', 'yahoo.com', 'hotmail.com']
    .includes(domain)              // true
};
```

```python
# Code by Zapier — Python example
name = input_data['full_name']
score = int(input_data['score'])

tier = 'hot' if score > 80 else 'warm' if score > 50 else 'cold'

output = {
  'name_upper': name.upper(),
  'lead_tier': tier,
  'needs_followup': score > 70
}
```

## Action Output Data

Each action returns data that can be used in subsequent steps.

```
Action: Create HubSpot Contact
Returns:
┌─────────────────────────────────────────┐
│  Contact ID: hs_123456                  │
│  Created At: 2025-01-15T14:32:00.000Z  │
│  Lifecycle Stage: Lead                  │
│  Owner ID: 78901                        │
│  Contact URL: https://app.hubspot.com/  │
└─────────────────────────────────────────┘
```

This output is available in all subsequent steps:

```
Action: Send Slack Notification
Message: "New HubSpot contact created:
  Name: [Full Name from trigger]
  HubSpot ID: [Contact ID from HubSpot step]
  View in HubSpot: [Contact URL from HubSpot step]"
```

## Handling Action Errors

Actions can fail for many reasons: API rate limits, invalid data, missing required fields, authentication expiry.

### Error Behavior Options

Per action step, configure what happens on error:

```
Error handling options:
┌───────────────────────────────────────────────────────┐
│  Halt: Stop the Zap, mark as error (default)          │
│  Continue: Log error, move to next step               │
│  Skip:  Skip this step, continue with no output       │
└───────────────────────────────────────────────────────┘
```

For optional enrichment steps, set to "Continue" so a failed lookup doesn't stop critical steps (like sending a notification).

### Auto-Replay

In Zap Settings, enable Auto-Replay to automatically retry failed Zap runs:
- Retries up to 3 times
- With exponential backoff
- Then marks as error if all retries fail

## Common Action Patterns for JS Developers

### Pattern: Create record, then use its ID

```
Step 1: Create Airtable Record
Output: {recordId: "recABC123"}

Step 2: Create Notion Page
Property: Airtable ID = [recordId from step 1]
```

### Pattern: Conditional update

```
Step 1: Search HubSpot Contact by Email
Output: {id: "hs_456", lifecycleStage: "lead"}

Step 2: Update HubSpot Contact
Contact ID: [id from step 1]
Lifecycle Stage: Customer
```

### Pattern: Format then send

```
Step 1: Trigger — Stripe Payment
Output: {amount: 4999, currency: "usd", customerName: "Jane Smith"}

Step 2: Formatter — Numbers
Input: [amount from step 1]
Operation: Divide by 100 (cents to dollars)
Output: {result: "49.99"}

Step 3: Formatter — Numbers  
Input: [result from step 2]
Format: Currency (USD)
Output: {result: "$49.99"}

Step 4: Gmail — Send Email
Subject: "Payment received: [result from step 3]"
Body: "Thank you [customerName from step 1], we received [result from step 3]"
```

## Practice Exercises

1. Create a Zap with a Formatter step: take a form field (full name) and split it into first name + last name
2. Build a search-or-create flow: Typeform submission → Find HubSpot Contact by Email (with create if not found) → Slack notification with contact ID
3. Use Code by Zapier to calculate a value: take a price from a trigger and compute a 15% tax amount
4. Map nested data: use a Webhooks trigger, POST a nested JSON object, then map a nested field to a Sheets row

## Common Mistakes

1. **Forgetting that Search actions can stop the Zap** — if no record is found and you haven't enabled "create if not found" or "continue," the Zap halts silently
2. **Not checking action output data** — every action returns data; not using it means extra lookup steps later
3. **Overusing Code by Zapier** — Formatter handles most transformations; Code is for complex logic only
4. **Hardcoding values that should be dynamic** — makes the Zap fragile and hard to reuse
5. **Not setting error handling on non-critical steps** — optional enrichment steps should use "Continue" not "Halt"

## Best Practices

1. **Use Search before Create** to avoid duplicate records
2. **Capture action output** — take note of what each action returns and use it in downstream steps
3. **Use Formatter over Code** — Formatter is easier to maintain and understand for future editors
4. **Test every action step** in the editor before publishing
5. **Name action steps descriptively** — "Create HubSpot Contact" not "HubSpot"

## Further Reading

- [Zapier Actions Overview](https://help.zapier.com/hc/en-us/articles/8496288690317)
- [Formatter by Zapier](https://help.zapier.com/hc/en-us/articles/8496276498445-Use-Formatter)
- [Code by Zapier](https://help.zapier.com/hc/en-us/articles/8496275784717-Use-Code-by-Zapier)
- [Search Actions](https://help.zapier.com/hc/en-us/articles/8496288690317-Find-or-search-for-data-in-Zapier)

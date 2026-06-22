# Make Filters — Conditional Data Flow Control

## Concept Explanation

A **Filter** in Make is a conditional gate placed between two modules on a scenario path. When a bundle reaches a filter, Make evaluates the filter condition against the bundle's data. If the condition is **true**, the bundle passes through and continues to the next module. If **false**, the bundle is **stopped** — it never reaches the module after the filter.

Filters are the primary mechanism for preventing unwanted data from flowing through your scenario. Unlike routers (which split flow), a filter is purely a binary gate on a single path. Think of a filter as a bouncer at a club door — it checks criteria and decides yes or no, but doesn't redirect anyone.

Filters can be placed:
- Between any two modules on the main scenario path
- At the entrance of each router branch
- After iterators to filter individual array items

## Internal Working

```
Bundle arrives at filter
        │
        ▼
┌───────────────────┐
│  Evaluate each    │
│  condition        │
│  against bundle   │
└───────┬───────────┘
        │
   AND/OR Logic
        │
   ┌────┴────┐
   │         │
TRUE        FALSE
   │         │
   ▼         ▼
Continue   STOP
to next    bundle
module     here
           (no error,
            bundle
            simply
            discarded)
```

Filter evaluation is synchronous and deterministic — there are no API calls, no delays, no operation cost. The filter is evaluated purely against the in-memory bundle data.

Key behaviors:
- Filtered bundles produce **no error** — they're silently discarded
- Filtered bundles do **not** count as operations for downstream modules
- If ALL bundles are filtered out, the scenario completes with 0 operations for downstream modules
- Filters do not modify data — they only pass or block

## Visual Diagram (ASCII)

```
FILTER IN SCENARIO FLOW
════════════════════════

Upstream Module Output (3 bundles):
  Bundle A: { email: "alice@acme.com", score: 85, plan: "pro" }
  Bundle B: { email: "bob@free.com",   score: 42, plan: "free" }
  Bundle C: { email: "carol@corp.com", score: 91, plan: "pro" }

           [Bundle A] [Bundle B] [Bundle C]
                │          │          │
                ▼          ▼          ▼
        ┌───────────────────────────────┐
        │         FILTER                │
        │  Condition: plan = "pro"      │
        │  AND score > 80              │
        └───────┬───────────┬──────────┘
                │           │
           PASS ✓      STOP ✗
                │           │
        [A] [C]              [B] (discarded)
            │
            ▼
    Next Module receives
    only Bundle A and C

Result: Bob's bundle never reaches the next module.
        No error is thrown. No notification sent.
```

## Real World Example

A real estate agency uses Make to route property inquiry leads:

**Scenario**: New lead from website form → CRM entry → Automated email

**Filter placed between trigger and CRM module**:
- Condition: `budget > 300000` AND `property_type = "residential"`

Without this filter, every spam submission and low-budget inquiry creates a CRM entry and triggers a sales email. With the filter, only qualified leads enter the CRM — saving the sales team from working junk leads.

**Additional filter before the VIP email module**:
- Condition: `budget > 1000000`

Only million-dollar leads get the personalized VIP email from the managing broker. Regular leads get the standard auto-responder.

## Business Example

An e-commerce platform uses filters throughout their order processing scenario:

```
Trigger: Shopify "New Order" webhook

Filter 1: order.financial_status = "paid"
  (Prevents processing unpaid/pending orders)

Module: Create fulfillment record in ShipStation

Filter 2: order.fulfillment_status ≠ "fulfilled"
  (Prevents duplicate fulfillment for already-fulfilled orders)

Module: Send order confirmation email

Filter 3: customer.accepts_marketing = true
  (Only send marketing upsell if customer opted in)

Module: Add to Klaviyo post-purchase flow
```

Without these three filters, orders would be double-processed, customers would receive emails for unfulfilled orders, and unsubscribed customers would get marketing emails (a GDPR violation).

## Technical Example

```
Scenario: GitHub Webhook → Auto-assign Reviewers

Incoming payload (simplified):
{
  "action": "opened",
  "pull_request": {
    "title": "feat: add user authentication",
    "author": "junior-dev",
    "lines_changed": 847,
    "base_branch": "main",
    "labels": ["needs-review", "breaking-change"]
  }
}

Filter 1 — Only process PR opens, not updates:
  action = "opened"

Filter 2 — Only for main branch PRs:
  pull_request.base_branch = "main"

Filter 3 — Flag large PRs for senior review:
  (placed before "Assign Senior Reviewer" module)
  pull_request.lines_changed > 500
  OR pull_request.labels contains "breaking-change"

Filter logic using Make formula in filter value:
  Field: {{length(1.pull_request.labels[])}}
  Operator: Greater than
  Value: 0
```

## Filter Types

### Text Filters
```
Equal to             →  "hello" = "hello"
Not equal to         →  "hello" ≠ "world"
Contains             →  "hello world" contains "world"
Does not contain     →  "hello world" does not contain "xyz"
Starts with          →  "hello" starts with "hel"
Ends with            →  "hello" ends with "llo"
Matches pattern      →  "user@email.com" matches /^[\w.]+@[\w.]+\.[a-z]+$/
Is empty             →  "" or null or undefined
Is not empty         →  any non-null, non-empty value
```

### Numeric Filters
```
Equal to             →  42 = 42
Not equal to         →  42 ≠ 43
Greater than         →  100 > 50
Less than            →  50 < 100
Greater or equal     →  100 >= 100
Less or equal        →  99 <= 100
Between              →  value between 10 and 50 (inclusive)
```

### Date and Time Filters
```
Equal to             →  date matches exactly
Before               →  date is before target date
After                →  date is after target date
Between dates        →  date falls in range
```

### Boolean Filters
```
Is true              →  value = true
Is false             →  value = false
```

### Array Filters
Make doesn't have direct array filters between modules, but you can use:
```
Array is empty       →  length = 0
Array is not empty   →  length > 0
Array contains       →  use with iterator + filter combo
```

## Combining Filters (AND / OR Logic)

### AND Logic (all conditions must pass)
```
Filter: "High-value pro user"
  Condition 1: plan = "pro"       ← AND
  Condition 2: monthly_spend > 100 ← AND
  Condition 3: account_age_days > 90

All three must be true for bundle to pass.
```

### OR Logic (any condition passes)
```
Filter: "Urgent or VIP ticket"
  Condition 1: priority = "urgent"  ← OR
  Condition 2: customer_tier = "vip" ← OR
  Condition 3: escalated = true

Any one being true passes the bundle.
```

### Mixed AND/OR
Make groups conditions. Within a group, conditions are AND. Between groups (separated by "OR" button), they're OR.

```
Group 1 (AND):          Group 2 (AND):
  plan = "pro"    OR      plan = "enterprise"
  spend > 100             spend > 500

Evaluation: (plan="pro" AND spend>100) OR (plan="enterprise" AND spend>500)
```

## Filtering Arrays

Arrays need special handling. You can't directly filter "array contains X" between modules — you need an iterator + filter combination:

```
Module 1: Get all records (returns array of objects)
Module 2: Iterator (splits array into individual bundles)
Module 3: Filter (evaluate each item individually)
  Condition: item.status = "active"
Module 4: Process each active item
Module 5: Array Aggregator (recombine if needed)
```

For simple "is array empty" checks:
```
Filter: array is not empty
  Field: {{length(1.items[])}}
  Operator: Greater than
  Value: 0
```

## Using Functions in Filter Values

Filter values can be Make formula expressions, not just static values:

```
Dynamic filter examples:

"Created today" filter:
  Field: created_at
  Operator: Greater than
  Value: {{addDays(now; -1)}}    ← yesterday's datetime

"Long description" filter:
  Field: {{length(description)}}
  Operator: Greater than
  Value: 200

"Domain check" filter:
  Field: {{split(email; "@")[1]}}
  Operator: Not equal to
  Value: "gmail.com"

"Weekday only" filter:
  Field: {{dayOfWeek(now)}}
  Operator: Between
  Value: 1 (Monday) to 5 (Friday)
```

## Step By Step Tutorial — Adding Filters to a Scenario

**Goal**: Process RSS feed items but only post to Slack if the article is from the last 24 hours and contains specific keywords.

**Step 1: Set up RSS trigger**
- Module 1: RSS "Watch RSS Feed Items"
- Feed URL: https://techcrunch.com/feed/
- Max results: 20

**Step 2: Add first filter — Recency**
- Click the wrench icon (⚙) between Module 1 and the next module
- Click "Add filter"
- Label: "Recent articles only"
- Condition:
  - Field: `{{1.pubDate}}`
  - Operator: Greater than
  - Value: `{{addDays(now; -1)}}`

**Step 3: Add second filter — Keyword relevance**
- Drag to add another filter after the first
- Label: "AI/automation keyword"
- Condition Group 1:
  - `{{1.title}}` contains "AI"
  OR
- Condition Group 2:
  - `{{1.title}}` contains "automation"
  OR
- Condition Group 3:
  - `{{1.description}}` contains "artificial intelligence"

**Step 4: Add Slack module**
- Module 4: Slack "Create a Message"
- Channel: #tech-news
- Message: `*{{1.title}}*\n{{1.link}}\n_{{1.author}} — {{formatDate(1.pubDate; "MMM D, YYYY")}}_`

**Step 5: Test**
- Click "Run once"
- Check which articles pass both filters
- Verify only recent, relevant articles reach Slack

**Step 6: Schedule and activate**
- Run every 1 hour
- Activate scenario

## Practice Exercises

**Exercise 1**: Build a scenario that fetches emails from Gmail. Add a filter that passes only emails where the sender domain is NOT in a list of known spam domains (hint: use "does not contain" with the domain extracted via `split(from; "@")[1]`).

**Exercise 2**: Create a filter that passes bundles only during business hours (Monday-Friday, 9 AM - 5 PM in your timezone). Use `dayOfWeek(now)` and `formatDate(now; "H")` as filter values.

**Exercise 3**: You receive webhook payloads that sometimes have a null `customer.email` field. Add a filter that blocks bundles where email is empty or null, preventing downstream errors.

**Exercise 4 (Advanced)**: Implement a "rate limiter" pattern using Make's Data Stores. Before processing a bundle, check a data store to see how many items you've processed in the last hour. If count >= 10, filter the bundle out. This is a real-world pattern for API rate limiting.

## Interview Questions

**Q1: What happens to a bundle that doesn't pass a filter?**
The bundle is silently discarded. No error is thrown, no notification is sent, and no operations are counted for modules after the filter. This is often a source of bugs — developers expect a notification when data is filtered out, but Make provides none unless you explicitly build error/logging handling for filtered data.

**Q2: How is a filter different from a router branch condition?**
They use the same condition syntax, but a filter is on a single path (pass/block) while a router branch condition determines which branch(es) a bundle enters. Functionally: filter = binary gate, router = multi-way switch. You should use a filter when you want to stop processing a bundle entirely, and a router when you want to direct bundles to different processing paths.

**Q3: Do filters cost operations?**
No. Filters are evaluated by Make's engine without any API calls or external processing. They are purely in-memory evaluations and do not increment your operation counter.

**Q4: Can you use Make's built-in functions in filter conditions?**
Yes. Filter values can be any valid Make formula expression, not just static strings. You can use functions like `length()`, `split()`, `formatDate()`, `addDays()`, `now`, and arithmetic operators. This makes filters very powerful for dynamic conditions.

**Q5: How do you filter on nested object properties?**
Use dot notation in the field selector. For example, to filter on `customer.billing.country`, you'd map the field as `{{1.customer.billing.country}}`. Make's mapping panel lets you navigate nested objects using the visual picker or typing the path manually.

## Common Mistakes

1. **Expecting an error when data is filtered**: Filters silently discard bundles. If your scenario stops working and no error appears, a filter may be blocking all data. Add a temporary logging module before each filter to debug.

2. **Filter condition is always false due to type mismatch**: Comparing a string "100" with a numeric 100 using "Greater than" may not work as expected. Make often handles coercion, but be explicit — use `parseNumber()` to convert strings to numbers.

3. **Empty string vs null**: `is empty` catches both null and empty string "". `equal to ""` only catches empty string, not null. Be aware of which you need.

4. **Case sensitivity**: Text comparisons in Make are case-sensitive by default. "Hello" ≠ "hello". Use `lower()` function if you need case-insensitive comparison: `{{lower(1.status)}} = "active"`.

5. **Date comparison timezone issues**: When comparing dates with `now`, Make uses UTC. If your data has local timezone timestamps, convert properly using `parseDate()` with timezone parameter.

6. **Forgetting OR vs AND logic**: Multiple conditions in the same filter group are AND. Click the "OR" button between groups to create OR logic. Mixing these up is a very common mistake.

## Best Practices

- **Label every filter**: Give each filter a clear business-logic name like "Only paid customers" or "Exclude test accounts"
- **Log before filtering during development**: Temporarily add a data store write or webhook.site call before filters to see what data is arriving
- **Start permissive, tighten later**: During development, use loose filters. After testing, add stricter conditions
- **Document complex filter logic**: Add a note to the filter explaining why the condition exists
- **Test edge cases**: What happens if the field is null? Empty array? Unexpected data type? Test these explicitly
- **Prefer filters over routers for simple binary logic**: If you only need pass/block (not redirect), a filter is simpler than a router with one branch

## Further Reading

- Make Filter documentation: https://www.make.com/en/help/modules/filter
- Make Functions reference: https://www.make.com/en/help/functions
- Make Academy — Filters and Conditions lesson
- Community guide: "Advanced filter patterns in Make" — community.make.com
- Make formula tester (inline in the mapping panel)

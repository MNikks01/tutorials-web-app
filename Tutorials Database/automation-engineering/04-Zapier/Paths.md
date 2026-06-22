# Zapier — Paths

## What Are Paths

Paths let you add conditional logic (branching) to your Zaps. Instead of a single linear sequence, you define conditions — and Zapier runs different actions depending on which condition is met.

Paths require a **Professional plan** or above.

```
Without Paths (linear):
  Trigger → Action 1 → Action 2 → Action 3
  (same thing happens every time)

With Paths (branching):
  Trigger
    │
    ├── Path A (if condition A is true) → Action A1 → Action A2
    │
    ├── Path B (if condition B is true) → Action B1 → Action B2
    │
    └── Path C (else/fallback) → Action C1
```

## Real-World Use Cases

```
Use case 1: Route leads by company size
  Trigger: New HubSpot Contact
    ├── Path A: employees > 500  → Create enterprise deal, notify enterprise sales
    ├── Path B: employees > 50   → Create SMB deal, notify SMB team
    └── Path C: else             → Tag as small biz, add to nurture sequence

Use case 2: Handle support tickets by priority
  Trigger: New Zendesk Ticket
    ├── Path A: priority = critical → Page on-call via PagerDuty
    ├── Path B: priority = high    → Slack #support-urgent, create Jira issue
    └── Path C: else               → Add to queue, send acknowledgment email

Use case 3: E-commerce order routing
  Trigger: New Shopify Order
    ├── Path A: total > $500      → Premium fulfillment + handwritten note
    ├── Path B: product = digital → Deliver digital download, no shipping
    └── Path C: else              → Standard fulfillment workflow
```

## Setting Up Paths

### Step 1: Add a Paths Step

In the Zap editor, after your trigger (or any action), click the "+" button → search for "Paths by Zapier" → add it.

```
Zap structure with Paths:

[1] Trigger
[2] Formatter (optional prep step)
[3] Paths by Zapier ────┬─── [Path A]
                        │    [A1] Action
                        │    [A2] Action
                        │
                        ├─── [Path B]
                        │    [B1] Action
                        │
                        └─── [Path C]
                             [C1] Action
```

### Step 2: Configure Path Conditions

Each path has a set of filter conditions that determine when it runs. Click on a path to configure its rules.

#### Condition Operators

```
Text conditions:
  (Text) contains              "enterprise"
  (Text) does not contain      "test"
  (Text) exactly matches       "hot_lead"
  (Text) does not exactly match
  (Text) starts with
  (Text) ends with
  (Text) is empty              (no value needed)
  (Text) is not empty

Number conditions:
  (Number) greater than        "100"
  (Number) less than           "50"
  (Number) greater than or equal to
  (Number) less than or equal to
  (Number) exactly matches     "500"
  (Number) does not match

Date conditions:
  (Date/Time) is before
  (Date/Time) is after
  (Date/Time) on or before
  (Date/Time) on or after
```

### Step 3: Configure AND / OR Logic

Within a single path, you can combine multiple conditions:

```
AND logic (all must be true):
  Company size > 100
  AND Country = "US"
  AND Deal value > $10,000
  → All three conditions must be true

OR logic (any must be true):
  Priority = "critical"
  OR Escalated = "true"
  → Either condition triggers this path
```

You can mix AND and OR within a path condition group.

### Step 4: Set Up Actions for Each Path

Each path can have its own sequence of actions, completely independent from other paths.

```
Path A — Enterprise Lead:
  [A1] Create HubSpot Deal (amount: {{deal_value}})
  [A2] Assign to Sarah (enterprise sales rep)
  [A3] Send Slack DM to Sarah: "New enterprise lead: {{company}}"
  [A4] Create Jira Epic for enterprise onboarding

Path B — SMB Lead:
  [B1] Create HubSpot Deal (amount: {{deal_value}})
  [B2] Assign to round-robin sales queue
  [B3] Post to #smb-leads Slack channel

Path C — Small Business:
  [C1] Add to HubSpot nurture sequence
  [C2] Send automated welcome email
```

## Path Evaluation Order

Paths are evaluated in order — the first path whose conditions are met runs. The others are skipped.

```
Evaluation order matters:

Path A: employees > 500   ← checked first
Path B: employees > 50    ← checked second (only if Path A didn't match)
Path C: else              ← checked last (runs if A and B didn't match)

If company has 750 employees:
  Path A check: 750 > 500 → TRUE → Path A runs, stop checking
  Path B: never evaluated
  Path C: never evaluated

If company has 75 employees:
  Path A check: 75 > 500 → FALSE
  Path B check: 75 > 50  → TRUE → Path B runs, stop checking
  Path C: never evaluated
```

**Important:** Order your paths from most specific to least specific. Most restrictive conditions first.

## Multiple Paths Running Simultaneously

By default, only the **first matching path** runs. But you can change this in Path settings to allow **multiple paths** to run if multiple conditions match.

```
Multiple paths mode:

Trigger: New Lead
  Company size: 600 (enterprise)
  Country: UK (international)

Path A: employees > 500        → TRUE, runs
Path B: country != "US"        → TRUE, also runs (if multiple paths enabled)
Path C: else

Result: Both Path A and Path B run
Use case: Apply multiple tag/categorization actions in parallel
```

Enable multiple paths: In the Paths step settings, toggle "Allow multiple paths to run."

## The "Else" / Fallback Path

Always include a fallback path to handle cases that don't match your explicit conditions:

```
Without fallback:
  Path A: score > 80 → hot lead actions
  Path B: score > 50 → warm lead actions
  
  Lead with score = 20 → NO path matches → Zap silently does nothing
  → Data loss / missed processing

With fallback:
  Path A: score > 80 → hot lead actions
  Path B: score > 50 → warm lead actions
  Path C: else       → cold lead actions (always runs if A and B don't match)
  
  Lead with score = 20 → Path C runs
```

To create a fallback: Add a path with no conditions (leave condition fields empty). It becomes the "always run if nothing else matched" path.

## Combining Paths with Filters

Paths and Filters solve similar problems but work differently:

```
Filter (simpler): Stop or continue based on one condition
  Trigger → Filter: score > 50 → Action (only runs if score > 50)
  Use when: Binary yes/no decision

Paths (powerful): Different actions for different conditions
  Trigger → Paths:
    Path A (score > 80) → enterprise actions
    Path B (score > 50) → mid-tier actions
    Path C (else)       → cold actions
  Use when: Multiple distinct outcomes based on conditions
```

For simple "stop if condition not met" logic, use a Filter step — it's simpler and doesn't require Professional plan.

## Nested Paths

You can add a Paths step inside a Path to create nested branching:

```
[1] Trigger: New Order

[2] Paths (by region):
    ├── Path A: Region = "US"
    │   [A1] US warehouse routing
    │   [A2] Paths (by order size):
    │         ├── Path A1: total > $100 → expedited shipping
    │         └── Path A2: else         → standard shipping
    │
    └── Path B: Region = "EU"
        [B1] EU warehouse routing
        [B2] Add VAT to order
```

Use nested paths sparingly — they create complex Zap structures that are hard to debug. Prefer flat paths with compound conditions when possible.

## Data Availability in Paths

Inside each path, you can access:
- All trigger data
- Data from any action steps that ran **before** the Paths step
- Data from action steps **within the same path** (for later steps in that path)

You cannot access data from other paths' action steps.

```
Data accessibility:

[1] Trigger: {email, name, company, score}     ← available in ALL paths
[2] Formatter: {formattedName}                  ← available in ALL paths
[3] Paths:
    ├── Path A:
    │   [A1] Create HubSpot: {contactId}       ← only available in Path A steps
    │   [A2] Use: email, name, company, score,  ← can use all prior data
    │          formattedName, contactId
    │
    └── Path B:
        [B1] Use: email, name, company, score, formattedName
        [B2] CANNOT use: contactId (it belongs to Path A)
```

## Task Consumption in Paths

Zapier only charges tasks for the path that actually runs:

```
3-path Zap, one record processed:
  Path A: 3 actions (but didn't run) → 0 tasks
  Path B: 2 actions (ran!) → 2 tasks
  Path C: 4 actions (but didn't run) → 0 tasks
  
Total tasks consumed: 2

This makes Paths cost-efficient compared to
running all actions + conditional logic in code.
```

## Debugging Path Logic

When a Zap run includes paths, Zap History shows which path ran:

```
Zap History entry:
  Run: 2025-01-15 14:32:00
  Status: Success
  Steps:
    ✓ Trigger: New HubSpot Contact
    ✓ Paths by Zapier: Path B matched (SMB Lead)
    ✓ [B1] Create HubSpot Deal
    ✓ [B2] Send Slack Message
    — [Path A]: skipped
    — [Path C]: skipped
```

This makes it easy to verify which branch triggered for any given record.

## Common Mistakes

1. **Wrong path order** — putting general conditions before specific ones causes wrong paths to match
2. **No fallback path** — records that match no condition silently fall through, causing missed processing
3. **Using paths when a simple filter is enough** — paths require Professional plan; filters work on Starter
4. **Overlapping path conditions** — "score > 50" and "score > 80" overlap; the first match wins. Reorder or use mutually exclusive conditions.
5. **Not testing each path** — test with data that matches each path; don't assume untested paths work
6. **Accessing data from sibling paths** — data from Path A's actions is not available in Path B

## Best Practices

1. **Draw your branching logic** before building it — a decision tree on paper prevents ordering mistakes
2. **Make conditions mutually exclusive** where possible — reduces ambiguity
3. **Always add an else/fallback path** — handle unexpected data gracefully
4. **Name paths clearly** — "Enterprise Lead", "SMB Lead", "Small Business" is better than "Path A", "Path B", "Path C"
5. **Test all paths** — trigger test runs with data that hits each branch
6. **Keep path action counts balanced** — if Path A has 8 steps and Path B has 2, consider whether the logic is right
7. **Use AND/OR conditions carefully** — test edge cases where conditions partially overlap

## Practice Exercises

1. Build a lead routing Zap with 3 paths based on budget field (>$10K enterprise, >$1K SMB, else cold)
2. Build an order processing Zap: digital product vs physical product take completely different action paths
3. Build a support ticket Zap: critical/high/normal priority each go to different notification channels
4. Add a fallback path to an existing Zap that had no else condition

## Further Reading

- [Zapier Paths Overview](https://help.zapier.com/hc/en-us/articles/8496288690317-Add-conditional-logic-with-Paths)
- [Zapier Filter vs Paths](https://help.zapier.com/hc/en-us/articles/8496288690317)
- [Paths Best Practices](https://zapier.com/blog/zapier-paths/)

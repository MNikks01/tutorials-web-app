# Make Routers — Branching Logic and Conditional Execution

## Concept Explanation

A **Router** in Make is a special module that takes a single stream of bundles and splits it into multiple parallel branches. Each branch can have its own filter condition, and bundles that match the condition flow down that branch independently. Unlike a simple if/else, a Make router can have unlimited branches — each evaluated independently against every incoming bundle.

The Router is Make's primary mechanism for conditional logic. Think of it as a railroad switch that can send each train car (bundle) to multiple possible tracks simultaneously based on the car's contents.

Key behaviors:
- A bundle can flow into **multiple branches** simultaneously if it passes multiple branch filters
- Branches without filters receive **all** bundles (default/catch-all behavior)
- Each branch executes **independently** — a failure in Branch A doesn't stop Branch B
- Branches execute in **parallel** (conceptually), though Make's runtime may sequence them

## Internal Working

```
1. Router receives a bundle from upstream
2. Router evaluates Bundle against Branch 1 filter
   - If filter passes: bundle enters Branch 1, flows through all Branch 1 modules
   - If filter fails: bundle is blocked from Branch 1
3. Router simultaneously evaluates same Bundle against Branch 2 filter
4. Process repeats for all branches
5. One bundle can trigger 0, 1, or multiple branches
6. Operation count: each module execution in each branch counts separately
7. Router itself does NOT count as an operation (it's a flow control element)
```

Internally, Make's execution engine clones the bundle for each matching branch and processes each clone through that branch's module chain. This means downstream modules in different branches receive independent copies of the same data.

## Visual Diagram (ASCII)

```
ROUTER BRANCHING LOGIC
══════════════════════

         Input Bundle: { type: "order", amount: 500, vip: true }
                              │
                    ┌─────────▼─────────┐
                    │      ROUTER       │
                    └──┬────────┬───┬───┘
                       │        │   │
              ┌────────▼─┐  ┌───▼──┐ └────────────┐
              │ Branch 1 │  │Br. 2 │              │
              │ Filter:  │  │Filter│          Branch 3
              │ vip=true │  │amount│          No Filter
              │          │  │> 200 │          (default)
              └────┬─────┘  └──┬───┘          └────┬────┘
                   │           │                    │
           PASS ✓  │   PASS ✓  │          PASS ✓   │ (always)
                   │           │                    │
           ┌───────▼──┐ ┌──────▼──┐         ┌──────▼──┐
           │ Send VIP │ │ Flag    │         │  Log    │
           │  Gift    │ │  High   │         │  All    │
           │  Code    │ │  Value  │         │ Orders  │
           └──────────┘ └─────────┘         └─────────┘

Result: All THREE branches fire for this bundle.
Bundle { type: "lead", amount: 50, vip: false }:
  → Branch 1: BLOCKED (vip≠true)
  → Branch 2: BLOCKED (amount≤200)
  → Branch 3: PASSES (no filter = always passes)
```

## Real World Example

An online store uses a router to handle orders differently based on value and type:
- Branch 1 (filter: `amount > 1000`): Create priority fulfillment record, assign to senior team, send Slack alert
- Branch 2 (filter: `product_type = "digital"`): Send download link email, no fulfillment needed
- Branch 3 (filter: `customer.country ≠ "US"`): Create international shipping record, apply customs form
- Branch 4 (no filter): Log every order to master Google Sheet

A $1,200 digital order from Canada triggers Branches 1, 2, 3, and 4. A $50 US digital order triggers Branches 2 and 4 only.

## Business Example

An HR team automates employee onboarding with a router:

**Trigger**: New row in "New Hires" Google Sheet

**Router branches:**
- Branch 1 (department = "Engineering"): Create GitHub account, Jira account, add to engineering Slack channels, assign laptop order in IT system
- Branch 2 (department = "Sales"): Create Salesforce account, add to sales training HubSpot sequence, provision CRM access
- Branch 3 (department = "Finance"): Create accounting software access, add to compliance training, set up expense management
- Branch 4 (employment_type = "contractor"): Send contractor NDA via DocuSign, create limited-access accounts only
- Branch 5 (no filter): Create email account in Google Workspace (applies to everyone)

This eliminates the manual checklist that previously took HR managers 45 minutes per new hire.

## Technical Example

```
Scenario: Webhook Payload Router for API Events

Incoming webhook payload:
{ "event": "user.upgraded", "plan": "pro", "userId": "usr_abc123", "mrr_change": 49 }

Module 1: Webhook (receive payload)
Module 2: JSON Parser (parse body)
Module 3: ROUTER

  Branch 1 — filter: event = "user.upgraded"
    Module 4: Stripe API — upgrade subscription
    Module 5: Intercom — add tag "pro_user"
    Module 6: Slack #upgrades — post revenue notification
  
  Branch 2 — filter: event = "user.downgraded"
    Module 7: Stripe API — downgrade subscription
    Module 8: Intercom — start win-back sequence
    Module 9: CRM — update deal stage to "At Risk"
  
  Branch 3 — filter: event = "user.churned"
    Module 10: Revoke API keys via internal API
    Module 11: Archive user data to cold storage
    Module 12: Slack #churn — post churn alert with MRR impact
  
  Branch 4 — no filter (catch-all)
    Module 13: Log to audit trail in MongoDB
    (all events get logged regardless of type)
```

## Filter Conditions in Routers

Each router branch has an optional filter. If no filter is set, the branch is a **fallback** that receives all bundles.

### Filter Operators Available

**Text operators:**
- Equal to / Not equal to
- Contains / Does not contain
- Starts with / Ends with
- Matches pattern (regex)
- Is empty / Is not empty

**Numeric operators:**
- Equal to / Not equal to
- Greater than / Less than
- Greater than or equal / Less than or equal
- Between

**Date operators:**
- Before / After / Between dates
- Is today / Is this week / Is this month

**Array operators:**
- Contains / Does not contain (checks if array includes a value)
- Is empty / Is not empty

### Combining Conditions (AND/OR)

Each branch filter supports multiple conditions:
- **AND**: All conditions must be true (bundle must pass all filters)
- **OR**: Any condition must be true (bundle passes if any filter matches)

```
Branch Example — VIP High-Value Order:
  Condition 1: customer.tier = "gold" OR customer.tier = "platinum"
  Condition 2: order.total > 500
  Logic: Condition 1 AND Condition 2 must both be true
```

## Fallback Routes

A fallback route (branch with no filter) is Make's equivalent of an "else" clause. It catches all bundles that don't match any other branch — or all bundles if you always want the branch to run.

**Best practice**: Always have a fallback route that logs unexpected data. This prevents silent failures where a bundle doesn't match any branch and simply disappears from the flow.

```
Router with Fallback:
  Branch 1: status = "approved"  → Provision access, send welcome
  Branch 2: status = "rejected"  → Send rejection email, archive
  Branch 3: (no filter)          → Log to "needs_review" sheet
                                    (catches "pending", "unknown", etc.)
```

## Parallel Execution

Router branches execute in parallel by Make's runtime. This matters for:
- **Speed**: Long-running branches don't block other branches
- **Independence**: A Slack API timeout in Branch 1 doesn't prevent Branch 2's email from sending
- **Operation counting**: All operations in all branches count toward your monthly total

Practical note: "Parallel" in Make means the execution engine can interleave branch operations — in practice for short operations, they may execute sequentially very quickly. The key guarantee is that branches are logically independent.

## Step By Step Tutorial — Building a Router with Multiple Branches

**Goal**: Route incoming support tickets from Typeform to different Slack channels based on ticket type, and log all tickets to a central sheet.

**Step 1: Set up Typeform trigger**
- Module 1: Typeform "Watch Responses"
- Your form has a field: "Issue Type" (dropdown: billing, technical, general)

**Step 2: Add the Router**
- Click "+" after Typeform module
- Search "Flow Control" → "Router"
- A router icon appears with "Add a route" links

**Step 3: Configure Branch 1 — Billing**
- Click "Add filter" on Branch 1
- Condition: `{{1.answers[0].choice.label}}` = "billing"
- Add module: Slack "Create a Message"
- Channel: #billing-support
- Message: "New billing ticket from {{1.hidden.email}}: {{1.answers[1].text}}"

**Step 4: Configure Branch 2 — Technical**
- Click "Add route" to add Branch 2
- Filter: `{{1.answers[0].choice.label}}` = "technical"
- Add module: Jira "Create Issue"
- Project: TECH-SUPPORT
- Summary: `{{1.answers[1].text}}`
- Also add: Slack message to #tech-support

**Step 5: Configure Branch 3 — Catch-all**
- Click "Add route" for Branch 3
- **No filter** (leave blank) — this is the fallback
- Add module: Slack "Create a Message"
- Channel: #general-support
- Message: "New {{1.answers[0].choice.label}} ticket from {{1.hidden.email}}"

**Step 6: Add a separate branch for logging (parallel)**
- Add Route 4, no filter
- Add module: Google Sheets "Add a Row"
- Sheet: Support Log
- Columns: Timestamp, Email, Type, Description

Note: With no filter on Branches 3 and 4, ALL tickets will hit both. Branch 4 (logging) is intentional — we want all tickets logged. For Branch 3, you may want to add filter `Issue Type ≠ "billing" AND Issue Type ≠ "technical"` to avoid duplicate Slack notifications.

**Step 7: Test**
- Submit Typeform responses with each issue type
- Verify correct Slack channels receive messages
- Check that Google Sheets gets all entries

## Practice Exercises

**Exercise 1**: Create a router with 4 branches based on email domain: gmail.com users go to Branch 1, company.com users to Branch 2, all others to Branch 3, and a catch-all logs everything to Branch 4.

**Exercise 2**: Build a scenario that receives a GitHub webhook for pull request events. Route based on `action` field: "opened" → notify Slack, "closed" + `merged=true` → trigger deployment, "closed" + `merged=false` → post "PR closed without merge" message.

**Exercise 3**: Create a router where the same bundle intentionally triggers multiple branches (Branch 1: amount > 100, Branch 2: customer is premium, Branch 3: no filter). Process a bundle that should hit all three and verify the operation count.

**Exercise 4 (Advanced)**: Nest a router inside a branch. Outer router: order.country. US branch: inner router based on state (CA, NY, other). Build it and observe how Make handles nested routing.

## Interview Questions

**Q1: Can a single bundle trigger multiple router branches?**
Yes. Unlike some tools where routing is mutually exclusive (if/else), Make's router evaluates every branch independently. A bundle can satisfy multiple branch filter conditions and will flow into all matching branches simultaneously. This is a key differentiator and a common source of confusion for new Make users.

**Q2: Does a router cost operations?**
The router module itself does not count as an operation. Operations are counted at the individual action/trigger module level. However, if a bundle triggers 3 branches with 3 modules each, that's 9 operations consumed — vs 3 if there were no branching.

**Q3: What happens if no branch filter matches a bundle?**
The bundle is silently discarded at the router. It does not flow anywhere and produces no error. This is a common bug — you should always include a catch-all fallback branch (no filter) to handle unexpected data, even if just to log it.

**Q4: How does Make's router differ from Zapier's Paths?**
Zapier Paths are mutually exclusive by default — a task follows only one path (the first matching path). Make's Router is not mutually exclusive — a bundle can flow into multiple branches. Also, Zapier Paths are limited to a tree structure while Make's branches are visually placed on the canvas and can have complex sub-structures.

**Q5: How do you implement an "exclusive OR" router in Make (only one branch should fire)?**
You need to carefully design your filter conditions to be mutually exclusive. For a priority-based exclusive router: Branch 1 filter = condition A. Branch 2 filter = NOT(condition A) AND condition B. Branch 3 filter = NOT(condition A) AND NOT(condition B). This manually implements exclusivity. There's no built-in "else if" semantics.

## Common Mistakes

1. **Forgetting catch-all branch**: Bundles that don't match any filter simply vanish. Always add a fallback route that at minimum logs the data.

2. **Assuming router is "else if"**: Make's router is "if" + "if" + "if", not "if/else if/else". Each branch is independent. A bundle can trigger all branches.

3. **Expensive operations in all-catching branches**: If Branch 4 has no filter and makes 3 API calls, every single bundle pays those operation costs. Be intentional about which branches have no filter.

4. **Misplacing modules after router**: Modules placed after a router on the main line only execute for bundles that passed through a specific branch (the last one in the canvas layout). This confuses beginners. Post-router modules must be inside branches.

5. **Deep nesting**: Deeply nested routers (router inside router inside router) become very hard to maintain. Prefer flattening conditions or breaking into sub-scenarios.

## Best Practices

- **Label every branch**: Right-click the branch line → Add label. Name it "VIP Customers", "High Value Orders", etc.
- **Always have a catch-all**: A no-filter branch that logs unexpected data is essential for debugging
- **Keep branches shallow**: One router level is ideal. Two levels maximum before breaking into sub-scenarios
- **Test each branch independently**: Use Make's "Run once" with data that specifically triggers each branch
- **Document filter conditions**: Add notes to each router branch explaining the business rule
- **Measure operation impact**: Calculate operations per branch before building — complex routers can multiply operation costs significantly

## Further Reading

- Make Router documentation: https://www.make.com/en/help/modules/router
- Make Filter documentation: https://www.make.com/en/help/modules/filter
- Community thread on exclusive routing patterns: https://community.make.com
- Make Academy - Advanced Flow Control module
- YouTube: "Make.com Router Tutorial" by various Make ambassadors

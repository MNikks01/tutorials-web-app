# Make Error Handling — Managing Failures in Automation Scenarios

## Concept Explanation

Error handling in Make determines what happens when a module fails during scenario execution. Unlike simple automation tools that just stop on error, Make provides a sophisticated error handling system with multiple **directives** — explicit instructions for how to respond to different failure types.

Without error handling: one module failure stops the entire scenario, data is lost, and you find out only when reviewing execution history (if you're lucky).

With error handling: you can catch errors, attempt retries, save incomplete data for later processing, rollback completed actions, skip bad records and continue, or trigger alert notifications — all automatically.

Error handling in Make operates at two levels:
1. **Module-level error handlers**: Attached to a specific module, trigger when that module fails
2. **Scenario-level settings**: Default behavior for unhandled errors, error notifications

## Internal Working

```
ERROR HANDLING FLOW
═══════════════════

Normal execution:
  Module 1 ──▶ Module 2 ──▶ Module 3 ──▶ Module 4
  ✓ OK         ✓ OK         ✗ ERROR       (never runs)

Without error handler:
  Scenario stops at Module 3 error
  Bundle data is LOST
  Error logged in execution history
  No notification (unless configured)

With error handler on Module 3:
  Module 3 fails
       │
       ▼
  Error Handler route fires
       │
       ├── Directive: BREAK
       │     Save incomplete execution
       │     Stop THIS bundle
       │     Other bundles continue (if any)
       │
       ├── Directive: IGNORE  
       │     Log error, skip this bundle
       │     Continue with next bundle
       │
       ├── Directive: RETRY
       │     Attempt module 3 again (up to N times)
       │     If still fails, apply fallback directive
       │
       ├── Directive: ROLLBACK
       │     Undo all previous operations in scenario
       │     (only works with modules that support rollback)
       │
       └── Directive: COMMIT
             Force-finalize all operations
             Stop processing
```

## Visual Diagram (ASCII)

```
ERROR HANDLER ARCHITECTURE
══════════════════════════

Scenario with error handler on HTTP Module:

  ┌──────────┐    ┌──────────┐    ┌──────────────────────┐
  │  Gmail   │───▶│  Filter  │───▶│  HTTP POST to API    │
  │  Watch   │    │ has body │    │  (can fail: timeout,  │
  └──────────┘    └──────────┘    │   4xx, 5xx errors)   │
                                  └───────────┬──────────┘
                                              │
                                    Normal ───┤─── Error
                                      │       │       │
                                      ▼       │       ▼
                               ┌──────────┐   │  ┌───────────────┐
                               │  Slack   │   │  │ Error Handler │
                               │ Success  │   │  │   Route       │
                               └──────────┘   │  └───────┬───────┘
                                              │          │
                                              │    ┌─────▼──────────────┐
                                              │    │ Directive: BREAK   │
                                              │    │ + Slack alert      │
                                              │    │   "API call failed" │
                                              │    └────────────────────┘
                                              │
                                    Error route modules
                                    can contain: Slack alerts,
                                    email notifications,
                                    logging to Sheets/Airtable,
                                    retry logic, etc.
```

## Real World Example

An e-commerce automation sends order data to a third-party fulfillment API. The API occasionally goes down or returns 500 errors.

**Without error handling**: Orders during API downtime are silently lost. The scenario shows red in history but no action is taken. Operations team discovers missing orders the next day during manual review.

**With error handling**:
- Error handler attached to the HTTP module
- Directive: BREAK (save incomplete execution)
- Error handler route: Slack message "#ops-alerts: Fulfillment API error for Order #{{orderId}}. Saved as incomplete execution. Retry manually or wait for auto-retry."
- Scenario setting: Retry incomplete executions every 15 minutes for 24 hours

Result: No orders are lost. The ops team is immediately notified. When the API recovers, incomplete executions retry automatically.

## Business Example

A financial services firm runs a nightly reconciliation scenario that processes 500 transactions:

**Error handling strategy by module**:

```
Module 1 (Database query): No error handler
  — If DB is unreachable, the entire scenario should halt.
  — Directive in scenario settings: Break (stop, notify)

Module 2 (Iterator): No error handler needed

Module 3 (Stripe API — get charge): Error handler attached
  — Directive: IGNORE
  — Error route: Log to "Failed Lookups" sheet with transaction ID
  — Reason: Some old transactions may not exist in Stripe; skip and continue

Module 4 (QuickBooks — create entry): Error handler attached  
  — Directive: BREAK (for this bundle, save as incomplete)
  — Error route: Slack alert with transaction details
  — Reason: QuickBooks entries are critical — flag for manual review

Module 5 (Email notification): Error handler attached
  — Directive: IGNORE
  — No error route modules (just ignore silently)
  — Reason: Missing an email notification is acceptable; don't stop processing
```

## Technical Example

```
Error Handler Implementation for API Integration

Scenario: POST user data to multiple APIs concurrently

Error handler on "Salesforce API" module:
  Trigger conditions:
    - Any error (default)
    OR
    - Specific: HTTP status 429 (rate limit)
    - Specific: HTTP status 5xx (server errors)

  Error handler route:
  ┌──────────────────────────────────────────────────────┐
  │ Module E1: Tools → Sleep (60 seconds)                │
  │   Wait before retry to respect rate limits           │
  │                                                      │
  │ Module E2: HTTP → POST to Salesforce (retry)         │
  │   Same request as original module                    │
  │                                                      │
  │ Module E3: IF retry fails → Set Variable             │
  │   error_details = { module: "Salesforce",            │
  │                     error: "{{error.message}}",      │
  │                     bundle: "{{toJSON(bundle)}}" }   │
  │                                                      │
  │ Module E4: Google Sheets → Add Row                   │
  │   Log: timestamp, error type, bundle data, error msg │
  │                                                      │
  │ Module E5: Slack Alert                               │
  │   Channel: #automation-errors                        │
  │   Message: "Salesforce sync failed for              │
  │             {{bundle.userId}}. Check error log."     │
  │                                                      │
  │ Directive: BREAK (save incomplete for manual retry)  │
  └──────────────────────────────────────────────────────┘
```

## Error Directives — Complete Reference

### BREAK
**What it does**: Stops processing the current bundle. Saves the current state as an "incomplete execution" that can be retried later.

**When to use**: When you can't afford to lose data and want the ability to retry. Data is saved and can be processed again when the issue is resolved.

**Configuration**:
- Number of consecutive errors before storing incomplete execution: 1-5
- Incomplete executions are stored in Scenario → Incomplete Executions tab

### IGNORE
**What it does**: Records the error in the log, discards the current bundle, and continues with the next bundle (if any).

**When to use**: When errors are expected and acceptable (e.g., API returns "not found" for some items), and processing should continue regardless.

**Risk**: Data for the failed bundle is permanently lost. Use only when that's acceptable.

### ROLLBACK
**What it does**: Attempts to undo all operations performed in this scenario execution, then stops.

**When to use**: For transactional scenarios where all-or-nothing behavior is required. Example: if you create a record in 3 systems and the 4th fails, rollback undoes the first 3.

**Limitation**: Only modules explicitly marked as "rollback-able" by Make support rollback. Most modules do not. Check Make's documentation for which modules support rollback.

### COMMIT
**What it does**: Forces all pending transactional operations to be finalized/committed immediately, then stops execution.

**When to use**: When you want to ensure processed data is saved, even if later modules fail. Opposite of ROLLBACK.

### RETRY
**Wait for Retry**: Pause and automatically retry the failed module after a delay.
- **Interval**: Number of minutes between retries (1-1440)
- **Max retries**: How many times to attempt (1-5)
- **If retries exhausted**: Falls back to another directive (Break, Ignore, or Rollback)

## Incomplete Executions

Incomplete executions are stored bundles from scenarios where the BREAK directive was triggered. They represent "work in progress" that needs resolution.

**Accessing incomplete executions**:
- Scenario → Incomplete Executions tab
- Shows: timestamp, module that failed, bundle data, error message

**Options for each incomplete execution**:
1. **Retry**: Attempt to run the saved bundle through the scenario again
2. **Delete**: Permanently discard the incomplete execution
3. **Resolve manually**: Download the data, process externally, mark as resolved

**Auto-retry settings** (scenario settings):
- Enable auto-retry of incomplete executions
- Retry interval: every N minutes/hours
- Max attempts before giving up

**Storage limit**: Make plans have limits on stored incomplete executions (typically 500-unlimited based on plan).

## Error Notifications

Configure scenario-level error notifications to be alerted when scenarios fail:

**Settings location**: Scenario → Settings → Error notifications

**Options**:
- Email: Send email to specified addresses when scenario errors
- Notify scenario team: Alert all team members in the organization
- Notification delay: Don't alert if error resolves within N minutes (prevents spam during brief outages)

**Best practice**: Always configure error notifications. Silent failures are the #1 cause of undetected automation problems.

## Step By Step Tutorial — Implementing Error Handling

**Goal**: Build a robust scenario that posts to Slack with error handling, logging, and retry logic.

**Step 1: Build the base scenario**
- Module 1: Webhook trigger (receive data)
- Module 2: HTTP POST to external API
- Module 3: Slack message on success

**Step 2: Add error handler to Module 2 (HTTP POST)**
- Right-click Module 2 (HTTP POST)
- Select "Add error handler"
- A dashed error route appears from the module

**Step 3: Configure error handler modules**
- On the error route, add:
  - Tools → Sleep (5 seconds) — brief wait before retry
  - HTTP POST (same configuration as Module 2) — first retry attempt
  
**Step 4: Set up the directive**
- After the retry modules, click the route end point
- Select directive: BREAK (if retry also fails, save as incomplete)

**Step 5: Add error logging**
- On the error route (before BREAK directive):
  - Google Sheets → Add Row
    - Timestamp: `{{now}}`
    - Error Message: `{{error.message}}`
    - Bundle Data: `{{toJSON(bundle)}}`
    - Module: "HTTP POST to API"

**Step 6: Add error notification**
- Continue on error route:
  - Slack → Create Message
    - Channel: #ops-alerts
    - Message: ":red_circle: API call failed\nError: `{{error.message}}`\nBundle: {{bundle.id}}\nSaved as incomplete execution."

**Step 7: Configure scenario error notification**
- Scenario → Settings → Error notification
- Add your email
- Delay: 5 minutes (avoid alerts for brief issues)

**Step 8: Test the error handler**
- Temporarily change the HTTP URL to an invalid endpoint
- Click "Run once"
- Verify: Error route fires, Sheets row added, Slack message sent, incomplete execution saved
- Fix the URL, restore normal functionality

## Practice Exercises

**Exercise 1**: Build a scenario that calls an API. Implement retry logic with BREAK directive. The error handler should retry once after 30 seconds, and if that fails, log to Google Sheets and send a Slack alert.

**Exercise 2**: Create a scenario that processes 10 items (use an iterator). For items 3 and 7, deliberately trigger an error (use a filter that checks if `{{bundle.position}} = 3` and route to a module with an invalid config). Implement IGNORE on those modules. Verify that items 1, 2, 4, 5, 6, 8, 9, 10 succeed while 3 and 7 are logged as errors.

**Exercise 3**: Research which Make modules support ROLLBACK. Build a scenario that creates records in two systems. Add ROLLBACK error handling to the second system's module. Trigger the error and verify the first system's record is rolled back.

**Exercise 4 (Advanced)**: Build a "dead letter queue" pattern. On error, save the failed bundle data to a Make Data Store with a "failed" status. Create a second scenario (triggered manually or on a schedule) that reads all "failed" items from the data store and retries processing them.

## Interview Questions

**Q1: What is the difference between BREAK and IGNORE in Make error handling?**
BREAK saves the current bundle as an "incomplete execution" — the data is preserved and can be retried later. IGNORE discards the current bundle and continues processing other bundles. BREAK is used when data must not be lost and a retry is possible. IGNORE is used when errors are expected (e.g., "not found" lookups) and losing that specific bundle is acceptable.

**Q2: Can you have error handlers on every module in a scenario?**
Yes, you can attach error handlers to each module independently. Each module can have its own error handler route with its own directive. A common pattern is strict handling on critical modules (BREAK or ROLLBACK) and lenient handling on optional modules (IGNORE).

**Q3: What is a "transactional scenario" in Make?**
A transactional scenario is designed to be all-or-nothing — either all modules succeed, or none of them should take effect. Make supports this concept with ROLLBACK and COMMIT directives. In practice, true transactionality is limited because most third-party apps don't support rollback through their APIs. It's more of a conceptual aid than a technical guarantee.

**Q4: How do incomplete executions differ from failed executions?**
A failed execution is one where an unhandled error occurred and Make simply stopped — the data is gone. An incomplete execution is one where a BREAK directive was triggered — Make specifically saved the bundle data. Failed executions are just logged; incomplete executions are stored and can be retried.

**Q5: How do you test error handling without causing real failures in production systems?**
Use Make's test/sandbox environments, create temporary modules pointing to non-existent URLs or use an HTTP module with an intentionally bad endpoint, or use a filter that deliberately blocks the bundle at the error-prone module during testing. Another approach: add a router before the error-prone module with a "test mode" branch that uses mock data.

## Common Mistakes

1. **No error notifications configured**: The #1 mistake. Scenarios fail silently for days. Always set up email or Slack error notifications.

2. **IGNORE on critical modules**: Using IGNORE on a payment processing or CRM update module means failed transactions disappear permanently. Reserve IGNORE for truly optional operations.

3. **Not monitoring incomplete executions**: BREAK without monitoring the incomplete execution queue means data piles up unprocessed. Check and clear the queue regularly.

4. **Error handler route is too complex**: Error handlers can themselves fail. Keep error handler routes simple — log, alert, directive. Don't build complex business logic in error handlers.

5. **Assuming retry solves everything**: If an API fails due to an authentication issue, retrying immediately will fail again. The error handler should check the error type before deciding to retry vs. alert for manual intervention.

6. **Not testing error paths**: Most developers test happy paths. Test your error handlers explicitly by intentionally triggering errors and verifying the error path works.

## Best Practices

- **Always configure error notifications** at the scenario level
- **Use BREAK for data-critical modules** (payments, CRM updates, database writes)
- **Use IGNORE for optional enrichments** (analytics tracking, nice-to-have notifications)
- **Log errors to a persistent store** (Google Sheets, Airtable, Data Store) before applying the directive
- **Monitor incomplete execution queue weekly** — set a calendar reminder
- **Document your error handling strategy** per scenario — note which modules have handlers and why
- **Test all error paths** during development — don't assume happy path testing is sufficient
- **Keep error handler routes short** — alert → log → directive, nothing more complex

## Further Reading

- Make Error Handling documentation: https://www.make.com/en/help/errors
- Make Incomplete Executions guide: https://www.make.com/en/help/scenarios/incomplete-executions
- Make error directives reference: https://www.make.com/en/help/errors/directives
- Community guide: "Building bulletproof scenarios" — community.make.com
- Make Academy — Error Handling module

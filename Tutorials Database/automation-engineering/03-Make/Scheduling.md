# Make Scheduling — Controlling When and How Often Scenarios Run

## Concept Explanation

Scheduling in Make determines **when** a scenario executes. Every active scenario needs a trigger strategy — it must know when to start. Make offers three distinct execution models:

1. **Scheduled (polling/interval)**: Make's scheduler fires the scenario at fixed intervals. The scenario then polls the source app for new data since the last run.
2. **Instant (webhook)**: An external event pushes data to Make's webhook URL, triggering the scenario immediately. No polling involved.
3. **On-demand (manual/API)**: Triggered manually via "Run once" in the UI, or programmatically via Make's API.

The scheduling model you choose affects **latency** (how quickly automation responds), **operation costs** (polling uses more operations than webhooks), and **plan requirements** (higher-frequency scheduling requires paid plans).

## Internal Working

```
SCHEDULING MODELS COMPARED
═══════════════════════════

POLLING TRIGGER
  Timeline: ────────────|──────────────────────|──────────
                       T=0                    T=15min
                        │                      │
                   Scheduler fires        Scheduler fires
                        │                      │
                   Make calls Gmail API   Make calls Gmail API
                        │                      │
                   "Any new emails        "Any new emails
                    since T=-15min?"       since T=0?"
                        │                      │
                   [Process new items]    [Process new items]

  Data latency: up to 15 minutes (on free plan)
  Operations: 1 per scenario run even if no new data

WEBHOOK TRIGGER
  Timeline: ──────┤──────────────────────────────────────
                  │
          External app sends POST
          to Make webhook URL
                  │ (< 1 second)
          Make receives payload
                  │ (immediate)
          Scenario starts
                  │
          [Process payload data]

  Data latency: < 1 second
  Operations: only when data arrives

ON-DEMAND
  Timeline: fires only when explicitly triggered
  Use cases: testing, manual batch processing, API-driven automation
```

## Visual Diagram (ASCII)

```
SCHEDULING CONFIGURATION IN MAKE UI
═════════════════════════════════════

Scenario Settings → Scheduling

┌──────────────────────────────────────────────────────────┐
│  SCHEDULING                                              │
│                                                          │
│  [○] At regular intervals                                │
│      Interval: [15 minutes ▼]                            │
│      Run scenario: [immediately ▼]                       │
│                                                          │
│  [○] Cron (custom schedule)                              │
│      Expression: [ 0 9 * * 1-5        ]                 │
│      Preview: "Every weekday at 9:00 AM"                 │
│                                                          │
│  [●] Instant (webhook trigger detected)                  │
│      Cannot be changed — webhook controls timing         │
│                                                          │
│  Max number of cycles: [ 1           ]                   │
│  Max runtime: [ 40 minutes           ]                   │
│                                                          │
│  Sequential processing: [✓] Wait for previous run        │
│                                                          │
└──────────────────────────────────────────────────────────┘

CRON EXPRESSION REFERENCE
  ┌───────── Minute (0-59)
  │ ┌─────── Hour (0-23)
  │ │ ┌───── Day of month (1-31)
  │ │ │ ┌─── Month (1-12)
  │ │ │ │ ┌─ Day of week (0-7, 0=Sunday)
  │ │ │ │ │
  * * * * *
```

## Real World Example

A digital marketing agency uses different scheduling strategies for different clients:

**Client A — E-commerce store** (instant triggers):
- New order → Create fulfillment (webhook, < 1 second response)
- Payment received → Send receipt email (webhook, instant)
- Low inventory → Alert buyer (webhook from inventory system)

**Client B — B2B SaaS** (scheduled, every 5 minutes):
- Check for new trial signups in database
- Assign to sales rep if company > 50 employees
- Add to onboarding email sequence

**Client C — Reports and summaries** (cron, scheduled):
- Every Monday 8 AM: Pull last week's analytics, email report to management
- Every 1st of month: Generate invoice from time tracking data, send to client
- Every night at 11 PM: Sync all CRM contacts to email marketing list

**Client D — Event-driven but low frequency** (scheduled, every 1 hour):
- Source app doesn't support webhooks
- Check for new support tickets every hour
- Create Jira issues for unassigned tickets

## Business Example

A healthcare clinic schedules automations precisely:

```
Patient Reminder Scenario — Cron: 0 8 * * *  (daily at 8 AM)
  1. Query appointment database for tomorrow's appointments
  2. Iterator: Process each appointment
  3. Filter: patient.reminder_opt_in = true
  4. SMS: "Reminder: Your appointment is tomorrow at [time]"
  5. Update: Mark reminder_sent = true in database

Insurance Verification — Cron: 0 6 * * 1-5  (weekdays at 6 AM)
  1. Query appointments for today (needing insurance check)
  2. Call insurance verification API for each patient
  3. Update patient records with verification results
  4. Alert front desk via Slack for any failed verifications

Emergency Protocol — Webhook (instant)
  1. Monitoring system sends webhook when on-call schedule changes
  2. Immediately update on-call calendar, notify staff, update phone routing
```

## Technical Example

```
Scheduling via Make API (programmatic triggers):

# Trigger a specific scenario via API:
POST https://www.make.com/api/v2/scenarios/{scenarioId}/run
Authorization: Token {your_api_token}
Content-Type: application/json

{
  "scheduling": {
    "type": "indefinitely",
    "interval": 900  // seconds (15 minutes)
  }
}

# Update scenario schedule:
PATCH https://www.make.com/api/v2/scenarios/{scenarioId}
{
  "scheduling": {
    "type": "cron",
    "cron": "0 9 * * 1-5"
  }
}

# Trigger on-demand via API:
POST https://www.make.com/api/v2/scenarios/{scenarioId}/run
Authorization: Token {your_api_token}
{
  "input": {}  // Optional input data for first module
}
```

## Polling Intervals by Plan

| Plan | Min Interval | Custom Cron |
|------|-------------|-------------|
| Free | 15 minutes | No |
| Core ($10.59/mo) | 5 minutes | Yes |
| Pro ($18.82/mo) | 1 minute | Yes |
| Teams ($34.12/mo) | 1 minute | Yes |
| Enterprise | Custom | Yes |

**Impact of interval on operation costs**:
- 15-minute interval: 96 runs/day × ops per run
- 5-minute interval: 288 runs/day × ops per run (3× more)
- 1-minute interval: 1,440 runs/day × ops per run (15× more)

If a scenario uses 10 ops per run:
- 15-minute: 960 ops/day, 28,800 ops/month
- 1-minute: 14,400 ops/day, 432,000 ops/month

This is why webhook triggers are vastly more efficient for event-driven automation.

## Instant Triggers (Webhooks)

Instant triggers don't poll — the external system calls Make when something happens.

**Setting up an instant trigger**:
1. Add a webhook module as the first module (e.g., "Webhooks → Custom webhook")
2. Make generates a unique URL: `https://hook.eu1.make.com/abc123xyz789`
3. Configure the external app to send a POST request to that URL
4. The scenario fires immediately when data arrives

**Webhook trigger advantages**:
- Near-real-time (< 1 second typical latency)
- Operations counted only when data arrives (not on empty polls)
- No plan interval restrictions — webhooks are always instant

**Apps with native instant triggers in Make** (no custom webhook needed):
- GitHub, GitLab, Bitbucket (repository events)
- Stripe, PayPal (payment events)
- Typeform, Google Forms
- Shopify (order, product, customer events)
- Many more — look for the "lightning bolt" icon in Make's module list

**Webhook payload limit**: Make accepts up to 5 MB per webhook payload.

**Webhook security**:
- Use HTTPS only (Make's webhook URLs are HTTPS by default)
- Implement signature verification: check `X-Signature` header against HMAC of body
- Use "Custom webhook" module with IP allowlist for sensitive integrations

## Cron Scheduling

For scenarios that should run at specific times (not just intervals), Make supports cron expressions:

```
Common cron patterns:
  0 9 * * 1-5         → Every weekday at 9:00 AM
  0 0 * * *            → Every day at midnight
  0 8,12,17 * * 1-5   → Weekdays at 8 AM, noon, and 5 PM
  */15 * * * *         → Every 15 minutes
  0 0 1 * *            → First day of month at midnight
  0 0 1 1 *            → January 1st at midnight (annual)
  0 0 * * 0            → Every Sunday at midnight
  30 8 * * 1           → Every Monday at 8:30 AM
  0 9-17 * * 1-5       → Every hour during business hours (9-5), weekdays
```

Make uses the **UTC timezone** for cron expressions by default. Configure your organization timezone in Settings to shift execution times.

## Execution Limits

### Maximum Execution Time
- Default maximum: **40 minutes** per scenario run
- If a scenario runs longer than 40 minutes, Make terminates it
- Complex scenarios with many API calls or large iterations may hit this limit
- Solution: Break large scenarios into smaller sub-scenarios, use webhooks to chain them

### Maximum Cycles
- A **cycle** is one complete pass through the scenario
- By default, Make runs the scenario once per trigger (1 cycle)
- You can configure multiple cycles per run (useful for processing all accumulated data)
- Max cycles varies by plan

### Concurrent Execution
- By default, if a scenario is still running when the next schedule fires, the new run waits
- This prevents duplicate processing
- Can be changed to "Run scenario immediately" (parallel) — use with caution

### Operations per Execution
- No hard limit per individual execution, but plan's monthly operations are shared
- A runaway scenario consuming millions of operations can exhaust your monthly budget

## Optimization Strategies

### 1. Replace Polling with Webhooks
**Before**: Poll email every 15 minutes → 2,880 runs/month even when no emails arrive
**After**: Webhook trigger → 0 runs when no emails, fires only on new email

Operation savings: 95%+ in most cases

### 2. Batch Operations
**Before**: Run for each new row in Google Sheets (1 run per new row)
**After**: Run once per hour, process all new rows in one execution

### 3. Use Filters Early
Prevent unnecessary operations by filtering as early as possible:
```
Inefficient: Trigger → 5 modules → Filter (discards 80% of data)
Efficient:   Trigger → Filter (discards 80% early) → 5 modules
```

### 4. Schedule Heavy Scenarios During Off-Peak Hours
- Database-heavy scenarios: schedule at 2 AM when external APIs have low traffic
- Reduces rate limit errors, faster responses, less interference with business operations

### 5. Separate Scheduling Concerns
Instead of one mega-scenario that runs too often, split into:
- Real-time scenarios (webhook-triggered, for urgent data)
- Batch scenarios (scheduled nightly, for bulk processing)
- Report scenarios (scheduled weekly/monthly, for summaries)

## Step By Step Tutorial — Setting Up an Optimal Scheduler

**Goal**: Convert a polling scenario to webhook-triggered for better performance.

**Current state**: 
- Gmail "Watch Emails" polling every 15 minutes
- 100 emails/day processed
- Using: 96 polling runs × 4 modules = 384 operations even on empty runs

**Step 1: Check if Gmail supports webhooks in Make**
- Gmail uses "push" notifications via Google Pub/Sub
- In Make, Gmail has "Watch Emails (Trigger)" which uses Make's push setup
- This is effectively instant (Google pushes to Make)

**Step 2: Switch from polling to instant trigger**
- Remove the current Gmail "Watch Emails" polling module
- Add "Gmail → Watch Emails" — check if it shows a lightning bolt (instant)
- Or use "Webhooks → Custom webhook" + configure Gmail API push notifications

**Step 3: Configure the webhook**
- Copy Make's webhook URL
- In Google Cloud Console → Pub/Sub → create topic
- Subscribe to Gmail push notifications pointing to the webhook URL
- Test by sending a test email

**Step 4: Update scenario scheduling settings**
- Scheduling changes to "Instant" automatically when using a webhook trigger
- No manual schedule configuration needed

**Step 5: Verify operation savings**
- Before: 384 ops/day minimum regardless of email volume
- After: 100 ops/day (only when emails arrive, ~1 op per email × 4 modules)
- Monthly savings: (384 × 30) - (100 × 4 × 30) = 11,520 - 12,000... 
- Actually on high-email days: more efficient because no empty polling runs

## Practice Exercises

**Exercise 1**: Calculate operation costs for a scenario that runs every 5 minutes, has 3 modules, and processes an average of 5 items per run. Compare to a webhook-triggered version that fires 50 times per day with 5 items per trigger. Which is more efficient?

**Exercise 2**: Set up a Make scenario that runs via a webhook. Use Postman or curl to manually trigger it with test data. Configure the webhook URL in a separate testing environment.

**Exercise 3**: Write 5 cron expressions for these schedules: (a) Every weekday at 9:30 AM, (b) Twice daily at 8 AM and 6 PM, (c) Every 10 minutes during business hours only, (d) Last day of each month, (e) Every quarter (Jan 1, Apr 1, Jul 1, Oct 1).

**Exercise 4 (Advanced)**: Build a "smart scheduler" using Make Data Stores. Track the last execution timestamp. At the start of each run, check if it's been more than 60 minutes since the last run. Only process data if enough time has elapsed. This creates a rate-limited scenario independent of Make's built-in scheduling.

## Interview Questions

**Q1: Why are webhook triggers preferred over polling triggers from an engineering perspective?**
Three reasons: (1) Latency — webhooks respond in milliseconds vs. up to 15 minutes for polling. (2) Efficiency — polling runs even when there's no new data, wasting operations. Webhooks only fire when an event occurs. (3) Scalability — high polling frequency (every 1 minute) consumes dramatically more operations than equivalent webhook volume. The engineering principle is "push over pull" for event-driven systems.

**Q2: What is a Make "cycle" and when would you use multiple cycles?**
A cycle is one complete execution pass of a scenario. By default, one trigger = one cycle. Multiple cycles per run is useful when a polling trigger might return more data than the "max results" limit per call. For example: Gmail allows max 50 emails per fetch. If 200 emails arrived, Make can run 4 cycles consecutively in one "run" to process all 200. This is configured in scenario scheduling settings.

**Q3: How do you prevent a scenario from running while a previous execution is still in progress?**
In Scenario Settings → Scheduling, enable "Run scenario sequentially" (or similar option). This makes Make queue new triggers until the current execution completes. Without this, concurrent executions can cause race conditions or duplicate processing, especially with data store reads/writes.

**Q4: What's the maximum execution time for a Make scenario and how do you handle longer processes?**
40 minutes maximum. For processes that take longer: (1) Break the scenario into multiple chained scenarios connected via webhooks — Scenario A calls Scenario B's webhook URL at the end of its execution. (2) Use incremental processing — rather than processing all 10,000 records in one run, process 100 records per run and track progress in a data store.

**Q5: How do you trigger a Make scenario from an external application?**
Three approaches: (1) Webhook — configure a custom webhook module as the trigger; your app POSTs data to the webhook URL. (2) Make API — use the Make REST API to trigger a scenario on-demand (requires API token). (3) Scheduled polling — your app writes data to a source (Google Sheets, database) and Make polls that source on a schedule.

## Common Mistakes

1. **Using 1-minute polling when webhooks are available**: Dramatically inflates operation costs. Always use webhooks when the source app supports them.

2. **Forgetting UTC for cron expressions**: Scheduling a scenario for "9 AM" without realizing Make uses UTC. If you're in UTC-5, your scenario runs at 4 AM local time.

3. **No maximum execution time awareness**: Long-running scenarios hit the 40-minute limit and terminate mid-execution, leaving data in a half-processed state without a clear error.

4. **Running multiple instances simultaneously without coordination**: Two concurrent executions of a scenario can both read the same "unprocessed" record from a data store and process it twice.

5. **Polling an expensive API too frequently**: Some APIs have rate limits or charge per API call. Polling every 1 minute can generate 1,440 API calls per day — trigger rate limiting or unexpected API charges.

## Best Practices

- **Default to webhooks** whenever the source app supports them
- **Use cron scheduling** for time-based business logic (reports, digests, reminders)
- **Calculate operation budget** before choosing polling frequency — model the worst case
- **Enable sequential processing** for scenarios that write to shared data stores
- **Schedule batch processes at night**: Reduces load, faster API responses, less interference
- **Use Make API for orchestration**: Trigger scenarios from your application code for tight integration
- **Monitor execution time**: Watch for scenarios approaching the 40-minute limit

## Further Reading

- Make Scheduling documentation: https://www.make.com/en/help/scenarios/scheduling
- Webhook security: https://www.make.com/en/help/tools/webhooks
- Cron expression guide: https://crontab.guru (third-party cron builder)
- Make API reference: https://www.make.com/en/api-documentation
- Community guide: "Optimizing Make for high-volume scenarios" — community.make.com

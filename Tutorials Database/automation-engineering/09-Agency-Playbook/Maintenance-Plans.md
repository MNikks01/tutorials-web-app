# Maintenance Plans for Automation Agencies

## Why Maintenance Is Your Best Product

Every automation you build is a recurring revenue opportunity. The client spent $5,000–$20,000 to build something that is now business-critical. They do not want it to break. They do not want to manage it themselves. They do not have the technical knowledge to fix it when something goes wrong.

That is your retainer.

A mature agency with 10 clients on $2,000/month maintenance retainers earns $20,000/month in recurring revenue — before doing any new project work. This predictable base allows you to hire, plan, and grow without feast-famine anxiety.

This guide covers how to structure, price, sell, and deliver maintenance plans.

---

## What Can Break (And Why Maintenance Is Non-Trivial)

Automations are not "set and forget." They break because:

**Third-party API changes:**
- A vendor releases a new API version and deprecates the old one
- Authentication flows change (OAuth scopes, token formats)
- Field names or response structures change without notice

**Data quality issues:**
- Upstream data arrives in unexpected format (date format change, null values)
- Edge cases that were not anticipated during build surface at scale

**Authentication expiry:**
- OAuth tokens expire (some services require re-authorization every 60–90 days)
- API keys are rotated by client's IT team without notifying you
- Credentials become invalid when employees leave (shared accounts)

**Infrastructure issues:**
- Server runs out of disk space (logs fill up)
- Memory leaks in long-running workflows
- Database connections exhaust the pool
- SSL certificates expire

**Business logic changes:**
- Client changes their process without telling you
- New team member does not follow the trigger pattern the automation expects
- Product or pricing changes that affect data structures

**Platform updates:**
- n8n releases a version that changes node behavior
- A node you use is deprecated or replaced

Without maintenance, any of these issues will eventually cause an automation to fail silently — and the client will not find out until a significant amount of damage has been done (missed leads, un-sent invoices, unprocessed orders).

---

## Maintenance Plan Tiers

### Tier 1: Basic Monitoring — $500–$800/month

**Best for:** Simple automations, low business criticality

Includes:
- Uptime monitoring (ping check that n8n is running)
- Execution failure alerts (email notification within 60 minutes of failure)
- Bug fixes within 5 business days
- Monthly health check report (1 page: executions this month, failures, status)
- Quarterly 30-minute review call

Does NOT include:
- New features or workflow modifications
- Changes in business logic
- Priority support
- Proactive API health checks

---

### Tier 2: Standard Care — $1,200–$2,000/month

**Best for:** Business-critical automations, medium complexity

Includes:
- Everything in Basic
- Execution monitoring (monitors actual workflow runs, not just server uptime)
- Alert within 15 minutes of failure during business hours
- Bug fixes within 2 business days
- Up to 3 hours/month of minor modifications (field mapping changes, adding a new email template, adjusting logic)
- API health monitoring (periodic checks that integrations are responding)
- Token refresh management (proactively re-authorize OAuth before expiry)
- Monthly 30-minute status call

---

### Tier 3: Premium Support — $2,500–$4,000/month

**Best for:** Mission-critical automations, high transaction volume, revenue impact

Includes:
- Everything in Standard
- 24/7 monitoring with immediate alerting
- Bug fixes within 4 business hours (same-day for critical failures)
- Up to 8 hours/month of development work (modifications, new features, additions)
- Dedicated Slack channel for client communication
- Monthly strategy call (30 min) + quarterly roadmap planning (60 min)
- Annual automation audit to identify new opportunities
- Priority queue for any new project work

---

### Tier 4: Enterprise — $4,000–$8,000/month

**Best for:** Large orgs, multiple automation systems, compliance requirements

Includes:
- Everything in Premium
- Unlimited monitoring across all client automation systems
- Dedicated account manager (you or a hired team member)
- Formal SLA with financial penalties for missed response times
- Change management process documentation
- Quarterly executive business reviews
- Training sessions for new team members
- Disaster recovery planning and testing

---

## Service Level Agreements (SLAs)

Document your SLAs explicitly. Ambiguity leads to client disappointment.

### Response Time Definitions

```
SEVERITY 1 — Critical (automation is down, business is impacted)
  Definition:  The automation has stopped running completely, OR
               is producing incorrect outputs that affect revenue/ops
  Examples:    Order processing stopped, invoices not being generated,
               no leads being captured
  Response:    Acknowledge within 1 hour (business hours) or 4 hours (off-hours)
  Resolution:  Fix deployed within 4 hours (business hours) or next business day

SEVERITY 2 — High (automation is partially failing)
  Definition:  Some executions are failing, or output is incorrect
               for a subset of cases
  Examples:    Round-robin failing for one rep, some Slack messages
               not sending, duplicate records being created
  Response:    Acknowledge within 4 business hours
  Resolution:  Fix deployed within 1 business day

SEVERITY 3 — Medium (minor issue, no immediate business impact)
  Definition:  Non-critical failure, workaround exists, cosmetic issue
  Examples:    Report format incorrect, wrong person on CC list,
               extra whitespace in output
  Response:    Acknowledge within 1 business day
  Resolution:  Fix deployed within 3 business days

SEVERITY 4 — Low (informational, enhancement request)
  Definition:  Feature requests, minor improvements, questions
  Response:    Acknowledge within 2 business days
  Resolution:  Scheduled as part of monthly development hours
```

### What Is and Is Not a Bug (Define This Clearly)

**Bug (covered under maintenance):**
- The automation does not do what the original requirements specified
- The automation stops running due to a technical failure you can fix
- An API response format changed and broke the automation

**Not a bug (quoted separately):**
- The client changed their business process and the automation needs updating
- A new feature is requested that was not in the original scope
- The client's team made changes to a connected tool that broke the integration
- Platform API deprecated functionality (may be covered depending on tier)

---

## Monitoring Setup

### What to Monitor

**Layer 1: Infrastructure**
- Server uptime and response time
- CPU, memory, disk usage (alert at 80%)
- n8n process health
- Database connection health

**Layer 2: Workflow Execution**
- Execution success rate (alert if < 95% success in any hour)
- Execution latency (alert if average time doubles)
- Error rate by workflow
- Queue depth (if using queue mode)

**Layer 3: Integration Health**
- API response times for each integration
- Authentication validity
- Rate limit proximity (alert at 70% of limit)

**Layer 4: Business Metrics**
- Lead volume (if lead automation drops 50%, something is wrong upstream)
- Processing volume (orders, invoices, etc.)
- Alert on anomalies, not just failures

### Monitoring Stack

**Uptime Robot (free):** Basic HTTP ping for the n8n dashboard. Alerts via email/SMS when the server is down.

**n8n built-in:** Error workflows that trigger on any workflow failure. Route these to a Slack channel you monitor.

```javascript
// n8n error workflow trigger setup:
// 1. Create a new workflow
// 2. Add "Error Trigger" node
// 3. Connect to Slack node with this message format:

{
  "text": "🚨 Automation Failure Alert",
  "blocks": [
    {
      "type": "section",
      "text": {
        "type": "mrkdwn",
        "text": "*Workflow:* {{ $workflow.name }}\n*Error:* {{ $execution.error.message }}\n*Time:* {{ $now.toISO() }}\n*Execution ID:* {{ $execution.id }}"
      }
    }
  ]
}
```

**Better Stack (formerly Logtail):** Centralized logging with alerting. Free tier covers most small deployments.

**Grafana + Prometheus:** For clients on Premium/Enterprise tiers, set up proper metrics dashboards showing workflow execution rates, latency trends, and error rates over time.

### Incident Response Process

When you receive an alert:

```
Step 1: Acknowledge (respond in Slack/email within SLA window)
  "I've received the alert for [workflow name] and am investigating."

Step 2: Diagnose (< 30 min)
  - Check n8n execution log for the failing executions
  - Identify: is it the trigger, a specific node, or the output?
  - Check connected APIs for outage notices (status.hubspot.com, etc.)

Step 3: Contain (if possible)
  - Pause the failing workflow to prevent further bad data
  - Notify client if any manual intervention needed in the meantime

Step 4: Fix and Test
  - Apply fix in a test environment if available
  - Verify with a manual test execution
  - Deploy fix

Step 5: Restore and Monitor
  - Re-enable workflow
  - Monitor next 5–10 executions to confirm fix
  - Document what happened

Step 6: Post-incident Communication
  - Send client a brief incident report (even for small issues)
  - Explain what happened, what you did, and what you changed
```

---

## Monthly Health Check Report

Send every client on a maintenance plan a monthly report, even if nothing happened. This makes the service tangible.

```
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
AUTOMATION HEALTH REPORT — [MONTH YEAR]
[Company Name]
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

OVERALL STATUS: ✓ All systems operational

EXECUTION SUMMARY
─────────────────────────────────────────
Workflow: Lead Capture → CRM
  Executions this month: 847
  Successful:            839 (99.1%)
  Failed:                8   (0.9%)
  Failure cause:         HubSpot rate limit (resolved 11/4)
  Avg execution time:    3.2 seconds

Workflow: Invoice Generation
  Executions this month: 43
  Successful:            43 (100%)
  Failed:                0
  Avg execution time:    8.7 seconds

INCIDENTS THIS MONTH
─────────────────────────────────────────
Date: November 4th, 2:15 PM
Severity: 2 (High)
Workflow: Lead Capture → CRM
Issue: HubSpot API returned 429 rate limit errors
Resolution: Added exponential backoff retry logic
Time to resolution: 2 hours 15 minutes
Status: Resolved — no recurring incidents since fix

WORK PERFORMED
─────────────────────────────────────────
• Resolved HubSpot rate limit issue (1.5 hours)
• Updated Slack notification template per your request (0.5 hours)
• Monthly SSL certificate check — all valid
• Authentication tokens reviewed — all valid

Hours used this month: 2 of 5 included hours

NEXT MONTH PREVIEW
─────────────────────────────────────────
• Gmail OAuth token expires December 15th — will proactively renew
• n8n version 1.x.x available — will test and update in Week 2
• No scheduled downtime

Questions or concerns? Reply to this email or message me on Slack.

[Your name]
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
```

---

## Selling Maintenance Plans

### At Project Close

The best time to sell maintenance is when you deliver the project and the client is feeling the value.

"The automation is live and looking great. Now that it's running, you'll want someone keeping an eye on it. API changes, authentication expiry, and data quirks can cause failures that are invisible without monitoring. I offer a care plan starting at $1,200/month that covers monitoring, bug fixes, and up to 3 hours of modifications. Want me to include that in the handover?"

At this moment, the client knows what they just spent on the build, what the automation is worth to them, and that you are the person who understands it best. The close rate is high.

### For Inherited Automations

If a client comes to you with automations built by someone else (or by an internal team member who left):

"Before I can support these reliably, I need to do a health check and documentation pass to understand what you have. That's a one-time $[X] audit. After that, I can put you on the Standard Care plan at $1,500/month."

---

## Pricing Maintenance Contracts

**Key rule:** Never price maintenance as a percentage of the build fee. A $3,000 build might be mission-critical (high maintenance value) while a $10,000 build might be low-stakes. Price based on:

1. Business criticality (what happens if it breaks?)
2. Complexity (how many integrations, how much custom logic?)
3. Hours you expect to spend (monitoring + fixes + calls)
4. Market rate for the tier

**Contract terms to include:**
- 3-month minimum term (prevents churn immediately after onboarding)
- 30-day cancellation notice after the minimum
- Annual billing discount (15–20% off for paying a year upfront)
- Rate increase provision (CPI-linked or fixed % annually)
- Scope: explicitly list which workflows are covered

---

## Managing Multiple Maintenance Clients

As you scale, use a client management system to track:

```
CLIENT DASHBOARD (Notion or Airtable)

Client        | Plan     | Monthly | Renewal | Workflows | Last Issue | Next Action
--------------|----------|---------|---------|-----------|------------|-------------
Acme Corp     | Standard | $1,500  | Mar 1   | 3         | Nov 4      | Gmail refresh Dec 15
TechStart     | Premium  | $3,000  | Apr 15  | 7         | Never      | Quarterly call Dec 20
RetailCo      | Basic    | $600    | Jan 1   | 1         | None       | Monthly report due
```

Review this every Monday. It takes 10 minutes to ensure nothing falls through the cracks.

**Rule:** Every client gets proactive communication at least once per month, even if nothing happened. Radio silence is a churn signal.

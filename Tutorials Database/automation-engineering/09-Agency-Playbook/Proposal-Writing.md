# Proposal Writing for Automation Projects

## Why Proposals Win or Lose Deals

A proposal is not just a price quote. It is a demonstration of your understanding, your process, and your professionalism. A great proposal should make the client feel: "They understood my problem exactly, they have done this before, and they have a clear plan."

The two most common proposal mistakes: too much about you (your company, your tools, your process) and too little about them (their problem, their outcome, their ROI). Flip this ratio.

---

## Proposal Principles

**Lead with their problem, not your solution.** The first thing they should read is an accurate description of their pain. If they nod while reading the first section, they trust everything that follows.

**Be specific.** Vague proposals lose to specific ones. "We will build automation workflows" loses to "We will build a Typeform → HubSpot → Gmail → Slack workflow that processes each new lead within 60 seconds."

**Show the ROI before the price.** Anchor value before you anchor cost. When they have already agreed the problem costs $60,000/year, your $8,000 quote feels like a deal.

**Make the decision easy.** Use a clear structure with three options (Good/Better/Best or single option + add-ons). Confusion kills deals.

**Follow up on a call.** Send the proposal and then schedule a proposal review call. Do not let it sit in their inbox without discussion.

---

## Proposal Structure

### 1. Cover Page
- Your name / agency name and logo
- Client company name
- Project name
- Date
- Proposal valid until [date — create urgency]

### 2. Executive Summary (1 page)
Restate the problem in their language. Show you listened. End with one sentence on the outcome.

### 3. The Problem (1 page)
Detail of the current situation. As-is process if relevant. Quantify the cost/pain.

### 4. Our Solution (1–2 pages)
What you will build, high level. The to-be process. Not too technical — they want to understand what it will do, not how it works internally.

### 5. Scope of Work (1–2 pages)
The specific list of deliverables. What is included. What is not included.

### 6. Timeline (1 page)
Phase-by-phase plan. Milestones and key dates. What you need from them (access, feedback windows).

### 7. Investment (1 page)
Price. Payment terms. What is included.

### 8. Terms and Conditions (1 page)
IP ownership, change request process, cancellation terms, warranty/support period.

### 9. About Us / Why Us (0.5 page)
Brief. One or two relevant examples. Not a company history.

### 10. Next Steps
Signature block, what happens after they sign.

---

## Complete Proposal Template

Copy and adapt this for each engagement. Replace all [brackets] with real content.

---

```
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
AUTOMATION PROJECT PROPOSAL

Prepared for:   [Client Company Name]
Prepared by:    [Your Name / Agency Name]
Project:        [Project Name, e.g., "Sales Lead Automation System"]
Date:           [Date]
Valid until:    [Date + 14 days]
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━


SECTION 1: EXECUTIVE SUMMARY
─────────────────────────────────────────────────────

[Company Name] is losing approximately [X hours/week and/or $X/year]
to manual, repetitive work in [specific process area]. This slows
your team's response time, introduces data errors, and limits your
capacity to scale.

This proposal outlines an automation system that will [specific
outcome — e.g., "eliminate manual lead entry, route leads to the
right rep instantly, and trigger personalized follow-up emails
without any human intervention"].

The result: your team recovers [X hours/week], your lead response
time drops from [X hours] to under [X minutes], and the process
runs reliably 24/7 — even when your team is offline.

Investment: $[X,XXX] | Timeline: [X weeks]


SECTION 2: THE PROBLEM
─────────────────────────────────────────────────────

Current Situation

[2–3 paragraphs describing the current state in their language.
Reference specific details from the discovery call. This section
should make the client feel understood.]

Example text (customize):

"Today, when a lead fills out your website contact form, the inquiry
lands in your shared sales inbox. A sales rep — usually whoever
checks email first — manually copies the lead's name, email, phone
number, and message into HubSpot, then assigns themselves to the
deal, and sends an introductory email.

This process takes 5–8 minutes per lead. With approximately 40 new
leads per month, that's 3–5 hours of data entry work each month.
More significantly, the average time between a lead submitting the
form and receiving a response is currently 2–4 hours. Studies
consistently show that leads responded to within 5 minutes convert
at 9x the rate of leads responded to after 30 minutes.

Additionally, when the same person submits multiple times (which
happens with roughly 15% of your leads), duplicate records are
created manually without a clear system for merging them, leading
to confusion about the true lead volume and rep workload."

Impact of the Problem

• Time cost: [X hours/week × hourly rate = $X/year]
• Lead conversion: [quantified impact if known]
• Error rate: [% of leads with data issues]
• Response time: [current average vs. industry benchmark]


SECTION 3: THE PROPOSED SOLUTION
─────────────────────────────────────────────────────

We will build an automated lead processing system that handles the
entire process from form submission to rep notification in under
60 seconds — without any manual intervention.

How It Works

Step 1: Lead submits [Typeform / website form / landing page]

Step 2: A webhook fires instantly to our automation engine (n8n),
  capturing all form fields including UTM campaign parameters

Step 3: The system checks HubSpot for an existing contact with
  that email address
  - If found: updates the existing record with new information
  - If new: creates a contact with all fields correctly populated

Step 4: The lead is assigned to the next available sales rep via
  round-robin rotation (based on your team of 4 reps)

Step 5: An introductory email is sent automatically from the
  assigned rep's Gmail account within 2 minutes of submission

Step 6: The assigned rep receives a Slack notification with the
  lead's full details and a direct link to their HubSpot record

Step 7: A summary is logged to a Google Sheet for weekly reporting

Process Diagram

[BEFORE]                          [AFTER]
──────────────────                ─────────────────────────────
Form → Email inbox                Form
      ↓                                 ↓ (webhook, instant)
Sales rep checks email            n8n automation engine
      ↓ (2–4 hours later)               ├─ HubSpot (< 30 sec)
Manual HubSpot entry                    ├─ Email (< 2 min)
      ↓ (5–8 minutes)                   └─ Slack (< 30 sec)
Manual email composition          ✓ Done. Rep notified.
      ↓
Sends email

[Time: 5–8 min, 2–4 hr delay]    [Time: < 2 min, zero manual work]

What You Will Have at the End

• A fully automated lead-to-CRM pipeline
• Round-robin assignment logic
• Automated intro email from each rep's Gmail
• Slack notification with lead card
• Duplicate detection and handling
• Google Sheets log for reporting
• Error alerting via email if any step fails
• Full documentation (written SOPs for your team)
• 1-hour training session for your team


SECTION 4: SCOPE OF WORK
─────────────────────────────────────────────────────

INCLUDED IN THIS PROPOSAL:

Automation Development
□ n8n workflow: Typeform webhook → processing logic
□ HubSpot integration: contact create/update with deduplication
□ Round-robin assignment logic (4 reps, configurable)
□ Gmail API integration for per-rep email sending
□ Slack API integration for new lead notifications
□ Google Sheets logging integration
□ UTM parameter capture and storage
□ Error handling and retry logic
□ Email alert to [admin email] on workflow failure

Testing
□ End-to-end testing with 20 test submissions
□ Edge case testing (duplicate emails, missing fields, special characters)
□ Load testing to confirm stability at peak volume
□ Validation of each integration independently

Delivery
□ Written documentation for each workflow
□ SOPs for your team (how to modify rep list, troubleshoot issues)
□ 1-hour Zoom training session with your team
□ 30-day post-launch support (bug fixes only, not new features)

NOT INCLUDED IN THIS PROPOSAL:
□ Changes to the website form or Typeform configuration
□ HubSpot setup, customization, or data migration
□ Email template design or copywriting
□ Automation of any process beyond lead capture and routing
□ Ongoing maintenance after the 30-day support period
□ Integration with any system not listed above

Change Request Process:
Any work outside this scope requires a written change order.
Change orders will be quoted within 2 business days of request.


SECTION 5: TIMELINE
─────────────────────────────────────────────────────

Total project duration: 3 weeks from signed contract and deposit

Week 1: Setup and Build
  - Day 1-2: Kickoff call, access credentials collected
  - Day 2-5: Build core workflow (Typeform → HubSpot → Gmail)
  - Day 5-7: Add Slack, Sheets, error handling

Week 2: Testing and Refinement
  - Day 8-10: Internal testing, edge case coverage
  - Day 10-12: Client UAT (you test with real data)
  - Day 12-14: Address feedback from UAT

Week 3: Launch and Handover
  - Day 15: Launch in production
  - Day 15-17: Monitor for stability
  - Day 18: Training session
  - Day 21: Formal handover

What We Need From You
  - API access to HubSpot (Private App token) — needed by Day 1
  - Gmail OAuth authorization for each rep — needed by Day 1
  - Slack workspace access — needed by Day 1
  - Typeform access to add webhook — needed by Day 1
  - UAT feedback within 2 business days of test delivery
  - Key stakeholder available for training session on [date]

Delays in providing access or feedback will extend the timeline
proportionally.


SECTION 6: INVESTMENT
─────────────────────────────────────────────────────

Option A: Build Only — $[X,XXX]

Everything described in Section 4.
30-day bug-fix support included.
After 30 days, additional support is billed at $[rate]/hour.

Option B: Build + 3-Month Care Plan — $[X,XXX] + $[X,XXX]/month

Everything in Option A, plus:
• Proactive monitoring (uptime + execution health)
• Priority support (response within 4 business hours)
• Up to 3 hours/month of minor modifications
• Monthly health check report
• Discounted rate for additional development work

Option C: Build + Annual Care Plan — $[X,XXX] + $[X,XXX]/month

Everything in Option B, plus:
• Up to 5 hours/month of development
• Quarterly strategy review calls
• Annual automation audit to identify new opportunities
• Discounted rate for project work during the year

Recommended: Option B provides the highest value for most clients.
The automation will run continuously and will require monitoring.

Payment Terms
  - 50% due upon contract signature (before work begins)
  - 50% due upon delivery and acceptance (within 5 days of handover)
  - Invoices are NET-5 (due within 5 days of invoice date)
  - Accepted: bank transfer, credit card (3% processing fee)

ROI Reference
  Current labor cost of this process: ~$[X]/year
  This project investment: $[X,XXX] (one-time build)
  Breakeven: [X months]
  Year-1 net savings (after build cost): $[X,XXX]
  Year-2 savings (maintenance only): $[X,XXX]


SECTION 7: TERMS AND CONDITIONS
─────────────────────────────────────────────────────

Intellectual Property
Upon receipt of final payment, the client owns all custom workflow
code and configurations created specifically for this project. The
automation platform (n8n) and any third-party integrations remain
subject to their respective licenses.

Change Requests
Work outside the agreed scope will be quoted separately via a
written change order. Work will not begin on changes until the
change order is signed and any applicable deposit is received.

Cancellation
If client cancels after work has begun, the client pays for all
work completed to the date of cancellation at $[hourly rate]/hour.
The deposit is non-refundable after the kickoff call.

Third-Party APIs
This automation depends on APIs from HubSpot, Google, Slack,
and Typeform. We are not responsible for outages, rate limit
changes, or breaking changes introduced by these platforms. We
will notify you of any required updates and quote updates at
our standard rate.

Warranty and Support
30-day post-launch bug fix warranty is included. A "bug" is
defined as the automation failing to perform a function explicitly
described in Section 4. New features, changes in business logic,
or API changes by third-party platforms are not covered under
warranty.

Confidentiality
Both parties agree to keep the terms of this agreement and any
client data confidential. See attached NDA.

Limitation of Liability
Our liability is limited to the value of the project fee paid.
We are not liable for indirect, consequential, or punitive damages.


SECTION 8: ABOUT [YOUR AGENCY NAME]
─────────────────────────────────────────────────────

[Your name] is an automation engineer specializing in [niche —
e.g., revenue operations automation for B2B SaaS companies].

Recent relevant work:

[Company type, not name if under NDA]: Built a lead routing and
follow-up automation that reduced average lead response time from
4 hours to 6 minutes. The client closed 22% more deals in the
first quarter after launch.

[Company type]: Automated their weekly reporting process — a 3-hour
manual task became a fully automated Slack digest delivered every
Monday at 8am. The ops manager recovered 12+ hours per month.

We use industry-standard tools (n8n, Docker, PostgreSQL) deployed
on secure, redundant infrastructure with monitoring and alerting.
All client credentials are stored in encrypted credential managers,
never in plain text.


SECTION 9: NEXT STEPS
─────────────────────────────────────────────────────

To move forward:

1. Review this proposal and send any questions to [email]
2. Sign the proposal (signature block below)
3. We will send an invoice for the 50% deposit ($[X,XXX])
4. Upon receipt of deposit, we will schedule the kickoff call
5. Kickoff call → build begins within 1 business day

I am available for a 30-minute proposal review call to walk through
any questions. I will reach out to schedule that within 24 hours
of sending this proposal.

This proposal is valid until [date].

APPROVAL

I (the undersigned) agree to the scope, terms, and investment
described in this proposal.

Client signature: _________________________ Date: ___________

Print name: ________________________________

Title: _____________________________________

Agency signature: _________________________ Date: ___________
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
```

---

## Proposal Delivery Process

**Step 1:** Send via Proposify, PandaDoc, or PDF with DocuSign. Never email a Word document.

**Step 2:** Follow up with this message:
```
Subject: Proposal for [Project] — review call?

Hi [Name],

Just sent over the proposal for [Project] — you should have it in
your inbox.

I'd like to schedule 30 minutes to walk through it together and
answer any questions. Does [day] at [time] or [day] at [time] work?

[Your name]
```

**Step 3:** Track proposal opens (Proposify/PandaDoc show you when they open it). If they open it 3+ times without responding, that is a buying signal — call, do not email.

**Step 4:** Follow-up sequence:
- Day 3 after sending: "Did you get a chance to look at it?"
- Day 7: "Happy to jump on a quick call to walk through any questions."
- Day 14: "Checking back one more time — should I assume timing has shifted?"
- Day 21: "I'll close this out on my end — happy to reconnect when the timing is better."

---

## Common Proposal Mistakes

**Sending a quote, not a proposal.** A quote says how much. A proposal says why it is worth it.

**Too much technical detail.** Clients do not care how n8n works. They care what it will do for them.

**No ROI calculation.** If you do not show the math, price feels arbitrary.

**One option only.** Three options (with good/better/best framing) consistently outperform single-option proposals.

**Sending and waiting.** Always follow up with a review call. Proposals that sit in inboxes die.

**Not specifying what is out of scope.** This is how scope creep starts. Be explicit about what you will not do.

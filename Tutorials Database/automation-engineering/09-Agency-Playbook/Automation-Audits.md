# Automation Audits: Framework and Templates

## What Is an Automation Audit?

An automation audit is a structured assessment of a business's operations to identify where automation can deliver measurable value. It is both a service offering (you charge for audits) and a sales tool (audits lead to build projects).

A good audit answers four questions:
1. Where is this business losing time and money to manual work?
2. Which of those processes are feasible to automate?
3. What is the ROI of automating each one?
4. What should they do first?

---

## The Audit as a Service Offering

### Positioning the Audit

**Standalone offer:** Sell the audit as a $750–$2,500 service with a clear deliverable (written report + debrief call). This works well for prospects who are "interested but not sure where to start."

**Foot-in-the-door offer:** Position the audit as a lower-risk entry point. "Before we talk about building anything, let me do an audit so we know we're solving the right problems." This builds trust and almost always surfaces a $5,000–$20,000 build project.

**Credit toward the build:** Offer to apply the audit fee toward any subsequent build project. This removes the pricing objection from prospects who worry about paying twice.

**Sample positioning:**
```
"I offer a 2-week Automation Audit for $1,500.

Here's what you get:
• A complete map of your manual processes
• A prioritized list of automation opportunities
• ROI estimates for your top 5 opportunities
• A recommended toolstack
• A written report you can share with your team

This fee is fully credited toward any project we do together.
If we don't work together after the audit, you still have a
roadmap your team can execute — with or without me."
```

---

## Audit Framework

### Phase 1: Pre-Audit Preparation

Before the audit begins, send the client a pre-work questionnaire.

**Pre-audit questionnaire:**

```
AUTOMATION AUDIT — PRE-WORK QUESTIONNAIRE

Company: _______________
Contact: _______________
Date completed: ________

BUSINESS OVERVIEW
1. How many full-time employees do you have? ___
2. What are your top 3 revenue-generating activities? ___
3. What software/tools does your team use daily?
   (List all — CRMs, email, project management, accounting, etc.)
   _______________________________________________

CURRENT MANUAL WORK
4. What are the top 5 most time-consuming manual tasks your team does?
   (Rate by hours/week approximate)
   1. _____ (___hrs/wk)
   2. _____ (___hrs/wk)
   3. _____ (___hrs/wk)
   4. _____ (___hrs/wk)
   5. _____ (___hrs/wk)

5. Which of these would have the biggest business impact if eliminated?
   _______________________________________________

6. Have you tried to automate anything before? What happened?
   _______________________________________________

PAIN POINTS
7. Where do errors or mistakes happen most often?
   _______________________________________________

8. Where does information "fall through the cracks"?
   _______________________________________________

9. What manual process frustrates your team most?
   _______________________________________________

TOOLS AND INTEGRATIONS
10. List all software subscriptions (estimated monthly spend):
    Tool | Primary Use | Monthly Cost | # of Users
    _____________________________________________

11. Which tools do not "talk to each other" that should?
    _______________________________________________

12. Do you have any existing automations (Zapier, Make, scripts)?
    _______________________________________________

GOALS
13. What does success look like 6 months from now?
    _______________________________________________

14. Is there a specific process you're hoping this audit addresses?
    _______________________________________________
```

### Phase 2: Stakeholder Interviews

Plan for 3–5 interviews, each 30–45 minutes:

1. **CEO/Owner** — strategic priorities, biggest bottlenecks, growth blockers
2. **Operations lead** — daily process landscape, where things break
3. **Sales lead** — lead management, customer communication, pipeline
4. **Team members who do the manual work** — the real ground truth
5. **Finance (if applicable)** — invoicing, reconciliation, reporting pain

**Interview master question list:**

For each department, adapt these questions:

```
WARM UP
"Walk me through a typical day from when you arrive to when you leave."
"What's the first thing you do when you sit down?"

PROCESS DISCOVERY
"Walk me through [specific process] from start to finish."
"Who else touches this? When? How?"
"What triggers this process to start?"
"What happens when it's done? Where does the output go?"

PAIN POINTS
"What's the most tedious part of your day?"
"What do you dread doing?"
"Where do mistakes most often happen?"
"What would you automate first if you could?"

TIME QUANTIFICATION
"How long does [process] take each time?"
"How many times per day/week/month?"
"How many people are involved?"

TOOLS
"What tools do you use for this?"
"Do they work together or do you manually move data between them?"
"Are there things you do in spreadsheets that probably shouldn't be?"

ERRORS AND EXCEPTIONS
"When does this process break?"
"What are the workarounds people use?"
"What happens when someone is on vacation — does the process stop?"
```

### Phase 3: Process Documentation

Document every process you discover. Use a consistent format.

**Process documentation card:**

```
PROCESS: [Name]
Department: [Dept]
Owner: [Role]
Trigger: [What starts this process?]
Frequency: [How often?]
Time per occurrence: [Minutes]
People involved: [Number and roles]
Tools used: [List]
Manual steps: [Number of manual steps]
Output: [What is produced?]
Known errors: [What goes wrong?]
Current workarounds: [Any hacks in place?]

AUTOMATION SCORE: [calculated — see scoring below]
```

### Phase 4: Automation Opportunity Scoring

Score each process on four dimensions (1–5 each, 20 points possible):

**Dimension 1: Time Savings (1–5)**
```
1 = Less than 30 min/week saved
2 = 30 min – 1 hr/week saved
3 = 1–3 hrs/week saved
4 = 3–8 hrs/week saved
5 = 8+ hrs/week saved
```

**Dimension 2: Error Reduction (1–5)**
```
1 = Errors are rare and low-impact
2 = Occasional errors, minor impact
3 = Regular errors, moderate impact
4 = Frequent errors, significant impact
5 = Errors are constant and costly
```

**Dimension 3: Feasibility (1–5)**
```
1 = Requires AI/ML judgment, hard to automate
2 = Complex logic, many exceptions
3 = Moderate complexity, some edge cases
4 = Clear rules, few exceptions
5 = Simple, repetitive, rule-based
```

**Dimension 4: Strategic Impact (1–5)**
```
1 = Nice to have, no business impact
2 = Helpful, minor impact
3 = Meaningful improvement to operations
4 = Significant impact on capacity or revenue
5 = Critical to growth, bottlenecks the business
```

**Score calculation:**
```
Total = Time + Error + Feasibility + Strategic
Priority: 18–20 = Immediate | 13–17 = Soon | 8–12 = Later | <8 = Skip
```

### Phase 5: ROI Estimation

For each high-priority opportunity, estimate the annual ROI.

**ROI formula:**
```
Time saved per week: X hours
Hourly labor cost (loaded): $Y/hour
Annual labor savings: X × Y × 50 weeks = $Z

Error cost reduction:
  Error rate before: A errors/month
  Cost per error: $B (time + impact)
  Error reduction: 80% typical for well-built automations
  Annual error savings: A × $B × 12 × 0.8 = $C

Revenue impact (if applicable):
  Example: faster lead response → higher conversion → $D/year

Total annual value: $Z + $C + $D

Build cost estimate: $E (one-time)
Monthly maintenance: $F
Year-1 ROI: (($Z + $C + $D) - $E - ($F × 12)) / $E × 100%
Payback period: $E / (($Z + $C + $D) / 12) months
```

**ROI template:**

```
Process: Lead capture and CRM entry
──────────────────────────────────────────────────────
Time currently spent: 8 hrs/week (2 reps × 4 hrs each)
Hourly cost (loaded): $35/hour
Annual labor savings:  8 × $35 × 50 = $14,000/year

Error reduction:
  Duplicate contacts created: ~20/month
  Time to clean each: 15 min
  Annual cleanup cost: 20 × 0.25 × $35 × 12 = $2,100/year
  80% reduction = $1,680/year saved

Revenue impact:
  Current avg response time: 3 hours
  Post-automation: <5 minutes
  Estimated conversion lift: 12%
  Monthly leads: 80 | Value per conversion: $800 | Current close: 10%
  Lift value: 80 × 0.12 × 10% × $800 × 12 = $9,216/year

Total annual value: $14,000 + $1,680 + $9,216 = $24,896/year
Build cost estimate: $5,500 (one-time)
Monthly maintenance: $200/month ($2,400/year)
Year-1 net ROI: ($24,896 - $5,500 - $2,400) / $5,500 = 309%
Payback period: $5,500 / ($24,896 / 12) = 2.6 months
```

---

## Prioritization Matrix

Plot all opportunities on this matrix:

```
         HIGH IMPACT
              │
              │  Priority 2          Priority 1
    HARD  ────┼──────────────────────────────── EASY
    TO    ────┼──────────────────────────────── TO
    BUILD     │  Priority 4          Priority 3
              │
         LOW IMPACT
```

Present the top 3–5 opportunities to the client in ranked order with full ROI calculations.

---

## The Audit Report

### Report Structure

```
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
AUTOMATION AUDIT REPORT

Prepared for: [Company Name]
Prepared by:  [Your Name]
Date:         [Date]
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

EXECUTIVE SUMMARY
─────────────────────────────────────────────────
We audited [Company]'s operations across [X] departments,
interviewing [N] team members and documenting [N] manual
processes.

Key finding: [Company] is spending approximately [X hours/week]
on manual, automatable work — an estimated cost of $[X]/year
in labor alone.

We identified [N] high-priority automation opportunities that
could recover [X hours/week] and deliver an estimated
$[X]/year in combined value.

Top 3 recommendations:
1. [Opportunity name] — $[X]/year value, [X]-month payback
2. [Opportunity name] — $[X]/year value, [X]-month payback
3. [Opportunity name] — $[X]/year value, [X]-month payback

Immediate action: [Specific first step recommended]

─────────────────────────────────────────────────
SECTION 1: PROCESS INVENTORY SUMMARY
─────────────────────────────────────────────────

[Table of all processes documented]

Process              | Dept  | Hrs/wk | Tools    | Score | Priority
---------------------|-------|--------|----------|-------|--------
Lead entry to CRM    | Sales | 8      | Form, HS | 19/20 | NOW
Invoice creation     | Fin   | 4      | QB, Email| 16/20 | SOON
Weekly status report | Ops   | 3      | Sheets   | 14/20 | SOON
Candidate screening  | HR    | 5      | Email    | 10/20 | LATER
...

TOTAL MANUAL HOURS/WEEK: [X]
ESTIMATED ANNUAL LABOR COST: $[X]

─────────────────────────────────────────────────
SECTION 2: TOP AUTOMATION OPPORTUNITIES
─────────────────────────────────────────────────

OPPORTUNITY 1: [Name]
─────────────────────
Current state: [Description of manual process]
Proposed automation: [What you would build]
Tools involved: [Source → destination systems]
Estimated build: $[X] | Timeline: [X weeks]

ROI Analysis:
  Annual labor savings:    $[X]
  Annual error reduction:  $[X]
  Revenue impact:          $[X]
  ─────────────────────────────
  Total annual value:      $[X]
  Build investment:        $[X]
  Year-1 net return:       $[X]
  Payback period:          [X] months

[Repeat for each top opportunity]

─────────────────────────────────────────────────
SECTION 3: TOOLSTACK ASSESSMENT
─────────────────────────────────────────────────

CURRENT TOOLS (from inventory):
[List all tools, monthly cost, and assessment of fit]

RECOMMENDATIONS:
- Keep: [Tools that should stay]
- Replace: [Tools with better alternatives — with rationale]
- Add: [Tools needed for automations — n8n, monitoring, etc.]
- Consolidate: [Redundant tools you can eliminate]

Estimated tool savings from consolidation: $[X]/month

─────────────────────────────────────────────────
SECTION 4: IMPLEMENTATION ROADMAP
─────────────────────────────────────────────────

PHASE 1 (Month 1–2): Quick wins — highest ROI, lowest complexity
  • [Opportunity 1]
  • [Opportunity 2]
  Estimated investment: $[X]
  Expected monthly value: $[X]

PHASE 2 (Month 3–4): Foundation automations
  • [Opportunity 3]
  • [Opportunity 4]
  Estimated investment: $[X]
  Expected monthly value: $[X]

PHASE 3 (Month 5–6): Advanced automation
  • [Opportunity 5]
  Estimated investment: $[X]
  Expected monthly value: $[X]

Full program investment: $[X]
Expected annual return: $[X]
12-month program ROI: [X]%

─────────────────────────────────────────────────
SECTION 5: APPENDIX
─────────────────────────────────────────────────

A. Full Process Documentation Cards
   [One card per process documented]

B. Scoring Methodology
   [Explanation of how scores were calculated]

C. Integration Feasibility Notes
   [Technical notes on API availability, data access, etc.]

D. Glossary
   [Define any technical terms used for non-technical readers]
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
```

---

## Audit Delivery

**Debrief call structure (60 minutes):**

1. (5 min) Thank them for their time and participation
2. (10 min) Walk through the executive summary — what you found at a high level
3. (20 min) Present the top 3 opportunities in detail, with ROI
4. (10 min) Present the roadmap
5. (10 min) Q&A on findings
6. (5 min) Next steps — do they want to move forward with a build?

**Transition to build:**

"Based on what we found, the lead automation alone is worth $24,896/year. The build cost is $5,500. That's a 2.6-month payback. Would it make sense to scope that out formally and get a proposal in front of you?"

The audit has already done the sales work. The proposal is a formality.

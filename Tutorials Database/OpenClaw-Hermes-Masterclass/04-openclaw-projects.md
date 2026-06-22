# Part 4 — Building Real OpenClaw Projects

> **Goal:** three end-to-end project blueprints. Because OpenClaw skills are *Markdown instructions + tool calls* (not compiled code), "the code" here is mostly `SKILL.md` files, `HEARTBEAT.md` checklists, and `openclaw.json` config — which is exactly what you ship in real life.
>
> **All `SKILL.md`/config below is `[ILLUSTRATIVE]`** — architecture-consistent and ready to adapt, but verify exact tool/config key names against the live docs. The *patterns* (skills + heartbeat + approvals + memory) are `[VERIFIED]` from OpenClaw's documented model.

A note that applies to all three: **every irreversible action (send, delete, pay, post publicly) is gated behind human approval.** That's not optional polish — it's the difference between a helpful agent and a liability.

---

## Project 1 — Personal Assistant (email + calendar + daily summaries)

### Architecture

```mermaid
flowchart TB
    You["You (Telegram)"] --> GW["OpenClaw Gateway"]
    HB["Heartbeat (06:30 & 30-min)"] --> GW
    GW --> Gmail["Gmail tool (OAuth)"]
    GW --> Cal["Google Calendar tool (OAuth)"]
    GW --> Mem[("MEMORY.md / daily log")]
    GW --> You
```

### Folder structure

```
personal-assistant/
├── openclaw.json
├── AGENTS.md
├── SOUL.md
├── MEMORY.md
├── HEARTBEAT.md
└── skills/
    ├── inbox-triage/SKILL.md
    ├── calendar-manager/SKILL.md
    └── daily-brief/SKILL.md
```

### `HEARTBEAT.md` (drives proactivity)

```markdown
# Heartbeat checklist
- [ 06:30 daily ] Run the `daily-brief` skill and DM me the summary.
- [ every cycle ] If a calendar event starts within 30 min and I haven't
  acknowledged it, remind me once.
- [ every cycle ] If an email arrives from someone in MEMORY.md "VIPs",
  flag it immediately. Otherwise stay quiet (HEARTBEAT_OK).
```

### `skills/inbox-triage/SKILL.md`

```markdown
---
name: inbox-triage
description: Read unread Gmail, categorize, surface what needs me.
tools: [gmail_read, gmail_draft]
triggers: ["triage", "check my email", "what's in my inbox"]
---
# Inbox Triage
## Steps
1. `gmail_read` unread from the last 24h.
2. Group into: Needs reply · FYI · Newsletter/Promo.
3. For each "Needs reply", draft a 2-sentence reply with `gmail_draft`
   (DRAFT ONLY — never send).
4. Reply to me with the grouped summary + which drafts are waiting.
## Guardrails
- NEVER send. Only draft. Sending requires me to say "send #N".
- Don't surface promos unless I ask.
```

### `skills/daily-brief/SKILL.md`

```markdown
---
name: daily-brief
description: Morning summary of calendar + urgent email + reminders.
tools: [calendar_list, gmail_read]
triggers: ["daily brief", "good morning"]
---
# Daily Brief
## Steps
1. `calendar_list` today's events with times.
2. `gmail_read` anything marked important/from VIPs since yesterday 6pm.
3. Pull any reminders from MEMORY.md due today.
4. Compose: "Good morning. Today: <events>. Needs attention: <items>."
## Guardrails
- Keep under 120 words. No raw email bodies — summaries only.
```

### How it runs

The 06:30 heartbeat fires `daily-brief`; throughout the day the 30-min heartbeat watches for VIP mail and imminent events. You can also message "triage" anytime. Every email *send* waits for your explicit "send #2".

---

## Project 2 — GitHub Engineering Assistant (issues + PR review + docs)

### Architecture

```mermaid
flowchart TB
    Dev["You (Slack)"] --> GW["OpenClaw Gateway"]
    WH["GitHub webhook (new PR/issue)"] --> GW
    GW --> GH["GitHub tool (App / PAT)"]
    GW --> Sh["shell (clone, run tests)"]
    GW --> Mem[("MEMORY.md: repo conventions")]
    GW --> Dev
```

### Folder structure

```
gh-assistant/
├── openclaw.json
├── AGENTS.md
├── MEMORY.md            # team conventions, style rules, "definition of done"
├── HEARTBEAT.md
└── skills/
    ├── triage-issue/SKILL.md
    ├── review-pr/SKILL.md
    └── gen-docs/SKILL.md
```

### `skills/review-pr/SKILL.md`

```markdown
---
name: review-pr
description: Review a pull request for correctness, risk, and conventions.
tools: [github_read, shell, github_comment]
triggers: ["review PR", "review #"]
---
# Review PR
## Steps
1. `github_read` the PR diff, description, and linked issue.
2. Check against MEMORY.md conventions (naming, error handling, tests).
3. Look for: missing tests, N+1 queries, unhandled errors, secrets in diff,
   breaking API changes, missing changelog/migration.
4. (Optional) `shell` clone + run the test suite if CI status is unknown.
5. Post a review comment via `github_comment` with: summary, blocking issues,
   nits — clearly separated. Tag risky changes explicitly.
## Guardrails
- Do NOT approve/merge. Comment only.
- If the diff touches auth, payments, or migrations, label it "needs human review"
  and ping me in Slack instead of auto-commenting.
```

### `skills/triage-issue/SKILL.md`

```markdown
---
name: triage-issue
description: Analyze a new GitHub issue and propose labels + next steps.
tools: [github_read, github_comment]
triggers: ["triage issue", "analyze #"]
---
# Triage Issue
## Steps
1. Read the issue + any stack trace.
2. Search the repo for related code/issues (shell `grep` on a clone).
3. Classify: bug / feature / question / duplicate. Estimate severity.
4. Draft a comment proposing labels, a likely root-cause area, and repro steps.
## Guardrails
- Propose labels in a comment; don't apply them without my OK.
```

### `skills/gen-docs/SKILL.md`

```markdown
---
name: gen-docs
description: Generate/refresh docs for a module from its source.
tools: [shell, github_read, file_write]
triggers: ["document", "gen docs for"]
---
# Generate Docs
## Steps
1. Read the target module's source.
2. Produce a README section: purpose, public API, examples, gotchas.
3. Write to docs/ and open a PR (draft) for human review.
## Guardrails
- Open a DRAFT PR; never merge. Match the repo's existing doc style (see MEMORY.md).
```

> **Tip:** the bundled `engineering` skills you have access to in this very environment (`code-review`, `documentation`, `system-design`) are good conceptual templates for the *content* of these reviews — borrow their checklists.

---

## Project 3 — Business Automation Agent (lead gen + CRM + reporting)

### Architecture

```mermaid
flowchart TB
    Ops["You (WhatsApp)"] --> GW["OpenClaw Gateway"]
    HB["Heartbeat (hourly + Mon 09:00)"] --> GW
    GW --> Web["browser tool (scrape sources)"]
    GW --> CRM["CRM API tool (e.g. HubSpot/Notion DB)"]
    GW --> Sheet["Sheets/DB tool"]
    GW --> Ops
```

### Folder structure

```
biz-automation/
├── openclaw.json
├── AGENTS.md
├── MEMORY.md            # ICP definition, scoring rules, do-not-contact list
├── HEARTBEAT.md
└── skills/
    ├── find-leads/SKILL.md
    ├── update-crm/SKILL.md
    └── weekly-report/SKILL.md
```

### `skills/find-leads/SKILL.md`

```markdown
---
name: find-leads
description: Find companies matching our ICP and score them.
tools: [browser, http_request, file_write]
triggers: ["find leads", "prospect"]
---
# Find Leads
## Steps
1. Read the ICP (ideal customer profile) + scoring rules from MEMORY.md.
2. Use `browser`/`http_request` on approved public sources to gather candidates
   (company, size, sector, public contact page).
3. Score each 0-100 by the rules. Drop anyone on the do-not-contact list.
4. Write the scored list to leads/<date>.csv (file_write).
## Guardrails
- Public data only. Respect robots.txt and rate limits.
- NEVER send outreach automatically — produce a list for human review.
```

### `skills/update-crm/SKILL.md`

```markdown
---
name: update-crm
description: Sync reviewed leads + interactions into the CRM.
tools: [http_request]
triggers: ["update crm", "sync leads"]
---
# Update CRM
## Steps
1. Take the human-approved leads file.
2. For each, upsert into the CRM via its API (dedupe on domain/email).
3. Log a note with source + score + date.
## Guardrails
- Upsert only; never delete records.
- On any API error, stop and report — don't retry blindly (avoid dup writes).
```

### `skills/weekly-report/SKILL.md`

```markdown
---
name: weekly-report
description: Monday 9am pipeline + activity report to WhatsApp.
tools: [http_request]
triggers: ["weekly report"]
---
# Weekly Report
## Steps
1. Pull new leads, stage changes, and closed deals from the CRM (last 7 days).
2. Compute: new leads, conversion %, week-over-week delta, top 3 movers.
3. Send a tight summary to me on WhatsApp.
## Guardrails
- If counts look anomalous (e.g. 0 or 10x normal), flag "verify data" instead
  of presenting numbers as fact.
```

### `HEARTBEAT.md`

```markdown
# Heartbeat
- [ hourly ] If new inbound leads landed in the CRM, score + tag them (update-crm).
- [ Mon 09:00 ] Run weekly-report.
- [ every cycle ] Otherwise HEARTBEAT_OK.
```

---

## Cross-project patterns (the real lesson)

| Pattern | How it shows up |
|---------|-----------------|
| **Read freely, write with approval** | Every skill drafts/proposes; sends/deletes/posts are gated. |
| **Conventions live in `MEMORY.md`** | ICP, code style, VIP list — the agent reads them every turn. |
| **Heartbeat = the cron of OpenClaw** | Time-based proactivity is just checklist items. |
| **Anomaly guardrails** | "If numbers look wrong, flag instead of asserting." |
| **One skill = one job** | Small, composable, testable skills beat one mega-skill. |

---

## Key Takeaways

- An OpenClaw "project" is mostly **`openclaw.json` + `AGENTS.md`/`MEMORY.md` + a `skills/` folder + `HEARTBEAT.md`** — config and Markdown, not a compiled app.
- The **personal assistant** leans on Gmail/Calendar tools + a morning heartbeat; the **GitHub assistant** on the GitHub tool + shell for tests; the **business agent** on browser/CRM tools + scheduled reports.
- The recurring spine: **small single-purpose skills, conventions in memory, proactivity via heartbeat, and human approval on anything irreversible.**

## Common Mistakes

- One giant skill that does everything — impossible to debug or gate. Split it.
- Letting the agent send/post/delete autonomously "to save a click." This is how the insurance-rebuttal incident happened.
- Hardcoding API keys in `SKILL.md`. Use env/config.
- Scraping without respecting robots.txt/rate limits in the lead-gen agent.
- No anomaly guardrails — the agent confidently reports a broken metric.

## Interview Questions

1. Why is an OpenClaw project mostly Markdown/config rather than code?
2. How would you enforce "draft-but-never-send" for an email assistant?
3. Where do team coding conventions live so a PR-review skill can use them?
4. How does the heartbeat replace a traditional cron for these projects?
5. Design a guardrail that prevents the business agent from reporting bad data as fact.

## Hands-On Exercises

1. **Build Project 1** on your test VM with a real (throwaway) Gmail and Telegram bot. Verify it *only drafts*.
2. **Extend Project 2** with a `release-notes` skill that summarizes merged PRs since the last tag.
3. **Harden Project 3**: add a `do-not-contact` enforcement test and an anomaly guardrail; try to trick it.
4. **Refactor** any mega-skill you wrote into three single-purpose skills and measure how much easier it is to reason about.

## Further Reading

- Milvus OpenClaw + Slack tutorial — [link](https://milvus.io/blog/stepbystep-guide-to-setting-up-openclaw-previously-clawdbotmoltbot-with-slack.md)
- The bundled `engineering` skill checklists (code-review, documentation) as content templates

---

### Sources

- [Milvus OpenClaw guide](https://milvus.io/blog/openclaw-formerly-clawdbot-moltbot-explained-a-complete-guide-to-the-autonomous-ai-agent.md) · [openclaw.ai](https://openclaw.ai) (skill/heartbeat/tool model). Project skill files are illustrative.

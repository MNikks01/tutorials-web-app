# Getting Started: Building an Automation Agency

## Why Automation is One of the Best Service Businesses in 2024

Automation services sit at a rare intersection: businesses desperately need it, few people know how to deliver it well, and the work produces measurable ROI that justifies real money. You are not selling a commodity — you are selling time, accuracy, and scale. Every business with repetitive processes is a potential client.

This guide covers everything you need to go from "I know how to build automations" to running a profitable agency.

---

## Business Models

### 1. Project-Based (Best for Starting Out)

You scope a specific automation, build it, deliver it, and collect payment. Clean, simple, and gives you early case studies.

**Pros:**
- Clear scope and timeline
- Fast cash collection
- Easy to price and sell

**Cons:**
- Revenue is lumpy and unpredictable
- No recurring income between projects
- Clients may disappear after delivery

**Typical engagement:** $1,500–$15,000 per project, 1–8 weeks.

### 2. Retainer (Best for Stability)

Clients pay a fixed monthly fee for ongoing work — new automations, maintenance, updates, and support.

**Pros:**
- Predictable recurring revenue
- Deep client relationships
- Easier to plan capacity

**Cons:**
- Takes time to build a retainer base
- Scope creep risk if boundaries are not set
- Requires ongoing value delivery

**Typical engagement:** $1,500–$8,000/month depending on scope.

### 3. Productized Services (Best for Scaling)

You package a specific, repeatable automation into a fixed-price, fixed-scope offer. "Lead enrichment automation for SaaS companies — $2,500, delivered in 5 days." Same thing, sold repeatedly.

**Pros:**
- Easiest to sell (no custom quoting)
- Fastest to deliver once you have a template
- Scales without proportional effort increase

**Cons:**
- Less flexibility for client customization
- Requires up-front investment to build templates
- Works best when you have a niche

**Typical engagement:** $500–$5,000 per productized package.

### 4. Audit + Build + Maintain (Full-Stack Agency Model)

This is the mature agency model. You run a paid discovery/audit ($500–$2,500), then propose a build project, then transition the client to a maintenance retainer. Each phase funds the next.

```
Audit ($1,500) → Build ($5,000–$15,000) → Maintain ($1,500–$3,000/month)
```

A client who goes through all three phases can be worth $30,000–$80,000+ over 24 months.

---

## Legal Setup

### Business Entity

**Sole Proprietorship:** Fastest to start. No paperwork. But your personal assets are exposed if something goes wrong.

**LLC (Recommended):** Protects personal assets, professional appearance, minimal overhead. In most US states you can form one online for $50–$500.

**S-Corp:** Consider this when you are paying yourself more than ~$60,000/year — allows salary + distribution structure for tax optimization. Talk to a CPA.

### Essential Legal Documents

You need these before your first paid client:

1. **Service Agreement / Contract** — defines scope, payment terms, IP ownership, liability limits
2. **Non-Disclosure Agreement (NDA)** — protects client data, sign before discovery calls
3. **Statement of Work (SOW)** — project-specific scope attached to your master agreement
4. **Invoice Template** — professional, NET-15 or NET-30 payment terms

Use Bonsai, HoneyBook, or DocuSign for contract management. Do not send Word documents over email for signatures.

### Insurance

**Professional Liability (E&O Insurance):** Covers you if an automation fails and causes financial damage. ~$500–$1,500/year. Get this before you take on any client with meaningful transaction volume in their automations.

**General Liability:** Usually required if you are ever on-site at client premises.

### Taxes and Accounting

- Open a separate business bank account immediately
- Track all income and expenses from day one (use Wave, FreshBooks, or QuickBooks)
- Set aside 25–30% of every payment for taxes (self-employment tax + income tax)
- Hire a CPA who works with freelancers/agencies — worth every dollar

---

## Tools You Need

### Automation Platforms (Know at least 2)
- **n8n** — self-hosted, powerful, code-friendly (your main tool)
- **Make (Integromat)** — visual, great for selling to non-technical clients
- **Zapier** — most recognizable brand, useful for simple client handoffs

### Development Tools
- **Node.js** — for custom function nodes and webhook servers
- **Docker + Docker Compose** — for self-hosting n8n and supporting services
- **Git + GitHub** — version control for all workflow JSON files
- **VS Code** — your editor

### Business Tools
- **CRM:** HubSpot Free or Notion CRM template
- **Proposals:** Proposify or PandaDoc (automated follow-ups, e-sign, analytics)
- **Invoicing:** Wave (free) or FreshBooks (~$15/month)
- **Contracts:** Bonsai (~$19/month) — templates, e-sign, time tracking, invoicing in one
- **Communication:** Slack or Discord with clients
- **Project Management:** Linear, ClickUp, or Notion
- **Time Tracking:** Toggl (free tier is fine to start)

### Infrastructure
- **VPS Hosting:** Hetzner (cheapest), DigitalOcean, or AWS
- **Domain:** Namecheap or Google Domains
- **SSL:** Let's Encrypt (free via Caddy or Certbot)
- **Password Manager:** 1Password or Bitwarden for client credentials

### Estimated Monthly Tool Costs (Starting Out)
```
n8n self-hosted on Hetzner CX21:  $6/month
Domain:                            $12/year (~$1/month)
Bonsai (contracts + invoicing):    $19/month
Proposify:                         $49/month (or use free Notion template)
1Password:                         $3/month
Total:                             ~$78/month
```

---

## Initial Investment

### Bare Minimum (Bootstrap Start)
```
LLC formation:           $150 (one-time)
Business bank account:   $0 (many are free)
VPS for n8n:             $6/month
Domain:                  $12/year
Bonsai:                  $19/month
E&O Insurance:           $500–$1,500/year
Professional headshot:   $200 (use for LinkedIn)
-------------------------------------------
First-year cost:         ~$2,000–$3,000
```

### Comfortable Start
Add: proper laptop ($1,500–$2,500 if you need one), Proposify ($49/month), accounting software, and some budget for advertising or LinkedIn Premium ($40/month).

```
Total first-year budget: ~$4,000–$6,000
```

You do not need a fancy website to start. A LinkedIn profile with a clear headline, portfolio case studies, and an active posting habit will outperform a $5,000 website in your first year.

---

## First 90 Days Plan

### Days 1–30: Foundation

**Week 1: Infrastructure**
- [ ] Form LLC
- [ ] Open business bank account
- [ ] Set up n8n on a VPS (your own instance, not n8n Cloud — you want hands-on experience)
- [ ] Create GitHub organization for workflow storage
- [ ] Set up business email (Google Workspace ~$6/month)

**Week 2: Legal and Financial**
- [ ] Purchase E&O insurance
- [ ] Draft service agreement template (use ChatGPT + lawyer review)
- [ ] Create NDA template
- [ ] Set up accounting in Wave or FreshBooks
- [ ] Create invoice template

**Week 3: Portfolio**
- [ ] Build 3 showcase automations that demonstrate real value:
  - Lead capture → CRM sync → Slack notification
  - Invoice generation and email automation
  - Data transformation and reporting workflow
- [ ] Document each with: problem, solution, tools used, time saved
- [ ] Create a simple Notion portfolio page or use GitHub

**Week 4: Positioning**
- [ ] Pick a niche or at least a primary vertical (e-commerce, real estate, SaaS, agencies)
- [ ] Write your LinkedIn headline and summary
- [ ] Optimize LinkedIn profile with portfolio links
- [ ] Identify your ideal client profile (company size, industry, pain points)

### Days 31–60: First Clients

**Week 5–6: Outreach**
- [ ] List 50 potential clients (LinkedIn search, referrals from previous jobs, local business network)
- [ ] Begin personalized LinkedIn outreach — 10 connection requests per day
- [ ] Join relevant Slack communities (Indie Hackers, relevant industry groups)
- [ ] Offer 1–2 free discovery calls with promising leads to practice your sales process

**Week 7–8: Close First Deal**
- [ ] Run discovery calls using the framework in Discovery-Calls.md
- [ ] Send proposals within 24 hours of each call
- [ ] Follow up every 3–4 days until you get a yes or no
- [ ] Aim: close your first paid project (even $500–$1,500 is a win — it proves the model)

**Revenue Target: $2,000–$5,000 by end of Day 60**

### Days 61–90: Systematize

**Build your delivery process:**
- [ ] Create project kickoff checklist
- [ ] Create requirements gathering template
- [ ] Document your build process for each type of automation
- [ ] Create handover and training template

**Grow your pipeline:**
- [ ] Ask first client for a referral or testimonial
- [ ] Post your first case study on LinkedIn
- [ ] Start a weekly content cadence (1 post per week about automation)
- [ ] Complete a second project or transition first client to a retainer

**Revenue Target: $5,000–$10,000 by end of Day 90**

---

## Mindset and Expectations

### What Takes Longer Than Expected
- Getting a "yes" from outreach (expect 1–5% conversion on cold messages)
- Building case studies clients trust (takes 2–3 completed projects)
- Transitioning from project to retainer (clients need to see ongoing value first)

### What Works Faster Than Expected
- Referrals — one happy client brings two more
- LinkedIn content — a single good post can generate multiple inbound leads
- Niche positioning — when you speak to a specific industry, you become the obvious choice

### Key Numbers to Track Weekly
- Outreach messages sent
- Responses received
- Discovery calls booked
- Proposals sent
- Proposals closed
- Monthly Recurring Revenue (MRR)
- Project revenue

### Revenue Milestones
```
Month 3:   $3,000–$8,000/month (2–3 projects or 1–2 small retainers)
Month 6:   $8,000–$15,000/month (growing retainer base + project work)
Month 12:  $15,000–$30,000/month (strong retainer base, systemized delivery)
Month 24:  $30,000–$80,000/month (team, productized services, or agency scale)
```

These are realistic ranges for a dedicated, skilled practitioner. The difference between the low and high end is almost always sales activity and niche clarity — not technical skill.

---

## Common Early Mistakes

1. **Underpricing** — Charging $500 for something worth $3,000. Price based on value delivered, not hours worked.
2. **No contract** — Even with friends and referrals. A contract protects both parties.
3. **Too broad** — "I automate everything for everyone" is a pitch that resonates with no one.
4. **Avoiding sales** — Technical people often skip outreach. Sales is the job. Build is the product.
5. **No recurring revenue** — Pure project work leads to feast-famine cycles. Start building retainers from month 1.
6. **Overcomplicated tech stack** — Start with n8n + one cloud database + Postgres. Master the basics before adding complexity.

---

## Resources to Keep Learning

- **n8n Community Forum:** forum.n8n.io — most common integrations already solved here
- **Indie Hackers:** success stories and honest revenue threads
- **The Brain Dump Substack / Agency newsletters** — business model thinking
- **YouTube:** Liam Ottley, Aaron Young (automation agency content)
- **Books:** "The E-Myth Revisited" (systemizing), "The Lean Startup" (validation), "Profit First" (cash management)

Start before you feel ready. Your first automation service does not need to be perfect — it needs to exist and be sold.

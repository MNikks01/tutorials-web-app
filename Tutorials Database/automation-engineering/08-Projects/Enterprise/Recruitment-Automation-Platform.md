# Enterprise Project: Recruitment Automation Platform

## Overview

Build an end-to-end recruitment automation system that handles the full hiring pipeline: job posting distribution, resume screening with AI, interview scheduling, evaluation collection, offer generation, and new-hire onboarding. Designed for a recruitment agency managing 20+ open positions simultaneously across multiple clients.

## Requirements

### Functional
- Distribute job postings to multiple boards from a single source of truth
- Receive applications via email and web form, parse resumes automatically
- AI-powered candidate screening and scoring against job requirements
- Automated interview scheduling with calendar integration
- Evaluation form collection and scoring aggregation
- Offer letter generation and tracking
- New-hire onboarding checklist automation

### Non-Functional
- Process 200+ applications/day without delays
- GDPR-compliant data handling (consent tracking, data retention, deletion requests)
- Audit trail for all candidate interactions
- Multi-client isolation (agency manages multiple hiring companies)

### Tools
- **n8n** (self-hosted) — orchestration
- **OpenAI GPT-4** — resume parsing, candidate scoring, offer letter drafting
- **Google Workspace** — Gmail for communication, Sheets for tracking, Calendar for scheduling
- **Calendly** — interview scheduling
- **Notion** — candidate database and hiring pipeline board
- **Typeform** — application forms
- **SendGrid** — templated candidate communications

## Architecture

```
┌─────────────────────────────────────────────────────────────────┐
│                Recruitment Automation Platform                    │
│                                                                   │
│  Inbound Sources              Processing                         │
│  ┌──────────┐               ┌──────────────────┐                │
│  │ Typeform │──webhook─────▶│                  │                │
│  │ (apply)  │               │   n8n Cluster    │                │
│  ├──────────┤               │                  │                │
│  │ Email    │──IMAP/────────▶  ┌────────────┐  │                │
│  │ (resume) │  webhook      │  │ AI Screen  │  │                │
│  ├──────────┤               │  │ & Score    │  │                │
│  │ Job Board│──webhook─────▶│  └────────────┘  │                │
│  │ APIs     │               │  ┌────────────┐  │                │
│  └──────────┘               │  │ Pipeline   │  │                │
│                              │  │ Manager    │  │                │
│  Outbound                   │  └────────────┘  │                │
│  ┌──────────┐               └────────┬─────────┘                │
│  │ SendGrid │◀───────────────────────┤                          │
│  │ Calendly │◀───────────────────────┤                          │
│  │ Notion   │◀───────────────────────┤                          │
│  │ Google   │◀───────────────────────┘                          │
│  └──────────┘                                                    │
└─────────────────────────────────────────────────────────────────┘
```

## Workflow Breakdown

### Workflow 1: Application Intake & Resume Parsing

```
Trigger: Typeform submission OR email with resume attachment
    │
    ▼
┌──────────────────┐
│ Normalize Input  │─── Extract: name, email, phone, resume file
│ (Code node)      │    Handle both Typeform JSON and email parsing
└────────┬─────────┘
         │
         ▼
┌──────────────────┐
│ Extract Resume   │─── If PDF: extract text with pdf-parse
│ Text             │    If DOCX: extract with mammoth
│ (Code node)      │    Store raw text for AI processing
└────────┬─────────┘
         │
         ▼
┌──────────────────┐
│ AI Parse Resume  │─── OpenAI: structured extraction
│ (OpenAI node)    │
└────────┬─────────┘
         │
         ▼
┌──────────────────┐
│ Store in Notion  │─── Create page in Candidates database
│                  │    Status: "New Application"
└────────┬─────────┘
         │
         ▼
┌──────────────────┐
│ Acknowledge      │─── SendGrid: "We received your application"
│ Email            │
└──────────────────┘
```

**AI Resume Parsing Prompt:**

```
Parse this resume and return structured JSON. Extract all available information.

Resume text:
---
{{$json.resumeText}}
---

Return this exact JSON structure:
{
  "name": "Full Name",
  "email": "email@example.com",
  "phone": "+1234567890",
  "location": "City, State/Country",
  "current_title": "Current Job Title",
  "current_company": "Current Employer",
  "years_experience": 5,
  "education": [
    { "degree": "BS Computer Science", "school": "MIT", "year": 2018 }
  ],
  "skills": ["JavaScript", "Python", "AWS"],
  "work_history": [
    {
      "title": "Senior Engineer",
      "company": "Google",
      "duration": "2020-2024",
      "highlights": ["Led team of 5", "Built microservices platform"]
    }
  ],
  "certifications": ["AWS Solutions Architect"],
  "languages": ["English", "Spanish"],
  "summary": "One paragraph professional summary"
}
```

### Workflow 2: AI Candidate Screening & Scoring

```
Trigger: New candidate page created in Notion (status = "New Application")
    │
    ▼
┌──────────────────┐
│ Fetch Job        │─── Notion API: get job requirements for
│ Requirements     │    the position the candidate applied to
└────────┬─────────┘
         │
         ▼
┌──────────────────┐
│ AI Score         │─── OpenAI: compare candidate profile
│ Candidate        │    against job requirements
│                  │    Return: score (0-100) + reasoning
└────────┬─────────┘
         │
         ▼
┌──────────────────┐
│ Update Notion    │─── Add score, AI notes, and recommended action
│ Page             │
└────────┬─────────┘
         │
         ▼
┌──────────────────┐
│ Route by Score   │
│ (Switch node)    │
└──┬────┬────┬─────┘
   │    │    │
  90+  60-89  <60
   │    │    │
   ▼    ▼    ▼
 Fast  Standard  Auto-
 track  review   reject

Fast Track (90+):
  → Move to "Interview" in Notion
  → Send Calendly link immediately
  → Slack alert to hiring manager

Standard Review (60-89):
  → Move to "Review" in Notion
  → Add to weekly review batch
  → Email hiring manager summary

Auto-Reject (<60):
  → Move to "Rejected" in Notion
  → Wait 2 days (don't reject instantly)
  → Send polite rejection email
```

**AI Scoring Prompt:**

```
You are an expert recruiter. Score this candidate against the job requirements.

Job Requirements:
- Title: {{$json.jobTitle}}
- Required skills: {{$json.requiredSkills}}
- Required experience: {{$json.minYears}} years minimum
- Nice-to-have: {{$json.niceToHave}}
- Location requirement: {{$json.location}}

Candidate Profile:
{{$json.candidateProfile}}

Score the candidate 0-100 based on:
- Skills match (40 points): How well do their skills match requirements?
- Experience (30 points): Do they have enough relevant experience?
- Education (15 points): Is their education relevant?
- Culture fit signals (15 points): Career trajectory, communication quality

Return JSON:
{
  "score": 85,
  "skills_score": 35,
  "experience_score": 25,
  "education_score": 12,
  "culture_score": 13,
  "strengths": ["Strong Python background", "Relevant domain experience"],
  "concerns": ["No cloud certification", "Short tenure at last role"],
  "recommendation": "FAST_TRACK | REVIEW | REJECT",
  "reasoning": "One paragraph explanation"
}
```

### Workflow 3: Interview Scheduling

```
Trigger: Candidate moved to "Interview" stage in Notion
    │
    ▼
┌──────────────────┐
│ Get Interviewer   │─── Notion: lookup assigned interviewer
│ + Candidate Info  │    for this position
└────────┬─────────┘
         │
         ▼
┌──────────────────┐
│ Send Calendly    │─── SendGrid: email with personalized
│ Invite           │    Calendly scheduling link
│                  │    Include: job title, interviewer name,
│                  │    what to prepare
└────────┬─────────┘
         │
         ▼
┌──────────────────┐
│ Wait for         │─── Calendly webhook: meeting scheduled
│ Scheduling       │    OR timeout after 5 days
└──┬───────┬───────┘
   │       │
 Booked  Timeout
   │       │
   ▼       ▼
Update   Follow-up
Notion   reminder
         email
```

### Workflow 4: Post-Interview Evaluation

```
Trigger: Calendly event completed (meeting ended)
    │
    ▼
┌──────────────────┐
│ Send Eval Form   │─── Typeform: send evaluation form to
│ to Interviewer   │    interviewer with candidate context
└────────┬─────────┘
         │
         ▼
┌──────────────────┐
│ Wait for         │─── Typeform webhook: form submitted
│ Response         │    Timeout: 2 days → reminder email
└────────┬─────────┘
         │
         ▼
┌──────────────────┐
│ Aggregate        │─── If multiple interviews: average scores
│ Scores           │    Compile feedback into summary
└────────┬─────────┘
         │
         ▼
┌──────────────────┐
│ Decision         │─── IF avg_score >= 4/5:
│ Router           │      → Move to "Offer" in Notion
│                  │      → Alert hiring manager
│                  │    ELSE:
│                  │      → Move to "Rejected"
│                  │      → Queue rejection email (2-day delay)
└──────────────────┘
```

### Workflow 5: Offer Generation & Tracking

```
Trigger: Candidate moved to "Offer" stage
    │
    ▼
┌──────────────────┐
│ Get Offer        │─── Notion: salary range, start date,
│ Parameters       │    benefits package for this role
└────────┬─────────┘
         │
         ▼
┌──────────────────┐
│ AI Draft Offer   │─── OpenAI: generate personalized offer
│ Letter           │    letter using company template
└────────┬─────────┘
         │
         ▼
┌──────────────────┐
│ Human Review     │─── Slack: send draft to hiring manager
│ (Slack approval) │    with Approve/Edit/Reject buttons
└──┬───────┬───────┘
   │       │
 Approve  Edit
   │       │
   ▼       ▼
Send     Return to
offer    manager for
email    manual editing
   │
   ▼
┌──────────────────┐
│ Track Response   │─── Wait for candidate reply
│                  │    Follow up at day 3 and day 5
│                  │    Timeout at day 7 → alert
└──────────────────┘
```

### Workflow 6: Onboarding Automation

```
Trigger: Candidate accepts offer (manual status change in Notion)
    │
    ▼
┌──────────────────┐
│ Create Onboard   │─── Notion: create onboarding checklist
│ Checklist        │    from template (IT setup, paperwork,
│                  │    training schedule, buddy assignment)
└────────┬─────────┘
         │
         ▼
┌──────────────────┐
│ Notify Teams     │─── IT: provision accounts request
│                  │    HR: paperwork package
│                  │    Manager: prep first-week plan
│                  │    Buddy: introduction email
└────────┬─────────┘
         │
         ▼
┌──────────────────┐
│ Welcome Package  │─── SendGrid: welcome email with:
│ Email            │    start date, office info, dress code,
│                  │    first-day schedule, contact info
└────────┬─────────┘
         │
         ▼
┌──────────────────┐
│ Day-1 Reminders  │─── Wait until start date - 1 day
│ (scheduled)      │    Remind: manager, buddy, IT
└──────────────────┘
```

## Data Model (Notion Databases)

### Candidates Database
| Property | Type | Description |
|----------|------|-------------|
| Name | Title | Candidate full name |
| Email | Email | Contact email |
| Phone | Phone | Contact phone |
| Position | Relation | Links to Jobs database |
| Status | Select | New → Review → Interview → Offer → Hired / Rejected |
| AI Score | Number | 0-100 screening score |
| AI Notes | Rich text | AI reasoning and highlights |
| Resume | File | Original resume file |
| Applied Date | Date | Application timestamp |
| Source | Select | Typeform / Email / LinkedIn / Referral |
| Client | Relation | Which hiring company |

### Jobs Database
| Property | Type | Description |
|----------|------|-------------|
| Title | Title | Job title |
| Client | Relation | Hiring company |
| Requirements | Rich text | Skills, experience, education |
| Salary Range | Text | Min-max range |
| Status | Select | Open / Paused / Filled / Cancelled |
| Hiring Manager | Person | Assigned reviewer |
| Posted To | Multi-select | Indeed, LinkedIn, etc. |

## Testing Strategy

1. **Resume parsing accuracy** — Test with 50 diverse resumes (different formats, industries, experience levels). Verify extraction completeness > 90%.
2. **Scoring consistency** — Submit same candidate to same job 5 times. Score variance should be < 5 points.
3. **Email deliverability** — Send test emails through SendGrid. Verify they don't hit spam filters.
4. **End-to-end flow** — Submit a test application through Typeform. Verify it flows through all stages to onboarding.
5. **Timeout handling** — Verify follow-up emails fire when candidates don't respond to scheduling.
6. **GDPR compliance** — Submit a deletion request and verify all candidate data is purged.

## Deployment

Use Docker Compose with n8n + PostgreSQL. Key configuration:

```bash
# Critical environment variables
WEBHOOK_URL=https://recruit.youragency.com/
N8N_ENCRYPTION_KEY=<generated-key>  # Back this up!
EXECUTIONS_DATA_PRUNE=true
EXECUTIONS_DATA_MAX_AGE=720  # 30 days retention
```

Set up separate n8n instances per client if data isolation is required, or use tags and filters within a single instance for smaller operations.

## GDPR Compliance Workflow

```
Trigger: Email to privacy@youragency.com with subject "Data Request"
    │
    ▼
┌──────────────────┐
│ AI Parse         │─── Determine: deletion request vs. access request
│ Request Type     │    Extract: candidate name/email
└──┬───────┬───────┘
   │       │
 Delete   Access
   │       │
   ▼       ▼
 Delete   Export all
 from:    data as JSON
 Notion,  and email to
 Sheets,  requester
 SendGrid
 contacts
```

## Common Issues

1. **Resume format diversity** — PDFs with images/tables don't extract well. Use OCR fallback for image-based resumes.
2. **AI scoring bias** — Regularly audit scores across demographics. Include bias mitigation in the scoring prompt.
3. **Calendly timezone mismatches** — Always pass timezone explicitly in scheduling links.
4. **Email threading** — Use consistent subject lines and In-Reply-To headers so candidate conversations stay threaded.
5. **Notion API rate limits** — 3 requests/second. Batch updates and add delays.

## Extensions

- Add LinkedIn profile enrichment (scrape public profile data)
- Build a talent pool: rejected candidates for role A might fit role B
- Add video interview integration (record and transcribe with AI)
- Create a client portal showing pipeline status in real-time
- Add compensation benchmarking using salary API data

## Further Reading

- [Notion API Documentation](https://developers.notion.com/)
- [Calendly API](https://developer.calendly.com/)
- [SendGrid Dynamic Templates](https://docs.sendgrid.com/ui/sending-email/how-to-send-an-email-with-dynamic-templates)
- [GDPR for Recruitment](https://ico.org.uk/for-organisations/uk-gdpr-guidance-and-resources/)

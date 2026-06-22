# Lead Capture Workflow

## Overview

This project automates the complete lead capture pipeline: a form submission triggers data enrichment, the enriched lead is stored in Google Sheets as your lightweight CRM, and a personalized welcome email is sent via SendGrid. The result is a zero-touch process from the moment someone fills out your form to the moment they receive a professional onboarding email.

This is a foundational workflow that you will extend in later projects. The patterns here — webhook intake, data enrichment, spreadsheet storage, transactional email — appear in almost every business automation.

**Estimated build time:** 2–3 hours  
**Difficulty:** Beginner  
**Tools:** n8n, Typeform (or any form with webhook), Google Sheets, SendGrid

---

## Requirements

### Accounts and Credentials
- Typeform account (or use n8n's Webhook node to receive from any form tool)
- Google account with a Sheets spreadsheet prepared
- SendGrid account with a verified sender domain/email
- n8n instance (self-hosted or n8n Cloud)

### Optional for Enrichment
- Clearbit API key (free tier: 2,500 lookups/month) for company/contact enrichment
- Hunter.io API key (free tier: 25 lookups/month) for email verification

### Data Privacy Note
Store only data the user explicitly provided. If you add enrichment from third-party sources, ensure your privacy policy covers this and obtain consent via the form.

---

## Architecture Diagram

```
┌──────────────────────────────────────────────────────────────────────┐
│                         Form Submission                              │
│                                                                      │
│    ┌─────────────┐     ┌──────────────┐     ┌──────────────────┐    │
│    │  Typeform   │     │ Custom Form  │     │  Landing Page    │    │
│    │   Form      │     │  (HTML)      │     │  (Webflow etc.)  │    │
│    └──────┬──────┘     └──────┬───────┘     └────────┬─────────┘    │
│           │                  │                       │              │
│           └──────────────────┴───────────────────────┘              │
│                              │ Webhook POST                          │
└──────────────────────────────┼───────────────────────────────────────┘
                               │
                               ▼
┌──────────────────────────────────────────────────────────────────────┐
│                        n8n Processing Pipeline                       │
│                                                                      │
│  ┌───────────────┐   ┌─────────────────┐   ┌──────────────────────┐ │
│  │ Webhook /     │──▶│  Normalize &    │──▶│  Enrich Lead Data   │ │
│  │ Typeform      │   │  Validate Input │   │  (Clearbit/Hunter)  │ │
│  │ Trigger       │   │                 │   │                      │ │
│  └───────────────┘   └─────────────────┘   └──────────┬───────────┘ │
│                                                        │             │
│  ┌──────────────────────────────────────────────────── │ ──────────┐ │
│  │                                                     ▼           │ │
│  │  ┌─────────────────────┐   ┌────────────────────────────────┐  │ │
│  │  │  Google Sheets:     │◀──│  Score & Categorize Lead       │  │ │
│  │  │  Append Row         │   │  (company size, role, source)  │  │ │
│  │  └─────────────────────┘   └────────────────────────────────┘  │ │
│  │                                        │                        │ │
│  │                                        ▼                        │ │
│  │  ┌──────────────────────────────────────────────────────────┐  │ │
│  │  │  SendGrid: Send Personalized Welcome Email               │  │ │
│  │  └──────────────────────────────────────────────────────────┘  │ │
│  │                                        │                        │ │
│  │                                        ▼                        │ │
│  │  ┌──────────────────────────────────────────────────────────┐  │ │
│  │  │  Conditional: High-Value Lead?                           │  │ │
│  │  │  YES → Notify Sales via Slack                            │  │ │
│  │  └──────────────────────────────────────────────────────────┘  │ │
│  └──────────────────────────────────────────────────────────────── ┘ │
└──────────────────────────────────────────────────────────────────────┘
```

---

## Workflow Diagram

```
[Typeform Trigger / Webhook: Form Submitted]
   │  Payload: name, email, company, role, message
   │
   ▼
[Function: Normalize & Validate]
   │  - Trim whitespace from all fields
   │  - Lowercase and validate email format
   │  - Extract first name from full name
   │  - Set default values for optional fields
   │  - Reject if email is missing or invalid
   │
   ▼
[IF: Valid Email?]
   ├── NO  → [Webhook Response: 400 Bad Request]
   │
   └── YES ↓
[HTTP Request: Clearbit Enrichment]
   │  GET https://person.clearbit.com/v2/combined/find?email=...
   │  Returns: company name, size, industry, LinkedIn URL
   │
   ▼
[Function: Merge Enrichment Data]
   │  - Merge original form data with Clearbit response
   │  - Handle 404 (person not found) gracefully
   │  - Set companySize, industry, linkedinUrl if available
   │
   ▼
[Function: Score Lead]
   │  - Points for company size, role seniority, message length
   │  - Assign tier: hot (80+), warm (50-79), cold (<50)
   │
   ▼
[Google Sheets: Append Row]
   │  Appends enriched lead to Leads spreadsheet
   │
   ▼
[SendGrid: Send Welcome Email]
   │  Uses dynamic template with first name personalization
   │
   ▼
[IF: Lead Score >= 80?]
   ├── YES → [Slack: Notify Sales Channel]
   └── NO  → [End]
```

---

## Step-by-Step Implementation

### Step 1: Prepare the Google Sheet

Create a Google Sheet named **Lead Capture — [Your Product Name]** with these column headers in row 1:

```
A: Timestamp
B: First Name
C: Last Name
D: Email
E: Company
F: Role
G: Company Size
H: Industry
I: LinkedIn URL
J: Message
K: Lead Score
L: Lead Tier
M: Source
N: Enriched
```

### Step 2: Create SendGrid Dynamic Template

1. In SendGrid, go to **Email API → Dynamic Templates → Create Template**.
2. Name it `Welcome Email — Lead Capture`.
3. Add a version with this HTML (simplified):

```html
<!DOCTYPE html>
<html>
<body style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px;">
  <h2>Hi {{firstName}},</h2>
  
  <p>Thanks for reaching out! We received your message and we're excited to connect.</p>
  
  {{#if isHighValue}}
  <p>Given your background at <strong>{{company}}</strong>, I'd love to schedule a call 
  to discuss how we can help. You can book time directly here: 
  <a href="{{calendarLink}}">Schedule a Call</a></p>
  {{else}}
  <p>In the meantime, here are a few resources to get you started:</p>
  <ul>
    <li><a href="{{docsUrl}}">Documentation</a></li>
    <li><a href="{{blogUrl}}">Blog</a></li>
  </ul>
  {{/if}}
  
  <p>We'll be in touch soon.</p>
  
  <p>Best,<br>{{senderName}}<br>{{senderTitle}}</p>
</body>
</html>
```

4. Copy the **Template ID** (looks like `d-xxxxxxxx`).

### Step 3: Set Up Credentials in n8n

1. **Google Sheets OAuth2:** Settings → Credentials → New → Google Sheets OAuth2 → Authorize.
2. **SendGrid API:** Settings → Credentials → New → SendGrid API → Paste API key.
3. **Clearbit API (optional):** Settings → Credentials → New → HTTP Header Auth → Name: `Authorization`, Value: `Bearer YOUR_CLEARBIT_KEY`.

### Step 4: Build the Workflow

Create a new workflow: `Lead Capture Pipeline`.

#### Node 1 — Typeform Trigger (or Webhook)

**Option A — Typeform:**
- Node type: Typeform Trigger
- Form ID: [copy from your Typeform URL]
- Events: New submission

**Option B — Generic Webhook (works with any form tool):**
- Node type: Webhook
- Method: POST
- Path: `lead-capture`
- Response: Last Node (to return confirmation to form)

For a plain HTML form, the form action would be:
```html
<form action="https://your-n8n.com/webhook/lead-capture" method="POST">
  <input name="name" type="text" required />
  <input name="email" type="email" required />
  <input name="company" type="text" />
  <input name="role" type="text" />
  <textarea name="message"></textarea>
  <button type="submit">Submit</button>
</form>
```

#### Node 2 — Function: Normalize & Validate

```javascript
const body = $input.item.json.body || $input.item.json;

// Typeform structures data differently — handle both
const answers = body.form_response?.answers || null;

let rawData = {};
if (answers) {
  // Parse Typeform answer format
  answers.forEach(answer => {
    const field = body.form_response.definition.fields.find(f => f.id === answer.field.id);
    const fieldTitle = field?.title?.toLowerCase().replace(/\s+/g, '_') || answer.field.id;
    rawData[fieldTitle] = answer.text || answer.email || answer.choice?.label || '';
  });
} else {
  // Plain POST body
  rawData = body;
}

// Normalize
const fullName = (rawData.name || rawData.full_name || '').trim();
const nameParts = fullName.split(' ');
const firstName = nameParts[0] || 'there';
const lastName = nameParts.slice(1).join(' ') || '';

const email = (rawData.email || '').toLowerCase().trim();
const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

if (!email || !emailRegex.test(email)) {
  throw new Error(`Invalid or missing email: "${email}"`);
}

return {
  json: {
    firstName,
    lastName,
    fullName,
    email,
    company: (rawData.company || rawData.company_name || '').trim(),
    role: (rawData.role || rawData.job_title || rawData.title || '').trim(),
    message: (rawData.message || rawData.how_can_we_help || '').trim(),
    source: rawData.utm_source || rawData.source || 'direct',
    submittedAt: new Date().toISOString(),
  }
};
```

#### Node 3 — HTTP Request: Clearbit Enrichment

- **URL:** `https://person.clearbit.com/v2/combined/find?email={{ $json.email }}`
- **Method:** GET
- **Authentication:** Header Auth (Clearbit credential)
- **Continue on Fail:** true (leads without Clearbit data should still proceed)
- **Response format:** JSON

#### Node 4 — Function: Merge Enrichment Data

```javascript
const lead = $('Normalize & Validate').first().json;
const enrichment = $input.item.json;

// Clearbit returns person and company objects
const person = enrichment.person || {};
const company = enrichment.company || {};

// Only use enrichment if Clearbit didn't return an error
const enrichmentAvailable = !enrichment.error && person.email;

return {
  json: {
    ...lead,
    // Override/fill company name if user left it blank
    company: lead.company || company.name || '',
    companySize: company.metrics?.employeesRange || company.employees || '',
    industry: company.category?.industry || '',
    linkedinUrl: person.linkedin?.handle
      ? `https://linkedin.com/in/${person.linkedin.handle}`
      : '',
    companyLinkedin: company.linkedin?.handle
      ? `https://linkedin.com/company/${company.linkedin.handle}`
      : '',
    companyDomain: company.domain || '',
    enriched: enrichmentAvailable,
  }
};
```

#### Node 5 — Function: Score Lead

```javascript
const lead = $input.item.json;
let score = 0;
const reasons = [];

// Company size scoring
const size = lead.companySize || '';
if (size.includes('1000+') || size.includes('10000+')) { score += 30; reasons.push('enterprise'); }
else if (size.includes('201') || size.includes('500')) { score += 20; reasons.push('mid-market'); }
else if (size.includes('11') || size.includes('50') || size.includes('200')) { score += 10; reasons.push('smb'); }

// Role/seniority scoring
const role = lead.role.toLowerCase();
if (['ceo', 'cto', 'coo', 'vp', 'chief', 'founder', 'owner'].some(t => role.includes(t))) {
  score += 25; reasons.push('executive');
} else if (['director', 'head of', 'manager', 'lead'].some(t => role.includes(t))) {
  score += 15; reasons.push('manager');
} else if (role) {
  score += 5; reasons.push('individual-contributor');
}

// Message engagement (wrote something = higher intent)
if (lead.message.length > 100) { score += 20; reasons.push('detailed-message'); }
else if (lead.message.length > 20) { score += 10; reasons.push('brief-message'); }

// Has company name
if (lead.company) { score += 10; reasons.push('has-company'); }

// Enrichment succeeded (email is valid business email)
if (lead.enriched) { score += 5; reasons.push('enriched'); }

const tier = score >= 80 ? 'hot' : score >= 50 ? 'warm' : 'cold';

return {
  json: {
    ...lead,
    leadScore: score,
    leadTier: tier,
    scoreReasons: reasons.join(', '),
  }
};
```

#### Node 6 — Google Sheets: Append Row

- **Node type:** Google Sheets
- **Operation:** Append Row
- **Spreadsheet:** Lead Capture spreadsheet
- **Sheet name:** Sheet1
- **Column mapping:**

| Column | Expression |
|---|---|
| Timestamp | `{{ $json.submittedAt }}` |
| First Name | `{{ $json.firstName }}` |
| Last Name | `{{ $json.lastName }}` |
| Email | `{{ $json.email }}` |
| Company | `{{ $json.company }}` |
| Role | `{{ $json.role }}` |
| Company Size | `{{ $json.companySize }}` |
| Industry | `{{ $json.industry }}` |
| LinkedIn URL | `{{ $json.linkedinUrl }}` |
| Message | `{{ $json.message }}` |
| Lead Score | `{{ $json.leadScore }}` |
| Lead Tier | `{{ $json.leadTier }}` |
| Source | `{{ $json.source }}` |
| Enriched | `{{ $json.enriched }}` |

#### Node 7 — SendGrid: Send Welcome Email

- **Node type:** SendGrid
- **Operation:** Send
- **From:** `hello@yourdomain.com`
- **To:** `{{ $json.email }}`
- **Subject:** `Welcome, {{ $json.firstName }}! Here's what happens next.`
- **Template ID:** `d-xxxxxxxx` (your SendGrid dynamic template ID)
- **Dynamic Template Data:**
```json
{
  "firstName": "{{ $json.firstName }}",
  "company": "{{ $json.company }}",
  "isHighValue": "{{ $json.leadTier === 'hot' }}",
  "calendarLink": "https://calendly.com/your-link",
  "docsUrl": "https://docs.yourproduct.com",
  "blogUrl": "https://blog.yourproduct.com",
  "senderName": "Alex Chen",
  "senderTitle": "Head of Growth"
}
```

#### Node 8 — IF: High-Value Lead?

- **Condition:** `{{ $json.leadScore }}` greater than or equal to `80`

#### Node 9 — Slack: Notify Sales (True branch)

```
🔥 *Hot Lead Captured!*

*Name:* {{ $json.firstName }} {{ $json.lastName }}
*Email:* {{ $json.email }}
*Company:* {{ $json.company }} ({{ $json.companySize }})
*Role:* {{ $json.role }}
*Score:* {{ $json.leadScore }} — {{ $json.scoreReasons }}
*Message:* {{ $json.message }}

<{{ $json.linkedinUrl }}|View LinkedIn> | <https://your-sheets-url|View in Sheets>
```

---

## Node Configuration Details

### Error Handling for Enrichment Failures

Clearbit returns a 404 when it can't find the email. Enable **"Continue on Fail"** on the HTTP Request node. In the merge function, the `!enrichment.error` check handles this gracefully — the lead is still captured, just without enrichment data.

### SendGrid Rate Limits

- Free plan: 100 emails/day
- Essentials plan: up to 50,000/month
- Avoid sending in tight loops — the Append Sheets → Send Email sequence is naturally throttled by workflow execution time.

### Deduplication

To avoid sending duplicate welcome emails when a user submits the form twice:

```javascript
// Before Sheets append, check if email exists
// Use Google Sheets: Lookup operation
// If found: skip email send, just update the row
// If not found: proceed with full flow
```

---

## Testing Strategy

### Manual Test via curl

```bash
curl -X POST https://your-n8n.com/webhook/lead-capture \
  -H "Content-Type: application/json" \
  -d '{
    "name": "Sarah Johnson",
    "email": "sarah@techcorp.com",
    "company": "TechCorp Inc",
    "role": "VP of Engineering",
    "message": "We are looking for an automation solution for our team of 50 engineers."
  }'
```

Expected results:
- Row appears in Google Sheet within 30 seconds
- Welcome email arrives in `sarah@techcorp.com` inbox
- Slack alert fires (score should be >= 80 for VP + company + detailed message)

### Test Each Intent Path

| Test Input | Expected Score | Expected Tier |
|---|---|---|
| No company, no role, no message | 0–5 | cold |
| Has company, employee role, brief message | 15–25 | cold |
| SMB company, manager role, message | 35–45 | cold/warm |
| Enterprise company, VP role, detailed message | 75–85 | hot |
| Executive title at any company | 40–65 | warm/hot |

### Validation Tests

- Submit with missing email → expect workflow to throw, no sheet row
- Submit with invalid email (no @) → expect throw
- Submit with very long message (5000 chars) → verify it saves to Sheet without truncation

---

## Deployment

### Setting Up Typeform Webhook (if using Typeform)

1. In Typeform, open your form → Connect → Webhooks.
2. Add endpoint: your n8n webhook URL.
3. Test it using the "Test Webhook" button in Typeform.
4. Typeform signs requests with `Typeform-Signature` header — add verification if needed.

### Google Sheets Access

Ensure the service account or OAuth token has **Editor** access to the spreadsheet. Test by appending a manual row via the n8n node panel before activating.

### Production Checklist

- [ ] Typeform/form webhook points to production n8n URL
- [ ] Google Sheets has correct headers in row 1
- [ ] SendGrid sender verified (check for domain authentication)
- [ ] SendGrid template ID correct in node
- [ ] Clearbit credential valid (test with a real business email)
- [ ] Slack channel exists and bot is invited
- [ ] Workflow is Active

---

## Common Issues

### Issue: Google Sheets Appends to Wrong Row

**Symptom:** Data appended to row 1, overwriting headers.

**Fix:** In the Sheets node, ensure Operation is **Append** not **Update**. Append always adds after the last row.

### Issue: SendGrid Email Goes to Spam

**Symptom:** Welcome email lands in spam.

**Fix:**
1. Verify your sending domain in SendGrid (SPF + DKIM records).
2. Use a recognizable From name and address.
3. Avoid subject lines with excessive punctuation or ALL CAPS.
4. Test with [mail-tester.com](https://www.mail-tester.com) before going live.

### Issue: Clearbit Returns 422 or 404

**Symptom:** Enrichment node fails for every lead.

**Fix:** 
- 422: Invalid email format — your validation node should catch this before enrichment.
- 404: Clearbit simply doesn't have data for this person — normal, handle with `Continue on Fail`.
- 401: Invalid API key — re-check credential.

### Issue: Lead Score Always 0

**Symptom:** All leads score 0 regardless of input.

**Fix:** The score function uses `.includes()` on the company size range string from Clearbit. If enrichment fails, `companySize` is empty. Add a fallback: score based purely on role and message when enrichment is unavailable.

---

## Extensions

### 1. Add UTM Tracking

Pass UTM parameters from your landing page URL through the form (as hidden fields) to track which marketing campaigns generate the best leads.

```javascript
// In form HTML
const params = new URLSearchParams(window.location.search);
document.querySelector('input[name="utm_source"]').value = params.get('utm_source') || '';
document.querySelector('input[name="utm_campaign"]').value = params.get('utm_campaign') || '';
```

### 2. Automated Follow-Up Sequence

After the welcome email, trigger a 3-email nurture sequence:
- Day 2: Case study email
- Day 5: Feature highlight
- Day 10: Soft ask for demo call

Use n8n's Wait node or a dedicated email marketing tool like Mailchimp.

### 3. Duplicate Detection

Before appending to Sheets, use the **Google Sheets: Lookup** operation to check if the email already exists. If found, update the existing row and skip the welcome email.

### 4. Segment by Industry

Add a Switch node after scoring that routes leads to different Slack channels or email sequences based on `industry` from Clearbit. Example: SaaS leads → #sales-saas, E-commerce leads → #sales-ecom.

### 5. Connect to a Real CRM

Replace or supplement the Google Sheet with a HubSpot, Salesforce, or Pipedrive node to create contacts directly in your CRM with the enriched data and lead score already populated.

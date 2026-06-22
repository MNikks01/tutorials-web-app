# Invoice Processing Automation

## Overview

This project automates the end-to-end accounts payable workflow: invoices arrive by email, OpenAI Vision extracts the structured data from the PDF or image attachment, business validation rules run against the extracted data, the invoice is logged in a Google Sheet that serves as your accounting ledger, and the original sender receives an automated confirmation. The workflow handles both clean digital invoices and photographed paper invoices.

This project is important for learning how to work with email attachments, call OpenAI's multimodal API with binary file data, implement validation with error routing, and structure a reliable data entry pipeline.

**Estimated build time:** 5–8 hours  
**Difficulty:** Intermediate  
**Tools:** n8n, Gmail, OpenAI (GPT-4o or GPT-4 Vision), Google Sheets

---

## Requirements

### Accounts and Credentials
- Gmail account dedicated to receiving invoices (e.g., `invoices@yourcompany.com`)
- OpenAI API key with access to `gpt-4o` or `gpt-4-vision-preview`
- Google Sheets with Editor access
- n8n instance

### Cost Estimate
- GPT-4o Vision: ~$0.01–0.05 per invoice depending on image/PDF size
- For 200 invoices/month: roughly $2–10/month in API costs

### Invoice Types Supported
- PDF invoices (single-page and multi-page)
- JPEG/PNG images of invoices
- Plain text email invoices (no attachment, data in body)

---

## Architecture Diagram

```
┌─────────────────────────────────────────────────────────────────────┐
│                     Email Intake                                    │
│                                                                     │
│    Vendors/Suppliers send invoices to invoices@yourcompany.com     │
│    Format: PDF attachment, image attachment, or text in body        │
└─────────────────────────────┬───────────────────────────────────────┘
                              │ Gmail Trigger
                              ▼
┌─────────────────────────────────────────────────────────────────────┐
│                     n8n Processing Pipeline                         │
│                                                                     │
│  ┌──────────────┐   ┌──────────────┐   ┌──────────────────────┐   │
│  │ Gmail Trigger │──▶│ Classify:    │──▶│ OpenAI Vision:       │   │
│  │ (New Email   │   │ Has PDF?     │   │ Extract Invoice Data │   │
│  │ w/ Attachment│   │ Has Image?   │   │ to Structured JSON   │   │
│  └──────────────┘   │ Text only?   │   └──────────┬───────────┘   │
│                     └──────────────┘              │               │
│                                                   ▼               │
│  ┌──────────────────────────────────────────────────────────────┐ │
│  │                    Validation Engine                         │ │
│  │   - Required fields present?                                 │ │
│  │   - Invoice number not duplicate?                            │ │
│  │   - Amount within approval limits?                           │ │
│  │   - Vendor on approved list?                                 │ │
│  └──────────────────────────────────────────────────────────────┘ │
│                              │                                     │
│              ┌───────────────┴───────────────┐                    │
│              ▼                               ▼                    │
│     [Valid Invoice]                  [Invalid Invoice]             │
│          │                                   │                    │
│          ▼                                   ▼                    │
│  ┌───────────────┐                  ┌────────────────────┐       │
│  │ Google Sheets │                  │ Route to Human     │       │
│  │ Log Invoice   │                  │ Review Queue       │       │
│  └───────────────┘                  └────────────────────┘       │
│          │                                   │                    │
│          ▼                                   ▼                    │
│  ┌───────────────┐                  ┌────────────────────┐       │
│  │ Gmail: Send  │                  │ Slack: Alert       │       │
│  │ Confirmation │                  │ Finance Team       │       │
│  └───────────────┘                  └────────────────────┘       │
└─────────────────────────────────────────────────────────────────────┘
```

---

## Workflow Diagram

```
[Gmail Trigger: New Email with "invoice" in subject OR label]
   │
   ▼
[Function: Extract Email Metadata]
   │  - Sender email, sender name, email subject
   │  - Check for attachments (name, mime type, size)
   │  - Get email body text
   │
   ▼
[Switch: Determine Invoice Format]
   ├── Has PDF attachment   → [Gmail: Download Attachment as base64]
   ├── Has image attachment → [Gmail: Download Attachment as base64]
   └── No attachment        → [Extract from email body text]
        │
        ▼
[OpenAI: Extract Invoice Data]
   │  Input: base64 image/PDF or text
   │  Output: Structured JSON with all invoice fields
   │
   ▼
[Function: Parse & Standardize Extracted Data]
   │  - Parse amounts to numbers
   │  - Standardize date format (YYYY-MM-DD)
   │  - Generate internal invoice reference
   │
   ▼
[Function: Validate Invoice]
   │  - All required fields present?
   │  - Amount > 0?
   │  - Date is recent (within 90 days)?
   │  - Duplicate check against Sheets
   │
   ▼
[IF: All Validations Pass?]
   │
   ├── PASS ↓
   │   [Google Sheets: Append Invoice Row]
   │   │
   │   ▼
   │   [IF: Amount > Approval Threshold?]
   │   ├── YES → [Slack: Alert Manager for Approval]
   │   └── NO  → [Set status: auto-approved]
   │               │
   │               ▼
   │           [Gmail: Send Confirmation to Vendor]
   │
   └── FAIL ↓
       [Function: Build Error Summary]
       │
       ▼
       [Slack: Alert Finance Team with Errors]
       │
       ▼
       [Gmail: Reply with Error Details to Sender]
```

---

## Step-by-Step Implementation

### Step 1: Prepare the Google Sheet

Create a spreadsheet named **Invoice Ledger** with these columns:

```
A: Internal Ref    (e.g., INV-2024-001)
B: Received Date
C: Invoice Number  (from vendor)
D: Invoice Date
E: Due Date
F: Vendor Name
G: Vendor Email
H: Description
I: Subtotal
J: Tax Amount
K: Tax Rate
L: Total Amount
M: Currency
N: Payment Terms
O: Status          (pending / approved / rejected / paid)
P: Approved By
Q: Notes
R: Source Email ID (for deduplication)
```

### Step 2: Configure Gmail Filter (Optional but Recommended)

In Gmail, create a filter:
- From: *(any)*
- Subject contains: `invoice`
- Actions: Apply label `Invoices/Pending`, Skip inbox

This gives you a clean queue that n8n monitors.

### Step 3: Build the Workflow

#### Node 1 — Gmail Trigger

- **Node type:** Gmail Trigger
- **Event:** New Email
- **Filter Label:** `Invoices/Pending`
- **Download Attachments:** true
- **Output binary data:** true

The Gmail trigger outputs:
```javascript
{
  id: "msg_id",
  threadId: "thread_id",
  subject: "Invoice #1234 - October Services",
  from: "billing@vendor.com",
  text: "...",
  html: "...",
  attachments: [
    {
      filename: "invoice-1234.pdf",
      mimeType: "application/pdf",
      size: 142000,
      data: "base64encodeddata..."
    }
  ]
}
```

#### Node 2 — Function: Extract Email Metadata

```javascript
const email = $input.item.json;
const attachments = email.attachments || [];

const pdfAttachment = attachments.find(a => a.mimeType === 'application/pdf');
const imageAttachment = attachments.find(a => 
  a.mimeType?.startsWith('image/') && 
  ['image/jpeg', 'image/png', 'image/gif', 'image/webp'].includes(a.mimeType)
);

let invoiceFormat;
let attachmentData = null;
let attachmentMimeType = null;

if (pdfAttachment) {
  invoiceFormat = 'pdf';
  attachmentData = pdfAttachment.data;
  attachmentMimeType = 'application/pdf';
} else if (imageAttachment) {
  invoiceFormat = 'image';
  attachmentData = imageAttachment.data;
  attachmentMimeType = imageAttachment.mimeType;
} else {
  invoiceFormat = 'text';
}

// Parse sender
const fromMatch = email.from.match(/^([^<]*)<([^>]+)>/) || [null, email.from, email.from];
const senderName = (fromMatch[1] || '').trim();
const senderEmail = (fromMatch[2] || email.from).trim();

return {
  json: {
    emailId: email.id,
    threadId: email.threadId,
    subject: email.subject,
    senderName,
    senderEmail,
    emailBody: email.text || '',
    invoiceFormat,
    attachmentData,
    attachmentMimeType,
    receivedDate: new Date().toISOString().split('T')[0],
  }
};
```

#### Node 3 — OpenAI: Extract Invoice Data

- **Node type:** HTTP Request (direct API call for full control)
- **URL:** `https://api.openai.com/v1/chat/completions`
- **Method:** POST
- **Headers:** `Authorization: Bearer {{ $env.OPENAI_API_KEY }}`

**Request body (built in a Function node before this HTTP request):**

```javascript
const item = $input.item.json;

let contentParts = [];

// System instruction
const systemMessage = {
  role: "system",
  content: `You are an invoice data extraction assistant. Extract all invoice fields and return a single valid JSON object. 
  Be precise with numbers — do not include currency symbols in numeric fields.
  If a field is not present, use null.`
};

// Build user message
let userContent = [];
userContent.push({
  type: "text",
  text: `Extract all data from this invoice and return this exact JSON structure:
{
  "invoice_number": "string or null",
  "invoice_date": "YYYY-MM-DD or null",
  "due_date": "YYYY-MM-DD or null",
  "vendor_name": "string or null",
  "vendor_address": "string or null",
  "vendor_email": "string or null",
  "bill_to_name": "string or null",
  "bill_to_address": "string or null",
  "line_items": [
    {"description": "string", "quantity": number, "unit_price": number, "amount": number}
  ],
  "subtotal": number or null,
  "tax_rate": number or null,
  "tax_amount": number or null,
  "total_amount": number or null,
  "currency": "USD/EUR/GBP/etc or null",
  "payment_terms": "string or null",
  "notes": "string or null"
}`
});

if (item.invoiceFormat === 'text') {
  userContent.push({
    type: "text",
    text: `\n\nInvoice text:\n${item.emailBody}`
  });
} else {
  // Image or PDF — use vision
  const mediaType = item.invoiceFormat === 'pdf' 
    ? 'image/jpeg'  // GPT-4V can't process PDF directly — convert first (see note)
    : item.attachmentMimeType;
  
  userContent.push({
    type: "image_url",
    image_url: {
      url: `data:${item.attachmentMimeType};base64,${item.attachmentData}`,
      detail: "high"
    }
  });
}

const requestBody = {
  model: "gpt-4o",
  messages: [systemMessage, { role: "user", content: userContent }],
  max_tokens: 1500,
  temperature: 0,
  response_format: { type: "json_object" }
};

return { json: { ...item, openaiRequest: requestBody } };
```

> **Note on PDFs:** OpenAI Vision does not accept raw PDF binary. You have two options:
> 1. Use a PDF-to-image conversion service (pdf2pic npm package in a custom n8n node, or a microservice).
> 2. Use the `pdf-parse` library to extract text from digital PDFs, then send text to OpenAI.
> For photographed/scanned invoices, JPEG/PNG work directly with Vision.

#### Node 4 — Function: Parse Extracted Data

```javascript
const item = $input.item.json;
const rawResponse = item.choices?.[0]?.message?.content || '{}';

let extracted;
try {
  extracted = JSON.parse(rawResponse);
} catch (e) {
  throw new Error(`OpenAI returned non-JSON: ${rawResponse.substring(0, 200)}`);
}

// Standardize dates
function parseDate(dateStr) {
  if (!dateStr) return null;
  const d = new Date(dateStr);
  if (isNaN(d.getTime())) return dateStr; // Return as-is if unparseable
  return d.toISOString().split('T')[0];
}

// Generate internal reference
const now = new Date();
const year = now.getFullYear();
const month = String(now.getMonth() + 1).padStart(2, '0');
const random = Math.floor(Math.random() * 9000) + 1000;
const internalRef = `INV-${year}${month}-${random}`;

return {
  json: {
    ...item,
    extracted,
    internalRef,
    invoiceNumber: extracted.invoice_number || null,
    invoiceDate: parseDate(extracted.invoice_date),
    dueDate: parseDate(extracted.due_date),
    vendorName: extracted.vendor_name || item.senderName || 'Unknown Vendor',
    vendorEmail: extracted.vendor_email || item.senderEmail,
    description: extracted.line_items?.map(li => li.description).join('; ') || '',
    subtotal: parseFloat(extracted.subtotal) || 0,
    taxAmount: parseFloat(extracted.tax_amount) || 0,
    taxRate: parseFloat(extracted.tax_rate) || 0,
    totalAmount: parseFloat(extracted.total_amount) || 0,
    currency: extracted.currency || 'USD',
    paymentTerms: extracted.payment_terms || 'Net 30',
  }
};
```

#### Node 5 — Google Sheets: Lookup Duplicate

Before appending, check if `invoiceNumber` already exists:

- **Operation:** Lookup Row
- **Search column:** C (Invoice Number)
- **Search value:** `{{ $json.invoiceNumber }}`

If found, the `isDuplicate` flag is set to true.

#### Node 6 — Function: Validate Invoice

```javascript
const item = $input.item.json;
const errors = [];
const warnings = [];

// Required field checks
if (!item.invoiceNumber) errors.push('Missing invoice number');
if (!item.invoiceDate) errors.push('Missing invoice date');
if (!item.vendorName) errors.push('Missing vendor name');
if (!item.totalAmount || item.totalAmount <= 0) errors.push('Invalid or zero total amount');

// Duplicate check
if (item.isDuplicate) errors.push(`Duplicate invoice number: ${item.invoiceNumber}`);

// Date range check
if (item.invoiceDate) {
  const invoiceDate = new Date(item.invoiceDate);
  const daysDiff = (Date.now() - invoiceDate.getTime()) / (1000 * 60 * 60 * 24);
  if (daysDiff > 90) warnings.push('Invoice date is more than 90 days old');
  if (daysDiff < -30) errors.push('Invoice date is more than 30 days in the future');
}

// Amount sanity check
const SINGLE_INVOICE_LIMIT = parseFloat(process.env.INVOICE_APPROVAL_LIMIT || '10000');
const requiresApproval = item.totalAmount > SINGLE_INVOICE_LIMIT;

// Math check
if (item.subtotal && item.totalAmount) {
  const expectedTotal = item.subtotal + item.taxAmount;
  const variance = Math.abs(expectedTotal - item.totalAmount);
  if (variance > 0.10 && variance / item.totalAmount > 0.01) {
    warnings.push(`Math check: subtotal (${item.subtotal}) + tax (${item.taxAmount}) ≠ total (${item.totalAmount})`);
  }
}

return {
  json: {
    ...item,
    validationErrors: errors,
    validationWarnings: warnings,
    isValid: errors.length === 0,
    requiresApproval,
  }
};
```

#### Node 7 — Google Sheets: Append Row (Valid Path)

Map all fields to the sheet columns defined in Step 1.

#### Node 8 — Gmail: Send Confirmation

```
Subject: Invoice Received — {{ $json.internalRef }}

Hi {{ $json.vendorName }},

Thank you for sending your invoice. Here are the details we recorded:

  Invoice Number: {{ $json.invoiceNumber }}
  Invoice Date:   {{ $json.invoiceDate }}
  Amount:         {{ $json.currency }} {{ $json.totalAmount }}
  Payment Terms:  {{ $json.paymentTerms }}
  Our Reference:  {{ $json.internalRef }}

{{ $json.requiresApproval ? 
  'This invoice requires manager approval before payment is processed. You will receive a follow-up email within 2 business days.' : 
  'This invoice has been logged and will be processed on the next payment run.' }}

If any details are incorrect, please reply to this email.

Accounts Payable Team
```

---

## Node Configuration Details

### Handling Multi-Page PDFs

For multi-page PDFs, you have two architecture options:

**Option 1 — Text extraction (recommended for digital PDFs):**
```bash
# In a serverless function or n8n custom node
npm install pdf-parse
```
```javascript
const pdfParse = require('pdf-parse');
const buffer = Buffer.from(base64Data, 'base64');
const data = await pdfParse(buffer);
return data.text; // Full text of all pages
```

**Option 2 — Convert to image:**
Use a microservice (e.g., AWS Lambda with `ghostscript`) to convert PDF pages to high-resolution JPEG before sending to OpenAI Vision.

### OpenAI Token Usage

A typical invoice image with `detail: "high"` uses:
- Image tokens: ~800–1000 tokens for letter-size
- Response tokens: ~300–500 tokens
- Total cost: ~$0.02–0.05 per invoice with GPT-4o

Set `detail: "low"` for simple invoices to reduce cost to ~$0.005.

---

## Testing Strategy

### Test Dataset

Create a set of test invoice files:

| Test Case | File | Expected Behavior |
|---|---|---|
| Clean digital invoice | invoice-clean.pdf | Extract all fields, auto-approve |
| Handwritten/scanned | invoice-scan.jpg | Extract key fields, may have warnings |
| Missing invoice number | invoice-no-num.pdf | Validation error, route to review |
| Large amount | invoice-high-value.pdf | Requires manager approval |
| Duplicate | (same invoice twice) | Rejected as duplicate |
| Non-English | invoice-german.pdf | Fields extracted, language normalized |

### Validation Test Matrix

Run these scenarios before go-live:

1. Send email with PDF attachment → verify Sheets row, confirmation email
2. Send email with body text invoice → verify text extraction path
3. Send duplicate invoice → verify rejection email, no duplicate Sheet row
4. Send invoice > $10,000 → verify Slack alert to manager
5. Send blank email → verify error handling, no crash

---

## Deployment

### Dedicated Gmail Account

Create a separate Gmail account for invoices (`invoices@yourcompany.com`). This isolates invoice processing from your main inbox and makes the Gmail trigger filter more precise.

### Approval Workflow

For invoices requiring approval, extend the workflow:

1. Post Slack message to manager with invoice details and two buttons: ✅ Approve | ❌ Reject.
2. Set up a second n8n webhook that receives Slack interactive component callbacks.
3. On approval: update Sheets status to "approved", send payment confirmation to vendor.
4. On rejection: update status to "rejected", send explanation to vendor.

### Production Checklist

- [ ] Dedicated Gmail account created and authorized in n8n
- [ ] Gmail filter applies `Invoices/Pending` label to incoming invoice emails
- [ ] Google Sheet headers match mapping exactly
- [ ] INVOICE_APPROVAL_LIMIT environment variable set
- [ ] Duplicate detection lookup working (test with known invoice number)
- [ ] OpenAI API key has sufficient quota
- [ ] Confirmation email template reviewed with finance team
- [ ] Error routing sends to finance team Slack channel

---

## Common Issues

### Issue: OpenAI Returns Null for All Fields

**Symptom:** Extracted data object has all null values.

**Causes:**
1. PDF was sent as raw binary, not converted — Vision needs images, not PDFs.
2. Image quality too low — request `detail: "high"` and ensure image is at least 300 DPI.
3. Invoice is in a format OpenAI doesn't recognize — test with a screenshot of the invoice.

**Fix:** Add a fallback path: if all critical fields are null, send to human review queue instead of throwing.

### Issue: Amounts Extracted as Strings with Currency Symbol

**Symptom:** `totalAmount` is `"$1,234.56"` instead of `1234.56`.

**Fix:** Add normalization in the parse function:
```javascript
function parseAmount(val) {
  if (typeof val === 'number') return val;
  if (!val) return 0;
  return parseFloat(String(val).replace(/[^0-9.-]/g, '')) || 0;
}
```

### Issue: Duplicate Invoices Slipping Through

**Symptom:** Same invoice number appears twice in the sheet.

**Fix:** The Google Sheets lookup uses string matching. Ensure invoice numbers are trimmed of whitespace and normalized to uppercase in both the incoming data and the lookup comparison. Add a secondary check using the email sender + invoice date + amount combination.

### Issue: Confirmation Emails Going to Spam

**Fix:** Set up Gmail SMTP authentication properly. Consider using SendGrid for outbound confirmation emails instead of Gmail's send feature, as transactional email services have better deliverability.

---

## Extensions

### 1. QuickBooks or Xero Integration

After logging to Sheets, create a bill in QuickBooks Online via their API:
```
POST /v3/company/{companyId}/bill
```
This eliminates the manual step of re-entering invoices into your accounting software.

### 2. OCR Confidence Scoring

Ask OpenAI to also return a `confidence` score per field (0–1). For fields with confidence < 0.7, flag for human review rather than auto-processing. This prevents high-cost errors while still automating 80% of invoices.

### 3. Vendor Master Validation

Maintain a separate "Approved Vendors" sheet. Before processing, look up the sender's email domain against this list. Unknown vendors get flagged for manual vendor setup before invoice processing.

### 4. Payment Scheduling

Integrate with your bank's API (Plaid, Stripe, or direct ACH API) to:
- Schedule payment for the due date
- Mark invoice as "payment scheduled" in the Sheet
- Send payment confirmation to vendor automatically

### 5. Expense Analytics Dashboard

Build a Google Sheets dashboard (or connect to Looker Studio) showing:
- Monthly spend by vendor
- Outstanding payables aging report
- Invoice processing time (received → approved → paid)
- Anomaly detection for unusual invoice amounts

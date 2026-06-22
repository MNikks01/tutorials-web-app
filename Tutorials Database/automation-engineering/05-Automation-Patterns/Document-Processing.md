# Document Processing

## Concept Explanation

Document processing automation covers the creation, parsing, transformation, and management of documents — PDFs, Word documents, spreadsheets, and scanned images — using code and workflow tools rather than manual human effort.

Documents are everywhere in business: invoices, contracts, proposals, reports, certificates, forms, and receipts. Every time a human reads a document to extract data, fills out a form, generates a report, or copies data from a PDF into a spreadsheet, that work can be automated.

**Core capabilities:**

- **PDF Generation**: Programmatically creating PDFs from HTML templates, data, or combining existing PDFs (invoices, proposals, contracts, reports)
- **Document Parsing**: Extracting structured data from PDFs and Word documents (invoice amount, contract dates, form field values)
- **OCR (Optical Character Recognition)**: Converting scanned images and image-based PDFs into machine-readable text
- **Template Filling**: Taking a document template and filling in data-driven placeholders (mail merge, certificate generation)
- **Digital Signatures**: Sending documents for e-signature via DocuSign, Adobe Sign, or HelloSign and tracking completion
- **Document Transformation**: Converting between formats, merging documents, splitting pages, watermarking

---

## Internal Working

```
PDF GENERATION PIPELINE:
  Data source (DB, API) → Template (HTML/Handlebars) → HTML renderer
  → Headless browser (Puppeteer) or PDF library → PDF file
  → Store (S3/MongoDB GridFS) → Email attachment or download link

DOCUMENT PARSING PIPELINE:
  PDF file → PDF parser (pdf-parse, PyMuPDF)
  → Text extraction → Pattern matching (regex, NLP)
  → Structured data (JSON) → Destination system

OCR PIPELINE:
  Scanned image/PDF → OCR service (AWS Textract, Google Vision, Tesseract)
  → Raw text blocks with coordinates → Text parser
  → Structured data extraction → Validation → Storage

DIGITAL SIGNATURE PIPELINE:
  Document ready → DocuSign API: create envelope with signers
  → Email to signers → Signer completes → Webhook: completion event
  → Download signed PDF → Store + notify → Update records
```

---

## Visual Diagram

### Architecture Diagram

```
┌────────────────────────────────────────────────────────────────────┐
│                   DOCUMENT PROCESSING ARCHITECTURE                  │
└────────────────────────────────────────────────────────────────────┘

 INPUT SOURCES                 PROCESSING ENGINE          OUTPUTS
 ┌──────────────┐             ┌──────────────────────┐   ┌──────────┐
 │  Database    │──template──►│  PDF GENERATOR        │──►│  S3      │
 │  (order      │             │  (Puppeteer/PDFKit)   │   │  Storage │
 │   data)      │             └──────────────────────┘   └──────────┘
 └──────────────┘                                         ┌──────────┐
 ┌──────────────┐             ┌──────────────────────┐   │  Email   │
 │  Scanned PDF │────────────►│  OCR ENGINE           │──►│ Attach.  │
 │  (invoice,   │             │  (AWS Textract)       │   └──────────┘
 │   receipt)   │             └──────────────────────┘   ┌──────────┐
 └──────────────┘                       │                 │  MongoDB │
 ┌──────────────┐             ┌─────────▼────────────┐   │  (parsed │
 │  Digital     │◄────────────│  DOCUMENT PARSER      │──►│   data)  │
 │  PDF         │             │  (pdf-parse/regex)    │   └──────────┘
 └──────────────┘             └──────────────────────┘   ┌──────────┐
 ┌──────────────┐             ┌──────────────────────┐   │ DocuSign │
 │  Template    │────────────►│  TEMPLATE FILLER      │──►│  (e-sign)│
 │  (Word/HTML) │             │  (docxtemplater)      │   └──────────┘
 └──────────────┘             └──────────────────────┘
```

### Invoice Processing Workflow (OCR Path)

```
Scanned invoice arrives (email attachment or S3 upload)
    │
    ▼
[Detect document type]
  → Is it an invoice? Contract? Receipt?
  → Use filename, source, or first-pass OCR to classify
    │
    ▼
[Send to OCR engine (AWS Textract)]
  → Returns text blocks + key-value pairs + tables
    │
    ▼
[Parse extracted data]
  → Vendor name
  → Invoice number
  → Invoice date
  → Due date
  → Line items (description, quantity, unit price, total)
  → Total amount
  → Tax amount
    │
    ▼
[Validate extracted data]
  → Required fields present?
  → Total = sum of line items? (math check)
  → Vendor exists in our system?
  → Duplicate invoice number?
    │
  ┌─┴──────────────────┐
Valid                 Invalid
  │                     │
  ▼                     ▼
[Create bill in      [Send to manual
 QuickBooks /         review queue]
 Xero]               [Alert AP team]
  │
  ▼
[Match to PO if exists]
  → 2-way match: invoice = PO
  → 3-way match: invoice = PO = goods receipt
    │
  ┌─┴──────────────┐
Matched           Mismatch
  │                 │
Auto-approve     Hold for review
  │
  ▼
[Schedule payment based on due date]
[Log to accounts payable system]
```

---

## Real World Example

**Automated Invoice PDF Generation**

A SaaS company generates invoices for each subscription payment:

When Stripe processes a payment:
1. Stripe webhook fires → n8n receives payment data
2. n8n queries MongoDB for customer billing details
3. Puppeteer renders an HTML invoice template filled with customer name, address, items, amounts, invoice number
4. PDF is generated from the rendered HTML
5. PDF is saved to S3 with key `invoices/{customer_id}/{invoice_number}.pdf`
6. Email sent to customer with PDF attached (via Postmark)
7. Invoice record created in MongoDB with S3 URL for future download

The HTML template uses Handlebars syntax. The final PDF is pixel-perfect — matches the company brand with logo, colors, and correct formatting. Takes about 2-3 seconds end to end.

---

## Business Example

**Contract Processing for a Law Firm**

```
INBOUND CONTRACTS (parsing use case):

Clients email contracts for review as PDF attachments.

Automation:
  → Email arrives in contracts@lawfirm.com
  → n8n email trigger receives attachment
  → PDF sent to AWS Textract for text extraction
  → Parser extracts:
      - Contract parties (Party A, Party B)
      - Effective date
      - Termination clause date
      - Payment terms
      - Key obligations (paragraph matching)
  → Extracted data stored in case management MongoDB
  → New case file created with client name, contract date
  → Assigned attorney notified in Slack
  → Calendar reminder created for key dates (expiry, review)

Value: Attorneys no longer manually read and re-type contract metadata.
Key dates automatically appear in their calendar.

OUTBOUND CONTRACTS (generation use case):

Attorney fills in engagement letter template via internal form.

Automation:
  → Form submitted with: client name, services, fee, start date, attorney
  → docxtemplater fills Word template with form data
  → Converted to PDF
  → Sent to DocuSign for client signature
  → On DocuSign completion webhook: signed PDF downloaded + stored
  → Billing system updated with new engagement details
  → Attorney notified of signed contract
```

---

## Technical Example

### PDF Generation with Puppeteer (Node.js)

```javascript
// pdf-generator.js
const puppeteer = require('puppeteer');
const Handlebars = require('handlebars');
const fs = require('fs');
const { S3Client, PutObjectCommand } = require('@aws-sdk/client-s3');

class PDFGenerator {
  constructor(config) {
    this.config = config;
    this.s3 = new S3Client({ region: config.awsRegion });
  }

  // Render Handlebars template with data
  renderTemplate(templatePath, data) {
    const templateSource = fs.readFileSync(templatePath, 'utf-8');
    const template = Handlebars.compile(templateSource);
    return template(data);
  }

  // Generate PDF from HTML string
  async generatePDF(html, options = {}) {
    const browser = await puppeteer.launch({
      headless: 'new',
      args: ['--no-sandbox', '--disable-setuid-sandbox']
    });
    try {
      const page = await browser.newPage();
      await page.setContent(html, { waitUntil: 'networkidle0' });

      const pdfBuffer = await page.pdf({
        format: 'A4',
        margin: { top: '20mm', right: '20mm', bottom: '20mm', left: '20mm' },
        printBackground: true, // includes CSS backgrounds
        ...options
      });

      return pdfBuffer;
    } finally {
      await browser.close();
    }
  }

  // Generate invoice PDF and upload to S3
  async generateInvoice(invoiceData) {
    const html = this.renderTemplate('./templates/invoice.html', {
      ...invoiceData,
      invoice_date: new Date(invoiceData.created_at).toLocaleDateString('en-US', {
        year: 'numeric', month: 'long', day: 'numeric'
      }),
      due_date: new Date(Date.now() + 30 * 86400000).toLocaleDateString('en-US', {
        year: 'numeric', month: 'long', day: 'numeric'
      }),
      subtotal: invoiceData.line_items.reduce((sum, item) => sum + item.total, 0).toFixed(2),
      tax: (invoiceData.total * 0.1).toFixed(2)
    });

    const pdfBuffer = await this.generatePDF(html);
    const key = `invoices/${invoiceData.customer_id}/${invoiceData.invoice_number}.pdf`;

    // Upload to S3
    await this.s3.send(new PutObjectCommand({
      Bucket: this.config.s3Bucket,
      Key: key,
      Body: pdfBuffer,
      ContentType: 'application/pdf',
      ContentDisposition: `attachment; filename="${invoiceData.invoice_number}.pdf"`
    }));

    const url = `https://${this.config.s3Bucket}.s3.${this.config.awsRegion}.amazonaws.com/${key}`;
    return { key, url, buffer: pdfBuffer };
  }
}

// Document Parser — extract data from PDF text
class DocumentParser {
  async extractInvoiceData(pdfBuffer) {
    const pdfParse = require('pdf-parse');
    const data = await pdfParse(pdfBuffer);
    const text = data.text;

    // Extract fields using regex patterns
    return {
      invoice_number: this.extractPattern(text, /Invoice\s*#?\s*:?\s*([A-Z0-9\-]+)/i),
      invoice_date: this.extractPattern(text, /Invoice Date\s*:?\s*([^\n]+)/i),
      vendor_name: this.extractPattern(text, /From\s*:?\s*([^\n]+)/i),
      total: this.extractAmount(text, /Total\s*:?\s*\$?([\d,]+\.?\d*)/i),
      due_date: this.extractPattern(text, /Due Date\s*:?\s*([^\n]+)/i)
    };
  }

  extractPattern(text, regex) {
    const match = text.match(regex);
    return match ? match[1].trim() : null;
  }

  extractAmount(text, regex) {
    const match = text.match(regex);
    if (!match) return null;
    return parseFloat(match[1].replace(/,/g, ''));
  }
}

// DocuSign Integration
class ESignatureService {
  constructor(config) {
    this.config = config;
  }

  async sendForSignature(pdfBuffer, signers, documentName) {
    const base64Doc = pdfBuffer.toString('base64');
    const axios = require('axios');

    // Create envelope
    const envelope = {
      emailSubject: `Please sign: ${documentName}`,
      documents: [{
        documentBase64: base64Doc,
        name: documentName,
        fileExtension: 'pdf',
        documentId: '1'
      }],
      recipients: {
        signers: signers.map((signer, index) => ({
          email: signer.email,
          name: signer.name,
          recipientId: String(index + 1),
          tabs: {
            signHereTabs: [{ documentId: '1', pageNumber: '1', xPosition: '100', yPosition: '700' }]
          }
        }))
      },
      status: 'sent'
    };

    const response = await axios.post(
      `https://demo.docusign.net/restapi/v2.1/accounts/${this.config.accountId}/envelopes`,
      envelope,
      { headers: { Authorization: `Bearer ${this.config.accessToken}`, 'Content-Type': 'application/json' } }
    );

    return response.data.envelopeId;
  }

  // Handle DocuSign completion webhook
  async handleWebhook(payload) {
    const { envelopeId, status } = payload;

    if (status === 'completed') {
      // Download signed document
      const axios = require('axios');
      const response = await axios.get(
        `https://demo.docusign.net/restapi/v2.1/accounts/${this.config.accountId}/envelopes/${envelopeId}/documents/combined`,
        {
          headers: { Authorization: `Bearer ${this.config.accessToken}` },
          responseType: 'arraybuffer'
        }
      );

      return {
        envelope_id: envelopeId,
        signed_pdf: Buffer.from(response.data),
        completed_at: new Date()
      };
    }
  }
}
```

### Word Document Template Filling

```javascript
// word-template-filler.js
const PizZip = require('pizzip');
const Docxtemplater = require('docxtemplater');
const fs = require('fs');

function fillWordTemplate(templatePath, data) {
  const content = fs.readFileSync(templatePath, 'binary');
  const zip = new PizZip(content);

  const doc = new Docxtemplater(zip, {
    paragraphLoop: true,
    linebreaks: true
  });

  // Fill template - {variable_name} syntax in Word doc
  doc.render(data);

  return doc.getZip().generate({
    type: 'nodebuffer',
    compression: 'DEFLATE'
  });
}

// Example: Fill a contract template
const contractBuffer = fillWordTemplate('./templates/service-agreement.docx', {
  client_name: 'Acme Corporation',
  client_address: '123 Main St, New York, NY 10001',
  service_description: 'Custom software development services',
  start_date: 'July 1, 2025',
  end_date: 'December 31, 2025',
  monthly_fee: '$8,500',
  payment_terms: 'Net 30',
  attorney_name: 'Jane Smith',
  date_signed: new Date().toLocaleDateString()
});

fs.writeFileSync('./output/service-agreement-acme.docx', contractBuffer);
```

---

## Step By Step Implementation (n8n)

**Step 1: PDF Invoice Generation Workflow**
- Trigger: Stripe payment webhook
- MongoDB: fetch customer + order details
- Code node: render Handlebars HTML template with data
- HTTP Request: POST to a Puppeteer microservice endpoint (or use n8n's Code node with `pdf-lib`)
- S3 node: upload PDF
- Email: send invoice with PDF attachment

**Step 2: OCR Invoice Processing Workflow**
- Trigger: New email with attachment or S3 upload event
- HTTP Request: POST PDF to AWS Textract (or Google Document AI)
- Code node: parse the raw OCR response to extract structured fields
- Validation: check required fields, math verification
- Branch: valid → create record in accounting system; invalid → alert team

**Step 3: DocuSign Integration Workflow**
- Trigger: Contract approved (from approval workflow)
- HTTP Request: DocuSign API to create envelope with signers
- MongoDB: store envelope ID and pending status
- Webhook listener: receives DocuSign completion event
- HTTP Request: download signed PDF from DocuSign
- S3: store signed PDF
- CRM: update contract status to "signed"

---

## Practice Exercises

1. **Basic**: Build a PDF invoice generator. Provide order data (customer name, items, total). Use an HTML template with Puppeteer. Upload the resulting PDF to S3 and return the download URL.

2. **Intermediate**: Build a document parser that extracts the following fields from a PDF invoice: vendor name, invoice number, date, and total amount. Use regex pattern matching on the extracted text.

3. **Advanced**: Build an OCR pipeline that processes scanned receipt images. Send to AWS Textract, extract vendor, date, and amount. Store results in MongoDB. For receipts where total > $500, trigger an approval workflow.

4. **Template Filling**: Build a Word document template filler using `docxtemplater`. Create an engagement letter template with variables. Fill it with client data from a form submission.

5. **E-signature**: Build a DocuSign integration. When a deal is marked "Closed Won" in MongoDB, generate a service agreement PDF, send to the client for signature via DocuSign, and on completion, store the signed PDF and update the deal record.

---

## Interview Questions

**Q: What is the difference between a searchable PDF and an image PDF?**
A: A searchable PDF contains actual text layer data that can be selected, searched, and copied. An image PDF is a scanned document stored as an image — there's no text layer. Image PDFs require OCR to extract machine-readable text. You can tell the difference by trying to select text in a PDF viewer.

**Q: When would you use Puppeteer for PDF generation vs a PDF library like PDFKit?**
A: Puppeteer (headless Chrome) is best when you need pixel-perfect PDF output from HTML/CSS templates — it renders exactly what a browser would show. PDFKit and similar libraries offer programmatic control but require you to position every element manually. Use Puppeteer when you already have HTML templates (email templates, marketing pages). Use PDFKit for highly dynamic, data-driven layouts.

**Q: How do you handle OCR accuracy issues?**
A: OCR accuracy depends on document quality (scan resolution, contrast, skew), font type, and document complexity. Mitigation strategies: require minimum scan DPI (300+), use image preprocessing (deskew, denoise), implement confidence scoring (reject extractions below threshold confidence), add validation rules (math checks, format validation), and build a manual review queue for low-confidence extractions.

**Q: What are the security considerations for document processing?**
A: Documents often contain sensitive data (PII, financial data, contracts). Store in S3 with server-side encryption. Use signed URLs for access (expiring URLs, not public buckets). Log every access to sensitive documents. Implement access control — not every user should access every document. Sanitize uploaded files before processing (virus scan). Never log document contents.

---

## Common Mistakes

- Generating PDFs synchronously in a request/response cycle (blocks the server — do it async)
- Using PDF text extraction on scanned documents without OCR
- Not validating OCR output — storing wrong amounts or names silently
- Storing generated PDFs in the local filesystem (lost on server restart — use S3)
- Not handling multi-page documents in parsers
- Building PDF templates in code instead of HTML templates (maintenance nightmare)
- Not testing PDF rendering across different operating systems (fonts differ)

---

## Best Practices

- Store all generated documents in cloud storage (S3) with structured key naming
- Use HTML templates for PDF generation — designers can edit them without touching code
- Always validate parsed/OCR data before writing to databases
- Build manual review queues for documents that fail automatic extraction
- Implement document versioning — keep original + processed versions
- Use signed URLs for document access — never expose raw S3 bucket publicly
- Test OCR with a diverse set of real document samples before deploying

---

## Further Reading

- Puppeteer PDF generation docs — pptr.dev
- pdf-parse npm package — npmjs.com/package/pdf-parse
- AWS Textract documentation — docs.aws.amazon.com/textract
- docxtemplater documentation — docxtemplater.com/documentation
- DocuSign REST API documentation — developers.docusign.com
- PDFKit for programmatic PDF creation — pdfkit.org
- Google Cloud Document AI — cloud.google.com/document-ai

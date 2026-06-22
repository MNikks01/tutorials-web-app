# Zapier — Interfaces

## What Are Zapier Interfaces

Zapier Interfaces is a no-code page builder that lets you create forms, landing pages, and simple internal apps — all connected directly to your Zaps and Zapier Tables.

Before Interfaces, Zapier automations were invisible background processes. Interfaces adds a visual front-end layer: a form to collect input, a page to display data, a dashboard for your team.

```
The Interfaces stack:

┌─────────────────────────────────────────────────────┐
│  User-facing layer                                   │
│  ┌──────────────────────────────────────────────┐  │
│  │            Zapier Interface                   │  │
│  │  [Form page] [Table view] [Dashboard page]   │  │
│  └──────────────────────────┬───────────────────┘  │
│                              │                       │
│  Logic layer                 ▼                       │
│  ┌──────────────────────────────────────────────┐  │
│  │              Zaps (automation)                │  │
│  └──────────────────────────┬───────────────────┘  │
│                              │                       │
│  Data layer                  ▼                       │
│  ┌──────────────────────────────────────────────┐  │
│  │            Zapier Tables                      │  │
│  └──────────────────────────────────────────────┘  │
└─────────────────────────────────────────────────────┘
```

Interfaces, Zaps, and Tables together form a complete lightweight application platform — without writing any code.

## Use Cases

```
Internal tools:
  ✓ Employee onboarding form
  ✓ IT request intake portal
  ✓ Meeting notes submission form
  ✓ Internal approval dashboards
  ✓ Team task management page

Client-facing:
  ✓ Client intake forms
  ✓ Project status pages
  ✓ Support request forms
  ✓ Event registration pages
  ✓ Quote/estimate request forms

Marketing:
  ✓ Lead capture landing pages
  ✓ Webinar registration
  ✓ Newsletter sign-up with double opt-in
  ✓ Contest/giveaway entry forms

Operations:
  ✓ Vendor request forms
  ✓ Expense report submission
  ✓ Incident reporting forms
  ✓ Checklists and inspection forms
```

## Types of Interface Pages

### 1. Form Page

A form that collects input from users and sends data to a Zap or directly into a Table.

```
Form component types:
┌──────────────────────────────────────────────────────┐
│  Short text        │ Single-line input               │
│  Long text         │ Textarea for multi-line input   │
│  Email             │ Email with format validation    │
│  Phone             │ Phone number field              │
│  Number            │ Numeric input                   │
│  Dropdown          │ Single select from options list │
│  Checkbox          │ Yes/no toggle                   │
│  Multi-select      │ Choose multiple options         │
│  Date picker       │ Calendar date selection         │
│  File upload       │ Upload attachments              │
│  Heading           │ Non-input section header        │
│  Paragraph         │ Instructional text              │
│  Divider           │ Visual separator                │
└──────────────────────────────────────────────────────┘
```

### 2. Table Page

Displays data from a Zapier Table in a read or edit view.

```
Table page options:
  Read-only: visitors can view records but not edit
  Editable: visitors can add and modify records
  Filtered: show only records meeting conditions
  Limited fields: show only selected columns
```

### 3. Landing Page

A content page combining text, images, and embedded forms — closer to a simple website.

### 4. Chatbot Page

An AI-powered chat interface connected to Zapier AI chatbots (see AI-Features.md).

## Building a Form Interface

### Step 1: Create an Interface

Go to zapier.com → "Interfaces" → "New Interface" → choose "Form."

### Step 2: Add Components

Drag form components from the left panel onto the canvas:

```
Example: Client Project Intake Form

┌────────────────────────────────────────────────────┐
│  📋 New Project Request                            │
│                                                    │
│  Your Name *                                       │
│  [________________________]                        │
│                                                    │
│  Company *                                         │
│  [________________________]                        │
│                                                    │
│  Email *                                           │
│  [________________________]                        │
│                                                    │
│  Project Type *                                    │
│  [▼ Website / App / Marketing / Other]             │
│                                                    │
│  Budget Range *                                    │
│  [▼ <$5K / $5K-$20K / $20K-$50K / $50K+]          │
│                                                    │
│  Project Description                               │
│  [                                                 │
│                                                    │
│                                              ]     │
│                                                    │
│  Target Launch Date                                │
│  [📅 Pick a date]                                  │
│                                                    │
│  Attach Brief (optional)                           │
│  [📎 Upload file]                                  │
│                                                    │
│           [ Submit Project Request ]               │
└────────────────────────────────────────────────────┘
```

### Step 3: Configure Form Submission Action

When the form is submitted, Interfaces can:
1. **Trigger a Zap** — the form data becomes the Zap's trigger payload
2. **Add a record to a Table** — write directly to a Zapier Table
3. **Both** — write to Table and trigger a Zap

```
Form submission → Zap flow:

User fills form → clicks Submit
    │
    ▼
Zapier Interface sends data to trigger Zap
    │
    ▼
Zap: [1] Trigger: Zapier Interfaces — New Submission
     [2] Action: Create HubSpot Contact
     [3] Action: Send welcome email (Gmail)
     [4] Action: Notify #new-projects in Slack
     [5] Action: Create Notion page for project
```

### Step 4: Configure the Thank You Page

After submission, display a custom confirmation:

```
Thank you message options:
  ┌──────────────────────────────────────────────────┐
  │  Custom message text                             │
  │  e.g., "Thanks [Name]! We'll be in touch within │
  │  24 hours."                                      │
  │                                                  │
  │  Redirect to URL                                 │
  │  e.g., redirect to your main website after form │
  │                                                  │
  │  Show another page in the Interface             │
  │  e.g., show project status tracking page        │
  └──────────────────────────────────────────────────┘
```

## Customizing the Interface Design

Interfaces provides basic branding controls:

```
Design settings:
  ┌──────────────────────────────────────────────────┐
  │  Logo          Upload company logo               │
  │  Brand Color   Primary accent color (#hex)       │
  │  Button Color  CTA button color                  │
  │  Font          Limited font selection            │
  │  Background    Solid color or gradient           │
  │  Page Width    Narrow, medium, or wide           │
  └──────────────────────────────────────────────────┘
```

Interfaces are not as customizable as a real website builder (no custom HTML/CSS). For pixel-perfect branding, embed the form in a custom page via an iframe or use a dedicated form tool (Typeform, Tally, Jotform).

## Publishing and Sharing

### Publishing Options

```
Publish modes:
  Public URL
  └─ Anyone with the link can access
  └─ e.g., https://interfaces.zapier.com/app/abc123
  
  Password Protected
  └─ Requires a password to view
  └─ Good for internal tools without full Zapier accounts
  
  Embedded (iframe)
  └─ Paste snippet into any website
  └─ <iframe src="https://interfaces.zapier.com/embed/abc123"></iframe>
  
  Custom Domain
  └─ Map your own domain (intake.yourcompany.com)
  └─ Requires DNS CNAME setup
```

### Setting a Custom Domain

```
DNS setup:
1. In Interface settings → Domain → "Add custom domain"
2. Enter: intake.yourcompany.com
3. Zapier provides CNAME record:
   intake.yourcompany.com → interfaces.zapier.com
4. Add CNAME in your DNS provider (Cloudflare, Route53, etc.)
5. Zapier auto-provisions SSL via Let's Encrypt
6. Wait 5-15 minutes for DNS propagation
```

## Multi-Page Interfaces

An Interface can have multiple pages, with navigation between them:

```
Example: Client Portal Interface

Pages:
├── Home (landing page with welcome text)
├── Submit a Request (form)
├── View My Projects (Table view filtered by email)
└── FAQ (content page)

Navigation:
┌──────────────────────────────────────────────────────┐
│  [Home]  [Submit Request]  [My Projects]  [FAQ]       │
│                                                       │
│  Current page content appears below                  │
└──────────────────────────────────────────────────────┘
```

Pages can be linked from text, buttons, or automatically after form submission.

## Conditional Logic in Forms

Interfaces supports conditional field visibility — show or hide fields based on previous answers:

```
Example: Show "Custom Budget" field only if "Other" is selected

Budget Range: [▼ <$5K / $5K-$20K / $20K-$50K / Other]

Conditional rule:
  IF Budget Range = "Other"
  THEN show field: "Please specify your budget"

Result:
  User selects "$5K-$20K" → custom budget field hidden
  User selects "Other"    → custom budget field appears
```

This reduces visual clutter and ensures you only collect relevant data.

## Zapier Tables Integration

The tightest integration is between Interfaces and Tables. A Table view page displays live data from a connected Table:

```
Table page configuration:

Connect to: [Lead Pipeline] Table
View: [Hot Leads] (filtered view)
Fields to show: Name, Company, Score, Status, Last Updated
Permissions: Read-only (visitors cannot edit)

Result:
┌──────────────────────────────────────────────────────────┐
│  Hot Leads Pipeline                                      │
│  ┌──────────────┬────────────┬───────┬──────────┬──────┐│
│  │ Name         │ Company    │ Score │ Status   │ Date ││
│  ├──────────────┼────────────┼───────┼──────────┼──────┤│
│  │ Jane Smith   │ Acme Corp  │ 92    │ Qualified│ Jan15││
│  │ Bob Johnson  │ TechCo     │ 87    │ New      │ Jan14││
│  └──────────────┴────────────┴───────┴──────────┴──────┘│
└──────────────────────────────────────────────────────────┘
```

## Building an Internal App (Forms + Tables + Zaps)

A complete internal support ticket system built with Interfaces:

```
Architecture:
┌──────────────────────────────────────────────────────┐
│  Page 1: Submit Ticket (Form)                        │
│  → Writes to "Support Tickets" Table                 │
│  → Triggers Zap: notify Slack #support              │
│                                                      │
│  Page 2: All Tickets (Table View, editable)          │
│  → Shows "Support Tickets" Table                    │
│  → Team can update status directly                  │
│  → Table update triggers Zap: email requester       │
│                                                      │
│  Page 3: My Tickets (Table View, filtered)           │
│  → Shows only tickets submitted by logged-in user   │
│  (requires Interface authentication setup)          │
└──────────────────────────────────────────────────────┘
```

This replaces a simple helpdesk ticketing system for small teams, entirely built within Zapier.

## Interfaces Authentication (Restricting Access)

By default, Interfaces are public. To restrict access:

```
Authentication options:
  ┌────────────────────────────────────────────────────┐
  │  Password protection                               │
  │  → Single shared password                         │
  │  → Good for internal team tools                   │
  │                                                    │
  │  Zapier Team                                       │
  │  → Only Zapier account members in your team       │
  │  → Good for ops/admin tools                       │
  │                                                    │
  │  Email magic link (coming)                        │
  │  → Invite specific email addresses                │
  └────────────────────────────────────────────────────┘
```

Full per-user authentication (login/logout with individual accounts) is not available in Interfaces. For that level of access control, embed your form in a real application with authentication.

## Common Mistakes

1. **Using Interfaces for complex apps** — Interfaces is for simple forms and dashboards, not feature-rich internal tools
2. **Not customizing the confirmation message** — the default "Thank you" message is generic; personalize it with the submitter's name
3. **Forgetting to test the form submission end-to-end** — submit the form yourself and verify the Zap fires correctly
4. **Not setting up form validation** — mark required fields; avoid receiving incomplete submissions
5. **Embedding without testing** — iframe embeds behave differently on mobile; test on multiple devices
6. **Publishing a Table with sensitive data publicly** — always check sharing settings before publishing

## Best Practices

1. **Design for your audience** — internal tools can be functional; client-facing forms should be polished
2. **Use conditional logic** to keep forms short — show only relevant fields
3. **Test on mobile** — many form submissions happen on phones
4. **Connect to Tables, not just Zaps** — storing submissions in a Table gives you a searchable record; relying on Zap History alone is fragile
5. **Use custom domains** for client-facing Interfaces — `intake.yourcompany.com` looks professional; `interfaces.zapier.com/app/abc` does not
6. **Keep forms to one purpose** — don't combine "contact us" and "request a quote" in one long form; build two focused Interfaces

## Practice Exercises

1. Build a "Contact Us" form Interface with name, email, subject, message fields → Zap sends email notification on submission
2. Build a "Project Status" Table page showing a filtered view of a Tables table
3. Add conditional logic to a form: show "Enterprise features needed?" checkbox only if budget > $10K
4. Set a custom confirmation message that includes the submitter's name using form data
5. Create a two-page Interface: page 1 is a request form, page 2 is a status tracker (Table view)

## Further Reading

- [Zapier Interfaces Documentation](https://help.zapier.com/hc/en-us/categories/10063399272205-Zapier-Interfaces)
- [Building Forms with Interfaces](https://help.zapier.com/hc/en-us/articles/14503982538509)
- [Interfaces + Tables Integration](https://help.zapier.com/hc/en-us/articles/14503982538509)
- [Custom Domains for Interfaces](https://help.zapier.com/hc/en-us/articles/14503982538509-Add-a-custom-domain)

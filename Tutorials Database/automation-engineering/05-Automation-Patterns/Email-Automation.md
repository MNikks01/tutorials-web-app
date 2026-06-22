# Email Automation

## Concept Explanation

Email automation is the system-driven sending of emails based on triggers, schedules, and data — without manual composition or sending for each message. It spans two fundamentally different categories that require different tools and approaches:

**Transactional emails** are one-to-one messages triggered by a specific user action: password reset, order confirmation, shipping notification, invoice sent. They have high open rates (users expect and need them) and must be reliable, fast, and personal.

**Marketing emails** are one-to-many messages sent to segments of your contact list: newsletters, campaigns, drip sequences, announcements. They require segmentation, deliverability management, unsubscribe handling, and analytics.

Treating both categories with the same tool is a mistake. Transactional emails go through dedicated transactional providers (SendGrid, Postmark, SES) with high reputation. Marketing emails go through bulk-sending providers (Mailchimp, Klaviyo, Customer.io) that handle list management, unsubscribes, and compliance.

**Core concepts:**
- **Deliverability**: Whether your email lands in inbox vs spam. Governed by sender reputation, authentication (SPF, DKIM, DMARC), bounce management, and engagement rates.
- **Segmentation**: Dividing your list into groups to send relevant content
- **Personalization**: Using contact data to make emails feel individual
- **Drip sequences**: Automated series of emails triggered by an event
- **List hygiene**: Removing invalid, bounced, and unengaged addresses

---

## Internal Working

```
TRANSACTIONAL EMAIL FLOW:
  User action → Application code → Email service API → SMTP → Inbox

  Application sends API request to SendGrid/Postmark with:
    - to, from, subject
    - template_id + template variables (or raw HTML/text)
  Provider handles:
    - SMTP delivery
    - Bounce processing
    - Delivery webhooks (delivered, bounced, spam report)

MARKETING EMAIL FLOW:
  Trigger (time/event) → Segment query → Template render → Delivery queue
  → Track events (opens, clicks) → Update contact properties → Next step decision

DELIVERABILITY PIPELINE:
  Domain → SPF record (which IPs can send)
  Domain → DKIM (cryptographic signature on emails)
  Domain → DMARC (what to do when SPF/DKIM fail)
  Provider → Reputation score → Inbox placement
```

---

## Visual Diagram

### Architecture Diagram

```
┌─────────────────────────────────────────────────────────────────────┐
│                       EMAIL AUTOMATION ARCHITECTURE                  │
└─────────────────────────────────────────────────────────────────────┘

 TRANSACTIONAL TRACK                    MARKETING TRACK
 ┌─────────────────────────┐           ┌──────────────────────────┐
 │  Application Events     │           │  Contact Database        │
 │  ─────────────────────  │           │  ─────────────────────   │
 │  User signed up         │           │  Segments & Lists        │
 │  Order placed           │           │  Behavioral data         │
 │  Password reset         │           │  Purchase history        │
 │  Payment received       │           └──────────────────────────┘
 └────────────┬────────────┘                        │
              │                            Triggers (time/behavior)
              ▼                                      │
 ┌────────────────────────┐                         ▼
 │  Email Service API     │           ┌──────────────────────────┐
 │  (Postmark/SendGrid)   │           │  Marketing Platform      │
 │                        │           │  (Customer.io/Klaviyo)   │
 │  • Template rendering  │           │                          │
 │  • Immediate delivery  │           │  • Segmentation          │
 │  • Delivery webhooks   │           │  • A/B testing           │
 └────────────┬───────────┘           │  • Drip sequences        │
              │                       │  • Unsubscribe mgmt      │
              │                       │  • Analytics             │
              │                       └──────────────┬───────────┘
              │                                      │
              └──────────────────────┬───────────────┘
                                     │
                              ┌──────▼──────┐
                              │    SMTP      │
                              │  Delivery   │
                              └──────┬──────┘
                                     │
                    ┌────────────────┼────────────────┐
                    ▼                ▼                ▼
               [Delivered]      [Bounced]        [Spam]
                    │                │                │
               [Track open]    [Remove from     [Record,
               [Track click]    list + alert]    investigate]
```

### Drip Sequence Decision Tree

```
TRIGGER: Free trial signup

Hour 0:
  SEND: "Welcome to [Product]! Here's your next step"
  → Track: opened?

Hour 2 (if not opened):
  RESEND: Different subject line variant
  → Track: opened now?

Day 1:
  IF opened welcome email:
    SEND: "Getting started guide — 5 minutes to your first win"
  ELSE:
    SEND: "Did our email get lost? Quick question for you"

Day 3:
  CHECK: Has user logged in to product?
    YES (active user):
      SEND: "Advanced tip: [feature they haven't tried]"
    NO (no logins):
      SEND: "Need help? Book a quick 15-min setup call" + Calendly link
      → CREATE CRM task for rep to follow up

Day 7:
  CHECK: Converted to paid?
    YES: EXIT this sequence → ENTER "New customer" sequence
    NO: Continue nurturing

Day 10:
  SEND: "Real talk: What's stopping you?"
  → Track: any replies (route to rep inbox)

Day 14 (trial end):
  SEND: "Your trial ends in 24 hours"
  SMS (if opted in): "Last chance to keep your work — upgrade now"

Day 21 (post-trial, not converted):
  SEND: "We'd love to know why [Product] wasn't the right fit"
  → Survey link
  → Add to re-engagement audience (Facebook custom audience)
  EXIT sequence
```

---

## Real World Example

**SaaS Application Transactional Emails**

A project management SaaS sends these transactional emails (all via Postmark, delivered in under 2 seconds):

- **Welcome**: On account creation. Personalized with name, includes getting-started CTA
- **Email Verification**: On signup. Includes secure token link with 24-hour expiry
- **Password Reset**: On request. Includes secure reset link with 1-hour expiry
- **Task Assignment**: When a task is assigned to a user. Includes task details, deep link into app
- **Project Invite**: When invited to a project. Includes inviter name, project name, accept/decline CTAs
- **Weekly Digest**: Every Monday 8am. Summary of activity in their projects (uses batch sending)
- **Payment Receipt**: On successful charge. PDF invoice attached (generated by PDF automation)
- **Payment Failed**: On failed charge. Includes update payment link, gentle urgency

All use Postmark templates with Handlebars syntax. Template variables are passed in the API call. Email design is managed in Postmark's template editor, decoupled from application code.

---

## Business Example

**E-commerce Customer Email Lifecycle**

```
STAGE 1: New subscriber (joined newsletter, hasn't purchased)
  Day 0: Welcome + brand story + 10% welcome discount
  Day 3: "Our best sellers" — social proof + urgency
  Day 7: Customer testimonials + product video
  Day 14: "Still thinking? Here's what customers say about their first order"
  Day 21: Last chance for 10% discount (expires tonight)

STAGE 2: First purchase (trigger: order placed)
  Immediately: Order confirmation (transactional)
  Day 1 (after ship): Shipping notification with tracking link (transactional)
  Day 7 (after delivery): "How's your order?" — review request
  Day 30: "Time for a refill?" — replenishment prompt for consumables
  Day 45: Cross-sell: "Customers who bought X also love Y"

STAGE 3: Loyal customer (3+ purchases)
  Monthly: VIP newsletter with early access to new products
  On birthday (if collected): Birthday discount email
  After 90 days inactive: "We miss you + 15% loyalty discount"

STAGE 4: Churned customer (no purchase in 6 months)
  Win-back campaign: 3 emails over 2 weeks
  If no response: Remove from active marketing, keep in suppressed list
  After 12 months: Re-permission campaign ("Are you still interested?")

Deliverability maintained:
  - Unsubscribe immediately honored
  - Bounce list maintained (hard bounces removed, soft bounces suppressed after 3)
  - Engagement-based suppression: contacts who haven't opened in 6 months
    receive sunset campaign, then removed from active list
```

---

## Technical Example

### Transactional Email Service (Node.js + Postmark)

```javascript
// email-service.js
const postmark = require('postmark');

class EmailService {
  constructor(serverToken) {
    this.client = new postmark.ServerClient(serverToken);
  }

  // Send welcome email using template
  async sendWelcome(user) {
    return this.client.sendEmailWithTemplate({
      From: 'hello@yourapp.com',
      To: user.email,
      TemplateAlias: 'welcome',
      TemplateModel: {
        first_name: user.firstName,
        product_url: `https://yourapp.com/dashboard`,
        support_email: 'support@yourapp.com'
      },
      Tag: 'transactional',
      TrackOpens: true
    });
  }

  // Send password reset with secure token
  async sendPasswordReset(email, resetToken) {
    const resetLink = `https://yourapp.com/reset-password?token=${resetToken}&expires=${Date.now() + 3600000}`;
    return this.client.sendEmailWithTemplate({
      From: 'noreply@yourapp.com',
      To: email,
      TemplateAlias: 'password-reset',
      TemplateModel: {
        reset_link: resetLink,
        expires_in: '1 hour'
      },
      Tag: 'transactional'
    });
  }

  // Send batch digest emails
  async sendWeeklyDigests(userDigests) {
    const messages = userDigests.map(({ user, digest }) => ({
      From: 'weekly@yourapp.com',
      To: user.email,
      TemplateAlias: 'weekly-digest',
      TemplateModel: {
        first_name: user.firstName,
        tasks_completed: digest.tasksCompleted,
        projects_active: digest.projectsActive,
        top_project: digest.topProject,
        week_start: digest.weekStart.toLocaleDateString()
      },
      Tag: 'digest'
    }));

    // Postmark supports batch sends of up to 500 messages
    const chunks = [];
    for (let i = 0; i < messages.length; i += 500) {
      chunks.push(messages.slice(i, i + 500));
    }

    for (const chunk of chunks) {
      await this.client.sendEmailBatchWithTemplates(chunk);
    }
  }

  // Handle delivery webhook events
  async handleWebhook(payload) {
    const { RecordType, Email, MessageID } = payload;

    const { MongoClient } = require('mongodb');
    const client = new MongoClient(process.env.MONGO_URI);
    try {
      await client.connect();
      const db = client.db('email_tracking');

      switch (RecordType) {
        case 'Delivery':
          await db.collection('events').insertOne({ type: 'delivered', email: Email, message_id: MessageID, timestamp: new Date() });
          break;

        case 'Open':
          await db.collection('events').insertOne({ type: 'opened', email: Email, message_id: MessageID, timestamp: new Date() });
          // Update contact's last_email_open property
          await db.collection('contacts').updateOne(
            { email: Email },
            { $set: { last_email_open: new Date() }, $inc: { total_opens: 1 } }
          );
          break;

        case 'Click':
          await db.collection('events').insertOne({
            type: 'clicked', email: Email, message_id: MessageID,
            link: payload.OriginalLink, timestamp: new Date()
          });
          break;

        case 'Bounce':
          if (payload.Type === 'HardBounce') {
            // Hard bounce: invalid email — remove from all lists
            await db.collection('contacts').updateOne(
              { email: Email },
              { $set: { email_valid: false, bounce_type: 'hard', bounced_at: new Date() } }
            );
          }
          break;

        case 'SpamComplaint':
          // Immediately suppress
          await db.collection('contacts').updateOne(
            { email: Email },
            { $set: { spam_complaint: true, suppressed: true, suppressed_at: new Date() } }
          );
          break;
      }
    } finally {
      await client.close();
    }
  }
}

// Express webhook endpoint
const express = require('express');
const app = express();
app.use(express.json());

const emailService = new EmailService(process.env.POSTMARK_TOKEN);

app.post('/webhooks/postmark', async (req, res) => {
  await emailService.handleWebhook(req.body);
  res.json({ ok: true });
});
```

---

## Email Deliverability Setup

```
REQUIRED DNS RECORDS:
───────────────────────────────────────────────────────────────────────

SPF Record (TXT):
  Name: @
  Value: "v=spf1 include:spf.sendgrid.net include:spf.postmarkapp.com ~all"
  → Tells receiving servers which IPs are authorized to send for your domain

DKIM Record (TXT):
  Name: postmark._domainkey
  Value: [provided by email provider]
  → Cryptographic signature — proves email wasn't modified in transit

DMARC Record (TXT):
  Name: _dmarc
  Value: "v=DMARC1; p=quarantine; rua=mailto:dmarc@yourdomain.com; pct=100"
  → Policy for what happens when SPF or DKIM fail
  p=none (monitor only) → p=quarantine → p=reject (strictest)

Custom Tracking Domain (CNAME):
  Name: click.yourdomain.com
  Value: [provided by email provider]
  → Makes tracking links appear to come from your domain (better deliverability)

VERIFICATION TOOLS:
  mail-tester.com — test your email score before sending
  mxtoolbox.com — check SPF/DKIM/DMARC setup
  Google Postmaster Tools — monitor domain reputation with Gmail
```

---

## Step By Step Implementation (n8n)

**Step 1: Set up Email Provider Credentials**
- Add Postmark (transactional) and Customer.io (marketing) credentials in n8n
- Test with a manual send

**Step 2: Transactional Email Trigger**
- Trigger: Webhook (from your app backend on user events)
- Map the event type to a template alias
- Node: HTTP Request → Postmark API with template model

**Step 3: Drip Sequence Enrollment**
- Trigger: New user created (MongoDB trigger or webhook)
- Create scheduled email records for each sequence step
- Use MongoDB `scheduled_emails` collection with send_at timestamps

**Step 4: Sequence Processor (hourly scheduler)**
- Query pending scheduled emails due now
- Check conditions (has user converted? unsubscribed?)
- Send via email provider API
- Update record status

**Step 5: Webhook Handler for Events**
- Webhook endpoint receives delivery events from provider
- Route: Bounce → update contact; Open → update last_open; Spam → suppress

---

## Practice Exercises

1. **Basic**: Build a transactional email workflow that sends a welcome email when a new user is inserted into MongoDB. Use Postmark template with first_name personalization.

2. **Intermediate**: Build a 5-step drip sequence for new signups. Store sequence steps in MongoDB. Process scheduled sends every hour. Skip sending if the user has already converted (purchased).

3. **Advanced**: Build a bounce handler webhook. When Postmark sends a bounce webhook, update the contact in MongoDB (set `email_valid: false` for hard bounces, `soft_bounce_count: +1` for soft bounces). After 3 soft bounces, suppress the contact.

4. **Segmentation**: Build a campaign sender that queries MongoDB for contacts where `plan = 'free'` AND `last_login > 30 days ago` and sends a re-engagement email to that segment only.

5. **Analytics**: Build a weekly email performance report that calculates open rate, click rate, and unsubscribe rate per campaign from your events collection and posts the results to Slack.

---

## Interview Questions

**Q: What is the difference between SPF, DKIM, and DMARC?**
A: SPF (Sender Policy Framework) specifies which servers are allowed to send email for your domain — it's a DNS record that receiving servers check. DKIM (DomainKeys Identified Mail) adds a cryptographic signature to emails, proving they haven't been tampered with and came from your domain. DMARC builds on both — it tells receiving servers what to do when SPF or DKIM fail (monitor, quarantine, or reject), and sends you reports on authentication failures.

**Q: What is a hard bounce vs soft bounce?**
A: A hard bounce is a permanent delivery failure — the email address doesn't exist, the domain doesn't exist, or the server has explicitly rejected delivery. Remove these immediately. A soft bounce is a temporary failure — mailbox full, server temporarily unavailable. Retry soft bounces but suppress after 3 consecutive failures.

**Q: How do you maintain email list hygiene?**
A: Remove hard bounces immediately. Suppress after 3 soft bounces. Honor unsubscribes within seconds. Implement a sunset policy — contacts who haven't opened in 6 months get a re-permission campaign, then removed if no response. Use email validation on capture to prevent invalid addresses entering your list.

**Q: What is email warm-up and why does it matter?**
A: When you use a new sending IP or domain, ISPs have no reputation history for it. Sending large volumes immediately triggers spam filters. Warm-up means gradually increasing send volume over 4-8 weeks, starting with your most engaged subscribers. This builds a positive reputation with ISPs before you need to rely on it.

---

## Common Mistakes

- Using the same sending infrastructure for transactional and marketing email (a marketing campaign that gets high spam rates affects your transactional deliverability)
- Not validating emails at capture (invalid emails accumulate and hurt deliverability)
- Not handling bounces (continuing to send to bounced addresses tanks your reputation)
- No unsubscribe link (illegal in most jurisdictions, and damages reputation)
- Missing DKIM/SPF setup (emails go straight to spam)
- Testing only in development (many deliverability issues only appear in production)
- Over-personalizing with bad data (wrong first name destroys trust)

---

## Best Practices

- Use dedicated sending domains for transactional vs marketing email
- Set up SPF, DKIM, and DMARC before sending a single email
- Process delivery webhooks to maintain list hygiene in real time
- Never purchase email lists (spam traps + legal liability)
- Include plain text alternative with every HTML email
- Keep subject lines under 50 characters for mobile
- Test every email template in multiple clients (Gmail, Outlook, Apple Mail)
- Monitor your sender reputation at Google Postmaster Tools and Microsoft SNDS

---

## Further Reading

- Postmark email guides — postmarkapp.com/guides
- SendGrid Email Deliverability Guide — sendgrid.com/resource/email-deliverability-guide
- Litmus Email Testing — litmus.com
- Really Good Emails (inspiration) — reallygoodemails.com
- GDPR email compliance guide — gdpr.eu/email-marketing
- CAN-SPAM compliance — ftc.gov/tips-advice/business-center/guidance/can-spam-act-compliance-guide-business
- mail-tester.com — test deliverability before every campaign

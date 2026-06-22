# Notification Systems

## Concept Explanation

A notification system is the infrastructure that delivers information to users and teams at the right time, through the right channel, with the right level of urgency — without spamming them into ignoring everything.

Notifications are cheap to send and expensive to lose trust over. A system that sends too many notifications trains people to ignore them. A system that sends too few means critical events go unnoticed. The art is in routing: the right event to the right channel with the right priority.

**Notification channels and their use cases:**

| Channel | Latency | Attention Level | Best For |
|---------|---------|----------------|----------|
| Email | Minutes-hours | Low | Non-urgent updates, digests, reports |
| SMS | Seconds | Very High | Critical alerts, time-sensitive actions |
| Slack/Teams | Seconds | Medium-High | Team alerts, workflow updates |
| Push (mobile) | Seconds | High | User-facing product notifications |
| In-app | On next visit | Low | Non-urgent product updates |
| PagerDuty | Seconds | Highest | On-call incidents, infrastructure alerts |
| Webhook | Milliseconds | System | Machine-to-machine notification |

**Core design principles:**
- **Priority levels**: P1 (critical/immediate) through P4 (informational)
- **Channel routing**: Priority + context determines channel
- **Throttling**: Rate limits to prevent notification spam
- **Templating**: Reusable, parameterized message templates
- **Delivery tracking**: Know if notification was delivered and read
- **Preferences**: Users control their own notification settings

---

## Internal Working

```
EVENT OCCURS
    │
    ▼
[Event Classifier]
  • What type of event is this?
  • What priority level? (P1/P2/P3/P4)
  • Who needs to be notified?
  • Is this a new event or duplicate?
    │
    ▼
[Throttle Check]
  • Has this user/channel received too many notifications recently?
  • Is this event deduplicated (same event within 5 minutes)?
    │
    ├── Throttled → [Queue for later or discard]
    │
    └── Allow → [Template Renderer]
                  • Select template for event type
                  • Fill in variables (user name, values, links)
                  │
                  ▼
             [Channel Router]
               P1 → SMS + Slack + PagerDuty
               P2 → Slack + Email
               P3 → Email or In-app only
               P4 → Digest (batched daily)
                  │
                  ▼
             [Delivery Engine]
               Send to each selected channel
               Track delivery status
               Handle failures with retry
                  │
                  ▼
             [Audit Log]
               Record: event, template, channels, status, timestamp
```

---

## Visual Diagram

### Architecture Diagram

```
┌─────────────────────────────────────────────────────────────────────┐
│                   NOTIFICATION SYSTEM ARCHITECTURE                   │
└─────────────────────────────────────────────────────────────────────┘

 EVENT SOURCES                                      CHANNELS
 ┌────────────┐   event     ┌──────────────────┐   ┌─────────────┐
 │ Application│────────────►│                  │──►│  Email      │
 │ (API/App)  │             │  EVENT           │   │  (Postmark) │
 └────────────┘             │  INGESTION       │   └─────────────┘
 ┌────────────┐   webhook   │  &               │   ┌─────────────┐
 │ Stripe     │────────────►│  ROUTER          │──►│  SMS        │
 │ (payment)  │             │                  │   │  (Twilio)   │
 └────────────┘             │  ┌────────────┐  │   └─────────────┘
 ┌────────────┐   alert     │  │ Priority   │  │   ┌─────────────┐
 │ Monitoring │────────────►│  │ Classifier │  │──►│  Slack      │
 │ (Datadog)  │             │  └────────────┘  │   │  (Webhook)  │
 └────────────┘             │  ┌────────────┐  │   └─────────────┘
 ┌────────────┐   trigger   │  │ Throttle   │  │   ┌─────────────┐
 │ n8n        │────────────►│  │ Engine     │  │──►│  Push Notif │
 │ Workflow   │             │  └────────────┘  │   │  (Firebase) │
 └────────────┘             │  ┌────────────┐  │   └─────────────┘
                            │  │ Template   │  │   ┌─────────────┐
                            │  │ Renderer   │  │──►│  PagerDuty  │
                            │  └────────────┘  │   │  (Incidents)│
                            └──────────────────┘   └─────────────┘
                                     │
                            ┌────────▼────────┐
                            │  Audit Log DB   │
                            │  (MongoDB)      │
                            └─────────────────┘
```

### Priority Routing Matrix

```
EVENT TYPE              PRIORITY  EMAIL  SMS   SLACK  PUSH  PAGERDUTY
─────────────────────── ────────  ─────  ───── ─────  ────  ─────────
Production down             P1      ✓     ✓      ✓           ✓
Payment failed (user)       P1             ✓      ✓     ✓
Security breach             P1      ✓     ✓      ✓           ✓
High error rate             P2             ✓      ✓
Large order placed          P2                    ✓     ✓
New lead (hot)              P2                    ✓
Deal closed won             P2                    ✓
User signup                 P3                    ✓     ✓
Weekly report ready         P3      ✓
Low stock warning           P3      ✓            ✓
Marketing email stats       P4      ✓ (digest)
System health report        P4      ✓ (digest)
```

---

## Real World Example

**SaaS Notification Hub**

A B2B SaaS company built a central notification service that all their microservices publish events to:

- **Infrastructure alerts**: Datadog sends webhook when CPU > 90% → P1 → PagerDuty + Slack #incidents
- **Payment events**: Stripe webhook on failed charge → P1 → SMS to user + Slack #revenue
- **New customer**: CRM deal closed won → P2 → Slack #wins with deal value and rep name
- **User activity**: New trial signup → P3 → Slack #signups with enriched company data
- **Weekly digest**: Every Monday 9am → P4 → Email digest to leadership with KPIs

The notification service maintains user preferences (what each team member wants to receive and on which channel), throttles to prevent duplicate alerts within 15 minutes for the same event, and logs every notification for audit purposes.

---

## Business Example

**E-commerce Order Notification System**

```
CUSTOMER-FACING NOTIFICATIONS:

Order placed (immediate):
  Channel: Email (transactional) + SMS (if opted in) + Push (if app installed)
  Template: "Order confirmed! Your order #12345 for $89.99 is being processed."

Order shipped (when tracking number added):
  Channel: Email + SMS + Push
  Template: "Your order is on its way! Track it: [tracking_link]"
  Personalization: Include customer name, items ordered, estimated delivery date

Delivery out for delivery:
  Channel: Push notification + SMS
  Template: "Your order arrives today! Leave instructions at [address]"

Review request (3 days after delivery):
  Channel: Email only
  Template: "How was your order? Leave a review and get 5% off your next order"

INTERNAL TEAM NOTIFICATIONS:

New order > $500:
  Channel: Slack #large-orders
  Template: "[Amount] order from [Customer Name] — [Product SKU]"

Inventory < 10 units:
  Channel: Email to operations team + Slack #inventory
  Throttle: Max once per SKU per day

Negative review posted:
  Channel: Slack #reviews + email to customer success
  Priority: High — needs response within 2 hours

Daily revenue summary:
  Channel: Email to founders + Slack #metrics (9am)
  Template: "Day [n]: [revenue] / [target] = [percentage]%"
```

---

## Technical Example

### Notification Service in Node.js

```javascript
// notification-service.js
const twilio = require('twilio');
const axios = require('axios');
const nodemailer = require('nodemailer');
const { MongoClient } = require('mongodb');

class NotificationService {
  constructor(config) {
    this.config = config;
    this.twilio = twilio(config.twilioSid, config.twilioToken);
    this.throttleCache = new Map(); // in-memory throttle (use Redis in production)
  }

  // Template engine — replace {{variable}} placeholders
  renderTemplate(template, variables) {
    return template.replace(/\{\{(\w+)\}\}/g, (match, key) => variables[key] ?? match);
  }

  // Throttle check — prevent duplicate notifications
  isThrottled(key, windowMs = 15 * 60 * 1000) {
    const lastSent = this.throttleCache.get(key);
    if (lastSent && (Date.now() - lastSent) < windowMs) return true;
    this.throttleCache.set(key, Date.now());
    return false;
  }

  // Route notification based on priority
  async notify(event) {
    const { type, priority, data, recipients } = event;

    // Deduplication key
    const throttleKey = `${type}:${data.reference_id}`;
    if (this.isThrottled(throttleKey)) {
      console.log(`Throttled notification: ${throttleKey}`);
      return;
    }

    // Select channels based on priority
    const channels = this.selectChannels(priority, type);

    // Send to each channel
    const results = [];
    for (const channel of channels) {
      for (const recipient of recipients) {
        try {
          const result = await this.send(channel, recipient, type, data);
          results.push({ channel, recipient: recipient.id, status: 'sent', ...result });
        } catch (err) {
          results.push({ channel, recipient: recipient.id, status: 'failed', error: err.message });
          // Retry logic for critical notifications
          if (priority === 'P1') {
            setTimeout(() => this.send(channel, recipient, type, data), 30000); // retry in 30s
          }
        }
      }
    }

    // Audit log
    await this.logNotification(event, channels, results);

    return results;
  }

  selectChannels(priority, type) {
    const routing = {
      'P1': ['sms', 'slack', 'pagerduty'],
      'P2': ['slack', 'email'],
      'P3': ['email'],
      'P4': ['digest'] // batched, not immediate
    };
    return routing[priority] || ['email'];
  }

  async send(channel, recipient, eventType, data) {
    const template = this.config.templates[eventType]?.[channel];
    if (!template) throw new Error(`No template for ${eventType}/${channel}`);

    const message = this.renderTemplate(template, data);

    switch (channel) {
      case 'sms':
        await this.twilio.messages.create({
          body: message,
          from: this.config.twilioFrom,
          to: recipient.phone
        });
        return { message_id: `sms_${Date.now()}` };

      case 'email':
        const info = await this.config.mailer.sendMail({
          from: this.config.emailFrom,
          to: recipient.email,
          subject: this.renderTemplate(template.subject, data),
          html: this.renderTemplate(template.html, data),
          text: message
        });
        return { message_id: info.messageId };

      case 'slack':
        const slackRes = await axios.post(recipient.slackWebhook || this.config.defaultSlackWebhook, {
          text: message,
          blocks: this.buildSlackBlocks(eventType, data)
        });
        return { message_id: `slack_${Date.now()}` };

      case 'pagerduty':
        await axios.post('https://events.pagerduty.com/v2/enqueue', {
          routing_key: this.config.pagerdutyKey,
          event_action: 'trigger',
          payload: {
            summary: message,
            severity: 'critical',
            source: 'notification-service',
            custom_details: data
          }
        });
        return { message_id: `pd_${Date.now()}` };

      default:
        throw new Error(`Unknown channel: ${channel}`);
    }
  }

  buildSlackBlocks(eventType, data) {
    // Rich Slack message formatting
    return [
      {
        type: 'section',
        text: {
          type: 'mrkdwn',
          text: `*${eventType.toUpperCase()}*\n${JSON.stringify(data, null, 2)}`
        }
      }
    ];
  }

  // Digest: batch P4 notifications and send hourly/daily
  async processDigest(channel, recipient) {
    const client = new MongoClient(this.config.mongoUri);
    try {
      await client.connect();
      const db = client.db('notifications');
      const pending = await db.collection('digest_queue').find({
        recipient_id: recipient.id,
        channel,
        sent: false
      }).toArray();

      if (pending.length === 0) return;

      const digestContent = pending.map(n => `• ${n.message}`).join('\n');
      await this.send(channel, recipient, 'digest', { content: digestContent, count: pending.length });

      // Mark as sent
      await db.collection('digest_queue').updateMany(
        { _id: { $in: pending.map(n => n._id) } },
        { $set: { sent: true, sent_at: new Date() } }
      );
    } finally {
      await client.close();
    }
  }

  async logNotification(event, channels, results) {
    const client = new MongoClient(this.config.mongoUri);
    try {
      await client.connect();
      await client.db('notifications').collection('audit_log').insertOne({
        event_type: event.type,
        priority: event.priority,
        data: event.data,
        channels,
        results,
        timestamp: new Date()
      });
    } finally {
      await client.close();
    }
  }
}

// Usage example
const service = new NotificationService({
  twilioSid: process.env.TWILIO_SID,
  twilioToken: process.env.TWILIO_TOKEN,
  twilioFrom: process.env.TWILIO_FROM,
  pagerdutyKey: process.env.PAGERDUTY_KEY,
  defaultSlackWebhook: process.env.SLACK_WEBHOOK,
  mongoUri: process.env.MONGO_URI,
  templates: {
    payment_failed: {
      sms: 'Your payment of {{amount}} failed. Update your card: {{update_link}}',
      slack: '⚠️ Payment failed for {{customer_name}} ({{amount}}). Order #{{order_id}}',
      email: { subject: 'Action needed: Payment failed', html: '<p>...</p>', text: '...' }
    }
  }
});

// Trigger a notification
service.notify({
  type: 'payment_failed',
  priority: 'P1',
  data: { customer_name: 'Acme Corp', amount: '$299', order_id: '12345', update_link: 'https://...' },
  recipients: [{ id: 'user_123', phone: '+15551234567', email: 'billing@acme.com' }]
});
```

---

## Step By Step Implementation (n8n)

**Step 1: Event Ingestion Webhook**
- Create a single n8n webhook that all services POST events to
- Standardize event schema: `{ type, priority, data, recipients }`

**Step 2: Priority Router**
- Switch node on `priority` field
- P1 branch: SMS + Slack + optionally PagerDuty
- P2 branch: Slack + Email
- P3 branch: Email only
- P4 branch: Add to digest queue in MongoDB

**Step 3: Template Renderer (Code Node)**
- Load template from MongoDB by `event.type`
- Replace `{{variables}}` with event data
- Return channel-specific rendered messages

**Step 4: Channel Sender Nodes**
- Twilio node for SMS
- HTTP Request to Slack webhook
- Postmark/SendGrid for email
- HTTP Request to PagerDuty Events API

**Step 5: Throttle Check (Code Node)**
- Before sending, check MongoDB `throttle_log` for same event within last 15 minutes
- If found: skip (or add to digest queue for later)
- If not found: insert throttle record, proceed

**Step 6: Audit Logger**
- After send: MongoDB insert to `notification_audit` collection
- Fields: event_type, channels, recipients, status, timestamp

**Step 7: Digest Processor (hourly/daily scheduler)**
- Query `digest_queue` for unsent P4 notifications
- Group by recipient
- Send one email/Slack message per recipient with all pending items
- Mark all as sent

---

## Practice Exercises

1. **Basic**: Build a webhook that accepts a notification event `{ type, message, channel }` and routes it to either email or Slack based on the channel field.

2. **Intermediate**: Add throttling — the same notification type for the same user should not fire more than once per 15 minutes. Store throttle state in MongoDB.

3. **Advanced**: Build a full priority routing system with 4 priority levels. P1 goes to SMS + Slack. P2 goes to Slack + email. P3 email only. P4 goes into a digest queue and is sent as a batched daily email.

4. **Templates**: Build a template system that stores message templates in MongoDB by event type and channel. The notification router fetches the right template and fills in variables from the event data.

5. **User Preferences**: Build a notification preferences system where each user can set which channels they want for which event types. The router should check preferences before sending to each channel.

---

## Interview Questions

**Q: How do you prevent notification spam?**
A: Implement throttling at the event+recipient level (no more than N notifications of the same type to the same recipient within a time window). Implement digest patterns for low-priority notifications (batch them). Allow users to set frequency preferences. Use deduplication keys to detect and skip duplicate events.

**Q: What is the difference between a push notification and an in-app notification?**
A: Push notifications are delivered by the mobile OS to the device even when the app is not open (using APNs for iOS, FCM for Android). They require explicit user permission. In-app notifications appear only when the user has the app open — they're typically stored in a database and shown when the user visits a specific screen.

**Q: How do you handle notification delivery failures?**
A: For critical notifications (P1/P2): implement retry with exponential backoff. After exhausting retries, escalate via a different channel (if email fails, try SMS). For all notifications: log the failure with the error. For P1: alert the on-call engineer about the notification system failure itself.

**Q: How do you design notification preferences?**
A: Store preferences per user per event category per channel in your database. At send time, look up preferences before routing. Provide defaults that are safe to override. Distinguish between notification categories (system alerts vs marketing) — users should not be able to disable critical system notifications.

---

## Common Mistakes

- Sending every event at the same priority — alert fatigue means critical ones get ignored
- No throttling — duplicate events creating notification floods
- Hardcoding notification logic in application code — should be centralized in a notification service
- Not logging notifications — impossible to audit or debug delivery issues
- Sending too many channels for low-priority events — overkill
- Not testing with real phone numbers and real email clients before going live
- Ignoring time zones — a "9am" notification should be 9am in the recipient's time zone

---

## Best Practices

- Centralize notification logic in a dedicated service or n8n workflow
- Define priority levels upfront and enforce them consistently
- Implement throttling for every channel and event type
- Log every notification attempt with outcome
- Respect user time zones for time-based notifications
- Allow users to manage notification preferences
- Test every channel with real recipients before deploying
- Use templates stored in a database, not hardcoded in workflow logic

---

## Further Reading

- Twilio SMS API documentation — twilio.com/docs/sms
- Slack Block Kit Builder — app.slack.com/block-kit-builder
- Firebase Cloud Messaging docs — firebase.google.com/docs/cloud-messaging
- PagerDuty Events API v2 — developer.pagerduty.com
- "Building Microservices" by Sam Newman — chapter on event-driven architecture
- n8n notification workflow templates

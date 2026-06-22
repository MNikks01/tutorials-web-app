# Enterprise Project: Complete SaaS Automation Platform

## Overview

Build a full automation backbone for a SaaS product — covering user onboarding, billing lifecycle, customer support routing, internal notifications, usage analytics, and multi-tenant workflow isolation. This project ties together everything from the earlier sections into a production-grade system.

## Requirements

### Functional
- Automated user onboarding sequences (welcome email → product tour prompt → check-in at day 3/7/14)
- Billing lifecycle: trial expiry warnings, payment failure retries, plan upgrade/downgrade sync
- Support ticket routing: classify by urgency and topic, assign to the right team, escalate SLA breaches
- Internal notifications: new signup alerts, churn risk alerts, milestone celebrations
- Usage analytics pipeline: aggregate daily active users, feature adoption, export to dashboard

### Non-Functional
- Handle 500+ signups/day without backlog
- 99.9% uptime on critical billing workflows
- Credential isolation per tenant (for white-label resellers)
- Full execution audit trail for SOC2

### Tools
- **n8n** (self-hosted, queue mode) — orchestration engine
- **Stripe** — billing and subscriptions
- **Intercom** — in-app messaging and support
- **PostHog** — product analytics events
- **PostgreSQL** — primary data store
- **SendGrid** — transactional email
- **Slack** — internal team alerts
- **Redis** — queue backend + caching

## Architecture

```
┌─────────────────────────────────────────────────────────────────┐
│                    SaaS Automation Platform                       │
│                                                                   │
│  External Events                 n8n Cluster                      │
│  ┌──────────┐                   ┌─────────────────────────┐      │
│  │ Stripe   │──webhook──────────▶                         │      │
│  │ Webhooks │                   │  ┌───────┐  ┌────────┐ │      │
│  ├──────────┤                   │  │ Main  │  │Worker 1│ │      │
│  │ Intercom │──webhook──────────▶  │ (UI + │  │        │ │      │
│  │ Webhooks │                   │  │ hooks)│  ├────────┤ │      │
│  ├──────────┤                   │  └───┬───┘  │Worker 2│ │      │
│  │ PostHog  │──webhook──────────▶      │      └────────┘ │      │
│  │ Events   │                   │      ▼                  │      │
│  ├──────────┤                   │  ┌────────┐            │      │
│  │ App      │──webhook──────────▶  │ Redis  │            │      │
│  │ Backend  │                   │  │ Queue  │            │      │
│  └──────────┘                   │  └────────┘            │      │
│                                 └───────────┬────────────┘      │
│                                             │                    │
│  Destinations                               │                    │
│  ┌──────────┐  ┌──────────┐  ┌──────────┐  │                   │
│  │ SendGrid │  │  Slack   │  │PostgreSQL│◀─┘                   │
│  │ (email)  │  │ (alerts) │  │ (logs)   │                      │
│  └──────────┘  └──────────┘  └──────────┘                      │
└─────────────────────────────────────────────────────────────────┘
```

## Workflow Breakdown

### 1. User Onboarding Sequence

```
Trigger: App backend POST /webhook/new-signup
    │
    ▼
┌──────────────┐
│ Parse signup │─── Extract: name, email, plan, company
│ payload      │
└──────┬───────┘
       │
       ▼
┌──────────────┐
│ Create       │─── Intercom: createContact + tag "new-user"
│ Intercom     │    Stripe: createCustomer + attach plan
│ + Stripe     │    PostHog: identify user
└──────┬───────┘
       │
       ▼
┌──────────────┐
│ Welcome      │─── SendGrid: template "welcome" with name, login link
│ Email        │
└──────┬───────┘
       │
       ▼
┌──────────────┐
│ Wait 3 days  │─── n8n Wait node (resume at timestamp)
└──────┬───────┘
       │
       ▼
┌──────────────┐
│ Check        │─── PostHog API: has user completed key action?
│ Activation   │
└──┬───────┬───┘
   │       │
  Yes      No
   │       │
   ▼       ▼
┌──────┐ ┌──────────────┐
│ Skip │ │ Nudge email  │─── SendGrid: "Need help getting started?"
└──────┘ │ + Intercom   │    Intercom: trigger in-app message
         │ message      │
         └──────┬───────┘
                │
                ▼
         ┌──────────────┐
         │ Wait 4 more  │─── Day 7 check-in
         │ days         │
         └──────┬───────┘
                │
                ▼
         ┌──────────────┐
         │ Day 7 check  │─── Repeat activation check
         │ + Day 14     │    Branch: active → celebration email
         │              │            inactive → churn risk alert to Slack
         └──────────────┘
```

**n8n Implementation:**

```json
{
  "nodes": [
    {
      "name": "Webhook - New Signup",
      "type": "n8n-nodes-base.webhook",
      "parameters": {
        "path": "new-signup",
        "httpMethod": "POST",
        "responseMode": "onReceived",
        "responseCode": 200
      }
    },
    {
      "name": "Create Stripe Customer",
      "type": "n8n-nodes-base.httpRequest",
      "parameters": {
        "url": "https://api.stripe.com/v1/customers",
        "method": "POST",
        "authentication": "predefinedCredentialType",
        "body": {
          "email": "={{ $json.email }}",
          "name": "={{ $json.name }}",
          "metadata[plan]": "={{ $json.plan }}"
        }
      }
    },
    {
      "name": "Send Welcome Email",
      "type": "n8n-nodes-base.sendGrid",
      "parameters": {
        "to": "={{ $json.email }}",
        "templateId": "d-abc123welcome",
        "dynamicData": {
          "name": "={{ $json.name }}",
          "loginUrl": "https://app.yourproduct.com/login"
        }
      }
    },
    {
      "name": "Wait 3 Days",
      "type": "n8n-nodes-base.wait",
      "parameters": {
        "amount": 3,
        "unit": "days"
      }
    }
  ]
}
```

### 2. Billing Lifecycle Automation

```
Stripe Webhooks:
┌──────────────────────────────────────────────┐
│                                              │
│  invoice.payment_failed                      │
│  ├── Attempt 1: Email "payment failed"       │
│  ├── Wait 3 days                             │
│  ├── Attempt 2: Email "action required"      │
│  ├── Wait 4 days                             │
│  └── Attempt 3: Email "account suspension"   │
│       + Slack alert to success team          │
│                                              │
│  customer.subscription.trial_will_end        │
│  ├── 3 days before: "Trial ending soon"      │
│  └── 1 day before: "Last chance" + CTA       │
│                                              │
│  customer.subscription.updated               │
│  ├── Upgrade: celebration email + Slack      │
│  └── Downgrade: retention offer email        │
│                                              │
│  customer.subscription.deleted               │
│  ├── Churn survey email                      │
│  ├── Update Intercom tags                    │
│  └── Slack alert to leadership               │
└──────────────────────────────────────────────┘
```

**Stripe Webhook Handler (n8n):**

```javascript
// Code node: Route Stripe events
const event = $json.body;
const type = event.type;
const data = event.data.object;

const routes = {
  'invoice.payment_failed': 'payment_failure',
  'customer.subscription.trial_will_end': 'trial_ending',
  'customer.subscription.updated': 'plan_changed',
  'customer.subscription.deleted': 'churned'
};

return [{
  json: {
    route: routes[type] || 'unknown',
    customer_email: data.customer_email || data.email,
    customer_id: data.customer,
    subscription_id: data.id || data.subscription,
    amount: data.amount_due,
    plan: data.plan?.nickname,
    event_type: type,
    timestamp: new Date().toISOString()
  }
}];
```

### 3. Support Ticket Routing

```
Intercom Webhook: new conversation
    │
    ▼
┌──────────────┐
│ AI Classify  │─── OpenAI: classify urgency (P1-P4) and topic
│ Ticket       │    (billing, technical, feature-request, bug)
└──────┬───────┘
       │
       ▼
┌──────────────┐
│ Switch on    │
│ urgency      │
└──┬──┬──┬──┬──┘
   │  │  │  │
  P1  P2 P3 P4
   │  │  │  │
   ▼  │  │  │
 Slack│  │  │──▶ Queue for batch review
 page │  │
 on-  │  │──▶ Assign to topic specialist
 call │
      │──▶ Standard assignment + SLA timer
      │
      ▼
  Immediate Slack alert + assign to on-call

SLA Monitoring (separate workflow):
  Schedule: every 15 min
  ├── Query open tickets past SLA
  ├── Escalate: reassign + Slack alert
  └── Log SLA breach to PostgreSQL
```

**AI Classification Prompt:**

```
You are a support ticket classifier. Analyze the customer message and return JSON.

Categories: billing, technical, bug, feature-request, account, other
Urgency levels:
- P1: Service down, data loss, security issue
- P2: Major feature broken, blocking work
- P3: Minor issue, workaround exists
- P4: Question, feature request, feedback

Customer message: {{$json.body}}

Return: { "category": "...", "urgency": "P1|P2|P3|P4", "summary": "one line" }
```

### 4. Usage Analytics Pipeline

```
Schedule: Daily at 2 AM UTC
    │
    ▼
┌──────────────┐
│ PostHog API  │─── Fetch: DAU, feature events, session counts
│ Query        │    Date range: yesterday
└──────┬───────┘
       │
       ▼
┌──────────────┐
│ Aggregate    │─── Code node: group by plan, calculate
│ Metrics      │    retention %, feature adoption %, avg session
└──────┬───────┘
       │
       ▼
┌──────────────┐
│ Store in     │─── PostgreSQL: INSERT INTO daily_metrics
│ PostgreSQL   │
└──────┬───────┘
       │
       ▼
┌──────────────┐
│ Check        │─── IF: churn_risk_score > threshold
│ Thresholds   │
└──┬───────┬───┘
   │       │
  Alert    OK
   │       │
   ▼       ▼
 Slack   Continue
 #churn-
 alerts
       │
       ▼
┌──────────────┐
│ Weekly       │─── Every Monday: compile week's metrics
│ Report       │    Send to Slack #metrics + email to leadership
│ (Mon only)   │
└──────────────┘
```

### 5. Internal Notification Hub

```
All workflows feed into a central notification workflow:

┌────────────┐
│ New Signup  │──┐
├────────────┤  │
│ Churn Risk │──┤    ┌──────────────────────┐
├────────────┤  ├───▶│ Notification Router  │
│ SLA Breach │──┤    │                      │
├────────────┤  │    │ Switch on type:      │
│ Plan Change│──┤    │ • new-signup → #wins │
├────────────┤  │    │ • churn → #alerts    │
│ Milestone  │──┘    │ • sla → #support     │
└────────────┘       │ • revenue → #revenue │
                     └──────────────────────┘
```

## Multi-Tenant Isolation

For white-label resellers, each tenant gets:

```
Tenant Config (PostgreSQL table):
┌─────────────┬────────────┬──────────────┬─────────────┐
│ tenant_id   │ name       │ stripe_key   │ sendgrid_key│
├─────────────┼────────────┼──────────────┼─────────────┤
│ tenant_001  │ Acme Corp  │ sk_live_xxx  │ SG.xxx      │
│ tenant_002  │ Beta Inc   │ sk_live_yyy  │ SG.yyy      │
└─────────────┴────────────┴──────────────┴─────────────┘

Workflow receives tenant_id in webhook payload
  → Code node fetches tenant config from DB
  → HTTP Request nodes use tenant-specific API keys
  → All logs tagged with tenant_id for isolation
```

## Testing Strategy

| Test Type | What | How |
|-----------|------|-----|
| **Unit** | Individual nodes process data correctly | Pin test data, execute single nodes |
| **Integration** | Stripe webhook → full onboarding flow | Stripe test mode, send test webhooks |
| **Load** | 500 concurrent signups | Use `artillery` or `k6` against webhook endpoint |
| **Failure** | Stripe API down | Mock 500 responses, verify retry + alert |
| **SLA** | Ticket escalation timing | Create test ticket, verify escalation fires on schedule |

**Load test script (k6):**
```javascript
import http from 'k6/http';
import { check } from 'k6';

export const options = {
  vus: 50,
  duration: '5m',
};

export default function () {
  const payload = JSON.stringify({
    name: `Test User ${__VU}-${__ITER}`,
    email: `test-${__VU}-${__ITER}@example.com`,
    plan: 'starter',
    company: 'Load Test Inc'
  });

  const res = http.post('https://n8n.yourcompany.com/webhook/new-signup', payload, {
    headers: { 'Content-Type': 'application/json' },
  });

  check(res, { 'status is 200': (r) => r.status === 200 });
}
```

## Deployment

```yaml
# docker-compose.prod.yml
version: '3.8'
services:
  n8n-main:
    image: docker.n8n.io/n8nio/n8n:latest
    restart: always
    ports:
      - "5678:5678"
    environment:
      - EXECUTIONS_MODE=queue
      - QUEUE_BULL_REDIS_HOST=redis
      - DB_TYPE=postgresdb
      - DB_POSTGRESDB_HOST=postgres
      - DB_POSTGRESDB_DATABASE=n8n
      - DB_POSTGRESDB_USER=n8n
      - DB_POSTGRESDB_PASSWORD=${DB_PASS}
      - N8N_ENCRYPTION_KEY=${ENC_KEY}
      - WEBHOOK_URL=https://n8n.yourcompany.com/
      - N8N_METRICS=true
    depends_on:
      - postgres
      - redis

  n8n-worker:
    image: docker.n8n.io/n8nio/n8n:latest
    restart: always
    command: worker
    environment:
      - EXECUTIONS_MODE=queue
      - QUEUE_BULL_REDIS_HOST=redis
      - DB_TYPE=postgresdb
      - DB_POSTGRESDB_HOST=postgres
      - DB_POSTGRESDB_DATABASE=n8n
      - DB_POSTGRESDB_USER=n8n
      - DB_POSTGRESDB_PASSWORD=${DB_PASS}
      - N8N_ENCRYPTION_KEY=${ENC_KEY}
    deploy:
      replicas: 3
    depends_on:
      - postgres
      - redis

  postgres:
    image: postgres:16-alpine
    restart: always
    environment:
      - POSTGRES_USER=n8n
      - POSTGRES_PASSWORD=${DB_PASS}
      - POSTGRES_DB=n8n
    volumes:
      - pgdata:/var/lib/postgresql/data

  redis:
    image: redis:7-alpine
    restart: always

volumes:
  pgdata:
```

## Monitoring

Key metrics to track:
- **Onboarding completion rate** — % of signups who complete activation by day 7
- **Billing workflow success rate** — % of Stripe events processed without error
- **Support classification accuracy** — sample and review AI classifications weekly
- **SLA compliance** — % of tickets resolved within SLA target
- **Queue depth** — Redis queue length (alert if > 100 pending)

## Common Issues

1. **Stripe webhook replay** — Stripe retries failed webhooks. Use idempotency keys (event ID) to avoid double-processing.
2. **Wait node persistence** — Wait nodes store state in the DB. If you redeploy n8n, pending waits resume — but only if you keep the same DB.
3. **Intercom rate limits** — 83 requests/10 seconds. Use Loop Over Items with batch size 10 and 2-second delays.
4. **PostHog query timeouts** — Large date ranges time out. Query one day at a time and aggregate in n8n.

## Extensions

- Add NPS survey automation (day 30, day 90)
- Build a cohort analysis workflow that compares onboarding variants
- Create a revenue forecasting workflow using Stripe MRR data
- Add PagerDuty integration for P1 support tickets

## Further Reading

- [Stripe Webhooks Best Practices](https://stripe.com/docs/webhooks/best-practices)
- [Intercom API Reference](https://developers.intercom.com/docs)
- [PostHog API](https://posthog.com/docs/api)
- [n8n Queue Mode](https://docs.n8n.io/hosting/scaling/queue-mode/)

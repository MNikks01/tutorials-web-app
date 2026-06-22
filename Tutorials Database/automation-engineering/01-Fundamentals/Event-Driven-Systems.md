# Event-Driven Systems

## Concept Explanation

An event-driven system is one where the flow of the program is determined by events — things that happen — rather than by a sequential, top-to-bottom execution model.

An **event** is a record that something happened: "an order was placed," "a file was uploaded," "a user clicked buy," "a payment failed," "a temperature sensor exceeded 80°C." Events are facts about the past. They are immutable — once something happened, you can't un-happen it.

The fundamental shift in event-driven thinking:

- **Traditional (imperative)**: "Do A, then do B, then do C."
- **Event-driven**: "When A happens, do B. When C happens, do D. When B and D both happened, do E."

This is the architectural foundation of all modern automation systems. Every automation tool — Zapier, Make, n8n, Temporal, AWS Step Functions — is built on event-driven principles.

### Core Components

1. **Event**: Something that happened. Has a type, timestamp, and payload.
2. **Event Producer**: The system that generates events (your app, a sensor, a webhook source).
3. **Event Consumer**: The system that reacts to events (your automation, a function, a service).
4. **Event Broker**: The system that routes events from producers to consumers (Kafka, RabbitMQ, AWS EventBridge, Redis Streams).
5. **Trigger**: In automation terms, the event that starts a workflow.
6. **Action**: The work performed in response to an event.
7. **Condition**: Logic that filters events ("only act on events where amount > 1000").

---

## Internal Working

### How Automation Tools Process Events

When a Zapier zap fires, here is the actual execution sequence:

```
1. EVENT INGESTION
   Zapier's trigger listener receives the event
   (via webhook POST, or polling the source API every 5-15 min)
   
2. EVENT VALIDATION
   Is the payload valid JSON?
   Does it match the expected schema?
   Is it from an authorized source (webhook secret check)?
   
3. EVENT DEDUPLICATION
   Has this event ID been seen before?
   If yes: discard (prevent duplicate processing)
   If no: mark as seen, continue
   
4. EVENT QUEUEING
   Push event to internal processing queue
   (Zapier uses a distributed queue internally)
   
5. CONDITION EVALUATION
   Evaluate filter conditions
   "Is this.status === 'paid'?"
   If condition fails: stop processing, log "filtered"
   
6. ACTION EXECUTION
   Execute each action step in sequence
   Each action = an HTTP call to an external API
   
7. STATE TRACKING
   Update workflow run record with step results
   
8. ERROR HANDLING
   If a step fails: retry with backoff (up to 3x)
   If all retries fail: mark as error, send alert
   
9. COMPLETION LOGGING
   Record: event ID, timestamp, duration, result, each step result
```

### The Event Loop

JavaScript's event loop is the micro-level implementation of the same concept:

```
CALL STACK          EVENT QUEUE         WEB APIS
─────────           ─────────────       ──────────────
main()              [callback1]         setTimeout(cb, 100)
processOrder()      [callback2]         fetch(url)
─────────           [callback3]         XMLHttpRequest
                    [callback4]

JavaScript runtime runs this loop continuously:
1. Execute everything on the call stack
2. When call stack is empty, check event queue
3. If event queue has items, move first item to call stack
4. Execute it
5. Repeat
```

This is why Node.js can handle thousands of concurrent connections with a single thread — it never blocks; it just adds callbacks to the event queue.

---

## Visual Diagram (ASCII Art)

### Event-Driven Architecture Overview

```
┌─────────────────────────────────────────────────────────────────┐
│                    EVENT-DRIVEN ARCHITECTURE                     │
│                                                                 │
│  PRODUCERS                  BROKER                 CONSUMERS    │
│  ─────────                 ────────                ─────────    │
│                                                                 │
│ ┌──────────┐              ┌──────────┐           ┌──────────┐  │
│ │  Your    │──[order.    │          │──────────▶│  Order   │  │
│ │  App     │   placed]──▶│  EVENT   │           │ Processor│  │
│ └──────────┘              │          │           └──────────┘  │
│                           │  BROKER  │                          │
│ ┌──────────┐              │          │           ┌──────────┐  │
│ │  Stripe  │──[payment.  │ (Kafka / │──────────▶│  Email   │  │
│ │ Webhook  │   failed]──▶│ SQS /   │           │  Sender  │  │
│ └──────────┘              │ RabbitMQ│           └──────────┘  │
│                           │ /Redis) │                          │
│ ┌──────────┐              │          │           ┌──────────┐  │
│ │  IoT     │──[temp.     │          │──────────▶│ Analytics│  │
│ │  Sensor  │   exceeded]▶│          │           │ Service  │  │
│ └──────────┘              └──────────┘           └──────────┘  │
│                                                                 │
│  Events flow ONE WAY: Producer → Broker → Consumer(s)          │
│  Multiple consumers can react to the SAME event                 │
└─────────────────────────────────────────────────────────────────┘
```

### Pub/Sub Pattern (Publish-Subscribe)

```
PUBLISHER                    TOPIC/CHANNEL               SUBSCRIBERS

App publishes             ┌─────────────────┐         ┌─────────────┐
"order.placed" event      │                 │────────▶│ Inventory   │
         │                │  order.placed   │         │ Service     │
         └───────────────▶│     (topic)     │────────▶│ Email       │
                          │                 │         │ Service     │
                          └─────────────────┘────────▶│ Analytics   │
                                                      │ Service     │
                                                      └─────────────┘

ALL subscribers receive the SAME event independently.
They don't know about each other.
Publisher doesn't know who is listening.
```

### Event Queue vs Pub/Sub

```
QUEUE (Point-to-Point)            PUB/SUB (Broadcast)
──────────────────────            ────────────────────

Producer                          Publisher
  │                                 │
  ▼                                 ▼
[Event Queue]                   [Topic/Channel]
  │                               │      │      │
  ▼                               ▼      ▼      ▼
ONE consumer                  Sub A  Sub B  Sub C
gets the message              ALL get a copy

Use case: task queues,        Use case: notifications,
job processing, work          event broadcasting,
distribution                  real-time updates
```

### Webhook Flow (How External Events Enter Your System)

```
EXTERNAL SERVICE                YOUR SYSTEM
(Stripe, GitHub, etc.)          (Your automation)

1. Event occurs                 
   (payment processed)          

2. Service sends HTTP POST ────────────────────▶ 3. Webhook endpoint
   to your URL                                     receives request
   with event payload

4. Validate signature ◀─────────────────────────
   (HMAC-SHA256)

5. Add to queue ────────────────────────────────▶ Queue stores event

6. Send 200 OK ◀────────────────────────────────  
   immediately
   (don't wait to process!)

7. Worker dequeues and processes
   asynchronously

```

### Event Conditions and Branching

```
EVENT: new_support_ticket
  │
  │  payload: {
  │    priority: "high",
  │    type: "billing",
  │    sentiment: -0.8,
  │    customer_tier: "enterprise"
  │  }
  │
  ▼
┌─────────────────────────────────────┐
│         CONDITION EVALUATION         │
│                                     │
│  C1: priority === "high"?      YES  │
│  C2: customer_tier === "enterprise"?YES  │
│  C3: sentiment < -0.5?         YES  │
│                                     │
│  RESULT: ALL conditions met → "CRITICAL"│
└──────────────────┬──────────────────┘
                   │
         ┌─────────┴──────────┐
         │                    │
         ▼                    ▼
  [Page on-call CSM]   [Alert VP Customer
  immediately          Success immediately]
         │
         ▼
  [Create P1 ticket in Jira]
         │
         ▼
  [Schedule callback in 30 min]
```

---

## Real World Example

### GitHub Push → CI/CD Pipeline (Pure Event-Driven)

```
Developer pushes code to main branch
           │
           ▼ (GitHub generates a "push" event)
┌──────────────────────────────────────┐
│  GitHub Webhook                      │
│  POST https://ci.yourcompany.com/    │
│  /webhook/github                     │
│                                      │
│  payload: {                          │
│    ref: "refs/heads/main",           │
│    commits: [...],                   │
│    repository: { name: "myapp" },    │
│    pusher: { name: "alice" }         │
│  }                                   │
└──────────────────────────────────────┘
           │
           ▼
[Validate webhook signature] ← X-Hub-Signature-256
           │
           ▼
[Filter: is this branch 'main'?]
           │ YES
           ▼
[Add to build queue]
           │
           ▼ (worker picks up job)
[Run test suite]
     │          │
   PASS        FAIL
     │          │
     ▼          ▼
[Run security  [Post failure status
 scan]          to GitHub PR]
     │          │
   PASS        └──▶ [Notify Alice via Slack]
     │
     ▼
[Build Docker image]
     │
     ▼
[Push to container registry]
     │
     ▼
[Deploy to staging] ──▶ [Smoke tests] ──▶ PASS ──▶ [Deploy to production]
                                              └──▶ FAIL ──▶ [Rollback + Alert]
```

Every step was triggered by an event from the previous step. No human clicked anything after the initial `git push`.

---

## Business Example

### Real-Time Customer Health Monitoring

A SaaS company monitors customer health using event-driven automation:

```
EVENTS EMITTED BY YOUR APP:
─────────────────────────
• user.login               (every login)
• feature.used             (every feature interaction)
• api.error                (every API error a customer hits)
• payment.failed           (billing failure)
• support.ticket.created   (new support request)
• user.inactive            (30 days without login)

EVENT CONSUMERS (running in parallel):
──────────────────────────────────────

Consumer A: Health Score Calculator
  LISTENS TO: all events from above
  ACTION: Recalculates customer health score in real-time
  • +5 for feature.used
  • -10 for api.error  
  • -30 for payment.failed
  • -50 for user.inactive
  Updates CRM with new score

Consumer B: Churn Risk Detector
  LISTENS TO: health score update events
  ACTION: If health score drops below 40 → create churn risk alert
  → Notify CSM in Slack
  → Schedule check-in call in calendar

Consumer C: Revenue Protection
  LISTENS TO: payment.failed
  ACTION: Immediately:
  → Send payment update email to customer
  → Flag account in billing system
  → If not resolved in 7 days: suspend account (with grace period email)

Consumer D: Product Analytics
  LISTENS TO: feature.used
  ACTION: Update usage analytics dashboard in real-time
  → Alert product team if new feature adoption > threshold

ALL CONSUMERS react to the SAME events independently.
Adding a new consumer doesn't change the producer.
```

---

## Technical Example

### Building an Event-Driven Webhook System in Node.js

```javascript
import express from 'express';
import crypto from 'crypto';
import { Queue } from 'bullmq';

const app = express();
const eventQueue = new Queue('events', { connection: redisConnection });

// Step 1: Receive webhook event
app.post('/webhooks/:source', 
  express.raw({ type: 'application/json' }),
  async (req, res) => {
    const source = req.params.source; // 'stripe', 'github', 'shopify', etc.
    
    // Step 2: Validate webhook signature (security critical!)
    const isValid = validateSignature(source, req);
    if (!isValid) {
      return res.status(401).json({ error: 'Invalid signature' });
    }
    
    // Step 3: Parse payload
    const event = JSON.parse(req.body);
    
    // Step 4: Create normalized event record
    const normalizedEvent = {
      id: event.id || crypto.randomUUID(),
      source,
      type: `${source}.${event.type}`,
      timestamp: new Date().toISOString(),
      payload: event,
      receivedAt: Date.now()
    };
    
    // Step 5: Enqueue immediately (do NOT process synchronously)
    await eventQueue.add(normalizedEvent.type, normalizedEvent, {
      jobId: normalizedEvent.id,  // idempotency: same ID = same job
      attempts: 3,
      backoff: { type: 'exponential', delay: 1000 }
    });
    
    // Step 6: Respond immediately (webhook sources timeout after ~5s)
    res.status(200).json({ received: true, eventId: normalizedEvent.id });
  }
);

// Signature validation per source
function validateSignature(source, req) {
  switch(source) {
    case 'stripe':
      const stripeSignature = req.headers['stripe-signature'];
      return verifyStripeSignature(req.body, stripeSignature, process.env.STRIPE_SECRET);
    
    case 'github':
      const githubSignature = req.headers['x-hub-signature-256'];
      const expectedSig = `sha256=${crypto.createHmac('sha256', process.env.GITHUB_SECRET)
        .update(req.body).digest('hex')}`;
      return crypto.timingSafeEqual(
        Buffer.from(githubSignature),
        Buffer.from(expectedSig)
      );
    
    default:
      return false;
  }
}

// Step 7: Event consumers (workers)
// Each consumer registers interest in specific event types

class OrderEventConsumer {
  async processEvent(event) {
    switch(event.type) {
      case 'stripe.payment_intent.succeeded':
        await this.handlePaymentSuccess(event.payload);
        break;
      case 'stripe.payment_intent.payment_failed':
        await this.handlePaymentFailure(event.payload);
        break;
    }
  }
  
  async handlePaymentSuccess(payload) {
    const orderId = payload.metadata.orderId;
    await db.orders.updateOne(
      { id: orderId },
      { $set: { status: 'paid', paidAt: new Date() } }
    );
    await fulfillmentQueue.add('fulfill-order', { orderId });
    await emailService.sendConfirmation(orderId);
  }
}
```

---

## Step By Step Tutorial

### Building an Event-Driven Automation from Scratch

**Step 1: Define your events**
List every meaningful thing that can happen in your system. Use past tense noun phrases:
- `order.placed`
- `payment.failed`
- `user.registered`
- `file.uploaded`

Convention: `{noun}.{past_tense_verb}` — e.g., `invoice.processed`, not `process_invoice`.

**Step 2: Define event schema**
Every event should have a consistent structure:
```json
{
  "id": "evt_abc123",
  "type": "order.placed",
  "timestamp": "2025-06-01T12:00:00Z",
  "source": "shopify",
  "version": "1.0",
  "payload": { ... event-specific data ... }
}
```

**Step 3: Set up your webhook receiver**
- Create an Express endpoint
- Validate incoming signatures
- Respond with 200 immediately
- Queue the event for async processing

**Step 4: Implement event routing**
Build a router that maps event types to handler functions:
```javascript
const eventHandlers = {
  'order.placed': [orderHandler, analyticsHandler, emailHandler],
  'payment.failed': [billingHandler, notificationHandler],
};
```

**Step 5: Implement handlers idempotently**
Every handler must be safe to run twice with the same event. Use the event ID to check if it was already processed:
```javascript
const alreadyProcessed = await db.processedEvents.findOne({ eventId: event.id });
if (alreadyProcessed) return; // Skip
```

**Step 6: Add retry logic**
Use a queue with retry support (BullMQ, SQS, etc.). Configure:
- Max attempts: 3-5
- Backoff: exponential (1s, 2s, 4s)
- Dead letter queue for permanently failed events

**Step 7: Add observability**
Log every event received, routed, processed, and failed. Build a dashboard showing:
- Events received per minute
- Processing lag (time from receipt to completion)
- Error rate by event type

---

## Practice Exercises

**Exercise 1 — Event schema design**
Design the event schema for an e-commerce system. Define at least 8 events with full JSON schema (id, type, timestamp, payload fields). Consider: order lifecycle, payment, inventory, shipping, returns.

**Exercise 2 — Consumer design**
For the event `user.trial_expiring` (fired 7 days before trial ends), design 4 different consumers that would each react to this event differently. What does each consumer do?

**Exercise 3 — Webhook receiver**
Implement a Node.js/Express webhook endpoint that:
- Receives POST requests
- Validates a `X-Signature` header (use HMAC-SHA256)
- Logs the event type and timestamp
- Returns `{ received: true }` immediately

**Exercise 4 — Pub/Sub vs Queue**
For each scenario, choose: pub/sub or queue? Justify.
1. Process one payment exactly once
2. Notify all connected browsers of a real-time price update
3. Fan out a "new article published" event to search indexer, email subscribers, and social media poster
4. Distribute job processing across 10 worker instances

**Exercise 5 — Debug an event-driven bug**
An automation is supposed to send a confirmation email when `order.placed` fires, but sometimes emails are sent twice. List 3 possible causes of duplicate events/emails and how you would fix each.

---

## Interview Questions

**Q1: What is event-driven architecture and how does it differ from request-response?**
A: In request-response (synchronous), the caller waits for the result. In event-driven (asynchronous), the producer emits an event and continues immediately. Consumers react to the event independently, at their own pace. Event-driven is more loosely coupled (producer doesn't know who consumes), more scalable (consumers can scale independently), and more resilient (events can be queued and processed later if a consumer is down). The tradeoff is increased complexity in debugging and tracing.

**Q2: What is a webhook and how does it differ from polling?**
A: A webhook is a callback — when an event occurs, the event source sends an HTTP POST to your endpoint immediately. Polling is when you periodically ask "did anything happen?" Webhooks are more efficient (no wasted requests), more real-time (seconds vs minutes), and less costly on API rate limits. Polling is simpler to implement and works when the source doesn't support webhooks.

**Q3: How do you ensure idempotency in event processing?**
A: Assign a unique ID to every event. Before processing, check if the event ID exists in a "processed events" store (Redis, database). If yes, skip. If no, process and record the ID atomically. For operations that must be exactly-once (send email, charge payment), use the event ID as an idempotency key in the downstream API call.

**Q4: What is the pub/sub pattern and when would you use it?**
A: Pub/Sub (publish-subscribe) decouples event producers from consumers. A publisher emits events to a topic without knowing who subscribes. Multiple subscribers can independently react to the same event. Use it when: multiple systems need to react to the same event, you want to add new consumers without modifying the producer, or you need to broadcast events to many recipients simultaneously.

**Q5: How do you handle event ordering guarantees?**
A: Event ordering is hard in distributed systems. Strategies: (1) partition events by key (e.g., all events for customer ID 123 go to the same partition — Kafka does this), (2) include sequence numbers in events, (3) use a single consumer per entity key to prevent out-of-order processing, (4) design consumers to be order-independent where possible (idempotent, can handle out-of-order events). Complete global ordering is expensive and often unnecessary — design for ordering within a single entity's event stream.

---

## Common Mistakes

**Mistake 1: Processing events synchronously in the webhook handler**
Doing actual work in the webhook response handler. Webhook sources have short timeouts (5-30 seconds). Long processing causes timeouts, retries, and duplicate events. Always: receive, validate, enqueue, respond 200, process asynchronously.

**Mistake 2: No signature validation**
Accepting webhook events without verifying the signature. Any attacker who knows your webhook URL can send fake events. Always validate HMAC signatures.

**Mistake 3: Not handling duplicate events**
Webhook sources retry on failure (and sometimes even on success due to network issues). Your handlers must be idempotent. A "charge customer" action without idempotency protection charges twice on retry.

**Mistake 4: No dead letter queue**
Events that consistently fail after all retries are silently dropped. Always configure a dead letter queue and monitor it. Failed events often represent real business problems that need human attention.

**Mistake 5: Tight coupling between event schema and consumers**
Consumers that break when any field in the event payload changes. Design consumers to be tolerant of schema evolution — ignore unknown fields, have defaults for missing optional fields.

---

## Best Practices

1. **Respond to webhooks immediately** — validate, enqueue, return 200, process async.
2. **Always validate signatures** — treat unvalidated webhooks as untrusted input.
3. **Design for idempotency** — every event handler must be safely re-runnable.
4. **Use a dead letter queue** — failed events should never silently disappear.
5. **Include metadata in every event** — id, type, timestamp, source, version.
6. **Use exponential backoff for retries** — don't hammer a failing downstream service.
7. **Monitor event lag** — how long from event receipt to processing completion?
8. **Schema versioning** — include a version field; consumers handle multiple schema versions gracefully.
9. **Emit events at significant state transitions** — order.placed, not order.processing_step_3.
10. **Log the full event on failure** — you need the exact payload to debug what went wrong.

---

## Further Reading

- **Books**: "Designing Event-Driven Systems" — Ben Stopford (free PDF available); "Building Event-Driven Microservices" — Adam Bellemare
- **Tools**: Apache Kafka, RabbitMQ, AWS EventBridge, AWS SQS/SNS, Redis Streams, NATS, Pulsar
- **Standards**: CloudEvents specification — a standard for event data schemas (cncf.io/projects/cloudevents)
- **Patterns**: Event Sourcing, CQRS, Saga Pattern, Outbox Pattern, Change Data Capture
- **Courses**: Confluent's Kafka learning resources (free); AWS EventBridge workshop

# n8n — Webhooks

## What Are Webhooks

A webhook is an HTTP endpoint that your n8n workflow exposes. External services call this URL to push data to your workflow in real time. Unlike polling (asking "do you have new data?"), webhooks are push-based — the service tells you immediately when something happens.

```
┌────────────────────────────────────────────────────────────┐
│                    Webhook Flow                              │
│                                                              │
│  External Service         n8n                               │
│  (Stripe, GitHub,          │                               │
│   your own app...)         │                               │
│         │                  │                               │
│         │  POST /webhook/  │                               │
│         │  abc-123-def     │                               │
│         │─────────────────▶│                               │
│         │                  │  Trigger fires                │
│         │                  │  Workflow executes            │
│         │  200 OK          │                               │
│         │◀─────────────────│                               │
│         │  (response body  │                               │
│         │   from workflow) │                               │
└────────────────────────────────────────────────────────────┘
```

---

## 1. Adding a Webhook Node

1. Open a workflow
2. Search for **Webhook** in the node panel
3. Add it as the trigger
4. Configure settings

### URL Structure

n8n generates two URLs:

```
Test URL (development):
https://your-n8n.com/webhook-test/{uuid}
Only active when you click "Listen for Test Event" in the UI.

Production URL:
https://your-n8n.com/webhook/{uuid}
Active whenever the workflow is enabled.
```

The UUID is generated when you create the node and stays fixed. You can also set a custom path.

### Custom Path

Instead of a random UUID, use a memorable path:
```
Path: /stripe/payments
URL: https://your-n8n.com/webhook/stripe/payments
```

---

## 2. HTTP Methods

The Webhook node can accept any HTTP method:

| Method | Typical use |
|---|---|
| GET | Triggering from browser URL, simple webhooks |
| POST | Most webhook integrations (Stripe, GitHub, Slack, etc.) |
| PUT | Update-style webhooks |
| PATCH | Partial update webhooks |
| DELETE | Deletion event notifications |
| HEAD | Health checks |

```
Webhook Node Settings:
  HTTP Method: POST      ← most common
  Path: /order/created
  Response Mode: Immediately (or Last Node)
  Response Code: 200
```

---

## 3. Response Modes

This is one of the most important settings. It controls when and what the webhook responds with.

### Immediately (Recommended for most cases)

n8n responds to the caller immediately with a fixed response, then continues processing asynchronously.

```
External Service → POST → n8n responds 200 immediately
                           ↓
                           workflow continues in background
```

Use when: the external service doesn't need the workflow result (Stripe payment webhook, GitHub push event, etc.)

```
Response Code: 200
Response Body: { "received": true }
```

### Using Last Node

n8n waits for the workflow to complete, then sends the last node's output as the response.

```
External Service → POST → n8n processes workflow
                           ↓
                           last node produces result
                           ↓
                           n8n responds with result
```

Use when: the caller needs the result (building an API endpoint, chatbot, etc.)

```javascript
// The last node in the workflow determines the response
// Output from the last node becomes the HTTP response body
return [{
  json: {
    status: "processed",
    orderId: orderId,
    estimatedDelivery: "2024-02-15"
  }
}];
```

**Timeout warning:** If the workflow takes longer than the caller's timeout (often 30s), they'll see a timeout error. Keep synchronous workflows fast.

### Using Respond to Webhook Node

For maximum control, use the **Respond to Webhook** node anywhere in your workflow:

```
Webhook Trigger
      │
      ▼
Process Request
      │
      ├──── [IF validation fails]
      │              │
      │              ▼
      │    Respond to Webhook
      │    Status: 400
      │    Body: { "error": "Invalid data" }
      │
      ▼
Main Processing
      │
      ▼
Respond to Webhook
  Status: 200
  Body: { "id": "{{ $json.createdId }}" }
```

---

## 4. Accessing Webhook Data

The Webhook trigger node outputs:

```javascript
{
  json: {
    headers: {
      "content-type": "application/json",
      "x-stripe-signature": "t=1234,v1=abc...",
      "user-agent": "Stripe/1.0 (+https://stripe.com/docs/webhooks)"
    },
    params: {},           // URL path parameters
    query: {              // URL query string parameters
      "source": "email"
    },
    body: {               // Request body (what you usually want)
      "id": "evt_123",
      "type": "payment_intent.succeeded",
      "data": {
        "object": {
          "amount": 2000,
          "currency": "usd"
        }
      }
    }
  },
  binary: {}  // file uploads appear here
}
```

**Accessing in expressions:**
```javascript
// Body fields (most common)
{{ $json.body.type }}
{{ $json.body.data.object.amount }}

// Headers (for authentication)
{{ $json.headers["x-stripe-signature"] }}
{{ $json.headers["authorization"] }}

// Query parameters
{{ $json.query.source }}

// Shorthand (body fields only)
{{ $json.type }}               // only works if body is the root
```

---

## 5. Authentication

Never expose a webhook URL without authentication. Anyone who knows the URL can trigger your workflow.

### Option 1: Header Authentication

Caller must send a shared secret in a header:

```
Webhook Settings:
  Authentication: Header Auth
  Credential: "My Webhook Secret"
    Header Name: X-Webhook-Secret
    Header Value: my_very_secret_value_32chars

Caller must send:
  POST /webhook/my-path
  X-Webhook-Secret: my_very_secret_value_32chars
```

### Option 2: Basic Authentication

```
Webhook Settings:
  Authentication: Basic Auth
  Username: webhook_user
  Password: random_strong_password
```

### Option 3: Verify Signature in Code Node

For services like Stripe, GitHub, or Shopify that send their own HMAC signature:

```javascript
// Code node immediately after Webhook trigger
const crypto = require('crypto');

const payload = $input.first().json.body;
const signature = $input.first().json.headers['x-stripe-signature'];
const secret = $env.STRIPE_WEBHOOK_SECRET;

// Stripe signature format: t=timestamp,v1=signature
const elements = signature.split(',');
const timestamp = elements.find(e => e.startsWith('t=')).substring(2);
const receivedSig = elements.find(e => e.startsWith('v1=')).substring(3);

const signedPayload = `${timestamp}.${JSON.stringify(payload)}`;
const expectedSig = crypto
  .createHmac('sha256', secret)
  .update(signedPayload)
  .digest('hex');

if (receivedSig !== expectedSig) {
  throw new Error('Invalid webhook signature — request rejected');
}

return $input.all(); // signature valid, continue
```

---

## 6. Handling File Uploads

The Webhook node can receive file uploads via multipart/form-data:

```javascript
// Uploaded files appear in the binary property
const file = $input.first().binary.file;

console.log(file.fileName);  // "report.pdf"
console.log(file.mimeType);  // "application/pdf"
console.log(file.fileSize);  // 24560 (bytes)

// Access binary data as buffer
const buffer = Buffer.from(file.data, 'base64');
```

---

## 7. CORS Configuration

If your webhook is called from a browser (AJAX request), you may need CORS headers:

```bash
# Environment variables for CORS
N8N_CORS_ENABLE=true
N8N_CORS_ALLOWED_ORIGINS=https://yourapp.com,https://app2.com
```

Or use the **Respond to Webhook** node with explicit CORS headers:
```javascript
// In Respond to Webhook node — set headers
Access-Control-Allow-Origin: https://yourapp.com
Access-Control-Allow-Methods: POST, GET, OPTIONS
Access-Control-Allow-Headers: Content-Type, Authorization
```

---

## 8. Rate Limiting and DDoS Protection

Put n8n behind a reverse proxy (nginx, Cloudflare) that handles rate limiting:

```nginx
# nginx rate limiting for webhook endpoints
limit_req_zone $binary_remote_addr zone=webhook:10m rate=30r/m;

location /webhook/ {
    limit_req zone=webhook burst=10 nodelay;
    proxy_pass http://n8n:5678;
}
```

---

## 9. Testing Webhooks Locally

For local development, use ngrok to expose your local n8n instance:

```bash
# Expose local n8n (running on port 5678) to the internet
ngrok http 5678

# ngrok gives you a public URL like:
# https://abc-123-xyz.ngrok.io

# Point your Stripe/GitHub/etc. webhook to:
# https://abc-123-xyz.ngrok.io/webhook-test/your-uuid
```

Or use the **n8n CLI tunnel:**
```bash
n8n start --tunnel
```

---

## 10. Common Webhook Patterns

### Stripe Payment Webhook
```
Webhook (POST /webhooks/stripe)
       │
       ▼
Code: Verify Stripe signature
       │
       ▼
Switch: by event type
  payment_intent.succeeded → Update order status
  payment_intent.failed    → Alert customer
  customer.subscription.deleted → Downgrade account
```

### GitHub Push Webhook
```
Webhook (POST /webhooks/github)
       │
       ▼
IF: branch is "main"
  │
  ▼
Trigger deploy pipeline
```

### Chatbot Webhook (synchronous)
```
Webhook (POST /chat, Response: Last Node)
       │
       ▼
AI Agent
       │
       ▼
Format Response
       │
       ▼
Respond to Webhook: 200 with AI response
```

---

## Common Mistakes

**Mistake 1: Using test URL in production**
The test URL only works when the workflow editor is open. Always use the production URL for external services.

**Mistake 2: No authentication**
An unauthenticated public webhook URL can be triggered by anyone, including attackers.

**Mistake 3: Using Response Mode "Last Node" for slow workflows**
If your workflow takes 30+ seconds, callers will time out. Use "Immediately" mode and process async.

**Mistake 4: Not handling the OPTIONS preflight for browser-side calls**
Browsers send an OPTIONS request before POST. Your webhook must respond to OPTIONS correctly or the browser blocks the request.

**Mistake 5: Forgetting to re-enable workflow after testing**
If you disabled the workflow for testing, remember to re-enable it before telling callers to use the production URL.

---

## Best Practices

1. **Always authenticate** — use at minimum a shared secret header.
2. **Verify signatures** for services that provide them (Stripe, GitHub, Slack).
3. **Respond immediately** for long-running workflows — don't make external services wait.
4. **Log all incoming webhook data** — store the raw payload to a database for debugging and replay.
5. **Use meaningful paths** — `/webhooks/stripe/payments` not `/webhook/abc123def456`.

---

## Further Reading

- [n8n Docs: Webhook node](https://docs.n8n.io/integrations/builtin/core-nodes/n8n-nodes-base.webhook/)
- [n8n Docs: Respond to Webhook](https://docs.n8n.io/integrations/builtin/core-nodes/n8n-nodes-base.respondtowebhook/)
- [Stripe webhook docs](https://stripe.com/docs/webhooks)
- [GitHub webhooks docs](https://docs.github.com/en/webhooks)

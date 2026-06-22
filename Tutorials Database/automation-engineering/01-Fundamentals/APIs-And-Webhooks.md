# APIs And Webhooks

## Concept Explanation

APIs (Application Programming Interfaces) and webhooks are the two fundamental mechanisms through which automation systems communicate with external services. Understanding both is non-negotiable for anyone building automations.

**API (REST/GraphQL/SOAP)**: A set of endpoints that your automation calls to request data or trigger actions. You initiate the communication. Pull-based. Synchronous.

**Webhook**: A callback URL that an external service calls to notify you of events. They initiate the communication. Push-based. Asynchronous.

Think of it this way:
- API = You call the restaurant to ask if your food is ready (polling)
- Webhook = The restaurant calls you when your food is ready (push notification)

Webhooks are almost always preferable for automation — they are real-time, efficient, and don't waste API rate limits. APIs are necessary for querying data, taking actions, and when webhooks aren't available.

### API Types

| Type | Format | Transport | Used By | Style |
|------|--------|-----------|---------|-------|
| REST | JSON/XML | HTTP | Most modern APIs | Resource-based |
| GraphQL | JSON | HTTP | Facebook, GitHub, Shopify | Query-based |
| SOAP | XML | HTTP/SMTP | Banking, Government, Legacy | Contract-based |
| gRPC | Protobuf | HTTP/2 | Internal microservices | Procedure-based |
| WebSocket | Binary/text | WS | Real-time apps | Bidirectional |

For automation engineers, REST APIs cover 95% of use cases. GraphQL is increasingly common. SOAP appears in enterprise integrations. gRPC is typically for internal service mesh, not automation.

---

## Internal Working

### REST API Request/Response Cycle

```
YOUR AUTOMATION                           EXTERNAL API SERVER

1. Build request:
   Method: POST
   URL: https://api.stripe.com/v1/charges
   Headers:
     Authorization: Bearer sk_live_xxx
     Content-Type: application/json
   Body: { amount: 2000, currency: "usd", ... }

2. Open TCP connection ─────────────────────────────────────▶
   TLS handshake ────────────────────────────────────────────▶

3. Send HTTP request ──────────────────────────────────────▶
                                                    4. Authenticate request
                                                    5. Validate body
                                                    6. Process charge
                                                    7. Build response

8. Receive response ◀─────────────────────────────────────────
   Status: 200 OK
   Headers: Content-Type: application/json
   Body: { id: "ch_abc", status: "succeeded", amount: 2000 }

9. Parse JSON response
10. Extract fields: charge.id, charge.status
11. Continue automation with this data
```

### HTTP Status Codes That Matter for Automation

```
2xx SUCCESS
  200 OK          — request succeeded, response in body
  201 Created     — resource created successfully
  202 Accepted    — async operation queued (poll for status)
  204 No Content  — success, no response body

3xx REDIRECT
  301 Moved       — update your URL permanently
  304 Not Modified— cached version is still valid

4xx CLIENT ERRORS (your fault — don't retry blindly)
  400 Bad Request — malformed request body, fix your code
  401 Unauthorized— invalid or missing auth token
  403 Forbidden   — authenticated but not authorized
  404 Not Found   — resource doesn't exist
  409 Conflict    — duplicate request, resource already exists
  422 Unprocessable— valid JSON but business logic rejected it
  429 Too Many Requests— rate limited, back off and retry

5xx SERVER ERRORS (their fault — retry with backoff)
  500 Internal    — server error, retry later
  502 Bad Gateway — upstream service down
  503 Unavailable — overloaded, retry with backoff
  504 Gateway Timeout— slow upstream, retry
```

### Rate Limiting Mechanics

Most APIs implement rate limiting. Common strategies:

```
TOKEN BUCKET (most common):
  • Bucket fills at constant rate (e.g., 100 tokens/minute)
  • Each request consumes tokens
  • Burst is allowed while bucket has tokens
  • Requests rejected when bucket is empty

SLIDING WINDOW:
  • Count requests in the last N seconds
  • Reject if count exceeds limit

FIXED WINDOW:
  • Count resets every fixed interval (e.g., every minute at :00)
  • Can cause bursts at window boundaries

API RESPONSE HEADERS (read these!):
  X-RateLimit-Limit: 1000        — total allowed per window
  X-RateLimit-Remaining: 47      — remaining in current window
  X-RateLimit-Reset: 1717171717  — Unix timestamp when window resets
  Retry-After: 60                — seconds to wait (for 429 responses)
```

---

## Visual Diagram (ASCII Art)

### REST API Anatomy

```
  https://api.github.com/repos/octocat/hello-world/issues?state=open&per_page=50
  ──────┬─────── ─────────┬──── ─────────────────────┬──────── ──────────────────
  scheme│        host     │     path                  │         query parameters
        │                 │                           │
  https (secure)     api.github.com          /repos/{owner}/{repo}/issues
                     ↑                       ↑
               subdomain "api"         REST resource path
               indicates API           (hierarchical, nouns)
```

### REST API Methods (CRUD Mapping)

```
HTTP METHOD    CRUD         EXAMPLE                    NOTES
──────────────────────────────────────────────────────────────
GET            Read         GET /users/123             Safe, idempotent
POST           Create       POST /users                Not idempotent
PUT            Replace      PUT /users/123             Replaces entire resource
PATCH          Update       PATCH /users/123           Updates specific fields
DELETE         Delete       DELETE /users/123          Idempotent

Idempotent = calling it multiple times has same effect as calling once
GET /users/123 twice = same result both times
DELETE /users/123 twice = user is deleted either way
POST /users twice = creates TWO users (dangerous in automations!)
```

### Authentication Types

```
┌──────────────────────────────────────────────────────────────┐
│                   API AUTHENTICATION                          │
│                                                              │
│  1. API KEY (simplest)                                       │
│     Header: X-API-Key: abc123xyz                             │
│     or Query: ?api_key=abc123xyz                             │
│     • Single static key                                      │
│     • No expiry (unless you rotate it)                       │
│     • Use for: simple service-to-service                     │
│                                                              │
│  2. BEARER TOKEN (JWT)                                       │
│     Header: Authorization: Bearer eyJhbGci...               │
│     • Short-lived (15min - 24hr)                             │
│     • Self-contained (user info in token)                    │
│     • Use for: user-authenticated requests                   │
│                                                              │
│  3. BASIC AUTH (legacy)                                      │
│     Header: Authorization: Basic dXNlcjpwYXNz               │
│     (base64 encoded "username:password")                     │
│     • Simple but not secure over HTTP                        │
│     • Use with HTTPS only                                    │
│                                                              │
│  4. OAUTH 2.0 (most complex, most secure)                    │
│     • User grants permission to your app                     │
│     • You get access_token + refresh_token                   │
│     • access_token expires, refresh_token rotates it         │
│     • Use for: third-party integrations                      │
│                                                              │
│  5. HMAC SIGNATURE (webhook verification)                    │
│     Header: X-Hub-Signature-256: sha256=abc123...            │
│     • Computed from payload + secret key                     │
│     • Proves payload wasn't tampered                         │
│     • Use for: validating incoming webhooks                  │
└──────────────────────────────────────────────────────────────┘
```

### Webhook vs Polling Comparison

```
POLLING (inefficient)              WEBHOOK (efficient)
─────────────────────              ────────────────────

Your app          API              Your app      API (Stripe)
   │               │                 │               │
   │──GET /orders──▶│                │               │
   │◀── [] empty ──│  (no orders)    │               │ customer pays
   │               │                 │               │
   │ (wait 60s)    │                 │◀──POST /webhook│
   │               │                 │   { order }   │
   │──GET /orders──▶│                │──200 OK──────▶│
   │◀── [] empty ──│  (still none)   │               │
   │               │                 │ [process now] │
   │ (wait 60s)    │                 │               │
   │               │                 │               │
   │──GET /orders──▶│
   │◀──[{order}]───│  (finally!)

99 wasted requests      0 wasted requests
60-second average delay Immediate (< 1 second)
High API quota usage    Minimal API quota usage
```

---

## Real World Example

### Stripe Payment Integration

**Calling Stripe API** (to create a payment intent):

```
POST https://api.stripe.com/v1/payment_intents

Request Headers:
  Authorization: Bearer sk_live_4eC39HqLyjWDarjtT7

Request Body:
  amount=2000&currency=usd&automatic_payment_methods[enabled]=true

Response (200 OK):
{
  "id": "pi_3PFYrNE1ZfZLJ7Gb1axbVYZk",
  "object": "payment_intent",
  "amount": 2000,
  "currency": "usd",
  "status": "requires_payment_method",
  "client_secret": "pi_3PFYrN_secret_xyz"
}
```

**Receiving Stripe Webhook** (when payment completes):

```
Stripe POSTs to https://yourapp.com/webhooks/stripe

Request Headers:
  Content-Type: application/json
  Stripe-Signature: t=1717171717,v1=abc123...

Request Body:
{
  "id": "evt_3PFYrN",
  "type": "payment_intent.succeeded",
  "data": {
    "object": {
      "id": "pi_3PFYrN",
      "amount": 2000,
      "status": "succeeded",
      "metadata": { "order_id": "ord_789" }
    }
  }
}
```

The combination of API call (initiate payment) + webhook (receive result) is the standard pattern for most payment integrations.

---

## Business Example

### Lead Generation Automation Using HubSpot API

A marketing team wants to automatically:
1. Pull all leads created in the last 24 hours from HubSpot
2. Filter leads with lead score > 50
3. Create tasks for sales reps in Salesforce
4. Send a Slack notification for hot leads (score > 80)

```
SCHEDULE: Every day at 8 AM

STEP 1: GET leads from HubSpot
GET https://api.hubapi.com/crm/v3/objects/contacts
  ?filterGroups[0][filters][0][propertyName]=createdate
  &filterGroups[0][filters][0][operator]=GTE
  &filterGroups[0][filters][0][value]=YESTERDAY_TIMESTAMP
  &properties=email,firstname,leadScore,company
  Authorization: Bearer pat-na1-xxx

STEP 2: Filter (in automation logic)
  leads.filter(lead => lead.properties.leadScore > 50)

STEP 3: For each filtered lead, POST to Salesforce
POST https://yourorg.salesforce.com/services/data/v58.0/sobjects/Task
  Authorization: Bearer [OAuth access token]
  Body: {
    "Subject": "Follow up: new lead ${lead.firstname}",
    "Description": "Score: ${lead.leadScore}, Company: ${lead.company}",
    "WhoId": "${lead.salesforceId}"
  }

STEP 4: For hot leads (score > 80), POST to Slack
POST https://hooks.slack.com/services/T00/B00/xxx
  Body: {
    "text": "🔥 Hot lead: ${lead.firstname} from ${lead.company} (Score: ${lead.leadScore})"
  }
```

This is a real automation that runs at thousands of companies every morning.

---

## Technical Example

### API Client with Rate Limiting and Retry (Node.js)

```javascript
class ResilientAPIClient {
  constructor({ baseURL, apiKey, rateLimit = 100 }) {
    this.baseURL = baseURL;
    this.headers = { 'Authorization': `Bearer ${apiKey}` };
    this.requestsThisMinute = 0;
    this.resetTime = Date.now() + 60000;
  }

  async request(method, path, body = null) {
    // Rate limit check
    await this.checkRateLimit();
    
    const options = {
      method,
      headers: { ...this.headers, 'Content-Type': 'application/json' },
      ...(body && { body: JSON.stringify(body) })
    };

    return this.executeWithRetry(`${this.baseURL}${path}`, options);
  }

  async executeWithRetry(url, options, attempt = 1) {
    try {
      const response = await fetch(url, options);
      
      // Handle rate limiting from the server side
      if (response.status === 429) {
        const retryAfter = parseInt(response.headers.get('Retry-After') || '60');
        console.log(`Rate limited. Waiting ${retryAfter}s before retry...`);
        await this.sleep(retryAfter * 1000);
        return this.executeWithRetry(url, options, attempt + 1);
      }

      // Server errors — retry with exponential backoff
      if (response.status >= 500 && attempt < 4) {
        const delay = Math.pow(2, attempt) * 1000; // 2s, 4s, 8s
        console.log(`Server error ${response.status}. Retrying in ${delay}ms (attempt ${attempt})`);
        await this.sleep(delay);
        return this.executeWithRetry(url, options, attempt + 1);
      }

      // Client errors — do not retry (your code is wrong)
      if (response.status >= 400) {
        const error = await response.json();
        throw new Error(`API Error ${response.status}: ${error.message || JSON.stringify(error)}`);
      }

      return response.json();
    } catch (err) {
      if (err.name === 'TypeError' && attempt < 3) {
        // Network error — retry
        await this.sleep(1000 * attempt);
        return this.executeWithRetry(url, options, attempt + 1);
      }
      throw err;
    }
  }

  async checkRateLimit() {
    if (Date.now() > this.resetTime) {
      this.requestsThisMinute = 0;
      this.resetTime = Date.now() + 60000;
    }
    
    if (this.requestsThisMinute >= this.rateLimit) {
      const waitTime = this.resetTime - Date.now();
      await this.sleep(waitTime);
      this.requestsThisMinute = 0;
    }
    
    this.requestsThisMinute++;
  }

  sleep(ms) { return new Promise(resolve => setTimeout(resolve, ms)); }
}

// Usage in automation:
const stripe = new ResilientAPIClient({
  baseURL: 'https://api.stripe.com/v1',
  apiKey: process.env.STRIPE_SECRET_KEY,
  rateLimit: 100 // Stripe allows 100 req/s
});

const charge = await stripe.request('POST', '/charges', {
  amount: 2000,
  currency: 'usd',
  source: 'tok_visa'
});
```

---

## Step By Step Tutorial

### Integrating a New API into an Automation

**Step 1: Read the API documentation**
Look for:
- Authentication method (API key, OAuth, Bearer token)
- Base URL and versioning scheme
- Rate limits (requests per second/minute/hour)
- Webhook support (events available, how to register webhook URLs)
- Pagination (how to get more than one page of results)
- Error codes and their meanings

**Step 2: Get credentials**
- Create a developer account if needed
- Generate API keys or OAuth credentials
- Store credentials in environment variables, NEVER in code

**Step 3: Test in a sandbox/test mode first**
Most APIs (Stripe, PayPal, HubSpot) have sandbox environments with test credentials. Use these before hitting production.

**Step 4: Make your first request with curl**
```bash
curl -X GET https://api.example.com/v1/users \
  -H "Authorization: Bearer YOUR_API_KEY" \
  -H "Content-Type: application/json"
```

**Step 5: Understand the response schema**
Examine the JSON response carefully. Note:
- What fields are always present?
- What fields are optional?
- What are the data types?
- Is there pagination? (`next_cursor`, `next_page`, `has_more`)

**Step 6: Implement pagination**
Most APIs paginate large lists. Implement a loop:
```javascript
async function getAllItems(apiClient, endpoint) {
  let allItems = [];
  let nextCursor = null;
  
  do {
    const params = nextCursor ? `?cursor=${nextCursor}` : '';
    const response = await apiClient.request('GET', `${endpoint}${params}`);
    allItems = allItems.concat(response.data);
    nextCursor = response.next_cursor; // null when no more pages
  } while (nextCursor);
  
  return allItems;
}
```

**Step 7: Register webhooks (if available)**
```javascript
// Register your webhook URL with the API
await apiClient.request('POST', '/webhooks', {
  url: 'https://yourapp.com/webhooks/stripe',
  events: ['payment_intent.succeeded', 'customer.subscription.deleted']
});
```

**Step 8: Validate webhooks on receipt**
Never trust incoming webhooks without signature verification. Each platform uses a different signature method — always implement it.

---

## Practice Exercises

**Exercise 1 — API exploration**
Pick any public API (OpenWeatherMap, JSONPlaceholder, GitHub). Make 5 different API calls using curl or Postman. Document: the URL, method, headers, response schema, and any pagination.

**Exercise 2 — Build a REST client**
Write a Node.js function `fetchAll(url, headers)` that handles pagination automatically. Assume the API returns `{ data: [...], next_page: "..." }`. The function should keep fetching until `next_page` is null.

**Exercise 3 — Webhook receiver**
Build a webhook endpoint that:
- Validates an `X-API-Signature` header (HMAC-SHA256 of the body using a shared secret)
- Parses the event type from the JSON body
- Logs: timestamp, event type, source IP
- Returns `{ received: true }` within 2 seconds

**Exercise 4 — Rate limit simulation**
Write a function that makes 150 API calls to a service limited to 100 calls per minute. The function should:
- Track calls made in the current minute window
- Automatically wait when the limit is reached
- Resume after the window resets
- Log when it's waiting and for how long

**Exercise 5 — OAuth flow**
Describe, step by step, what happens when a user clicks "Connect with Google" in your app. Trace every HTTP request and response from the initial redirect to receiving the final access token and refresh token.

---

## Interview Questions

**Q1: What is the difference between an API and a webhook?**
A: An API is a pull mechanism — you call it to request data or trigger actions. A webhook is a push mechanism — the external service calls your endpoint when events occur. APIs are synchronous (you wait for a response). Webhooks are asynchronous (the event arrives when something happens). For automation, webhooks are preferred for event-driven triggers; APIs are used for actions and data retrieval.

**Q2: How do you handle API rate limits in automation?**
A: (1) Read `Retry-After` headers on 429 responses and wait that long before retrying. (2) Track your own request count with a sliding window counter. (3) Implement exponential backoff for retry logic. (4) Queue requests and process them at a controlled rate using a token bucket algorithm. (5) Cache API responses where appropriate to reduce unnecessary calls. (6) Use webhooks instead of polling where available.

**Q3: Why is webhook signature validation important, and how does it work?**
A: Without signature validation, anyone who knows your webhook URL can send fake events. Signature validation proves the request came from the legitimate source. It works via HMAC-SHA256: the source computes a hash of the request body using a shared secret key. You compute the same hash independently. If they match, the request is authentic and unmodified. The shared secret must never be exposed publicly.

**Q4: What is OAuth 2.0 and when is it used in automation?**
A: OAuth 2.0 is an authorization framework that allows your automation to act on behalf of a user without needing their password. The user grants permission; you receive an access token (short-lived) and a refresh token (long-lived). The access token is used for API calls; when it expires, the refresh token is used to get a new access token. Used for: connecting user accounts to automation tools (Zapier connecting to Gmail, HubSpot, Slack on your behalf).

**Q5: What is pagination in APIs and how do you handle it in automation?**
A: Most APIs return results in pages (e.g., 100 records per response) to prevent overloading. Common pagination patterns: (1) cursor-based — response includes `next_cursor`; pass it in the next request; (2) offset-based — `?page=2&per_page=100`; (3) link headers — `Link: <url>; rel="next"`. In automation, always implement a pagination loop to retrieve all records. Missing pagination means your automation processes only the first page, missing 90% of data.

---

## Common Mistakes

**Mistake 1: Hardcoding API keys**
API keys in source code get committed to Git and leaked. Use environment variables. Rotate keys immediately if leaked.

**Mistake 2: Ignoring rate limits until you hit them**
Building an automation without checking rate limits, then discovering it fails at scale. Always design rate-limit handling before it's needed.

**Mistake 3: Not validating webhook signatures**
Accepting webhooks at face value without verifying the signature. A security vulnerability that allows attackers to trigger your automations with fake data.

**Mistake 4: Processing webhooks synchronously**
Doing heavy work in the webhook handler causes timeouts. The source retries, you get duplicate events. Always: validate, enqueue, respond 200 immediately, process async.

**Mistake 5: No pagination handling**
Writing `GET /contacts` and assuming you got all contacts. Most APIs return the first page only. Unprocessed remaining data silently breaks your automation.

**Mistake 6: Not handling API schema changes**
APIs evolve. Fields get renamed, removed, added. Automations that crash on unknown fields or missing fields break silently. Use defensive field access: `response?.data?.email ?? null` instead of `response.data.email`.

---

## Best Practices

1. **Store credentials in environment variables** — never in code or logs.
2. **Always validate webhook signatures** — treat unvalidated webhooks as untrusted.
3. **Respond to webhooks within 5 seconds** — validate and enqueue; process async.
4. **Implement retry with exponential backoff** — for 5xx errors and network failures.
5. **Read and respect rate limit headers** — don't poll at maximum rate unnecessarily.
6. **Handle pagination** — never assume the first response contains all data.
7. **Log every API call** — method, URL, status code, response time, result summary.
8. **Use test/sandbox credentials during development** — never hit production APIs with test data.
9. **Cache static API responses** — configuration data, lookup tables, etc. don't need to be fetched on every run.
10. **Design for schema evolution** — use optional chaining and defaults to handle API changes gracefully.

---

## Further Reading

- **REST**: Roy Fielding's original dissertation on REST architecture; JSON:API specification
- **GraphQL**: graphql.org official documentation; "Learning GraphQL" — Eve Porcello & Alex Banks
- **OAuth**: OAuth 2.0 RFC 6749; "OAuth 2.0 Simplified" — Aaron Parecki (free online)
- **Webhooks**: Stripe's webhook documentation (best-in-class example); Svix webhook infrastructure
- **API Design**: "API Design Patterns" — JJ Geewax; Google's API Improvement Proposals (aip.dev)
- **Tools**: Postman / Insomnia for API testing; ngrok for local webhook testing; Hookdeck for webhook management

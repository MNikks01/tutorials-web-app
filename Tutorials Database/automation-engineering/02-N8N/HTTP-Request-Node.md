# n8n — HTTP Request Node

## Overview

The HTTP Request node is the Swiss Army knife of n8n. It lets you call any REST API, even if n8n doesn't have a dedicated integration for it. Any service with an HTTP API is accessible through this node.

```
┌──────────────────────────────────────────────────────────┐
│               HTTP Request Node                           │
│                                                            │
│  Method:  GET | POST | PUT | PATCH | DELETE | HEAD       │
│  URL:     https://api.example.com/v1/users               │
│                                                            │
│  ┌───────────────┐  ┌────────────────┐  ┌─────────────┐ │
│  │  Authentication│  │    Headers     │  │  Body       │ │
│  │                │  │                │  │             │ │
│  │  • API Key     │  │  Content-Type  │  │  JSON       │ │
│  │  • Bearer Token│  │  Accept        │  │  Form Data  │ │
│  │  • Basic Auth  │  │  Custom        │  │  Raw        │ │
│  │  • OAuth2      │  │                │  │  Binary     │ │
│  └───────────────┘  └────────────────┘  └─────────────┘ │
└──────────────────────────────────────────────────────────┘
```

---

## 1. Basic GET Request

Fetch data from an API:

```
HTTP Request Node:
  Method: GET
  URL: https://api.github.com/repos/n8n-io/n8n/releases/latest
  Authentication: None (public API)
```

**Output:**
```json
{
  "tag_name": "1.28.0",
  "name": "Release 1.28.0",
  "published_at": "2024-01-15T10:00:00Z",
  "body": "## Changelog..."
}
```

### Dynamic URLs with Expressions

```
URL: https://api.example.com/users/{{ $json.userId }}
URL: https://api.example.com/orders?status={{ $json.status }}&limit=50
```

---

## 2. POST Request with JSON Body

```
Method: POST
URL: https://api.example.com/v1/contacts

Body Content Type: JSON
Body:
{
  "email": "{{ $json.email }}",
  "name": "{{ $json.name }}",
  "tags": ["customer", "newsletter"],
  "metadata": {
    "source": "n8n",
    "importedAt": "{{ DateTime.now().toISO() }}"
  }
}
```

### Body Types

| Type | Use When |
|---|---|
| JSON | Most modern REST APIs |
| Form Data (multipart) | File uploads |
| Form Data (URL encoded) | Legacy APIs, OAuth token exchange |
| Raw | Custom content types (XML, CSV, etc.) |
| Binary | Sending file data directly |

---

## 3. Authentication Methods

### API Key (Header or Query Param)

```
Authentication: Generic Credential Type
Generic Auth Type: API Key Auth

Credential:
  Key: X-API-Key
  Value: your_api_key_here
  Key Location: Header  (or Query Parameter)
```

### Bearer Token

```
Authentication: Generic Credential Type
Generic Auth Type: HTTP Header Auth

Credential:
  Name: Authorization
  Value: Bearer your_token_here
```

### Basic Auth

```
Authentication: Generic Credential Type
Generic Auth Type: Basic Auth

Credential:
  Username: admin
  Password: secret
```

### Predefined Credential (Recommended)

If n8n has a credential type for the service, use it:
```
Authentication: Predefined Credential Type
Credential Type: [select from list]
Credential: "My Stripe API Key"
```

This is better because n8n knows exactly how to format the auth for that service.

---

## 4. Headers

Add custom headers under the **Headers** section:

```
Name                    Value
──────────────────────────────────────────────────
Content-Type            application/json
Accept                  application/json
X-Custom-Header         {{ $json.tenantId }}
X-Request-ID            {{ $execution.id }}
```

**Passing dynamic headers from previous node:**
```javascript
// In an expression field for header value
{{ $node["Get Token"].json.accessToken }}
```

---

## 5. Query Parameters

Add query parameters in the **Query Parameters** section (cleaner than embedding in URL):

```
Name              Value
──────────────────────────────────
page              {{ $json.page }}
limit             50
status            active
created_after     {{ $json.since }}
```

This is equivalent to:
```
https://api.example.com/users?page=2&limit=50&status=active&created_after=2024-01-01
```

---

## 6. Pagination

Many APIs return paginated results. The HTTP Request node has built-in pagination support.

### Pagination Methods

**Method 1: Offset/Limit**
```
Pagination:
  Pagination Mode: Update a Parameter
  Paginate By: Response Contains Next URL  or  Custom parameter

  Type: Offset
  Parameter: offset
  Start Value: 0
  Offset Value: {{ $response.body.count }}
  Stop When: {{ $response.body.data.length === 0 }}
```

**Method 2: Cursor-based**
```
Pagination Mode: Update a Parameter
Type: Cursor
Parameter: cursor
Cursor Value Expression: {{ $response.body.next_cursor }}
Stop When: {{ !$response.body.next_cursor }}
```

**Method 3: Next URL**
```
Pagination Mode: Update a URL
URL Expression: {{ $response.body.next_page_url }}
Stop When: {{ !$response.body.next_page_url }}
```

### Manual Pagination in Code Node

For complex pagination, use a Code node with a loop:

```javascript
const results = [];
let cursor = null;
let hasMore = true;

while (hasMore) {
  const url = cursor
    ? `https://api.example.com/items?cursor=${cursor}&limit=100`
    : 'https://api.example.com/items?limit=100';

  const response = await $http.get(url, {
    headers: { Authorization: `Bearer ${$env.API_TOKEN}` }
  });

  results.push(...response.data.items);

  cursor = response.data.next_cursor;
  hasMore = !!cursor;

  // Rate limit protection
  if (hasMore) {
    await new Promise(resolve => setTimeout(resolve, 200));
  }
}

return results.map(item => ({ json: item }));
```

---

## 7. Error Handling

### Response Codes

By default, n8n throws an error for any non-2xx response. Configure this:

```
Options → On Error: Continue (instead of throw)
```

Then check the status code downstream:
```javascript
{{ $json.statusCode >= 400 ? "error" : "success" }}
```

### Retry Configuration

```
Options:
  Retry on Fail: true
  Max Tries: 3
  Wait Between Tries: 1000ms
```

### Checking Response

```javascript
// In a Code node after HTTP Request
const response = $input.first();
const status = response.json.statusCode || 200;
const body = response.json;

if (status === 404) {
  return [{ json: { found: false, id: $input.first().json._requestId } }];
}

if (status >= 500) {
  throw new Error(`Server error: ${status} — ${body.message}`);
}

return [{ json: { found: true, data: body } }];
```

---

## 8. Processing Response Data

### JSON response (automatic)

If the API returns `Content-Type: application/json`, n8n automatically parses it. The parsed object is available as `$json`.

### XML/Text response

```
Options → Response Format: Text

// Then parse in Code node
const xmlText = $input.first().json.data;
// use a library or regex to parse XML
```

### Binary response (files)

```
Options → Response Format: File

// Binary data available in $binary
const file = $input.first().binary.data;
```

---

## 9. Sending Binary Data (File Upload)

```
Method: POST
URL: https://api.example.com/upload
Body Content Type: Multipart Form Data

Form Fields:
  Name: file
  Value: {{ $binary.attachment }}   ← binary property name
  Type: File

  Name: description
  Value: Monthly Report
  Type: Text
```

---

## 10. Practical Examples

### Calling OpenAI (without the dedicated node)

```
Method: POST
URL: https://api.openai.com/v1/chat/completions
Authentication: Header Auth
  Name: Authorization
  Value: Bearer {{ $env.OPENAI_API_KEY }}

Body (JSON):
{
  "model": "gpt-4o",
  "messages": [
    { "role": "system", "content": "You are a helpful assistant." },
    { "role": "user", "content": "{{ $json.userMessage }}" }
  ],
  "temperature": 0.7
}
```

### Creating a Stripe Payment Intent

```
Method: POST
URL: https://api.stripe.com/v1/payment_intents
Authentication: HTTP Basic Auth
  Username: {{ $env.STRIPE_SECRET_KEY }}
  Password: (leave empty)

Body: Form Data (URL encoded)
  amount: {{ $json.amountCents }}
  currency: usd
  customer: {{ $json.stripeCustomerId }}
  metadata[orderId]: {{ $json.orderId }}
```

### GitHub API — Create Issue

```
Method: POST
URL: https://api.github.com/repos/{{ $json.owner }}/{{ $json.repo }}/issues
Authentication: Header Auth
  Name: Authorization
  Value: Bearer {{ $env.GITHUB_TOKEN }}

Headers:
  Accept: application/vnd.github.v3+json

Body (JSON):
{
  "title": "{{ $json.issueTitle }}",
  "body": "{{ $json.issueBody }}",
  "labels": {{ $json.labels | json }},
  "assignees": ["{{ $json.assignee }}"]
}
```

---

## 11. Advanced Options

```
Options:
  Allow Unauthorized Certs: false (don't set to true in production)
  Follow Redirects: true (default)
  Redirect: Max 21 (default)
  Response Timeout: 10000 (ms)
  Split Into Items: true (auto-split array response into items)
  Batching: true (process N items per request)
```

**Split Into Items** is particularly useful:
```
API returns: { "users": [{...}, {...}, {...}] }
With Split Into Items → 3 separate items, each with one user
Without → 1 item with the full array
```

---

## Common Mistakes

**Mistake 1: Hardcoding API keys in the URL or body**
```
// WRONG
URL: https://api.example.com?api_key=sk-hardcoded-key

// CORRECT
// Use an n8n credential or $env variable
```

**Mistake 2: Not setting Content-Type header manually when needed**
For most JSON requests, n8n sets it automatically. But for raw body requests, you may need to set `Content-Type: text/xml` or `application/x-www-form-urlencoded` manually.

**Mistake 3: Expecting all responses to be JSON**
Check the API documentation — some endpoints return plain text, XML, or HTML.

**Mistake 4: Not handling rate limits**
APIs like Twitter, HubSpot, Salesforce have rate limits. Add a Wait node or sleep in a Code node between requests for bulk operations.

---

## Best Practices

1. **Use predefined credential types when available** — they handle auth correctly out of the box.
2. **Store API base URLs in environment variables** — `$env.SALESFORCE_BASE_URL` so you can switch between sandbox and production.
3. **Use pagination options** instead of manual loops when the API supports it.
4. **Set timeouts** — default is no timeout; APIs can hang indefinitely. Set `Response Timeout: 30000`.
5. **Log request/response for debugging** — use a Code node before and after the HTTP Request to capture the full context.

---

## Further Reading

- [n8n Docs: HTTP Request node](https://docs.n8n.io/integrations/builtin/core-nodes/n8n-nodes-base.httprequest/)
- [n8n Docs: Pagination](https://docs.n8n.io/integrations/builtin/core-nodes/n8n-nodes-base.httprequest/pagination/)
- [REST API best practices](https://restfulapi.net/)

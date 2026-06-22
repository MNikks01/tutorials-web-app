# Authentication in Automation

## What It Is

Authentication is the process of proving identity when connecting to external services. Every automation that reads or writes data to a third-party API must authenticate — whether that means passing an API key, completing an OAuth handshake, or attaching a signed JWT. Understanding authentication deeply is non-negotiable for automation engineers because a single misconfigured credential can break an entire workflow pipeline.

## Why It Matters for Automation

```
┌─────────────────────────────────────────────────────┐
│                  Automation Workflow                  │
│                                                       │
│  ┌──────────┐    ┌──────────┐    ┌──────────┐       │
│  │ Trigger  │───▶│ Process  │───▶│  Action  │       │
│  │ (Gmail)  │    │ (n8n)    │    │ (Slack)  │       │
│  └────┬─────┘    └──────────┘    └────┬─────┘       │
│       │                               │              │
│       ▼                               ▼              │
│  OAuth2 Token                   Bot Token            │
│  (Gmail API)                    (Slack API)          │
│                                                       │
│  Every connection = an authentication method          │
└─────────────────────────────────────────────────────┘
```

A typical automation connects to 3-10 services. Each requires its own authentication. Your automation tool (n8n, Make, Zapier) manages these credentials and attaches them to every outgoing request.

---

## Authentication Methods

### 1. API Keys

The simplest form. A static string issued by the service, passed in a header or query parameter.

**How it works:**
```
Client                              Server
  │                                    │
  │──── GET /api/data ────────────────▶│
  │     Header: X-API-Key: abc123      │
  │                                    │
  │◀─── 200 OK + Data ────────────────│
```

**Request Example:**
```http
GET https://api.openai.com/v1/models
Authorization: Bearer sk-proj-abc123def456
Content-Type: application/json
```

**Where APIs put the key:**
- Header: `Authorization: Bearer <key>` or `X-API-Key: <key>`
- Query parameter: `?api_key=abc123` (less secure — logged in URLs)
- Request body: `{ "apiKey": "abc123" }` (rare)

**Pros:** Simple, fast, no expiry flow.
**Cons:** No scoping, no automatic rotation, if leaked the key works until revoked.

**Automation example (n8n HTTP Request):**
```json
{
  "method": "GET",
  "url": "https://api.weatherapi.com/v1/current.json",
  "qs": { "key": "{{ $credentials.weatherApiKey }}", "q": "London" },
  "headers": {}
}
```

---

### 2. OAuth 1.0

An older protocol still used by some services (notably the Twitter/X v1 API). It requires cryptographic signing of every request.

**Flow:**
```
┌────────┐         ┌────────────┐         ┌──────────┐
│  User  │         │ Your App   │         │ Service  │
│        │         │ (n8n)      │         │ (Twitter)│
└───┬────┘         └─────┬──────┘         └────┬─────┘
    │                    │                      │
    │                    │── Request Token ────▶│
    │                    │◀─ Token + Secret ────│
    │◀── Redirect ───────│                      │
    │── Authorize ──────────────────────────────▶│
    │◀── Callback + Verifier ───────────────────│
    │                    │── Exchange for ──────▶│
    │                    │   Access Token        │
    │                    │◀─ Access Token ───────│
    │                    │   + Token Secret      │
```

Each API call is signed with HMAC-SHA1 using the consumer secret and token secret. This is complex — automation tools abstract it away, but understanding the flow helps debug failures.

---

### 3. OAuth 2.0

The dominant authentication protocol for modern APIs. Used by Google, Microsoft, Slack, HubSpot, Salesforce, and thousands more.

**Core Concepts:**
- **Client ID / Client Secret**: Credentials identifying your application
- **Authorization Code**: Temporary code exchanged for tokens
- **Access Token**: Short-lived token for API calls (15 min–1 hour typical)
- **Refresh Token**: Long-lived token to get new access tokens
- **Scopes**: Permissions requested (e.g., `gmail.readonly`, `calendar.events`)

**Authorization Code Flow (most common):**
```
┌────────┐       ┌──────────┐       ┌──────────────┐       ┌──────────┐
│  User  │       │  n8n     │       │ Auth Server  │       │ API      │
│        │       │          │       │ (Google)     │       │ (Gmail)  │
└───┬────┘       └────┬─────┘       └──────┬───────┘       └────┬─────┘
    │                 │                     │                    │
    │  1. Click       │                     │                    │
    │  "Connect"      │                     │                    │
    │────────────────▶│                     │                    │
    │                 │  2. Redirect to     │                    │
    │                 │  auth URL with      │                    │
    │                 │  client_id + scopes │                    │
    │◀────────────────│─────────────────────▶                    │
    │                 │                     │                    │
    │  3. User logs in and grants          │                    │
    │     permission                        │                    │
    │──────────────────────────────────────▶│                    │
    │                 │                     │                    │
    │  4. Redirect back with auth code     │                    │
    │◀──────────────────────────────────────│                    │
    │────────────────▶│                     │                    │
    │                 │  5. Exchange code   │                    │
    │                 │  for tokens         │                    │
    │                 │────────────────────▶│                    │
    │                 │                     │                    │
    │                 │  6. Access token +  │                    │
    │                 │  refresh token      │                    │
    │                 │◀────────────────────│                    │
    │                 │                     │                    │
    │                 │  7. API call with   │                    │
    │                 │  access token       │                    │
    │                 │─────────────────────────────────────────▶│
    │                 │                     │                    │
    │                 │  8. Data            │                    │
    │                 │◀─────────────────────────────────────────│
```

**Token refresh cycle (critical for automation):**
```
Access token expires every ~1 hour
    │
    ▼
n8n detects 401 Unauthorized
    │
    ▼
Sends refresh_token to token endpoint
    │
    ▼
Gets new access_token (and sometimes new refresh_token)
    │
    ▼
Retries original request with new token
    │
    ▼
Stores updated tokens in credential store
```

**Common OAuth2 scopes by service:**
| Service | Common Scopes |
|---------|--------------|
| Google Gmail | `gmail.readonly`, `gmail.send`, `gmail.modify` |
| Google Sheets | `spreadsheets`, `spreadsheets.readonly` |
| Slack | `chat:write`, `channels:read`, `users:read` |
| HubSpot | `crm.objects.contacts.read`, `crm.objects.deals.write` |
| GitHub | `repo`, `user`, `admin:org` |

---

### 4. JWT (JSON Web Tokens)

A self-contained token format that carries claims (data) within the token itself. Used for service-to-service auth and Google Service Accounts.

**Structure:**
```
Header.Payload.Signature

eyJhbGciOiJSUzI1NiJ9.eyJpc3MiOiJzZXJ2aWNlQGV4LmNvbSIsImV4cCI6MTcwMH0.signature
       │                          │                                         │
       ▼                          ▼                                         ▼
  {"alg":"RS256"}     {"iss":"service@ex.com",          RSASHA256(
                       "exp":1700000000}              header + "." + payload,
                                                        private_key)
```

**Google Service Account flow (common in automation):**
```
┌──────────┐                    ┌──────────────┐
│  n8n     │                    │ Google API   │
│          │                    │              │
│ 1. Create JWT with           │              │
│    service account email,    │              │
│    scope, and expiry         │              │
│          │                    │              │
│ 2. Sign JWT with             │              │
│    private key               │              │
│          │                    │              │
│ 3. POST JWT to token ───────▶│              │
│    endpoint                   │              │
│          │                    │              │
│ 4. Receive access ◀──────────│              │
│    token                      │              │
│          │                    │              │
│ 5. Use access token ────────▶│              │
│    for API calls              │              │
└──────────┘                    └──────────────┘
```

This is a "two-legged" flow — no user consent needed. Ideal for server-to-server automation where a human is not in the loop.

---

### 5. Bearer Tokens

Not a protocol — a token format. "Bearer" means "whoever bears this token gets access." The token itself could be an API key, an OAuth2 access token, or a JWT.

```http
GET /api/resource HTTP/1.1
Host: api.example.com
Authorization: Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...
```

In automation tools, when you see "Bearer Token" authentication, it typically means: paste your token here and the tool will attach it as `Authorization: Bearer <token>` on every request.

---

### 6. Refresh Tokens

Not a standalone method but a critical mechanism in OAuth2. Refresh tokens solve the problem of access token expiry.

```
Timeline:
──────────────────────────────────────────────────────────▶

[Access Token 1]  [Access Token 2]  [Access Token 3]
   (1 hour)          (1 hour)          (1 hour)
       │                 │                 │
       ▼                 ▼                 ▼
   Expires →         Expires →         Expires →
   Use refresh       Use refresh       Use refresh
   token to get      token to get      token to get
   Access Token 2    Access Token 3    Access Token 4

[─────────── Refresh Token (6 months) ──────────────]
```

**Critical automation concern:** Some providers rotate refresh tokens. If your automation tool fails to store the new refresh token, the entire credential breaks after the next rotation.

---

## How Automation Tools Handle Auth

### n8n Credential System
```
┌──────────────────────────────────────┐
│           n8n Credential Store       │
│                                      │
│  ┌────────────────────────────────┐  │
│  │ Encrypted at rest (AES-256)   │  │
│  │                                │  │
│  │ Gmail OAuth2                   │  │
│  │ ├── client_id                  │  │
│  │ ├── client_secret              │  │
│  │ ├── access_token               │  │
│  │ ├── refresh_token              │  │
│  │ └── expiry_date                │  │
│  │                                │  │
│  │ OpenAI API Key                 │  │
│  │ └── api_key                    │  │
│  │                                │  │
│  │ Slack OAuth2                   │  │
│  │ ├── access_token               │  │
│  │ └── bot_token                  │  │
│  └────────────────────────────────┘  │
│                                      │
│  Auto-refresh: n8n checks token      │
│  expiry before each API call and     │
│  refreshes if needed                 │
└──────────────────────────────────────┘
```

### Make.com Connection System
Make stores credentials as "Connections." Each connection is scoped to a specific app. You authenticate once, and every module using that app shares the connection. Make handles token refresh automatically.

### Zapier Authentication
Zapier handles auth during the "Connect Account" step. You authenticate once per app, and Zapier manages the lifecycle. Zapier's platform automatically refreshes tokens and re-authenticates when needed.

---

## Step-by-Step: Setting Up OAuth2 in n8n

**Example: Connecting Google Sheets**

1. **Create a Google Cloud project** at console.cloud.google.com
2. **Enable the Google Sheets API** in the API Library
3. **Create OAuth2 credentials:**
   - Application type: Web application
   - Authorized redirect URI: `https://your-n8n.com/rest/oauth2-credential/callback`
4. **In n8n, create a new Google Sheets credential:**
   - Paste Client ID and Client Secret
   - Click "Connect my account"
   - Complete the Google consent screen
   - n8n stores the access_token and refresh_token
5. **Use the credential** in any Google Sheets node

---

## Practice Exercises

1. **API Key exercise:** Sign up for the OpenWeatherMap API. Build an n8n workflow that fetches weather data using the API key in a header.
2. **OAuth2 exercise:** Set up a Google Cloud project and connect Google Sheets to n8n using OAuth2. Read data from a spreadsheet.
3. **JWT exercise:** Create a Google Service Account. Use it to access Google Sheets from n8n without user interaction.
4. **Token inspection:** Paste a JWT from jwt.io into the debugger. Identify the header, payload, and expiry claim.

---

## Interview Questions

1. **What is the difference between authentication and authorization?**
   Authentication proves *who you are*. Authorization determines *what you can do*. OAuth2 handles both — the consent screen is authorization, the token exchange is authentication.

2. **Why do OAuth2 access tokens expire?**
   To limit damage if a token is leaked. A short-lived token (1 hour) is less dangerous than a permanent one. Refresh tokens let automation tools get new access tokens without user interaction.

3. **When would you use a service account vs. OAuth2?**
   Service accounts for server-to-server automation where no user is in the loop (e.g., a cron-triggered workflow accessing company data). OAuth2 when you need to act on behalf of a specific user.

4. **How do automation tools store credentials securely?**
   Encrypted at rest (typically AES-256), access-controlled per workflow/user, and tokens are refreshed automatically. n8n uses an encryption key set via environment variable.

5. **What happens if a refresh token is revoked?**
   The automation breaks. The user must re-authenticate manually. This can happen if the user changes their password, revokes app access, or the admin removes consent.

---

## Common Mistakes

1. **Storing API keys in workflow data** — Keys should only live in the credential store, never hardcoded in expressions.
2. **Requesting too many OAuth scopes** — Request only what you need. Broad scopes trigger extra review screens and security concerns.
3. **Ignoring token expiry** — If building custom HTTP integrations, you must handle refresh yourself. Automation tool built-in nodes do this automatically.
4. **Using personal accounts for production** — If the person who authenticated leaves the company, all workflows break. Use service accounts or shared credentials.
5. **Not testing credential renewal** — OAuth2 tokens expire. Test that your workflow still works after the access token expires (wait an hour, or manually invalidate it).

---

## Best Practices

1. **Use the built-in credential system** of your automation tool — don't pass tokens through workflow data.
2. **Use service accounts** for production workflows that don't need user context.
3. **Rotate API keys** on a regular schedule (quarterly minimum).
4. **Monitor credential health** — set up alerts for authentication failures.
5. **Document which credentials each workflow uses** — when a credential breaks, you need to know the blast radius.
6. **Use separate credentials for development and production** workflows.
7. **Set up credential sharing carefully** — in n8n, credentials can be shared between users, but audit who has access.

---

## Further Reading

- [OAuth 2.0 Simplified](https://www.oauth.com/) — The best plain-language guide to OAuth2
- [JWT.io](https://jwt.io/) — Interactive JWT debugger and introduction
- [n8n Credentials Documentation](https://docs.n8n.io/credentials/)
- [Google OAuth2 for Server-Side Apps](https://developers.google.com/identity/protocols/oauth2/web-server)
- [RFC 6749 — The OAuth 2.0 Authorization Framework](https://tools.ietf.org/html/rfc6749)

# n8n — Credentials

## What Are Credentials

Credentials are n8n's secure storage for authentication data — API keys, OAuth tokens, username/password pairs, certificates. Instead of embedding secrets directly in workflow nodes, you store them as credentials and reference them by name. Credentials are encrypted in the n8n database using AES-256.

```
┌────────────────────────────────────────────────────────────┐
│               Credential Storage Architecture               │
│                                                              │
│  n8n Database                                               │
│  ┌──────────────────────────────────────────────────────┐  │
│  │  credentials table                                    │  │
│  │  ┌────────────────────────────────────────────────┐  │  │
│  │  │ id  │ name           │ type       │ data (AES) │  │  │
│  │  │─────┼────────────────┼────────────┼────────────│  │  │
│  │  │  1  │ "Stripe Live"  │ stripeApi  │ ■■■■■■■■■  │  │  │
│  │  │  2  │ "Gmail Work"   │ gmailOAuth │ ■■■■■■■■■  │  │  │
│  │  │  3  │ "Slack App"    │ slackApi   │ ■■■■■■■■■  │  │  │
│  │  └────────────────────────────────────────────────┘  │  │
│  └──────────────────────────────────────────────────────┘  │
│                                                              │
│  Decryption key: N8N_ENCRYPTION_KEY env var                 │
└────────────────────────────────────────────────────────────┘
```

---

## 1. Creating Credentials

### Via the UI

1. Click the **Credentials** icon in the left sidebar (key icon)
2. Click **Add Credential**
3. Search for the service (e.g., "Slack", "OpenAI", "Postgres")
4. Fill in the required fields
5. Click **Save**

Or, create credentials directly from a node:
1. Open a node (e.g., Slack)
2. In the Credential field → **Create New Credential**
3. Fill in and save — the node auto-connects to the new credential

### Credential Types

```
API Key credentials:
  name: "OpenAI Production"
  type: openAiApi
  fields:
    apiKey: sk-...

OAuth2 credentials:
  name: "Google Workspace"
  type: googleOAuth2Api
  fields:
    clientId: ...
    clientSecret: ...
    accessToken: (auto-filled after OAuth flow)
    refreshToken: (auto-filled)

Header Auth credentials:
  name: "My Internal API"
  type: httpHeaderAuth
  fields:
    name: Authorization
    value: Bearer tok_abc123

Basic Auth credentials:
  name: "Jenkins"
  type: httpBasicAuth
  fields:
    user: admin
    password: abc123

Database credentials:
  name: "Production Postgres"
  type: postgres
  fields:
    host: db.example.com
    port: 5432
    database: myapp
    user: n8n_reader
    password: ...
    ssl: true
```

---

## 2. OAuth Setup

OAuth is more complex than API keys but more secure — you don't directly handle the user's credentials.

### Setting Up Google OAuth

1. Go to [Google Cloud Console](https://console.cloud.google.com)
2. Create a new project (or select existing)
3. Enable the APIs you need (Gmail API, Drive API, etc.)
4. Go to **Credentials → Create OAuth 2.0 Client ID**
5. Application type: **Web application**
6. Authorized redirect URIs: `https://your-n8n.com/rest/oauth2-credential/callback`
7. Copy Client ID and Client Secret

In n8n:
1. Create a new credential of type "Google OAuth2"
2. Paste Client ID and Client Secret
3. Click **Sign in with Google**
4. Complete the OAuth flow in the popup

```
┌────────────────────────────────────────────────────────┐
│                   OAuth2 Flow                           │
│                                                         │
│  n8n           Google Auth          User               │
│    │                │                 │                 │
│    │ redirect to    │                 │                 │
│    │────────────────▶                 │                 │
│    │                │ show login      │                 │
│    │                │────────────────▶                 │
│    │                │                 │ user approves  │
│    │                │◀────────────────│                 │
│    │                │                 │                 │
│    │◀─ auth code ───│                 │                 │
│    │                │                 │                 │
│    │ exchange for   │                 │                 │
│    │ access + refresh tokens          │                 │
│    │─────────────────────────────────▶                 │
│    │◀─ tokens ──────│                 │                 │
│    │                │                 │                 │
│    │ store encrypted in DB            │                 │
└────────────────────────────────────────────────────────┘
```

### OAuth Token Refresh

n8n automatically refreshes OAuth tokens before they expire. If refresh fails (e.g., user revoked access), the workflow fails with an auth error. You'll need to re-authenticate the credential.

---

## 3. Credential Access Control

### Who Can See Credentials

By default, credentials are **private to the user who created them**. You must explicitly share them.

**Sharing options (n8n Cloud and Enterprise):**
- Share with specific users
- Share with a team/project
- Make available to all users on the instance

**Self-hosted Community edition:** All credentials are visible to all users (no per-user isolation). Handle this by creating separate n8n instances for different teams or environments.

### Using Credentials in Nodes

```
Node configuration:
  Credential for [Service]: [dropdown — shows credentials you have access to]
```

You cannot use another user's private credential in your workflow — the credential must be shared with you first.

---

## 4. Credential Security

### Encryption

n8n encrypts credentials using AES-256 CBC with an encryption key you provide.

```bash
# Set your encryption key (required, keep this secret)
N8N_ENCRYPTION_KEY=your_32_char_or_longer_random_string

# Generate a secure key:
openssl rand -hex 32
```

**CRITICAL:** If you lose the encryption key, all stored credentials become unreadable. Back it up securely (password manager, secrets manager).

### What's Encrypted vs Plain Text

| Stored Encrypted | Stored Plain Text |
|---|---|
| API keys, tokens | Credential name |
| OAuth tokens | Credential type |
| Passwords | Username (in some credential types) |
| Private keys | Host/URL |

### Credential in Version Control

Never commit your `.env` file (it contains `N8N_ENCRYPTION_KEY`). Workflows exported as JSON do NOT include credential values — only credential IDs. Safe to commit workflow JSON files.

```bash
# .gitignore
.env
*.env
n8n_data/
```

### Rotating Credentials

When rotating an API key:
1. Create a new credential with the new key (don't delete the old one yet)
2. Update all workflows to use the new credential
3. Verify workflows work
4. Delete the old credential

---

## 5. Environment Variable Credentials

For self-hosted, you can define credentials via environment variables so they don't need to be created in the UI:

```bash
# Format: N8N_CREDENTIAL_<TYPE>_<FIELD>=value
N8N_CREDENTIAL_SLACK_API_KEY=xoxb-your-token
N8N_CREDENTIAL_OPENAI_API_KEY=sk-your-key
```

These are useful for CI/CD deployments where you don't want to manually create credentials in each environment.

---

## 6. External Secrets Integration

For enterprise environments, n8n can fetch credential values from an external secrets manager instead of storing them in its own database.

**Supported providers:**
- AWS Secrets Manager
- HashiCorp Vault
- Azure Key Vault
- Infisical

```bash
# Example: HashiCorp Vault integration
N8N_EXTERNAL_SECRETS_BACKEND=vault
N8N_EXTERNAL_SECRETS_VAULT_SERVER=https://vault.example.com
N8N_EXTERNAL_SECRETS_VAULT_TOKEN=hvs.XXXX
```

With external secrets, the credential values are never stored in n8n's database. The workflow still references credentials by name — n8n fetches the value at execution time from Vault.

---

## 7. Testing Credentials

After creating a credential, always test it before using it in production workflows:

1. Open the credential
2. Click **Test credential** (if available for the credential type)
3. n8n makes a test API call and shows success/failure

For credentials that don't have a built-in test:
1. Create a simple workflow
2. Add a node for the service
3. Connect the credential
4. Run a safe read operation (list items, get profile, etc.)

---

## 8. Credential Naming Conventions

Good naming prevents confusion when multiple credentials exist:

```
Format: [Service] [Environment/Purpose] [User/Team]

Examples:
  "Stripe Live"
  "Stripe Test"
  "OpenAI Team API"
  "Gmail - ops@company.com"
  "Postgres - Production Read Only"
  "Postgres - Production Read Write"
  "Slack - #notifications Bot"
  "Salesforce - CRM Integration"
```

---

## Common Mistakes

**Mistake 1: Using a shared API key for all workflows**
If one workflow triggers a rate limit, it affects all workflows using the same key. Create separate credentials for separate purposes.

**Mistake 2: Not rotating credentials after team member departure**
When someone with access to n8n leaves, rotate all credentials they could have seen.

**Mistake 3: Using production credentials in development**
Always use separate credentials for dev/staging vs production. A bug in a dev workflow shouldn't affect production data.

**Mistake 4: Losing the encryption key**
There is no recovery mechanism if you lose `N8N_ENCRYPTION_KEY`. Store it in a password manager and in your cloud secrets manager before anything else.

**Mistake 5: Hard-coding secrets in Code nodes**
```javascript
// WRONG
const apiKey = "sk-abc123";

// CORRECT — use environment variable or credential via $env
const apiKey = $env.OPENAI_API_KEY;
// Or better: use the OpenAI node with a proper credential
```

---

## Best Practices

1. **One credential per service per environment** — "Stripe Live" and "Stripe Test" as separate credentials.
2. **Use the principle of least privilege** — read-only database credentials for workflows that only read data.
3. **Audit credentials regularly** — delete credentials for services you no longer use.
4. **Test credentials after rotating** — don't assume the new key works; verify before deleting the old.
5. **Document credentials in your .env.example** — list all required credentials but without values.

---

## Further Reading

- [n8n Docs: Credentials](https://docs.n8n.io/credentials/)
- [n8n Docs: Encryption key](https://docs.n8n.io/hosting/configuration/environment-variables/security/)
- [n8n Docs: External secrets](https://docs.n8n.io/external-secrets/)
- [n8n Docs: OAuth2 setup](https://docs.n8n.io/integrations/builtin/credentials/google/oauth-single-service/)

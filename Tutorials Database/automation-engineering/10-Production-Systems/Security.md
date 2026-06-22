# Security for Automation Systems

Automation systems are high-value targets. They hold credentials for every service you've connected, have network access to internal systems, and often run with elevated privileges. A compromised n8n instance is a skeleton key to your entire infrastructure.

## Threat Model

```
External Threats:
  ├── Webhook exploitation (malicious payloads, replay attacks)
  ├── Brute force against n8n UI authentication
  ├── Supply chain attacks (malicious community nodes)
  └── SSRF via HTTP Request nodes (access internal services)

Internal Threats:
  ├── Credential exfiltration from the database
  ├── Unauthorized workflow modification
  ├── Privilege escalation through n8n to connected services
  └── Data exfiltration through workflow output

Infrastructure Threats:
  ├── Exposed database/Redis ports
  ├── Unencrypted communication between services
  ├── Container escape via privileged containers
  └── Secrets in environment variables visible in logs
```

---

## Credential Management

### Encryption at Rest

n8n encrypts credentials in PostgreSQL using AES-256 with the `N8N_ENCRYPTION_KEY`:

```bash
# Generate a strong encryption key
openssl rand -hex 32
# → 8f4b2c7d1a9e3f5c8b2d4e6f0a1c3d5e7f9b1d3f5c7e9b1d3f5c7e9b1d3f5c7e

# CRITICAL rules for the encryption key:
# 1. Never commit to version control
# 2. Back it up separately from the database
# 3. If you lose it, all credentials are permanently unrecoverable
# 4. Rotate it by re-encrypting all credentials (manual process)
# 5. Store in a secrets manager, not just in .env

# Store in AWS Secrets Manager
aws secretsmanager create-secret \
  --name "n8n/encryption-key" \
  --secret-string "$(openssl rand -hex 32)"

# Retrieve at container startup
N8N_ENCRYPTION_KEY=$(aws secretsmanager get-secret-value \
  --secret-id "n8n/encryption-key" \
  --query SecretString \
  --output text)
```

### Key Rotation Process

```bash
#!/bin/bash
# scripts/rotate-encryption-key.sh
# WARNING: This requires careful coordination — all workflows must be paused

# 1. Create backup before rotating
./scripts/backup.sh

# 2. Export all credentials via n8n API (they're decrypted on export)
curl -H "X-N8N-API-KEY: $N8N_API_KEY" \
  https://automation.yourdomain.com/api/v1/credentials \
  > credentials_backup.json

# 3. Stop n8n (but not workers — let them finish)
docker compose stop n8n

# 4. Update N8N_ENCRYPTION_KEY in .env with new key

# 5. Start n8n with new key
docker compose up -d n8n

# 6. Re-import credentials (they'll be encrypted with new key)
# This requires re-entering passwords through the UI
# There's no automated re-encryption tool in n8n OSS

echo "Manual step required: re-enter credentials in n8n UI"
```

### External Secrets Integration

```yaml
# Using Docker secrets (better than environment variables)
version: '3.8'

secrets:
  n8n_encryption_key:
    external: true  # Created with: docker secret create n8n_encryption_key <(openssl rand -hex 32)
  postgres_password:
    external: true

services:
  n8n:
    secrets:
      - n8n_encryption_key
      - postgres_password
    environment:
      # Reference secret file path instead of the value directly
      - N8N_ENCRYPTION_KEY_FILE=/run/secrets/n8n_encryption_key
      - DB_POSTGRESDB_PASSWORD_FILE=/run/secrets/postgres_password
```

---

## Network Security

### Firewall Rules (UFW on Ubuntu)

```bash
# Default deny incoming
ufw default deny incoming
ufw default allow outgoing

# Allow SSH (restrict to your IP in production)
ufw allow from YOUR_IP to any port 22

# Allow HTTPS (nginx)
ufw allow 443/tcp
ufw allow 80/tcp  # For Let's Encrypt challenge only

# Block direct access to n8n port (nginx is the only entrypoint)
ufw deny 5678

# Block database ports from external access
ufw deny 5432
ufw deny 6379

# Enable firewall
ufw enable
ufw status verbose
```

### Network Segmentation with Docker

```yaml
# Isolate services with multiple networks
networks:
  # Public-facing network (only nginx lives here + automation_net bridge)
  frontend_net:
    driver: bridge

  # Internal-only network (all services)
  automation_net:
    driver: bridge
    internal: false  # Can reach internet (n8n needs this for webhooks)

  # Database-only network (postgres and redis, no internet access)
  db_net:
    driver: bridge
    internal: true  # Cannot reach internet

services:
  nginx:
    networks:
      - frontend_net
      - automation_net

  n8n:
    networks:
      - automation_net
      - db_net

  postgres:
    networks:
      - db_net  # Only accessible from automation_net → n8n

  redis:
    networks:
      - db_net
```

### VPN for Admin Access

```bash
# Use WireGuard to restrict n8n admin UI to VPN clients only

# Install WireGuard
apt install wireguard

# Generate server keys
wg genkey | tee server_private_key | wg pubkey > server_public_key

# /etc/wireguard/wg0.conf
[Interface]
PrivateKey = <server_private_key>
Address = 10.0.0.1/24
ListenPort = 51820
PostUp = iptables -A FORWARD -i %i -j ACCEPT; iptables -t nat -A POSTROUTING -o eth0 -j MASQUERADE
PostDown = iptables -D FORWARD -i %i -j ACCEPT; iptables -t nat -D POSTROUTING -o eth0 -j MASQUERADE

[Peer]
PublicKey = <client_public_key>
AllowedIPs = 10.0.0.2/32

# Then restrict nginx to only serve UI on VPN interface
server {
    listen 10.0.0.1:443 ssl;  # VPN interface only
    # ... rest of config
}
```

---

## Webhook Security

### Signature Verification

Every service that sends webhooks provides a signature mechanism. Always verify:

```javascript
// n8n Code node — GitHub webhook signature verification
const crypto = require('crypto');

const payload = $input.item.binary?.data 
  ? Buffer.from($input.item.binary.data, 'base64').toString('utf8')
  : JSON.stringify($input.item.json);

const signature = $input.item.headers['x-hub-signature-256'];
const secret = $env.GITHUB_WEBHOOK_SECRET;

const expectedSignature = 'sha256=' + crypto
  .createHmac('sha256', secret)
  .update(payload)
  .digest('hex');

if (!crypto.timingSafeEqual(
  Buffer.from(signature),
  Buffer.from(expectedSignature)
)) {
  throw new Error('Invalid webhook signature — possible replay attack');
}

return $input.item;
```

```javascript
// Stripe webhook signature verification
const stripe = require('stripe');
const stripeClient = stripe($env.STRIPE_SECRET_KEY);

try {
  const event = stripeClient.webhooks.constructEvent(
    $input.item.binary?.data 
      ? Buffer.from($input.item.binary.data, 'base64').toString('utf8')
      : JSON.stringify($input.item.json),
    $input.item.headers['stripe-signature'],
    $env.STRIPE_WEBHOOK_SECRET
  );
  return [{ json: event }];
} catch (err) {
  throw new Error(`Webhook signature verification failed: ${err.message}`);
}
```

### IP Whitelisting in Nginx

```nginx
# Allow webhooks only from known service IPs
location /webhook/github/ {
    # GitHub's webhook IP ranges (get current list from https://api.github.com/meta)
    allow 192.30.252.0/22;
    allow 185.199.108.0/22;
    allow 140.82.112.0/20;
    allow 143.55.64.0/20;
    deny all;

    proxy_pass http://n8n_backend;
}

location /webhook/stripe/ {
    # Stripe webhook IPs (from https://stripe.com/docs/ips)
    allow 3.18.12.63;
    allow 3.130.192.231;
    # ... (check Stripe docs for current list)
    deny all;

    proxy_pass http://n8n_backend;
}
```

### Rate Limiting

```nginx
# Already in docker/nginx.conf but worth emphasizing:
http {
    # Limit webhook callers
    limit_req_zone $binary_remote_addr zone=webhook:10m rate=30r/m;
    limit_req_zone $binary_remote_addr zone=webhook_strict:10m rate=10r/m;

    location /webhook/ {
        limit_req zone=webhook burst=10 nodelay;
        limit_req_status 429;

        # Return informative error on rate limit
        error_page 429 = @rate_limited;

        proxy_pass http://n8n_backend;
    }

    location @rate_limited {
        add_header Retry-After 60;
        return 429 '{"error":"rate_limited","retry_after":60}';
    }
}
```

---

## RBAC in n8n

### User Roles

n8n has three built-in roles:

```
Owner      — Can do everything: manage users, all workflows, all credentials
Admin      — Can manage workflows and credentials, cannot manage users/billing
Member     — Can create workflows and credentials, cannot see others' private resources

Global scope vs Project scope:
- n8n 1.x introduced Projects for team isolation
- Credentials and workflows can be scoped to a project
- Members only see resources in their projects
```

### Setting Up Users Securely

```bash
# Environment variables for auth setup
N8N_USER_MANAGEMENT_JWT_SECRET=<32-char-random-string>

# Disable self-registration (only owner can invite users)
N8N_USER_MANAGEMENT_DISABLED=false  # keep management enabled
# New users can only join via invitation from owner

# For SSO (see Enterprise-Deployment.md for full SAML/OIDC config):
N8N_AUTH_EXCLUDE_ENDPOINTS=healthz  # Don't require auth for health check

# Session management
N8N_USER_MANAGEMENT_JWT_DURATION_HOURS=168  # 7 days
```

### Credential Visibility Policy

```
Best practice — separate credentials by sensitivity:

High Sensitivity (Owner only):
  - Production database credentials
  - Payment processor keys (Stripe, Braintree)
  - Internal service-to-service tokens

Medium Sensitivity (Admin + specific members):
  - CRM API keys
  - Email service credentials
  - Slack bot tokens

Low Sensitivity (All members):
  - Public API keys (no write access)
  - Webhook endpoints for inbound only
```

---

## API Security

```bash
# n8n API key management
# Generate API key in UI: Settings → API → Create API Key

# Use API key for automation scripts (not username/password)
N8N_API_KEY=<your-api-key>

curl -H "X-N8N-API-KEY: $N8N_API_KEY" \
  https://automation.yourdomain.com/api/v1/workflows

# Rotate API keys regularly
# In n8n UI: Settings → API → Revoke old key → Create new key
# Update all scripts using the old key before revoking

# For programmatic access, restrict API key scope when possible
# (n8n OSS doesn't support scoped API keys, but enterprise does)
```

### Prevent SSRF via HTTP Request Node

```javascript
// n8n Code node — SSRF prevention wrapper
// Add this before any HTTP Request node that uses dynamic URLs

const url = new URL($json.webhookUrl);  // Will throw on invalid URL

// Block private IP ranges
const hostname = url.hostname;
const privateRanges = [
  /^127\./,
  /^10\./,
  /^172\.(1[6-9]|2[0-9]|3[01])\./,
  /^192\.168\./,
  /^169\.254\./,  // Link-local
  /^::1$/,        // IPv6 loopback
  /^localhost$/,
  /\.internal$/,
  /\.local$/
];

if (privateRanges.some(range => range.test(hostname))) {
  throw new Error(`SSRF blocked: ${hostname} is a private/internal address`);
}

// Allowlist external domains (optional — more restrictive)
const allowedDomains = ['api.github.com', 'hooks.slack.com', 'api.stripe.com'];
if (!allowedDomains.includes(hostname)) {
  throw new Error(`Domain not in allowlist: ${hostname}`);
}

return $input.item;
```

---

## OWASP Top 10 Applied to Automation

| OWASP Vulnerability | How it Applies | Mitigation |
|--------------------|----------------|------------|
| A01: Broken Access Control | Unauthorized users modifying critical workflows | RBAC, project isolation, MFA |
| A02: Cryptographic Failures | Credentials stored without encryption, HTTP instead of HTTPS | N8N_ENCRYPTION_KEY, TLS everywhere |
| A03: Injection | SQL/command injection via user-controlled workflow input | Parameterized queries, input validation Code nodes |
| A04: Insecure Design | Workflows that process untrusted data without validation | Validate all external inputs before processing |
| A05: Security Misconfiguration | Default admin:admin credentials, debug mode in prod | Strong passwords, disable debug, review env vars |
| A06: Vulnerable Components | Outdated n8n version, malicious community nodes | Pin versions, review community node source code |
| A07: Auth/Session Failures | Weak JWT secrets, long-lived sessions | Strong JWT_SECRET, short session duration |
| A08: SSRF | HTTP Request nodes calling internal services | SSRF prevention wrapper, network segmentation |
| A09: Logging Failures | Not logging failed auth attempts, missing audit trail | Centralized logging, audit log retention |
| A10: SSRF (server-side) | Webhooks triggering internal-only endpoints | IP allowlisting, signature verification |

---

## Security Audit Checklist

Run this checklist before going to production and quarterly thereafter:

```bash
#!/bin/bash
# scripts/security-audit.sh

echo "=== n8n Security Audit ==="
echo ""

# 1. Check TLS configuration
echo "[1] TLS Configuration"
echo "  Checking SSL certificate expiry..."
echo | openssl s_client -connect automation.yourdomain.com:443 2>/dev/null \
  | openssl x509 -noout -enddate

# 2. Check for exposed ports
echo ""
echo "[2] Exposed Ports"
echo "  Open ports on this host:"
ss -tlnp | grep -E "5432|6379|5678|9090|3100"
echo "  (Ports 5432, 6379 should NOT appear — only 443/80 should be external)"

# 3. Verify environment variables don't contain obvious weak secrets
echo ""
echo "[3] Secret Strength"
docker inspect n8n_app --format='{{range .Config.Env}}{{println .}}{{end}}' \
  | grep -E "PASSWORD|SECRET|KEY" \
  | awk -F= '{if(length($2) < 16) print "  WEAK: " $1 " is only " length($2) " chars"}'

# 4. Check container runs as non-root
echo ""
echo "[4] Container User"
docker exec n8n_app id
echo "  (Should be uid=1000 — not root)"

# 5. Verify no debug mode
echo ""
echo "[5] Debug Mode"
docker inspect n8n_app --format='{{range .Config.Env}}{{println .}}{{end}}' \
  | grep "LOG_LEVEL\|DEBUG"

# 6. Check n8n version for known CVEs
echo ""
echo "[6] n8n Version"
docker exec n8n_app n8n --version
echo "  Check https://github.com/n8n-io/n8n/security/advisories"

# 7. Verify backup encryption
echo ""
echo "[7] Backup Status"
ls -la /opt/backups/*.gpg 2>/dev/null || echo "  WARNING: No encrypted backups found"

echo ""
echo "=== Audit Complete ==="
```

---

## Compliance Considerations

### GDPR
- Enable execution data pruning (`EXECUTIONS_DATA_PRUNE=true`) — don't retain personal data longer than necessary
- Audit log who accessed workflows processing personal data
- Implement data subject request workflows (export/delete user data)
- Ensure EU data stays in EU (check where your n8n host and connected services are located)

### SOC2
- Enable audit logs and retain for 1+ years
- Enforce MFA for all n8n users
- Document change management process for workflow modifications
- Encrypt all data at rest and in transit
- Maintain an inventory of all credentials and which workflows use them

### HIPAA
- Ensure n8n host is in a HIPAA-compliant environment (AWS us-east-1 with BAA, etc.)
- Encrypt all PHI at rest (n8n credentials encryption + full disk encryption)
- Audit log all access to workflows that process PHI
- Enable automatic session timeout: `N8N_USER_MANAGEMENT_JWT_DURATION_HOURS=8`
- Do not log PHI in workflow execution data — use EXECUTIONS_DATA_SAVE_MANUAL_EXECUTIONS=false in production

---

## Common Mistakes

**1. Default n8n credentials in production**
The first thing anyone tries is admin/admin or the email/password from the setup wizard with a weak password.

**2. Webhook endpoints with no validation**
Anyone who discovers your webhook URL can trigger your workflows with arbitrary data.

**3. N8N_ENCRYPTION_KEY in the database backup**
If a backup is stolen, they have both the encrypted credentials AND the key. Store them separately.

**4. Community nodes from unknown authors**
Community nodes run with full Node.js privileges. Review source code before installing any community node in production.

**5. No rate limiting on webhook endpoints**
Without rate limiting, a single source can DOS your n8n instance by flooding webhooks.

---

## Further Reading

- [n8n security documentation](https://docs.n8n.io/hosting/security/)
- [OWASP Top 10](https://owasp.org/www-project-top-ten/)
- [OWASP API Security Top 10](https://owasp.org/www-project-api-security/)
- [CIS Benchmarks for Docker](https://www.cisecurity.org/benchmark/docker)
- [NIST Cybersecurity Framework](https://www.nist.gov/cyberframework)
- [WireGuard documentation](https://www.wireguard.com/)

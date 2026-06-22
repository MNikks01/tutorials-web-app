# Module 48: Database Security

## Introduction

Database security protects your most valuable asset — data. A single breach can expose millions of user records, violate regulations (GDPR, HIPAA, PCI-DSS), and destroy trust. As a backend engineer, you're the first line of defense.

## Why It Exists

Databases are the #1 target for attackers because they contain what attackers want: personal data, credentials, financial information. The 2017 Equifax breach (147M records) was caused by an unpatched web framework, but the data was in the database.

## Core Concepts

### Defense in Depth

```mermaid
graph TD
    Internet[Internet] --> FW[Firewall / VPC]
    FW --> WAF[WAF / API Gateway]
    WAF --> App[Application - Input Validation]
    App --> Auth[Authentication / Authorization]
    Auth --> DB[Database - Row-Level Security]
    DB --> Encrypt[Encryption at Rest]
    
    style FW fill:#ffcdd2
    style WAF fill:#ffcdd2
    style App fill:#fff3e0
    style Auth fill:#fff3e0
    style DB fill:#c8e6c9
    style Encrypt fill:#c8e6c9
```

### SQL Injection Prevention

```javascript
// ❌ VULNERABLE — string concatenation
app.get('/users', async (req, res) => {
  const name = req.query.name;
  // Attacker sends: name = "'; DROP TABLE users; --"
  const result = await pool.query(`SELECT * FROM users WHERE name = '${name}'`);
  // Executes: SELECT * FROM users WHERE name = ''; DROP TABLE users; --'
});

// ✅ SAFE — parameterized query
app.get('/users', async (req, res) => {
  const result = await pool.query('SELECT * FROM users WHERE name = $1', [req.query.name]);
  // Parameter is treated as data, never as SQL code
});

// ✅ SAFE — MongoDB with validation
app.get('/users', async (req, res) => {
  // Validate and sanitize input
  const name = String(req.query.name).slice(0, 100);
  const result = await db.collection('users').findOne({ name });
});
```

### NoSQL Injection

```javascript
// ❌ VULNERABLE — MongoDB operator injection
app.post('/login', async (req, res) => {
  const { username, password } = req.body;
  // Attacker sends: { username: "admin", password: { "$ne": "" } }
  // Query becomes: find({ username: "admin", password: { $ne: "" } })
  // Returns admin user without knowing the password!
  const user = await db.collection('users').findOne({ username, password });
});

// ✅ SAFE — validate types
app.post('/login', async (req, res) => {
  const username = String(req.body.username);
  const password = String(req.body.password);
  
  const user = await db.collection('users').findOne({ username });
  if (!user || !await bcrypt.compare(password, user.passwordHash)) {
    return res.status(401).json({ error: 'Invalid credentials' });
  }
});
```

### Authentication and Authorization

```sql
-- PostgreSQL: Create application-specific user with minimal privileges
CREATE USER app_readonly WITH PASSWORD 'strong-random-password';
GRANT CONNECT ON DATABASE myapp TO app_readonly;
GRANT USAGE ON SCHEMA public TO app_readonly;
GRANT SELECT ON ALL TABLES IN SCHEMA public TO app_readonly;

CREATE USER app_readwrite WITH PASSWORD 'another-strong-password';
GRANT CONNECT ON DATABASE myapp TO app_readwrite;
GRANT USAGE ON SCHEMA public TO app_readwrite;
GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO app_readwrite;

-- Row-Level Security (multi-tenant isolation)
ALTER TABLE documents ENABLE ROW LEVEL SECURITY;

CREATE POLICY tenant_isolation ON documents
  USING (tenant_id = current_setting('app.current_tenant')::INTEGER);

-- Set tenant context per request
SET app.current_tenant = '42';
SELECT * FROM documents; -- Only sees tenant 42's documents
```

### Network Security

```yaml
# Docker Compose: Database not exposed to host network
services:
  postgres:
    image: postgres:16
    # NO ports mapping — only accessible from app network
    networks:
      - internal
    environment:
      POSTGRES_PASSWORD_FILE: /run/secrets/db_password
    secrets:
      - db_password
  
  app:
    image: myapp
    networks:
      - internal
      - external
    depends_on:
      - postgres

networks:
  internal:
    internal: true  # No external access
  external:

secrets:
  db_password:
    file: ./secrets/db_password.txt
```

### Secrets Management

```javascript
// ❌ NEVER hardcode credentials
const pool = new Pool({ password: 'mysecretpassword' });

// ✅ Use environment variables (minimum)
const pool = new Pool({ password: process.env.DB_PASSWORD });

// ✅✅ Use a secrets manager (production)
const { SecretsManager } = require('@aws-sdk/client-secrets-manager');
const sm = new SecretsManager({ region: 'us-east-1' });

async function getDbCredentials() {
  const secret = await sm.getSecretValue({ SecretId: 'prod/database/credentials' });
  return JSON.parse(secret.SecretString);
}
```

## Common Mistakes

1. **Database exposed to public internet** — always behind VPC/firewall
2. **Using root/admin credentials in application** — use least-privilege users
3. **Credentials in source code** — use environment variables or secrets manager
4. **No encryption in transit** — always use TLS for database connections
5. **No input validation** — SQL injection is still in the OWASP Top 10
6. **Shared database users** — each service should have its own credentials

## Best Practices

1. Never expose database ports to the public internet
2. Use parameterized queries exclusively
3. Implement least-privilege access (separate users for read/write)
4. Enable TLS for all database connections
5. Use a secrets manager for credentials
6. Enable audit logging
7. Regularly rotate credentials
8. Use Row-Level Security for multi-tenant applications
9. Keep databases patched and updated

## Summary

Database security is layers: network isolation (VPC), authentication (strong passwords, TLS), authorization (least-privilege, RLS), application security (parameterized queries), and encryption (at rest and in transit). Every layer is necessary because every layer can be bypassed individually.

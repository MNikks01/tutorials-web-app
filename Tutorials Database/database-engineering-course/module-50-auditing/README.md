# Module 50: Database Auditing

## Introduction

Auditing records who accessed what data, when, and what changes they made. It's required for compliance (SOX, HIPAA, GDPR, PCI-DSS) and essential for forensic investigation after security incidents.

## Core Concepts

### Audit Levels

| Level | What It Captures | Implementation |
|-------|-----------------|---------------|
| **Connection audit** | Who connected, from where, when | Database logs |
| **Statement audit** | What SQL was executed | Database logs, pg_stat_statements |
| **Object audit** | Who accessed which tables | Row-level triggers |
| **Change audit** | What data changed (before/after) | Application-level audit trail |

### PostgreSQL Audit Trail with Triggers

```sql
-- Generic audit table
CREATE TABLE audit_log (
    id BIGSERIAL PRIMARY KEY,
    table_name TEXT NOT NULL,
    operation TEXT NOT NULL,         -- INSERT, UPDATE, DELETE
    user_name TEXT NOT NULL DEFAULT current_user,
    old_data JSONB,
    new_data JSONB,
    changed_at TIMESTAMPTZ DEFAULT NOW(),
    client_ip INET DEFAULT inet_client_addr(),
    app_user_id INTEGER              -- application-level user
);

-- Audit trigger function
CREATE OR REPLACE FUNCTION audit_trigger_func()
RETURNS TRIGGER AS $$
BEGIN
    INSERT INTO audit_log (table_name, operation, old_data, new_data, app_user_id)
    VALUES (
        TG_TABLE_NAME,
        TG_OP,
        CASE WHEN TG_OP IN ('UPDATE','DELETE') THEN to_jsonb(OLD) END,
        CASE WHEN TG_OP IN ('INSERT','UPDATE') THEN to_jsonb(NEW) END,
        current_setting('app.user_id', true)::INTEGER
    );
    RETURN COALESCE(NEW, OLD);
END;
$$ LANGUAGE plpgsql;

-- Apply to tables
CREATE TRIGGER audit_users AFTER INSERT OR UPDATE OR DELETE ON users
    FOR EACH ROW EXECUTE FUNCTION audit_trigger_func();
CREATE TRIGGER audit_orders AFTER INSERT OR UPDATE OR DELETE ON orders
    FOR EACH ROW EXECUTE FUNCTION audit_trigger_func();
```

### Application-Level Audit (Node.js)

```javascript
// Set application user context for audit trail
app.use(async (req, res, next) => {
  if (req.user) {
    const client = await pool.connect();
    await client.query("SET app.user_id = $1", [req.user.id]);
    req.dbClient = client;
  }
  next();
});

// Audit middleware for Express
function auditLog(action) {
  return async (req, res, next) => {
    const startTime = Date.now();
    const originalJson = res.json.bind(res);
    
    res.json = (body) => {
      // Log audit event
      pool.query(`
        INSERT INTO api_audit_log (user_id, action, resource, method, status, duration_ms, ip)
        VALUES ($1, $2, $3, $4, $5, $6, $7)
      `, [req.user?.id, action, req.originalUrl, req.method, res.statusCode,
          Date.now() - startTime, req.ip]);
      
      return originalJson(body);
    };
    next();
  };
}

app.delete('/api/users/:id', auditLog('delete_user'), deleteUserHandler);
```

### MongoDB Change Streams for Audit

```javascript
const changeStream = db.collection('users').watch([], { fullDocument: 'updateLookup' });

changeStream.on('change', async (change) => {
  await db.collection('audit_log').insertOne({
    collection: change.ns.coll,
    operation: change.operationType,
    documentId: change.documentKey._id,
    fullDocument: change.fullDocument,
    updateDescription: change.updateDescription,
    timestamp: change.clusterTime,
    // Add application context from headers/session
  });
});
```

## Best Practices

1. Audit all data access to sensitive tables (PII, financial, health)
2. Store audit logs separately from operational data (different database/storage)
3. Make audit logs append-only (no UPDATE or DELETE permissions)
4. Include both database-level user and application-level user
5. Retain audit logs per compliance requirements (typically 1-7 years)
6. Encrypt audit logs at rest
7. Monitor for anomalous access patterns

## Summary

Auditing answers "who did what, when, and to which data." Implement at multiple levels: database connection logs, SQL statement logging, change-capture triggers, and application-level audit trails. Store audit data separately, make it immutable, and retain per compliance requirements.

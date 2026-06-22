# Module 49: Database Encryption

## Introduction

Encryption protects data at two levels: **at rest** (data stored on disk) and **in transit** (data moving between application and database). Both are required for compliance (GDPR, HIPAA, PCI-DSS) and for defense against physical theft and network interception.

## Core Concepts

### Encryption at Rest

```mermaid
graph TD
    subgraph "Encryption at Rest"
        App[Application] --> DB[Database Engine]
        DB --> Encrypt[Encryption Layer]
        Encrypt --> Disk[Encrypted Data on Disk]
    end
    
    subgraph "Key Management"
        KMS[AWS KMS / HashiCorp Vault]
        KMS -->|Data Key| Encrypt
    end
```

**Approaches:**

| Level | What's Encrypted | Managed By | Example |
|-------|-----------------|-----------|---------|
| **Full-disk** | Entire disk | OS/cloud provider | AWS EBS encryption, LUKS |
| **Database-level** | Tablespace/data files | Database engine | PostgreSQL TDE, MongoDB encryption |
| **Column-level** | Specific columns | Application | pgcrypto, application-level AES |
| **Client-side** | Data before it reaches DB | Application | Encrypt in Node.js, store ciphertext |

### PostgreSQL Encryption

```sql
-- Column-level encryption with pgcrypto
CREATE EXTENSION pgcrypto;

-- Encrypt sensitive data
INSERT INTO users (email, ssn_encrypted) VALUES (
  'nikhil@example.com',
  pgp_sym_encrypt('123-45-6789', 'encryption-key-from-vault')
);

-- Decrypt when reading
SELECT email, pgp_sym_decrypt(ssn_encrypted, 'encryption-key-from-vault') AS ssn
FROM users WHERE id = 1;
```

### Application-Level Encryption (Node.js)

```javascript
const crypto = require('crypto');

const ALGORITHM = 'aes-256-gcm';
const KEY = Buffer.from(process.env.ENCRYPTION_KEY, 'hex'); // 32 bytes

function encrypt(plaintext) {
  const iv = crypto.randomBytes(16);
  const cipher = crypto.createCipheriv(ALGORITHM, KEY, iv);
  let encrypted = cipher.update(plaintext, 'utf8', 'hex');
  encrypted += cipher.final('hex');
  const tag = cipher.getAuthTag().toString('hex');
  return `${iv.toString('hex')}:${tag}:${encrypted}`;
}

function decrypt(ciphertext) {
  const [ivHex, tagHex, encrypted] = ciphertext.split(':');
  const decipher = crypto.createDecipheriv(ALGORITHM, KEY, Buffer.from(ivHex, 'hex'));
  decipher.setAuthTag(Buffer.from(tagHex, 'hex'));
  let decrypted = decipher.update(encrypted, 'hex', 'utf8');
  decrypted += decipher.final('utf8');
  return decrypted;
}

// Store encrypted, search by hash
async function storeUser(email, ssn) {
  const ssnEncrypted = encrypt(ssn);
  const ssnHash = crypto.createHash('sha256').update(ssn).digest('hex');
  
  await pool.query(
    'INSERT INTO users (email, ssn_encrypted, ssn_hash) VALUES ($1, $2, $3)',
    [email, ssnEncrypted, ssnHash]
  );
}
```

### Encryption in Transit (TLS)

```javascript
// PostgreSQL with TLS
const pool = new Pool({
  host: 'db.example.com',
  ssl: {
    rejectUnauthorized: true,
    ca: fs.readFileSync('/certs/ca.pem'),
    key: fs.readFileSync('/certs/client-key.pem'),
    cert: fs.readFileSync('/certs/client-cert.pem')
  }
});

// MongoDB with TLS
const client = new MongoClient('mongodb://db.example.com:27017/myapp', {
  tls: true,
  tlsCAFile: '/certs/ca.pem',
  tlsCertificateKeyFile: '/certs/client.pem'
});

// Redis with TLS
const redis = new Redis({
  host: 'redis.example.com',
  port: 6380,
  tls: { ca: fs.readFileSync('/certs/ca.pem') }
});
```

### MongoDB Client-Side Field-Level Encryption (CSFLE)

```javascript
// MongoDB CSFLE — data is encrypted BEFORE reaching the server
const { ClientEncryption } = require('mongodb-client-encryption');

const encryption = new ClientEncryption(client, {
  keyVaultNamespace: 'encryption.__keyVault',
  kmsProviders: { aws: { accessKeyId: '...', secretAccessKey: '...' } }
});

// The database server never sees plaintext — even a compromised DBA can't read it
```

## Common Mistakes

1. **Storing encryption keys alongside encrypted data** — use a KMS
2. **Using ECB mode** — use GCM or CBC with HMAC
3. **Inventing your own encryption** — use proven libraries (crypto, pgcrypto)
4. **Not encrypting backups** — encrypted database + unencrypted backup = useless encryption
5. **Forgetting encryption in transit** — data visible on the network

## Summary

Encryption at rest protects against physical theft and unauthorized disk access. Encryption in transit protects against network interception. Column-level and client-side encryption protect against compromised database administrators. Use all layers, manage keys with a KMS, and encrypt backups too.

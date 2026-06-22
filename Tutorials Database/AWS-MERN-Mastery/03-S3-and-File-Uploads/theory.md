# Module 03: S3 & File Uploads — Theory

## Module Overview

**Learning Goals:**
- Understand S3 core concepts (buckets, objects, keys, prefixes)
- Configure bucket permissions, policies, and CORS
- Implement file uploads from Node.js (server-side and presigned URLs)
- Build a React file upload component
- Use versioning, lifecycle rules, and storage classes
- Handle large files with multipart uploads

---

## Section 1: What is S3?

**S3 (Simple Storage Service)** is AWS's object storage. Unlike a filesystem (which organizes files in directories), S3 stores objects in flat namespaces (buckets) identified by keys.

**Why it exists:** Storing files on EC2 is dangerous — EC2 instances can be terminated, files are local to one instance, and you can't scale. S3 provides durable (11 nines = 99.999999999% durability), highly available, infinitely scalable object storage, decoupled from your compute layer.

**When to use S3 for MERN:**
- User-uploaded files (profile images, documents, videos)
- React app static assets (your production build)
- Backups and exports
- Log archives
- Data shared between multiple EC2/Lambda instances

**When NOT to use S3:**
- Relational data → use RDS
- High-frequency small writes (e.g., counters) → use DynamoDB
- Full-text search → use OpenSearch
- Temporary files < 1 minute → use /tmp or in-memory

---

## Section 2: Core Concepts

### 2.1 Buckets
- Globally unique names (no two buckets in AWS can have the same name)
- Region-specific (data stays in the region you create it)
- Unlimited storage per bucket
- Max 100 buckets per account by default (can increase)

**Naming rules:**
- 3-63 lowercase characters, numbers, hyphens
- Cannot start/end with hyphen
- Cannot look like an IP address

**Good naming pattern:** `{company}-{project}-{purpose}-{environment}`
```
Example: taskflow-mern-uploads-production
         taskflow-mern-frontend-production
         taskflow-mern-backups-production
```

### 2.2 Objects and Keys
- An **object** = a file + its metadata
- A **key** = the object's full path/name within the bucket
- Objects can be 0 bytes to 5 TB

```
Bucket: taskflow-mern-uploads-production
Objects:
  Key: profile-images/user123/avatar.jpg
  Key: profile-images/user456/avatar.png
  Key: documents/invoices/2025/january/inv-001.pdf
  Key: exports/2025-01-15/users-export.csv
```

S3 doesn't have real folders — the slash `/` in keys is just a naming convention that AWS Console visualizes as folders.

### 2.3 Storage Classes

| Class | Use Case | Retrieval | Cost/GB/mo |
|-------|----------|-----------|-----------|
| Standard | Frequently accessed | Milliseconds | $0.023 |
| Standard-IA | Infrequently accessed | Milliseconds | $0.0125 |
| One Zone-IA | Non-critical, infrequent | Milliseconds | $0.01 |
| Glacier Instant | Archives, rare access | Milliseconds | $0.004 |
| Glacier Flexible | Long-term archives | Minutes-hours | $0.0036 |
| Glacier Deep | 7+ year retention | Hours | $0.00099 |

**MERN developer rule:** User uploads → Standard. Old logs/exports → use lifecycle rules to transition to Glacier.

### 2.4 Bucket Permissions

S3 has multiple permission layers:

1. **Block Public Access settings** — Account-level and bucket-level settings that override everything. Enable for all buckets except public static website hosting.
2. **Bucket Policy** — JSON document attached to bucket; can allow cross-account access.
3. **Object ACLs** — Per-object permissions. AWS recommends NOT using ACLs (disable them with Object Ownership setting).
4. **IAM Policies** — Identity-based policies controlling who can access the bucket.
5. **Presigned URLs** — Time-limited URLs granting temporary access to specific objects.

**Recommended setup for MERN upload bucket:**
- Block Public Access: ALL enabled
- No public ACLs
- IAM Role grants server-side access
- Presigned URLs for client-side uploads/downloads

---

## Section 3: Upload Strategies

### Strategy 1: Server-Side Upload (Simple, but inefficient)

```
User → React → POST /api/upload → Node.js → S3
```

Pros: Simple, full control, can validate before upload
Cons: File goes through your server twice (bandwidth, cost, latency), ties up server memory, slow for large files

Use when: Small files (<5MB), need server-side validation before upload, corporate compliance requires server processing.

### Strategy 2: Presigned URL Upload (Recommended)

```
User → React → POST /api/presign → Node.js → Presigned URL → React → S3 directly
```

Pros: File goes directly from browser to S3 (bypasses server), server only handles metadata, scales infinitely, fast
Cons: Slightly more complex to implement

Use when: User uploads (profile images, documents), large files, high upload volume.

### Strategy 3: Multipart Upload (For large files)

```
File split into chunks → Upload chunks in parallel → S3 assembles them
```

Pros: Handles files up to 5 TB, resumable, parallel uploads
Use when: Video files, large data exports, anything > 100MB.

---

## Section 4: CORS Configuration

Your React app (running on `https://myapp.com`) will upload directly to S3. S3 must allow cross-origin requests.

```json
[
  {
    "AllowedHeaders": ["*"],
    "AllowedMethods": ["GET", "PUT", "POST", "DELETE"],
    "AllowedOrigins": ["https://myapp.com", "https://www.myapp.com"],
    "ExposeHeaders": ["ETag", "x-amz-request-id"],
    "MaxAgeSeconds": 3000
  }
]
```

Never use `"AllowedOrigins": ["*"]` in production — restrict to your actual domain.

---

## Section 5: Versioning

With versioning enabled, S3 keeps all versions of every object. Deleting an object adds a "delete marker" — the actual data is not lost.

**Enable versioning when:**
- User-uploaded files that should never be permanently deleted
- Auditable records (contracts, invoices)
- Configuration files that might need rollback

**Cost:** You pay for all versions. Use lifecycle rules to expire old versions.

---

## Section 6: Lifecycle Rules

Automatically transition or expire objects based on age:

```
Day 0:   Upload → Standard storage
Day 30:  Transition to Standard-IA (46% cheaper)
Day 90:  Transition to Glacier (83% cheaper)
Day 365: Delete (or keep indefinitely)
```

**Common rules for MERN apps:**

1. `temp-uploads/` → Delete after 7 days (failed/incomplete uploads)
2. `exports/` → Transition to Glacier after 30 days
3. Old object versions → Delete after 90 days
4. Incomplete multipart uploads → Abort after 7 days (important — these incur charges!)

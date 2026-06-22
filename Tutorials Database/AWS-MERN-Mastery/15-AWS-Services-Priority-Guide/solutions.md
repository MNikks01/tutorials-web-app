# Module 15 — AWS Services Priority Guide: Solutions

## Exercise 1: Service Identification

| Requirement | Service | Why not alternatives |
|---|---|---|
| Frontend hosting | S3 (static website) | EC2 is overkill for static files; costs more, needs maintenance |
| CDN + HTTPS | CloudFront + ACM | ACM certs are free; CloudFront handles HTTPS termination |
| Custom domain | Route 53 | Alias record (free) at apex domain — CNAME not allowed at apex |
| Node.js API | EC2 t3.micro (or Lambda if contact form is low traffic) | ECS is overkill for a portfolio; Lambda has free tier |
| File storage | S3 | Never store files on EC2 disk — they disappear on restart |
| Email sending | SES (Simple Email Service) | SNS is pub/sub, not transactional email |
| Credentials | Secrets Manager or SSM Parameter Store | Never in env vars baked into code |

**Note:** Contact form API could be Lambda + API Gateway — perfectly sized for "send email on form submit" (low frequency, event-driven, ~100ms execution).

---

## Exercise 2: IAM Policy

```json
{
  "Version": "2012-10-17",
  "Statement": [
    {
      "Sid": "S3Access",
      "Effect": "Allow",
      "Action": [
        "s3:GetObject",
        "s3:PutObject",
        "s3:DeleteObject",
        "s3:HeadObject"
      ],
      "Resource": "arn:aws:s3:::portfolio-uploads-123456789/*"
    },
    {
      "Sid": "SecretsManagerAccess",
      "Effect": "Allow",
      "Action": [
        "secretsmanager:GetSecretValue",
        "secretsmanager:DescribeSecret"
      ],
      "Resource": "arn:aws:secretsmanager:us-east-1:*:secret:production/portfolio/db-creds*"
    },
    {
      "Sid": "CloudWatchLogsAccess",
      "Effect": "Allow",
      "Action": [
        "logs:CreateLogStream",
        "logs:PutLogEvents"
      ],
      "Resource": "arn:aws:logs:*:*:log-group:/ecs/portfolio-api:*"
    }
  ]
}
```

**Key points:**
- `s3:::` ARN covers only that bucket's objects (no `s3:ListBucket` unless needed)
- Secrets Manager ARN ends with `*` — AWS appends a 6-char suffix to secret names
- CloudWatch: `CreateLogGroup` not needed if Terraform creates it (prevents Lambda from auto-creating groups with no retention)

---

## Exercise 3: Architecture Tier Selection

**Scenario A → Startup (~$35/month)**
Single EC2 t3.micro + S3 + CloudFront. No RDS needed for a simple portfolio (SQLite or MongoDB Atlas free tier). A $30 budget doesn't allow RDS.

**Scenario B → High-Availability (~$200/month)**
Multi-AZ RDS required (cannot afford downtime). ALB + 2 EC2 instances (or ECS with auto-scaling) for redundancy. Route 53 health checks for automatic failover.

**Scenario C → Multi-Tenant SaaS (~$500/month)**
Not about geography or availability — it's about data isolation. PostgreSQL Row-Level Security (RLS) with Cognito custom tenant_id attribute. ECS for stateless containers. VPC for network isolation.

**Scenario D → Multi-Region (~$800/month)**
RTO < 1 minute means failover must be automatic, and the standby must already have data. Aurora Global Database (< 1s replication lag), Route 53 health-check failover, active-passive setup in us-east-1 (primary) and eu-west-2 (standby).

---

## Exercise 4: S3 Presigned URL Implementation

### Backend

```javascript
import { randomUUID }       from 'crypto';
import { S3Client, HeadObjectCommand } from '@aws-sdk/client-s3';
import { getSignedUrl }    from '@aws-sdk/s3-request-presigner';
import { PutObjectCommand } from '@aws-sdk/client-s3';

const s3     = new S3Client({ region: process.env.AWS_REGION });
const BUCKET = process.env.S3_BUCKET;

// Step 1: Presign
app.post('/upload/presign', requireAuth, async (req, res) => {
  const { fileName, fileType, fileSize } = req.body;

  if (fileSize > 50 * 1024 * 1024) {
    return res.status(400).json({ error: 'Max file size is 50MB' });
  }

  const fileId = randomUUID();
  const key    = `uploads/${req.user.sub}/${fileId}-${fileName}`;

  const uploadUrl = await getSignedUrl(s3, new PutObjectCommand({
    Bucket:      BUCKET,
    Key:         key,
    ContentType: fileType,
  }), { expiresIn: 3600 });

  // Save pending upload record
  await db.query(
    'INSERT INTO uploads (id, user_id, s3_key, status) VALUES ($1, $2, $3, $4)',
    [fileId, req.user.sub, key, 'pending']
  );

  res.json({ uploadUrl, fileId, key });
});

// Step 3: Confirm
app.post('/upload/:fileId/confirm', requireAuth, async (req, res) => {
  const { fileId } = req.params;

  const upload = await db.query(
    'SELECT * FROM uploads WHERE id = $1 AND user_id = $2 AND status = $3',
    [fileId, req.user.sub, 'pending']
  );
  if (!upload.rows[0]) return res.status(404).json({ error: 'Upload not found' });

  // Verify it actually landed in S3
  try {
    const head = await s3.send(new HeadObjectCommand({
      Bucket: BUCKET,
      Key:    upload.rows[0].s3_key,
    }));
    await db.query(
      'UPDATE uploads SET status=$1, size=$2, content_type=$3 WHERE id=$4',
      ['complete', head.ContentLength, head.ContentType, fileId]
    );
    res.json({ url: `https://${BUCKET}.s3.amazonaws.com/${upload.rows[0].s3_key}` });
  } catch {
    res.status(400).json({ error: 'File not found in S3 — upload may have failed' });
  }
});
```

### Frontend Hook

```javascript
// hooks/useFileUpload.js
export function useFileUpload() {
  const [progress, setProgress] = useState(0);
  const [status, setStatus]     = useState('idle'); // idle | presigning | uploading | confirming | done | error
  const [error, setError]       = useState(null);

  const upload = async (file) => {
    setStatus('presigning');
    setError(null);

    try {
      // Step 1
      const { data } = await api.post('/upload/presign', {
        fileName: file.name,
        fileType: file.type,
        fileSize: file.size,
      });

      // Step 2: XHR for progress tracking
      setStatus('uploading');
      await new Promise((resolve, reject) => {
        const xhr = new XMLHttpRequest();
        xhr.upload.onprogress = (e) => {
          if (e.lengthComputable) setProgress(Math.round(e.loaded / e.total * 100));
        };
        xhr.onload  = () => (xhr.status === 200 ? resolve() : reject(new Error(`S3 returned ${xhr.status}`)));
        xhr.onerror = () => reject(new Error('Network error during upload'));
        xhr.open('PUT', data.uploadUrl);
        xhr.setRequestHeader('Content-Type', file.type);  // REQUIRED — must match presign ContentType
        xhr.send(file);
      });

      // Step 3
      setStatus('confirming');
      const { data: result } = await api.post(`/upload/${data.fileId}/confirm`);

      setStatus('done');
      return result;
    } catch (err) {
      setError(err.message);
      setStatus('error');
      throw err;
    }
  };

  return { upload, progress, status, error };
}
```

---

## Exercise 5: CloudWatch Queries Explained

**Query A — Error rate over time:**
- `bin(5m)` groups errors into 5-minute buckets
- Use case: "Is error rate increasing?" Spot spikes after deploys
- The `stats count()` turns it into a time-series you can graph

**Query B — Slow endpoints:**
- Finds which API paths have the highest average latency
- Use case: "What should we optimize first?" Sorted by worst average performance
- `filter duration > 1000` pre-filters to only slow requests (> 1 second)

**Query C — Fatal/OOM/killed messages:**
- Looks for process-killing events — out of memory, unhandled fatal errors
- Use case: "Why did the container restart?" OOM kills are silent without this
- These don't appear in normal error logs; they come from the process manager or container runtime

---

## Exercise 6: Secret Rotation Readiness

**Problem with current code:**
When Secrets Manager rotates the password, `pool` still holds the old credentials. All new connections fail with "authentication failed". The app crashes or returns 500s until restarted.

**Fixed code (SecretCache pattern + lazy pool):**

```javascript
import { SecretsManagerClient, GetSecretValueCommand } from '@aws-sdk/client-secrets-manager';
import pg from 'pg';

const smClient = new SecretsManagerClient({ region: process.env.AWS_REGION });
const cache    = new Map();
const TTL      = 60 * 60 * 1000; // 1 hour

async function getSecret(name) {
  const cached = cache.get(name);
  if (cached && cached.expiresAt > Date.now()) return cached.value;
  const { SecretString } = await smClient.send(new GetSecretValueCommand({ SecretId: name }));
  const value = JSON.parse(SecretString);
  cache.set(name, { value, expiresAt: Date.now() + TTL });
  return value;
}

// Lazy pool — created on first request, not at module load time
let _pool = null;

export async function getPool() {
  if (_pool) return _pool;
  const creds = await getSecret(process.env.SECRET_NAME);
  _pool = new pg.Pool({
    host:     creds.host,
    port:     creds.port || 5432,
    database: creds.database,
    user:     creds.username,
    password: creds.password,
    ssl:      { rejectUnauthorized: false },
    max:      10,
  });
  return _pool;
}
```

**Why lazy pool is needed:**
- At module load time, Secrets Manager isn't ready (Lambda cold start, ECS task startup)
- The pool is created with credentials from that moment — if the secret rotates while the pool is alive, the pool still uses old credentials
- Lazy initialization + a pool `error` listener that clears `_pool` allows the next request to create a fresh pool with fresh credentials after rotation

---

## Exercise 7: Cost Estimation

### Scenario A — Startup (~$35/month)

| Service | Spec | Estimated Cost |
|---|---|---|
| EC2 t3.small | On-demand, 730hr/mo | ~$16/mo |
| RDS db.t3.micro | Single-AZ, 20 GB gp3 | ~$15/mo |
| S3 | 10 GB storage + 1 GB egress | ~$0.26/mo |
| CloudFront | 10 GB transfer out | ~$0.85/mo |
| Route 53 | 1 hosted zone | ~$0.50/mo |
| **Total** | | **~$33/month** |

### Scenario B — HA (~$200/month)

| Service | Spec | Estimated Cost |
|---|---|---|
| EC2 t3.small ×2 | On-demand | ~$32/mo |
| ALB | + 10 GB processed | ~$18/mo |
| RDS db.t3.medium | Multi-AZ, 20 GB gp3 | ~$95/mo |
| NAT Gateway ×2 | + 10 GB processed | ~$68/mo |
| S3 + CloudFront | Same as A | ~$1/mo |
| Route 53 | 1 zone + health checks | ~$3/mo |
| **Total** | | **~$217/month** |

**Key cost driver in HA:** Multi-AZ RDS doubles the DB cost. NAT Gateways are expensive ($0.045/GB processed). Consolidating to 1 NAT Gateway saves ~$34/mo but loses AZ redundancy for outbound traffic.

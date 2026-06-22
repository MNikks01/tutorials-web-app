# ETL Workflows — Extract, Transform, Load Patterns

## Concept Explanation

ETL (Extract, Transform, Load) is the backbone of data engineering. It describes the process of pulling data from one or more sources, reshaping it to match a target schema or business rule, and writing it to a destination system. Every integration that moves data between systems — from syncing a CRM to a data warehouse, to feeding an analytics dashboard, to migrating legacy databases — is fundamentally an ETL pipeline.

The pattern exists because real-world systems speak different "languages": different schemas, data types, date formats, encoding standards, and business semantics. ETL is the universal translator.

**Why ETL matters for automation engineers:**
- 80% of automation work is data movement and transformation
- Bad ETL = bad decisions (garbage in, garbage out)
- ETL failures can cascade across downstream systems
- Understanding ETL lets you build reliable, recoverable pipelines

---

## Internal Working

```
EXTRACT phase:
  Source System → [Connector/Adapter] → Raw Data Buffer

TRANSFORM phase:
  Raw Data → [Validation] → [Cleaning] → [Mapping] → [Enrichment] → Transformed Data

LOAD phase:
  Transformed Data → [Writer] → Target System
```

**Extract:** Connect to source systems (databases, APIs, files, streams), read data incrementally or in full, handle pagination, rate limits, authentication, and connection failures.

**Transform:** This is where business logic lives. Cleaning (null handling, deduplication), mapping (field name changes, type casting), enrichment (joining with reference data), aggregation (summing, grouping), and validation (schema enforcement, business rule checks).

**Load:** Write to destination. Can be full replace (truncate-and-load), incremental append, or upsert (insert or update based on a key).

---

## Visual Diagram

### Architecture Diagram

```
┌─────────────────────────────────────────────────────────────────┐
│                        ETL PIPELINE ARCHITECTURE                 │
└─────────────────────────────────────────────────────────────────┘

  SOURCE SYSTEMS                TRANSFORM ENGINE          DESTINATIONS
  ┌──────────────┐             ┌──────────────────┐      ┌──────────────┐
  │  PostgreSQL  │──┐          │                  │      │  Data        │
  │  (CRM DB)    │  │  EXTRACT │  ┌────────────┐  │      │  Warehouse   │
  └──────────────┘  ├─────────►│  │ Validation │  │      │  (BigQuery)  │
  ┌──────────────┐  │          │  └─────┬──────┘  │ LOAD └──────────────┘
  │  REST API    │──┤          │        │          ├─────►┌──────────────┐
  │  (Salesforce)│  │          │  ┌─────▼──────┐  │      │  Analytics   │
  └──────────────┘  │          │  │  Cleaning  │  │      │  (Metabase)  │
  ┌──────────────┐  │          │  └─────┬──────┘  │      └──────────────┘
  │  CSV Files   │──┤          │        │          │      ┌──────────────┐
  │  (S3 Bucket) │  │          │  ┌─────▼──────┐  ├─────►│  MongoDB     │
  └──────────────┘  │          │  │  Mapping   │  │      │  (App DB)    │
  ┌──────────────┐  │          │  └─────┬──────┘  │      └──────────────┘
  │  Webhooks    │──┘          │        │          │
  │  (Stripe)    │             │  ┌─────▼──────┐  │
  └──────────────┘             │  │ Enrichment │  │
                               │  └────────────┘  │
                               └──────────────────┘
                                        │
                               ┌────────▼────────┐
                               │   Error Queue   │
                               │  Dead Letter    │
                               └─────────────────┘
```

### Workflow Diagram: Batch ETL

```
START
  │
  ▼
[Schedule Trigger] ──── (cron: every night at 2am)
  │
  ▼
[Extract] ──── Query source DB for records since last_run_timestamp
  │
  ├── Success ──► [Buffer to Temp Storage]
  │
  └── Failure ──► [Alert + Retry x3] ──► [Abort + Log]
         │
         ▼
  [Validate Schema]
         │
  ├── Pass ──► [Transform Records]
  │               │
  │               ├── Clean nulls, trim strings
  │               ├── Cast types
  │               ├── Apply business rules
  │               └── Enrich from lookup tables
  │
  └── Fail ──► [Send to Error Queue] ──► [Continue with valid records]
         │
         ▼
  [Load to Destination]
         │
  ├── Success ──► [Update Checkpoint] ──► [Log Run Stats] ──► END
  │
  └── Failure ──► [Rollback] ──► [Alert] ──► END
```

---

## Real World Example

**GitHub Actions → MongoDB → Metabase Pipeline**

A development team wants a dashboard showing PR cycle times, deploy frequencies, and bug rates. GitHub's API is the source. Metabase is the dashboard. MongoDB is the intermediate store.

- Extract: Hit GitHub REST API every hour, get merged PRs since last checkpoint
- Transform: Calculate cycle_time (opened → merged), extract author, repo, labels
- Load: Upsert into MongoDB `pull_requests` collection
- Metabase reads from MongoDB to power the engineering metrics dashboard

---

## Business Example

**E-commerce Daily Revenue ETL**

An e-commerce company uses Shopify for orders, Stripe for payments, and a custom warehouse. Finance needs a unified daily revenue report.

```
Sources:
  - Shopify Orders API (order total, SKUs, customer)
  - Stripe Charges API (payment status, fees, refunds)
  - Internal DB (cost of goods, margin data)

Transform:
  - Join Shopify order with Stripe charge by order_id
  - Calculate net_revenue = charge_amount - stripe_fee - refunds
  - Enrich with margin from internal DB
  - Flag orders with status mismatch as "reconciliation_needed"

Load:
  - Insert into data warehouse `daily_revenue` table
  - Trigger report generation at 6am

Business value: Finance team saves 3 hours/day of manual reconciliation.
```

---

## Technical Example

### Node.js ETL Pipeline

```javascript
// etl-pipeline.js
const { MongoClient } = require('mongodb');
const axios = require('axios');

class ETLPipeline {
  constructor(config) {
    this.config = config;
    this.stats = { extracted: 0, transformed: 0, loaded: 0, errors: 0 };
  }

  // EXTRACT: Pull data from source API
  async extract(since) {
    const records = [];
    let page = 1;
    let hasMore = true;

    while (hasMore) {
      const response = await axios.get(`${this.config.sourceUrl}/orders`, {
        params: { since, page, limit: 100 },
        headers: { Authorization: `Bearer ${this.config.apiKey}` }
      });

      records.push(...response.data.orders);
      hasMore = response.data.has_next_page;
      page++;
    }

    this.stats.extracted = records.length;
    return records;
  }

  // TRANSFORM: Clean and reshape data
  transform(records) {
    return records
      .filter(r => r.status !== 'cancelled') // filter rule
      .map(record => {
        try {
          return {
            order_id: record.id,
            customer_email: record.customer?.email?.toLowerCase().trim(),
            total_usd: parseFloat(record.total_price) || 0,
            items_count: record.line_items?.length ?? 0,
            created_at: new Date(record.created_at),
            tags: record.tags ? record.tags.split(',').map(t => t.trim()) : [],
            source: 'shopify',
            etl_loaded_at: new Date()
          };
        } catch (err) {
          this.stats.errors++;
          console.error(`Transform failed for record ${record.id}:`, err.message);
          return null; // send to dead-letter
        }
      })
      .filter(Boolean); // remove nulls
  }

  // LOAD: Upsert into MongoDB
  async load(records, db) {
    const collection = db.collection('orders');
    const ops = records.map(r => ({
      updateOne: {
        filter: { order_id: r.order_id },
        update: { $set: r },
        upsert: true
      }
    }));

    if (ops.length > 0) {
      const result = await collection.bulkWrite(ops, { ordered: false });
      this.stats.loaded = result.upsertedCount + result.modifiedCount;
    }
  }

  async run() {
    const client = new MongoClient(this.config.mongoUri);
    try {
      await client.connect();
      const db = client.db(this.config.dbName);

      // Get checkpoint
      const checkpoint = await db.collection('etl_checkpoints')
        .findOne({ pipeline: 'orders' });
      const since = checkpoint?.last_run ?? new Date(Date.now() - 86400000);

      // ETL
      const raw = await this.extract(since);
      const transformed = this.transform(raw);
      await this.load(transformed, db);

      // Save checkpoint
      await db.collection('etl_checkpoints').updateOne(
        { pipeline: 'orders' },
        { $set: { last_run: new Date(), stats: this.stats } },
        { upsert: true }
      );

      console.log('ETL complete:', this.stats);
    } finally {
      await client.close();
    }
  }
}

// Run
new ETLPipeline({
  sourceUrl: process.env.SHOPIFY_URL,
  apiKey: process.env.SHOPIFY_API_KEY,
  mongoUri: process.env.MONGO_URI,
  dbName: 'ecommerce'
}).run().catch(console.error);
```

---

## Batch vs Real-Time ETL

```
BATCH ETL                          REAL-TIME / STREAMING ETL
─────────────────────────────────  ──────────────────────────────────
Runs on schedule (hourly/daily)    Runs continuously (event-driven)
Processes large chunks at once     Processes one event at a time
Higher latency (minutes/hours)     Low latency (milliseconds/seconds)
Simpler to build and debug         More complex, harder to debug
Lower infrastructure cost          Higher infra cost (always running)
Better for reports/analytics       Better for operational workflows

Tools: cron jobs, n8n scheduled    Tools: Kafka, Kinesis, n8n webhooks,
workflows, Apache Airflow          Apache Flink, AWS Lambda

Use when: batch reports,           Use when: fraud detection,
end-of-day processing,             live dashboards, real-time alerts,
historical backfills               payment processing
```

---

## Step By Step Implementation (n8n ETL)

**Step 1: Set up the Schedule Trigger**
- Node: Schedule Trigger → every day at 2:00 AM
- This is your "clock" for batch ETL

**Step 2: Extract**
- Node: HTTP Request → GET your source API
- Use query params for pagination and date filtering
- Store the last_run timestamp in a static data node or MongoDB

**Step 3: Validate**
- Node: IF → check required fields exist
- Route invalid records to an error path

**Step 4: Transform**
- Node: Code (JavaScript) → map, clean, reshape records
- Handle type casting, null defaults, string normalization here

**Step 5: Enrich (optional)**
- Node: MongoDB → look up reference data (e.g., customer tier)
- Node: Merge → join enrichment data to main records

**Step 6: Load**
- Node: MongoDB → Bulk Write with upsert
- Or: HTTP Request → POST to destination API

**Step 7: Update Checkpoint**
- Node: MongoDB → update `etl_checkpoints` document

**Step 8: Notify**
- Node: Slack → send run summary (records processed, errors)

---

## Practice Exercises

1. **Basic**: Build an ETL that reads a CSV from a URL, filters rows where `amount > 100`, and inserts them into MongoDB.

2. **Intermediate**: Build an incremental ETL using a checkpoint timestamp. It should only process records created since the last run and handle API pagination.

3. **Advanced**: Build a multi-source ETL that joins Shopify orders with Stripe payments, reconciles mismatches, and loads results into two separate destinations: a MongoDB collection and a Google Sheet.

4. **Error Handling**: Add a dead-letter queue to any ETL pipeline. Records that fail transformation should be stored in a `failed_records` collection with the error reason and original data.

5. **Monitoring**: Add pipeline observability — log run duration, records processed per stage, and error rate to a `pipeline_metrics` collection.

---

## Interview Questions

**Q: What is the difference between ETL and ELT?**
A: In ETL, transformation happens before loading into the destination. In ELT, raw data is loaded first, then transformed inside the destination (e.g., using SQL in BigQuery). ELT is favored when the destination has strong compute (like a cloud data warehouse) because you can use SQL for transformation and reprocess raw data anytime.

**Q: How do you handle duplicate records in an ETL pipeline?**
A: Use upsert operations keyed on a natural or surrogate ID. For MongoDB, `updateOne` with `upsert: true`. For SQL, `INSERT ... ON CONFLICT DO UPDATE`. Add a deduplication step in the transform stage if the source can emit the same record multiple times.

**Q: What is an idempotent ETL pipeline?**
A: Running it multiple times with the same input produces the same output without side effects (no double-loading, no data corruption). Achieved via upserts, idempotent keys, and checkpoints that track processed record IDs.

**Q: How do you handle schema changes in source systems?**
A: Use schema validation at extract time and fail loudly or route to a quarantine queue. Add version metadata to records. Implement schema registry (Avro/Protobuf) in high-volume systems. Never silently drop fields.

**Q: What is a checkpoint in ETL?**
A: A persisted marker indicating the last successfully processed position (timestamp, offset, or record ID). Enables incremental processing and restart from failure without reprocessing all data.

---

## Common Mistakes

- **Loading without validation**: Always validate before loading. Bad data in a warehouse is worse than no data.
- **No checkpointing**: Without checkpoints, a failure means reprocessing everything (or losing data).
- **Ignoring errors silently**: Swallowing transform errors means you never know what data was lost.
- **Running full extracts every time**: Incrementally extract using timestamps or change data capture (CDC).
- **Transforming in the load step**: Mixing concerns makes pipelines hard to debug. Keep transform logic isolated.
- **Hardcoding credentials**: Always use environment variables or a secrets manager.
- **Not testing with production-scale data**: Pipelines that work on 100 rows can break on 1 million.

---

## Best Practices

- Always store raw data before transforming (raw layer pattern)
- Use upserts, not inserts, for idempotency
- Log every run's stats: records extracted, transformed, loaded, errored
- Build in retry logic with exponential backoff for source API calls
- Use dead-letter queues for records that fail transformation
- Separate extraction, transformation, and loading into distinct functions/nodes
- Store checkpoints in a durable store (MongoDB, Redis, S3)
- Alert on error rate thresholds, not just total failures
- Document your schema: what each field means and where it came from

---

## Further Reading

- "Fundamentals of Data Engineering" by Joe Reis and Matt Housley
- Apache Airflow documentation — airflow.apache.org
- dbt (data build tool) docs — docs.getdbt.com
- AWS Glue for managed ETL — docs.aws.amazon.com/glue
- n8n ETL templates — n8n.io/workflows
- Change Data Capture with Debezium — debezium.io/documentation

# Data Synchronization

## Concept Explanation

Data synchronization is the process of keeping data consistent across two or more systems — ensuring that when data changes in one place, those changes are reflected everywhere else they need to be, correctly, reliably, and without creating conflicts or data corruption.

In the real world, every business runs multiple systems that each own a piece of the customer/product/order data: a CRM (contacts), an ERP (inventory, orders), an email tool (subscribers), a support system (tickets), a billing system (subscriptions). None of these talk to each other natively. Data sync automation replaces the spreadsheet exports, manual imports, and "just copy it over" processes that inevitably cause stale, duplicate, and contradictory data.

**Sync patterns by direction:**
- **One-way sync**: Data flows from System A to System B. A is the source of truth. (e.g., CRM → email list)
- **Two-way sync**: Data flows in both directions. Changes in either system propagate to the other. (e.g., contact updated in CRM → updated in support tool; contact updated in support tool → updated in CRM)
- **Multi-directional sync**: More than two systems all stay in sync with each other.

**Sync patterns by trigger:**
- **Batch sync**: Run on a schedule — pull all changed records since last run
- **Real-time sync**: Event-driven — a change in one system immediately triggers an update in others
- **Incremental sync**: Only sync records that have changed (using timestamps or change logs)
- **Full sync**: Pull everything every time (expensive, used for initial loads or reconciliation)

**Key challenges:**
- **Conflict resolution**: Two systems modified the same record — which wins?
- **Idempotency**: Running the sync twice should produce the same result
- **Ordering**: Updates should be applied in the order they happened
- **Schema mapping**: Different systems use different field names and data types

---

## Internal Working

```
ONE-WAY SYNC (CRM → Email List):
  1. Query CRM for contacts modified since last_sync_timestamp
  2. For each contact: map CRM fields → email tool fields
  3. Upsert into email tool by email address
  4. Update last_sync_timestamp checkpoint
  Repeat on schedule.

TWO-WAY SYNC (CRM ↔ Support Tool):
  1. Query both systems for records modified since last_sync_timestamp
  2. Deduplicate: find records that exist in both
  3. Resolve conflicts: if same record modified in both, apply conflict strategy
     - Last-write-wins: take the most recently modified version
     - Field-level merge: take each field from whichever system modified it most recently
     - Source-of-truth: one system always wins for specific fields
  4. Push changes to each system
  5. Update checkpoint

CONFLICT DETECTION:
  Record in CRM: { email: "bob@acme.com", phone: "555-1234", modified_at: 14:00 }
  Record in Support: { email: "bob@acme.com", phone: "555-9999", modified_at: 13:00 }
  → CRM is newer → use CRM phone → push "555-1234" to Support
```

---

## Visual Diagram

### Architecture Diagram

```
┌─────────────────────────────────────────────────────────────────────┐
│                   DATA SYNCHRONIZATION ARCHITECTURE                  │
└─────────────────────────────────────────────────────────────────────┘

 SYSTEM A                       SYNC ENGINE                  SYSTEM B
 ┌─────────┐                   ┌───────────────────────┐    ┌─────────┐
 │         │  changes          │                       │    │         │
 │  CRM    │──────────────────►│  CHANGE DETECTOR      │    │ Support │
 │ HubSpot │                   │  • Timestamp query    │    │  Tool   │
 │         │◄──────────────────│  • Webhook listener   │◄───│Zendesk  │
 └─────────┘   updates applied │  • Change log polling │    └─────────┘
                               │                       │
                               │  CONFLICT RESOLVER    │    SYSTEM C
                               │  • Last-write-wins    │    ┌─────────┐
                               │  • Field-level merge  │    │         │
                               │  • Source-of-truth    │◄──►│Billing  │
                               │                       │    │ Stripe  │
                               │  MAPPER               │    └─────────┘
                               │  • Field name mapping │
                               │  • Type casting       │    SYSTEM D
                               │  • Value transform    │    ┌─────────┐
                               │                       │◄──►│  Email  │
                               │  CHECKPOINT STORE     │    │Marketing│
                               │  (MongoDB)            │    └─────────┘
                               │  • last_sync per sys  │
                               │  • sync run log       │
                               └───────────────────────┘
```

### Two-Way Sync Flow with Conflict Resolution

```
SCHEDULE TRIGGER (every 15 minutes)
    │
    ▼
[Fetch changes from CRM since last checkpoint]
    │
    ▼
[Fetch changes from Support Tool since last checkpoint]
    │
    ▼
[Build unified change set]
    │
    ▼
[For each changed record, check both systems]
    │
    ├── Record changed in ONE system only:
    │     → Push change to the other system
    │     → Log sync action
    │
    └── Record changed in BOTH systems (conflict!):
          │
          ├── Same field changed?
          │     → Compare timestamps → newer wins
          │     → Log conflict resolution
          │
          └── Different fields changed?
                → Merge: take CRM value for CRM-owned fields
                         take Support value for Support-owned fields
                → Push merged record to both systems
                → Log field-level merge

[Update checkpoint timestamps for both systems]
[Log sync run stats: records synced, conflicts resolved, errors]
```

---

## Real World Example

**CRM to Email Marketing Sync**

A company uses HubSpot as their CRM and Customer.io for email campaigns. Every contact in HubSpot needs to exist in Customer.io with up-to-date properties so that campaigns can use accurate segmentation.

**Sync runs every 30 minutes:**
1. Query HubSpot for contacts modified in the last 30 minutes
2. For each contact: map HubSpot properties to Customer.io attributes
   - `firstname` → `first_name`
   - `hs_lead_status` → `lead_status`
   - `lifecyclestage` → `lifecycle_stage`
3. Upsert into Customer.io by email address
4. If a contact is marked `unsubscribed` in Customer.io, sync that back to HubSpot

This is mostly one-way (HubSpot → Customer.io) with a narrow two-way sync for unsubscribes. The checkpoint is stored in MongoDB: `{ system: 'hubspot', last_sync: ISODate("...") }`.

---

## Business Example

**Multi-System Customer Data Sync**

```
SYSTEMS INVOLVED:
  CRM (HubSpot) — contacts, deals, company data
  Support (Zendesk) — tickets, customer interactions
  Billing (Stripe) — subscriptions, payment history
  Product DB (MongoDB) — product usage, feature flags

FIELD OWNERSHIP MATRIX (which system is source of truth for each field):
  Field               Source of Truth     Sync To
  ───────────────     ───────────────     ──────────────────
  email               CRM                 Support, Billing, Product
  first_name          CRM                 Support, Product
  last_name           CRM                 Support, Product
  phone               CRM or Support      CRM, Support (merge)
  company             CRM                 Support, Billing
  subscription_plan   Billing             CRM, Support, Product
  monthly_revenue     Billing             CRM (read-only field)
  tickets_open        Support             CRM (read-only)
  last_login          Product             CRM (enrichment)
  feature_flags       Product             Support (agent context)

SYNC RULES:
  Subscription changes in Stripe → immediately sync to CRM and Support
  Contact update in CRM → sync to Support within 15 min
  Ticket resolved in Zendesk → update CRM contact "last_support_resolved"
  New product login → update CRM "last_login_at" + Support user record

CONFLICT RULES:
  If email changes: CRM wins always (email is identity key)
  If phone changes: take most recently modified
  If name changes: CRM wins (support agents shouldn't rename customers)
  If plan changes: Billing wins always
```

---

## Technical Example

### Bidirectional Sync Engine in Node.js

```javascript
// data-sync-engine.js
const { MongoClient } = require('mongodb');
const axios = require('axios');

class DataSyncEngine {
  constructor(config) {
    this.config = config;
  }

  // Get last sync checkpoint for a system
  async getCheckpoint(db, systemName) {
    const checkpoint = await db.collection('sync_checkpoints').findOne({ system: systemName });
    return checkpoint?.last_sync ?? new Date(0); // default: epoch (sync everything)
  }

  // Update checkpoint after successful sync
  async updateCheckpoint(db, systemName) {
    await db.collection('sync_checkpoints').updateOne(
      { system: systemName },
      { $set: { last_sync: new Date() } },
      { upsert: true }
    );
  }

  // Fetch HubSpot contacts modified since timestamp
  async fetchHubSpotChanges(since) {
    const response = await axios.post(
      'https://api.hubapi.com/crm/v3/objects/contacts/search',
      {
        filterGroups: [{
          filters: [{
            propertyName: 'lastmodifieddate',
            operator: 'GTE',
            value: since.getTime()
          }]
        }],
        properties: ['email', 'firstname', 'lastname', 'phone', 'company', 'lifecyclestage', 'hs_lead_status'],
        limit: 100
      },
      { headers: { Authorization: `Bearer ${this.config.hubspotToken}` } }
    );
    return response.data.results;
  }

  // Fetch Zendesk users modified since timestamp
  async fetchZendeskChanges(since) {
    const response = await axios.get(
      `https://${this.config.zendeskDomain}.zendesk.com/api/v2/users.json`,
      {
        params: { start_time: Math.floor(since.getTime() / 1000) },
        auth: { username: this.config.zendeskEmail, password: this.config.zendeskToken }
      }
    );
    return response.data.users;
  }

  // Map HubSpot contact to Zendesk user format
  mapHubSpotToZendesk(contact) {
    return {
      name: `${contact.properties.firstname || ''} ${contact.properties.lastname || ''}`.trim(),
      email: contact.properties.email,
      phone: contact.properties.phone,
      organization: contact.properties.company,
      user_fields: {
        crm_id: contact.id,
        lifecycle_stage: contact.properties.lifecyclestage,
        lead_status: contact.properties.hs_lead_status
      }
    };
  }

  // Map Zendesk user to HubSpot contact format
  mapZendeskToHubSpot(user) {
    return {
      email: user.email,
      firstname: user.name?.split(' ')[0],
      lastname: user.name?.split(' ').slice(1).join(' '),
      phone: user.phone,
      company: user.organization_name,
      zendesk_id: String(user.id),
      last_ticket_at: user.last_login_at
    };
  }

  // Resolve conflict using last-write-wins
  resolveConflict(crmRecord, supportRecord, crmModified, supportModified) {
    // Per-field source of truth
    const fieldOwnership = {
      email: 'crm',
      firstname: 'crm',
      lastname: 'crm',
      phone: 'newer', // whoever modified last
      company: 'crm'
    };

    const merged = {};
    Object.keys(fieldOwnership).forEach(field => {
      const owner = fieldOwnership[field];
      if (owner === 'crm') merged[field] = crmRecord[field];
      else if (owner === 'support') merged[field] = supportRecord[field];
      else if (owner === 'newer') {
        merged[field] = crmModified > supportModified ? crmRecord[field] : supportRecord[field];
      }
    });

    return merged;
  }

  // Upsert contact in Zendesk
  async upsertZendeskUser(userData) {
    try {
      // Search for existing user by email
      const search = await axios.get(
        `https://${this.config.zendeskDomain}.zendesk.com/api/v2/users/search.json`,
        {
          params: { query: `email:${userData.email}` },
          auth: { username: this.config.zendeskEmail, password: this.config.zendeskToken }
        }
      );

      if (search.data.count > 0) {
        const userId = search.data.users[0].id;
        await axios.put(
          `https://${this.config.zendeskDomain}.zendesk.com/api/v2/users/${userId}.json`,
          { user: userData },
          { auth: { username: this.config.zendeskEmail, password: this.config.zendeskToken } }
        );
        return { action: 'updated', id: userId };
      } else {
        const create = await axios.post(
          `https://${this.config.zendeskDomain}.zendesk.com/api/v2/users.json`,
          { user: userData },
          { auth: { username: this.config.zendeskEmail, password: this.config.zendeskToken } }
        );
        return { action: 'created', id: create.data.user.id };
      }
    } catch (err) {
      return { action: 'error', error: err.message };
    }
  }

  // Main sync run
  async run() {
    const client = new MongoClient(this.config.mongoUri);
    try {
      await client.connect();
      const db = client.db('sync');

      const hubspotCheckpoint = await this.getCheckpoint(db, 'hubspot');
      const zendeskCheckpoint = await this.getCheckpoint(db, 'zendesk');

      // Fetch changes from both systems
      const [hubspotChanges, zendeskChanges] = await Promise.all([
        this.fetchHubSpotChanges(hubspotCheckpoint),
        this.fetchZendeskChanges(zendeskCheckpoint)
      ]);

      const stats = { hubspot_to_zendesk: 0, zendesk_to_hubspot: 0, conflicts: 0, errors: 0 };

      // Sync HubSpot → Zendesk
      for (const contact of hubspotChanges) {
        const mapped = this.mapHubSpotToZendesk(contact);
        const result = await this.upsertZendeskUser(mapped);
        if (result.action === 'error') stats.errors++;
        else stats.hubspot_to_zendesk++;

        // Log sync action
        await db.collection('sync_log').insertOne({
          direction: 'hubspot_to_zendesk',
          record_id: contact.id,
          email: contact.properties.email,
          action: result.action,
          timestamp: new Date()
        });
      }

      // Update checkpoints
      await this.updateCheckpoint(db, 'hubspot');
      await this.updateCheckpoint(db, 'zendesk');

      console.log('Sync complete:', stats);
      return stats;
    } finally {
      await client.close();
    }
  }
}

// Idempotency wrapper — safe to run multiple times
class IdempotentSync {
  constructor(syncEngine) {
    this.engine = syncEngine;
    this.runningLock = false;
  }

  async run() {
    if (this.runningLock) {
      console.log('Sync already running, skipping...');
      return;
    }
    this.runningLock = true;
    try {
      return await this.engine.run();
    } finally {
      this.runningLock = false;
    }
  }
}
```

---

## Incremental vs Full Sync Strategy

```
INCREMENTAL SYNC (preferred for ongoing operations)
────────────────────────────────────────────────────
  Query: WHERE modified_at > last_checkpoint
  Processes: Only changed records
  Volume: Small (minutes of changes)
  Risk: Misses records if clock skew between systems
  Checkpoint: Timestamp (or event offset)
  Use when: Regular ongoing sync after initial load

FULL SYNC (use sparingly)
────────────────────────────────────────────────────
  Query: All records
  Processes: Everything
  Volume: Potentially millions of records
  Risk: Overwrites in-flight changes
  Use when: Initial data migration, after a sync failure,
            weekly reconciliation to catch missed incremental changes

HYBRID APPROACH (recommended production pattern)
────────────────────────────────────────────────────
  Every 15 minutes: incremental sync (fast, low volume)
  Every Sunday 2am: full reconciliation sync (catch anything missed)
  After incident/failure: manual full sync trigger
```

---

## Step By Step Implementation (n8n)

**Step 1: Set up Checkpoint Collection**
- MongoDB: `sync_checkpoints` collection with documents `{ system, last_sync }`
- Initialize both systems with `last_sync: new Date(0)` for first run

**Step 2: Scheduled Trigger**
- Schedule: every 15 minutes
- MongoDB: read checkpoints for both systems

**Step 3: Fetch Changes from System A**
- HTTP Request to System A API with `since` filter
- Handle pagination if needed

**Step 4: Fetch Changes from System B**
- HTTP Request to System B API with `since` filter

**Step 5: Build Change Set and Detect Conflicts**
- Code node: join changes by email/ID
- Identify records modified in both systems

**Step 6: Apply Changes**
- For System A changes: upsert into System B
- For System B changes: upsert into System A
- For conflicts: apply resolution strategy, upsert result to both

**Step 7: Update Checkpoints**
- MongoDB: update both checkpoints to `now`

**Step 8: Log and Alert**
- MongoDB: insert sync run record (stats, errors)
- Slack: alert if error count > threshold

---

## Practice Exercises

1. **Basic**: Build a one-way sync that reads all HubSpot contacts modified in the last hour and creates/updates them in a MongoDB contacts collection.

2. **Intermediate**: Add checkpoint management. Store the last sync timestamp in MongoDB. Each run only fetches records modified since the last checkpoint. Update the checkpoint at the end of each successful run.

3. **Advanced**: Build a two-way sync between two MongoDB collections (simulating two systems). Implement field ownership rules — certain fields are only synced in one direction.

4. **Conflict Resolution**: Build a conflict detector that finds records modified in both systems since the last sync. Implement last-write-wins based on `modified_at` timestamp.

5. **Reconciliation**: Build a weekly full-sync reconciliation that compares record counts and a sample of records between two systems to detect drift. Alert if more than 1% difference.

---

## Interview Questions

**Q: What is idempotency and why is it critical for data sync?**
A: An idempotent sync can be run multiple times with the same input and produce the same output without side effects. Critical because syncs can fail midway and be retried, or run concurrently. If your sync isn't idempotent, retries can cause duplicate records, double-increments, or data corruption. Implement idempotency using upserts (not inserts) keyed on a natural ID.

**Q: How do you handle clock skew between systems in incremental sync?**
A: Clock skew means two servers may disagree on what time it is. This can cause records modified just before your checkpoint to be missed. Solutions: subtract a safety buffer from the checkpoint (e.g., `last_sync - 5 minutes`) to ensure overlap, even if it means reprocessing some records. This is safe because you're using upserts. Some systems use monotonically increasing sequence numbers (offsets) instead of timestamps to avoid this.

**Q: What is change data capture (CDC) and how does it differ from timestamp-based sync?**
A: CDC reads the database transaction log (e.g., PostgreSQL WAL, MySQL binlog) to capture every insert, update, and delete in real time. Unlike timestamp-based sync, CDC sees every individual change (including deletes, which timestamp queries miss) in the exact order they happened. Timestamps only give you the current state at the time of query. CDC is more reliable but requires access to the source database transaction log. Tools: Debezium, AWS DMS.

**Q: How do you detect and handle deletions in data sync?**
A: Timestamp-based sync misses deletions (a deleted record has no timestamp to query). Solutions: soft deletes (mark as `deleted: true` with a timestamp instead of removing the record), sync deletion events explicitly from a CDC or audit log, or periodic full-sync reconciliation (records in source but not destination are deletions). Decide whether deletions in System A should delete in System B or just mark inactive.

---

## Common Mistakes

- Using `>` instead of `>=` on timestamp queries — misses records modified at exactly the checkpoint time
- Not accounting for clock skew — records modified right before the checkpoint get missed
- Ignoring deletions — sync only catches creates/updates; hard deletes are invisible
- No idempotency — retrying a failed sync creates duplicates
- Not logging sync actions — when something goes wrong, you have no trace
- Running full sync in production during business hours — it can overload source/target APIs
- Missing pagination — if the API returns 100 records but there are 10,000 changed, you only sync 100

---

## Best Practices

- Always use upserts, never plain inserts — enables safe retries
- Store and update sync checkpoints in a durable store after every successful run
- Add a safety buffer to your checkpoint (overlap by 5 minutes) to handle clock skew
- Handle deletes explicitly — decide your deletion propagation policy upfront
- Implement a weekly full reconciliation sync alongside incremental syncs
- Log every sync action with source, destination, record ID, and outcome
- Rate limit your API calls to avoid hitting destination system rate limits
- Test with real data volumes — a sync that works with 100 records may fail with 100,000

---

## Further Reading

- Debezium — debezium.io (Change Data Capture for databases)
- Apache Kafka Connect for streaming data sync
- "Designing Data-Intensive Applications" by Martin Kleppmann — chapters on replication and consistency
- AWS Database Migration Service docs — docs.aws.amazon.com/dms
- Airbyte — open-source data integration — docs.airbyte.com
- Fivetran for managed data pipelines — fivetran.com/docs

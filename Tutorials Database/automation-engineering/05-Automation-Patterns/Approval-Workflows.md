# Approval Workflows

## Concept Explanation

An approval workflow is an automated process that routes a request through one or more human decision-makers, collects their approve/reject decision, and then executes the appropriate follow-up action. Every organization has these processes — they are just often managed via email chains, Slack back-and-forth, or paper forms, all of which are slow, lossy, and unaudited.

Automating approval workflows replaces the "did you see my email?" chase with a structured, tracked, time-bounded process where every decision is recorded, every escalation happens automatically, and no request disappears into someone's inbox.

**Common approval scenarios:**
- Purchase orders above a dollar threshold
- Employee expense reports
- Leave/PTO requests
- Contract or proposal approvals before sending to client
- Code deployment to production (change management)
- Discount requests in sales
- Budget allocations
- Hiring decisions (offer letter approval)
- Legal review of marketing copy

**Workflow patterns:**
- **Sequential approval**: Each approver must decide before the next one sees it (CFO sees it only after department head approves)
- **Parallel approval**: All approvers receive simultaneously; proceed when all approve (or when a quorum approves)
- **Any-of approval**: Proceed when any one of several approvers approves (first to respond wins)
- **Conditional routing**: Different approvers based on request attributes (amount, department, country)
- **Escalation**: Automatically escalate to a backup if no response within SLA

---

## Internal Working

```
REQUEST SUBMITTED
    │
    ▼
[Validate Request]
  • Required fields present?
  • Submitter authorized?
  • Duplicate check
    │
    ▼
[Determine Approvers]
  • Look up approval matrix (amount → approver tier)
  • Apply routing rules (department head first, then CFO if > $10k)
  • Build approver chain
    │
    ▼
[Notify First Approver]
  • Email / Slack with approve/reject links
  • Start SLA timer (e.g., 24 hours)
    │
    ├── [Approved] → Move to next approver (if sequential)
    │                OR execute approval action (if final)
    │
    ├── [Rejected] → Notify submitter with reason
    │                Log rejection → END
    │
    └── [No response within SLA]
              │
              ▼
         [Escalate]
           → Notify backup approver
           → Alert submitter of delay
           → Log escalation event

FINAL APPROVAL:
    → Execute action (create PO, update system, send contract)
    → Notify submitter
    → Log complete audit trail
```

---

## Visual Diagram

### Architecture Diagram

```
┌────────────────────────────────────────────────────────────────────┐
│                    APPROVAL WORKFLOW ARCHITECTURE                    │
└────────────────────────────────────────────────────────────────────┘

SUBMITTER                    WORKFLOW ENGINE                APPROVERS
┌──────────┐                ┌─────────────────────┐        ┌────────┐
│ Employee │ Submit request │                     │ Notify │ Mgr    │
│ via form │───────────────►│  Request Intake &   │───────►│ Level 1│
│ or Slack │                │  Validation         │        └───┬────┘
└──────────┘                │                     │            │ Approve/Reject
                            │  Approval Matrix    │◄───────────┘
                            │  (rules DB)         │
                            │                     │ Notify ┌────────┐
                            │  SLA Timer &        │───────►│  VP    │
                            │  Escalation Engine  │        │ Level 2│
                            │                     │        └───┬────┘
                            │  Audit Log Writer   │            │
                            │                     │◄───────────┘
                            └──────────┬──────────┘
                                       │
                          ┌────────────┼────────────┐
                          ▼            ▼             ▼
                     [Approved]   [Rejected]   [Escalated]
                          │            │
                     Execute       Notify
                     Action        Submitter
                          │
                     ┌────┴─────────┐
                     │ Downstream   │
                     │ Actions:     │
                     │ • Create PO  │
                     │ • Update ERP │
                     │ • Send email │
                     │ • Notify team│
                     └─────────────┘
```

### Sequential Multi-Level Approval Flow

```
REQUEST: Purchase Order for $25,000 software license

STEP 1: Department Manager ($0–$10k authority)
  → Receives email/Slack with request details
  → SLA: 24 hours to respond

  [APPROVED] → Escalates to VP (amount > $10k)

STEP 2: VP Finance ($10k–$50k authority)
  → Receives request + manager approval record
  → SLA: 24 hours to respond

  [APPROVED] → Escalates to CFO (amount > $20k)

STEP 3: CFO ($20k+ authority)
  → Receives full approval chain record
  → SLA: 48 hours to respond

  [APPROVED] → Execute: Create PO in ERP
                         Notify vendor
                         Notify submitter
                         Log full audit trail

  [REJECTED at any step] → Notify submitter with:
                            - Who rejected
                            - Reason (from rejection form)
                            - What to do next

SLA BREACH AT ANY STEP:
  → Auto-reminder email at 50% of SLA elapsed
  → Escalate to backup approver at 100% SLA elapsed
  → Alert department head at 150% SLA elapsed
```

---

## Real World Example

**Software Agency Invoice Approval**

An agency requires all invoices over $5,000 to be approved before payment. Before automation: emails got lost, people forgot, payments were late.

After building the workflow in n8n:

1. Finance submits invoice via a Typeform with: vendor, amount, project, category, invoice PDF
2. n8n receives the form submission
3. Looks up the approval matrix: < $5k = auto-approve; $5k–$20k = Project Manager; > $20k = CEO
4. Sends a Slack message to the approver with a summary and two buttons: Approve / Reject
5. Clicking "Approve" hits an n8n webhook with the request ID and decision
6. If approved: creates bill in QuickBooks, notifies finance team, marks request as approved
7. If rejected: sends reason to finance, logs rejection, marks request
8. If no response in 24 hours: sends reminder, escalates to CEO after 48 hours
9. Full audit trail stored in MongoDB (who approved, when, what amount)

---

## Business Example

**Sales Discount Approval Workflow**

```
TRIGGER: Sales rep requests discount > 10% on a deal

Request form fields:
  - Deal name and ID (from CRM)
  - Standard price
  - Requested discount %
  - Proposed price
  - Business justification
  - Competitor quote attached?

ROUTING RULES:
  Discount 10-20%: Direct manager approval
  Discount 20-30%: VP Sales approval
  Discount > 30%: VP Sales + CFO dual approval (parallel)
  Strategic account override: CEO approval

APPROVAL INTERFACE (Slack):
  "Discount Request — Acme Corp
   Deal Value: $45,000 → $36,000 (20% discount)
   Requested by: Sarah Johnson
   Reason: Competitive situation with Competitor X
   [APPROVE]  [REJECT]  [View Deal]"

ON APPROVAL:
  → Update deal price in HubSpot CRM
  → Generate quote with approved discount
  → Notify sales rep
  → Log to discount tracking report

ON REJECTION:
  → Notify sales rep with manager's note
  → Suggest alternative (e.g., "10% approved instead")
  → Log to pipeline risk report

REPORTING:
  Weekly: Discount request summary (total requested, approved, rejected, avg discount)
  This data feeds pricing and competitive intelligence
```

---

## Technical Example

### Approval Workflow Engine in Node.js

```javascript
// approval-workflow.js
const { MongoClient, ObjectId } = require('mongodb');
const axios = require('axios');
const crypto = require('crypto');

class ApprovalWorkflow {
  constructor(config) {
    this.config = config;
  }

  // Submit a new approval request
  async submit(requestData, submitterId) {
    const client = new MongoClient(this.config.mongoUri);
    try {
      await client.connect();
      const db = client.db('approvals');

      // Determine approval chain based on rules
      const approvalChain = this.buildApprovalChain(requestData);

      const request = {
        _id: new ObjectId(),
        type: requestData.type,
        data: requestData,
        submitter_id: submitterId,
        approval_chain: approvalChain,
        current_step: 0,
        status: 'pending',
        created_at: new Date(),
        history: []
      };

      await db.collection('requests').insertOne(request);

      // Start the workflow
      await this.notifyNextApprover(request, db);

      return request._id;
    } finally {
      await client.close();
    }
  }

  // Build approver chain based on amount and type
  buildApprovalChain(requestData) {
    const { amount, department, type } = requestData;
    const chain = [];

    if (type === 'purchase_order') {
      if (amount >= 1000) chain.push({ role: 'department_manager', sla_hours: 24 });
      if (amount >= 10000) chain.push({ role: 'vp_finance', sla_hours: 24 });
      if (amount >= 25000) chain.push({ role: 'cfo', sla_hours: 48 });
    } else if (type === 'discount_request') {
      const discountPct = (requestData.standard_price - requestData.proposed_price) / requestData.standard_price * 100;
      if (discountPct >= 10) chain.push({ role: 'sales_manager', sla_hours: 4 });
      if (discountPct >= 20) chain.push({ role: 'vp_sales', sla_hours: 8 });
      if (discountPct >= 30) chain.push({ role: 'cfo', sla_hours: 24 });
    }

    return chain;
  }

  // Notify the current step's approver
  async notifyNextApprover(request, db) {
    const step = request.approval_chain[request.current_step];
    if (!step) return; // no more steps

    const approver = await db.collection('users').findOne({ role: step.role });
    if (!approver) throw new Error(`No user found with role: ${step.role}`);

    // Generate secure one-click tokens
    const approveToken = this.generateToken(request._id, 'approve', approver._id);
    const rejectToken = this.generateToken(request._id, 'reject', approver._id);

    // Store tokens
    await db.collection('approval_tokens').insertMany([
      { token: approveToken, request_id: request._id, decision: 'approve', approver_id: approver._id, expires_at: new Date(Date.now() + step.sla_hours * 3600000) },
      { token: rejectToken, request_id: request._id, decision: 'reject', approver_id: approver._id, expires_at: new Date(Date.now() + step.sla_hours * 3600000) }
    ]);

    // Send Slack message
    await axios.post(approver.slack_webhook_or_dm, {
      text: `Approval needed: ${request.type}`,
      blocks: [
        {
          type: 'section',
          text: {
            type: 'mrkdwn',
            text: `*${request.type.toUpperCase()} — Approval Required*\n` +
                  `Amount: $${request.data.amount?.toLocaleString()}\n` +
                  `Submitted by: ${request.data.submitter_name}\n` +
                  `Description: ${request.data.description}\n` +
                  `SLA: ${step.sla_hours} hours`
          }
        },
        {
          type: 'actions',
          elements: [
            { type: 'button', text: { type: 'plain_text', text: 'Approve' }, style: 'primary', url: `${this.config.baseUrl}/approve/${approveToken}` },
            { type: 'button', text: { type: 'plain_text', text: 'Reject' }, style: 'danger', url: `${this.config.baseUrl}/reject/${rejectToken}` }
          ]
        }
      ]
    });

    // Schedule SLA check
    setTimeout(() => this.checkSLA(request._id, request.current_step), step.sla_hours * 3600000);
  }

  // Process a decision (approve/reject)
  async processDecision(token, reason = '') {
    const client = new MongoClient(this.config.mongoUri);
    try {
      await client.connect();
      const db = client.db('approvals');

      const tokenDoc = await db.collection('approval_tokens').findOne({ token });
      if (!tokenDoc) throw new Error('Invalid or expired token');
      if (tokenDoc.expires_at < new Date()) throw new Error('Token expired');
      if (tokenDoc.used) throw new Error('Already decided');

      const request = await db.collection('requests').findOne({ _id: tokenDoc.request_id });

      // Record history
      const historyEntry = {
        step: request.current_step,
        approver_id: tokenDoc.approver_id,
        decision: tokenDoc.decision,
        reason,
        decided_at: new Date()
      };

      if (tokenDoc.decision === 'reject') {
        // Rejected — end workflow
        await db.collection('requests').updateOne(
          { _id: request._id },
          {
            $set: { status: 'rejected' },
            $push: { history: historyEntry }
          }
        );
        await this.notifyRejection(request, historyEntry);
      } else {
        // Approved — move to next step
        const nextStep = request.current_step + 1;

        if (nextStep >= request.approval_chain.length) {
          // All steps approved
          await db.collection('requests').updateOne(
            { _id: request._id },
            {
              $set: { status: 'approved', completed_at: new Date() },
              $push: { history: historyEntry }
            }
          );
          await this.executeApproval(request);
        } else {
          // Move to next step
          await db.collection('requests').updateOne(
            { _id: request._id },
            {
              $set: { current_step: nextStep },
              $push: { history: historyEntry }
            }
          );
          request.current_step = nextStep;
          await this.notifyNextApprover(request, db);
        }
      }

      // Mark token as used
      await db.collection('approval_tokens').updateOne({ token }, { $set: { used: true } });
    } finally {
      await client.close();
    }
  }

  generateToken(requestId, decision, approverId) {
    return crypto.createHmac('sha256', this.config.secret)
      .update(`${requestId}:${decision}:${approverId}:${Date.now()}`)
      .digest('hex');
  }

  async checkSLA(requestId, step) {
    // Check if this step is still pending; if so, escalate
    const client = new MongoClient(this.config.mongoUri);
    try {
      await client.connect();
      const db = client.db('approvals');
      const request = await db.collection('requests').findOne({ _id: new ObjectId(requestId) });
      if (request && request.status === 'pending' && request.current_step === step) {
        // SLA breached — escalate
        await this.escalate(request, db);
      }
    } finally {
      await client.close();
    }
  }

  async escalate(request, db) {
    const step = request.approval_chain[request.current_step];
    // Notify backup approver and log escalation
    await db.collection('requests').updateOne(
      { _id: request._id },
      { $push: { history: { event: 'escalated', step: request.current_step, at: new Date() } } }
    );
    // Post to escalation channel
    await axios.post(this.config.escalationSlackWebhook, {
      text: `⚠️ APPROVAL OVERDUE: ${request.type} (ID: ${request._id}) — ${step.role} has not responded within SLA`
    });
  }
}
```

---

## Step By Step Implementation (n8n)

**Step 1: Request Intake Form**
- Use Typeform, Google Forms, or a custom React form
- On submit: POST to n8n webhook

**Step 2: Validate and Store Request**
- Code node: validate required fields
- MongoDB: insert request document with status = "pending"
- Determine approval chain based on amount/type rules

**Step 3: Notify First Approver**
- Slack node: send message to approver's DM with Approve/Reject buttons
- Or: Email node with approve/reject links containing a one-time token

**Step 4: Approval Decision Webhook**
- Second n8n webhook URL receives the approve/reject decision
- Looks up request by ID and token
- Updates request status and history

**Step 5: Sequential Routing**
- After approval: check if more approvers remain
- If yes: notify next approver (go back to Step 3)
- If no: execute final action

**Step 6: Execute Final Action**
- Approved: trigger downstream workflow (create PO, update CRM, notify team)
- Rejected: notify submitter with reason

**Step 7: SLA Monitoring (Scheduled)**
- Every hour: query requests where status = "pending" and last_updated > SLA threshold
- Send reminder or escalate

---

## Practice Exercises

1. **Basic**: Build a simple one-level approval workflow. Submit a form → Slack message to approver → Approve/Reject buttons → notify submitter of decision.

2. **Intermediate**: Add multi-level sequential approval. Amount determines chain: < $1k = auto-approve; $1k-$5k = manager; > $5k = CEO.

3. **Advanced**: Add SLA monitoring. If no decision within 24 hours, send a reminder. If still no decision after 48 hours, escalate to backup approver.

4. **Audit Trail**: Build a full audit log that records every action (submitted, notified, approved, rejected, escalated) with timestamp and actor. Generate a monthly audit report.

5. **Rejection Handling**: Build a rejection workflow that captures the reason (via a form or Slack input), notifies the submitter, and logs the reason for analytics.

---

## Interview Questions

**Q: How do you ensure approval tokens are secure and can't be forged?**
A: Generate tokens using HMAC-SHA256 with a server-side secret. Include request ID, decision type, approver ID, and timestamp in the message. Store tokens in your database with expiry. On receipt, re-validate the HMAC and check expiry before processing. Never generate tokens client-side.

**Q: What is the difference between sequential and parallel approval?**
A: Sequential approval routes the request to each approver one at a time — the next approver only sees it after the previous approved. Good for hierarchical decisions where a manager should filter before it reaches the executive. Parallel approval sends to all approvers simultaneously — useful when multiple departments must sign off independently and order doesn't matter.

**Q: How do you handle approval SLA breaches?**
A: Implement a scheduled job (hourly) that checks for requests pending longer than the SLA. First breach: send reminder to original approver. Second breach: escalate to backup approver and alert manager. Third breach: flag request for manual intervention. Log all escalations in the audit trail.

**Q: How do you build an audit trail for compliance?**
A: Log every state change with: who triggered it, what the previous state was, what the new state is, timestamp, and any associated data (reason, comment). Immutable audit log — never update or delete audit records. Store in an append-only collection or write to a time-series log service.

---

## Common Mistakes

- Not expiring approval tokens (an old email link should not be able to approve a long-cancelled request)
- No audit trail — compliance audits will require proof of who approved what and when
- No SLA enforcement — requests sit in someone's inbox for weeks without escalation
- Approver receives no context — sending "approve this" without details leads to blind approvals
- No rejection reason capture — you learn nothing if you don't know why things are rejected
- Sending approval emails from a no-reply address — approvers can't ask questions
- Not handling the "approver leaves company" scenario — always have a backup approver

---

## Best Practices

- Always include full context in the approval notification (amount, requester, reason, supporting docs)
- Enforce SLAs with escalation, not just reminders
- Store every decision with who made it, when, and why
- Use one-click approve/reject links but require reason capture for rejections
- Design the approval matrix as data (rules stored in DB), not code
- Build a dashboard so submitters can see the current status of their requests
- Test the full flow end-to-end including SLA escalation before going live

---

## Further Reading

- Temporal.io — durable workflow execution for complex approval flows
- AWS Step Functions — state machine-based approval workflows
- Camunda BPM — open source process automation with approval patterns
- n8n Approval Workflow templates
- "Workflow Patterns" — workflowpatterns.com (academic reference for workflow modeling)

# Subscription Billing System (SaaS)

> Companies: Stripe, Chargebee, Zuora, Recurly, Razorpay Subscriptions. Tests recurring billing math, plan changes, proration.

## 1. Problem Statement

Customers subscribe to plans (monthly/annual). System charges them on renewal, supports upgrades/downgrades (with proration), pauses, cancellations, and tax handling.

## 2. Requirement Gathering

### Functional
- Define plans + addons.
- Create/cancel/pause subscriptions.
- Upgrade/downgrade with proration.
- Invoice generation + payment.
- Dunning (retry failed charges).
- Refunds + credits.

### Non-Functional
- Charge timezones correct.
- Accounting accuracy.
- Idempotency.

### Extended
- Usage-based pricing (metered).
- Multi-currency.
- Tax engine integration.
- Free trials + coupons.

### Out of scope
- Payment processing internals.

## 3. Capacity Estimation
See [`capacity-estimation.md`](./capacity-estimation.md).

## 4. Core Entities

| Entity | Purpose |
|---|---|
| **Customer** | |
| **Plan** | (name, price, interval, currency, trialDays) |
| **Addon** | One-shot or recurring add-on |
| **Subscription** | (customer, plan, startedAt, status, currentPeriodEnd, addons[]) |
| **Invoice** | Bill for a period |
| **InvoiceLine** | Item (plan, addon, proration, tax) |
| **Payment** | Settlement |
| **Credit** | Customer-balance refunds |
| **DunningSchedule** | Retry plan on failed charges |

## 5. Domain Model

Subscription lifecycle is the most state-heavy. Renewal happens at `currentPeriodEnd`; invoice generated, payment attempted. Failed payment triggers dunning.

Upgrade/downgrade mid-period uses proration: `unusedRefund + newPlanProrated = invoice`.

## 6. UML Class Diagram
See [`class-diagram.md`](./class-diagram.md).

## 7. Sequence Diagrams
See [`sequence-diagram.md`](./sequence-diagram.md).

## 8. State Diagram

```mermaid
stateDiagram-v2
    [*] --> TRIALING
    TRIALING --> ACTIVE: trial end + paid
    ACTIVE --> PAST_DUE: paymentFailed
    PAST_DUE --> ACTIVE: paymentSucceeded
    PAST_DUE --> CANCELLED: dunning exhausted
    ACTIVE --> PAUSED
    PAUSED --> ACTIVE
    ACTIVE --> CANCELLED
    CANCELLED --> [*]
```

## 9. API Design
See [`api-design.md`](./api-design.md).

## 10. Database Design
See [`database-design.md`](./database-design.md).

## 11. Design Patterns

| Pattern | Where |
|---|---|
| **State** | Subscription |
| **Strategy** | ProrationStrategy, DunningStrategy, TaxStrategy |
| **Saga** | Renew → invoice → charge → ledger |
| **Observer** | Invoice paid → provision access |
| **Command** | Each lifecycle op (Pause, Cancel, Resume, Upgrade) |
| **Factory** | InvoiceFactory.fromSubscription(period) |

## 12. SOLID
Standard.

## 13. Concurrency
- Renewal job: distributed scheduler picks subscriptions due at `currentPeriodEnd ≤ now`.
- Per-subscription lock during renewal to prevent double-charge.
- Idempotent invoice creation by `(subscriptionId, periodStart)`.

## 14. Scalability
- Shard by customer_id.
- Renewal scheduler partitioned by hour.
- Webhook events via Kafka.

## 15. Reliability
- Idempotency on all writes.
- Dunning retries with exponential backoff (3 attempts).
- Reconciliation: every invoice should have either succeeded payment OR void status.

## 16. Security
- PCI: PSP tokens.
- Customer email/phone PII protected.
- Webhook signature verification.

## 17. Extensibility
- New plan intervals → enum + scheduler.
- Metered billing → usage records aggregated at period end.
- Custom invoice templates → strategy.

## 18. Tradeoffs

| Decision | Alt | Why |
|---|---|---|
| Daily renewal cron | Real-time clock | Daily granularity is sufficient; simpler ops |
| Stored proration formula | Re-calculate on each op | Stored amount immune to plan changes |
| Dunning with backoff | Immediate retries | Backoff prevents card issuer flagging |

## 19. Interview Discussion

**Q: Upgrade mid-period?**
A: Compute proration: credit remaining unused days at old plan, debit prorated new plan. Net = invoice line.

**Q: Failed payment?**
A: Subscription → PAST_DUE. Dunning schedule: retry 1d, 3d, 7d. After exhaustion → CANCELLED.

**Q: Trial period?**
A: Subscription starts in TRIALING. At trial end, charge first invoice; success → ACTIVE.

**Q: Metered billing?**
A: Usage records accumulate during period; at renewal, sum + invoice line per metered component.

**Q: Multi-currency?**
A: Subscription has currency; invoice in same; tax + bank rules per region.

## 20. Evolution Roadmap

**v1** — fixed plans, monthly/annual.
**v2** — proration, addons, trials, coupons.
**v3** — metered billing, dunning, multi-currency.
**v4** — usage forecasting, ML churn prediction.

## 21. Production Code
See [`implementation-notes.md`](./implementation-notes.md).

## 22. Tests
- Renewal invoice generated at currentPeriodEnd.
- Proration on upgrade matches formula.
- Dunning retries on schedule then cancels.
- Trial transitions to ACTIVE after payment.
- Pause skips next renewal.

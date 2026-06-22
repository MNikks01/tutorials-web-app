# Coupon Management System

> Companies: Amazon, Shopify, Flipkart, Stripe (promotion codes). Tests rule engine, usage caps, validation pipeline.

## 1. Problem Statement

Issue + validate + redeem promotional codes: percent/flat off; product/category/cart-level; usage caps (per-user, global); stacking rules; time-bounded; analytics.

## 2. Requirement Gathering

### Functional
- Create coupon (PERCENT, FLAT, BOGO, FREE_SHIPPING, BUY_X_GET_Y).
- Validate against cart + user + region.
- Redeem on order placement.
- Stacking rules (combinable / not).
- Usage limits (global, per-user, per-day).
- Bulk issue (CSV).

### Non-Functional
- Validation p99 < 50 ms.
- Atomic usage counter; no over-redemption.

### Extended
- Personalized targeting.
- Tiered discounts (spend X get Y%).
- Auto-applied promotions.

### Out of scope
- Pricing engine internals (#05).

## 3. Capacity Estimation
See [`capacity-estimation.md`](./capacity-estimation.md).

## 4. Core Entities

| Entity | Purpose |
|---|---|
| **Coupon** | Promo definition |
| **CouponRule** | Eligibility predicates (cart total, products, user segment) |
| **Discount** | Computed value (% or amount or shipping) |
| **Redemption** | (coupon, user, order) — append-only |
| **UsageCounter** | (coupon, scope) → count |
| **CouponBatch** | Bulk issuance metadata |

## 5. Domain Model

Coupon = (code, rules, discount, caps, schedule). Validation runs rules pipeline:
1. Schedule (active now?)
2. User eligibility (segment, first-time, etc.)
3. Cart eligibility (min order, products, categories)
4. Stacking (combinable with applied?)
5. Usage caps (global, per-user)

Redemption increments counters atomically. Refunds decrement.

## 6. UML Class Diagram
See [`class-diagram.md`](./class-diagram.md).

## 7. Sequence Diagrams
See [`sequence-diagram.md`](./sequence-diagram.md).

## 8. State Diagram

Coupon:
```mermaid
stateDiagram-v2
    [*] --> DRAFT
    DRAFT --> ACTIVE: publish
    ACTIVE --> EXPIRED: until time
    ACTIVE --> EXHAUSTED: cap reached
    ACTIVE --> DEACTIVATED: admin
```

## 9. API Design
See [`api-design.md`](./api-design.md).

## 10. Database Design
See [`database-design.md`](./database-design.md).

## 11. Design Patterns

| Pattern | Where |
|---|---|
| **Specification** | Each rule = composable predicate |
| **Strategy** | Discount type calculator |
| **Chain of Responsibility** | Validation pipeline |
| **Decorator** | Stack-aware combiner |
| **Factory** | CouponFactory from spec JSON |

## 12. SOLID
Each rule is a small class. New rules add without touching existing.

## 13. Concurrency
Usage counter CAS:
```sql
UPDATE coupons SET used = used + 1
WHERE code = $1 AND (usage_limit IS NULL OR used < usage_limit);
```
0 rows → exhausted.

Per-user cap via separate `coupon_user_usage` row with similar CAS.

## 14. Scalability
- Read-heavy: cache coupon definition per code.
- Validation stateless; horizontal scale.
- Hot codes (flash sale): pre-warm cache + Redis CAS for counter.

## 15. Reliability
- Idempotent redemption via `(coupon, order)` UNIQUE.
- Refunds reverse via append-only delta.

## 16. Security
- Brute-force code guessing: rate limit + monitor anomalies.
- Reserved code prefixes per partner.
- Audit log of all admin coupon ops.

## 17. Extensibility
- New rule type → new Specification class.
- AI-personalized discount → strategy.

## 18. Tradeoffs

| Decision | Alt | Why |
|---|---|---|
| Specification + CoR | Rule engine DSL | Code-defined rules are auditable + testable; DSL adds complexity |
| Redis counter | DB-only | Hot codes (Black Friday) need Redis CAS |
| Soft cap with grace | Strict | Soft cap supports A/B; strict for compliance-bound coupons |

## 19. Interview Discussion

**Q: How do you prevent a coupon being used 1,000,001 times when cap is 1M?**
A: `UPDATE WHERE used < cap`. Atomic. 0 rows → reject.

**Q: Stacking rules?**
A: Each coupon has `combinable` flag. Pipeline picks best non-combinable OR set of combinable based on policy (max savings).

**Q: How do you handle refunds?**
A: Reverse redemption: decrement usage counter, mark redemption REVERSED. Audit trail preserved.

**Q: Brute force code guessing?**
A: Rate limit validation per IP/user. Block when failures spike. Suspicious codes get extra friction.

## 20. Evolution Roadmap

**v1** — flat/percent, single rule, global cap.
**v2** — per-user cap, stacking, schedule.
**v3** — segment targeting, BOGO, BX-GY, FREE_SHIPPING.
**v4** — ML personalization, auto-applied.

## 21. Production Code
See [`implementation-notes.md`](./implementation-notes.md).

## 22. Tests
- Percent discount caps at maxDiscount.
- Per-user cap enforced.
- Stacking pipeline picks best combination.
- Expired coupon rejected.
- Race: coupon at last unit → one redemption succeeds.
- Refund reverses usage.

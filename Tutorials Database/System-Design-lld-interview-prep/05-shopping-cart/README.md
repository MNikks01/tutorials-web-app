# Shopping Cart (Amazon-style E-Commerce)

> Companies: Amazon, Flipkart, Walmart, Shopify, Adobe. Tests pricing engines, discount strategies, and checkout state machines.

## 1. Problem Statement

Design the shopping cart for a global e-commerce site: add/remove items, apply coupons + offers, compute totals (including tax and shipping), checkout to an order. Carts persist across sessions and merge guest carts on login.

**Constraints:** millions of carts; sub-150 ms cart-view p99; coupon stacking rules; inventory reservation at checkout.

## 2. Requirement Gathering

### Functional
- Add / update / remove line items.
- Apply / remove coupons.
- Display per-item price, discount, tax, shipping, grand total.
- Save cart for guest and registered users.
- Merge guest cart into user cart on login.
- Reserve inventory at checkout (`HOLD`); release on abandonment.
- Place order on payment success.

### Non-Functional
- Cart-view p99 < 150 ms.
- Pricing recomputed on every view (prices change).
- 99.95% uptime.

### Extended
- Wishlist & save-for-later.
- Recommendations slot.
- Gift wrap, scheduled delivery, multi-shipment.
- Subscriptions (Subscribe & Save).
- Buy now (express checkout) skips cart.

### Out of Scope
- Catalog management.
- Payment processing internals (PSP).
- Fulfillment / logistics.

## 3. Capacity Estimation
See [`capacity-estimation.md`](./capacity-estimation.md).

## 4. Core Entities

| Entity | Purpose |
|---|---|
| **User** | Customer |
| **Cart** | Per-user (or per-guest-cookie) container |
| **CartItem** | Line: productId, variantId, qty, snapshot price |
| **Product** | Catalog reference |
| **Coupon** | Promotional code |
| **PricingContext** | All inputs needed to compute prices (user, region, items, coupons) |
| **PricingEngine** | Pipeline of `IPricingRule` |
| **TaxCalculator** | Region-specific tax |
| **ShippingCalculator** | Cost based on weight/destination/SLA |
| **Order** | Checkout result (separate aggregate) |

## 5. Domain Model

The cart is a **session aggregate**. Each render runs the **PricingEngine** — a pipeline of strategies that transforms an initial price into the final per-item subtotal, with discounts surfaced as line items.

Pricing pipeline order matters:
1. List price per item × qty
2. Item-level promotions (e.g., "20% off this product")
3. Cart-level discounts (e.g., "₹500 off orders > ₹3000")
4. Coupon codes
5. Loyalty / wallet credits
6. Tax
7. Shipping

A `Cart` is intentionally **mutable** (qty changes are constant); an `Order` is **immutable** once placed — the cart's snapshot at checkout.

## 6. UML Class Diagram
See [`class-diagram.md`](./class-diagram.md).

## 7. Sequence Diagrams
See [`sequence-diagram.md`](./sequence-diagram.md).

## 8. State Diagram

```mermaid
stateDiagram-v2
    [*] --> ACTIVE
    ACTIVE --> CHECKING_OUT: beginCheckout()
    CHECKING_OUT --> ACTIVE: backToCart()
    CHECKING_OUT --> RESERVED: inventoryHold()
    RESERVED --> CHECKING_OUT: holdExpired
    RESERVED --> ORDERED: paymentSucceeded()
    RESERVED --> ACTIVE: paymentFailed (release hold)
    ORDERED --> [*]
    ACTIVE --> ABANDONED: idle > 30 days
```

## 9. API Design
See [`api-design.md`](./api-design.md).

## 10. Database Design
See [`database-design.md`](./database-design.md).

## 11. Design Patterns Used

| Pattern | Where | Why |
|---|---|---|
| **Strategy** | `IPricingRule`, `ITaxStrategy`, `IShippingStrategy`, `ICouponStrategy` | Each rule type plugs in independently. |
| **Chain of Responsibility** | Pricing pipeline | Each rule mutates the running PricingContext. |
| **Decorator** | Stacking coupons (`PercentOffDecorator`, `FlatOffDecorator`) | Compose without inheritance bloat. |
| **Factory** | `CartFactory.fromGuest(cookie)`, `OrderFactory.fromCart(cart)` | Centralize construction logic. |
| **State** | Cart lifecycle | ACTIVE → CHECKING_OUT → RESERVED → ORDERED. |
| **Memento** | Snapshot cart on checkout (price freeze) | Order reflects price at checkout. |
| **Observer** | Cart events (added, removed) | Recs, analytics, fraud signals subscribe. |
| **Singleton** | `PricingEngine` per process | Stateless; rule list injected. |

## 12. SOLID

- **SRP**: `CartService` only mutates cart; `PricingEngine` only computes prices.
- **OCP**: new coupon types = new `ICouponStrategy` impl, no edits.
- **LSP**: every rule honors "doesn't negative-price an item".
- **ISP**: `IReadCart` vs `IMutateCart` interfaces split read/write consumers.
- **DIP**: `CartService` depends on `IInventoryHold` interface, not on the warehouse system.

## 13. Concurrency Handling

The hazard: tab A adds qty 3, tab B sets qty 1, race overwrites.

**Solution:**
- Versioned cart row; client sends `If-Match: <version>`. Stale writes get `409 CONFLICT` and reload.
- For inventory hold at checkout: per-SKU CAS on `inventory.available` decrement.
- For coupon usage limits (global): `UPDATE coupons SET used=used+1 WHERE code=$1 AND used<limit` — CAS.

**Distributed locks not needed** for cart; needed for limited-stock product spikes (Black Friday).

## 14. Scalability

- Cart is "shardable per user" → DynamoDB / Redis natively.
- Pricing is read-mostly per cart but computationally cheap; cache product prices + active coupons; recompute on demand.
- Catalog reads via CDN / edge cache.
- Async events for downstream (recs, analytics) via Kafka.
- Read replicas for product/coupon catalog.

## 15. Reliability

- Idempotency keys on cart mutations and order creation.
- Stockout retry: if hold fails, suggest alternates.
- Saga at checkout: cart → reserve inventory → charge payment → create order → release reservation (on failure).
- DLQ for failed event publishes.

## 16. Security

- Auth required for user carts; guest carts identified by signed cookie.
- Coupon code rate limiting to prevent brute force.
- Price recompute on server — never trust client-sent prices.
- PCI scope minimized: card data only at the PSP redirect.

## 17. Extensibility

- New offer types → new `IPricingRule`.
- New tax jurisdictions → new `ITaxStrategy`.
- Multi-shipment → `Order.shipments[]` and per-shipment shipping rules.
- Subscriptions → `CartItem.subscriptionPlan` + Subscription aggregate.

## 18. Tradeoffs

| Decision | Alternative | Why |
|---|---|---|
| Pricing pipeline order fixed | User-configurable | Predictability and auditability beat flexibility |
| Server-side recompute every view | Cache-with-invalidation | Prices and coupons change too often; cheap to recompute |
| Hold inventory at checkout | Hold on add-to-cart | Add-to-cart holds starve other customers; checkout is the right moment |
| Cart per user, not per session | Per-tab carts | UX expectation; tabs sync |

## 19. Interview Discussion

**Q: User adds 3 items; price changed between sessions. What do they see?**
A: Server recomputes on view. UI surfaces "price changed" diff if material. Order takes the price at checkout, not at add.

**Q: Stacking coupons?**
A: Pipeline rules declare `combinable` flag. Engine resolves combinations; if conflict, picks the best for user (or per business rule).

**Q: How do you handle "1000 left in stock, 10 K shoppers add to cart"?**
A: Don't decrement at add-to-cart. At checkout, CAS `inventory.available - qty >= 0`. Losers get "out of stock" with alternates.

**Q: How do you merge a guest cart into the user cart on login?**
A: For each guest item, add to user cart (qty sum capped at max). Reapply pricing. Wipe guest cart cookie.

**Q: Big sale (Black Friday) — cart abandonment skyrockets. Storage?**
A: Cart TTL 30 days. After 30 days, archive to cold tier. "Save for later" splits intent from cart.

**Q: How do you A/B test pricing rules?**
A: Pricing pipeline includes an experiment-router rule that injects experiment-specific rules per user bucket.

## 20. Evolution Roadmap

**v1** — single-region, simple pricing (list + coupon), no inventory hold.
**v2** — multi-region tax/shipping, inventory hold, idempotency.
**v3** — stacking coupons, loyalty integration, subscriptions.
**v4** — global multi-currency, multi-shipment, ML-recommended bundles.

## 21. Production Grade Code
See [`implementation-notes.md`](./implementation-notes.md).

## 22. Unit Tests

- Add item: cart total updates.
- Update qty to 0: line removed.
- Apply coupon: discount applied; remove coupon: reverted.
- Two combinable coupons stack; non-combinable picks best.
- Tax computed per region.
- Shipping free above threshold.
- Checkout reserves inventory; release on failure.
- Concurrent mutation: stale version → 409.
- Guest → user merge: quantities summed.

## 23. Key Learnings

- Cart is a **session aggregate**; Order is its frozen snapshot.
- Pricing engines are pipelines, not big switch statements — Strategy + Chain of Responsibility.
- Inventory hold at **checkout**, not add-to-cart.
- All money math in integer minor units.
- Recompute on every view: stale cached prices cause customer trust issues.

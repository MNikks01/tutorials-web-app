# Shopping Cart — Class Diagram

```mermaid
classDiagram
    class User { -id; -region; -currency }
    class Cart {
      -id; -userId?; -guestCookie?; -items[]; -appliedCoupons[]; -version; -state
      +addItem(productId, qty) void
      +updateQty(productId, qty) void
      +removeItem(productId) void
      +applyCoupon(code) void
    }
    class CartItem {
      -productId; -variantId; -qty; -listPriceMinor; -snapshotPriceMinor; -metadata
    }
    class Product { -id; -title; -priceMinor; -currency; -weightKg }
    class Coupon { -code; -type; -value; -minOrderValue; -combinable; -usageLimit; -used }
    class PricingContext { -items[]; -coupons[]; -user; -region }
    class PricingEngine { -rules[]; +price(ctx) PricedCart }
    class PricedCart { -lines[]; -subtotal; -discount; -tax; -shipping; -total }
    class IPricingRule {
      <<interface>>
      +apply(ctx, draft) void
    }
    class ListPriceRule
    class ItemPromoRule
    class CartLevelDiscountRule
    class CouponRule
    class LoyaltyCreditRule
    class TaxRule
    class ShippingRule

    class IInventoryHold { <<interface>> +hold(items, ttl) HoldId; +release(holdId) void; +confirm(holdId) void }
    class IPaymentGateway { <<interface>> +createIntent(amount) PaymentIntent }
    class CartService {
      +addItem(...) void
      +applyCoupon(...) void
      +view(cartId) PricedCart
      +beginCheckout(cartId) CheckoutSession
    }
    class Order { -id; -lines[]; -total; -paymentRef; -shipments[] }
    class OrderFactory { +fromCart(cart, priced, hold) Order }

    Cart "1" o-- "*" CartItem
    Cart "1" o-- "*" Coupon
    CartItem --> Product
    PricingEngine "1" o-- "*" IPricingRule
    IPricingRule <|.. ListPriceRule
    IPricingRule <|.. ItemPromoRule
    IPricingRule <|.. CartLevelDiscountRule
    IPricingRule <|.. CouponRule
    IPricingRule <|.. LoyaltyCreditRule
    IPricingRule <|.. TaxRule
    IPricingRule <|.. ShippingRule
    CartService --> PricingEngine
    CartService --> IInventoryHold
    OrderFactory ..> Cart
```

## Explanation

- **Cart** is the aggregate root for session state. It holds line items and applied coupons but **does not** compute prices — that's the `PricingEngine`'s job.
- **PricingEngine** runs an ordered list of `IPricingRule`s. Each rule reads the current `PricingContext` + in-progress `PricedCart` and mutates the draft. This is **Chain of Responsibility** with each link mutating shared state.
- **PricedCart** is the output: a list of priced lines + breakdown (subtotal, discount, tax, shipping, total). Frozen on checkout into an `Order`.
- **IInventoryHold** is an interface so the warehouse implementation (could be REST, gRPC, internal DB CAS) is swappable.
- **OrderFactory** turns a paid `Cart` into an immutable `Order`. Cart can then be marked `ORDERED` and emptied.

## Relationships

- Composition: `Cart *-- CartItem`. Items die with the cart.
- Aggregation: `Cart o-- Coupon`. Coupons exist independently of the cart.
- Dependency: `CartService ..> PricingEngine` (uses it).
- Inheritance: `XxxRule` realize `IPricingRule`.

## Why pipeline order matters

```
ListPriceRule → ItemPromoRule → CartLevelDiscountRule → CouponRule → LoyaltyCreditRule → TaxRule → ShippingRule
```

- Item promos apply before cart discounts so percent-off coupons compose correctly.
- Tax computes on the **discounted** subtotal (per most jurisdictions).
- Shipping is computed last because some shipping rules are "free above ₹X **after** discounts".

Changing this order intentionally is a domain decision; locking it down in code (not config) prevents accidental regressions.

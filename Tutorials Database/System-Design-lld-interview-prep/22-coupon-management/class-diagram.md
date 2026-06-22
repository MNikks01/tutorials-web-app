# Coupon Management — Class Diagram

```mermaid
classDiagram
    class Coupon {
      -code; -type; -valueMinor; -percent
      -minOrderMinor; -maxDiscountMinor
      -combinable; -stackOrder
      -usageLimit; -used; -perUserLimit
      -validFrom; -validTo
      -status
    }
    class IRule { <<interface>> +matches(ctx) bool }
    class ScheduleRule
    class MinOrderRule
    class UserSegmentRule
    class ProductScopeRule
    class FirstOrderRule
    class IDiscountCalculator { <<interface>> +compute(ctx) Money }
    class PercentDiscount
    class FlatDiscount
    class FreeShippingDiscount
    class BuyXGetYDiscount
    class ValidationPipeline { +validate(coupon, ctx) ValidationResult }
    class RedemptionService { +redeem(code, ctx, orderId) Redemption }
    class Redemption { -id; -code; -userId; -orderId; -discountMinor; -reversed }

    Coupon "1" o-- "*" IRule
    Coupon --> IDiscountCalculator
    IRule <|.. ScheduleRule
    IRule <|.. MinOrderRule
    IRule <|.. UserSegmentRule
    IRule <|.. ProductScopeRule
    IRule <|.. FirstOrderRule
    IDiscountCalculator <|.. PercentDiscount
    IDiscountCalculator <|.. FlatDiscount
    IDiscountCalculator <|.. FreeShippingDiscount
    IDiscountCalculator <|.. BuyXGetYDiscount
    ValidationPipeline --> Coupon
    RedemptionService --> ValidationPipeline
    Redemption --> Coupon
```

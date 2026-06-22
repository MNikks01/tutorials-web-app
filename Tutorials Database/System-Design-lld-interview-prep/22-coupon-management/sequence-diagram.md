# Coupon Management — Sequence Diagrams

## 1. Apply Coupon to Cart (Validate Only)

```mermaid
sequenceDiagram
    actor U
    participant Cart
    participant API
    participant Cache as Redis
    participant DB
    U->>Cart: enter code 'SAVE20'
    Cart->>API: POST /coupons/validate {code, cart, user}
    API->>Cache: GET coupon:SAVE20
    alt miss
      API->>DB: SELECT coupon
      API->>Cache: SET coupon:SAVE20 (TTL 60s)
    end
    API->>API: ValidationPipeline.validate
    alt all rules pass and cap not exhausted
      API-->>Cart: { ok, discountMinor }
    else
      API-->>Cart: { ok:false, reason:'CAP_EXHAUSTED' }
    end
```

## 2. Redeem on Order Place

```mermaid
sequenceDiagram
    participant OrderSvc
    participant CouponSvc
    participant DB
    OrderSvc->>CouponSvc: redeem(code, order)
    CouponSvc->>DB: BEGIN
    CouponSvc->>DB: UPDATE coupons SET used=used+1 WHERE code=$1 AND (limit IS NULL OR used<limit)
    alt rowcount=1
      CouponSvc->>DB: INSERT redemption (idempotent on (code, order_id))
      CouponSvc->>DB: optionally UPDATE coupon_user_usage SET count=count+1 WHERE coupon=$1 AND user=$2 AND count<per_user_limit
      CouponSvc->>DB: COMMIT
    else
      CouponSvc->>DB: ROLLBACK
      CouponSvc-->>OrderSvc: 409 EXHAUSTED
    end
```

## 3. Refund Reverses Usage

```mermaid
sequenceDiagram
    participant OrderSvc
    participant CouponSvc
    OrderSvc->>CouponSvc: reverseRedemption(redemptionId)
    CouponSvc->>DB: UPDATE redemption SET reversed=TRUE
    CouponSvc->>DB: UPDATE coupons SET used=used-1
    CouponSvc->>DB: UPDATE coupon_user_usage SET count=count-1
```

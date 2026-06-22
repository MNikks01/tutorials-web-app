# Shopping Cart — Sequence Diagrams

## 1. Add Item & View Cart

```mermaid
sequenceDiagram
    actor User
    participant API as CartService
    participant DB
    participant PE as PricingEngine
    participant Cat as Catalog (Redis)

    User->>API: POST /carts/{id}/items {productId, qty}
    API->>DB: UPSERT cart_item; UPDATE cart.version
    DB-->>API: ok
    User->>API: GET /carts/{id}
    API->>DB: load cart + items
    API->>Cat: fetch product prices, coupons
    Cat-->>API: prices
    API->>PE: price(context)
    PE-->>API: pricedCart
    API-->>User: pricedCart
```

## 2. Apply Coupon

```mermaid
sequenceDiagram
    actor User
    participant API
    participant DB
    participant PE

    User->>API: POST /carts/{id}/coupons {code: "SUMMER25"}
    API->>DB: SELECT coupon WHERE code=$1
    DB-->>API: coupon row
    API->>API: validate (active, region, min order, usage limit, combinable)
    alt valid
        API->>DB: INSERT cart_coupon
        API->>PE: price(updated context)
        PE-->>API: pricedCart with discount line
        API-->>User: 200 priced
    else invalid
        API-->>User: 422 COUPON_INVALID
    end
```

## 3. Checkout Saga

```mermaid
sequenceDiagram
    actor User
    participant API as CartService
    participant DB
    participant Inv as InventoryService
    participant PSP

    User->>API: POST /carts/{id}/checkout
    API->>DB: load cart, recompute pricing, freeze snapshot
    API->>Inv: hold(items, ttl=15m)
    alt hold succeeds
        Inv-->>API: holdId
        API->>DB: UPDATE cart SET state='RESERVED', hold_id=$
        API->>PSP: createIntent(total)
        PSP-->>API: clientSecret
        API-->>User: pay clientSecret
    else stockout
        Inv-->>API: STOCK_INSUFFICIENT
        API-->>User: 409 with alternates
    end

    Note over User,PSP: User completes payment

    PSP->>API: webhook payment_succeeded
    API->>DB: BEGIN
    API->>Inv: confirm(holdId)
    API->>DB: INSERT order from cart snapshot
    API->>DB: UPDATE cart SET state='ORDERED'
    API->>DB: COMMIT
```

## 4. Payment Failure → Release Hold

```mermaid
sequenceDiagram
    participant PSP
    participant API
    participant Inv
    participant DB

    PSP->>API: webhook payment_failed
    API->>Inv: release(holdId)
    API->>DB: UPDATE cart SET state='ACTIVE', hold_id=NULL
    API->>User: notify "payment failed, items returned"
```

## 5. Guest → User Cart Merge

```mermaid
sequenceDiagram
    actor User
    participant API
    participant DB

    User->>API: POST /auth/login {guestCookie}
    API->>DB: SELECT guest_cart WHERE cookie=$
    API->>DB: SELECT user_cart WHERE user_id=$
    alt only guest cart
        API->>DB: UPDATE guest_cart SET user_id=$, cookie=NULL
    else only user cart
        Note over API: nothing to merge
    else both exist
        loop for each guest item
            API->>DB: UPSERT user_cart_item (qty += guest qty)
        end
        API->>DB: DELETE guest_cart
    end
    API->>API: reprice
```

## 6. Concurrent Cart Updates

```mermaid
sequenceDiagram
    actor TabA
    actor TabB
    participant API
    participant DB

    par
        TabA->>API: PATCH /carts/{id} If-Match: v=7 {qty=3}
    and
        TabB->>API: PATCH /carts/{id} If-Match: v=7 {qty=1}
    end
    API->>DB: UPDATE cart SET v=v+1, qty=3 WHERE id=$ AND v=7
    DB-->>API: rowcount=1 (TabA)
    API->>DB: UPDATE cart SET v=v+1, qty=1 WHERE id=$ AND v=7
    DB-->>API: rowcount=0 (TabB)
    API-->>TabA: 200
    API-->>TabB: 409 CART_CONFLICT, reload required
```

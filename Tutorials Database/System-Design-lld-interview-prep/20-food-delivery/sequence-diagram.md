# Food Delivery — Sequence Diagrams

## 1. End-to-End

```mermaid
sequenceDiagram
    actor C as Customer
    participant App
    participant API
    participant Resto as Restaurant POS
    participant Match
    participant Partner
    participant Bus

    C->>App: cart → pay
    App->>API: POST /orders
    API->>Resto: webhook NEW_ORDER
    Resto-->>API: accept
    API->>API: order.status=PREPARING
    API->>Bus: OrderAccepted
    Note over Bus,Match: predictive scheduling
    Match->>API: find partner near restaurant (~prepTime - bufferMin)
    Match->>Partner: offer
    Partner-->>Match: accept
    Match->>API: assign partner to DeliveryJob
    Partner->>API: arrived at restaurant
    Partner->>API: picked up
    loop GPS pings
      Partner->>API: location
      API->>App: live tracking via WS
    end
    Partner->>API: delivered
    API->>App: success
    C->>API: rating
```

## 2. Partner Cancel Mid-Route

```mermaid
sequenceDiagram
    participant Partner
    participant API
    participant Match
    Partner->>API: POST /jobs/{id}/cancel
    API->>API: release Redis driver lock
    API->>API: job.state = SEARCHING
    API->>Match: re-match
    Match->>Partner2: offer
    Partner2-->>Match: accept
    Match->>API: reassign
```

## 3. Phone Proxy

```mermaid
sequenceDiagram
    actor C
    participant Proxy
    actor Partner
    C->>Proxy: dial proxyNumber
    Proxy->>Proxy: lookup mapping (customer, partner) -> partner's real number
    Proxy->>Partner: bridge call
```

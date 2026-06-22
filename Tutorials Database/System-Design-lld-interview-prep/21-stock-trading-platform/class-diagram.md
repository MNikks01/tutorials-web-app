# Stock Trading — Class Diagram

```mermaid
classDiagram
    class Account { -id; -customerId; -status; -openedAt }
    class CashAccount { -accountId; -currency; -availableMinor; -pendingMinor; -version }
    class SecurityAccount { -accountId; -symbol; -availableQty; -pendingQty; -avgCostMinor; -version }
    class Symbol { -code; -name; -exchange; -lotSize; -tickSize }
    class Order {
      -id; -accountId; -symbol; -side; -type; -qty; -filledQty
      -priceMinor; -stopPriceMinor; -tif; -venue; -status; -version
      -idempotencyKey
    }
    class Fill { -id; -orderId; -qty; -priceMinor; -venueFillId; -executedAt }
    class Trade { -id; -orderId; -symbol; -side; -qty; -priceMinor; -settlesAt; -status }
    class IOrderRouter { <<interface>> +route(order) Venue }
    class SmartOrderRouter
    class IRiskCheck { <<interface>> +check(order, account) Decision }
    class CashSufficiencyCheck
    class PositionCheck
    class PreTradeComplianceCheck
    class IExchangeAdapter { <<interface>> +placeOrder(order) VenueOrderId; +cancel(...) }
    class NseAdapter
    class NasdaqAdapter
    class TradingService
    class LedgerService { +postFill(fill) void; +settle(trade) void }

    Account "1" -- "1" CashAccount
    Account "1" o-- "*" SecurityAccount
    SecurityAccount --> Symbol
    Order --> Account
    Order --> Symbol
    Fill --> Order
    Trade --> Order
    IOrderRouter <|.. SmartOrderRouter
    IRiskCheck <|.. CashSufficiencyCheck
    IRiskCheck <|.. PositionCheck
    IRiskCheck <|.. PreTradeComplianceCheck
    IExchangeAdapter <|.. NseAdapter
    IExchangeAdapter <|.. NasdaqAdapter
    TradingService --> IOrderRouter
    TradingService --> IRiskCheck
    TradingService --> IExchangeAdapter
    TradingService --> LedgerService
```

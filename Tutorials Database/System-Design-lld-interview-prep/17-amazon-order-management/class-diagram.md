# Order Management — Class Diagram

```mermaid
classDiagram
    class Order {
      -id; -customerId; -status; -placedAt
      -lines[]; -shipments[]; -shippingAddress; -billingAddress
      -totalMinor; -currency
    }
    class OrderLine { -sku; -variantId; -qty; -unitPriceMinor; -totalMinor }
    class Shipment {
      -id; -orderId; -warehouseId; -carrier; -trackingNumber
      -status; -createdAt; -estimatedDeliveryAt
      -lines[]
    }
    class ShipmentLine { -shipmentId; -sku; -qty }
    class InventoryAllocation { -orderId; -warehouseId; -sku; -qty; -status }
    class TrackingEvent { -shipmentId; -event; -location; -ts }
    class ReturnRequest { -id; -orderId; -lines[]; -reason; -status }
    class Refund { -id; -orderId; -amountMinor; -paymentId }
    class IFulfillmentOptimizer { <<interface>> +allocate(lines, address) Allocation[] }
    class ClosestWarehouseStrategy
    class CheapestCarrierStrategy
    class ICarrierAdapter { <<interface>> +book(shipment) TrackingId }
    class FedexAdapter
    class DhlAdapter
    class OrderService

    Order "1" *-- "1..*" OrderLine
    Order "1" o-- "*" Shipment
    Order "1" o-- "*" InventoryAllocation
    Shipment "1" *-- "1..*" ShipmentLine
    Shipment "1" o-- "*" TrackingEvent
    Order "1" o-- "*" ReturnRequest
    Order "1" o-- "*" Refund
    OrderService --> IFulfillmentOptimizer
    OrderService --> ICarrierAdapter
    IFulfillmentOptimizer <|.. ClosestWarehouseStrategy
    IFulfillmentOptimizer <|.. CheapestCarrierStrategy
    ICarrierAdapter <|.. FedexAdapter
    ICarrierAdapter <|.. DhlAdapter
```

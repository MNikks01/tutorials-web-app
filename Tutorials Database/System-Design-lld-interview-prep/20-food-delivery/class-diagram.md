# Food Delivery — Class Diagram

```mermaid
classDiagram
    class Customer { -id; -addresses[]; -savedPayments[] }
    class Restaurant { -id; -name; -geo; -prepTimeMinutes; -isOpen; -capacityRPM }
    class DeliveryPartner { -id; -state; -currentLocation; -currentJobId? }
    class Order {
      -id; -customerId; -restaurantId; -items[]
      -status; -fareBreakdown; -addressTo; -placedAt
    }
    class DeliveryJob {
      -id; -orderId; -partnerId?; -state
      -etaToRestaurant; -etaToCustomer
    }
    class IMatchingStrategy { <<interface>> +match(job, candidates) DeliveryPartner? }
    class NearestPartnerStrategy
    class BatchedStrategy
    class IPricingStrategy { <<interface>> +price(order, distance, surge) FareBreakdown }
    class IGeoIndex { <<interface>> +nearby(geo, radiusKm) DeliveryPartner[] }
    class FareBreakdown { -itemsMinor; -tax; -deliveryMinor; -platformMinor; -surgeMultiplier; -tipMinor; -totalMinor }
    class FoodDeliveryService

    Order --> Customer
    Order --> Restaurant
    DeliveryJob --> Order
    DeliveryJob --> DeliveryPartner
    FoodDeliveryService --> IMatchingStrategy
    FoodDeliveryService --> IPricingStrategy
    FoodDeliveryService --> IGeoIndex
    IMatchingStrategy <|.. NearestPartnerStrategy
    IMatchingStrategy <|.. BatchedStrategy
```

# Hotel Reservation — Class Diagram

```mermaid
classDiagram
    class Property { -id; -name; -address; -geo; -amenities; -rating }
    class RoomType { -id; -propertyId; -name; -capacity; -count }
    class RatePlan {
      -id; -propertyId; -name; -refundable
      -priceMinor; -mealsIncluded
      -cancellationPolicy: ICancellationPolicy
    }
    class InventoryDay {
      -propertyId; -roomTypeId; -date
      -available; -sold; -held; -version
    }
    class Reservation {
      -id; -guestId; -propertyId; -roomTypeId; -ratePlanId
      -checkIn; -checkOut; -nights; -totalMinor; -status
      -snapshot: RatePlanSnapshot
    }
    class Guest { -id; -name; -email; -loyaltyTier }
    class ICancellationPolicy { <<interface>> +quote(res, now) Money }
    class FreeCancelUntil { -hoursBefore: int }
    class NonRefundable
    class PartialRefundSchedule { -tiers[] }
    class IPricingStrategy { <<interface>> +price(roomType, ratePlan, nights, ctx) Money }
    class IInventoryAdapter { <<interface>> +holdRange(...); +confirmRange(...); +releaseRange(...) }
    class ReservationService

    Property "1" o-- "*" RoomType
    Property "1" o-- "*" RatePlan
    RoomType "1" o-- "*" InventoryDay
    Reservation --> Property
    Reservation --> RoomType
    Reservation --> RatePlan
    Reservation --> Guest
    RatePlan --> ICancellationPolicy
    ICancellationPolicy <|.. FreeCancelUntil
    ICancellationPolicy <|.. NonRefundable
    ICancellationPolicy <|.. PartialRefundSchedule
    ReservationService --> IInventoryAdapter
    ReservationService --> IPricingStrategy
```
